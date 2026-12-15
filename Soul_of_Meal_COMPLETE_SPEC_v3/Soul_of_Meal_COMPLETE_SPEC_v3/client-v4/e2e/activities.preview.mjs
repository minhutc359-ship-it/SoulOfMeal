import { test, expect } from '@playwright/test';
import { SAVE_KEY } from '../src/core/save.ts';
import { hint, play, finished, GOAL } from '../src/banquet/rules.ts';

const visit=async(page,door)=>{
  await page.locator('#more-games').click();
  await page.locator('[data-visit="'+door+'"]').click();
};
test('activity directory opens each existing village and combat destination without bypassing unlocks',async({page})=>{
  test.setTimeout(55000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  for(const [door,name] of Object.entries({garden:'Vườn làng',fishing:'Bến cá',kitchen:'Bếp làng',restaurant:'Quán Vạn Vị'})){
    await visit(page,door);
    await expect(page.locator('.village-cover h2')).toHaveText(name);
    await page.locator('.village-cover button').first().click();
  }
  await visit(page,'festival');
  await expect(page.locator('#festival-pinball')).toBeVisible();
  await expect(page.locator('#festival-defense')).toBeVisible();
  await page.locator('#festival-exit').click();
  await visit(page,'survival');
  await expect(page.locator('#survival-start')).toBeVisible();
  await page.locator('#survival-back').click();
  await visit(page,'challenge');
  await expect(page.getByLabel('Chơi có thưởng và lưu kỷ lục')).toBeDisabled();
  await page.locator('#arena-back').click();
  await expect(page.locator('#open-tower')).toBeVisible();
  expect(errors).toEqual([]);
});

test('kitchen accepts touch or click, persists, honours motion preferences, wins a real game and pays once',async({page},info)=>{
  test.setTimeout(65000);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await page.locator('#more-games').click();
  await page.screenshot({path:info.outputPath('activities.png')});
  await page.locator('[data-visit=banquet]').click();
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).save,SAVE_KEY);
  const tile=i=>page.locator('[data-tile="'+i+'"]');
  const touch=async i=>info.project.use.hasTouch?tile(i).tap():tile(i).click();
  await expect(tile(63)).toBeInViewport();
  await expect(page.locator('#dish-left')).toHaveText('20 lượt');
  await page.locator('#dish-hint').click();
  await expect(page.locator('.suggest')).toHaveCount(2);
  await page.screenshot({path:info.outputPath('match3.png')});
  let b=(await saved()).modes.kitchenMatch.board;
  const [a,d]=hint(b.cells);
  await touch(a);
  await touch(d);
  await expect(page.locator('#dish-left')).toHaveText('19 lượt');
  const checkpoint=(await saved()).modes.kitchenMatch;
  await page.reload();
  await visit(page,'banquet');
  await expect(page.locator('#dish-left')).toHaveText('19 lượt');
  expect((await saved()).modes.kitchenMatch).toEqual(checkpoint);
  // Find a complete winning path from the actual random board using the real rules.
  for (let run=0;run<3;run++){
    b=(await saved()).modes.kitchenMatch.board;
    while(!finished(b)){
      let best;
      for(let i=0;i<64;i++) for(const j of [i+8,i+1]){
        const next=play(b,i,j);
        if(next && (!best || next.board.score>best.board.score)) best={i,j,board:next.board};
      }
      await touch(best.i);
      await touch(best.j);
      b=best.board;
      await expect(page.locator('#dish-left')).toHaveText(b.moves+' lượt');
    }
    if(b.score>=GOAL) break;
    await page.locator('#dish-hint').click();
    await expect(page.locator('#dish-left')).toHaveText('20 lượt');
  }
  expect(b.score).toBeGreaterThanOrEqual(GOAL);
  await expect(page.locator('#dish-message')).toContainText('Đã nhận');
  const inventory=(await saved()).inventory;
  expect(inventory.stacks.shiitake).toBe(1);
  expect(inventory.stacks.scallion).toBe(1);
  await page.locator('#dish-back').click();
  await visit(page,'banquet');
  await expect(page.locator('#dish-hint')).toHaveText('Chơi lại');
  expect((await saved()).inventory).toEqual(inventory);
});
