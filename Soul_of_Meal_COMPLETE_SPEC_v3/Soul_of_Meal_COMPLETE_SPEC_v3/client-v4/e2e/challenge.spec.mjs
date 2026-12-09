import { expect, test } from '@playwright/test';
import { leaveOpening, openTraining } from './world-steps.mjs';

const openBoss = page => openTraining(page, 'Thử thách Boss');
const start = page => page.getByRole('button', { name: 'Vào trận', exact: true }).click();

test('boss practice supports settings, defeat and in-game replay without writing a reward attempt', async ({ page }, info) => {
  test.setTimeout(60_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.install();
  await page.goto('/?qa=adventure');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await leaveOpening(page);
  await openBoss(page);
  await expect(page.getByLabel('Chơi có thưởng và lưu kỷ lục')).toBeDisabled();
  await page.getByLabel('Boss', { exact: true }).selectOption('pepper');
  await page.getByLabel('Độ khó').selectOption('master');
  await expect(page.locator('#boss-mechanics')).toContainText('65 giây');
  for (const box of await page.locator('#arena-roster input').all()) {
    if (await box.getAttribute('value') !== 'chr_bunbo_holinh') await box.uncheck();
  }
  await start(page);
  await expect(page.locator('#arena-boss-phase')).toHaveText('Tiêu Vương · Pha I');
  await expect(page.locator('#arena-wave')).toHaveText('Bậc thầy');
  await page.screenshot({ path: info.outputPath('boss-challenge.png') });
  await page.clock.runFor(18_000);
  await expect(page.getByRole('heading', { name: 'Đội hình đã kiệt sức' })).toBeVisible();
  await expect(page.locator('#boss-score')).toContainText('0 điểm');
  await expect(page.locator('#arena-receipt')).toHaveText('Lượt luyện thử miễn phí.');

  await page.getByRole('button', { name: 'Xem lại trận' }).click();
  const replay = page.getByRole('dialog', { name: 'Phát lại trận đấu' });
  await expect(replay.getByText('Đang phát lại', { exact: true })).toBeVisible();
  await replay.getByRole('combobox', { name: 'Tốc độ phát' }).selectOption('4');
  await page.clock.runFor(8_000);
  await expect(replay.getByText('Đã phát hết trận')).toBeVisible();
  await replay.getByRole('button', { name: 'Phát từ đầu' }).click();
  await expect(replay.getByText('Đang phát lại', { exact: true })).toBeVisible();
  await replay.getByRole('button', { name: 'Tạm dừng phát' }).click();
  await expect(replay.getByText('Đã tạm dừng')).toBeVisible();
  await replay.getByRole('button', { name: 'Đóng phát lại' }).click();
  await page.getByRole('button', { name: 'Đổi thiết lập' }).click();
  await expect(page.getByLabel('Boss', { exact: true })).toHaveValue('pepper');
  await expect(page.getByLabel('Độ khó')).toHaveValue('master');
  const attempts = await page.evaluate(() => JSON.parse(localStorage.getItem('soul-of-meal.save.v3')).save.attempts);
  expect(attempts).toEqual({});
  expect(errors).toEqual([]);
});

test('chapter completion unlocks a ranked boss attempt and leaving abandons the attempt', async ({ page }) => {
  await page.goto('/?qa=adventure');
  await page.evaluate(async () => {
    const { browserSaveStore } = await import('/src/core/save.ts');
    const store = browserSaveStore();
    await store.open('new');
    await store.transact(draft => {
      draft.quest.forestMemory = 'completed';
      return { changed: true, value: null };
    });
  });
  await page.reload();
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await openBoss(page);
  await expect(page.locator('#boss-rules')).toContainText('3/3 lượt');
  await page.getByLabel('Chơi có thưởng và lưu kỷ lục').check();
  await start(page);
  await expect(page.locator('#arena-boss-phase')).toHaveText('Nấm Vương · Pha I');
  const readSave = () => page.evaluate(() => JSON.parse(localStorage.getItem('soul-of-meal.save.v3')).save);
  expect(Object.values((await readSave()).attempts)).toMatchObject([{ modeId: 'challenge', status: 'active' }]);
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Làng Khởi Vị' })).toBeVisible();
  await expect.poll(async () => (await readSave()).attempts).toEqual({});
  expect((await readSave()).ledger).toEqual({});
});
