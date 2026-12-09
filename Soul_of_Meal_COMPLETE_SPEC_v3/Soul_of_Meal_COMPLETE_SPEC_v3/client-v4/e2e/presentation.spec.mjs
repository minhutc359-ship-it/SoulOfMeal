import { expect, test } from '@playwright/test';
import { interact, leaveOpening } from './world-steps.mjs';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const fullscreen = (page, name) => button(page, name).filter({ visible: true }).first();

test('the small map starts at its title and landscape keeps an expandable quest tracker', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/?qa=adventure');
  await button(page, 'Bắt đầu').click();
  await leaveOpening(page);
  await expect(page.locator('#world-go')).toBeEnabled();
  await button(page, 'Bản đồ').click();
  const overview = await page.locator('#world-overview').boundingBox();
  const frame = await page.locator('#world-atlas').boundingBox();
  expect(overview.y).toBeGreaterThanOrEqual(frame.y);
  expect(overview.y + overview.height).toBeLessThanOrEqual(frame.y + frame.height);
  await expect(button(page, 'Đóng bản đồ')).toBeFocused();
  await button(page, 'Đóng bản đồ').click();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('#world-quest')).toBeHidden();
  await button(page, 'Chi tiết nhiệm vụ').click();
  await expect(page.locator('#world-quest')).toBeVisible();
  await button(page, 'Chi tiết nhiệm vụ').click();
  await expect(page.locator('#world-quest')).toBeHidden();
  await expect(fullscreen(page, 'Toàn màn hình ngang')).toBeVisible();
});

test('fullscreen exits cleanly and mute remains active after reload', async ({ page }, info) => {
  await page.goto('/?qa=adventure');
  await fullscreen(page, 'Toàn màn hình ngang').click();
  await expect(fullscreen(page, 'Thoát toàn màn hình')).toHaveAttribute('aria-pressed', 'true');
  if (!info.project.use.hasTouch) await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await fullscreen(page, 'Thoát toàn màn hình').click();
  await expect(fullscreen(page, 'Toàn màn hình ngang')).toHaveAttribute('aria-pressed', 'false');

  await button(page, 'Tắt nhạc').click();
  await page.reload();
  await expect(button(page, 'Bật nhạc')).toBeVisible();
  await button(page, 'Bắt đầu').click();
  await leaveOpening(page);
  await button(page, 'Menu').click();
  await expect(button(page, 'Bật nhạc')).toBeVisible();
});

test('Hỏa Thành offers a repeat-safe coal delivery that persists through reload', async ({ page }) => {
  await page.goto('/?qa=adventure');
  await page.evaluate(async () => {
    const { browserSaveStore } = await import('/src/core/save.ts');
    const store = browserSaveStore();
    await store.open('new');
    await store.transact(save => {
      save.quest.forestMemory = 'completed';
      return { changed: true, value: null };
    });
  });
  await page.reload();
  await button(page, 'Tiếp tục').click();
  await expect(page.locator('#world-title')).toHaveText('Hỏa Thành Cố Đô');
  await interact(page, 'Thợ lò Tâm');
  await button(page, 'Nhận giỏ than').click();
  await expect(page.locator('#world-errand')).toBeVisible();
  await page.reload();
  await button(page, 'Tiếp tục').click();
  await expect(page.locator('#world-errand')).toBeVisible();
  await interact(page, 'Đèn ngoài xưởng');
  await button(page, 'Tiếp than cho đèn').click();
  await expect(page.locator('#world-profile')).toContainText('132 vàng');
  await interact(page, 'Đèn ngoài xưởng');
  await expect(page.locator('#world-dialog-line')).toContainText('vẫn sáng');
  await expect(page.locator('#world-profile')).toContainText('132 vàng');
});
