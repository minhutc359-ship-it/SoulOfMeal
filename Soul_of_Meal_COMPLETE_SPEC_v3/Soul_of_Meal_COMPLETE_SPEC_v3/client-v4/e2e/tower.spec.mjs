import { expect, test } from '@playwright/test';

async function tower(page) {
  await page.goto('/');
  await page.getByRole('button',{name:'Tháp Linh Hồn',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Tháp Linh Hồn Vô Tận'})).toBeVisible();
}
const profile = page => page.evaluate(() => JSON.parse(localStorage.getItem('soul-of-meal.save.v3')).save);
async function stage(page, floor, nearFinal) {
  await page.goto('/');
  await page.evaluate(async ({floor,nearFinal}) => {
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
    await saveRun(store,{...run,state:battle.state});
  },{floor,nearFinal});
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
    const pos=await page.getByRole('button',{name:'Phải',exact:true}).boundingBox();
    const session=await page.context().newCDPSession(page);
    const jump=await page.getByRole('button',{name:'Nhảy',exact:true}).boundingBox();
    const right={x:pos.x+pos.width/2,y:pos.y+pos.height/2,id:1};
    const up={x:jump.x+jump.width/2,y:jump.y+jump.height/2,id:2};
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[right]});
    await page.waitForTimeout(180);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[right,up]});
    await page.waitForTimeout(115);
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await session.detach();
  } else {
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(180);
    await page.keyboard.press('Space');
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
  await page.getByRole('button',{name:'Tương tác',exact:true}).click();
  await expect(page.locator('#tower-floor')).toHaveText('Tầng 2 · Rừng Lục Bảo');
  await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false',{timeout:12000});
  const save=(await profile(page)).modes.infiniteTower;
  expect(save.best).toBe(1);
  expect(save.runs.adventure.floor).toBe(2);
  expect(save.runs.adventure.build.points).toBe(2);
});

test('Tower learns an elemental move and equips it on the battle HUD', async ({page}) => {
  await stage(page,5,false);
  await page.getByRole('button',{name:'Tạm dừng',exact:true}).click();
  await page.getByRole('button',{name:'Bảng Linh Ấn',exact:true}).click();
  const rune=page.locator('article').filter({hasText:'Cầu lửa'}).filter({has:page.locator('[data-rune="fire.skill.0"]')});
  await rune.getByRole('button',{name:'Học',exact:true}).click();
  await expect(rune).toHaveAttribute('data-learned','true');
  await page.getByRole('button',{name:'Quay lại',exact:true}).click();
  await page.getByRole('button',{name:'Tiếp tục',exact:true}).click();
  await page.locator('[data-spell="fireball"]').click();
  await expect(page.locator('[data-spell="fireball"]')).toHaveAttribute('aria-disabled','true');
  await expect.poll(async()=> (await profile(page)).modes.infiniteTower.runs.adventure.build.skills).toEqual(['fireball']);
});
