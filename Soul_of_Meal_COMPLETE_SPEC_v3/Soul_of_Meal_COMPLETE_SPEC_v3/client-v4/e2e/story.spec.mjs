import { test, expect } from '@playwright/test';

async function resumeStory(page, progress, lead) {
  await page.goto('/');
  await page.evaluate(async ({ progress, lead }) => {
    const { browserSaveStore } = await import('/src/core/save.ts');
    const store = browserSaveStore();
    await store.open('new');
    await store.transact(save => {
      save.quest.forestMemory = 'completed';
      if (progress) save.quest.v4Story = progress;
      if (lead) save.collection = [lead, ...save.collection.filter(id => id !== lead)];
      return { changed: true, value: null };
    });
  }, { progress, lead });
  await resume(page);
}

async function resume(page) {
  await page.reload();
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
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

  await goal(page, 'Lilia');
  await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Bắt đầu nhiệm vụ', exact: true }).click();
  await goal(page, 'Sân xưởng cũ');
  await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Mượn chiếc đèn che gió' }).click();
  await expect(page.locator('#world-quest')).toContainText('trạm chia than');
  await resume(page);
  await goal(page, 'Trạm chia than');
  await expect(page.getByRole('dialog').getByText(/ba tiếng vào ống khói/)).toBeVisible();
  await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
  await page.getByRole('button', { name: 'Đưa em ra sân xưởng' }).click();
  await expect(page.locator('#world-quest')).toContainText('sổ chuyến than');
  await goal(page, 'Sổ chuyến than');
  await page.getByRole('button', { name: 'Ghi manh mối', exact: true }).click();
  await expect(page.locator('#world-quest')).toContainText('Thao tác');
  await goal(page, 'Van lò');
  const puzzle = page.getByRole('dialog', { name: 'Van lò' });
  await puzzle.getByRole('button', { name: 'Dẫn lửa', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(puzzle.getByRole('button', { name: 'Khóa than', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(puzzle.getByRole('button', { name: 'Xả hơi', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(puzzle.getByRole('status')).toContainText('Thứ tự chưa đúng');
  await expect(puzzle.getByRole('button', { name: 'Dẫn lửa', exact: true })).toBeFocused();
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

const twilightChoices = [
  { choice: 'Mời cùng trở về làng', remembered: 'vì đã nhận lời về ăn với làng' },
  { choice: 'Nhờ giữ cửa cho mọi người', remembered: 'Tôi đã giữ cửa cho mọi người đi qua' },
];

for (const { choice, remembered } of twilightChoices) {
  test(`Adventure remembers Dạ Vũ’s choice · ${choice}`, async ({ page }) => {
    await resumeStory(page, { completed: 4, step: 'report' });
    await goal(page, 'Dạ Vũ');
    await page.getByRole('button', { name: 'Đọc tiếp', exact: true }).click();
    await page.getByRole('button', { name: 'Nói với Dạ Vũ', exact: true }).click();
    await page.getByRole('button', { name: choice, exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Di Tích Vạn Vị' })).toBeVisible();
    await resume(page);
    await goal(page, 'Lilia');
    await expect(page.getByRole('dialog').getByText(remembered, { exact: false })).toBeVisible();
  });
}

async function visibleEnemy(page) {
  return page.locator('#arena-radar').evaluate(canvas => {
    // The existing minimap uses this color for live enemies. Read the player-visible
    // position so the first wave runs with ordinary UI actions and game rules.
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    let x = 0;
    let y = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] !== 255 || pixels[i + 1] !== 145 || pixels[i + 2] !== 110 || pixels[i + 3] !== 255) continue;
      x += i / 4 % canvas.width + .5;
      y += Math.floor(i / 4 / canvas.width) + .5;
      count++;
    }
    return count ? { x: x / count / canvas.width, y: y / count / canvas.height } : null;
  });
}

test('the boss panel leaves party vitals readable at phone widths', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 320, height: 568 });
  await page.clock.install();
  await resumeStory(page, { completed: 0, step: 'battle' }, 'chr_pho_lamvu');
  await goal(page, 'Bếp thiêng');
  await page.getByRole('button', { name: 'Vào trận', exact: true }).click();
  const wave = page.locator('#arena-wave');
  await expect(wave).toHaveText('Đợt 1/2');
  for (const [key, duration] of [['KeyW', 200], ['KeyD', 850]]) {
    await page.keyboard.down(key);
    await page.clock.runFor(duration);
    await page.keyboard.up(key);
  }
  const canvas = page.locator('#arena-canvas');
  for (let attack = 0; attack < 8 && (await wave.textContent()).includes('1/2'); attack++) {
    const enemy = await visibleEnemy(page);
    if (!enemy) { await page.clock.runFor(1700); break; }
    const bounds = await canvas.boundingBox();
    await page.mouse.click(bounds.x + enemy.x * bounds.width, bounds.y + enemy.y * bounds.height);
    await page.clock.runFor(530);
  }
  await expect(wave).toHaveText('Đợt 2/2');
  await expect(page.locator('#arena-boss-phase')).toContainText('Bếp Trưởng Hỏa Diệm');
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 740 }, { width: 740, height: 390 }]) {
    await page.setViewportSize(viewport);
    const vitals = await page.locator('.fighter-card').boundingBox();
    const boss = await page.locator('#arena-boss').boundingBox();
    expect(boss.x >= vitals.x + vitals.width || boss.y >= vitals.y + vitals.height).toBe(true);
    expect(boss.x + boss.width).toBeLessThanOrEqual(viewport.width);
    for (const button of await page.locator('.arena-shell .field-toolbar button:visible').all()) {
      const box = await button.boundingBox();
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.screenshot({ path: info.outputPath('boss-hud-320.png') });
  expect(errors).toEqual([]);
});
