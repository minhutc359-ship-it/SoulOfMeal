import { combatTracker } from './advice.js';
import { BOARD_SPRITE } from '../../../client/src/render/boardSprites.js';
import { canvasContext, canvasResolution } from '../../../client/src/render/canvasSurface.js';
import { rigMotion } from '../../../client/src/render/spiritRig.js';
import { shieldArt, trails } from '../fx/art.ts';

// Rows are displayed top first. The simulation uses the bottom-left origin.
// Use actual centers (including alternating row offsets and the divider).
const slot = (x, y) => (7 - y) * 7 + x;
const mix = (a, b, t) => a + (b - a) * t;
export function project(cells, x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const row = (r, key) => mix(cells[slot(i, r)][key], cells[slot(Math.ceil(x), r)][key], x - i);
  const axis = key => mix(row(j, key), row(Math.ceil(y), key), y - j);
  return { x: axis('x'), y: axis('y') };
}

function sprite(canvas, replay, actor) {
  if (!(canvas instanceof HTMLCanvasElement)) return;
  const { width, height, x, baseline, scale } = BOARD_SPRITE;
  const ctx = canvasContext(canvas, canvasResolution(canvas, width, height, true), width, height);
  if (!ctx) return;
  const frame = actor.player.snapshot();
  const { action, timing } = actor;
  const id = action?.id ?? frame.requestedClipId;
  const rig = replay.renderer.rigs?.get(actor.id);
  const clip = rig?.clips[id];
  const progress = action && !replay.reducedMotion
    ? (replay.elapsed - action.start) / (action.end - action.start) : frame.motionPhase;
  ctx.clearRect(0, 0, width, height);
  if (clip) {
    const phase = rigMotion(clip, progress, timing?.id === id ? timing : null, replay.elapsed * 1000);
    if (rig.draw(ctx, { id, phase }, x, baseline, frame.direction, scale)) return;
  }
  replay.renderer.drawSprite(ctx, actor.id, frame, x, baseline + 2, { scale: .61 });
}

function freeze(root, phase, label) {
  const match = root.querySelector('.chess-match');
  match.dataset.livePhase = phase;
  for (const element of root.querySelectorAll('.chess-grid,.chess-bench,.chess-controls > :not(.live-tools),[data-chess-scout],[data-chess-inspect]')) {
    element.inert = true;
  }
  const status = root.querySelector('.chess-hud > div:last-child');
  status.querySelector('small').textContent = label;
  const clock = status.querySelector('b');
  clock.classList.remove('clock-urgent');
  clock.textContent = phase === 'lock' ? '1 s' : '—';
  return clock;
}

function start(root, replay, controls) {
  const clock = freeze(root, 'combat', 'Giao tranh');
  const board = root.querySelector('.chess-formation');
  const cells = [...board.querySelectorAll('.chess-cell')];
  const pieces = new Map(), fx = new Map();
  const tools = document.createElement('div');
  tools.className = 'live-tools';
  tools.innerHTML = controls;
  root.querySelector('.chess-controls').append(tools);
  const progress = tools.querySelector('progress');
  const layer = board.querySelector('.live-pieces') ?? document.createElement('div');
  layer.className = 'live-pieces';
  board.prepend(layer);
  for (const actor of replay.actors.values()) {
    const index = slot(actor.x, actor.y);
    const cell = cells[index];
    let piece = layer.querySelector('[data-start="' + index + '"]');
    if (!piece) {
      piece = document.createElement('div');
      piece.className = 'live-piece ' + actor.team;
      piece.dataset.start = index;
      const original = cell.querySelector('.board-chibi,.chess-portrait');
      if (original) {
        original.removeAttribute('data-chibi-id');
        piece.append(original);
      }
      piece.insertAdjacentHTML('beforeend', '<div class="live-bars"><b></b><i></i><span></span></div>');
      const bubble = new Image();
      bubble.className = 'live-shield';
      bubble.alt = '';
      bubble.src = shieldArt;
      piece.append(bubble);
      layer.append(piece);
    }
    piece.querySelector('span').textContent = '★'.repeat(actor.star || 1);
    pieces.set(actor.actorId, { piece, image: piece.querySelector('.board-chibi,.chess-portrait'),
      hp: piece.querySelector('b'), mana: piece.querySelector('i'), shield: piece.querySelector('.live-shield') });
  }
  // Score only events already presented. Pausing, resuming and scrubbing
  // never read a future hit or alter the authoritative outcome.
  const report = root.querySelector('.formation-coach');
  report.innerHTML = '<b>Sát thương đội bạn</b><ol></ol>';
  const scorecard = report.querySelector('ol');
  const summary = document.createElement('strong');
  summary.className = 'live-summary';
  progress.before(summary);
  const tracker = combatTracker(replay.combat);
  const rows = new Map();
  let eventIndex = 0, damage = 0, incoming = 0;
  for (const actor of replay.actors.values()) {
    if (actor.team !== 'player') continue;
    const item = document.createElement('li');
    item.innerHTML = '<span></span><b>0</b><meter min="0" max="1" value="0"></meter>';
    item.querySelector('span').textContent = actor.display_name;
    scorecard.append(item);
    rows.set(actor.actorId, { item, total:0 });
  }
  function updateReport() {
    while (eventIndex < replay.eventIndex) {
      const event = replay.combat.events[eventIndex++];
      const value = tracker.record(event);
      if (!value) continue;
      const row = rows.get(event.source_id);
      if (!row) incoming += value;
      else {
        damage += value;
        row.total += value;
        row.item.querySelector('b').textContent = row.total;
        for (const entry of rows.values()) {
          const meter = entry.item.querySelector('meter');
          meter.max = Math.max(1,damage);
          meter.value = entry.total;
          entry.item.style.order = String(-entry.total);
        }
      }
    }
    const text = 'Gây ' + damage + '   ·   Nhận ' + incoming;
    if (summary.textContent !== text) summary.textContent = text;
  }
  let points;
  function measure() {
    const base = layer.getBoundingClientRect();
    points = cells.map(cell => {
      const box = cell.getBoundingClientRect();
      return { x: box.x - base.x + box.width / 2, y: box.y - base.y + box.height / 2,
        width: cell.clientWidth, height: cell.clientHeight };
    });
    for (const {piece} of pieces.values()) {
      const {width, height} = points[Number(piece.dataset.start)];
      piece.style.width = width + 'px';
      piece.style.height = height + 'px';
    }
  }
  function effect(key, className) {
    if (!fx.has(key)) {
      const node = document.createElement('div');
      node.className = className;
      layer.append(node);
      fx.set(key, node);
    }
    return fx.get(key);
  }
  function paint(limited) {
    const at = actor => project(points, actor.viewX, actor.viewY);
    const alive = { enemy: 0, player: 0 };
    for (const actor of replay.actors.values()) {
      const { piece, image, hp, mana, shield } = pieces.get(actor.actorId);
      const { x, y } = at(actor);
      const fall = !replay.reducedMotion && actor.fallUntil > replay.elapsed;
      piece.hidden = !actor.hp && !fall;
      if (piece.hidden) continue;
      if (actor.hp) alive[actor.team]++;
      piece.style.opacity = actor.hp ? '1' : String(Math.min(1, (actor.fallUntil - replay.elapsed) / .36));
      piece.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)';
      piece.style.zIndex = String(Math.round(y));
      hp.style.width = actor.hp / actor.maxHp * 100 + '%';
      mana.style.width = Math.min(100, actor.mana || 0) + '%';
      shield.hidden = !actor.shield;
      sprite(image, replay, actor);
    }
    const score = alive.player + ' / ' + alive.enemy;
    if (clock.textContent !== score) clock.textContent = score;
    progress.value = Math.min(1, replay.elapsed / replay.duration);
    updateReport();
    const active = new Set();
    for (const impact of replay.impacts) {
      if (!impact.text) continue;
      active.add(impact);
      const node = effect(impact, 'live-hit ' + impact.kind);
      const p = (replay.elapsed - impact.start) / (impact.end - impact.start);
      const {x, y} = at(replay.actors.get(impact.targetId));
      node.textContent = impact.text;
      node.style.opacity = String(Math.min(1, (1 - p) * 4));
      node.style.transform = 'translate(' + x + 'px,' + (y - (replay.reducedMotion ? 0 : p * 26)) + 'px) translate(-50%,-165%)';
    }
    if (!limited && !replay.reducedMotion) for (const { source, target, contact } of replay.approaching) {
      const p = Math.max(0, 1 - (contact - replay.elapsed) / .20);
      const ranged = ['mage','support','ranged'].includes(source.job);
      if (!ranged && p < .54) continue;
      const a = at(source), b = at(target);
      const key = source.actorId;
      active.add(key);
      const node = effect(key, 'live-trail');
      const t = ranged ? Math.pow(p, 1.65) : .76;
      const x = mix(a.x, b.x, t), y = mix(a.y, b.y, t) - 9 - (ranged ? Math.sin(Math.PI * t) * 13 : 0);
      node.style.backgroundImage = 'url("' + (trails[source.element] ?? trails.light) + '")';
      node.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) rotate(' +
        Math.atan2(b.y - a.y, b.x - a.x) + 'rad) scale(' + (.5 + .6 * p) + ')';
    }
    for (const [key,node] of fx) if (!active.has(key)) { node.remove(); fx.delete(key); }
  }
  measure();
  paint(false);
  const resize = new ResizeObserver(() => { measure(); paint(root.dataset.motion === 'reduced'); });
  resize.observe(board);
  return {
    paint,
    target: id => pieces.get(id)?.piece,
    stop() {
      resize.disconnect();
      tools.remove();
      for (const node of fx.values()) node.remove();
    },
  };
}
export const liveBoard = { start, freeze };
