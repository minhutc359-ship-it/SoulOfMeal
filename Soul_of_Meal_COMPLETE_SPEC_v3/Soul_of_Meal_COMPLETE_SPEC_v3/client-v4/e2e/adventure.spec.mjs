import { test, expect } from '@playwright/test';

async function interact(page, landmark) {
  await page.locator('#world-map summary').click();
  await page.locator('#world-spots').getByRole('button', { name: landmark, exact: true }).click();
  const button = page.locator('#world-interact');
  await expect(button).toContainText(landmark);
  await expect(button).toBeEnabled();
  await button.click();
}

test('village introduction unlocks the forest and a real fight', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await page.getByRole('button', { name: 'Vào làng' }).click();
  await expect(page.getByRole('heading', { name: 'Đêm Thất Vị' })).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ qua mở đầu' }).click();
  await expect(page.locator('#world-emote')).toContainText('Đi bộ bằng WASD');
  await interact(page, 'Lilia');
  await page.getByRole('button', { name: 'Nhận nhiệm vụ' }).click();
  await expect(page.locator('#world-quest')).toContainText('rương ký ức');
  await interact(page, 'Rương ký ức');
  await page.getByRole('button', { name: 'Lấy bản đồ' }).click();
  await interact(page, 'Cổng vào rừng');
  await expect(page.getByRole('heading', { name: 'Rừng Nguyên Liệu' })).toBeVisible();
  await interact(page, 'Bờ suối cạn');
  await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Lần theo rễ cây' }).click();
  await interact(page, 'Đập rễ Diệp Nhi');
  await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Gỡ rễ để nước về làng' }).click();
  await interact(page, 'Vết tích mất vị');
  await page.getByRole('button', { name: 'Ghi nhớ' }).click();
  await interact(page, 'Bãi nấm');
  await page.getByRole('button', { name: 'Vào trận' }).click();
  await expect(page.locator('#arena-wave')).toHaveText('Đợt 1/2');
  await expect(page.locator('#fighter-name')).toHaveText('Bún Bò Hỏa Linh');
  if (info.project.name === 'mobile-chromium') await page.locator('[data-action="skill1"]').tap();
  else await page.keyboard.press('KeyQ');
  await expect(page.locator('[data-action="skill1"]')).toBeDisabled();
  await page.getByRole('button', { name: 'Tạm dừng' }).click();
  await expect(page.getByRole('button', { name: 'Tiếp tục' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('adventure.png'), fullPage: true });
  await page.getByRole('button', { name: 'Quay lại' }).click();
  await expect(page.locator('#world-title')).toHaveText('Rừng Nguyên Liệu');
  await page.reload();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByRole('button', { name: 'Vào làng' }).click();
  await expect(page.locator('#world-quest')).toContainText('Qua cổng làng');
  expect(errors).toEqual([]);
});
