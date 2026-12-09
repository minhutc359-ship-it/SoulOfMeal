import { configureStrategyPreview } from '../../../client/src/main.js';
import { cardCues } from '../fx/card-cues.js';
import './strategy.css';
import { strategyDisplay } from './display.js';
import { towerRewards } from './tower-rewards.js';

let controller;
let paint;
function clear() {
  controller?.abort();
  controller = paint = undefined;
}
function cue(kind, at, point) {
  if (!at?.isConnected || document.querySelector('#app')?.dataset.motion === 'reduced') return;
  if (!paint) {
    controller = new AbortController();
    const aspect = innerWidth / innerHeight;
    const width = Math.min(880, Math.round(420 * aspect));
    paint = cardCues(document.body, { width, height: Math.min(900, Math.round(width / aspect)), signal: controller.signal });
    document.querySelector('[data-card-effects]').classList.add('strategy-effects');
  }
  const rect = at.getBoundingClientRect();
  const { x, y, element } = point ?? { x: .5, y: .55 };
  // Chess draws into a fixed-aspect canvas fitted inside the board.
  const scale = at instanceof HTMLCanvasElement ? Math.min(rect.width / at.width, rect.height / at.height) : 0;
  const w = scale ? at.width * scale : rect.width;
  const h = scale ? at.height * scale : rect.height;
  paint?.(kind, (rect.left + (rect.width - w) / 2 + w * x) / innerWidth,
    (rect.top + (rect.height - h) / 2 + h * y) / innerHeight, element);
}
window.addEventListener('resize', clear);
window.addEventListener('pagehide', clear);

const mode = new URL(location.href).searchParams.get('mode');
document.documentElement.classList.add('strategy-preview');
const display = strategyDisplay();
if (matchMedia('(display-mode: standalone)').matches) void display.enter();
configureStrategyPreview({
  mode: mode === 'gacha' ? 'gacha' : 'tcg', cue, clear, display, towerRewards,
  pending: () => Boolean(paint?.pending()),
});
document.addEventListener('click', event => {
  const button = event.target.closest?.('[data-strategy-landscape], [data-strategy-start], [data-page="tcg"], [data-enter]');
  if (button) void display.enter(button.hasAttribute('data-strategy-landscape'));
}, { capture: true });
