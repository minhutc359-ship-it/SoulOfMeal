import bao from '../../../client/assets/original/actors/chr_banhbao_bachngoc.webp';
import pho from '../../../client/assets/original/actors/chr_pho_lamvu.webp';
import bun from '../../../client/assets/original/actors/chr_bunbo_holinh.webp';
import goi from '../../../client/assets/original/actors/chr_goicuon_diepnhi.webp';
import ca from '../../../client/assets/original/actors/chr_caphe_davu.webp';
import fungus from '../../../client/assets/original/actors/mob_mushroom_01.webp';
import pepper from '../../../client/assets/original/actors/mob_pepper_01.webp';
import { drawSprite, loadSprites } from '../adventure/art.ts';
import type { Sprite } from '../adventure/art.ts';
import { trails } from '../fx/art.ts';
import { fxOverlay, sceneEffects } from '../fx/scene.js';
import { COLUMNS, DEFENDERS, Defense, LANES, WAVE_COUNT, upgradeCost } from './defense.ts';
import type { Defender } from './defense.ts';

const shotArt = { bao: trails.light, pho: trails.water, bun: trails.fire, goi: trails.wood, ca: trails.shadow };
const cues = { bao: 'impacts/blunt-hit', pho: 'water/splash', bun: 'fire/flame-pillar', goi: 'nature/healing-bloom',
  ca: 'shadow/hex-sigil', gate: 'ui/heart-lost', deploy: 'spawn/poof', upgrade: 'ui/achievement' };
const portraits = { bao, pho, bun, goi, ca };

export function defenseView(host: HTMLElement, seed: number, enabled: () => boolean, signal: AbortSignal,
  difficulty: 'normal' | 'challenge', reduced: boolean) {
  const defense = new Defense(seed, difficulty);
  let unit: Defender = 'pho';
  let target = { lane: 0, column: 0 };
  let lastTick = -1;
  host.innerHTML = `
    <div class="arcade-score"><strong id="defense-gate"></strong><strong id="defense-broth"></strong><span id="defense-wave"></span></div>
    <div id="defense-shop" aria-label="Chọn Vị Linh"></div>
    <div class="defense-board">
      <div id="defense-grid" aria-label="Năm làn phòng thủ"></div>
      <div id="defense-markers" aria-hidden="true"></div>
    </div>
    <div class="actions"><button class="secondary" id="defense-upgrade" type="button">Nâng cấp</button>
      <button class="secondary" id="defense-sell" type="button">Bán</button></div>
    <p id="defense-feedback" role="status"></p>`;
  const get = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const upgrade = get<HTMLButtonElement>('defense-upgrade');
  const sell = get<HTMLButtonElement>('defense-sell');
  const grid = get('defense-grid');
  const messages = get('defense-feedback');
  const shop = get('defense-shop');
  const markerLayer = get('defense-markers');
  const canvas = fxOverlay(host.querySelector('.defense-board'), 400, 250);
  const context = canvas.getContext('2d');
  const fx = sceneEffects(canvas, Object.values(cues), { signal, reduced });
  let sprites: Map<string, Sprite> | undefined;
  void loadSprites(['mushroom', 'pepper']).then(loaded => {
    if (!signal.aborted) sprites = loaded;
  }).catch(() => {});
  const at = (lane: number, x: number) => ({ x: x / COLUMNS * canvas.width, y: (lane + .56) / LANES * canvas.height });
  const cells: HTMLButtonElement[] = [];
  const art = new Map<string, HTMLImageElement>();

  Object.entries(DEFENDERS).forEach(([id, spec]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.dataset.unit = id;
    button.textContent = `${spec.name} · ${spec.cost}`;
    button.title = spec.role;
    button.setAttribute('aria-pressed', String(id === unit));
    button.addEventListener('click', () => {
      unit = id as Defender;
      messages.textContent = `${spec.role}. Chọn ô trống để đặt ${spec.name}.`;
      shop.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    }, { signal });
    shop.append(button);
  });

  function select(lane: number, column: number, focus: boolean) {
    target = { lane, column };
    cells.forEach((cell, index) => { cell.tabIndex = index === lane * COLUMNS + column ? 0 : -1; });
    if (focus) cells[lane * COLUMNS + column]?.focus();
    lastTick = -1;
  }

  for (let lane = 0; lane < LANES; lane++) {
    for (let column = 0; column < COLUMNS; column++) {
      const cell = document.createElement('button');
      cell.className = 'defense-tile';
      cell.type = 'button';
      cell.tabIndex = lane === 0 && column === 0 ? 0 : -1;
      cell.addEventListener('click', () => {
        select(lane, column, false);
        if (!enabled()) return;
        const inside = defense.unitAt(lane, column);
        if (inside) messages.textContent = `${DEFENDERS[inside.kind].name} cấp ${inside.level}. Có thể nâng cấp hoặc bán.`;
        else if (defense.place(unit, lane, column)) {
          fx?.play(cues.deploy, at(lane, column + .5), { durationScale: .45 });
          messages.textContent = `Đã đặt ${DEFENDERS[unit].name}.`;
        } else messages.textContent = 'Chưa thể đặt quân. Kiểm tra nước dùng, thời gian hồi hoặc kẻ địch trong ô.';
      }, { signal });
      cell.addEventListener('keydown', event => {
        const nextLane = lane + (event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0);
        const nextColumn = column + (event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0);
        if (nextLane === lane && nextColumn === column) return;
        event.preventDefault();
        select(Math.max(0, Math.min(LANES - 1, nextLane)), Math.max(0, Math.min(COLUMNS - 1, nextColumn)), true);
      }, { signal });
      cells.push(cell);
      grid.append(cell);
    }
  }

  upgrade.addEventListener('click', () => {
    if (enabled() && defense.upgrade(target.lane, target.column)) {
      fx?.play(cues.upgrade, at(target.lane, target.column + .5), { durationScale: .55 });
      messages.textContent = 'Đã nâng cấp Vị Linh.';
    }
    lastTick = -1;
  }, { signal });
  sell.addEventListener('click', () => {
    if (enabled() && defense.sell(target.lane, target.column)) messages.textContent = 'Đã bán và hoàn lại một phần nước dùng.';
    lastTick = -1;
  }, { signal });

  return {
    hz: 30,
    advance: (ticks: number) => defense.advance(ticks),
    pendingEffects: () => Boolean(fx?.pending),
    render(seconds: number) {
      const state = defense.snapshot();
      if (lastTick === state.tick && !fx?.pending) return;
      lastTick = state.tick;
      get('defense-gate').textContent = `Cổng ${state.gate}/5`;
      get('defense-broth').textContent = `Nước dùng ${state.broth}`;
      get('defense-wave').textContent = state.untilWave ? `Đợt ${state.wave + 1} sau ${Math.ceil(state.untilWave / 30)}s`
        : `Đợt ${state.wave}/${WAVE_COUNT}`;
      const present = new Set<string>();
      for (const current of state.units) {
        const cell = cells[current.lane * COLUMNS + current.column]!;
        const key = `${current.key}:${current.kind}`;
        present.add(key);
        let image = art.get(key);
        if (!image) {
          image = document.createElement('img');
          image.src = portraits[current.kind];
          image.alt = '';
          cell.append(image);
          art.set(key, image);
        }
        cell.dataset.level = String(current.level);
      }
      for (const [key, img] of art) {
        if (present.has(key)) continue;
        delete img.parentElement!.dataset.level;
        img.remove();
        art.delete(key);
      }
      const occupied = new Map(state.units.map(item => [item.lane * COLUMNS + item.column, item]));
      cells.forEach((cell, index) => {
        const current = occupied.get(index);
        const label = `Làn ${Math.floor(index / COLUMNS) + 1}, ô ${index % COLUMNS + 1}` +
          (current ? `, ${DEFENDERS[current.kind].name} cấp ${current.level}, ${current.hp} HP` : ', trống');
        if (label !== cell.getAttribute('aria-label')) cell.setAttribute('aria-label', label);
        cell.toggleAttribute('data-selected', index === target.lane * COLUMNS + target.column);
      });
      const markers: HTMLElement[] = [];
      if (context) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingEnabled = false;
        fx?.tick(seconds);
        for (const event of defense.takeCues()) fx?.play(cues[event.kind], at(event.lane, event.x), {
          durationScale: .45, seconds: .35,
        });
        fx?.draw(context, 'back');
      }
      for (const enemy of state.enemies) {
        const id = enemy.kind === 'pepper' ? 'pepper' : 'mushroom';
        const sprite = sprites?.get(id);
        if (context && sprite) {
          const point = at(enemy.lane, Math.min(COLUMNS - .16, enemy.x));
          drawSprite(context, sprite, state.outcome ? 'idle' : 'walk', reduced ? 0 : state.tick, point.x, point.y + 19, -1, enemy.kind === 'boss' ? 58 : 42);
        } else {
          const image = document.createElement('img');
          image.alt = '';
          image.src = id === 'pepper' ? pepper : fungus;
          image.className = 'enemy';
          image.style.left = `${Math.min(97, enemy.x / COLUMNS * 100)}%`;
          image.style.top = `${(enemy.lane + .5) / LANES * 100}%`;
          markers.push(image);
        }
      }
      for (const shot of state.shots) {
        const icon = document.createElement('img');
        icon.alt = '';
        icon.src = shotArt[shot.kind];
        icon.className = 'defense-projectile';
        icon.style.left = `${shot.x / COLUMNS * 100}%`;
        icon.style.top = `${(shot.lane + .5) / LANES * 100}%`;
        markers.push(icon);
      }
      if (context) fx?.draw(context, 'front');
      markerLayer.replaceChildren(...markers);
      const focused = occupied.get(target.lane * COLUMNS + target.column);
      const upgradeLabel = focused && focused.level < 3 ? `Nâng cấp · ${upgradeCost(focused.level)}` : 'Nâng cấp';
      if (upgradeLabel !== upgrade.textContent) upgrade.textContent = upgradeLabel;
      upgrade.disabled = !enabled() || !focused || focused.level === 3 || state.broth < upgradeCost(focused.level);
      sell.disabled = !enabled() || !focused;
    },
    result() {
      const current = defense.snapshot();
      return current.outcome ? { title: current.outcome === 'won' ? 'Đã giữ được cổng làng' : 'Cổng làng thất thủ',
        value: { result: current.outcome, waves: current.completed } } : null;
    },
  };
}
