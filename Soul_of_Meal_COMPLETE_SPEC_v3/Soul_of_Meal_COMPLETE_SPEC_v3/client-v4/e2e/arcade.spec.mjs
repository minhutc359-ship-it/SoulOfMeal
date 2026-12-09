import { test, expect } from '@playwright/test';
import { interact, leaveOpening } from './world-steps.mjs';

test('festival practice supports defense placement and pinball on desktop and mobile', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?qa=adventure');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await leaveOpening(page);
  await interact(page, 'Sân lễ hội');
  await page.getByRole('button', { name: 'Mở phòng thủ' }).click();
  await expect(page.getByRole('button', { name: 'Chơi có thưởng' })).toBeDisabled();
  await page.getByRole('button', { name: 'Luyện tập' }).click();
  await page.getByRole('button', { name: 'Làn 1, ô 1, trống' }).click();
  await expect(page.getByRole('button', { name: /Làn 1, ô 1, Phở cấp 1/ })).toBeVisible();
  const upgrade = page.getByRole('button', { name: /Nâng cấp/ });
  await expect(upgrade).toBeEnabled();
  if (info.project.use.hasTouch) await upgrade.tap();
  else await upgrade.click();
  await expect(page.getByRole('button', { name: /Làn 1, ô 1, Phở cấp 2/ })).toBeVisible();
  const effects = page.locator('.defense-board canvas.scene-fx');
  await expect(effects).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const grid = await page.locator('#defense-grid').boundingBox();
  const lastTile = await page.locator('.defense-tile').last().boundingBox();
  expect(lastTile.x + lastTile.width).toBeLessThanOrEqual(grid.x + grid.width + 1);
  await expect.poll(() => effects.evaluate(canvas => (
    canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((value, i) => i % 4 === 3 && value > 85)
  )), { intervals: [25, 50, 100] }).toBe(true);
  await page.screenshot({ path: info.outputPath('defense.png'), fullPage: true });
  await page.getByRole('button', { name: 'Quay lại' }).click();
  await page.getByRole('button', { name: 'Mở bàn pinball' }).click();
  await page.getByRole('button', { name: 'Luyện tập' }).click();
  await expect(page.getByText('3 bi', { exact: true })).toBeVisible();
  await expect(page.locator('#pinball-launch')).toBeEnabled();
  if (info.project.use.hasTouch) await page.getByRole('button', { name: 'Giữ để phóng' }).tap();
  else { await page.locator('#pinball-board').focus(); await page.keyboard.press('Space'); }
  await expect(page.locator('#pinball-power')).toContainText('Dùng hai cần');
  await page.getByRole('button', { name: 'Tạm dừng' }).click();
  await expect(page.getByRole('button', { name: 'Tiếp tục' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('pinball.png'), fullPage: true });
  expect(errors).toEqual([]);
});
