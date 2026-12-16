import { test, expect } from '@playwright/test';
import { interact, leaveOpening, openGarden, returnToTown } from './world-steps.mjs';

async function tab(page, name) {
  await page.getByRole('navigation', { name: 'Sinh hoạt làng' }).getByRole('button', { name, exact: true }).click();
}

test('grow and harvest crops, cook a meal and reload the shared bag', async ({ page }, info) => {
  test.setTimeout(45_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.install({ time: new Date(2026, 11, 7, 10) });
  await page.goto('/?qa=adventure');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await leaveOpening(page);
  await openGarden(page);
  await expect(page.getByRole('heading', { name: 'Vườn làng' })).toBeVisible();
  const seeds = page.locator('select').first();
  await seeds.selectOption('red_rice');
  await page.getByRole('button', { name: 'Gieo luống 1' }).click();
  await page.getByRole('button', { name: 'Tưới luống 1' }).click();
  await expect(page.getByRole('status')).toContainText('Đã tưới');
  await page.locator('.seed-belt button').filter({hasText:'Gừng'}).dragTo(page.getByRole('button',{name:'Gieo luống 2'}));
  await page.getByRole('button', { name: 'Tưới luống 2' }).click();
  await expect(page.getByRole('status')).toContainText('Đã tưới Gừng');
  await expect(page.getByRole('button', { name: 'Thu hoạch luống 2' })).toBeDisabled();
  const wateredAt = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(wateredAt + 60_000);
  await page.clock.runFor(1100);
  await expect(page.getByText('Có thể thu hoạch', { exact: true })).toHaveCount(2);
  await page.getByRole('button', { name: 'Thu hoạch luống 1' }).click();
  await expect(page.getByRole('button', { name: 'Gieo luống 1' })).toBeEnabled();
  await page.getByRole('button', { name: 'Thu hoạch luống 2' }).click();
  await expect(page.getByRole('button', { name: 'Gieo luống 2' })).toBeEnabled();
  await page.screenshot({ path: info.outputPath('garden.png'), fullPage: true });
  await tab(page, 'Bếp làng');
  await page.getByText('Bật hỗ trợ canh thời điểm và giữ lửa').click();
  await page.getByRole('button', { name: 'Nấu Cơm gừng' }).click();
  const chop = page.getByRole('button', { name: 'Sơ chế', exact: true });
  for (let i = 0; i < 3; i++) await chop.click();
  await expect(page.getByRole('meter', { name: 'Nhiệt độ' })).toBeVisible();
  await page.clock.runFor(3750);
  const instructions = page.getByText(/^Nêm theo thứ tự/);
  await expect(instructions).toBeVisible();
  const spices = (await instructions.innerText()).match(/^Nêm theo thứ tự (.*)\. Đã nêm/)[1].split(' → ');
  for (const spice of spices) await page.getByRole('button', { name: spice, exact: true }).click();
  await expect(page.getByText(/Tuyệt phẩm · Cắt .* · Lửa .* · Nêm 3\/3 · Mở nấu nhanh/)).toBeVisible();
  await page.getByRole('button', { name: 'Cất món vào túi' }).click();
  await tab(page, 'Túi đồ');
  await expect(page.getByText(/Cơm gừng · Tuyệt phẩm/).first()).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await openGarden(page);
  await tab(page, 'Túi đồ');
  await expect(page.getByText(/Cơm gừng · Tuyệt phẩm/).first()).toBeVisible();
  await page.locator('.pack-grid button').filter({hasText:'Cơm gừng'}).first().click();
  await page.getByRole('button',{name:'Gói lên Tháp'}).click();
  await expect(page.getByText('Đã gói · Cơm gừng · Tuyệt phẩm')).toBeVisible();
  await tab(page, 'Lên Tháp');
  await expect(page.locator('#tower-loadout')).toContainText('+15 Mana tối đa');
  await page.locator('[data-tower=start]').click();
  await expect(page.locator('#tower-mp')).toHaveAttribute('max','55',{timeout:12000});
  const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('soul-of-meal.save.v3')).save);
  expect(save.modes.infiniteTower.runs.adventure.build.supplies.meal).toEqual({recipe:'ginger_rice',quality:2});
  expect(save.quest.parcel).toBeUndefined();
  expect(errors).toEqual([]);
});

test('assisted fishing catches and stores a fish using standard controls', async ({ page }, info) => {
  await page.goto('/?qa=adventure');
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await leaveOpening(page);
  await interact(page, 'Bến cá');
  await interact(page, 'Thả câu');
  await page.getByText('Bật hỗ trợ móc câu và kéo dây').click();
  await page.getByRole('button', { name: 'Chuẩn bị cần câu' }).click();
  await page.getByRole('button', { name: 'Thả phao' }).click();
  await page.getByRole('button', { name: 'Móc câu' }).click();
  const reel = page.getByRole('button', { name: 'Giữ để kéo dây' });
  await reel.focus();
  await page.keyboard.down('Space');
  await page.waitForFunction(() => {
    const activity = document.querySelector('.fishing-activity[data-phase="done"]');
    const canvas = activity?.querySelector('.scene-fx');
    return canvas?.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
      .data.some((value, i) => i % 4 === 3 && value > 85);
  });
  await page.keyboard.up('Space');
  await expect(page.getByRole('button', { name: 'Cất cá vào túi' })).toBeHidden();
  await expect(page.getByText(/^Đã câu được/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('fishing.png'), fullPage: true });
  await page.getByRole('button', { name: 'Cất cá vào túi' }).click();
  await expect(page.getByText('Đã câu 1', { exact: true })).toBeVisible();
});

test('restaurant serves stocked food and updates coins after a reload', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 7, 10) });
  await page.goto('/?qa=adventure');
  await page.evaluate(async () => {
    const { browserSaveStore } = await import('/src/core/save.ts');
    const store = browserSaveStore();
    await store.open('new');
    await store.transact(draft => {
      draft.quest.forestMemory = 'completed';
      draft.inventory.stacks.ginger_rice = 3;
      return { changed: true, value: null };
    });
  });
  await page.reload();
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await returnToTown(page);
  await interact(page, 'Bếp làng');
  await interact(page, 'Quán Vạn Vị');
  await page.getByText('Cơm gừng · 3 phần', { exact: true }).click();
  await page.getByRole('button', { name: 'Mở ca ba bàn' }).click();
  await expect(page.getByText('Bàn 1', { exact: false }).first()).toBeVisible();
  await expect(page.locator('[data-order-at]')).toHaveCount(3);
  await page.reload();
  await page.clock.fastForward(42_000);
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await returnToTown(page);
  await interact(page, 'Bếp làng');
  await interact(page, 'Quán Vạn Vị');
  await expect(page.getByText('Đã phục vụ', { exact: true })).toHaveCount(3);
  await expect(page.locator('.village-cover p')).toHaveText('171 vàng');
});

test('manual dining takes a dragged dish and taps, keeps waiting through reload and pays each table once',async({page},info)=>{
  await page.goto('/?qa=adventure');
  await page.evaluate(async()=>{
    const {browserSaveStore}=await import('/src/core/save.ts');
    const store=browserSaveStore();await store.open('new');
    await store.transact(draft=>{
      draft.quest.liliaReturned=true;
      Object.assign(draft.inventory.stacks,{ginger_rice:1,mushroom_soup:1,moon_broth:1});
      return {changed:true,value:null};
    });
  });
  const open=async()=>{
    await page.goto('/');await page.locator('#more-games').click();
    await page.locator('[data-visit="restaurant"]').click();
    await expect(page.locator('.inn-seat')).toHaveCount(3);
  };
  await open();
  await page.screenshot({path:info.outputPath('menu.png')});
  for(const dish of ['Cơm gừng','Canh nấm hành','Canh nguyệt sen']) await page.getByText(dish+' · 1 phần',{exact:true}).click();
  await page.getByRole('button',{name:'Tự tay dọn'}).click();
  const tray=page.locator('[data-dish]');
  const guests=page.locator('.inn-seat:enabled');
  await expect(guests).toHaveCount(3);
  if(info.project.use.hasTouch) {
    await page.setViewportSize({width:320,height:568});
    await expect.poll(()=>page.evaluate(()=>{
      const bottom=document.querySelector('.village-cover').getBoundingClientRect().bottom;
      return [...document.querySelectorAll('.inn-speech')].every(b=>b.getBoundingClientRect().top>=bottom)
        && document.querySelector('.inn-bar').getBoundingClientRect().bottom<=document.querySelector('.village-nav').getBoundingClientRect().top;
    })).toBe(true);
  }
  await page.screenshot({path:info.outputPath('tray.png')});
  if(info.project.use.hasTouch){await tray.first().tap();await guests.first().tap();}
  else await tray.first().dragTo(guests.first());
  await expect(guests).toHaveCount(2);
  await open();
  await expect(guests).toHaveCount(2);
  await tray.last().click();await guests.first().click();
  await expect(page.getByRole('status').filter({hasText:'đang chờ'})).toBeVisible();
  await expect(guests).toHaveCount(2);
  for(const n of [1,0]){
    await tray.first().click();await guests.first().click();
    await expect(guests).toHaveCount(n);
  }
  await expect(page.getByText('Đã phục vụ',{exact:true})).toHaveCount(3);
  await page.screenshot({path:info.outputPath('served.png')});
  await expect(page.locator('.village-cover p')).toHaveText('198 vàng');
});
