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

test('Tactical readout lists the opening hand without committing a move',async({page},info)=>{
  await page.goto('/');
  await page.locator('.mode.tcg').click();
  await page.locator('[data-enter]').click();
  await page.getByLabel('Menu game').click();
  await page.locator('[data-tcg-tactics]').click();
  await expect(page.locator('.tcg-tactics article')).toHaveCount(4);
  await expect(page.locator('.tcg-tactics [data-ready]')).toHaveCount(3);
  await page.screenshot({path:info.outputPath('tactics.png')});
  await page.locator('[data-close-info]').click();
  await expect(page.locator('[data-tcg-mulligan]')).toBeVisible();
});

test('Manual preparation and right flank keep pieces on the deployed board at lock',async({page},info)=>{
  await page.goto('/');
  await page.locator('.mode.chess').click();
  await page.locator('[data-enter]').click();
  if(info.project.use.isMobile)await page.setViewportSize({width:844,height:390});
  await page.getByLabel('Menu game').click();
  await page.locator('[data-prep-clock]').click();
  await expect(page.locator('[data-chess-clock]')).toHaveText('Tự bấm');
  await page.locator('[data-buy]:enabled').first().click();
  await page.locator('[data-bench]').first().click();
  await page.locator('[data-cell="3,1"]').click();
  await page.getByLabel('Menu game').click();
  await page.locator('[data-chess-tactics]').click();
  await page.locator('[data-layout-plan=right]').click();
  await expect(page.locator('[data-chess-board-index]')).toHaveAttribute('data-cell',/^6,/);
  await page.evaluate(()=>window.prepBoard=document.querySelector('.chess-formation'));
  await page.locator('[data-chess-fight]').click();
  await expect(page.locator('[data-chess-pause]')).toBeVisible();
  expect(await page.evaluate(()=>window.prepBoard===document.querySelector('.chess-formation'))).toBe(true);
  await page.screenshot({path:info.outputPath('flank.png')});
});
