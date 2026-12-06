import { createSeededRng } from '../src/core/clock.ts';
import village from '../../client/assets/original/scenes/village.webp';
import fighter from '../../client/assets/sprites/chr_bunbo_holinh.png';
import mage from '../../client/assets/sprites/chr_pho_lamvu.png';
import healer from '../../client/assets/sprites/chr_goicuon_diepnhi.png';
import tank from '../../client/assets/sprites/chr_banhbao_bachngoc.png';
import assassin from '../../client/assets/sprites/chr_caphe_davu.png';
import fire from '../../client/assets/sprites/effects/fire_burst.png';
import water from '../../client/assets/sprites/effects/water_splash.png';

const WIDTH = 480;
const HEIGHT = 270;
const host = document.querySelector('#stage');
const status = document.querySelector('#status');
const hud = document.querySelector('#hud');
const params = new URLSearchParams(location.search);
const engine = params.get('engine') ?? 'canvas';
const stress = params.get('stress') === '1';
const rng = createSeededRng(4183);
const costumes = [fighter, mage, healer, tank, assassin];
const assets = [[village, 576, 324], ...costumes.map(asset => [asset, 32, 32]), [fire, 54, 54], [water, 54, 54]];
const world = Array.from({ length: (stress ? 20 : 5) + 12 }, (_, i) => ({
  texture: 1 + i % costumes.length,
  x: 48 + rng() * 380, y: 82 + rng() * 174, phase: rng() * 6,
})).sort((a, b) => a.y - b.y);
const weather = Array.from({ length: 24 }, () => ({ x: rng() * WIDTH, y: rng() * HEIGHT, speed: 14 + rng() * 26 }));
const fx = Array.from({ length: stress ? 32 : 2 }, (_, i) => ({
  texture: 6 + i % 2, x: stress ? rng() * WIDTH : 150 + i * 165, y: stress ? rng() * HEIGHT : 120, phase: rng() * 6,
}));
let pointerOffset = 0;
let pointerAt;
let inputDelayMs = null;
host.addEventListener('pointerdown', () => { pointerOffset = 8; pointerAt = performance.now(); });

function canvas(width, height) {
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  return surface;
}

async function loadTexture(url, width, height, crop) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const surface = canvas(width, height);
  const ctx = surface.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  if (crop) ctx.drawImage(image, 0, 0, 64, 64, 0, 0, width, height);
  else ctx.drawImage(image, 0, 0, width, height);
  return surface;
}

function sceneObjects() {
  return [
    { texture: 0, x: 0, y: 0, alpha: 1 },
    ...world.map(object => ({ ...object, alpha: 1 })),
    ...fx.map(object => ({ ...object, alpha: 1 })),
    ...weather.map(object => ({ ...object, texture: 8, alpha: .46 })),
  ];
}

const objects = sceneObjects();
function updateScene(seconds) {
  const camera = Math.sin(seconds * .65) * 16 + pointerOffset;
  objects[0].x = -48 - Math.round(camera);
  objects[0].y = -27;
  for (const [i, actor] of world.entries()) {
    const item = objects[1 + i];
    item.x = Math.round(actor.x - camera + Math.sin(seconds + actor.phase) * 10);
    item.y = Math.round(actor.y + Math.cos(seconds * 1.4 + actor.phase) * 3);
  }
  for (const [i, effect] of fx.entries()) {
    const item = objects[1 + world.length + i];
    item.x = Math.round(effect.x - camera + 12 * Math.sin(seconds * 2 + effect.phase));
    item.y = Math.round(effect.y + 8 * Math.cos(seconds * 2 + effect.phase));
    item.alpha = .55 + .4 * Math.sin(seconds * 1.8 + effect.phase);
  }
  for (const [i, flake] of weather.entries()) {
    const item = objects[1 + world.length + fx.length + i];
    item.x = Math.round(flake.x + 8 * Math.sin(seconds + i));
    item.y = Math.round((flake.y + seconds * flake.speed) % HEIGHT);
  }
}

function useCanvas(textures) {
  const surface = canvas(WIDTH, HEIGHT);
  const ctx = surface.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  host.append(surface);
  return {
    draw() {
      for (const object of objects) {
        ctx.globalAlpha = object.alpha;
        ctx.drawImage(textures[object.texture], object.x, object.y);
      }
    },
    dispose: () => surface.remove(),
    driver: 'Canvas2D',
  };
}

async function usePhaser(textures) {
  const { default: Phaser } = await import('phaser');
  return new Promise((resolve, reject) => {
    const surface = canvas(WIDTH, HEIGHT);
    const context = surface.getContext('webgl2');
    if (!context) return reject(new Error('WebGL2 unavailable'));
    class GoldenScene extends Phaser.Scene {
      create() {
        textures.forEach((texture, i) => this.textures.addCanvas(`asset-${i}`, texture));
        const sprites = objects.map(object =>
          this.add.image(object.x, object.y, `asset-${object.texture}`).setOrigin(0));
        this.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
          this.game.loop.sleep();
          resolve({
            draw: time => {
              for (const [i, object] of objects.entries()) {
                sprites[i].setPosition(object.x, object.y).setAlpha(object.alpha);
              }
              this.game.step(time, 1000 / 60);
            },
            dispose: () => this.game.destroy(true),
            driver: 'Phaser WebGL',
          });
        });
      }
    }
    new Phaser.Game({
      type: Phaser.WEBGL, canvas: surface, context, width: WIDTH, height: HEIGHT, parent: host,
      pixelArt: true, scale: { mode: Phaser.Scale.NONE },
      input: { keyboard: false, gamepad: false, mouse: false, touch: false },
      audio: { noAudio: true }, banner: false, scene: [GoldenScene],
    });
  });
}

async function usePixi(textures) {
  const { Application, Sprite, Texture } = await import('pixi.js');
  const app = new Application();
  await app.init({ width: WIDTH, height: HEIGHT, preference: 'webgl', antialias: false,
    autoStart: false, autoDensity: false, sharedTicker: false, background: 0x241b11 });
  const pixiTextures = textures.map(surface => {
    const texture = Texture.from(surface);
    texture.source.scaleMode = 'nearest';
    return texture;
  });
  const sprites = objects.map(object => app.stage.addChild(new Sprite(pixiTextures[object.texture])));
  host.append(app.canvas);
  return {
    draw() {
      for (const [i, object] of objects.entries()) {
        sprites[i].position.set(object.x, object.y);
        sprites[i].alpha = object.alpha;
      }
      app.render();
    },
    dispose: () => app.destroy(true, { children: true, texture: true, textureSource: true }),
    driver: 'PixiJS WebGL',
  };
}

const measure = (renderer, warmupMs, sampleMs) => new Promise(resolve => {
  const frameMs = [];
  const submitMs = [];
  let first;
  let last;
  function frame(time) {
    first ??= time;
    const elapsed = time - first;
    const started = performance.now();
    updateScene(elapsed / 1000);
    renderer.draw(time);
    const submitted = performance.now();
    if (pointerAt !== undefined) { inputDelayMs = submitted - pointerAt; pointerAt = undefined; }
    if (elapsed >= warmupMs && last !== undefined) {
      frameMs.push(time - last);
      submitMs.push(submitted - started);
    }
    last = time;
    if (elapsed < warmupMs + sampleMs) requestAnimationFrame(frame);
    else resolve({ frameMs, submitMs });
  }
  requestAnimationFrame(frame);
});

async function boot() {
  const factories = { canvas: useCanvas, phaser: usePhaser, pixi: usePixi };
  if (!Object.hasOwn(factories, engine)) throw new Error('Unknown renderer');
  const textures = await Promise.all(assets.map(([url, width, height], i) => loadTexture(url, width, height, i > 0 && i < 6)));
  const particle = canvas(2, 2);
  const ctx = particle.getContext('2d');
  ctx.fillStyle = '#ffebae';
  ctx.fillRect(0, 0, 2, 2);
  textures.push(particle);
  const start = performance.now();
  const renderer = await factories[engine](textures);
  updateScene(0);
  renderer.draw(performance.now());
  hud.textContent = `Làng Khởi Vị · ${world.length} nhân vật · ${fx.length} hiệu ứng`;
  status.textContent = renderer.driver;
  const bootMs = performance.now() - start;
  const readyMs = performance.now();
  window.runBenchmark = async (warmupMs, sampleMs) => {
    const { frameMs, submitMs } = await measure(renderer, warmupMs, sampleMs);
    const entries = performance.getEntriesByType('resource');
    return {
      driver: renderer.driver, frameMs, submitMs, inputDelayMs, bootMs, readyMs,
      resourceBytes: entries.reduce((total, entry) => total + entry.transferSize, 0),
      jsHeapBytes: performance.memory?.usedJSHeapSize ?? null,
      userAgent: navigator.userAgent, devicePixelRatio,
    };
  };
  addEventListener('pagehide', () => renderer.dispose(), { once: true });
}
boot().catch(error => { status.textContent = String(error); window.benchmarkError = String(error); });
