import {test,expect} from '@playwright/test';
const getRun=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('soul-of-meal.save.v3')).save.modes.infiniteTower.runs.adventure);
async function open(page,upstairs){
  await page.goto('/');
  await page.evaluate(async upper=>{
    const {browserSaveStore}=await import('/src/core/save.ts');
    const {openRun,battleFor,reachFloor,saveRun,travel}=await import('/src/tower/save.ts');
    const {ITEMS}=await import('/src/tower/progression.ts');
    const store=browserSaveStore();
    await store.open('new');
    let r=await openRun(store,'adventure',0x48,'chr_bunbo_holinh',true,Date.now(),'ward',true);
    if(upper)r=await saveRun(store,travel(r,battleFor(r),null));
    const b=battleFor(r);
    if(upper){
      const s=b.map.surfaces.find(s=>s.id===b.map.gallery.flower);
      Object.assign(b.hero,{x:s.x+s.width/2,y:s.y,safe:s.id,grounded:s.id});
    }else{
      b.build.inventory=['weapon.0',...Object.keys(ITEMS).filter(k=>!k.startsWith('weapon.')).slice(0,47)];
      b.build.gear={armor:'armor.0'};
      b.build.gold=200;
      Object.assign(b.roads,{step:3,work:{kill:12,elite:2,boss:1,herb:4,satchel:2,flower:2},dead:Array.from({length:5},(_,i)=>'grove-'+i)});
      Object.assign(b.hero,{x:1690,y:228,safe:'road4',grounded:'road4'});
    }
    await saveRun(store,reachFloor(r,b));
  },upstairs);
  await page.reload();
  await page.locator('#open-tower').click();
  await page.locator('[data-tower=resume]').click();
  await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false',{timeout:15000});
  await page.waitForTimeout(550);
}
test('Market, a full bag, safe fusion, daily reward and a fresh hunt',async({page},info)=>{
  test.setTimeout(55000);
  if(info.project.use.isMobile)await page.setViewportSize({width:355,height:768});
  await open(page,false);
  await page.screenshot({path:info.outputPath('market.png')});
  const panel=page.locator('#tower-dialog');
  await page.locator('.tower-tools [data-tower=plan]').click();
  await panel.locator('[data-tower=gear]').click();
  const rack=panel.locator('.rack-items');
  expect(await rack.evaluate(e=>{e.scrollTop=e.scrollHeight;return e.scrollTop})).toBeGreaterThan(0);
  await rack.locator('[data-inspect-item="weapon.0"]').click();
  expect(await rack.evaluate(e=>e.scrollTop)).toBeGreaterThan(0);
  await panel.locator('.forge-panel summary').first().click();
  await expect(panel.locator('.forge-parts input[value="armor.0"]')).toHaveCount(0);
  await panel.locator('[data-forge]').click();
  await expect(panel.locator('.forge-note')).toContainText('đúng hai');
  for(const i of [0,1])await panel.locator('.forge-parts input').nth(i).check();
  await page.screenshot({path:info.outputPath('forge.png')});
  await panel.locator('[data-forge]').click();
  await expect(panel.locator('[data-item="weapon.3"]')).toBeVisible();
  await panel.locator('.forge-panel summary').last().click();
  await panel.locator('[data-sell="weapon.3"]').click();
  await expect.poll(async()=>(await getRun(page)).build.inventory.length).toBe(45);
  expect((await getRun(page)).build.gold).toBe(201);
  await panel.locator('.tower-close').click();
  await panel.locator('[data-tower=orders]').click();
  await panel.locator('[data-order=hunt]').click();
  await expect(panel.locator('[data-order=hunt]')).toBeDisabled();
  await page.screenshot({path:info.outputPath('board.png')});
  await panel.locator('[data-hunt=grove]').click();
  await expect.poll(async()=>(await getRun(page)).roads.here).toBe('grove');
  const r=await getRun(page);
  expect(r.roads.patrol).toEqual({camp:'grove',round:1,kills:[]});
  expect(r.build.gold).toBe(231);
});

test('A flower is harvested only once in the upper gallery',async({page},info)=>{
  await open(page,true);
  await page.screenshot({path:info.outputPath('bridge.png')});
  await page.locator('[data-tower=interact]').click();
  await expect.poll(async()=>(await getRun(page)).roads.work?.flower).toBe(1);
});
