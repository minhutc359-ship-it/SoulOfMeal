import {test,expect} from '@playwright/test';

test('Five spirit sheets make contact on frame four and warn before each special',async({page},info)=>{
  await page.setViewportSize({width:1280,height:1080});
  await page.goto('/');
  const result=await page.evaluate(async()=>{
    const {TowerBattle}=await import('/src/tower/combat.ts');
    const {freshVault,vaultMap}=await import('/src/tower/vault.ts');
    const {newBuild}=await import('/src/tower/progression.ts');
    const {HEROES,signature}=await import('/src/tower/heroes.ts');
    const {towerView}=await import('/src/tower/view.ts');
    const {freshRoads}=await import('/src/tower/roads.ts');
    const hits=[],labels=[],root=document.createElement('div');
    root.id='vault-scenes';
    root.style.cssText='position:fixed;inset:0 0 auto;z-index:99999;display:grid;grid-template-columns:1fr 1fr';
    document.body.append(root);
    for(const [i,room] of ['hall','heart','tide','kiln','heart','hall'].entries()){
      const vault={...freshVault(),room},id=HEROES[i%5].id;
      const b=new TowerBattle(vaultMap(88,vault),newBuild(),false,undefined,undefined,id);
      b.roads={...freshRoads(),here:'vault',vault};
      if(room==='hall'){
        const s=b.map.route[i?3:1];
        Object.assign(b.hero,{x:s.x+30,y:s.y,grounded:s.id});
      }else{
        const foe=b.enemies.at(-1);
        Object.assign(b.hero,{x:foe.x-94,y:foe.y,grounded:foe.home,safe:foe.home});
        foe.ready=0;
        b.advance(1);
      }
      const canvas=document.createElement('canvas'),controller=new AbortController();
      const stage=await towerView(canvas,b,id,{signal:controller.signal,reduced:false,effects:true,ambience:0});
      const ctx=canvas.getContext('2d'),image=ctx.drawImage.bind(ctx),draw=ctx.fillText.bind(ctx);
      ctx.fillText=(label,...args)=>{labels.push(label);draw(label,...args);};
      ctx.drawImage=(page,...args)=>{
        if(page.width===774&&page.height===516)hits.push(args.slice(0,2));
        image(page,...args);
      };
      if(i<5)b.hero.cast={skill:signature(id).skill,from:b.tick-14,hit:b.tick,end:b.tick+17,direction:1,phase:0,target:b.hero.x+94};
      stage.render(.016,false);
      canvas.style.cssText='display:block;width:100%';
      root.append(canvas);
      controller.abort();stage.dispose();
    }
    return {hits,labels};
  });
  await page.locator('#vault-scenes').screenshot({path:info.outputPath('vault.png')});
  expect(result.hits).toEqual(Array(5).fill([1,259]));
  expect(result.labels).toContain('Rời vòng!');
  expect(result.labels).toContain('Nhảy!');
});

test('Enter the vault via village atlas and resume the same room',async({page},info)=>{
  if(info.project.use.isMobile)await page.setViewportSize({width:355,height:768});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto('/');
  await page.evaluate(async()=>{
    const {browserSaveStore}=await import('/src/core/save.ts');
    const {openRun,battleFor,reachFloor,saveRun}=await import('/src/tower/save.ts');
    const store=browserSaveStore();
    await store.open('new');
    const r=await openRun(store,'adventure',118,'chr_bunbo_holinh',true,Date.now(),'ward',true);
    const b=battleFor(r);
    b.roads.vault={room:'hall',dead:['kiln-guard','kiln-pepper'],seals:['kiln'],inlaid:[]};
    b.give('weapon.4');
    b.build.gear.weapon='weapon.4';
    await saveRun(store,reachFloor(r,b));
  });
  const enter=async()=>{
    await page.reload();
    await page.locator('#open-tower').click();
    await page.locator('[data-tower=resume]').click();
    await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false',{timeout:15000});
  };
  await enter();
  await page.locator('#road-open').click();
  await page.locator('[data-vault-enter]').click();
  const title=page.locator('#tower-floor');
  await expect(title).toHaveText('Sảnh Đèn Đồng');
  await enter();
  await expect(title).toHaveText('Sảnh Đèn Đồng');
  await page.screenshot({path:info.outputPath('hall.png')});
  await page.locator('#tower-map').click();
  await page.locator('.roads-pins [data-pin="road:tide"]').click();
  await expect(page.locator('#tower-route')).toContainText('Hầm Muối');
  await page.locator('.tower-tools [data-tower=plan]').click();
  await page.locator('dialog [data-tower=gear]').click();
  const socket=page.locator('[data-inlay=kiln]');
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('soul-of-meal.save.v3')).save.modes.infiniteTower.runs.adventure.roads.vault.inlaid);
  await socket.click();
  await expect(socket).toHaveAttribute('aria-pressed','true');
  await expect.poll(saved).toEqual(['kiln']);
  await page.screenshot({path:info.outputPath('socket.png')});
  await socket.click();
  await expect.poll(saved).toEqual([]);
  expect(errors).toEqual([]);
});
