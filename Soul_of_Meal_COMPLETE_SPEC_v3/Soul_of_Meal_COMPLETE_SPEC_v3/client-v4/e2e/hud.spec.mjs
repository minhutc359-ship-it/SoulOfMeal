import { expect, test } from '@playwright/test';
import { leaveOpening, openTraining } from './world-steps.mjs';

async function center(locator) {
  const { x, y, width, height } = await locator.boundingBox();
  return { x: x + width / 2, y: y + height / 2 };
}

function playerX(radar) {
  return radar.evaluate(canvas => {
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let x = 0;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === 185 && pixels[i + 1] === 255 && pixels[i + 2] === 218 && pixels[i + 3] === 255) {
        x += (i / 4) % canvas.width;
        count++;
      }
    }
    return count ? x / count : null;
  });
}

test('arena captures a directional skill drag while movement is held', async ({ page }, info) => {
  await page.goto('/?qa=adventure');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await leaveOpening(page);
  await openTraining(page, 'Luyện tập');
  await page.getByRole('button', { name: 'Vào trận', exact: true }).click();
  const stick = page.locator('.joystick');
  const skill = page.getByRole('button', { name: 'Hỏa Đao Trảm' });
  const secondSkill = page.getByRole('button', { name: 'Hỏa Luân' });
  const radar = page.locator('#arena-radar');
  await expect(skill).toBeEnabled();
  await expect.poll(() => playerX(radar)).not.toBe(null);
  const before = await playerX(radar);
  const target = await center(skill);

  if (info.project.name === 'mobile-chromium') {
    const session = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
    const left = { ...await center(stick), id: 1 };
    const right = { ...target, id: 2 };
    await touch('touchStart', [left]);
    left.x -= 27;
    await touch('touchMove', [left]);
    await expect(stick).toHaveAttribute('data-held', 'true');
    await touch('touchStart', [left, right]);
    right.y -= 32;
    await touch('touchMove', [left, right]);
    await expect(skill).toHaveAttribute('data-aiming', 'true');
    await expect.poll(() => playerX(radar)).toBeLessThan(before - 2);
    await touch('touchEnd', [right]);
    await expect(skill).toBeDisabled();
    await expect(stick).toHaveAttribute('data-held', 'true');
    await touch('touchEnd', []);
    await expect(stick).not.toHaveAttribute('data-held');

    const cancel = { ...await center(secondSkill), id: 3 };
    await touch('touchStart', [cancel]);
    await expect(secondSkill).toHaveAttribute('data-aiming', 'true');
    await touch('touchCancel', []);
    await expect(secondSkill).toBeEnabled();
    await expect(secondSkill).not.toHaveAttribute('data-aiming');
    await session.detach();
  } else {
    await page.keyboard.down('KeyA');
    await page.mouse.move(target.x, target.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y - 32);
    await expect(skill).toHaveAttribute('data-aiming', 'true');
    await expect.poll(() => playerX(radar)).toBeLessThan(before - 2);
    await page.mouse.up();
    await page.keyboard.up('KeyA');
    await expect(skill).toBeDisabled();
  }

  await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  const pausedTime = await page.locator('#arena-time').textContent();
  await expect(page.getByText('Trận đấu tạm dừng', { exact: true })).toBeVisible();
  if (info.project.name === 'mobile-chromium') await page.setViewportSize({ width: 740, height: 393 });
  const canvas = await page.locator('#arena-canvas').boundingBox();
  expect(canvas.width / canvas.height).toBeCloseTo(16 / 9, 2);
  const attack = await page.locator('[data-action=attack]').boundingBox();
  const defense = await page.locator('[data-action=parry]').boundingBox();
  expect(attack.x).toBeGreaterThanOrEqual(defense.x + defense.width);
  await expect(page.locator('#arena-time')).toHaveText(pausedTime);
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await expect(secondSkill).toBeEnabled();
  await page.screenshot({ path: info.outputPath('arena-hud.png') });
});
