import bao from '../../../client/assets/original/actors/chr_banhbao_bachngoc.webp';
import pho from '../../../client/assets/original/actors/chr_pho_lamvu.webp';
import bun from '../../../client/assets/original/actors/chr_bunbo_holinh.webp';
import goi from '../../../client/assets/original/actors/chr_goicuon_diepnhi.webp';
import ca from '../../../client/assets/original/actors/chr_caphe_davu.webp';
import fungus from '../../../client/assets/original/actors/mob_mushroom_01.webp';
import pepper from '../../../client/assets/original/actors/mob_pepper_01.webp';
import { COLUMNS, DEFENDERS, Defense, LANES, WAVE_COUNT, upgradeCost } from './defense.ts';
import type { Defender } from './defense.ts';

const portraits = { bao, pho, bun, goi, ca };

export function defenseView(host: HTMLElement, seed: number, enabled: () => boolean, signal: AbortSignal,
  difficulty: 'normal' | 'challenge') {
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
        else messages.textContent = defense.place(unit, lane, column) ? `Đã đặt ${DEFENDERS[unit].name}.`
          : 'Chưa thể đặt quân. Kiểm tra nước dùng, thời gian hồi hoặc kẻ địch trong ô.';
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
    if (enabled() && defense.upgrade(target.lane, target.column)) messages.textContent = 'Đã nâng cấp Vị Linh.';
    lastTick = -1;
  }, { signal });
  sell.addEventListener('click', () => {
    if (enabled() && defense.sell(target.lane, target.column)) messages.textContent = 'Đã bán và hoàn lại một phần nước dùng.';
    lastTick = -1;
  }, { signal });

  return {
    hz: 30,
    advance: (ticks: number) => defense.advance(ticks),
    render() {
      const state = defense.snapshot();
      if (lastTick === state.tick && enabled()) return;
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
        cell.setAttribute('aria-label', `Làn ${Math.floor(index / COLUMNS) + 1}, ô ${index % COLUMNS + 1}` +
          (current ? `, ${DEFENDERS[current.kind].name} cấp ${current.level}, ${current.hp} HP` : ', trống'));
        cell.toggleAttribute('data-selected', index === target.lane * COLUMNS + target.column);
      });
      const markers: HTMLElement[] = state.enemies.map(enemy => {
        const image = document.createElement('img');
        image.alt = '';
        image.src = enemy.kind === 'pepper' ? pepper : fungus;
        image.className = enemy.kind === 'boss' ? 'enemy elite' : 'enemy';
        image.style.left = `${Math.min(97, enemy.x / COLUMNS * 100)}%`;
        image.style.top = `${(enemy.lane + .5) / LANES * 100}%`;
        if (enemy.slow > state.tick) image.classList.add('slowed');
        return image;
      });
      for (const shot of state.shots) {
        const spark = document.createElement('span');
        spark.className = 'defense-spark';
        spark.style.left = `${shot.x / COLUMNS * 100}%`;
        spark.style.top = `${(shot.lane + .5) / LANES * 100}%`;
        markers.push(spark);
      }
      markerLayer.replaceChildren(...markers);
      const focused = occupied.get(target.lane * COLUMNS + target.column);
      upgrade.textContent = focused && focused.level < 3 ? `Nâng cấp · ${upgradeCost(focused.level)}` : 'Nâng cấp';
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
