import { test, expect } from '@playwright/test';
import { SAVE_KEY } from '../../client/src/core/save.js';

test('TCG training resolves the three puzzles without replacing the live game', async ({page},info) => {
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  await page.getByRole('link',{name:'TCG',exact:true}).click();
  await page.getByRole('button',{name:'Vào TCG',exact:true}).click();
  const menu=page.locator('[aria-label="Menu game"]');
  await menu.click();
  const snapshot=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k))?.modes.tcg,SAVE_KEY);
  const real=await snapshot();
  expect(real).toBeTruthy();
  await page.locator('[data-tcg-practice]').click();
  const table=page.locator('.practice-table');
  for(const [i,moves] of [['card_hearth_pepper','strike'],['card_trap_mirror'],['card_demo_12']].entries()){
    if(i) await table.getByText('Bài tiếp theo').click();
    if(i===2) await page.screenshot({path:info.outputPath('lesson.png')});
    for (const move of moves) await table.locator('[data-move="'+move+'"]').click();
    await expect(table.locator('[role=status]')).toContainText('Đạt!');
  }
  expect(await snapshot()).toEqual(real);
  expect(errors).toEqual([]);
});
