import { FixedClock } from '../core/clock.ts';
import { sceneEffects } from '../fx/scene.js';
import type { SaveStore } from '../core/save.ts';
import { artwork, drawSprite, imageAsset, loadSprites, storyArt } from './art.ts';
import { direction } from './combat.ts';
import type { Encounter, Point } from './content.ts';
import { canvasPoint, movementControls, PAD } from './input.ts';
import { advanceForestTrail, advanceQuest, cookMemory, forestTrailProgress, getSave, stage, storyAdvance, storyProgress, storyStep } from './progress.ts';

import type { TwilightChoice } from './progress.ts';
import { CHAPTERS, isStoryRegion, STORY_REGIONS, STORY_STEPS } from './story-content.ts';
import type { StoryRegion } from './story-content.ts';
import { currentStoryArea, mountStoryPuzzle, showJournal, storyMission } from './story-world.ts';
import { FOREST_TRAIL, STORY_TRAILS } from './story-trail.ts';
import type { TrailStep } from './story-trail.ts';

export type Area = 'village' | 'forest' | StoryRegion;
type Landmark = Point & { id: string; name: string; icon: string };
type Transition = { area: Area } | { encounter: Encounter } | { cinematic: 'opening' | 'epilogue'; destination: Area };
const ambience = {
  village: 'fire/campfire', forest: 'weather/fireflies', caldera: 'fire/brazier', river: 'water/fountain',
  snow: 'weather/snow', storm: 'lightning/spark-arc', eclipse: 'fire/spirit-flame', ruins: 'arcane/rune-circle',
} as const;
const trailSteps = ['search', 'help'] as const;
const trailNodes = (trail: typeof FOREST_TRAIL): Landmark[] => trailSteps.map(id => ({
  id, name: trail[id].title, icon: '◇', x: trail[id].x, y: trail[id].y,
}));

const maps: Record<'village' | 'forest', { title: string; start: Point; nodes: Landmark[] }> = {
  village: {
    title: 'Làng Khởi Vị', start: { x: 105, y: 210 },
    nodes: [
      { id: 'lilia', name: 'Lilia', icon: '◆', x: 171, y: 168 },
      { id: 'chest', name: 'Rương ký ức', icon: '▣', x: 226, y: 205 },
      { id: 'kitchen', name: 'Bếp làng', icon: '♨', x: 317, y: 185 },
      { id: 'training', name: 'Võ đường', icon: '✧', x: 343, y: 232 },
      { id: 'forest', name: 'Cổng vào rừng', icon: '➜', x: 429, y: 166 },
      { id: 'route', name: 'Đường viễn hành', icon: '◇', x: 421, y: 228 },
    ],
  },
  forest: {
    title: 'Rừng Nguyên Liệu', start: { x: 89, y: 205 },
    nodes: [
      { id: 'village', name: 'Về làng', icon: '←', x: 61, y: 177 },
      ...trailNodes(FOREST_TRAIL),
      { id: 'clue', name: 'Vết tích mất vị', icon: '◇', x: 230, y: 178 },
      { id: 'grove', name: 'Bãi nấm', icon: '✦', x: 392, y: 171 },
    ],
  },
};

export function openWorld(host: HTMLElement, saves: SaveStore, initialArea: Area,
  transition: (next: Transition) => void, onReturn: () => void) {
  const region = isStoryRegion(initialArea) ? initialArea : undefined;
  const chapter = region ? CHAPTERS[region] : undefined;
  const scene = chapter ? {
    title: chapter.name, start: { x: 85, y: 194 },
    nodes: [
      { ...chapter.points[0], id: 'guide', name: chapter.guide, icon: '◆' },
      ...trailNodes(STORY_TRAILS[region!]),
      { ...chapter.points[1], id: 'evidence', name: chapter.clue, icon: '◇' },
      { ...chapter.points[2], id: 'mechanism', name: chapter.mechanism, icon: '✧' },
      { ...chapter.points[3], id: 'gate', name: chapter.gate, icon: '✦' },
      { x: 43, y: 227, id: 'return', name: 'Về làng', icon: '←' },
    ],
  } : maps[initialArea as keyof typeof maps];
  const backdropUrl = chapter ? storyArt(chapter.scene) : artwork[initialArea as keyof typeof maps];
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
  let target = '';
  let onDialogClose: (() => void) | undefined;
  const reduce = getSave(saves).settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches;

  host.innerHTML = `
    <section class="field-shell world-shell" aria-labelledby="world-title" style="--field-art: url('${backdropUrl}')">
      <div class="field-stage">
        <canvas id="world-canvas" class="field-canvas" width="480" height="270" tabindex="0"
          aria-label="Bản đồ đi bộ. Di chuyển bằng WASD hoặc chạm điểm đến."></canvas>
        <div class="world-quest">
          <strong id="world-quest-title"></strong>
          <p id="world-quest"></p>
          <button id="world-go" class="secondary" type="button" disabled>Đi tới mục tiêu</button>
        </div>
        ${PAD}
        <button id="world-interact" type="button" disabled><span>Tương tác</span><kbd>F</kbd></button>
        <details id="world-map" class="world-map">
          <summary>Bản đồ</summary><div id="world-spots" aria-label="Địa điểm"></div>
        </details>
        <p id="world-emote" class="field-hint" role="status">Đang tải khu vực…</p>
      </div>
      <header class="field-top">
        <h2 id="world-title" tabindex="-1"></h2>
        <div class="field-toolbar">
          <button id="world-journal" type="button">Nhật ký</button>
          <button id="world-back" type="button">Về hồ sơ</button>
        </div>
      </header>
      <dialog id="world-dialog" aria-labelledby="world-dialog-title">
        <h3 id="world-dialog-title"></h3>
        <p id="world-dialog-line"></p>
        <form method="dialog" class="actions">
          <button id="world-dialog-ok" value="accept">Tiếp tục</button>
          <button id="world-dialog-alternate" class="secondary" value="alternate" hidden></button>
        </form>
      </dialog>
      <dialog id="world-log" class="story-dialog" aria-labelledby="journal-title">
        <h3 id="journal-title">Nhật ký hành trình</h3><p id="journal-current"></p><ol></ol>
        <form method="dialog" id="journal-actions" class="actions">
          <button id="journal-resume" value="resume" hidden>Tiếp tục hành trình</button>
          <button class="secondary" value="opening">Xem mở đầu</button>
          <button id="journal-ending" class="secondary" value="epilogue" hidden>Xem hồi kết</button>
          <button class="secondary" value="close" autofocus>Đóng</button>
        </form>
      </dialog>
      <dialog id="world-puzzle" class="story-dialog" aria-labelledby="puzzle-title">
        <h3 id="puzzle-title"></h3><p id="puzzle-task"></p>
        <details><summary>Xem lại manh mối</summary><p id="puzzle-clue"></p></details>
        <div class="puzzle-options"></div><p role="status"></p>
        <form method="dialog" class="actions">
          <button id="puzzle-reset" class="secondary" type="button">Làm lại</button>
          <button id="puzzle-close" class="secondary" value="close">Đóng</button>
        </form>
      </dialog>
    </section>`;
  const get = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const canvas = get<HTMLCanvasElement>('world-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const worldFx = sceneEffects(canvas, [ambience[initialArea], 'pickups/chest-open', 'ui/quest-complete',
    'pickups/key-glint', 'nature/healing-bloom'], { reduced: reduce, signal });
  void worldFx?.ready.then(() => worldFx.play(ambience[initialArea],
    { x: initialArea === 'village' ? 313 : 258, y: 120 }, { ambient: true, seed: 24 }));
  const dialog = get<HTMLDialogElement>('world-dialog');
  const interact = get<HTMLButtonElement>('world-interact');
  const prompt = get('world-emote');
  const journal = get<HTMLDialogElement>('world-log');
  const puzzle = get<HTMLDialogElement>('world-puzzle');
  const map = get<HTMLDetailsElement>('world-map');
  const go = get<HTMLButtonElement>('world-go');
  const hasModal = () => dialog.open || journal.open || puzzle.open;
  let visibleNodes = scene.nodes;
  let onAlternate: (() => void) | undefined;
  const title = get('world-title');
  title.textContent = scene.title;
  title.focus();

  function objective() {
    const saved = getSave(saves);
    const current = stage(saved);
    const mission = region ? storyMission(saved, region) : undefined;
    if (mission) {
      target = mission.target;
      get('world-quest-title').textContent = mission.title;
      get('world-quest').textContent = mission.text;
    } else {
      const done = storyProgress(saved).completed === STORY_REGIONS.length;
      const forestTrail = forestTrailProgress(saved);
      const trail = forestTrail === 2 ? undefined : trailSteps[forestTrail];
      const steps = {
        new: ['Nói chuyện với Lilia tại Làng Khởi Vị.', 'lilia'],
        briefed: ['Mở rương ký ức để nhận dấu đường vào rừng.', 'chest'],
        ready: initialArea === 'village' ? ['Qua cổng làng để đến Rừng Nguyên Liệu.', 'forest']
          : trail ? [FOREST_TRAIL[trail].objective, trail]
          : saved.quest.v4ForestClue ? ['Đến bãi nấm để đối đầu Nấm Vương.', 'grove']
          : ['Kiểm tra dấu vết trên đường vào bãi nấm.', 'clue'],
        recovered: initialArea === 'village' ? ['Nấu canh thảo mộc tại bếp làng.', 'kitchen']
          : ['Về bếp làng nấu canh thảo mộc.', 'village'],
        cooked: initialArea === 'village' ? ['Mang món canh đến Lilia để đón Diệp Nhi.', 'lilia']
          : ['Mang món canh về làng để đón Diệp Nhi.', 'village'],
        completed: done ? ['Bữa cơm Vạn Vị đã sẵn sàng. Có thể xem lại hồi kết trong Nhật ký.', 'lilia']
          : initialArea === 'forest' ? ['Về làng để tiếp tục hành trình.', 'village']
          : ['Ra Đường viễn hành để tiếp tục câu chuyện.', 'route'],
      };
      target = steps[current][1]!;
      get('world-quest-title').textContent = done ? 'Vạn Vị đã trở về'
        : current === 'completed' ? 'Tiếp tục hành trình' : 'Món canh ký ức';
      get('world-quest').textContent = steps[current][0]!;
    }
    const progress = region ? storyStep(saved, region) : undefined;
    const stageIndex = progress === 'complete' ? STORY_STEPS.length : progress && progress !== 'locked' ? STORY_STEPS.indexOf(progress) : -1;
    visibleNodes = scene.nodes.filter(node => {
      if (node.id === 'route') return current === 'completed';
      if (node.id !== 'search' && node.id !== 'help') return true;
      return region ? stageIndex >= STORY_STEPS.indexOf(node.id) : forestTrailProgress(saved) >= trailSteps.indexOf(node.id);
    });
    for (const button of get('world-spots').querySelectorAll<HTMLButtonElement>('button')) {
      button.hidden = !visibleNodes.some(node => node.id === button.dataset.landmark);
    }
  }
  objective();

  function say(name: string, line: string, confirm = 'Tiếp tục', accept?: () => void,
    alternate?: { label: string; action: () => void }) {
    get('world-dialog-title').textContent = name;
    get('world-dialog-line').textContent = line;
    get('world-dialog-ok').textContent = confirm;
    onDialogClose = accept;
    onAlternate = alternate?.action;
    const alternative = get<HTMLButtonElement>('world-dialog-alternate');
    alternative.hidden = !alternate;
    alternative.textContent = alternate?.label ?? '';
    dialog.returnValue = '';
    dialog.showModal();
    clear();
  }

  dialog.addEventListener('close', () => {
    const accepted = dialog.returnValue === 'accept' ? onDialogClose
      : dialog.returnValue === 'alternate' ? onAlternate : undefined;
    onDialogClose = onAlternate = undefined;
    if (accepted) accepted();
    if (!hasModal()) canvas.focus();
  }, { signal });

  async function record(task: () => Promise<boolean>, success?: () => void) {
    if (busy || signal.aborted) return;
    busy = true;
    const landmark = near;
    try {
      const saved = await task();
      if (!signal.aborted) {
        objective();
        if (saved) {
          if (landmark) worldFx?.play(landmark.id === 'chest' ? 'pickups/chest-open'
            : landmark.id === 'search' ? 'pickups/key-glint'
            : landmark.id === 'help' ? 'nature/healing-bloom' : 'ui/quest-complete', landmark, { durationScale: .6, seconds: .8 });
          success?.();
        }
      }
    } catch {
      if (!signal.aborted) prompt.textContent = 'Chưa lưu được tiến độ. Hãy tương tác lại.';
    } finally { busy = false; }
  }

  function talk(lines: readonly { who: string; text: string }[], finish: string, action?: () => void) {
    function visit(index: number) {
      const line = lines[index]!;
      const last = index === lines.length - 1;
      say(line.who, line.text, last ? finish : 'Đọc tiếp', last ? action : () => visit(index + 1));
    }
    visit(0);
  }
  function playTrail(trail: typeof FOREST_TRAIL, step: TrailStep, action?: () => void) {
    talk(trail[step].lines, action ? trail[step].confirm : 'Đóng', action);
  }
  const openPuzzle = region && mountStoryPuzzle(puzzle, saves, region, signal, () => {
    objective();
    prompt.textContent = 'Đã mở lối đến trận chiến.';
    if (near) worldFx?.play('ui/quest-complete', near, { durationScale: .6 });
    canvas.focus();
  });

  function useChapter(landmark: Landmark, id: StoryRegion) {
    const data = CHAPTERS[id];
    const step = storyStep(getSave(saves), id);
    if (landmark.id === 'return') { transition({ area: 'village' }); return; }
    if (landmark.id === 'guide' && step === 'meet') {
      const twilight = getSave(saves).quest.v4TwilightChoice;
      const prelude = id === 'ruins' && twilight ? [{
        who: 'Cà Phê Dạ Vũ',
        text: twilight === 'invite' ? 'Tôi lên đây vì đã nhận lời về ăn với làng. Lát nữa, liệu ta có thể mời những người giữ kho cùng về?'
          : 'Tôi đã giữ cửa cho mọi người đi qua. Tôi sẽ ở đây thêm một lần để không ai bị bỏ lại.',
      }] : [];
      talk([...prelude, ...data.opening], 'Bắt đầu nhiệm vụ', () => void record(() => storyAdvance(saves, id, 'meet')));
    } else if (landmark.id === 'guide' && step === 'report') {
      const next = STORY_REGIONS[STORY_REGIONS.indexOf(id) + 1];
      const finish = (choice?: TwilightChoice) => void record(() => storyAdvance(saves, id, 'report', choice), () => {
        if (next) transition({ area: next });
        else transition({ cinematic: 'epilogue', destination: 'village' });
      });
      if (id === 'eclipse') talk(data.ending, 'Nói với Dạ Vũ', () => say('Cà Phê Dạ Vũ',
        'Tôi có thể đi ngay hoặc ở lại giữ cửa cho những người còn trong kho. Bạn muốn tôi làm gì?',
        'Mời cùng trở về làng', () => finish('invite'),
        { label: 'Nhờ giữ cửa cho mọi người', action: () => finish('help') }));
      else talk(data.ending, next ? 'Tiếp tục chương sau' : 'Dọn mâm về làng', () => finish());
    } else if (landmark.id === 'guide' && step === 'complete') {
      talk(data.ending, 'Đóng');
    } else if (landmark.id === 'search' || landmark.id === 'help') {
      const waypoint = landmark.id;
      playTrail(STORY_TRAILS[id], waypoint, step === waypoint
        ? () => void record(() => storyAdvance(saves, id, waypoint)) : undefined);
    } else if (landmark.id === 'evidence' && step !== 'meet' && step !== 'locked') {
      if (step === 'clue') say(data.clue, data.clueText, 'Ghi manh mối',
        () => void record(() => storyAdvance(saves, id, 'clue')));
      else say(data.clue, data.clueText);
    } else if (landmark.id === 'mechanism' && step === 'puzzle' && openPuzzle) {
      clear();
      openPuzzle();
    } else if (landmark.id === 'gate' && step === 'battle') {
      transition({ encounter: id });
    } else say(landmark.name, storyMission(getSave(saves), id).text);
  }

  function useLandmark() {
    if (!near || busy || !ready || hasModal()) return;
    cursor = null;
    const save = getSave(saves);
    const current = stage(save);
    if (region) { useChapter(near, region); return; }
    switch (near.id) {
      case 'lilia':
        if (current === 'new') say('Lilia',
          'Từ đêm Thất Vị, món canh của làng bỗng mất mùi. Trong rương có hương liệu cũ và dấu đường vào rừng. Giúp mình tìm Diệp Nhi nhé?',
          'Nhận nhiệm vụ', () => void record(() => advanceQuest(saves, 'new', 'briefed'),
            () => { prompt.textContent = 'Đã nhận nhiệm vụ Món canh ký ức.'; }));
        else if (current === 'cooked') say('Lilia', 'Mùi thơm này… Diệp Nhi đã nhớ được lối về làng.',
          'Đón Diệp Nhi', () => void record(() => advanceQuest(saves, 'cooked', 'completed'),
            () => {
              prompt.textContent = 'Hoàn thành Chương I. Đã mở liên kết với Diệp Nhi.';
              say('Gỏi Cuốn Diệp Nhi', 'Em nhớ mùi rau từ nồi canh của mẹ rồi. Nhìn dưới đáy bát kìa, một mảnh Chi Tâm đang sáng về phía Hỏa Thành.',
                'Khép lại Chương I');
            }));
        else if (current === 'completed') say('Lilia', currentStoryArea(save)
          ? 'Một mảnh Chi Tâm hiện ra trong bát canh. Theo Đường viễn hành để lần theo ánh sáng của nó.'
          : 'Mỗi lần bếp nổi lửa, cả làng lại để thêm một chiếc bát cho người về muộn.');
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
      case 'route': {
        const area = currentStoryArea(save);
        if (area) transition({ area });
        else say('Đường viễn hành', 'Bạn có thể xem lại bữa cơm Vạn Vị trong Nhật ký.');
        break;
      }
      case 'search':
      case 'help': {
        const waypoint = near.id;
        const index = waypoint === 'search' ? 0 : 1;
        playTrail(FOREST_TRAIL, waypoint, current === 'ready' && forestTrailProgress(save) === index
          ? () => void record(() => advanceForestTrail(saves, index)) : undefined);
        break;
      }
      case 'clue':
        if (forestTrailProgress(save) < 2) { say('Vết tích mất vị', 'Hãy tìm Diệp Nhi và khơi dòng nước trước.'); break; }
        say('Vết tích mất vị', 'Dấu bào tử dẫn về bãi nấm. Khi Nấm Vương gọi bào tử, hãy bước ra khỏi vòng báo động.',
          'Ghi nhớ', () => void record(() => saves.transact(draft => {
            if (stage(draft) !== 'ready' || draft.quest.v4ForestClue === true) return { changed: false, value: false };
            draft.quest.v4ForestClue = true;
            return { changed: true, value: true };
          }), () => { prompt.textContent = 'Đã tìm đường vào bãi nấm.'; }));
        break;
      case 'grove':
        if (save.quest.v4ForestClue !== true && current === 'ready') say('Bãi nấm', 'Dấu vết ở giữa rừng có thể chỉ cách đi qua bãi nấm.');
        else transition({ encounter: 'forest' });
        break;
    }
  }

  const clear = movementControls(host, signal, point => {
    velocity = point;
    if (point.x || point.y) cursor = null;
  }, () => ready && !hasModal() && !busy, code => {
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
    button.dataset.landmark = node.id;
    button.addEventListener('click', () => {
      if (!ready || hasModal()) return;
      cursor = node;
      map.open = false;
      canvas.focus();
    }, { signal });
    spots.append(button);
  }
  objective();
  go.addEventListener('click', () => {
    if (!ready || hasModal()) return;
    const destination = visibleNodes.find(node => node.id === target);
    if (destination) { cursor = destination; map.open = false; canvas.focus(); }
  }, { signal });
  get('world-journal').addEventListener('click', () => {
    clear();
    showJournal(journal, getSave(saves), initialArea);
  }, { signal });
  journal.addEventListener('close', () => {
    if (journal.returnValue === 'opening' || journal.returnValue === 'epilogue') {
      transition({ cinematic: journal.returnValue, destination: initialArea });
    } else if (journal.returnValue === 'resume') {
      const area = currentStoryArea(getSave(saves));
      if (area) transition({ area });
    } else if (journal.returnValue.startsWith('area-')) {
      const area = journal.returnValue.slice(5);
      const saved = getSave(saves);
      const current = stage(saved);
      if ((area === 'forest' && current !== 'new' && current !== 'briefed') ||
          (isStoryRegion(area) && storyStep(saved, area) !== 'locked')) transition({ area });
      else canvas.focus();
    } else canvas.focus();
    journal.returnValue = '';
  }, { signal });
  puzzle.addEventListener('close', () => canvas.focus(), { signal });
  canvas.addEventListener('pointerdown', event => {
    if (event.button === 0 && ready && !hasModal()) cursor = canvasPoint(canvas, event);
  }, { signal });
  interact.addEventListener('click', useLandmark, { signal });
  get('world-back').addEventListener('click', onReturn, { signal });

  function update(ticks: number) {
    if (hasModal()) return;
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
    let next: Landmark | undefined;
    let nearest = 24 ** 2;
    for (const node of visibleNodes) {
      const gap = (node.x - position.x) ** 2 + (node.y - position.y) ** 2;
      if (gap < nearest) { next = node; nearest = gap; }
    }
    if (next !== near) {
      near = next;
      interact.disabled = !near;
      interact.querySelector('span')!.textContent = near?.name ?? 'Tương tác';
    }
  }

  const guideActor = chapter?.guideArt && chapter.guideArt !== 'lilia' ? chapter.guideArt : 'npc_lilia';
  void Promise.all([imageAsset(backdropUrl), loadSprites(['travel', guideActor])])
    .then(([backdrop, sprites]) => {
      if (signal.aborted || !ctx) return;
      ready = true;
      go.disabled = false;
      prompt.textContent = 'Đi bộ bằng WASD, kéo cần hoặc chạm bản đồ.';
      let last = performance.now();
      const shade = ctx.createLinearGradient(0, 0, 0, 270);
      shade.addColorStop(0, '#17171924');
      shade.addColorStop(1, '#1e1c1550');
      function render(now: number) {
        const delta = now - last;
        last = now;
        clock.advance(delta, update);
        const paint = ctx!;
        paint.imageSmoothingEnabled = false;
        paint.drawImage(backdrop, 0, 0, 480, 270);
        if (region === 'snow') {
          paint.fillStyle = '#4a9ac577';
          paint.fillRect(0, 0, 480, 270);
        }
        paint.fillStyle = shade;
        paint.fillRect(0, 0, 480, 270);
        if (!hasModal()) worldFx?.tick(delta / 1000);
        worldFx?.draw(paint, 'back');
        for (const node of visibleNodes) {
          if (node.id === 'lilia' || node.id === 'guide') {
            drawSprite(paint, sprites.get(guideActor)!, 'idle', reduce ? 0 : tick, node.x, node.y, 1, 65);
          }
          paint.strokeStyle = node === near || node.id === target ? '#ffe4a1' : '#f2cf8d90';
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
        worldFx?.draw(paint, 'front');
        frame = requestAnimationFrame(render);
      }
      frame = requestAnimationFrame(render);
    }).catch(() => { if (!signal.aborted) prompt.textContent = 'Chưa tải được bản đồ. Quay lại hồ sơ rồi mở lại khu vực.'; });

  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    for (const modal of [dialog, journal, puzzle]) if (modal.open) modal.close();
  };
}
