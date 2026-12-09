import { test, expect } from '@playwright/test';
import { leaveOpening } from './world-steps.mjs';

test('keyboard or touch opens a fresh profile and continues after reload', async ({ page }, info) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/?qa=adventure');
  const start = page.getByRole('button', { name: 'Bắt đầu' });
  await expect(start).toBeEnabled();
  if (info.project.name === 'desktop-chromium') {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Tháp Linh Hồn', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(start).toBeFocused();
    await page.keyboard.press('Enter');
  } else {
    await start.tap();
  }
  await leaveOpening(page);
  await expect(page.locator('#world-go')).toBeEnabled();
  const hub = page.getByRole('heading', { name: 'Làng Khởi Vị' });
  await expect(hub).toBeFocused();
  await expect(page.locator('#world-profile')).toContainText('120');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
  await page.screenshot({ path: info.outputPath('village.png') });
  await page.reload();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await expect(hub).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('imports existing device save and preserves all original V3.2 bytes', async ({ page }) => {
  const legacy = '{"version":2,"player":{"name":"Lilia","gold":789},"adventure":{"battle":{"live":true}}}';
  await page.goto('/?qa=adventure');
  await page.evaluate(raw => localStorage.setItem('soul-of-meal.save.v2', raw), legacy);
  await page.reload();
  await page.getByRole('button', { name: 'Nhập hồ sơ V3.2' }).click();
  await expect(page.locator('#world-profile')).toContainText('789');
  await expect(page.getByRole('status')).toContainText('Đã nhập hồ sơ');
  expect(await page.evaluate(() => localStorage.getItem('soul-of-meal.save.v2'))).toBe(legacy);
});

test('damaged saves show export and require confirmation to create a replacement', async ({ page }) => {
  await page.goto('/?qa=adventure');
  await page.evaluate(() => localStorage.setItem('soul-of-meal.save.v3', '{broken'));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Tải bản sao lưu' })).toBeVisible();
  await page.getByRole('button', { name: 'Tạo lại hồ sơ V4' }).click();
  await page.getByRole('button', { name: 'Hủy' }).click();
  expect(await page.evaluate(() => localStorage.getItem('soul-of-meal.save.v3'))).toBe('{broken');
  await page.getByRole('button', { name: 'Tạo lại hồ sơ V4' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Tạo lại', exact: true }).click();
  await leaveOpening(page);
  await expect(page.getByRole('heading', { name: 'Làng Khởi Vị' })).toBeVisible();
});
