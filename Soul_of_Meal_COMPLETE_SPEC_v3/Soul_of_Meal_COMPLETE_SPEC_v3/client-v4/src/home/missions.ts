import { isRecord } from '../core/contracts.ts';
import { applyRewardLines } from '../core/inventory.ts';
import type { Save, SaveStore } from '../core/save.ts';
import { stage } from '../adventure/progress.ts';

// PROPOSED one-time onboarding rewards. The strategy client records achievements
// in the device's guest save, but never writes or migrates an Adventure profile.
export const tasks = [
  { id: 'tower', name: 'Bậc thềm đầu tiên', goal: 'Vượt tầng 1 của Tháp Linh Hồn.', door: 'tower', gold: 35, floor: 1 },
  { id: 'climb', name: 'Hương nấm trong sương', goal: 'Vượt tầng 5 của Tháp Linh Hồn.', door: 'tower', gold: 55, floor: 5 },
  { id: 'keeper', name: 'Chiếc muôi của Lilia', goal: 'Vượt tầng 10 và tìm lại tên người giữ bếp.', door: 'tower', gold: 90, floor: 10 },
  { id: 'mortar', name: 'Lời thề trên đá', goal: 'Vượt tầng 20 của Tháp Linh Hồn.', door: 'tower', gold: 130, floor: 20 },
  { id: 'welcome', name: 'Bữa cơm đầu tiên', goal: 'Nhận nhiệm vụ của Lilia ở làng.', door: 'adventure', gold: 20 },
  { id: 'practice', name: 'Lửa thử vàng', goal: 'Thắng một trận luyện tập tại Võ đường.', door: 'training', gold: 30 },
  { id: 'chess', name: 'Bày trận', goal: 'Xếp một quân lên bàn Auto Chess.', door: 'chess', gold: 20 },
  { id: 'tcg', name: 'Lá bài đầu tiên', goal: 'Hoàn tất vòng đầu trong TCG.', door: 'tcg', gold: 20 },
  { id: 'forest', name: 'Canh rau ký ức', goal: 'Hoàn thành ngoại truyện ở làng.', door: 'adventure', gold: 50 },
] as const;
type Task = typeof tasks[number];
export type Stamps = { chess: boolean; tcg: boolean };

export function strategyStamps(legacy: unknown): Stamps {
  const data = isRecord(legacy) && legacy.version === 2 ? legacy : {};
  const badges = isRecord(data.feastStamps) ? data.feastStamps : {};
  const modes = isRecord(data.modes) ? data.modes : {};
  return {
    chess: badges.chess === true || (isRecord(modes.chess) && Array.isArray(modes.chess.board) && modes.chess.board.length > 0),
    tcg: badges.tcg === true || (isRecord(modes.tcg) && Number(modes.tcg.round) > 1),
  };
}

export function taskState(save: Save, task: Task, stamps: Stamps) {
  if (save.quest['feast_' + task.id] === true) return 'claimed';
  const tower = save.modes.infiniteTower;
  const done = task.id === 'welcome' ? stage(save) !== 'new'
    : task.id === 'practice' ? Object.values(save.attempts).some(a => a.modeId === 'training' && a.status === 'finished' && a.outcome?.result === 'won')
    : 'floor' in task ? isRecord(tower) && Number(tower.best) >= task.floor
    : task.id === 'forest' ? stage(save) === 'completed' : stamps[task.id];
  return done ? 'ready' : 'open';
}

export function claimTask(store: SaveStore, id: string, stamps: () => Stamps) {
  return store.transact(draft => {
    const task = tasks.find(t => t.id === id);
    if (!task || taskState(draft, task, stamps()) !== 'ready') return { changed: false, value: 0 };
    draft.quest['feast_' + task.id] = true;
    applyRewardLines(draft, [{ kind: 'gold', amount: task.gold }]);
    return { changed: true, value: task.gold };
  });
}
