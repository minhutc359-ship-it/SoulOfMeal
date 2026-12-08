import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { createDefaultSave, SAVE_KEY } from '../../client/src/core/save.js';
import { createTcgMatch, playTcgCard, tcgTableDeck } from '../../client/src/modes/tcg.js';
import { TCG_TABLE_VERSION } from '../../client/src/modes/tcgCards.js';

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
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('link', { name: 'TCG', exact: true }).click();
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thẻ chiến thuật' })).toBeVisible();
  await expect(page.locator('.tcg-new-card')).toHaveCount(4);
  await expectPixels(canvasCue(page));
  await page.getByRole('button', { name: 'Giữ bài và vào trận' }).click();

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
  await page.evaluate(({ key, save }) => localStorage.setItem(key, JSON.stringify(save)), { key: SAVE_KEY, save });
  await page.reload();
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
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
  await page.getByRole('link', { name: 'Về Adventure' }).click();
  await expect(page.getByRole('heading', { name: 'Vạn Vị Chi Giới' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Preview opens Auto Chess, supports drag and waits after the final action', async ({ page }, info) => {
  const errors = [];
  if (info.project.use.isMobile) await page.setViewportSize({ width: 780, height: 390 });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('link', { name: 'Auto Chess', exact: true }).click();
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đấu trường linh thú' })).toBeVisible();
  await expect(page.locator('[data-buy]')).toHaveCount(5);
  await expect(page.locator('[data-strategy-landscape]')).toBeVisible();
  const drag = async (source, target) => {
    if (!info.project.use.hasTouch) return source.dragTo(target, { steps: 12 });
    const session = await page.context().newCDPSession(page);
    const from = await source.boundingBox();
    const to = await target.boundingBox();
    const begin = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
    const end = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [begin] });
    for (let frame = 1; frame <= 10; frame++) {
      const point = { x: begin.x + (end.x - begin.x) * frame / 10, y: begin.y + (end.y - begin.y) * frame / 10 };
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
  };
  await drag(page.locator('[data-buy]:enabled').first(), page.locator('[data-cell="2,1"]'));
  await expect(page.locator('[data-cell="2,1"]')).toHaveAttribute('data-chess-board-index', '0');
  await drag(page.locator('[data-cell="2,1"]'), page.locator('[data-cell="4,2"]'));
  await expect(page.locator('[data-cell="4,2"]')).toHaveAttribute('data-chess-board-index', '0');
  await page.screenshot({ path: info.outputPath('chess-formation.png') });
  await page.getByRole('button', { name: 'Chiến đấu', exact: true }).click();
  await expect(page.locator('#chess-replay')).toBeVisible();
  await expectPixels(canvasCue(page));
  await page.getByRole('button', { name: 'Bỏ qua', exact: true }).click();
  await expect(page.locator('#chess-replay')).toBeVisible();
  await page.waitForTimeout(700);
  await expect(page.locator('.battle-result-dialog[open]')).toHaveCount(0);
  await expect(page.locator('.chess-match')).toHaveAttribute('data-chess-phase', 'result', { timeout: 6000 });
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).modes.chess, SAVE_KEY);
  expect(saved.board.length).toBe(1);
  await page.reload();
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đấu trường linh thú' })).toBeVisible();
  expect(errors).toEqual([]);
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
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  if (info.project.use.isMobile) {
    await expect.poll(() => page.evaluate(() => window.orientationAttempts)).toEqual(['landscape']);
    await page.setViewportSize({ width: 780, height: 390 });
  }
  await expect(page.locator('.friendly-row .board-chibi')).toHaveCount(1);
  await page.screenshot({ path: info.outputPath('tcg-field.png') });
  await page.locator('[data-tcg-attacker]').click();
  await page.locator('[data-tcg-strike-target="commander"]').click();
  if (await page.locator('[data-tcg-pass]').count()) await page.locator('[data-tcg-pass]').click();
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)).modes.tcg.winner, SAVE_KEY)).toBe(0);
  await expect(page.locator('.battle-result-dialog[open]')).toHaveCount(0);
  await page.waitForTimeout(700);
  await expect(page.locator('.battle-result-dialog[open]')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Kết quả đấu thẻ' })).toBeVisible();
});
