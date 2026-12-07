import { test, expect } from '@playwright/test';

async function resumeStory(page, progress) {
  await page.goto('/');
  await page.evaluate(async value => {
    const { browserSaveStore } = await import('/src/core/save.ts');
    const store = browserSaveStore();
    await store.open('new');
    await store.transact(save => {
      save.quest.forestMemory = 'completed';
      if (value) save.quest.v4Story = value;
      return { changed: true, value: null };
    });
  }, progress);
  await resume(page);
}

async function resume(page) {
  await page.reload();
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await page.getByRole('button', { name: /Hành trình/ }).click();
}

async function goal(page, name) {
  await page.getByRole('button', { name: 'Đi tới mục tiêu' }).click();
  const interact = page.locator('#world-interact');
  await expect(interact).toContainText(name);
  await interact.click();
}

test('Adventure tracks the current objective, validates its puzzle and resumes the battle checkpoint', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await resumeStory(page);
  await expect(page.getByRole('heading', { name: 'Hỏa Thành Cố Đô' })).toBeVisible();
  await page.getByRole('button', { name: 'Nhật ký', exact: true }).click();
  const log = page.getByRole('dialog', { name: 'Nhật ký hành trình' });
  await expect(log.locator('li')).toHaveCount(7);
  await expect(log.locator('[aria-current=step]')).toContainText('Hỏa Thành Cố Đô');
  await expect(log.getByText('1/7 chương đã hoàn thành')).toBeVisible();
  await log.getByRole('button', { name: 'Đóng', exact: true }).click();

  await goal(page, 'Hỏa Linh');
  await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Bắt đầu nhiệm vụ', exact: true }).click();
  await expect(page.locator('#world-quest')).toContainText('sổ chuyến than');
  await goal(page, 'Sổ chuyến than');
  await page.getByRole('button', { name: 'Ghi manh mối', exact: true }).click();
  await expect(page.locator('#world-quest')).toContainText('Thao tác');
  await goal(page, 'Van lò');
  const puzzle = page.getByRole('dialog', { name: 'Van lò' });
  for (const wrong of ['Dẫn lửa', 'Khóa than', 'Xả hơi']) await puzzle.getByRole('button', { name: wrong, exact: true }).click();
  await expect(puzzle.getByRole('status')).toContainText('Thứ tự chưa đúng');
  await puzzle.getByText('Xem lại manh mối', { exact: true }).click();
  await expect(puzzle.getByText(/Khóa than trước/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('adventure-puzzle.png') });
  for (const right of ['Khóa than', 'Xả hơi', 'Dẫn lửa']) await puzzle.getByRole('button', { name: right, exact: true }).click();
  await expect(puzzle).toBeHidden();
  await expect(page.locator('#world-quest')).toContainText('Bếp Trưởng Hỏa Diệm');

  await resume(page);
  await expect(page.locator('#world-quest')).toContainText('Bếp Trưởng Hỏa Diệm');
  await goal(page, 'Bếp thiêng');
  await expect(page.getByRole('heading', { name: 'Bếp Trưởng Hỏa Diệm' })).toBeVisible();
  await page.getByRole('button', { name: 'Vào trận', exact: true }).click();
  await expect(page.locator('#arena-wave')).toHaveText('Đợt 1/2');
  await expect(page.locator('#fighter-name')).toHaveText('Bún Bò Hỏa Linh');
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hỏa Thành Cố Đô' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Adventure concludes with a replayable epilogue and a completed journal after reload', async ({ page }, info) => {
  await resumeStory(page, { completed: 5, step: 'report' });
  await expect(page.getByRole('heading', { name: 'Di Tích Vạn Vị' })).toBeVisible();
  await goal(page, 'Lilia');
  await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Dọn mâm về làng', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bữa cơm Vạn Vị' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('adventure-epilogue.png') });
  await page.getByRole('button', { name: 'Về làng', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Làng Khởi Vị' })).toBeVisible();

  await resume(page);
  await page.getByRole('button', { name: 'Nhật ký', exact: true }).click();
  const log = page.getByRole('dialog', { name: 'Nhật ký hành trình' });
  await expect(log.getByText('7/7 chương đã hoàn thành')).toBeVisible();
  await log.getByRole('button', { name: /Hỏa Thành Cố Đô/ }).click();
  await expect(page.getByRole('heading', { name: 'Hỏa Thành Cố Đô' })).toBeVisible();
  await page.getByRole('button', { name: 'Nhật ký', exact: true }).click();
  await log.getByRole('button', { name: 'Xem hồi kết' }).click();
  await expect(page.getByRole('heading', { name: 'Bữa cơm Vạn Vị' })).toBeVisible();
});
