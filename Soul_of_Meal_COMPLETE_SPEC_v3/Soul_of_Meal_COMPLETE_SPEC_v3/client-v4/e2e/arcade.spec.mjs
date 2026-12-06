import { test, expect } from '@playwright/test';

test('festival practice supports defense placement and pinball on desktop and mobile', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await page.getByRole('button', { name: 'Lễ hội' }).click();
  await page.getByRole('button', { name: 'Mở phòng thủ' }).click();
  await expect(page.getByRole('button', { name: 'Chơi có thưởng' })).toBeDisabled();
  await page.getByRole('button', { name: 'Luyện tập' }).click();
  await page.getByRole('button', { name: 'Làn 1, ô 1, trống' }).click();
  await expect(page.getByRole('button', { name: /Làn 1, ô 1, Phở cấp 1/ })).toBeVisible();
  await page.getByRole('button', { name: /Nâng cấp/ }).click();
  await expect(page.getByRole('button', { name: /Làn 1, ô 1, Phở cấp 2/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('defense.png'), fullPage: true });
  await page.getByRole('button', { name: 'Quay lại' }).click();
  await page.getByRole('button', { name: 'Mở bàn pinball' }).click();
  await page.getByRole('button', { name: 'Luyện tập' }).click();
  await expect(page.getByText('3 bi', { exact: true })).toBeVisible();
  if (info.project.name === 'mobile-chromium') await page.getByRole('button', { name: 'Giữ để phóng' }).tap();
  else { await page.locator('#pinball-board').focus(); await page.keyboard.press('Space'); }
  await expect(page.locator('#pinball-power')).toContainText('Dùng hai cần');
  await page.getByRole('button', { name: 'Tạm dừng' }).click();
  await expect(page.getByRole('button', { name: 'Tiếp tục' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('pinball.png'), fullPage: true });
  expect(errors).toEqual([]);
});
