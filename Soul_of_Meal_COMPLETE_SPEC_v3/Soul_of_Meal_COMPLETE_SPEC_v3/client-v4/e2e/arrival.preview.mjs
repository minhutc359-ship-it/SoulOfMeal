import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createDefaultSave, SAVE_KEY } from '../../client/src/core/save.js';
import { createTcgMatch, tcgTableDeck } from '../../client/src/modes/tcg.js';
import { TCG_TABLE_VERSION } from '../../client/src/modes/tcgCards.js';

const catalog=JSON.parse(await readFile(new URL('../../examples/cards/cards.catalog.json',import.meta.url)));
const deck=tcgTableDeck(catalog);
test('A summoned spirit flares on arrival in its own portrait, never during flight',async({page},info)=>{
  test.setTimeout(40000);
  const save=createDefaultSave();
  const match=createTcgMatch(catalog,deck,17,deck,'normal',TCG_TABLE_VERSION);
  const unit={...catalog.cards.find(c=>c.card_id==='card_demo_01'),instance_id:'p0:card_demo_01:0'};
  Object.assign(match,{round:2,mulliganDone:true,priority:0});
  Object.assign(match.players[0],{hand:[unit],mana:3,maxMana:3});
  save.modes.tcg=match;
  save.tcgDeck=deck;
  await page.goto('/');
  await page.evaluate(([key,s])=>localStorage.setItem(key,JSON.stringify(s)),[SAVE_KEY,save]);
  await page.locator('.mode.tcg').click();
  await page.locator('[data-enter]').click();
  await page.evaluate(()=>{
    window.contacts=[];
    new MutationObserver(records=>{
      for(const r of records)for(const n of r.addedNodes){
        if(n.classList?.contains('tcg-card-flight')) {
          const motion=n.getAnimations().find(a=>a.animationName==='tcg-card-flight');
          if(motion){motion.pause();window.flight=motion;}
        }
        if(n.classList?.contains('summon-arrival')){
          window.contacts.push([n.closest('[data-duel-id]').dataset.duelId,n.dataset.element]);
          for(const a of n.getAnimations({subtree:true})){a.pause();a.currentTime=140;}
        }
      }
    }).observe(document.body,{childList:true,subtree:true});
  });
  await page.locator('[data-card="'+unit.instance_id+'"]').click();
  await page.waitForFunction(()=>!!window.flight);
  const banner=page.locator('[data-invocation="summon"]');
  await expect(banner.locator('.tcg-cutin-art')).toHaveAttribute('src',/chr_bunbo_holinh.webp$/);
  await expect(banner).toContainText('Hỏa');
  await page.evaluate(()=>window.flight.currentTime=320);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  expect(await page.evaluate(()=>window.contacts)).toEqual([]);
  await page.evaluate(()=>window.flight.currentTime=531);
  await expect.poll(()=>page.evaluate(()=>window.contacts)).toEqual([[unit.instance_id,'fire']]);
  await page.screenshot({path:info.outputPath('arrival.png')});
  await page.evaluate(()=>window.flight.finish());
  await expect(page.locator('.summon-arrival')).toHaveCount(0);
  expect(await page.evaluate(()=>window.contacts)).toHaveLength(1);
});
