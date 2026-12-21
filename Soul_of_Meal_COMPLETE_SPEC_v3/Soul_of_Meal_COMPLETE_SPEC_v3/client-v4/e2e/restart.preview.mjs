import { test, expect } from '@playwright/test';

test('Combined restart removes both game caches and leaves unrelated packages alone', async ({page},info) => {
  await page.setViewportSize(info.project.use.isMobile ? {width:320,height:568} : {width:844,height:390});
  await page.goto('/');
  await page.evaluate(async () => {
    localStorage.setItem('soul-of-meal.save.v2',JSON.stringify({version:2,player:{name:'Khách',gold:901}}));
    localStorage.setItem('soul-of-meal.save.v1','previous');
    for(const root of ['./','strategy/client/','other/']) {
      await caches.open('soul-of-meal.practice.v1:'+new URL(root,location.href).href+':old');
    }
  });
  await page.reload();
  await expect(page.locator('#game')).toHaveAttribute('data-combined','true');
  const open=page.locator('#open-restart');
  await expect(open).toBeInViewport({ratio:1});
  await page.evaluate(()=>document.fonts.ready);
  const purse=await page.locator('.purse').boundingBox();
  if(purse)expect(purse.x+purse.width).toBeLessThanOrEqual((await open.boundingBox()).x);
  await page.screenshot({path:info.outputPath('home.png')});
  await open.click();
  await page.locator('#choose-restart').click();
  await expect(page.locator('#restart-cache')).toBeChecked();
  await page.locator('#restart-guest').check();
  await page.screenshot({path:info.outputPath('confirm.png')});
  await Promise.all([page.waitForEvent('load'),page.locator('#restart-accept').click()]);
  await expect(page.locator('#open-save')).toHaveAccessibleName('Bắt đầu');
  const after=await page.evaluate(async()=>({
    caches:await caches.keys(),v2:localStorage.getItem('soul-of-meal.save.v2'),v1:localStorage.getItem('soul-of-meal.save.v1'),
  }));
  expect(after).toEqual({caches:['soul-of-meal.practice.v1:'+new URL('/other/',page.url()).href+':old'],v2:null,v1:null});
});

test('A TCG match in a second tab returns to the title after explicit guest reset', async ({page,context})=>{
  test.setTimeout(45000);
  await page.goto('/');
  const duel=await context.newPage();
  await duel.goto('/strategy/client/index.html?mode=tcg');
  await duel.getByRole('button',{name:'Vào TCG',exact:true}).click();
  await duel.getByRole('button',{name:'Giữ bài và vào trận'}).click();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('soul-of-meal.save.v2'))?.modes?.tcg?.mulliganDone)).toBe(true);
  await page.bringToFront();
  await page.locator('#open-restart').click();
  await page.locator('#choose-restart').click();
  await page.locator('#restart-guest').check();
  await Promise.all([page.waitForEvent('load'),page.locator('#restart-accept').click()]);
  await expect(duel.locator('#open-save')).toHaveAccessibleName('Bắt đầu',{timeout:12000});
  await duel.reload();
  expect(await duel.evaluate(()=>localStorage.getItem('soul-of-meal.save.v2'))).toBeNull();
});
