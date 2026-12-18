import { expect, test } from '@playwright/test';

async function tower(page) {
  await page.goto('/');
  await page.getByRole('button',{name:'Tháp Linh Hồn',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Tháp Linh Hồn Vô Tận'})).toBeVisible();
}
const profile = page => page.evaluate(() => JSON.parse(localStorage.getItem('soul-of-meal.save.v3')).save);
async function stage(page, floor, nearFinal, nearChest=false, nearLedge=false, atPortal=false) {
  await page.goto('/');
  await page.evaluate(async ({floor,nearFinal,nearChest,nearLedge,atPortal}) => {
    const {browserSaveStore}=await import('/src/core/save.ts');
    const {openRun,saveRun,battleFor}=await import('/src/tower/save.ts');
    const store=browserSaveStore();
    await store.open('new');
    const initial=await openRun(store,'adventure',0x1823,'chr_bunbo_holinh',false);
    const run={...initial,floor};
    run.build.points=nearFinal?0:4;
    run.build.primary='fire';
    const battle=battleFor(run);
    if (nearFinal) {
      const enemy=battle.enemies[0];
      battle.state.enemies.splice(1);
      enemy.x=battle.map.portal.x;
      enemy.y=battle.map.portal.y;
      enemy.home=battle.map.portal.surface;
      enemy.type='tank';
      enemy.hp=1;
      enemy.ready=900;
      Object.assign(battle.hero,{x:enemy.x-33,y:enemy.y,grounded:enemy.home,safe:enemy.home});
    }
    if (nearChest) {
      const chest=battle.map.landmarks.find(node=>node.type==='chest');
      Object.assign(battle.hero,{x:chest.x-13,y:chest.y,grounded:chest.surface,safe:chest.surface});
      battle.state.choices.push(2);
    }
    if (nearLedge) {
      const start=battle.map.route[0];
      Object.assign(battle.hero,{x:start.x+start.width-12,y:start.y,grounded:start.id,safe:start.id});
      for (const enemy of battle.enemies) enemy.ready=1200;
    }
    if (atPortal) {
      const gate=battle.map.portal;
      Object.assign(battle.hero,{x:gate.x,y:gate.y,safe:gate.surface,grounded:gate.surface});
      Object.assign(battle.state,{end:'cleared',ready:true,enemies:[]});
      Object.assign(run,{reached:floor,cleared:true});
    }
    await saveRun(store,{...run,state:battle.state});
  },{floor,nearFinal,nearChest,nearLedge,atPortal});
  await page.reload();
  await page.getByRole('button',{name:'Tháp Linh Hồn',exact:true}).click();
  await page.getByRole('button',{name:`Tiếp tục · Tầng ${floor}`,exact:true}).click();
  await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false',{timeout:12000});
}

test('Tower opens from the title and saves seeded movement using desktop and touch controls', async ({page}, info) => {
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  if (info.project.use.isMobile) await page.setViewportSize({width:780,height:390});
  await tower(page);
  await page.getByLabel('Seed chia sẻ').fill('00001234');
  await page.getByRole('button',{name:'Vào tháp',exact:true}).click();
  await expect(page.locator('#tower-floor')).toHaveText('Tầng 1 · Rừng Lục Bảo');
  await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false',{timeout:12000});
  await expect(page.locator('#tower-skills button')).toHaveCount(0);
  if (info.project.use.hasTouch) {
    const pos=await page.getByRole('group',{name:'Kéo ngang để di chuyển'}).boundingBox();
    const session=await page.context().newCDPSession(page);
    const jump=await page.getByRole('button',{name:'Nhảy',exact:true}).boundingBox();
    const begin={x:pos.x+pos.width*.35,y:pos.y+9,id:1};
    const right={...begin,x:begin.x+30};
    const attack=await page.getByRole('button',{name:'Đánh',exact:true}).boundingBox();
    const strike={x:attack.x+attack.width/2,y:attack.y+attack.height/2,id:3};
    const up={x:jump.x+jump.width/2,y:jump.y+jump.height/2,id:2};
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[begin]});
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[right]});
    await expect(page.locator('.tower-stick')).toHaveAttribute('data-direction','1');
    await page.waitForTimeout(180);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[right,up,strike]});
    await page.waitForTimeout(115);
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await session.detach();
  } else {
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(180);
    await page.keyboard.press('Space');
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(115);
    await page.keyboard.up('KeyD');
  }
  await page.getByRole('button',{name:'Tạm dừng',exact:true}).click();
  await page.getByRole('button',{name:'Về sảnh Tháp',exact:true}).click();
  await expect(page.getByRole('button',{name:'Tiếp tục · Tầng 1',exact:true})).toBeVisible();
  const run=(await profile(page)).modes.infiniteTower.runs.adventure;
  expect(run.seed).toBe(4660);
  expect(run.state.hero.x).toBeGreaterThan(75);
  expect(run.state.hero.y).toBeLessThan(222);
  expect(run.state.hero.cooldowns.basic).toBeGreaterThan(0);
  await page.reload();
  await page.getByRole('button',{name:'Tháp Linh Hồn',exact:true}).click();
  await page.getByRole('button',{name:'Tiếp tục · Tầng 1',exact:true}).click();
  await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false',{timeout:12000});
  await page.screenshot({path:info.outputPath('tower-floor.png')});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
  expect(errors).toEqual([]);
});

test('Tower preserves the final attack, then unlocks and persists the next floor', async ({page}, info) => {
  if (info.project.use.isMobile) await page.setViewportSize({width:780,height:390});
  await stage(page,1,true);
  const strike=page.getByRole('button',{name:'Đánh',exact:true});
  if (info.project.use.hasTouch) await strike.tap();
  else await strike.click();
  await page.waitForTimeout(730);
  await expect(page.locator('#tower-goal')).not.toHaveText('Cổng đã mở');
  await expect(page.locator('#tower-goal')).toHaveText('Cổng đã mở',{timeout:6000});
  await page.getByRole('button',{name:'Lên tầng',exact:true}).click();
  await expect(page.locator('#tower-floor')).toHaveText('Tầng 2 · Rừng Lục Bảo');
  await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false',{timeout:12000});
  const save=(await profile(page)).modes.infiniteTower;
  expect(save.best).toBe(1);
  expect(save.runs.adventure.floor).toBe(2);
  expect(save.runs.adventure.build.points).toBe(2);
});

test('Tower rune icons reveal details on hover or tap, then equip the selected skill', async ({page},info) => {
  await stage(page,5,false);
  await page.getByRole('button',{name:'Cây Linh Ấn',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Mốc kỹ năng'})).toBeVisible();
  await expect(page.locator('[data-rune-node]')).toHaveCount(30);
  const icon=page.getByRole('button',{name:'Cầu lửa · tầng 5',exact:true});
  if (info.project.use.hasTouch) await icon.tap();
  else await icon.hover();
  await expect(page.getByRole('heading',{name:'Cầu lửa',exact:true})).toBeVisible();
  await expect(icon).toHaveAttribute('aria-pressed','true');
  await page.screenshot({path:info.outputPath('rune-tree.png')});
  const rune=page.locator('article').filter({hasText:'Cầu lửa'}).filter({has:page.locator('[data-rune="fire.skill.0"]')});
  await rune.getByRole('button',{name:'Học',exact:true}).click();
  await expect(rune).toHaveAttribute('data-learned','true');
  await page.getByRole('button',{name:'Quay lại',exact:true}).click();
  await page.getByRole('button',{name:'Tiếp tục',exact:true}).click();
  await page.locator('[data-spell="fireball"]').click();
  await expect(page.locator('[data-spell="fireball"]')).toHaveAttribute('aria-disabled','true');
  await expect.poll(async()=> (await profile(page)).modes.infiniteTower.runs.adventure.build.skills).toEqual(['fireball']);
});

test('Tower explains each chest reward and exposes the stat sheet and upgrade from the HUD', async ({page}, info) => {
  if (info.project.use.isMobile) await page.setViewportSize({width:740,height:360});
  await stage(page,1,false,true);
  await page.getByRole('button',{name:'Mở rương',exact:true}).click();
  const loot=page.getByRole('complementary',{name:'Chiến lợi phẩm'});
  await expect(loot).toContainText('Rương trang bị');
  await expect(loot).toContainText('20 vàng');
  await expect(loot).toContainText('2 nguyên liệu');
  await loot.getByRole('button',{name:'Túi đồ',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Túi trang bị'})).toContainText('Rương trang bị · Tầng 1');
  await page.getByRole('button',{name:'Quay lại',exact:true}).click();
  await page.getByRole('button',{name:'Tiếp tục',exact:true}).click();
  await page.getByRole('button',{name:'Chỉ số nhân vật',exact:true}).click();
  const stat=page.getByRole('dialog',{name:'Chỉ số nhân vật'});
  await expect(stat).toContainText('Tấn công');
  await expect(stat.getByLabel('Sinh lực')).toBeVisible();
  await page.screenshot({path:info.outputPath('tower-profile.png')});
  await stat.getByRole('button',{name:'Cộng thuộc tính (1)',exact:true}).click();
  await page.locator('[data-attribute]').first().click();
  await expect(stat).toBeVisible();
  await expect.poll(async()=> (await profile(page)).modes.infiniteTower.runs.adventure.build.lastFind?.gold).toBe(20);
  const saved=(await profile(page)).modes.infiniteTower.runs.adventure;
  expect(saved.state.opened.filter(id=>id==='chest')).toHaveLength(1);
  expect(saved.build.inventory).toContain(saved.build.lastFind.item);
});

test('Tower climb loads a rising route and reaches a higher platform with a running jump', async ({page},info) => {
  await page.setViewportSize({width:780,height:390});
  await stage(page,2,false,false,true);
  await expect(page.locator('#tower-route')).toContainText('Bậc leo');
  if (info.project.use.hasTouch) {
    const right=await page.getByRole('button',{name:'Phải',exact:true}).boundingBox();
    const jump=await page.getByRole('button',{name:'Nhảy',exact:true}).boundingBox();
    const touch=await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
      {x:right.x+right.width/2,y:right.y+right.height/2,id:1},
      {x:jump.x+jump.width/2,y:jump.y+jump.height/2,id:2},
    ]});
    await page.waitForTimeout(740);
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await touch.detach();
  } else {
    await page.keyboard.down('KeyD');
    await page.keyboard.press('Space');
    await page.waitForTimeout(740);
    await page.keyboard.up('KeyD');
  }
  await page.screenshot({path:info.outputPath('tower-ascent.png')});
  await page.getByRole('button',{name:'Tạm dừng',exact:true}).click();
  await page.getByRole('button',{name:'Về sảnh Tháp',exact:true}).click();
  await expect(page.getByRole('button',{name:'Tiếp tục · Tầng 2',exact:true})).toBeVisible();
  const run=(await profile(page)).modes.infiniteTower.runs.adventure;
  expect(run.state.hero.y).toBeLessThan(230);
  expect(run.state.visited.length).toBeGreaterThan(1);
});

test('Drag a treasure into its equipment slot and follow the pinned upper route',async({page},info)=>{
  await stage(page,1,false,true);
  await page.getByRole('button',{name:'Mở rương',exact:true}).click();
  await page.locator('#tower-loot button').first().click();
  await expect(page.locator('.paper-doll [data-wear-slot]')).toHaveCount(8);
  const item=page.locator('[data-inspect-item]').first();
  const id=await item.getAttribute('data-inspect-item');
  const slot=id.split('.')[0];
  const target=page.locator(`.paper-doll [data-wear-slot="${slot}"]`);
  await expect(page.locator('.compare-stat').first()).toBeVisible();
  await item.dragTo(target);
  await expect(target).toHaveAttribute('data-owned','true');
  await page.locator('[data-gear-remove]').click();
  await expect(target).toHaveAttribute('data-owned','false');
  await page.locator('[data-item]').click();
  await expect.poll(async()=> (await profile(page)).modes.infiniteTower.runs.adventure.build.gear[slot]).toBe(id);
  await page.getByRole('button',{name:'Quay lại',exact:true}).click();
  await page.getByRole('button',{name:'Tiếp tục',exact:true}).click();
  await page.getByRole('button',{name:'Bản đồ tầng',exact:true}).click();
  await page.locator('[data-point=echo0]').click();
  await expect(page.locator('.trail-read')).toContainText('Mảnh ký ức');
  await page.screenshot({path:info.outputPath('high-road.png')});
  await page.locator('[data-pin=echo0]').click();
  await expect(page.locator('#tower-route')).toContainText('Mảnh ký ức');
  await expect(page.locator('#tower-dialog')).not.toBeVisible();
});

test('A fork previews both real floors, backs out, then saves and resumes the selected branch', async({page},info)=>{
  if(info.project.use.hasTouch) await page.setViewportSize({width:780,height:390});
  await stage(page,2,false,false,false,true);
  const gate=page.getByRole('button',{name:'Lên tầng',exact:true});
  await gate.click();
  await expect(page.locator('[data-path=main]')).toContainText('Đến đàn ban phúc');
  await expect(page.locator('[data-path=lantern]')).toContainText('Đèo đèn đỏ');
  await page.screenshot({path:info.outputPath('fork.png')});
  await page.getByRole('button',{name:'Quay lại',exact:true}).click();
  expect((await profile(page)).modes.infiniteTower.runs.adventure.floor).toBe(2);
  await gate.click();
  await page.locator('[data-path=lantern]').click();
  await expect(page.locator('#tower-floor')).toHaveText('Tầng 3 · Đèo đèn đỏ');
  await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false');
  await page.screenshot({path:info.outputPath('lanterns.png')});
  await page.getByRole('button',{name:'Tạm dừng',exact:true}).click();
  await page.getByRole('button',{name:'Về sảnh Tháp',exact:true}).click();
  await page.reload();
  await page.getByRole('button',{name:'Tháp Linh Hồn',exact:true}).click();
  await page.getByRole('button',{name:'Tiếp tục · Tầng 3',exact:true}).click();
  await expect(page.locator('#tower-floor')).toHaveText('Tầng 3 · Đèo đèn đỏ');
  expect((await profile(page)).modes.infiniteTower.runs.adventure.detour).toBe('lantern');
});

test('Chapter boss saves a single invitation before returning to the village bag', async ({page},info)=>{
  await stage(page,10,true);
  const strike=page.getByRole('button',{name:'Đánh',exact:true});
  if(info.project.use.hasTouch) await strike.tap();
  else await strike.click();
  const panel=page.locator('[data-panel=reunion]');
  await expect(panel).toBeVisible({timeout:12000});
  await expect.poll(()=>panel.locator('img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(600);
  await page.screenshot({path:info.outputPath('reunion.png')});
  await panel.getByText('Lưu và mở túi làng').click();
  await expect(panel).not.toBeVisible();
  const save=await profile(page);
  expect(save.quest.supperGuest).toBe(true);
  expect(save.modes.infiniteTower.runs.adventure.reached).toBe(10);
  expect(save.inventory.stacks.shiitake).toBe(1);
});

test('Tower rehearsal lets a fresh profile try a locked spirit without a save or reward',async({page},info)=>{
  await tower(page);
  const prior=await profile(page);
  await page.getByRole('button',{name:'Luyện tập',exact:true}).click();
  await expect(page.locator('[data-trial]')).toHaveCount(5);
  await page.screenshot({path:info.outputPath('rehearsal.png')});
  await page.locator('[data-trial=chr_caphe_davu]').click();
  await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false',{timeout:12000});
  await page.locator('[data-spell=eclipse]').click();
  await expect(page.locator('[data-spell=eclipse]')).toHaveAttribute('aria-disabled','true');
  await page.screenshot({path:info.outputPath('ultimate.png')});
  await page.getByRole('button',{name:'Tạm dừng',exact:true}).click();
  await expect(page.locator('.talent-note')).toContainText('Dư vị');
  await page.getByRole('button',{name:'Về sảnh Tháp',exact:true}).click();
  await expect(page.locator('[data-tower=training]')).toBeVisible();
  const after=await profile(page);
  expect(after.modes.infiniteTower).toEqual(prior.modes.infiniteTower);
  expect(after.profile).toEqual(prior.profile);
});
test('Tower ruins route displays each required mark',async({page},info)=>{
  await stage(page,16,false);
  await expect(page.locator('#tower-goal')).toContainText('Nét khắc · 0/3');
  await page.getByRole('button',{name:'Bản đồ tầng'}).click();
  await expect(page.locator('[data-point^="mark-"]')).toHaveCount(3);
  await page.screenshot({path:info.outputPath('marks.png')});
});
for (const [floor,title,visitor,dish,invite,done] of [
  [20,'Chiếc cối thề','Diệp Nhi','Cơm gừng','stoneInvitation','stoneSupper'],
  [30,'Bữa cơm mùa lũ','Lam Vũ','Cháo hạt sen','lotusInvitation','lotusSupper']
]) test('Tower finale, kitchen and guest reward at floor '+floor,async({page},info)=>{
  await stage(page,floor,true);
  await page.getByRole('button',{name:'Đánh',exact:true}).click();
  const panel=page.locator('[data-panel=reunion]');
  await expect(panel).toContainText(title,{timeout:10000});
  await panel.locator('img').evaluate(img=>img.decode());
  await page.screenshot({path:info.outputPath('finale.png')});
  await panel.getByText('Lưu và mở túi làng').click();
  await expect.poll(async()=>(await profile(page)).quest[invite]).toBe(true);
  const visitInn=()=>page.getByRole('navigation',{name:'Sinh hoạt làng'}).getByRole('button',{name:'Quán Vạn Vị',exact:true}).click();
  await visitInn();
  const guest=page.locator('.inn-visitor').filter({hasText:visitor});
  await expect(guest).toContainText('Nấu · '+dish);
  await page.screenshot({path:info.outputPath('invitation.png')});
  await guest.click();
  await page.clock.install();
  await page.getByText('Bật hỗ trợ canh thời điểm và giữ lửa').click();
  await page.getByRole('button', { name: 'Nấu '+dish }).click();
  const chop = page.getByRole('button', { name: 'Sơ chế', exact: true });
  for (let i = 0; i < 3; i++) await chop.click();
  await expect(page.getByRole('meter', { name: 'Nhiệt độ' })).toBeVisible();
  await page.clock.runFor(3750);
  const instructions = page.getByText(/^Nêm theo thứ tự/);
  await expect(instructions).toBeVisible();
  const spices = (await instructions.innerText()).match(/^Nêm theo thứ tự (.*)\. Đã nêm/)[1].split(' → ');
  for (const spice of spices) await page.getByRole('button', { name: spice, exact: true }).click();
  await expect(page.getByText(/Tuyệt phẩm · Cắt .* · Lửa .* · Nêm 3\/3 · Mở nấu nhanh/)).toBeVisible();
  await page.getByRole('button', { name: 'Cất món vào túi' }).click();
  await visitInn();
  await expect(guest).toContainText('Mời ăn · '+dish);
  await guest.click();
  await expect.poll(async()=>(await profile(page)).quest[done]).toBe(true);
  await expect(guest).toHaveCount(0);
  await page.reload();
  expect((await profile(page)).quest[done]).toBe(true);
});
