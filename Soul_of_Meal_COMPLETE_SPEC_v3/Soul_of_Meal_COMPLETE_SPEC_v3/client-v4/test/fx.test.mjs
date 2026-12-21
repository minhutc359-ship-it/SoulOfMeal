import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clearFrame, composite, createFrame, createFx, hex } from 'pixelfx';
import { effects } from '../src/fx/catalog.generated.js';
import { PixelFxBridge, spriteActor } from '../src/fx/bridge.js';
import { bossEffects } from '../src/adventure/effects.js';
import { preloadEffects } from '../src/fx/scene.js';
import { uprightDirection } from '../src/fx/orientation.js';
import { bakeEffect } from '../src/fx/atlas.js';

const pixels = new Uint8ClampedArray(28 * 38 * 4);
for (let y = 0; y < 38; y++) {
  for (let x = 0; x < 28; x++) {
    if (Math.hypot((x - 14) / 11, (y - 19) / 18) > 1) continue;
    const start = (y * 28 + x) * 4;
    pixels.set([200, 122, 63, 255], start);
  }
}
const actor = spriteActor({ width: 28, height: 38, data: pixels }, { x: 14, y: 38 });

test('all 244 registered effects produce pixels, and all loop/one-shot lifecycles terminate', async () => {
  assert.equal(effects.length, 244);
  assert.equal(new Set(effects.map(effect => effect.category)).size, 21);
  for (const { id, load } of effects) {
    const module = await load();
    const { size: [w, h], origin: [x, y], duration, loop } = module.meta;
    const frame = createFrame(w, h);
    const image = new Uint8ClampedArray(w * h * 4);
    const effect = createFx(module, { x, y, actor, seed: 23 });
    let painted = false;
    for (let tick = 0; tick <= 12; tick++) {
      for (const layer of ['back', 'front']) {
        clearFrame(frame);
        effect.draw(frame, layer);
        composite(frame, image);
        painted ||= image.some((value, i) => i % 4 === 3 && value > 0);
      }
      if (tick !== 12) effect.update(duration / 12);
    }
    assert.ok(painted, `${id} preview was empty`);
    if (loop) {
      assert.equal(effect.done(), false, id);
      effect.stop();
    }
    effect.update(.31);
    assert.equal(effect.done(), true, id);
  }
});

function fakeCanvas() {
  const canvas = { width: 0, height: 0, pixels: null };
  const ctx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData(image) { canvas.pixels = image.data.slice(); },
  };
  canvas.getContext = () => ctx;
  return canvas;
}

test('every boss phase selects a real cue without a library character stand-in', async () => {
  for (const cues of Object.values(bossEffects)) assert.equal(cues.length, 3);
  const modules = await preloadEffects(Object.values(bossEffects).flat());
  for (const [id, module] of modules) {
    assert.ok(module, id);
    assert.equal(Boolean(module.meta.actor), false, id);
  }
});

test('a directional cue travels toward its target without inverting its ground edge', () => {
  for (const [x, y] of [[-8, -3], [-4, 7], [0, -1], [0, 1], [8, -3], [4, 7]]) {
    const pose = uprightDirection({ x, y });
    const sign = pose.flip ? -1 : 1;
    assert.ok(Math.abs(pose.angle) <= Math.PI / 2);
    assert.ok(Math.abs(sign * Math.cos(pose.angle) - x / Math.hypot(x, y)) < 1e-10);
    assert.ok(Math.abs(sign * Math.sin(pose.angle) - y / Math.hypot(x, y)) < 1e-10);
    assert.equal(Math.abs(uprightDirection({ x, y }, false).angle), 0);
  }
});

test('FX bridge separates layers, tracks camera and anchor, culls and releases buffers', () => {
  const module = { meta: { size: [12, 12], duration: 1, loop: true },
    drawBack: paint => paint.dot(0, 0, hex('#f00')),
    draw: paint => paint.dot(1, 0, hex('#0f0')) };
  const canvases = [];
  const fx = new PixelFxBridge({ width: 32, height: 32, makeCanvas: () => {
    const canvas = fakeCanvas();
    canvases.push(canvas);
    return canvas;
  } });
  let point = { x: 20, y: 10 };
  const calls = [];
  const ctx = { imageSmoothingEnabled: true, drawImage: (canvas, ...args) => calls.push([canvas, ...args]) };
  assert.equal(fx.spawn('test', module, { anchor: () => point }), true);
  fx.draw(ctx, 'back', { x: 11, y: 0 });
  fx.draw(ctx, 'front', { x: 11, y: 0 });
  assert.equal(calls.length, 2);
  const at = (x, y) => (32 * y + x) * 4;
  const alpha = (image, x, y) => image.pixels[at(x, y) + 3];
  assert.equal(alpha(canvases[0], 9, 10), 255);
  assert.equal(alpha(canvases[0], 10, 10), 0);
  assert.equal(alpha(canvases[1], 9, 10), 0);
  assert.equal(alpha(canvases[1], 10, 10), 255);
  point = { x: 200, y: 200 };
  fx.draw(ctx, 'front');
  assert.equal(calls.length, 2);
  fx.stop('test');
  for (let i = 0; i < 4; i++) fx.update(.1);
  assert.equal(fx.count, 0);
  fx.dispose();
  assert.equal(fx.spawn('after-disposal', module, { anchor: () => point }), false);
  assert.ok(canvases.every(canvas => canvas.width === 1 && canvas.height === 1));
});

test('low/high FX budgets bound spawn storms and give critical cues priority', () => {
  const module = { meta: { size: [12, 12], duration: 1 }, draw() {} };
  const anchor = () => ({ x: 10, y: 10 });
  for (const [quality, budget] of [['low', 12], ['high', 32]]) {
    const fx = new PixelFxBridge({ width: 32, height: 32, quality, makeCanvas: fakeCanvas });
    assert.equal(fx.spawn('reduced', module, { anchor, reducedMotion: true }), false);
    for (let index = 0; index < 200; index++) fx.spawn(`fx-${index}`, module, { anchor, maxInstances: 200 });
    assert.equal(fx.count, budget);
    assert.equal(fx.spawn('telegraph', module, { anchor, critical: true, reducedMotion: true, maxInstances: 200 }), true);
    assert.equal(fx.count, budget);
    fx.dispose();
  }
});

test('atlas respects maximum dimensions and exports layer, pivot, and frame durations', async () => {
  const module = await effects.find(effect => effect.id === 'melee/sword-slash').load();
  const { canvas, metadata } = bakeEffect(module, { actor, seed: 7 }, 'front', fakeCanvas);
  assert.ok(canvas.width <= 2048 && canvas.height <= 2048);
  assert.equal(metadata.layer, 'front');
  assert.ok(metadata.frames.length > 1);
  assert.deepEqual(metadata.frames[0].pivot, { x: module.meta.origin[0], y: module.meta.origin[1] });
  const duration = metadata.frames.reduce((sum, item) => sum + item.duration, 0);
  assert.ok(Math.abs(duration - module.meta.duration * 1000) < 1e-6);
});

test('PixelFX act hints preserve simulation hit ticks and never introduce new contacts', async () => {
  const { describeAct, retimeAct } = await import('../src/fx/timing.js');
  const module = await effects.find(effect => effect.id === 'moves/sword-combo').load();
  const source = describeAct(module);
  assert.ok(source.windupSeconds > 0);
  assert.ok(source.contacts.length > 1);
  const cast = { startTick: 12, releaseTick: 26, endTick: 84, hitTicks: [36, 44] };
  const timing = retimeAct(module, cast);
  assert.equal(timing.windupTicks, 14);
  assert.deepEqual(timing.contacts.map(contact => contact.tick), [36, 44]);
  assert.ok(timing.contacts.every(contact => [0, 2, 3, 4].includes(contact.hitstopFrames)));
  assert.deepEqual(retimeAct(module, { ...cast, hitTicks: [] }).contacts, []);
  assert.throws(() => retimeAct(module, { ...cast, hitTicks: [44, 36] }), /Invalid simulation timeline/);
});

test('Stationary weather reuses pixels between samples while live effects remain uncached',()=>{
  let rasters=0,blits=0;
  const makeCanvas=()=>{
    const canvas=fakeCanvas();
    canvas.getContext().putImageData=()=>rasters++;
    return canvas;
  };
  const fx=new PixelFxBridge({width:64,height:64,makeCanvas});
  const ctx={imageSmoothingEnabled:true,drawImage:()=>blits++};
  const module={meta:{size:[12,12],duration:1,loop:true},draw:p=>p.dot(0,0,hex('#fff'))};
  fx.spawn('weather',module,{layer:'front',anchor:()=>({x:30,y:18})});
  for(let frame=0;frame<60;frame++){
    fx.update(1/60);
    const snapshot=Math.floor(frame/2);
    fx.draw(ctx,'front',undefined,{snapshot});
    fx.draw(ctx,'back',undefined,{snapshot});
  }
  assert.equal(rasters,30);
  assert.equal(blits,60);
  fx.draw(ctx,'front');
  fx.draw(ctx,'front');
  assert.equal(rasters,32);
  fx.clear();
  fx.draw(ctx,'front',undefined,{snapshot:29});
  assert.equal(blits,62);
  fx.dispose();
});
