import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { createDefaultSave, SAVE_KEY } from '../../client/src/core/save.js';
import { createTcgMatch, playTcgCard, tcgTableDeck } from '../../client/src/modes/tcg.js';
import { TCG_TABLE_VERSION } from '../../client/src/modes/tcgCards.js';
import { SaveStore } from '../src/core/save.ts';
import { openRun, saveRun } from '../src/tower/save.ts';

const catalog = JSON.parse(await readFile(new URL('../../examples/cards/cards.catalog.json', import.meta.url)));
const deck = tcgTableDeck(catalog);
const card = id => ({ ...catalog.cards.find(item => item.card_id === id), instance_id: id });
const canvasCue = page => page.locator('canvas[data-card-effects]');
const expectPixels = canvas => expect.poll(() => canvas.evaluate(node => (
  node.getContext('2d').getImageData(0, 0, node.width, node.height)
    .data.some((value, index) => index % 4 === 3 && value > 20)
), undefined, { timeout: 1500 }), { intervals: [20, 35, 50, 100] }).toBe(true);

test('Preview opens TCG, animates opening cards, and automatically reveals an armed trap', async ({ page }) => {
  const errors = [];
  page.on('response', response => {
    if (response.status() >= 400 && response.url().includes('/original/scenes/')) errors.push(response.url());
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('link', { name: 'TCG', exact: true }).click();
  await page.getByRole('button', { name: 'Vào TCG', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thẻ chiến thuật' })).toBeVisible();
  await expect(page.locator('.tcg-new-card')).toHaveCount(4);
  await expectPixels(canvasCue(page));
  await page.getByRole('button', { name: 'Giữ bài và vào trận' }).click();
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').modes?.tcg?.mulliganDone, SAVE_KEY)).toBe(true);

  const save = createDefaultSave();
  save.tcgDeck = deck;
  const match = createTcgMatch(catalog, deck, 17, deck, 'normal', TCG_TABLE_VERSION);
  Object.assign(match, { round: 2, mulliganDone: true, priority: 1 });
  const trap = card('card_demo_16');
  const spell = card('card_demo_11');
  Object.assign(match.players[0], { hand: [], traps: [{ card: trap, setRound: 1, setTurn: 1, token: 1, faceDown: true }] });
  Object.assign(match.players[1], { hand: [spell], mana: 7, maxMana: 7 });
  save.modes.tcg = playTcgCard(match, 1, spell.instance_id, 'commander');
  expect(save.modes.tcg.phase).toBe('trap_choice');
  await page.evaluate(async ({ key, save }) => {
    const seed = () => localStorage.setItem(key, JSON.stringify(save));
    if (navigator.locks) await navigator.locks.request(key, seed);
    else seed();
  }, { key: SAVE_KEY, save });
  await page.reload();
  await page.getByRole('button', { name: 'Vào TCG', exact: true }).click();
  await expect(page.locator('[data-tcg-trap-option], [data-tcg-hold-trap]')).toHaveCount(0);
  await expect(page.locator('.tcg-card-flight.tcg-flight-reveal')).toBeVisible();
  await expectPixels(canvasCue(page));
  await expect.poll(() => page.evaluate(key => (
    JSON.parse(localStorage.getItem(key)).modes.tcg.log.some(event => event.type === 'stack_item_countered')
  ), SAVE_KEY)).toBe(true);
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY);
  expect(stored.tcgDeck).toEqual(deck);
  expect(stored.modes.tcg.players[0].hp).toBe(3400);
  await page.getByLabel('Menu game').click();
  await page.getByRole('link', { name: 'Về màn hình chính' }).click();
  await expect(page.getByRole('heading', { name: 'Vạn Vị Chi Giới' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Preview has five doors and saves a boss-ticket summon across reloads', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Tháp Linh Hồn',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'TCG',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Auto Chess',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Bắt đầu',exact:true})).toBeVisible();
  const legacy=createDefaultSave();
  legacy.meta.wallet.ticket=0;
  legacy.settings.reducedSummonMotion=true;
  const data=new Map();
  const profile=new SaveStore({getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)});
  await profile.open('new');
  const run=await openRun(profile,'adventure',4660,'chr_bunbo_holinh',false);
  await saveRun(profile,{...run,reached:10});
  await page.evaluate(({entries,key,legacy})=>{
    for (const [id,value] of entries) localStorage.setItem(id,value);
    localStorage.setItem(key,JSON.stringify(legacy));
  },{entries:[...data],key:SAVE_KEY,legacy});
  await page.getByRole('link',{name:'Gacha',exact:true}).click();
  await page.getByRole('button',{name:'Mở Gacha',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Giao Ước Vị Linh'})).toBeVisible();
  await expect(page.locator('[data-gacha-draw="1"]')).toBeEnabled();
  await page.locator('[data-gacha-draw="1"]').click();
  await page.locator('[data-confirm-draw]').click();
  await expect(page.getByRole('dialog',{name:'Kết quả giao ước'})).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:'Mở Gacha',exact:true}).click();
  await expect(page.locator('[data-gacha-draw="1"]')).toBeDisabled();
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY);
  expect(saved.towerSummonBosses).toBe(1);
  expect(saved.meta.history).toHaveLength(1);
  expect(saved.towerSummonedHeroes).toContain(saved.meta.history[0].items[0].id);
  await page.goto('/strategy/client/index.html?mode=chess');
  await page.getByRole('button',{name:'Vào Auto Chess',exact:true}).click();
  await expect(page.locator('.chess-formation')).toBeVisible();
});

test('TCG tries landscape when entering and leaves the final blow visible before the result', async ({ page }, info) => {
  if (info.project.use.isMobile) {
    await page.addInitScript(() => {
      window.orientationAttempts = [];
      Object.defineProperty(document, 'fullscreenEnabled', { value: false });
      Object.defineProperty(screen.orientation, 'lock', { value: async mode => { window.orientationAttempts.push(mode); } });
    });
  }
  const save = createDefaultSave();
  const match = createTcgMatch(catalog, deck, 17, deck, 'normal', TCG_TABLE_VERSION);
  Object.assign(match, { round: 2, mulliganDone: true, activePlayer: 0, priority: 0 });
  Object.assign(match.players[0], { hand: [], units: [{ ...card('card_demo_01'), current_def: 600, ready: true, lane: 0 }] });
  Object.assign(match.players[1], { hp: 1, hand: [], units: [] });
  save.modes.tcg = match;
  await page.addInitScript(({ key, save }) => localStorage.setItem(key, JSON.stringify(save)), { key: SAVE_KEY, save });
  await page.goto('/strategy/client/index.html?mode=tcg');
  await page.getByRole('button', { name: 'Vào TCG', exact: true }).click();
  if (info.project.use.isMobile) {
    await expect.poll(() => page.evaluate(() => window.orientationAttempts)).toEqual(['landscape']);
    await page.setViewportSize({ width: 780, height: 390 });
  }
  const art=page.locator('.friendly-row img.tcg-splash');
  await expect(art).toHaveCount(1);
  await expect(art).toHaveAttribute('data-art-character','chr_bunbo_holinh');
  await expect.poll(()=>art.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  await expect(page.locator('.duel-field .board-chibi')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('tcg-field.png') });
  await page.locator('[data-tcg-attacker]').click();
  await page.locator('[data-tcg-strike-target="commander"]').click();
  if (await page.locator('[data-tcg-pass]').count()) await page.locator('[data-tcg-pass]').click();
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)).modes.tcg.winner, SAVE_KEY)).toBe(0);
  await expect(page.locator('.battle-result-dialog[open]')).toHaveCount(0);
  await page.waitForTimeout(700);
  await expect(page.locator('.battle-result-dialog[open]')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Kết quả đấu thẻ' })).toBeVisible();
  await page.locator('[data-result-continue]').click();
  await page.locator('[data-tcg-review]').click();
  const frame=page.locator('.review-lanes img').first();
  await expect(frame).toBeVisible();
  await expect.poll(()=>frame.evaluate(node=>node.complete && node.naturalWidth>0)).toBe(true);
  await page.screenshot({path:info.outputPath('review.png')});
  await page.locator('.duel-review-dialog [data-close-info]').click();
  await expect(page.locator('[data-tcg-new]')).toBeVisible();
});

test('TCG manual trap choice waits for input, keeps the trap and survives reload',async({page},info)=>{
  await page.goto('/');
  const save=createDefaultSave();
  const match=createTcgMatch(catalog,deck,17,deck,'normal',TCG_TABLE_VERSION);
  Object.assign(match,{round:2,mulliganDone:true,priority:1});
  const trap=card('card_demo_16'),spell=card('card_demo_11');
  Object.assign(match.players[0],{hand:[],traps:[{card:trap,setRound:1,setTurn:1,token:1,faceDown:true}]});
  Object.assign(match.players[1],{hand:[spell],mana:7,maxMana:7});
  save.modes.tcg=playTcgCard(match,1,spell.instance_id,'commander');
  await page.evaluate(({key,save})=>{
    localStorage.setItem(key,JSON.stringify(save));
    localStorage.setItem('soul-of-meal.v4.trap-choice','manual');
  },{key:SAVE_KEY,save});
  await page.locator('.mode.tcg').click();
  await page.locator('[data-enter]').click();
  const hold=page.locator('[data-tcg-hold-trap]');
  await expect(hold).toBeVisible();
  await page.waitForTimeout(1050);
  await expect(page.locator('[data-tcg-trap-option]')).toHaveCount(1);
  await page.screenshot({path:info.outputPath('manual-trap.png')});
  await page.locator('[data-trap-details]').click();
  const rules=page.locator('dialog[open] .team-plan');
  await expect(rules).toContainText('Hóa giải');
  await page.locator('dialog[open] [data-close-info]').last().click();
  await expect(hold).toBeVisible();
  await hold.click();
  const current=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).modes.tcg,SAVE_KEY);
  await expect.poll(async()=>(await current()).players[0].hp).toBeLessThan(3400);
  expect((await current()).players[0].traps).toHaveLength(1);
  await page.getByLabel('Menu game').click();
  await page.locator('[data-trap-mode]').click();
  await page.reload();
  await page.locator('[data-enter]').click();
  await page.getByLabel('Menu game').click();
  await expect(page.locator('[data-trap-mode]')).toContainText('Tự động');
});

test('play an unseeded-profile duel from the home screen to a result without editing the save',async({page},info)=>{
  test.setTimeout(150000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/original\/(props\/|scenes\/village)/.test(r.url())) errors.push(r.url());});
  await page.goto('/');
  await page.locator('.mode.tcg').click();
  await page.locator('[data-enter]').click();
  if(info.project.use.hasTouch){
    await page.getByLabel('Menu game').click();
    await page.locator('[data-tcg-speed]').tap();
    await page.reload();
    await page.locator('[data-enter]').click();
    await page.getByLabel('Menu game').click();
    await expect(page.locator('[data-tcg-speed]')).toHaveText('Nhịp bot · 2×');
    await page.getByLabel('Menu game').click();
  }
  await page.locator('[data-tcg-mulligan]').click();
  const click=async locator=>info.project.use.hasTouch ? locator.tap() : locator.click();
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).modes.tcg,SAVE_KEY);
  let captured=false;
  for(let count=0;count<240;count++) {
    // Count decisions, not browser frames spent waiting for the opponent.
    await page.waitForFunction(key=>{
      const match=JSON.parse(localStorage.getItem(key)).modes.tcg;
      return !!match.result || !!document.querySelector('[data-tcg-pass]:enabled,[data-tcg-end]:enabled');
    }, SAVE_KEY, {timeout:18000,polling:100});
    const turn=await saved();
    if(turn.result) break;
    const strike=page.locator('[data-tcg-attacker]:enabled').first();
    const pass=page.locator('[data-tcg-pass]:enabled');
    const end=page.locator('[data-tcg-end]:enabled');
    if(await pass.isVisible()){await click(pass);continue;}
    await expect(end).toBeVisible();
    const units=turn.players[0].hand.filter(c=>c.type==='unit');
    const choices=page.locator('[data-card]:enabled');
    const available=await choices.evaluateAll(nodes=>nodes.map(n=>n.dataset.card));
    const summon=units.find(c=>available.includes(c.instance_id));
    if(summon){await click(page.locator('[data-card="'+summon.instance_id+'"]'));continue;}
    if(await strike.isVisible()){
      await click(strike);
      const target=page.locator('[data-tcg-strike-target]').last();
      if(!captured) {
        await expect(target.locator('.impact-estimate')).toBeVisible();
        await page.screenshot({path:info.outputPath('forecast.png')});
        captured=true;
      }
      await click(target);
      continue;
    }
    await click(end);
  }
  await expect(page.getByRole('dialog',{name:'Kết quả đấu thẻ'})).toBeVisible({timeout:8000});
  expect((await saved()).result).toBeTruthy();
  expect(captured).toBeTruthy();
  await click(page.locator('[data-result-continue]'));
  const final=await saved();
  await click(page.locator('[data-tcg-review]'));
  const review=page.locator('.duel-review-dialog');
  await expect(review).toBeVisible();
  await expect(review.locator('[data-at]')).toContainText('Kết trận');
  await click(review.locator('[data-back]'));
  await expect(review.locator('[data-at]')).not.toContainText('Kết trận');
  await page.screenshot({path:info.outputPath('duel-review.png')});
  await click(review.locator('[data-play]'));
  await expect(review.locator('[data-at]')).toContainText('Kết trận');
  await click(review.locator('[data-turn]'));
  const before=Number(await review.locator('input').inputValue());
  await click(review.locator('[data-moment]'));
  expect(Number(await review.locator('input').inputValue())).toBeGreaterThan(before);
  await click(review.locator('[data-close-info]'));
  expect(await saved()).toEqual(final);
  await expect(page.getByRole('dialog',{name:'Kết quả đấu thẻ'})).toBeVisible();
  expect(errors).toEqual([]);
});
