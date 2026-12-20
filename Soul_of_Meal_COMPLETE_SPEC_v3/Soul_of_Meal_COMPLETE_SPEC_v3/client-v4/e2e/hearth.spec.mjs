import {test,expect} from '@playwright/test';
import {leaveOpening} from './world-steps.mjs';

test('A visit to the scribe opens memories and comes back to the same spot',async({page})=>{
  test.setTimeout(56000);
  await page.goto('/');
  await page.locator('#open-tower').click();
  await page.locator('[data-tower=arrival]').click();
  const getRun=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('soul-of-meal.save.v3')).save.modes.infiniteTower.runs.adventure);
  const street=page.locator('#tower-field');
  await expect(street).toHaveAttribute('aria-busy','false',{timeout:15000});
  await page.locator('#road-open').click();
  await page.locator('[data-walk=scribe]').click();
  await page.locator('[data-tower=memories]').click({timeout:14000});
  await leaveOpening(page);
  await expect(page.locator('#world-go')).toBeEnabled();
  const prior=await getRun();
  await page.locator('#world-menu').click();
  await page.locator('#world-back').click();
  await expect(street).toBeVisible();
  await expect(street).toHaveAttribute('aria-busy','false');
  const next=await getRun();
  expect(next.id).toBe(prior.id);
  expect(next.roads.here).toBe('town');
  expect(next.roads.scene.hero.x).toBe(prior.roads.scene.hero.x);
});

test('The final bowl can be served to Lilia once and survives reload',async({page},info)=>{
  await page.goto('/');
  // Fixture skips the long climb. The dialog, payment and resume are real.
  await page.evaluate(async()=>{
    const {browserSaveStore}=await import('/src/core/save.ts');
    const {openRun,battleFor,reachFloor,saveRun}=await import('/src/tower/save.ts');
    const store=browserSaveStore();
    await store.open('new');
    const r=await openRun(store,'adventure',0x48,'chr_bunbo_holinh',true,Date.now(),'ward',true);
    const battle=battleFor(r);
    Object.assign(battle.roads,{step:9,pages:[2,4,7],archive:true});
    await saveRun(store,reachFloor(r,battle));
    await store.transact(s=>{s.inventory.stacks.lotus_porridge=2;return {changed:true,value:null};});
  });
  const resume=async()=>{
    await page.reload();
    await page.locator('#open-tower').click();
    await page.locator('[data-tower=resume]').click();
    await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false',{timeout:12000});
    await page.locator('[data-tower=interact]').click();
  };
  await resume();
  await page.locator('[data-tower=serve]').click();
  await expect(page.locator('.road-talk p')).toContainText('12 HP');
  await page.screenshot({path:info.outputPath('hearth.png')});
  await resume();
  await expect(page.locator('.road-talk p')).toContainText('12 HP');
  await expect(page.locator('[data-tower=serve]')).toHaveCount(0);
  const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('soul-of-meal.save.v3')).save);
  expect(save.inventory.stacks.lotus_porridge).toBe(1);
  expect(save.quest.hearthFeast).toBe(true);
});
