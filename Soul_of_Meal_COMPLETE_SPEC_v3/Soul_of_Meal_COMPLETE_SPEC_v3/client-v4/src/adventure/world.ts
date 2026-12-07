import { FixedClock } from '../core/clock.ts';
import type { SaveStore } from '../core/save.ts';
import { artwork, drawSprite, imageAsset, loadSprites } from './art.ts';
import { direction } from './combat.ts';
import type { Encounter, Point } from './content.ts';
import { canvasPoint, movementControls, PAD } from './input.ts';
import { advanceQuest, cookMemory, getSave, stage } from './progress.ts';

export type Area = 'village' | 'forest';
type Landmark = Point & { id: string; name: string; icon: string };
type Transition = { area: Area } | { encounter: Encounter };

const maps: Record<Area, { title: string; start: Point; nodes: Landmark[] }> = {
  village: {
    title: 'Làng Khởi Vị', start: { x: 105, y: 210 },
    nodes: [
      { id: 'lilia', name: 'Lilia', icon: '◆', x: 171, y: 168 },
      { id: 'chest', name: 'Rương ký ức', icon: '▣', x: 226, y: 205 },
      { id: 'kitchen', name: 'Bếp làng', icon: '♨', x: 317, y: 185 },
      { id: 'training', name: 'Võ đường', icon: '✧', x: 343, y: 232 },
      { id: 'forest', name: 'Cổng vào rừng', icon: '➜', x: 429, y: 166 },
    ],
  },
  forest: {
    title: 'Rừng Nguyên Liệu', start: { x: 89, y: 205 },
    nodes: [
      { id: 'village', name: 'Về làng', icon: '←', x: 61, y: 177 },
      { id: 'clue', name: 'Vết tích mất vị', icon: '◇', x: 230, y: 178 },
      { id: 'grove', name: 'Bãi nấm', icon: '✦', x: 392, y: 171 },
    ],
  },
};

export function openWorld(host: HTMLElement, saves: SaveStore, initialArea: Area,
  transition: (next: Transition) => void, onReturn: () => void) {
  const scene = maps[initialArea];
  const controller = new AbortController();
  const { signal } = controller;
  const clock = new FixedClock();
  let position = { ...scene.start };
  let cursor: Point | null = null;
  let velocity: Point = { x: 0, y: 0 };
  let facing = 1;
  let tick = 0;
  let frame = 0;
  let ready = false;
  let busy = false;
  let near: Landmark | undefined;
  let onDialogClose: (() => void) | undefined;
  const reduce = getSave(saves).settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches;

  host.innerHTML = `
    <section class="field-shell world-shell" aria-labelledby="world-title" style="--field-art: url('${artwork[initialArea]}')">
      <div class="field-stage">
        <canvas id="world-canvas" class="field-canvas" width="480" height="270" tabindex="0"
          aria-label="Bản đồ đi bộ. Di chuyển bằng WASD hoặc chạm điểm đến."></canvas>
        <div class="world-quest">
          <strong>Món canh ký ức</strong>
          <p id="world-quest"></p>
        </div>
        ${PAD}
        <button id="world-interact" type="button" disabled><span>Tương tác</span><kbd>F</kbd></button>
        <div id="world-spots" aria-label="Địa điểm"></div>
        <p id="world-emote" class="field-hint" role="status">Đang tải khu vực…</p>
      </div>
      <header class="field-top">
        <h2 id="world-title" tabindex="-1"></h2>
        <div class="field-toolbar"><button id="world-back" type="button">Về hồ sơ</button></div>
      </header>
      <dialog id="world-dialog" aria-labelledby="world-dialog-title">
        <h3 id="world-dialog-title"></h3>
        <p id="world-dialog-line"></p>
        <form method="dialog" class="actions"><button id="world-dialog-ok" value="accept">Tiếp tục</button></form>
      </dialog>
    </section>`;
  const get = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const canvas = get<HTMLCanvasElement>('world-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const dialog = get<HTMLDialogElement>('world-dialog');
  const interact = get<HTMLButtonElement>('world-interact');
  const prompt = get('world-emote');
  const title = get('world-title');
  title.textContent = scene.title;
  title.focus();

  function objective() {
    const steps = {
      new: 'Nói chuyện với Lilia tại Làng Khởi Vị.',
      briefed: 'Mở rương ký ức để nhận dấu đường vào rừng.',
      ready: initialArea === 'village' ? 'Qua cổng làng để đến Rừng Nguyên Liệu.' : 'Kiểm tra dấu vết rồi vào bãi nấm đánh thức Nấm Vương.',
      recovered: 'Về bếp làng nấu canh thảo mộc bằng nguyên liệu vừa nhận.',
      cooked: 'Mang món ăn ký ức đến Lilia để đón Diệp Nhi.',
      completed: 'Đã khôi phục ký ức của Diệp Nhi. Bạn có thể luyện tập hoặc quay lại bãi nấm.',
    };
    get('world-quest').textContent = steps[stage(getSave(saves))];
  }
  objective();

  function say(name: string, line: string, confirm = 'Tiếp tục', accept?: () => void) {
    get('world-dialog-title').textContent = name;
    get('world-dialog-line').textContent = line;
    get('world-dialog-ok').textContent = confirm;
    onDialogClose = accept;
    dialog.returnValue = '';
    dialog.showModal();
    clear();
  }

  dialog.addEventListener('close', () => {
    const accepted = dialog.returnValue === 'accept' ? onDialogClose : undefined;
    onDialogClose = undefined;
    if (accepted) accepted();
    canvas.focus();
  }, { signal });

  async function record(task: () => Promise<boolean>, success: () => void) {
    if (busy || signal.aborted) return;
    busy = true;
    try {
      const saved = await task();
      if (!signal.aborted) {
        objective();
        if (saved) success();
      }
    } catch {
      if (!signal.aborted) prompt.textContent = 'Chưa lưu được tiến độ. Hãy tương tác lại.';
    } finally { busy = false; }
  }

  let noticedClue = false;

  function useLandmark() {
    if (!near || busy || !ready || dialog.open) return;
    cursor = null;
    const current = stage(getSave(saves));
    switch (near.id) {
      case 'lilia':
        if (current === 'new') say('Lilia',
          'Từ đêm Thất Vị, món canh của làng bỗng mất mùi. Trong rương có hương liệu cũ và dấu đường vào rừng. Giúp mình tìm Diệp Nhi nhé?',
          'Nhận nhiệm vụ', () => void record(() => advanceQuest(saves, 'new', 'briefed'),
            () => { prompt.textContent = 'Đã nhận nhiệm vụ Món canh ký ức.'; }));
        else if (current === 'cooked') say('Lilia', 'Mùi thơm này… Diệp Nhi đã nhớ được lối về làng.',
          'Đón Diệp Nhi', () => void record(() => advanceQuest(saves, 'cooked', 'completed'),
            () => { prompt.textContent = 'Hoàn thành Chương I. Đã mở liên kết với Diệp Nhi.'; }));
        else if (current === 'completed') say('Lilia', 'Mỗi lần bếp nổi lửa, Diệp Nhi lại mang vào một nhánh rau thơm.');
        else say('Lilia', 'Mình sẽ chờ ở đây. Bạn có thể xem mục tiêu Món canh ký ức trên bản đồ.');
        break;
      case 'chest':
        if (current === 'new') say('Rương ký ức', 'Lilia đang giữ chìa khóa. Hãy gặp cô ấy trước.');
        else if (current === 'briefed') say('Rương ký ức', 'Trong rương có mảnh bản đồ dẫn ra Rừng Nguyên Liệu.',
          'Lấy bản đồ', () => void record(() => advanceQuest(saves, 'briefed', 'ready'),
            () => { prompt.textContent = 'Đã mở cổng vào Rừng Nguyên Liệu.'; }));
        else say('Rương ký ức', 'Bạn đã lấy bản đồ trong rương.');
        break;
      case 'kitchen':
        if (current === 'recovered') say('Bếp làng', 'Canh thảo mộc cần 2 thảo mộc rừng.',
          'Nấu canh thảo mộc', () => void record(() => cookMemory(saves),
            () => { prompt.textContent = 'Đã nấu canh. Hãy đem món ăn đến Lilia.'; }));
        else if (current === 'cooked' || current === 'completed') say('Bếp làng', 'Công thức canh thảo mộc đã được ghi vào sổ món.');
        else say('Bếp làng', 'Hãy mang thảo mộc và công thức từ bãi nấm về.');
        break;
      case 'training':
        transition({ encounter: 'training' });
        break;
      case 'forest':
        if (current === 'new' || current === 'briefed') say('Cổng vào rừng', 'Cần mảnh bản đồ trong rương ký ức để tìm đường.');
        else transition({ area: 'forest' });
        break;
      case 'village':
        transition({ area: 'village' });
        break;
      case 'clue':
        say('Vết tích mất vị', 'Dấu bào tử dẫn về bãi nấm. Khi Nấm Vương gọi bào tử, hãy bước ra khỏi vòng báo động.',
          'Ghi nhớ', () => { noticedClue = true; prompt.textContent = 'Đã tìm đường vào bãi nấm.'; });
        break;
      case 'grove':
        if (!noticedClue && current === 'ready') say('Bãi nấm', 'Dấu vết ở giữa rừng có thể chỉ cách đi qua bãi nấm.');
        else transition({ encounter: 'forest' });
        break;
    }
  }

  const clear = movementControls(host, signal, point => {
    velocity = point;
    if (point.x || point.y) cursor = null;
  }, () => ready && !dialog.open && !busy, code => {
    if (code !== 'KeyF') return false;
    useLandmark();
    return true;
  });
  const spots = get('world-spots');
  for (const node of scene.nodes) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = node.name;
    button.addEventListener('click', () => {
      if (!ready) return;
      cursor = node;
      canvas.focus();
    }, { signal });
    spots.append(button);
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button === 0 && ready && !dialog.open) cursor = canvasPoint(canvas, event);
  }, { signal });
  interact.addEventListener('click', useLandmark, { signal });
  get('world-back').addEventListener('click', onReturn, { signal });

  function update(ticks: number) {
    if (dialog.open) return;
    for (let i = 0; i < ticks; i++) {
      tick++;
      const toward = cursor ? { x: cursor.x - position.x, y: cursor.y - position.y } : velocity;
      const distance = Math.hypot(toward.x, toward.y);
      if (distance === 0 || (cursor && distance < 3)) { cursor = null; continue; }
      const vector = direction(toward);
      if (vector.x) facing = vector.x < 0 ? -1 : 1;
      const speed = Math.min(4.6, distance > 2 ? distance : 4.6);
      position = { x: Math.max(24, Math.min(456, position.x + vector.x * speed)),
        y: Math.max(109, Math.min(241, position.y + vector.y * speed)) };
    }
    const next = scene.nodes.find(node => Math.hypot(node.x - position.x, node.y - position.y) <= 24);
    if (next !== near) {
      near = next;
      interact.disabled = !near;
      interact.querySelector('span')!.textContent = near?.name ?? 'Tương tác';
    }
  }

  void Promise.all([imageAsset(artwork[initialArea]), loadSprites(['travel']), imageAsset(artwork.lilia)])
    .then(([backdrop, sprites, lilia]) => {
      if (signal.aborted || !ctx) return;
      ready = true;
      prompt.textContent = 'Đi bộ bằng WASD, kéo cần hoặc chạm bản đồ.';
      let last = performance.now();
      function render(now: number) {
        const delta = now - last;
        last = now;
        clock.advance(delta, update);
        const paint = ctx!;
        paint.imageSmoothingEnabled = false;
        paint.drawImage(backdrop, 0, 0, 480, 270);
        const shade = paint.createLinearGradient(0, 0, 0, 270);
        shade.addColorStop(0, '#17171924');
        shade.addColorStop(1, '#1e1c1550');
        paint.fillStyle = shade;
        paint.fillRect(0, 0, 480, 270);
        for (const node of scene.nodes) {
          if (node.id === 'lilia') paint.drawImage(lilia, node.x - 25, node.y - 57, 50, 58);
          paint.strokeStyle = node === near ? '#ffe4a1' : '#f2cf8d90';
          paint.fillStyle = '#302417b8';
          paint.beginPath();
          paint.ellipse(node.x, node.y, 12, 7, 0, 0, 2 * Math.PI);
          paint.fill();
          paint.stroke();
          paint.font = 'bold 12px system-ui';
          paint.fillStyle = '#ffe7b0';
          paint.textAlign = 'center';
          paint.fillText(node.icon, node.x, node.y + 4);
          paint.font = '600 9px system-ui';
          paint.strokeStyle = '#211813';
          paint.lineWidth = 2.5;
          paint.strokeText(node.name, node.x, node.y + 18);
          paint.fillText(node.name, node.x, node.y + 18);
          paint.lineWidth = 1;
        }
        drawSprite(paint, sprites.get('travel')!, cursor || velocity.x || velocity.y ? 'walk' : 'idle',
          reduce ? 0 : tick, position.x, position.y, facing, 55);
        frame = requestAnimationFrame(render);
      }
      frame = requestAnimationFrame(render);
    }).catch(() => { if (!signal.aborted) prompt.textContent = 'Chưa tải được bản đồ. Quay lại hồ sơ rồi mở lại khu vực.'; });

  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    if (dialog.open) dialog.close();
  };
}
