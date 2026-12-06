import { test, expect } from '@playwright/test';

test('searches all PixelFX effects, previews actual pixels and controls layers', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/dev/fx-studio/');
  await expect(page.locator('#catalog-count')).toHaveText('244/244 hiệu ứng');
  await page.getByLabel('Tìm hiệu ứng').fill('sword-slash');
  await expect(page.getByRole('heading', { name: 'Sword slash' })).toBeVisible();
  await expect(page.locator('#description')).toContainText('melee/sword-slash');
  const getCanvas = () => page.locator('#preview').evaluate(canvas => canvas.toDataURL());
  const first = await getCanvas();
  for (let frame = 0; frame < 6; frame++) await page.getByRole('button', { name: '+1 khung' }).click();
  await expect.poll(getCanvas).not.toBe(first);
  await page.getByRole('combobox', { name: 'Lớp', exact: true }).selectOption('front');
  await page.getByLabel('Tâm và socket').check();
  await page.getByRole('button', { name: 'Thêm mốc' }).click();
  await expect(page.getByRole('list', { name: 'Các mốc hiệu ứng' })).toContainText('melee/sword-slash');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải JSON' }).click();
  expect((await download).suggestedFilename()).toBe('soul-of-meal-fx.json');
  await page.getByLabel('Giảm chuyển động').check();
  await expect(page.getByRole('button', { name: 'Phát', exact: true })).toBeDisabled();
  await page.screenshot({ path: info.outputPath('studio.png') });
  expect(errors).toEqual([]);
});
