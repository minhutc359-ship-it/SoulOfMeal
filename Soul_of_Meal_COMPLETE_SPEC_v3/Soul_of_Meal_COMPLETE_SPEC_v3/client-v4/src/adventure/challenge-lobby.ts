import { localDay } from '../core/clock.ts';
import type { SaveStore } from '../core/save.ts';
import { CHALLENGE_BOSSES, CHALLENGE_LEVELS, isChallenge } from './challenge-content.ts';
import { bossDaily, bossRecord, firstClearReceipt } from './challenge-rewards.ts';
import { getSave, stage } from './progress.ts';

export function challengeLobby(host: HTMLElement, saves: SaveStore, signal: AbortSignal) {
  host.innerHTML = `
    <fieldset class="boss-config">
      <legend>Thiết lập trận</legend>
      <div class="boss-settings">
        <div><label for="boss-choice">Boss</label>
          <select id="boss-choice">
            ${Object.entries(CHALLENGE_BOSSES).map(([id, boss]) => `<option value="${id}">${boss.name}</option>`).join('')}
          </select>
        </div>
        <div><label for="boss-level">Độ khó</label>
          <select id="boss-level">
            ${Object.entries(CHALLENGE_LEVELS).map(([id, level]) => `<option value="${id}">${level.name}</option>`).join('')}
          </select>
        </div>
      </div>
      <p id="boss-mechanics"></p>
      <label class="boss-ranked"><input id="boss-ranked" type="checkbox"> Chơi có thưởng và lưu kỷ lục</label>
      <p id="boss-rules"></p>
      <p id="boss-record"></p>
    </fieldset>`;
  const fieldset = host.querySelector('fieldset')!;
  const boss = host.querySelector<HTMLSelectElement>('#boss-choice')!;
  const level = host.querySelector<HTMLSelectElement>('#boss-level')!;
  const ranked = host.querySelector<HTMLInputElement>('#boss-ranked')!;
  const mechanics = host.querySelector<HTMLElement>('#boss-mechanics')!;
  const rules = host.querySelector<HTMLElement>('#boss-rules')!;
  const record = host.querySelector<HTMLElement>('#boss-record')!;
  const format = new Intl.NumberFormat('vi-VN');

  function read() {
    const choice = { boss: boss.value, difficulty: level.value };
    if (!isChallenge(choice)) throw new Error('Invalid challenge selection');
    return { choice, ranked: ranked.checked && !ranked.disabled, day: localDay() };
  }

  function refresh() {
    const save = getSave(saves);
    const unlocked = stage(save) === 'completed';
    ranked.disabled = !unlocked;
    const { choice, day } = read();
    const best = bossRecord(save, choice);
    const levelData = CHALLENGE_LEVELS[choice.difficulty];
    mechanics.textContent = `${levelData.seconds} giây · ${CHALLENGE_BOSSES[choice.boss].tells.join(' → ')}.`;
    rules.textContent = unlocked
      ? `Hôm nay còn ${bossDaily(save, day).remaining}/3 lượt thưởng giảm dần. ${firstClearReceipt(save, choice)
        ? 'Đã nhận thưởng hạ boss lần đầu.' : 'Có thưởng riêng khi lần đầu thắng ở độ khó này.'}`
      : 'Luyện thử miễn phí. Hoàn thành Chương I để nhận thưởng và lưu kỷ lục.';
    record.textContent = best ? `Kỷ lục ${format.format(best.score)} điểm · ${(best.ticks / 30).toFixed(1)} giây` : '';
    record.hidden = !best;
  }

  boss.addEventListener('change', refresh, { signal });
  level.addEventListener('change', refresh, { signal });
  refresh();
  return { fieldset, read, refresh };
}
