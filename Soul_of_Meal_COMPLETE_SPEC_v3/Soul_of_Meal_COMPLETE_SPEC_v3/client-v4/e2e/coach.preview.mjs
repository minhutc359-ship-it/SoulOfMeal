import {test,expect} from '@playwright/test';
test('Fill a fresh 24-card draft and undo without modifying the active slot',async({page})=>{
  await page.goto('/');
  await page.locator('.mode.tcg').click();
  await page.locator('[data-enter]').click();
  await page.getByLabel('Menu game').click();
  await page.locator('[data-page="deck"]').first().click();
  const slot=page.locator('[data-deck-slot]');
  await slot.selectOption('1');
  const count=page.locator('.deck-summary strong').first();
  await expect(count).toHaveText('0/24 lá');
  await page.locator('[data-fill-deck]').click();
  await expect(count).toHaveText('24/24 lá');
  await slot.selectOption('0');
  await expect(page.locator('[data-undo-deck]')).toBeDisabled();
  await slot.selectOption('1');
  await page.locator('[data-undo-deck]').click();
  await expect(count).toHaveText('0/24 lá');
});

test('Activate a named synergy from the bench and keep the same board at lock',async({page},info)=>{
  const {createDefaultSave,SAVE_KEY}=await import('../../client/src/core/save.js');
  const {createChessRun,buyChessOffer}=await import('../../client/src/modes/autoChess.js');
  const {readFile}=await import('node:fs/promises');
  const load=async name=>JSON.parse(await readFile(new URL('../../examples/auto_chess/'+name+'.json',import.meta.url)));
  const data=createDefaultSave();
  const {units}=await load('units');
  const run=createChessRun(units,await load('shop_odds'),2077);
  run.shop[0]=units[0];
  run.shop[1]=units[5];
  data.modes.chess=buyChessOffer(buyChessOffer(run,0,{zone:'board',x:3,y:3}),1);
  await page.goto('/');
  await page.evaluate(([key,data])=>{
    localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem('soul-of-meal.v4.chess-manual','1');
  },[SAVE_KEY,data]);
  await page.locator('.mode.chess').click();
  await page.locator('[data-enter]').click();
  if(info.project.use.isMobile)await page.setViewportSize({width:844,height:390});
  await page.getByLabel('Menu game').click();
  await page.locator('[data-chess-tactics]').click();
  await expect(page.locator('.team-plan')).toContainText('Bếp Lửa');
  await page.locator('[data-apply-team]').click();
  await expect(page.locator('[data-chess-board-index]')).toHaveCount(2);
  await page.evaluate(()=>window.prepBoard=document.querySelector('.chess-formation'));
  await page.locator('[data-chess-fight]').click();
  await expect(page.locator('[data-chess-pause]')).toBeVisible();
  expect(await page.evaluate(()=>window.prepBoard===document.querySelector('.chess-formation'))).toBe(true);
});
