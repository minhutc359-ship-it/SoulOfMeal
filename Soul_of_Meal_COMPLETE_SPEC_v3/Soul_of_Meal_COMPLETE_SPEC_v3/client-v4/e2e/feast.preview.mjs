import { test, expect } from '@playwright/test';
import { interact, leaveOpening } from './world-steps.mjs';
import { SAVE_KEY } from '../src/core/save.ts';

test('Feast home fits, plays a scene, persists sound and pays Lilia once', async ({page}, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const start = page.locator('#open-save');
  await expect(start).toBeEnabled();
  await page.evaluate(async () => {
    await document.fonts.ready;
    const img = new Image();
    img.src = getComputedStyle(document.querySelector('.crest')).backgroundImage.slice(5,-2);
    await img.decode();
  });
  await page.screenshot({path:info.outputPath('home.png')});
  const size = page.viewportSize();
  for (const bounds of [{width:320,height:568},{width:844,height:390},size]) {
    await page.setViewportSize(bounds);
    await expect(page.locator('.mode.chess')).toBeInViewport({ratio:1});
    await expect(page.locator('#missions')).toBeInViewport({ratio:1});
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(bounds.width);
    if (bounds.width===844) await page.screenshot({path:info.outputPath('landscape.png')});
  }
  await page.locator('#sound-settings').click();
  const music = page.waitForRequest(r => /village-[\w-]+\.mp3/.test(r.url()));
  await page.getByText('RPG cầm tay',{exact:true}).click();
  await page.locator('#sound-scene').selectOption('village');
  await music;
  await page.locator('#play-track').click();
  await expect(page.locator('#play-track')).toHaveText('Nghe thử');
  await expect(page.locator('#music-toggle')).toHaveAttribute('aria-pressed','false');
  await page.screenshot({path:info.outputPath('music.png')});
  await page.getByRole('button',{name:'Đóng',exact:true}).click();
  await page.reload();
  await expect(page.locator('#sound-settings')).toContainText('RPG cầm tay');
  await start.click();
  await leaveOpening(page);
  await expect(page.locator('#world-go')).toBeEnabled();
  await page.waitForTimeout(420);
  await page.screenshot({path:info.outputPath('village.png')});
  await interact(page,'Lilia');
  await page.getByRole('button',{name:'Nhận nhiệm vụ'}).click();
  await expect(page.locator('#world-quest')).toContainText('rương ký ức');
  await page.locator('#world-menu').click();
  await page.locator('#world-back').click();
  await page.locator('#missions').click();
  await page.getByText('Nhận 20 vàng',{exact:true}).click();
  await expect(page.locator('#mission-feedback')).toContainText('+20 vàng');
  await page.reload();
  await page.locator('#missions').click();
  await expect(page.locator('[data-state=claimed] button')).toBeDisabled();
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).save.profile.gold,SAVE_KEY)).toBe(140);
  expect(errors).toEqual([]);
});

test('Auto Chess shop, position, guest save and cross-mode reward survive reload', async ({page},info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.locator('#sound-settings').click();
  await page.getByText('RPG cầm tay',{exact:true}).click();
  await page.locator('#sfx').fill('44');
  await page.getByRole('button',{name:'Đóng',exact:true}).click();
  await page.getByRole('link',{name:'Auto Chess'}).click();
  const song = page.waitForRequest(req => /chess-[\w-]+\.mp3/.test(req.url()));
  await page.getByRole('button',{name:'Vào Auto Chess'}).click();
  await song;
  await page.getByLabel('Menu game').click();
  await page.locator('[data-scene-settings]').click();
  await expect(page.locator('[data-setting=sfx]')).toHaveValue('44');
  await page.locator('[data-setting=sfx]').fill('27');
  await page.keyboard.press('Escape');
  if (info.project.use.isMobile) await page.setViewportSize({width:840,height:390});
  await expect(page.locator('[data-buy]')).toHaveCount(5);
  await page.locator('[data-buy]:enabled').first().click();
  await page.locator('[data-bench]').first().click();
  await page.locator('[data-cell="3,1"]').click();
  await expect(page.locator('[data-chess-board-index]')).toHaveCount(1);
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('soul-of-meal.save.v2')).modes.chess.board.length)).toBe(1);
  await page.reload();
  await page.getByRole('button',{name:'Vào Auto Chess'}).click();
  await expect(page.locator('[data-chess-board-index]')).toHaveCount(1);
  await page.screenshot({path:info.outputPath('chess.png')});
  await page.evaluate(() => {
    window.prep = ['.chess-board-fit','.chess-formation','[data-chess-board-index] .board-chibi, [data-chess-board-index] .chess-portrait'].map(q => document.querySelector(q));
    window.prepBox = window.prep[1].getBoundingClientRect();
  });
  const sameCourt = async () => {
    await expect(page.locator('#chess-replay, .chess-result-stage')).toHaveCount(0);
    expect(await page.evaluate(() => window.prep.every(node => node.isConnected) &&
      ['x','y','width','height'].every(k => Math.abs(window.prep[1].getBoundingClientRect()[k] - window.prepBox[k]) < 1))).toBe(true);
  };
  await page.locator('[data-chess-fight]').click();
  await expect(page.locator('[data-live-phase=lock]')).toBeVisible();
  await sameCourt();
  await expect(page.locator('.live-piece.player')).toHaveCount(1);
  await sameCourt();
  await page.locator('[data-chess-pause]').click();
  const clock = page.locator('[data-chess-replay-progress]');
  const frozen = await clock.evaluate(el=>el.value);
  await page.waitForTimeout(160);
  expect(await clock.evaluate(el=>el.value)).toBe(frozen);
  await page.locator('[data-chess-speed]').click();
  await page.locator('[data-chess-pause]').click();
  await expect.poll(() => clock.evaluate(el=>el.value)).toBeGreaterThan(frozen);
  await page.screenshot({path:info.outputPath('fight.png')});
  await expect(page.locator('[data-chess-skip]')).toBeVisible();
  await page.locator('[data-chess-skip]').click();
  await expect(page.locator('.battle-result-dialog[open]')).toBeVisible();
  await sameCourt();
  const savedRound = () => page.evaluate(()=>JSON.parse(localStorage.getItem('soul-of-meal.save.v2')).modes.chess);
  const resolved = await savedRound();
  await page.locator('[data-chess-replay]').click();
  await sameCourt();
  await page.locator('[data-chess-skip]').click();
  await expect(page.locator('.battle-result-dialog[open]')).toBeVisible();
  await sameCourt();
  expect(await savedRound()).toEqual(resolved);
  const loot = page.locator('[data-chess-loot]');
  await (await loot.count() ? loot.first() : page.locator('[data-chess-next]')).click();
  await expect(page.locator('[data-chess-clock]')).toBeVisible();
  await expect(page.locator('.live-pieces')).toHaveCount(0);
  await page.goto('/');
  await page.locator('#missions').click();
  await expect(page.locator('[data-state=ready]')).toContainText('Bày trận');
  await expect(page.locator('#sfx')).toHaveValue('27');
  expect(errors).toEqual([]);
});

test('practice gives an opening ultimate, drag preview, pause and replayable auto battle', async ({page},info) => {
  test.setTimeout(50000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await page.locator('[data-door="training"]').click();
  const start = page.locator('#arena-start');
  await expect(start).toBeEnabled();
  await page.screenshot({path:info.outputPath('practice.png')});
  await start.click();
  const ult = page.locator('[data-action=ultimate]');
  await expect(ult).toBeVisible();
  await expect(ult).toBeEnabled();
  await page.locator('#arena-pause').click();
  await expect(page.locator('#arena-assist')).toBeDisabled();
  await page.locator('#arena-pause').click();
  if (info.project.use.isMobile) {
    const [tip, toggle] = await Promise.all([page.locator('#arena-help').boundingBox(),page.locator('#arena-assist').boundingBox()]);
    if (tip) expect(toggle.x + toggle.width).toBeLessThanOrEqual(tip.x);
  }
  const bounds = await ult.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x - 45, bounds.y - 15);
  await expect(ult).toHaveAttribute('data-aiming','true');
  await page.screenshot({path:info.outputPath('aim.png')});
  await page.mouse.up();
  await expect(ult).toBeDisabled();
  await page.waitForTimeout(240);
  await page.screenshot({path:info.outputPath('cast.png')});
  const assist = page.locator('#arena-assist');
  await assist.click();
  await expect(assist).toHaveAttribute('aria-pressed','true');
  await page.waitForTimeout(650);
  await page.screenshot({path:info.outputPath('impact.png')});
  await page.waitForTimeout(1650);
  await page.locator('#arena-party button').nth(1).click();
  await expect(page.locator('#fighter-name')).toContainText('Phở');
  await expect(page.locator('#arena-result-title')).toHaveText('Chiến thắng',{timeout:28000});
  await expect(page.locator('#arena-replay-view')).toBeEnabled();
  await page.locator('#arena-replay-view').click();
  await expect(page.locator('#arena-replay')).toBeVisible();
  await page.getByRole('button',{name:'Đóng phát lại'}).click();
  await page.locator('#arena-back').click();
  await page.locator('#missions').click();
  await expect(page.locator('[data-state=ready]')).toContainText('Lửa thử vàng');
  expect(errors).toEqual([]);
});

test('Tower is primary and the chosen letter survives re-entry', async ({page},info)=>{
  await page.goto('/');
  const door = page.locator('#open-tower');
  await expect(door).toHaveClass(/quest/);
  await expect(door).toContainText('Tầng 1');
  await expect(page.locator('#game svg')).toHaveCount(0);
  await door.click();
  await expect(page.locator('#tower-lobby')).toBeVisible();
  await page.screenshot({path:info.outputPath('tower.png')});
  await page.locator('[data-letter=latest]').click();
  await page.locator('[data-promise=bell]').click();
  await expect(page.locator('.letter-reply')).toContainText('sợi chỉ đỏ');
  await page.reload();
  await door.click();
  await page.locator('[data-letter=latest]').click();
  await expect(page.locator('.letter-reply')).toContainText('sợi chỉ đỏ');
  await page.locator('[data-letter-close]').click();
  await page.locator('[data-tower=start]').click();
  await expect(page.locator('#tower-field')).toHaveAttribute('aria-busy','false',{timeout:12000});
  await page.screenshot({path:info.outputPath('tower-field.png')});
});

test('Auto Chess timer starts both deployed guests in their own cells and supports a rotated paused board',async ({page},info)=>{
  test.setTimeout(95000);
  await page.goto('/');
  await page.locator('.mode.chess').click();
  await page.locator('[data-enter]').click();
  if (info.project.use.isMobile) await page.setViewportSize({width:844,height:390});
  for (const cell of ['2,2','4,0']) {
    const from = await page.locator('[data-buy]:enabled').first().boundingBox();
    const to = await page.locator('[data-cell="'+cell+'"]').boundingBox();
    await page.mouse.move(from.x+from.width/2,from.y+from.height/2);
    await page.mouse.down();
    await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:12});
    await page.mouse.up();
    await expect(page.locator('[data-cell="'+cell+'"]')).toHaveClass(/occupied/);
  }
  // Let the real preparation clock elapse. A synthetic save written before
  // reload could race the app's normal pagehide checkpoint on phones.
  await expect(page.locator('[data-chess-board-index]')).toHaveCount(2);
  await page.evaluate(()=>{
    window.formation=document.querySelector('.chess-formation');
    window.army=[...document.querySelectorAll('[data-chess-board-index]')].map(cell=>{
      const [x,y]=cell.dataset.cell.split(',').map(Number);
      return {image:cell.querySelector('.board-chibi,.chess-portrait'),origin:(7-y)*7+x};
    });
  });
  await page.locator('[data-chess-pause]').click({timeout:58000});
  const intact = ()=>page.evaluate(()=>window.formation===document.querySelector('.chess-formation')
    && window.army.every(({image,origin})=>image.isConnected && Number(image.parentElement.dataset.start)===origin));
  expect(await intact()).toBe(true);
  await page.setViewportSize(info.project.use.isMobile?{width:393,height:852}:{width:920,height:580});
  await expect(page.locator('[data-chess-pause]')).toBeInViewport();
  await expect(page.locator('.live-piece.player')).toHaveCount(2);
  await page.waitForTimeout(230);
  await page.screenshot({path:info.outputPath('rotated.png')});
  expect(await intact()).toBe(true);
  await page.locator('[data-chess-pause]').click();
  await expect(page.locator('.court-result[open]')).toBeVisible({timeout:24000});
  expect(await intact()).toBe(true);
  await expect(page.locator('.formation-coach li')).toHaveCount(2);
  await expect(page.locator(".round-advice")).toBeVisible();
  await page.locator(".team-report summary").click();
  await expect(page.locator(".team-report tbody tr")).toHaveCount(2);
});

test('an empty Auto Chess board waits for the first placement and gives time to reposition',async({page})=>{
  const {createDefaultSave,SAVE_KEY:legacyKey}=await import('../../client/src/core/save.js');
  const {createChessRun}=await import('../../client/src/modes/autoChess.js');
  const {readFile}=await import('node:fs/promises');
  const load=async name=>JSON.parse(await readFile(new URL('../../examples/auto_chess/'+name+'.json',import.meta.url)));
  const data=createDefaultSave();
  data.modes.chess=createChessRun((await load('units')).units,await load('shop_odds'),2077);
  data.modes.chess.preparationSeconds=.5;
  await page.goto('/');
  await page.evaluate(([key,data])=>localStorage.setItem(key,JSON.stringify(data)),[legacyKey,data]);
  await page.locator('.mode.chess').click();
  await page.locator('[data-enter]').click();
  await expect(page.locator('[data-chess-clock]')).toHaveText('Xếp quân');
  await page.waitForTimeout(1300);
  await page.locator('[data-buy]:enabled').first().click();
  await page.locator('[data-bench]').first().click();
  await page.locator('[data-cell="3,2"]').click();
  await expect(page.locator('[data-chess-clock]')).toHaveText(/(10|9|8) s/);
  await expect(page.locator('[data-chess-board-index]')).toHaveCount(1);
});
