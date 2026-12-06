import { loadHeroPreview } from '../../src/fx/hero-preview.js';
import targetUrl from '../../../client/assets/characters/mob_mushroom_01/original_battle/poses/mob_mushroom_01_pose_00.png';
import { effects } from '../../src/fx/catalog.generated.js';
import { PixelFxBridge } from '../../src/fx/bridge.js';
import { bakeEffect } from '../../src/fx/atlas.js';
import { describeAct } from '../../src/fx/timing.js';

const get = id => document.getElementById(id);
const canvas = get('preview');
const context = canvas.getContext('2d', { alpha: false });
const list = get('effects');
const description = get('description');
const point = { x: 210, y: 197 };
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const byId = new Map(effects.map(effect => [effect.id, effect]));
const ids = ['actor', 'target', 'flip', 'pivot', 'reduced', 'flash', 'scale', 'layer', 'quality', 'palette', 'seed', 'angle', 'light'];
const controls = Object.fromEntries(ids.map(id => [id, get(id)]));
const timeline = [];
let selected;
let module;
let actor;
let hero;
let exportedAtlas;
let target;
let bridge;
let time = 0;
let playing = false;
let request = 0;
let playingFrame;
let previousFrame = 0;

function loadImage(url) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

function configure() {
  const palette = controls.palette.value.trim().split(/[,\s]+/).filter(Boolean);
  const validPalette = palette.length <= 12 && palette.every(color => /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(color));
  controls.palette.setCustomValidity(validPalette ? '' : 'Nhập tối đa 12 mã màu hex.');
  return {
    flip: controls.flip.checked,
    angle: Number(controls.angle.value) * Math.PI / 180,
    seed: Number(controls.seed.value) >>> 0,
    light: Number(controls.light.value),
    ...(validPalette && palette.length ? { palette } : {}),
  };
}

for (const category of new Set(effects.map(effect => effect.category))) {
  get('category').append(new Option(category, category));
}

function filter() {
  const query = get('search').value.toLowerCase().trim();
  const category = get('category').value;
  const kind = get('filter').value;
  const matches = effects.filter(effect => (!category || effect.category === category) &&
    (!kind || (kind === 'actor' ? effect.actor : kind === 'loop' ? effect.loop : !effect.loop)) &&
    `${effect.id} ${effect.name}`.toLowerCase().includes(query));
  list.replaceChildren(...matches.map(item => new Option(`${item.name} · ${item.id}`, item.id)));
  if (matches.some(item => item.id === selected?.id)) list.value = selected.id;
  else if (matches.length) void select(matches[0].id);
  get('catalog-count').textContent = `${matches.length}/${effects.length} hiệu ứng`;
}

function stop() {
  playing = false;
  cancelAnimationFrame(playingFrame);
  get('play').textContent = 'Phát';
}

async function select(id) {
  stop();
  const token = ++request;
  const item = byId.get(id);
  list.value = id;
  get('effect-name').textContent = item.name;
  description.textContent = 'Đang tải hiệu ứng…';
  try {
    const loaded = await item.load();
    if (token !== request) return;
    module = loaded;
    exportedAtlas = undefined;
    selected = item;
    resetPreview(controls.reduced.checked ? item.duration * .25 : 0);
    const act = describeAct(loaded);
    const actMetadata = get('act-metadata');
    actMetadata.hidden = !act;
    if (act) actMetadata.textContent = `Động tác mẫu · Chuẩn bị ${act.windupSeconds.toFixed(2)} s · ${act.contacts.length} mốc hình ảnh`;
    description.textContent = `${item.id} · ${item.status === 'planned' ? 'Đã lên kế hoạch sử dụng' : item.status} · ${item.proposedUse}`;
  } catch {
    if (token === request) description.textContent = 'Không tải được hiệu ứng.';
  }
}

function duration() {
  return Math.max(selected.duration, ...timeline.map(cue => cue.time + cue.module.meta.duration));
}

function startCue(cue, index) {
  bridge.spawn(`cue-${index}`, cue.module, {
    ...cue.options, actor, anchor: () => point, ambient: Boolean(cue.module.meta.loop),
    layer: controls.layer.value, maxInstances: 16, flashReduction: controls.flash.checked || controls.reduced.checked,
  });
}

function simulate(start, end) {
  while (end > start) {
    const step = Math.min(1 / 60, end - start);
    bridge.update(step);
    start += step;
  }
}

function resetPreview(targetTime = 0) {
  if (!module || !actor) return;
  bridge?.dispose();
  bridge = new PixelFxBridge({ width: canvas.width, height: canvas.height, quality: controls.quality.value });
  startCue({ module, options: configure() }, 0);
  time = Math.max(0, Math.min(duration(), targetTime));
  let from = 0;
  timeline.forEach((cue, index) => {
    if (cue.time > time) return;
    simulate(from, cue.time);
    startCue(cue, index + 1);
    from = cue.time;
  });
  simulate(from, time);
  render();
}

function render(frameDelta) {
  const start = performance.now();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#1b2022';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#293431';
  context.fillRect(0, point.y, canvas.width, canvas.height - point.y);
  const scale = Number(controls.scale.value);
  context.setTransform(scale, 0, 0, scale, point.x * (1 - scale), point.y * (1 - scale));
  bridge.draw(context, 'back');
  if (controls.actor.checked) {
    context.save();
    context.translate(point.x, point.y);
    if (controls.flip.checked) context.scale(-1, 1);
    context.globalAlpha = bridge.actorOpacity('cue-0');
    context.drawImage(hero.image, -hero.foot.x, -hero.foot.y);
    context.restore();
  }
  if (controls.target.checked) context.drawImage(target, point.x + 51, point.y - 60, 64, 64);
  bridge.draw(context, 'front');
  if (controls.pivot.checked) {
    for (const [x, y] of [[0, 0], actor.head, actor.chest]) {
      context.beginPath();
      context.strokeStyle = '#fff09e';
      context.moveTo(point.x + x - 5, point.y + y);
      context.lineTo(point.x + x + 5, point.y + y);
      context.moveTo(point.x + x, point.y + y - 5);
      context.lineTo(point.x + x, point.y + y + 5);
      context.stroke();
    }
  }
  get('seek').max = duration();
  get('seek').value = time;
  get('time').textContent = `${time.toFixed(2)} s`;
  get('metrics').textContent = `${bridge.count} đang chạy · ${(performance.now() - start).toFixed(2)} ms dựng khung` +
    (frameDelta ? ` · ${Math.round(1000 / frameDelta)} FPS` : '');
}

function advance(now) {
  if (!playing) return;
  const frameDelta = Math.min(100, now - previousFrame);
  previousFrame = now;
  const next = Math.min(time + frameDelta / 1000 * Number(get('speed').value), duration());
  let from = time;
  timeline.forEach((cue, index) => {
    if (cue.time <= time || cue.time > next) return;
    simulate(from, cue.time);
    startCue(cue, index + 1);
    from = cue.time;
  });
  simulate(from, next);
  time = next;
  render(frameDelta);
  if (time === duration()) {
    if (!selected.loop && timeline.length === 0) { stop(); return; }
    resetPreview();
  }
  playingFrame = requestAnimationFrame(advance);
}

function refreshTimeline() {
  get('timeline').replaceChildren(...timeline.map(cue => {
    const row = document.createElement('li');
    row.textContent = `${cue.time.toFixed(2)} s · ${cue.id}`;
    return row;
  }));
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function recipe(atlas) {
  return { schemaVersion: 1, upstreamCommit: '5294518ce7c72e48b6100a744596e0acf57f2826',
    effectId: selected.id, options: configure(), scale: Number(controls.scale.value), layer: controls.layer.value,
    act: describeAct(module),
    cues: timeline.map(cue => ({ effectId: cue.id, startSeconds: cue.time, options: cue.options })), atlas };
}

get('play').onclick = () => {
  if (playing) { stop(); return; }
  if (!module || controls.reduced.checked) return;
  if (time === duration()) resetPreview();
  playing = true;
  previousFrame = performance.now();
  get('play').textContent = 'Tạm dừng';
  playingFrame = requestAnimationFrame(advance);
};
get('step').onclick = () => { stop(); if (selected) resetPreview(time + 1 / selected.fps); };
get('restart').onclick = () => { stop(); resetPreview(); };
get('seek').oninput = () => { stop(); resetPreview(Number(get('seek').value)); };
get('cue').onclick = () => {
  if (!module || !selected || timeline.length >= 12) return;
  stop();
  timeline.push({ time, id: selected.id, module, options: configure() });
  timeline.sort((a, b) => a.time - b.time);
  refreshTimeline();
  resetPreview(time);
};
get('clear-cues').onclick = () => { stop(); timeline.length = 0; refreshTimeline(); resetPreview(); };
get('recipe').onclick = () => {
  if (!module) return;
  download(new Blob([JSON.stringify(recipe(exportedAtlas), null, 2)], { type: 'application/json' }), 'soul-of-meal-fx.json');
};
get('atlas').onclick = () => {
  if (!module) return;
  stop();
  const effectId = selected.id;
  const { canvas: sheet, metadata } = bakeEffect(module, { ...configure(), actor }, controls.layer.value);
  sheet.toBlob(blob => { if (blob) download(blob, `${effectId.replace('/', '-')}.png`); });
  exportedAtlas = metadata;
};

for (const control of Object.values(controls)) control.addEventListener('change', () => {
  if (controls.reduced.checked) stop();
  exportedAtlas = undefined;
  get('play').disabled = controls.reduced.checked;
  resetPreview(time);
});
controls.reduced.checked = motion.matches;
get('play').disabled = motion.matches;
get('search').addEventListener('input', filter);
get('category').addEventListener('change', filter);
get('filter').addEventListener('change', filter);
list.addEventListener('change', () => { if (list.value) void select(list.value); });
addEventListener('pagehide', () => { stop(); bridge?.dispose(); });

Promise.all([loadHeroPreview(), loadImage(targetUrl)]).then(images => {
  [hero, target] = images;
  actor = hero.actor;
  filter();
}).catch(() => { description.textContent = 'Không tải được sprite xem trước.'; });
