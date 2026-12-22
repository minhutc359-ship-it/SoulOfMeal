import {test,expect} from '@playwright/test';

test('The sky post and bell warnings reach the gameplay canvas',async({page},info)=>{
  await page.goto('/');
  const labels=await page.evaluate(async()=>{
    const {TowerBattle}=await import('/src/tower/combat.ts');
    const {generateFloor}=await import('/src/tower/world.ts');
    const {newBuild}=await import('/src/tower/progression.ts');
    const {towerView}=await import('/src/tower/view.ts');
    const {freshRoads,signs}=await import('/src/tower/roads.ts');
    const {act}=await import('/src/tower/errands.ts');
    const out=[],root=document.createElement('div');
    root.id='sky-proof';
    root.style.cssText='position:fixed;inset:0 0 auto;z-index:99999;display:grid;grid-template-columns:1fr';
    document.body.append(root);
    for(const f of [1,10]){
      const b=new TowerBattle(generateFloor(118,f),newBuild(),false);
      b.roads=freshRoads();
      if(f===1){
        const post=signs(b).find(t=>t.key==='upwind');
        Object.assign(b.hero,{x:post.x,y:post.y});
        act(b);
        const p=b.map.surfaces.find(s=>s.id==='sky-3');
        Object.assign(b.hero,{x:p.x+p.width/2,y:p.y,grounded:p.id,facing:1});
      }else{
        const foe=b.enemies.find(e=>e.type==='boss');
        Object.assign(b.hero,{x:foe.x-99,y:foe.y,grounded:foe.home,safe:foe.home});
        b.hurtEnemy(foe,1e6,'neutral',false);
      }
      const canvas=document.createElement('canvas'),controller=new AbortController();
      const stage=await towerView(canvas,b,b.heroSprite,{signal:controller.signal,reduced:false,effects:true,ambience:0});
      const ctx=canvas.getContext('2d'),draw=ctx.fillText.bind(ctx);
      ctx.fillText=(text,...args)=>{out.push(text);draw(text,...args);};
      stage.render(.016,false);
      canvas.style.cssText='display:block;width:100%';
      root.append(canvas);
      controller.abort();stage.dispose();
    }
    return out;
  });
  await page.locator('#sky-proof').screenshot({path:info.outputPath('cloud.png')});
  expect(labels).toContain('Gói hạt');
  expect(labels).toContain('Chuông trầm · Nhảy!');
});

test('Wind lift, return and guest save work from the actual HUD',async({page},info)=>{
  if(info.project.use.isMobile)await page.setViewportSize({width:355,height:768});
  await page.goto('/');
  await page.evaluate(async()=>{
    const {browserSaveStore}=await import('/src/core/save.ts');
    const {openRun,battleFor,reachFloor,saveRun,travel}=await import('/src/tower/save.ts');
    const store=browserSaveStore();
    await store.open('new');
    let r=await openRun(store,'adventure',118,'chr_bunbo_holinh',true,Date.now(),'ward',true);
    r=await saveRun(store,travel(r,battleFor(r),null));
    const b=battleFor(r);
    const s=b.map.surfaces.find(s=>s.id===b.map.gallery.sky.lift);
    Object.assign(b.hero,{x:s.x+s.width/2,y:s.y,grounded:s.id});
    await saveRun(store,reachFloor(r,b));
  });
  const enter=async()=>{
    await page.reload();
    await page.locator('#open-tower').click();
    await page.locator('[data-tower=resume]').click();
    await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false',{timeout:15000});
  };
  await enter();
  const button=page.locator('[data-tower=interact]');
  await expect(button).toHaveText(/Đò mây|Bậc gió|Mái chợ/);
  await button.click();
  await expect(button).toHaveText('Về gác');
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('soul-of-meal.save.v3')).save.modes.infiniteTower.runs.adventure.state.hero.grounded)).toBe('sky-0');
  await enter();
  await expect(button).toHaveText('Về gác');
  await page.waitForTimeout(700);
  await page.screenshot({path:info.outputPath('hud.png')});
  await button.click();
  await expect(button).toHaveText(/Đò mây|Bậc gió|Mái chợ/);
});
