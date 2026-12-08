import villageGeometry from '../../../examples/maps/village.json';
import forestGeometry from '../../../examples/maps/forest.json';
import harborGeometry from '../../../examples/maps/harbor.json';
import harbor from '../../../client/assets/original/scenes/harbor.webp';
import guildInterior from '../../../client/assets/original/scenes/village_guild.webp';
import kitchenInterior from '../../../client/assets/original/scenes/village_kitchen.webp';
import shopInterior from '../../../client/assets/original/scenes/village_merchant.webp';
import guild from '../../../client/assets/original/props/house_guild.webp';
import kitchen from '../../../client/assets/original/props/house_kitchen.webp';
import shop from '../../../client/assets/original/props/house_merchant.webp';
import tree from '../../../client/assets/original/props/tree.webp';
import portal from '../../../client/assets/original/props/portal.webp';
import table from '../../../client/assets/original/props/table.webp';
import chest from '../../../client/assets/original/props/chest_closed.webp';
import openChest from '../../../client/assets/original/props/chest_open.webp';
import { artwork } from './art.ts';
import type { Point } from './content.ts';
import { FOREST_TRAIL } from './story-trail.ts';
import type { Obstacle, WalkBounds } from './world-navigation.ts';

export const WORLD_WIDTH = 480;
export const WORLD_HEIGHT = 270;
export const fieldBounds = { left: 24, top: 105, right: 456, bottom: 241 };

export type Room = 'guild' | 'kitchen-room' | 'merchant' | 'dock';
export type Activity = 'spirits' | 'summon' | 'garden' | 'kitchen' | 'fishing' | 'restaurant' | 'bag' | 'festival' | 'survival';
export type Landmark = Point & { id: string; name: string; sign?: true; actor?: string };
export type Prop = Point & { url: string; width: number; opened?: string; appearsAt?: string; footprint?: Obstacle };
type Occluder = { depth: number; points: number[][] };
type Map = {
  title: string; art: string; start: Point; bounds: WalkBounds; nodes: Landmark[];
  props: Prop[]; obstacles: Obstacle[]; occlusion?: Occluder[];
};
type Geometry = typeof villageGeometry | typeof forestGeometry | typeof harborGeometry;
function collision(geometry: Geometry) {
  return {
    obstacles: geometry.collision.obstacles.map((shape): Obstacle =>
      'points' in shape && shape.points
        ? { type: 'polygon', points: shape.points.map(([x, y]) => [x! / 2, y! / 2]) }
        : { type: 'rect', x: shape.x! / 2, y: shape.y! / 2, width: shape.width! / 2, height: shape.height! / 2 }),
    occlusion: geometry.layers.occlusion.map(({ depth, points }) =>
      ({ depth: depth / 2, points: points.map(([x, y]) => [x! / 2, y! / 2]) })),
  };
}

export const trailNodes = (trail: typeof FOREST_TRAIL): Landmark[] => (['search', 'help'] as const).map(id => ({
  id, name: trail[id].title, x: trail[id].x, y: trail[id].y,
}));

export const townMaps: Record<'village' | 'forest' | Room, Map> = {
  village: {
    title: 'Làng Khởi Vị', art: artwork.village, start: { x: 109, y: 219 },
    bounds: { left: 24, top: 50, right: 456, bottom: 245 },
    ...collision(villageGeometry),
    nodes: [
      { id: 'lilia', name: 'Lilia', x: 149, y: 151, actor: 'npc_lilia' },
      { id: 'chest', name: 'Rương ký ức', x: 310, y: 162 },
      { id: 'kitchen', name: 'Bếp làng', x: 74, y: 125, sign: true },
      { id: 'guild', name: 'Hội quán', x: 199.5, y: 119, sign: true },
      { id: 'merchant', name: 'Tiệm nguyên liệu', x: 364, y: 122, sign: true },
      { id: 'forest', name: 'Cổng vào rừng', x: 243, y: 60, sign: true },
      { id: 'training', name: 'Võ đường', x: 256, y: 219, sign: true, actor: 'chr_pho_lamvu' },
      { id: 'route', name: 'Đường viễn hành', x: 403, y: 175, sign: true },
      { id: 'festival', name: 'Sân lễ hội', x: 203, y: 182, sign: true },
      { id: 'dock', name: 'Bến cá', x: 358, y: 220, sign: true },
    ],
    props: [
      { url: kitchen, x: 74, y: 111.5, width: 94 },
      { url: guild, x: 199.5, y: 105.5, width: 73 },
      { url: shop, x: 364, y: 109, width: 94 },
      { url: chest, opened: openChest, x: 310, y: 158, width: 25 },
      { url: table, x: 157, y: 223.5, width: 46 },
      { url: portal, x: 403, y: 169, width: 31, appearsAt: 'route' },
      { url: tree, x: 34, y: 217, width: 64 },
      { url: tree, x: 444, y: 231, width: 72 },
    ],
  },
  forest: {
    title: 'Rừng Nguyên Liệu', art: artwork.forest, start: { x: 89, y: 205 },
    bounds: { left: 24, top: 51, right: 456, bottom: 245 },
    ...collision(forestGeometry),
    nodes: [
      { id: 'village', name: 'Về làng', x: 61, y: 177, sign: true },
      ...trailNodes(FOREST_TRAIL),
      { id: 'clue', name: 'Vết tích mất vị', x: 230, y: 178 },
      { id: 'grove', name: 'Bãi nấm', x: 392, y: 171, sign: true },
    ],
    props: [
      { url: tree, x: 205, y: 121, width: 61, footprint: { type: 'rect', x: 192, y: 111, width: 26, height: 10 } },
      { url: tree, x: 353, y: 136, width: 64, footprint: { type: 'rect', x: 339, y: 125, width: 28, height: 11 } },
      { url: tree, x: 40, y: 237, width: 70 },
      { url: tree, x: 411, y: 242, width: 69 },
    ],
  },
  dock: {
    title: 'Bến cá', art: harbor, start: { x: 100, y: 215 },
    bounds: { left: 28, top: 80, right: 452, bottom: 244 },
    ...collision(harborGeometry),
    nodes: [
      { id: 'fishing', name: 'Thả câu', x: 235, y: 94, sign: true, actor: 'chr_pho_lamvu' },
      { id: 'door-out', name: 'Về làng', x: 60, y: 222, sign: true },
    ],
    props: [],
  },
  guild: room('Hội quán', guildInterior, [
    { id: 'spirits', name: 'Vị Linh', x: 144, y: 152, actor: 'chr_som_024', sign: true },
    { id: 'summon', name: 'Triệu hồi', x: 336, y: 152, actor: 'chr_som_011', sign: true },
  ]),
  'kitchen-room': room('Bếp làng', kitchenInterior, [
    { id: 'cookery', name: 'Bàn nấu ăn', x: 144, y: 152, actor: 'chr_som_011', sign: true },
    { id: 'restaurant', name: 'Quán Vạn Vị', x: 336, y: 152, sign: true },
  ]),
  merchant: room('Tiệm nguyên liệu', shopInterior, [
    { id: 'garden', name: 'Vườn làng', x: 144, y: 152, actor: 'chr_som_024', sign: true },
    { id: 'bag', name: 'Túi đồ', x: 336, y: 152, sign: true },
  ]),
};

function room(title: string, art: string, nodes: Landmark[]): Map {
  return {
    title, art, start: { x: 240, y: 224 }, bounds: { left: 39, top: 126, right: 441, bottom: 250 },
    nodes: [...nodes, { id: 'door-out', name: 'Ra ngoài', x: 240, y: 250 }],
    props: [{ url: table, x: 240, y: 185, width: 59,
      footprint: { type: 'rect', x: 214, y: 162, width: 52, height: 24 } }],
    obstacles: [],
  };
}

export function isRoom(area: string): area is Room {
  return area === 'guild' || area === 'kitchen-room' || area === 'merchant' || area === 'dock';
}

export function colliders(map: { obstacles: Obstacle[]; props: Prop[] }) {
  return [...map.obstacles, ...map.props.flatMap(prop => prop.footprint ? [prop.footprint] : [])];
}
