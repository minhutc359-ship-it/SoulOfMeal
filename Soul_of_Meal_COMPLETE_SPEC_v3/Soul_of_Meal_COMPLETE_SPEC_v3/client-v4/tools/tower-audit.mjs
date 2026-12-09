import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { effects } from '../src/fx/catalog.generated.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = join(root, 'client-v4/src/tower/manifests');
const pathOf = path => join(root, path);
const entries = (path, extension) => readdirSync(pathOf(path)).filter(file => extension.test(file)).sort().map(file => path + '/' + file);
const json = path => JSON.parse(readFileSync(pathOf(path), 'utf8'));
const idOf = path => path.split('/').at(-1).replace(/\.[^.]+$/, '');
const original = 'client/assets/original/';
const pending = { source: 'SoulOfMeal repository', license: 'Project media, release rights review pending' };
const base = path => {
  const data = readFileSync(pathOf(path));
  return { path, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex'), ...pending };
};
function dimensions(data) {
  if (data.subarray(1, 4).toString() === 'PNG') return [data.readUInt32BE(16), data.readUInt32BE(20)];
  if (data.subarray(8, 12).toString() !== 'WEBP') throw new Error('Unknown image format');
  const codec = data.subarray(12, 16).toString();
  if (codec === 'VP8X') return [1 + data.readUIntLE(24, 3), 1 + data.readUIntLE(27, 3)];
  if (codec === 'VP8L') {
    const bits = data.readUInt32LE(21);
    return [1 + (bits & 16383), 1 + ((bits >>> 14) & 16383)];
  }
  if (codec === 'VP8 ') return [data.readUInt16LE(26) & 16383, data.readUInt16LE(28) & 16383];
  throw new Error('Unknown WebP format');
}
const image = path => ({ ...base(path), dimensions: dimensions(readFileSync(pathOf(path))) });
function cutout(path) {
  const data=readFileSync(pathOf(path));
  const codec=data.subarray(12,16).toString();
  const alpha=codec==='VP8X'?data[20] & 0x10:codec==='VP8L' && (data.readUInt32LE(21) & (1 << 28));
  if (!alpha) throw new Error('Tower cutout must have alpha: '+path);
  return image(path);
}
const pairs = paths => Object.fromEntries(paths.map(path => [idOf(path), image(path)]));
const atlas = entries(original + 'atlases', /\.json$/);
const animations = {};
function addAtlas(id, data, manifest, sheet, sourceFrames) {
  for (const [name, frame] of Object.entries(data.frames)) {
    const { x, y, w, h } = frame;
    if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > sheet.dimensions[0] || y + h > sheet.dimensions[1]) {
      throw new Error('Frame falls outside atlas ' + id + ':' + name);
    }
  }
  for (const clip of Object.values(data.clips)) {
    for (const direction of Object.values(clip.directions)) {
      if (!direction.frames.every(frame => Object.hasOwn(data.frames, frame))) throw new Error('Missing frame in ' + id);
    }
  }
  animations[id] = { manifest, atlas: sheet, mirroredSideView: true, clips: data.clips, frames: Object.keys(data.frames).length,
    ...(sourceFrames ? { sourceFrames } : {}) };
}
for (const path of atlas) {
  const data = json(path);
  addAtlas(data.character_id, data, base(path), image(path.replace(/\.json$/, '.webp')));
}
const towerArt = 'client-v4/src/tower/art/';
const towerAtlas = towerArt + 'sprites/atlas.json';
const towerAssets = json(towerAtlas);
const towerPages = pairs(entries(towerArt + 'sprites', /\.webp$/));
for (const [id, data] of Object.entries(towerAssets)) {
  const author = json(data.manifest);
  const sourceFrames = Object.values(author.animations).flatMap(clip =>
    Object.values(clip.directions).flatMap(direction=>direction.frames.map(path=>image(path))));
  addAtlas(id, data, { ...base(data.manifest), source: author.source, sourceSha256: author.source_sha256 },
    towerPages[data.page], sourceFrames);
}
const artLibrary = pairs(entries(original + 'actors', /\.webp$/));
const unitClips = ['idle', 'walk', 'run', 'attack_a', 'hit', 'defeat'];
const units = Object.fromEntries(new Set([...Object.keys(artLibrary), ...Object.keys(animations)]).values().map(id => {
  const available = animations[id]?.clips ?? {};
  return [id, { artwork: artLibrary[id] ?? null, atlas: animations[id]?.atlas.path ?? null,
    authoredCombat: unitClips.every(clip => Object.hasOwn(available, clip)), animations: Object.keys(available),
    presentation: animations[id] ? 'frame-atlas' : 'portrait-or-runtime-rig' }];
}));
const backgrounds = pairs(entries(original + 'scenes', /\.webp$/).concat(['client-v4/src/adventure/scenes/snow.webp'],
  entries(towerArt, /^(?!terrain).*\.webp$/)));
const tilesets = {
  overhead: { projection: 'top-down', availableInTower: false, tiles: pairs(entries('client/assets/sprites/maps', /^tile_.*\.png$/)) },
};
const terrain = 'client-v4/src/tower/art/terrain.webp';
if (existsSync(pathOf(terrain))) tilesets.tower = { projection: 'side', availableInTower: true, ...image(terrain),
  source: 'Original terrain bitmap generated for Soul of Meal', license: 'Project asset, art acceptance pending',
  cell: [384, 96], bands: ['forest', 'ruins', 'frost', 'inferno'], surfaceAnchor: [0, 0] };
tilesets.towerDepths = { ...tilesets.tower, ...image(towerArt + 'terrain-depths.webp'),
  source: 'Original terrain bitmap generated for Soul of Meal', license: 'Project asset, art acceptance pending',
  bands: ['swamp', 'crystal', 'city', 'corruption'] };
const audio = {};
for (const path of entries('client/assets/audio', /\.(ogg|bin)$/).concat(entries('client/assets/audio/sound_track', /\.mp3$/), entries(towerArt + 'ambience', /\.ogg$/))) {
  let seconds = null;
  if (!path.endsWith('.bin')) {
    seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', pathOf(path)], { encoding: 'utf8' }).trim());
    if (!(seconds > 0)) throw new Error('Unreadable audio ' + path);
  }
  audio[idOf(path)] = { ...base(path), seconds, kind: path.endsWith('.mp3') ? 'music' : path.endsWith('.bin') ? 'compatibility-bank' : 'cue' };
}
const fx = {};
for (const item of effects) {
  const { meta } = await item.load();
  fx[item.id] = { origin: 'patch-gg/pixelfx', revision: '5294518ce7c72e48b6100a744596e0acf57f2826',
    license: 'MIT', dimensions: meta.size, durationSeconds: meta.duration, loop: meta.loop, actorRequired: Boolean(meta.actor),
    ...((meta.timeline ?? meta.timing) ? { timeline: meta.timeline ?? meta.timing } : {}) };
}
const biomes = {
  forest: { background: 'emerald', terrainBand: 0 },
  ruins: { background: 'gacha_banquet', terrainBand: 1 },
  frost: { background: 'snow', terrainBand: 2 },
  inferno: { background: 'caldera', terrainBand: 3 },
  storm: { background: 'storm-peaks', terrainBand: 1 },
  garden: { background: 'celestial', terrainBand: 0 },
  shadow: { background: 'sanctum', terrainBand: 1 },
  swamp: { background: 'swamp', tileset: 'towerDepths', terrainBand: 0 },
  crystal: { background: 'crystal', tileset: 'towerDepths', terrainBand: 1 },
  city: { background: 'city', tileset: 'towerDepths', terrainBand: 2 },
  astral: { background: 'astral', tileset: 'towerDepths', terrainBand: 1 },
  corruption: { background: 'corruption', tileset: 'towerDepths', terrainBand: 3 },
};
for (const biome of Object.values(biomes)) {
  if (!Object.hasOwn(backgrounds, biome.background)) throw new Error('Biome art unavailable');
  biome.available = Boolean(tilesets[biome.tileset ?? 'tower']);
}
const landmarks = Object.fromEntries(entries(towerArt + 'landmarks', /\.webp$/).map(path => [idOf(path), {
  ...cutout(path), source:'Original generated Soul of Meal map-prop atlas',
  sourceSha256:'01c9d52721c17c77841f535733463425c8708fbd2013b5605ff6d412c4be1e44',
  license:'Project asset, art acceptance pending', groundAnchor:[.5,1],
}]));
const generated = {
  traversal:'87dae4316cfab6cdb5ecb7ca0a4037731b4c35a3824b6b0048e99ab8a5bccb0a',
  ui:'495a05fb3fb8e149b12dc72cab96317b2b35aa6fcfc68ec24233d03c4a5b5f4e',
};
for (const [group,sourceSha256] of Object.entries(generated)) {
  for (const path of entries(towerArt + group, /\.webp$/)) {
    landmarks[group+'/'+idOf(path)] = { ...cutout(path), source:'Original generated Soul of Meal '+group+' atlas',
      sourceSha256, license:'Project asset, art acceptance pending', ...(group==='traversal'?{groundAnchor:idOf(path)==='bridge'?[0,0]:[.5,1]}:{}) };
  }
}
for (const prop of ['portal','chest_open','tree','boss_stove','house_merchant','hollow_cauldron','tidal_conch',
  'house_guild','house_kitchen','empty_bowl_seal']) {
  landmarks['props/'+prop] = {...cutout(original+'props/'+prop+'.webp'),groundAnchor:[.5,1]};
}
function save(name, value) {
  writeFileSync(join(output, name + '.json'), JSON.stringify(value, null, 2) + '\n');
}
for (const [name, value] of Object.entries({ units, animations, effects: fx, tilesets, backgrounds, audio, biomes, landmarks })) {
  save(name + '.manifest', value);
}
const report = { scope: 'Playable client media and pinned effect catalog. Concept reference art and archives are excluded.',
  counts: { units: Object.keys(units).length, authoredCombat: Object.values(units).filter(unit => unit.authoredCombat).length,
    frameAtlases: atlas.length + Object.keys(towerPages).length, newActors:Object.keys(towerAssets).length, effects: effects.length, backgrounds: Object.keys(backgrounds).length, audio: Object.keys(audio).length,
    landmarks: Object.keys(landmarks).length, sideTilesets: Object.values(tilesets).filter(tile=>tile.availableInTower).length },
  remaining: ['Physical-device art and performance acceptance', 'Verify original project music rights for production',
    'Patch Pixel font excluded', 'Some creature portraits have no combat atlas'] };
save('asset-audit-report', report);
console.log(JSON.stringify(report.counts));
