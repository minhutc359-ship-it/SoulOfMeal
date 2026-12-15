import { offlineControls } from '../core/offline.ts';
import { displayButton } from '../core/display.ts';
import { FixedClock } from '../core/clock.ts';
import { sceneEffects } from '../fx/scene.js';
import type { SaveStore } from '../core/save.ts';
import { drawSprite, imageAsset, loadSprites, portraits } from './art.ts';
import { direction } from './combat.ts';
import type { Encounter, Point } from './content.ts';
import { canvasPoint, movementControls, PAD } from './input.ts';
import { advanceCalderaDelivery, advanceForestTrail, advanceQuest, cookMemory, forestTrailProgress, getSave, stage, storyAdvance, storyProgress, storyStep } from './progress.ts';

import type { TwilightChoice } from './progress.ts';
import { CHAPTERS, isStoryRegion, STORY_REGIONS, STORY_STEPS } from './story-content.ts';
import type { StoryRegion } from './story-content.ts';
import { currentStoryArea, mountStoryPuzzle, showJournal, storyMission } from './story-world.ts';
import { FOREST_TRAIL, STORY_TRAILS } from './story-trail.ts';
import type { TrailStep } from './story-trail.ts';
import { chapterMaps, colliders, isRoom, townMaps, WORLD_HEIGHT, WORLD_WIDTH } from './world-layout.ts';
import type { Activity, Landmark, Room } from './world-layout.ts';
import { gap, navigation } from './world-navigation.ts';
import { createCamera, drawMinimap, drawPin, drawProp, loadProps, pathAndPetals, tappedSign } from './world-view.ts';

export type Area = 'village' | 'forest' | Room | StoryRegion;
export type Transition = { area: Area } | { encounter: Encounter } | { activity: Activity }
  | { cinematic: 'opening' | 'epilogue'; destination: Area };
const ambience = {
  village: 'fire/campfire', forest: 'weather/falling-leaves', caldera: 'fire/brazier', river: 'water/fountain',
  snow: 'weather/snow', storm: 'lightning/spark-arc', eclipse: 'fire/spirit-flame', ruins: 'arcane/rune-circle',
} as const;
const trailSteps = ['search', 'help'] as const;
const resolution = 2;

export function openWorld(host: HTMLElement, saves: SaveStore, initialArea: Area,
  onTransition: (next: Transition, position: Point) => void, onReturn: () => void,
  music: { muted: () => boolean; toggle: () => void }, spawn?: Point, notice = '', resumeAtGoal = false) {
  const room = isRoom(initialArea);
  const transition = (next: Transition) => onTransition(next, position);
  const region = isStoryRegion(initialArea) ? initialArea : undefined;
  const scene = region ? chapterMaps[region] : townMaps[initialArea as keyof typeof townMaps];
  const backdropUrl = scene.art;
  const walk = navigation(scene.bounds, colliders(scene));
  const controller = new AbortController();
  const { signal } = controller;
  const clock = new FixedClock();
  let position = spawn && walk.walkable(spawn) ? { ...spawn } : { ...scene.start };
  let route: Point[] = [];
  let walking = false;
  let velocity: Point = { x: 0, y: 0 };
  let facing: Point = { x: 1, y: 0 };
  let previousPosition = position;
  let tick = 0;
  let frame = 0;
  let ready = false;
  let busy = false;
  let near: Landmark | undefined;
  let target = '';
  let memoryOpened = false;
  let onDialogClose: (() => void) | undefined;
  const reduce = getSave(saves).settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches;

  host.innerHTML = `
    <section class="field-shell world-shell" aria-labelledby="world-title" style="--field-art: url('${backdropUrl}')">
      <div class="field-stage" id="world-stage">
        <canvas id="world-canvas" class="field-canvas" width="${WORLD_WIDTH * resolution}" height="${WORLD_HEIGHT * resolution}" tabindex="0"
          aria-label="Bản đồ đi bộ. Di chuyển bằng WASD hoặc chạm điểm đến."></canvas>
        <header class="world-header">
          <div class="world-hero">
            <img src="${portraits.chr_bunbo_holinh}" alt="">
            <div><h2 id="world-title" tabindex="-1"></h2><p id="world-profile"></p></div>
          </div>
          <div class="world-tools">
            ${displayButton()}
            <button id="world-menu" type="button" aria-haspopup="dialog" aria-keyshortcuts="Escape"><span aria-hidden="true">☰</span> Menu</button>
          </div>
        </header>
        <div class="world-quest" data-expanded="false">
          <button id="world-journal" type="button" aria-label="Nhật ký"><span aria-hidden="true">◆</span><strong id="world-quest-title"></strong></button>
          <button id="world-quest-toggle" type="button" aria-expanded="false" aria-controls="world-quest" aria-label="Chi tiết nhiệm vụ">⌄</button>
          <p id="world-quest"></p>
          <p id="world-errand" hidden>Chuyến than cuối · Mang giỏ than đến đèn ngoài xưởng.</p>
          <button id="world-go" type="button" aria-label="Đi tới mục tiêu" disabled>Đi tới mục tiêu</button>
        </div>
        <button id="world-map" class="world-map" type="button" aria-haspopup="dialog">
          <canvas id="world-minimap" width="144" height="81" aria-hidden="true"></canvas><span>Bản đồ</span>
        </button>
        ${PAD}
        <button id="world-interact" type="button" aria-keyshortcuts="F" disabled><b aria-hidden="true">✦</b><span>Tương tác</span><kbd>F</kbd></button>
        <p id="world-emote" class="field-hint" role="status">Đang tải khu vực…</p>
      </div>
      <dialog id="world-atlas" class="story-dialog" aria-labelledby="world-atlas-title">
        <header class="world-atlas-header">
          <h3 id="world-atlas-title"></h3>
          <form method="dialog"><button class="secondary atlas-close" aria-label="Đóng bản đồ" autofocus>×</button></form>
        </header>
        <canvas id="world-overview" width="${WORLD_WIDTH}" height="${WORLD_HEIGHT}" aria-hidden="true"></canvas>
        <div id="world-spots" aria-label="Địa điểm"></div>
      </dialog>
      <dialog id="world-pause" class="story-dialog" aria-labelledby="world-pause-title">
        <h3 id="world-pause-title">Tạm dừng</h3>
        <div class="world-pause-options">
          ${!room && initialArea !== 'village' ? '<button id="world-home" type="button">Về Làng Khởi Vị</button>' : ''}
          <button id="world-bag" type="button">Túi đồ</button>
          <button id="world-music" type="button">Tắt nhạc</button>
          ${displayButton(true)}
          <button id="world-library" type="button">Thư viện hiệu ứng</button>
          ${import.meta.env.VITE_STRATEGY_PREVIEW === '1' ? `
            <a class="secondary strategy-door" href="./strategy/client/index.html?mode=tcg">TCG</a>
            <a class="secondary strategy-door" href="./strategy/client/index.html?mode=chess">Auto Chess</a>` : ''}
          <button id="world-back" type="button">Về màn hình chính</button>
        </div>
        ${offlineControls()}
        <form method="dialog"><button autofocus>Tiếp tục chơi</button></form>
      </dialog>
      <dialog id="world-training" class="story-dialog" aria-labelledby="world-training-title">
        <h3 id="world-training-title">Võ đường</h3>
        <div class="world-pause-options">
          <button id="world-practice" type="button">Luyện tập</button>
          <button id="world-challenge" type="button">Thử thách Boss</button>
          <button id="world-survival" type="button">Sinh tồn</button>
        </div>
        <form method="dialog"><button class="secondary" autofocus>Rời võ đường</button></form>
      </dialog>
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
  const ambient = room ? undefined : ambience[initialArea];
  const worldFx = sceneEffects({ width: WORLD_WIDTH, height: WORLD_HEIGHT }, [
    ...(ambient ? [ambient] : []), ...(region === 'caldera' ? ['fire/candle'] : []), 'pickups/chest-open', 'ui/quest-complete', 'pickups/key-glint', 'nature/healing-bloom',
  ], { reduced: reduce, signal });
  const ambientAnchor = initialArea === 'village' ? { x: 203, y: 174 }
    : initialArea === 'snow' ? { x: 250, y: 272 } : initialArea === 'forest' ? { x: 238, y: 216 } : { x: 258, y: 106 };
  if (ambient) void worldFx?.ready.then(() => worldFx.play(ambient, ambientAnchor, {
    ambient: true,
    seed: 24,
    // The leaf and snow background passes include scenery that would cover the map.
    layer: initialArea === 'snow' || initialArea === 'forest' ? 'front' : 'both',
  }));
  const workshopLamp = scene.nodes.find(node => node.id === 'coal-lamp');
  function lightWorkshop() {
    if (workshopLamp) worldFx?.play('fire/candle', { x: workshopLamp.x, y: workshopLamp.y - 14 },
      { ambient: true, id: 'workshop-lamp', seed: 13 });
  }
  if (region === 'caldera' && getSave(saves).quest.v4CalderaDelivery === 'complete') lightWorkshop();
  const dialog = get<HTMLDialogElement>('world-dialog');
  const interact = get<HTMLButtonElement>('world-interact');
  const prompt = get('world-emote');
  const journal = get<HTMLDialogElement>('world-log');
  const puzzle = get<HTMLDialogElement>('world-puzzle');
  const atlas = get<HTMLDialogElement>('world-atlas');
  const pause = get<HTMLDialogElement>('world-pause');
  const camera = createCamera(canvas, get('world-stage'), signal);
  const minimap = get<HTMLCanvasElement>('world-minimap').getContext('2d')!;
  const overview = get<HTMLCanvasElement>('world-overview');
  const overviewPaint = overview.getContext('2d')!;
  const go = get<HTMLButtonElement>('world-go');
  const training = get<HTMLDialogElement>('world-training');
  const hasModal = () => dialog.open || journal.open || puzzle.open || atlas.open || pause.open || training.open || Boolean(document.querySelector('dialog.fx-gallery[open]'));
  let visibleNodes = scene.nodes;
  let onAlternate: (() => void) | undefined;
  const title = get('world-title');
  title.textContent = scene.title;
  get('world-atlas-title').textContent = scene.title;
  title.focus();

  function objective() {
    const saved = getSave(saves);
    const current = stage(saved);
    memoryOpened = initialArea === 'village' && current !== 'new' && current !== 'briefed';
    const mission = region ? storyMission(saved, region) : undefined;
    get('world-errand').hidden = region !== 'caldera' || saved.quest.v4CalderaDelivery !== 'carrying';
    get('world-profile').textContent = `Cấp ${saved.profile.level}  ·  ${new Intl.NumberFormat('vi-VN').format(saved.profile.gold)} vàng`;
    if (room) {
      target = 'door-out';
      get('world-quest-title').textContent = 'Đường về làng';
      get('world-quest').textContent = 'Ra cửa để tiếp tục hành trình.';
    } else if (mission) {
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
  if (resumeAtGoal && !spawn) {
    const goal = visibleNodes.find(node => node.id === target);
    if (goal) {
      const nearby = [
        { x: goal.x - 15, y: goal.y + 5 }, { x: goal.x + 15, y: goal.y + 5 },
        { x: goal.x, y: goal.y + 15 }, { x: goal.x, y: goal.y - 15 },
      ].find(walk.walkable);
      if (nearby) previousPosition = position = nearby;
    }
  }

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
    if (id === 'caldera' && (landmark.id === 'coal-request' || landmark.id === 'coal-lamp')) {
      const delivery = getSave(saves).quest.v4CalderaDelivery;
      if (delivery === 'complete') {
        say(landmark.name, 'Đèn ngoài xưởng vẫn sáng. Ai về muộn cũng nhìn thấy lối qua sân.');
      } else if (landmark.id === 'coal-request') {
        if (delivery === 'carrying') say('Thợ lò Tâm', 'Đem giỏ than đến ngọn đèn cạnh bàn ngoài xưởng.');
        else say('Thợ lò Tâm', 'Đèn ngoài xưởng sắp tắt. Chuyến than cuối cùng vẫn để ở đây cho người gác ca đêm. Mang giúp tôi một giỏ nhé?',
          'Nhận giỏ than', () => void record(() => advanceCalderaDelivery(saves, 'carrying')));
      } else if (delivery === 'carrying') {
        say('Đèn ngoài xưởng', 'Người gác đặt giỏ than dưới đèn rồi khơi bấc. Ánh lửa trải ra tới tận lối xuống dốc.',
          'Tiếp than cho đèn', () => void record(() => advanceCalderaDelivery(saves, 'complete'),
            () => {
              lightWorkshop();
              prompt.textContent = 'Hoàn thành Chuyến than cuối. Nhận 12 vàng.';
            }));
      } else say('Đèn ngoài xưởng', 'Than trong đèn đã nguội. Thợ lò Tâm ở đầu sân có thể còn một giỏ.');
      return;
    }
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
    route = [];
    const save = getSave(saves);
    const current = stage(save);
    if (region) { useChapter(near, region); return; }
    const activities = { spirits: 'spirits', summon: 'summon', garden: 'garden', cookery: 'kitchen',
      restaurant: 'restaurant', bag: 'bag', festival: 'festival', fishing: 'fishing' } as const;
    const activity = activities[near.id as keyof typeof activities];
    if (activity) { transition({ activity }); return; }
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
            () => { prompt.textContent = 'Đã nấu canh. Hãy đem món ăn đến Lilia.'; }),
          { label: 'Vào bếp', action: () => transition({ area: 'kitchen-room' }) });
        else transition({ area: 'kitchen-room' });
        break;
      case 'guild':
      case 'merchant':
      case 'dock':
        transition({ area: near.id });
        break;
      case 'door-out':
        transition({ area: 'village' });
        break;
      case 'training':
        get<HTMLDialogElement>('world-training').showModal();
        clear();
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
    if (point.x || point.y) route = [];
  }, () => ready && !hasModal() && !busy, code => {
    if (code === 'Escape') { openPause(); return true; }
    if (code === 'KeyF') { useLandmark(); return true; }
    return false;
  });
  const spots = get('world-spots');
  function routeToLandmark(node: Landmark) {
    if (node.actor) {
      const side = position.x <= node.x ? -1 : 1;
      for (const offset of [side * 14, -side * 14]) {
        const spot = { x: node.x + offset, y: node.y + 7 };
        if (!walk.walkable(spot)) continue;
        const path = walk.route(position, spot);
        const last = path.at(-1);
        if (last && gap(last, spot) < 1) return path;
      }
    }
    return walk.route(position, node);
  }
  for (const node of scene.nodes) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = node.name;
    button.dataset.landmark = node.id;
    button.addEventListener('click', () => {
      if (!ready || busy) return;
      atlas.close();
      route = routeToLandmark(node);
    }, { signal });
    spots.append(button);
  }
  objective();
  go.addEventListener('click', () => {
    if (!ready || hasModal()) return;
    const destination = visibleNodes.find(node => node.id === target);
    if (destination) { route = routeToLandmark(destination); canvas.focus(); }
  }, { signal });
  get('world-map').addEventListener('click', () => {
    clear();
    atlas.showModal();
    atlas.scrollTop = 0;
    spots.scrollTop = 0;
  }, { signal });
  overview.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !ready || busy) return;
    route = walk.route(position, canvasPoint(overview, event));
    atlas.close();
  }, { signal });
  function updateMusicButton() {
    const toggle = get('world-music');
    toggle.textContent = music.muted() ? 'Bật nhạc' : 'Tắt nhạc';
    toggle.setAttribute('aria-pressed', String(music.muted()));
  }
  function openPause() {
    clear();
    route = [];
    updateMusicButton();
    pause.showModal();
  }
  get('world-menu').addEventListener('click', openPause, { signal });
  get('world-music').addEventListener('click', () => {
    music.toggle();
    updateMusicButton();
  }, { signal });
  get('world-library').addEventListener('click', async () => {
    pause.close();
    try {
      const { openFxGallery } = await import('../fx/gallery.js');
      if (!signal.aborted) openFxGallery(() => get('world-menu').focus());
    } catch { if (!signal.aborted) prompt.textContent = 'Chưa mở được thư viện hiệu ứng.'; }
  }, { signal });
  get('world-practice').addEventListener('click', () => transition({ encounter: 'training' }), { signal });
  get('world-challenge').addEventListener('click', () => transition({ encounter: 'challenge' }), { signal });
  get('world-survival').addEventListener('click', () => transition({ activity: 'survival' }), { signal });
  get('world-bag').addEventListener('click', () => { pause.close(); transition({ activity: 'bag' }); }, { signal });
  host.querySelector('#world-home')?.addEventListener('click', () => transition({ area: 'village' }), { signal });
  for (const modal of [pause, training, atlas]) modal.addEventListener('close', () => {
    if (!hasModal()) canvas.focus();
  }, { signal });
  get('world-quest-toggle').addEventListener('click', event => {
    const button = event.currentTarget as HTMLButtonElement;
    const expanded = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(expanded));
    button.closest<HTMLElement>('.world-quest')!.dataset.expanded = String(expanded);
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
    if (event.button !== 0 || !ready || hasModal()) return;
    const point = canvasPoint(canvas, event);
    const tapped = { x: point.x / resolution, y: point.y / resolution };
    const sign = ctx && tappedSign(ctx, tapped, visibleNodes, near, target);
    if (sign && sign === near) useLandmark();
    else route = sign ? routeToLandmark(sign) : walk.route(position, tapped);
  }, { signal });
  interact.addEventListener('click', useLandmark, { signal });
  get('world-back').addEventListener('click', onReturn, { signal });

  function update(ticks: number) {
    if (hasModal()) return;
    for (let i = 0; i < ticks; i++) {
      tick++;
      previousPosition = position;
      const destination = route[0];
      const toward = destination ? { x: destination.x - position.x, y: destination.y - position.y } : velocity;
      const distance = Math.hypot(toward.x, toward.y);
      if (distance < .01) {
        walking = false;
        if (destination) route.shift();
        continue;
      }
      const vector = direction(toward);
      const speed = destination ? Math.min(3.7, distance) : Math.min(3.7, distance * 3.7);
      const next = walk.move(position, vector.x * speed, vector.y * speed);
      walking = gap(next, position) > .01;
      if (walking) {
        facing = direction({ x: next.x - position.x, y: next.y - position.y });
        position = next;
      } else if (destination) route = [];
    }
    let next: Landmark | undefined;
    let nearest = 17;
    for (const node of visibleNodes) {
      const distance = gap(node, position);
      if (distance < nearest) { next = node; nearest = distance; }
    }
    if (next !== near) {
      near = next;
      interact.disabled = !near;
      interact.querySelector('span')!.textContent = near?.name ?? 'Tương tác';
    }
  }

  const actors = scene.nodes.flatMap(node => node.actor ? [node.actor] : []);
  void Promise.all([imageAsset(backdropUrl), loadSprites(['travel', ...actors]), loadProps(scene.props)])
    .then(([backdrop, sprites, props]) => {
      if (signal.aborted || !ctx) return;
      ready = true;
      go.disabled = false;
      prompt.textContent = notice;
      ctx.setTransform(resolution, 0, 0, resolution, 0, 0);
      let last = performance.now();
      const shade = ctx.createLinearGradient(0, 0, 0, 270);
      shade.addColorStop(0, '#17171924');
      shade.addColorStop(1, '#1e1c1528');
      let minimapKey = '';
      let overviewKey = '';
      function render(now: number) {
        const delta = now - last;
        last = now;
        const interpolation = clock.advance(delta, update);
        const framePosition = walking && !reduce ? {
          x: previousPosition.x + (position.x - previousPosition.x) * interpolation,
          y: previousPosition.y + (position.y - previousPosition.y) * interpolation,
        } : position;
        const visibleActors = [framePosition, ...visibleNodes.filter(node => node.actor)];
        const resolveAlpha = (x: number, y: number, width: number, height: number) =>
          visibleActors.some(actor => actor.y < y && actor.y > y - height + 8
            && Math.abs(actor.x - x) < width * .38) ? .52 : 1;
        const paint = ctx!;
        paint.imageSmoothingEnabled = true;
        paint.drawImage(backdrop, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        paint.fillStyle = shade;
        paint.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        if (!hasModal()) worldFx?.tick(delta / 1000);
        worldFx?.draw(paint, 'back');
        pathAndPetals(paint, framePosition, route, tick, initialArea === 'village', reduce);
        const layers = props
          .filter(prop => !prop.appearsAt || visibleNodes.some(node => node.id === prop.appearsAt))
          .map(prop => ({ depth: prop.y, draw: () => {
            paint.save();
            paint.globalAlpha = resolveAlpha(prop.x, prop.y, prop.width, prop.width * prop.image.height / prop.image.width);
            drawProp(paint, prop, memoryOpened);
            paint.restore();
          } }));
        for (const node of visibleNodes) {
          const actor = node.actor;
          if (actor) layers.push({ depth: node.y, draw: () => {
            paint.imageSmoothingEnabled = false;
            const face = node === near ? { x: framePosition.x - node.x, y: framePosition.y - node.y } : 1;
            drawSprite(paint, sprites.get(actor)!, 'idle', reduce ? 0 : tick, node.x, node.y, face, 49);
          } });
        }
        layers.push({ depth: framePosition.y, draw: () => {
          paint.imageSmoothingEnabled = false;
          drawSprite(paint, sprites.get('travel')!, walking ? 'walk' : 'idle',
            reduce ? 0 : tick, framePosition.x, framePosition.y, facing, 49);
        } });
        for (const mask of scene.occlusion ?? []) {
          layers.push({ depth: mask.depth, draw: () => {
            paint.save();
            paint.beginPath();
            mask.points.forEach(([x, y], index) => index ? paint.lineTo(x!, y!) : paint.moveTo(x!, y!));
            paint.closePath();
            if (visibleActors.some(actor => actor.y < mask.depth &&
              paint.isPointInPath(actor.x * resolution, (actor.y - 20) * resolution))) {
              paint.globalAlpha = .52;
            }
            paint.clip();
            paint.imageSmoothingEnabled = true;
            paint.drawImage(backdrop, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
            paint.restore();
          } });
        }
        layers.sort((a, b) => a.depth - b.depth).forEach(layer => layer.draw());
        worldFx?.draw(paint, 'front');
        for (const node of visibleNodes) drawPin(paint, node, node === near, node.id === target, reduce ? 0 : tick);
        camera.follow(framePosition);
        const mapKey = `${Math.round(position.x)}:${Math.round(position.y)}:${target}:${visibleNodes.length}`;
        if (mapKey !== minimapKey) {
          drawMinimap(minimap, backdrop, position, visibleNodes, target);
          minimapKey = mapKey;
        }
        if (atlas.open && overviewKey !== mapKey) {
          drawMinimap(overviewPaint, backdrop, position, visibleNodes, target);
          overviewKey = mapKey;
        } else if (!atlas.open) overviewKey = '';
        frame = requestAnimationFrame(render);
      }
      frame = requestAnimationFrame(render);
    }).catch(() => { if (!signal.aborted) prompt.textContent = 'Chưa tải được bản đồ. Mở lại khu vực từ màn hình chính.'; });

  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    for (const modal of [dialog, journal, puzzle, atlas, pause, training]) if (modal.open) modal.close();
  };
}
