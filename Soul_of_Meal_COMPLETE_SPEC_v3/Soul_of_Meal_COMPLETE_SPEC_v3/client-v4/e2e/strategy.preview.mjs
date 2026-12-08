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

test('Preview opens Auto Chess and plays a real round with shared impact effects', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('link', { name: 'Auto Chess', exact: true }).click();
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đấu trường linh thú' })).toBeVisible();
  await page.locator('[data-buy]:enabled').first().click();
  await page.locator('[data-bench]').first().click();
  await page.locator('[data-cell]').first().click();
  await page.getByRole('button', { name: 'Chiến đấu', exact: true }).click();
  await expect(page.locator('#chess-replay')).toBeVisible();
  await expectPixels(canvasCue(page));
  await page.getByRole('button', { name: 'Bỏ qua', exact: true }).click();
  await expect(page.locator('.chess-match')).toHaveAttribute('data-chess-phase', 'result');
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).modes.chess, SAVE_KEY);
  expect(saved.board.length).toBe(1);
  await page.reload();
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đấu trường linh thú' })).toBeVisible();
  expect(errors).toEqual([]);
});
