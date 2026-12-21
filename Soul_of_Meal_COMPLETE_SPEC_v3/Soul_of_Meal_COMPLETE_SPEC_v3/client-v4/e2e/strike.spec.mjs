import {test,expect} from '@playwright/test';

test('Tower trails follow simulated bolts, keep warnings above impacts and respect accessibility',async({page},info)=>{
  test.setTimeout(60000);
  await page.goto('/');
  const results=await page.evaluate(async()=>{
    const {TowerBattle,FIGHTER}=await import('/src/tower/combat.ts');
    const {newBuild}=await import('/src/tower/progression.ts');
    const {generateFloor}=await import('/src/tower/world.ts');
    const {towerView}=await import('/src/tower/view.ts');
    const {imageAsset}=await import('/src/adventure/art.ts');
    const {trails}=await import('/src/fx/art.ts');
    const texture=await imageAsset(trails.fire);
    const out=[];
    for(const mode of ['full','limited','reduced']){
      const battle=new TowerBattle(generateFloor(121,2),newBuild(),false);
      const canvas=document.createElement('canvas');
      const control=new AbortController();
      const view=await towerView(canvas,battle,FIGHTER,{
        signal:control.signal,reduced:mode==='reduced',ambience:0,effects:mode!=='limited',
      });
      const ctx=canvas.getContext('2d');
      const draw=ctx.drawImage.bind(ctx), text=ctx.fillText.bind(ctx);
      const calls=[];
      ctx.drawImage=(image,...args)=>{calls.push(image===texture?'bolt':'art');draw(image,...args);};
      ctx.fillText=(label,...args)=>{if(label.startsWith('Nhảy ·'))calls.push('warning');text(label,...args);};
      const {x,y}=battle.hero;
      const shot={x:x+26,y:y-23,id:78,vx:5.6,life:30,damage:25,skill:'fireball',source:FIGHTER,hostile:false,element:'fire'};
      battle.state.shots=[shot];
      view.render(1/60,false);
      const first=calls.filter(v=>v==='bolt').length;
      shot.x+=22.4;
      battle.state.warnings=[{kind:'quake',x,y,radius:80,hit:28}];
      const state=JSON.stringify(battle.state);
      calls.length=0;
      view.render(1/60,false);
      const flying=calls.filter(v=>v==='bolt').length;
      const unchanged=JSON.stringify(battle.state)===state;
      battle.state.shots=[];
      view.events([{type:'hit',x:x+48,y,grounded:true,element:'ice',fx:'ice/ice-shatter',amount:30}]);
      calls.length=0;
      view.render(.055,false);
      const stopped=!calls.includes('bolt');
      const readable=calls.at(-1)==='warning';
      out.push({mode,first,flying,unchanged,stopped,readable});
      if(mode==='full'){
        canvas.id='contact-frame';
        canvas.style.cssText='position:fixed;top:0;left:0;width:100vw;height:auto;z-index:99999';
        document.body.append(canvas);
      }
      control.abort();
      view.dispose();
    }
    return out;
  });
  await page.screenshot({path:info.outputPath('tower-contact.png')});
  for(const result of results){
    expect(result.first).toBe(1);
    expect(result.unchanged && result.stopped && result.readable).toBe(true);
    if(result.mode==='full')expect(result.flying).toBeGreaterThan(1);
    else expect(result.flying).toBe(1);
  }
});
