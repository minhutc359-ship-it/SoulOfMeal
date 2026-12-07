import { storyActors, storyArt } from './art.ts';
import { EPILOGUE, OPENING } from './story-content.ts';

const speakers: Record<string, keyof typeof storyActors> = {
  Lilia: 'lilia', 'Bún Bò Hỏa Linh': 'chr_bunbo_holinh', 'Gỏi Cuốn Diệp Nhi': 'chr_goicuon_diepnhi', 'Cà Phê Dạ Vũ': 'chr_caphe_davu',
};

export function openStoryScene(host: HTMLElement, kind: 'opening' | 'epilogue', onDone: () => void) {
  const controller = new AbortController();
  const { signal } = controller;
  const intro = kind === 'opening';
  const scenes = intro ? OPENING : EPILOGUE;
  let cursor = 0;
  let done = false;

  host.innerHTML = `
    <section class="field-shell story-cutscene" aria-labelledby="cutscene-title">
      <img class="cutscene-actor" alt="" hidden>
      <div class="cutscene-copy">
        <p class="edition">${intro ? 'Mở đầu' : 'Hồi kết'}</p>
        <h2 id="cutscene-title" tabindex="-1">${intro ? 'Đêm Thất Vị' : 'Bữa cơm Vạn Vị'}</h2>
        <div class="cutscene-line" aria-live="polite"><strong></strong><p></p></div>
        <div class="actions">
          <button id="cutscene-next" type="button">Đọc tiếp</button>
          <button id="cutscene-skip" class="secondary" type="button">${intro ? 'Bỏ qua mở đầu' : 'Về làng'}</button>
        </div>
      </div>
    </section>`;
  const shell = host.querySelector<HTMLElement>('.story-cutscene')!;
  const text = shell.querySelector<HTMLElement>('.cutscene-line p')!;
  const actor = shell.querySelector<HTMLImageElement>('.cutscene-actor')!;
  const who = shell.querySelector<HTMLElement>('.cutscene-line strong')!;
  const next = shell.querySelector<HTMLButtonElement>('#cutscene-next')!;

  function show() {
    const scene = scenes[cursor]!;
    shell.style.setProperty('--field-art', `url('${storyArt(scene.art)}')`);
    const portrait = speakers[scene.who];
    actor.hidden = !portrait;
    if (portrait) actor.src = storyActors[portrait];
    who.textContent = scene.who;
    text.textContent = scene.text;
    next.textContent = cursor === scenes.length - 1 ? (intro ? 'Vào làng' : 'Kết thúc hành trình') : 'Đọc tiếp';
  }

  function finish() {
    if (done || signal.aborted) return;
    done = true;
    onDone();
  }

  next.addEventListener('click', () => {
    if (cursor === scenes.length - 1) finish();
    else { cursor++; show(); }
  }, { signal });
  shell.querySelector('#cutscene-skip')!.addEventListener('click', finish, { signal });
  show();
  shell.querySelector<HTMLElement>('h2')!.focus();
  return () => controller.abort();
}
