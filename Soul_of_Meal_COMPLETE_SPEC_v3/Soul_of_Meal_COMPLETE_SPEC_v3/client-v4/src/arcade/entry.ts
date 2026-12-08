import type { Save, SaveStore } from '../core/save.ts';
import { getSave } from '../adventure/progress.ts';
import { defenseView } from './defense-view.ts';
import { pinballView } from './pinball-view.ts';
import { mountRun } from './run.ts';
import '../adventure/play.css';
import './arcade.css';

export function mountArcade(host: HTMLElement, saves: SaveStore, onExit: (save: Save) => void) {
  const reduced = getSave(saves).settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let dispose: (() => void) | undefined;

  function menu() {
    dispose?.();
    const controller = new AbortController();
    const { signal } = controller;
    dispose = () => controller.abort();
    host.innerHTML = `
      <section class="adventure arcade" aria-labelledby="festival-title">
        <header class="play-header"><h2 id="festival-title" tabindex="-1">Lễ hội Vạn Vị</h2>
          <button class="secondary" id="festival-exit" type="button">Quay lại</button></header>
        <div class="festival-modes">
          <article><h3>Giữ cổng làng</h3><p>Đặt Vị Linh trên năm làn để chặn năm đợt quái.</p>
            <label>Độ khó <select id="defense-difficulty"><option value="normal">Thường</option>
              <option value="challenge">Thử thách</option></select></label>
            <button id="festival-defense" type="button">Mở phòng thủ</button></article>
          <article><h3>Pinball Hỏa Linh</h3><p>Giữ bi trên bàn và ghi điểm qua ba lượt phóng.</p>
            <button id="festival-pinball" type="button">Mở bàn pinball</button></article>
        </div>
      </section>`;
    const get = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
    get('festival-title').focus();
    get('festival-exit').addEventListener('click', () => onExit(getSave(saves)), { signal });
    get('festival-defense').addEventListener('click', () => {
      const difficulty = get<HTMLSelectElement>('defense-difficulty').value === 'challenge' ? 'challenge' : 'normal';
      dispose?.();
      dispose = mountRun(host, saves, 'defense', 'Giữ cổng làng',
        'Chọn Vị Linh và đặt vào ô trống. Cổng có 5 HP. Bảo vệ cổng qua cả 5 đợt.',
        (cabinet, seed, enabled, session) => defenseView(cabinet, seed, enabled, session, difficulty, reduced), menu);
    }, { signal });
    get('festival-pinball').addEventListener('click', () => {
      dispose?.();
      dispose = mountRun(host, saves, 'pinball', 'Pinball Hỏa Linh',
        'Giữ Space để lấy đà. Dùng hai mũi tên trái và phải hoặc nút cảm ứng để bật cần.',
        (cabinet, seed, enabled, session) => pinballView(cabinet, seed, enabled, session, reduced), menu);
    }, { signal });
    window.scrollTo(0, 0);
  }

  menu();
  return () => { dispose?.(); host.replaceChildren(); };
}
