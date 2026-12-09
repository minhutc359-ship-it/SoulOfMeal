import { test, expect } from '@playwright/test';
import { arrive, interact, leaveOpening } from './world-steps.mjs';

test('original house art leads to walkable interiors and activities return to the same doorway', async ({ page }, info) => {
  test.setTimeout(45_000);
  await page.goto('/?qa=adventure');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await leaveOpening(page);
  await expect(page.locator('#world-go')).toBeEnabled();
  await expect(page.locator('#world-title')).toHaveText('Làng Khởi Vị');
  await page.screenshot({ path: info.outputPath('village-exploration.png') });

  await interact(page, 'Hội quán');
  await expect(page.locator('#world-title')).toHaveText('Hội quán');
  await expect(page.locator('.world-shell')).toHaveAttribute('style', /village_guild/);
  await page.screenshot({ path: info.outputPath('guild-interior.png') });
  await interact(page, 'Vị Linh');
  await expect(page.getByRole('heading', { name: 'Điện Vạn Vị' })).toBeVisible();
  await page.locator('#hall-back').click();
  await expect(page.locator('#world-title')).toHaveText('Hội quán');
  await expect(page.locator('#world-interact')).toContainText('Vị Linh');

  await interact(page, 'Ra ngoài');
  await expect(page.locator('#world-interact')).toContainText('Hội quán');
  await interact(page, 'Bếp làng');
  await expect(page.locator('.world-shell')).toHaveAttribute('style', /village_kitchen/);
  await interact(page, 'Ra ngoài');
  await expect(page.locator('#world-interact')).toContainText('Bếp làng');

  await interact(page, 'Tiệm nguyên liệu');
  await expect(page.locator('.world-shell')).toHaveAttribute('style', /village_merchant/);
  const exit = await arrive(page, 'Ra ngoài');
  if (info.project.use.hasTouch) await exit.tap();
  else await page.keyboard.press('KeyF');
  await expect(page.locator('#world-interact')).toContainText('Tiệm nguyên liệu');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
});

test('routed walking goes around colliders and reaches every named destination', async ({ page }) => {
  await page.goto('/?qa=adventure');
  expect(await page.evaluate(async () => {
    const { townMaps, chapterMaps, colliders } = await import('/src/adventure/world-layout.ts');
    const { navigation, gap } = await import('/src/adventure/world-navigation.ts');
    const failures = [];
    for (const map of Object.values({ ...townMaps, ...chapterMaps })) {
      const walk = navigation(map.bounds, colliders(map));
      const points = [map.start, ...map.nodes];
      for (const start of points) {
        if (!walk.walkable(start)) failures.push(['blocked point', map.title, start]);
        for (const end of points) {
          let position = start;
          for (const next of walk.route(start, end)) {
            position = walk.move(position, next.x - position.x, next.y - position.y);
          }
          if (gap(position, end) > .1) failures.push(['unreachable', map.title, start, end]);
        }
      }
    }
    const map = townMaps.village;
    const walk = navigation(map.bounds, colliders(map));
    if (walk.move({ x: 74, y: 145 }, 0, -80).y < 116.4) failures.push(['can walk through kitchen']);
    const table = navigation({ left: 0, top: 0, right: 60, bottom: 60 },
      [{ type: 'rect', x: 27, y: 15, width: 12, height: 30 }]);
    const slide = table.move({ x: 14, y: 25 }, 15, 17);
    if (slide.x !== 22 || slide.y !== 42) failures.push(['wall did not allow sliding', slide]);
    return failures;
  })).toEqual([]);
});
