import type { Save, SaveStore } from '../core/save.ts';
import { stage, storyProgress, storyStep, solveStory } from './progress.ts';
import { CHAPTERS, STORY_REGIONS } from './story-content.ts';
import type { StoryRegion } from './story-content.ts';
import { STORY_TRAILS } from './story-trail.ts';

export function currentStoryArea(save: Save) {
  if (stage(save) !== 'completed') return undefined;
  return STORY_REGIONS[storyProgress(save).completed];
}

export function storyMission(save: Save, region: StoryRegion) {
  const chapter = CHAPTERS[region];
  const step = storyStep(save, region);
  const objectives = {
    meet: [`Gặp ${chapter.guide} để tìm hiểu chuyện đã xảy ra.`, 'guide'],
    search: [STORY_TRAILS[region].search.objective, 'search'],
    help: [STORY_TRAILS[region].help.objective, 'help'],
    clue: [`Đọc ${chapter.clue.toLocaleLowerCase('vi')} để tìm cách mở đường.`, 'evidence'],
    puzzle: [chapter.task, 'mechanism'],
    battle: [`Đến ${chapter.gate.toLocaleLowerCase('vi')} và đối đầu với ${chapter.boss.name}.`, 'gate'],
    report: [`Mang ký ức về cho ${chapter.guide}.`, 'guide'],
    complete: ['Ký ức ở đây đã trở về.', 'return'],
    locked: ['Hãy hoàn thành chương trước để mở khu vực này.', 'return'],
  } as const;
  return { title: chapter.title, text: objectives[step][0], target: objectives[step][1] };
}

export function showJournal(dialog: HTMLDialogElement, save: Save, area: string) {
  const progress = storyProgress(save);
  const forest = stage(save);
  const list = dialog.querySelector('ol')!;
  const entries = [
    { region: 'forest', unlocked: forest !== 'new' && forest !== 'briefed',
      number: 'I', name: 'Rừng Nguyên Liệu', state: forest === 'completed' ? 'Đã hoàn thành' : 'Đang chơi',
      memory: forest === 'completed' ? 'Món canh ký ức' : '', current: forest !== 'completed' },
    ...STORY_REGIONS.map(region => {
      const chapter = CHAPTERS[region];
      const step = storyStep(save, region);
      return { region, unlocked: step !== 'locked', number: chapter.number, name: chapter.name, memory: step === 'complete' ? chapter.memory : '',
        state: step === 'complete' ? 'Đã hoàn thành' : step === 'locked' ? 'Chưa mở' : 'Đang chơi',
        current: step !== 'complete' && step !== 'locked' };
    }),
  ];
  list.replaceChildren(...entries.map(entry => {
    const element = document.createElement('li');
    if (entry.current) element.setAttribute('aria-current', 'step');
    const name = document.createElement('strong');
    name.textContent = `${entry.number} · ${entry.name}`;
    const state = document.createElement('small');
    state.textContent = entry.memory || entry.state;
    if (entry.unlocked && entry.region !== area) {
      const jump = document.createElement('button');
      jump.type = 'submit';
      jump.value = `area-${entry.region}`;
      jump.setAttribute('form', 'journal-actions');
      jump.className = 'secondary';
      jump.append(name, state);
      element.append(jump);
    } else element.append(name, state);
    return element;
  }));
  dialog.querySelector<HTMLElement>('#journal-current')!.textContent = `${(forest === 'completed' ? 1 : 0) + progress.completed}/7 chương đã hoàn thành`;
  const resume = dialog.querySelector<HTMLButtonElement>('#journal-resume')!;
  const target = currentStoryArea(save);
  resume.hidden = !target || area === target;
  dialog.querySelector<HTMLButtonElement>('#journal-ending')!.hidden = progress.completed < STORY_REGIONS.length;
  dialog.showModal();
}

export function mountStoryPuzzle(dialog: HTMLDialogElement, saves: SaveStore, region: StoryRegion,
  signal: AbortSignal, onSolved: () => void) {
  const chapter = CHAPTERS[region];
  const selection: number[] = [];
  const status = dialog.querySelector<HTMLElement>('[role="status"]')!;
  const buttons = dialog.querySelector<HTMLElement>('.puzzle-options')!;
  const restart = dialog.querySelector<HTMLButtonElement>('#puzzle-reset')!;
  const close = dialog.querySelector<HTMLButtonElement>('#puzzle-close')!;
  let saving = false;

  dialog.querySelector<HTMLElement>('h3')!.textContent = chapter.mechanism;
  dialog.querySelector<HTMLElement>('#puzzle-task')!.textContent = chapter.task;
  dialog.querySelector<HTMLElement>('#puzzle-clue')!.textContent = chapter.clueText;
  const choices = chapter.options.map((option, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = option;
    button.addEventListener('click', () => void choose(index), { signal });
    return button;
  });
  buttons.replaceChildren(...choices);

  function reset(message = '') {
    selection.length = 0;
    choices.forEach(button => { button.disabled = false; });
    status.textContent = message;
  }

  async function choose(index: number) {
    if (saving || selection.includes(index)) return;
    const heldFocus = document.activeElement === choices[index];
    selection.push(index);
    choices[index]!.disabled = true;
    status.textContent = selection.map(value => chapter.options[value]).join(' → ');
    if (selection.length < chapter.order.length) {
      if (heldFocus) [...choices.slice(index + 1), ...choices.slice(0, index)].find(button => !button.disabled)?.focus();
      return;
    }
    saving = restart.disabled = close.disabled = true;
    try {
      const saved = await solveStory(saves, region, selection);
      if (signal.aborted) return;
      if (!saved) {
        reset('Thứ tự chưa đúng. Xem lại manh mối rồi thử lại.');
        if (heldFocus) choices[0]?.focus();
        return;
      }
      dialog.close();
      onSolved();
    } catch {
      if (!signal.aborted) {
        reset('Chưa lưu được. Hãy thử lại.');
        if (heldFocus) choices[0]?.focus();
      }
    } finally { saving = restart.disabled = close.disabled = false; }
  }

  restart.addEventListener('click', () => reset(), { signal });
  dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); }, { signal });
  return () => {
    reset();
    dialog.querySelector('details')!.open = false;
    dialog.showModal();
  };
}
