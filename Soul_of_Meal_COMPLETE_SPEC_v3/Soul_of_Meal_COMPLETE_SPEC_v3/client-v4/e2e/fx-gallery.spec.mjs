import { expect, test } from '@playwright/test';

test('the player can find and play a repo animation in the full catalog', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?qa=adventure');
  await page.evaluate(async () => {
    const { browserSaveStore } = await import('/src/core/save.ts');
    const store = browserSaveStore();
    await store.open('new');
    await store.transact(save => {
      save.quest.v4OpeningSeen = true;
      return { changed: true, value: null };
    });
  });
  await page.reload();
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await expect(page.locator('#world-go')).toBeEnabled();
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Thư viện hiệu ứng' }).click();
  const gallery = page.getByRole('dialog', { name: 'Thư viện hiệu ứng' });
  await expect(gallery.getByRole('status')).toHaveText('244/244 hiệu ứng');
  await gallery.getByRole('searchbox').fill('water/splash');
  await expect(gallery.getByRole('status')).toHaveText('1/244 hiệu ứng');
  await gallery.getByRole('button', { name: 'Xem animation' }).click();
  await expect(gallery.getByRole('status')).toHaveText('water/splash');
  await expect.poll(() => gallery.locator('canvas').evaluate(canvas => (
    canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((channel, i) => i % 4 === 3 && channel > 100)
  )), { intervals: [25, 50, 100] }).toBe(true);
  await page.screenshot({ path: info.outputPath('repo-animation-gallery.png') });
  await gallery.getByRole('button', { name: 'Đóng thư viện' }).click();
  await expect(gallery).toBeHidden();
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
  expect(errors).toEqual([]);
});
