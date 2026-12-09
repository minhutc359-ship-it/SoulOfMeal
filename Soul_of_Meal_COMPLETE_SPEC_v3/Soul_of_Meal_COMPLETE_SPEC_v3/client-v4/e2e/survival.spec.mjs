import { test, expect } from '@playwright/test';
import { leaveOpening, openTraining } from './world-steps.mjs';

const mode = page => openTraining(page, 'Sinh tồn');

test('survival uses the field controls and freezes the timer for an XP upgrade', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = target => {
      if (target instanceof Uint32Array && target.length === 1) { target[0] = 1; return target; }
      return random(target);
    };
  });
  await page.clock.install();
  await page.goto('/?qa=adventure');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await leaveOpening(page);
  await mode(page);
  await expect(page.getByRole('button', { name: 'Chơi có thưởng' })).toBeDisabled();
  await page.getByLabel('Vị Linh', { exact: true }).selectOption('chr_pho_lamvu');
  await expect(page.locator('#survival-perk')).toContainText('bắn xa hơn');
  await page.getByLabel('Vị Linh', { exact: true }).selectOption('chr_bunbo_holinh');
  await page.getByRole('button', { name: 'Luyện thử' }).click();
  await expect(page.locator('#survival-time')).toHaveText('5:00');
  const upgrade = page.getByRole('dialog');
  if (info.project.name === 'mobile-chromium') {
    const controller = await page.context().newCDPSession(page);
    const { x, y, width, height } = await page.locator('.survival-shell .joystick').boundingBox();
    const directions = [[0, -28], [28, 0], [0, 28], [-28, 0]];
    for (let i = 0; i < 16 && !await upgrade.isVisible(); i++) {
      const [dx, dy] = directions[i % 4];
      await controller.send('Input.dispatchTouchEvent', { type: 'touchStart',
        touchPoints: [{ x: x + width / 2 + dx, y: y + height / 2 + dy }] });
      await page.clock.runFor(1330);
      await controller.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await controller.detach();
  } else {
    const keys = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
    for (let i = 0; i < 16 && !await upgrade.isVisible(); i++) {
      const key = keys[i % keys.length];
      await page.keyboard.down(key);
      await page.clock.runFor(1330);
      await page.keyboard.up(key);
    }
  }
  await expect(upgrade).toBeVisible();
  await expect(upgrade.getByRole('button')).toHaveCount(3);
  const time = await page.locator('#survival-time').textContent();
  await page.clock.runFor(2000);
  await expect(page.locator('#survival-time')).toHaveText(time);
  await page.screenshot({ path: info.outputPath('survival-upgrade.png') });
  await upgrade.getByRole('button').first().click();
  await expect(upgrade).toBeHidden();
  await expect(page.locator('#survival-level')).toHaveText('Cấp 2');

  const dodge = page.getByRole('button', { name: 'Né', exact: true });
  if (info.project.name === 'mobile-chromium') {
    await page.setViewportSize({ width: 740, height: 393 });
    await dodge.tap();
  } else await page.keyboard.press('Space');
  await expect(dodge).toBeDisabled();
  await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  await expect(page.getByText('Đang tạm dừng', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await page.screenshot({ path: info.outputPath('survival-field.png') });
  await page.getByRole('button', { name: 'Quay lại' }).click();
  await expect(page.getByRole('heading', { name: 'Làng Khởi Vị' })).toBeVisible();
  const attempts = await page.evaluate(() => JSON.parse(localStorage.getItem('soul-of-meal.save.v3')).save.attempts);
  expect(attempts).toEqual({});
  expect(errors).toEqual([]);
});
