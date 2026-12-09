import { expect, test } from '@playwright/test';
import { leaveOpening, openTraining, visitHall } from './world-steps.mjs';

test('RPG hall restores original splash art, sprite motion and the main ten-card draw', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const music = page.waitForRequest(url => url.url().includes('village_theme'));
  await page.goto('/?qa=adventure');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await leaveOpening(page);
  await music;
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Tắt nhạc' }).click();
  await expect(page.getByRole('button', { name: 'Bật nhạc' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Tiếp tục chơi' }).click();
  await visitHall(page, 'Vị Linh');
  await expect(page.getByRole('heading', { name: 'Điện Vạn Vị' })).toBeVisible();
  await expect(page.locator('.hall-grid .hall-card')).toHaveCount(24);
  await page.getByRole('searchbox').fill('Kem Trăng');
  await page.getByRole('button', { name: /Kem Trăng Tuyết/ }).click();
  const dialog = page.getByRole('dialog');
  const art = dialog.getByRole('img', { name: /Minh họa Kem/ });
  await expect.poll(() => art.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  await dialog.getByRole('button', { name: 'Mở ảnh HD' }).click();
  await expect(dialog.getByRole('button', { name: 'Đang xem ảnh HD' })).toBeVisible();
  const sprite = dialog.locator('canvas');
  await dialog.getByRole('button', { name: 'Đánh', exact: true }).click();
  await expect.poll(() => sprite.evaluate(canvas =>
    canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) => index % 4 === 3 && value > 100),
  )).toBe(true);
  await page.screenshot({ path: info.outputPath('spirit-profile-hd.png') });
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.getByRole('button', { name: 'Quái vật', exact: true }).click();
  await expect(page.locator('.bestiary-grid .hall-card')).toHaveCount(12);
  await page.getByRole('button', { name: 'Triệu hồi', exact: true }).click();
  await page.getByRole('button', { name: 'Giao Ước Đầu Tiên' }).click();
  await page.getByRole('button', { name: /Triệu hồi ×10/ }).click();
  await dialog.getByRole('button', { name: 'Xác nhận' }).click();
  await dialog.getByRole('button', { name: 'Mở gói 10 lá' }).click();
  await expect(dialog.getByRole('status')).toContainText('1/10');
  await expect(dialog.locator('canvas[data-card-effects]')).toBeVisible();
  await dialog.getByRole('button', { name: 'Lật lá tiếp theo' }).click();
  await expect(dialog.getByRole('status')).toContainText('2/10');
  await dialog.getByRole('button', { name: 'Hiện tất cả' }).click();
  await expect(dialog.locator('.summon-grid .hall-card')).toHaveCount(10);
  await page.screenshot({ path: info.outputPath('summon-ten-card.png') });
  await page.reload();
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await visitHall(page, 'Triệu hồi');
  await expect(page.getByText(/0 vé ·/)).toBeVisible();
  await page.getByRole('button', { name: 'Lịch sử triệu hồi' }).click();
  await expect(dialog.getByRole('button', { name: /Giao Ước Đầu Tiên · ×10/ })).toBeVisible();
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
});

test('a collected Vị Linh from main joins an actual V4 battle', async ({ page }) => {
  await page.goto('/?qa=adventure');
  await page.evaluate(async () => {
    const { browserSaveStore } = await import('/src/core/save.ts');
    const store = browserSaveStore();
    await store.open('new');
    await store.transact(save => {
      save.collection = ['chr_som_022'];
      save.quest.v4OpeningSeen = true;
      return { changed: true, value: null };
    });
  });
  await page.reload();
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await openTraining(page, 'Luyện tập');
  await expect(page.getByLabel('Kem Trăng Tuyết', { exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Vào trận', exact: true }).click();
  await expect(page.locator('#fighter-name')).toHaveText('Kem Trăng Tuyết');
  await expect(page.locator('#arena-canvas')).toBeVisible();
});
