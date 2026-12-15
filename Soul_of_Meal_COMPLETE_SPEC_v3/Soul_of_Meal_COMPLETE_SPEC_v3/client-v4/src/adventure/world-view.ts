import { stamp, ring, waypoints } from '../art/marks.ts';
import { imageAsset } from './art.ts';
import type { Point } from './content.ts';
import { WORLD_HEIGHT, WORLD_WIDTH } from './world-layout.ts';
import type { Landmark, Prop } from './world-layout.ts';

export function createCamera(canvas: HTMLCanvasElement, stage: HTMLElement, signal: AbortSignal) {
  let width = 0;
  let height = 0;
  let scale = 1;
  let last: Point | undefined;
  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    scale = Math.max(width / WORLD_WIDTH, height / (width < height ? 281 : WORLD_HEIGHT));
    canvas.style.width = `${WORLD_WIDTH * scale}px`;
    canvas.style.height = `${WORLD_HEIGHT * scale}px`;
    last = undefined;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  resize();
  return {
    follow(position: Point) {
      if (last === position) return;
      last = position;
      const offset = (view: number, size: number, player: number, center: number) =>
        size <= view ? (view - size) / 2 : Math.min(0, Math.max(view - size, view * center - player * scale));
      const x = offset(width, WORLD_WIDTH * scale, position.x, .5);
      const y = offset(height, WORLD_HEIGHT * scale, position.y, .56);
      canvas.style.transform = `translate(${x}px, ${y}px)`;
    },
  };
}

export async function loadProps(props: Prop[]) {
  return Promise.all(props.map(async prop => ({
    ...prop,
    image: await imageAsset(prop.url),
    openedImage: prop.opened ? await imageAsset(prop.opened) : undefined,
  })));
}

export function drawProp(paint: CanvasRenderingContext2D, prop: Awaited<ReturnType<typeof loadProps>>[number], opened: boolean) {
  const image = opened && prop.openedImage ? prop.openedImage : prop.image;
  const height = prop.width * image.height / image.width;
  paint.imageSmoothingEnabled = true;
  paint.drawImage(image, prop.x - prop.width / 2, prop.y - height, prop.width, height);
}

function pinWidth(paint: CanvasRenderingContext2D, node: Landmark) {
  paint.font = '900 7px "Nunito Variable", system-ui';
  return Math.ceil(paint.measureText(node.name).width) + 10;
}

export function tappedSign(paint: CanvasRenderingContext2D, point: Point, nodes: readonly Landmark[],
  active: Landmark | undefined, goal: string) {
  return nodes.find(node => (node === active || node.id === goal || node.sign || node.actor)
    && Math.abs(point.x - node.x) <= pinWidth(paint, node) / 2 + 2 && Math.abs(point.y - node.y - 8) <= 8);
}

export function drawPin(paint: CanvasRenderingContext2D, node: Landmark, active: boolean, goal: boolean, tick = 0) {
  if (!active && !goal && !node.sign && !node.actor) return;
  const y = node.y + 8;
  paint.save();
  paint.font = '900 7px "Nunito Variable", system-ui';
  paint.textAlign = 'center';
  paint.textBaseline = 'middle';
  paint.strokeStyle = goal ? '#8a2d15' : '#391628';
  paint.lineWidth = 2.6;
  paint.lineJoin = 'round';
  paint.strokeText(node.name,node.x,y+.4);
  paint.fillStyle = goal ? '#ffef84' : active ? '#affff3' : '#fff6dd';
  paint.fillText(node.name,node.x,y+.4);
  if (goal) stamp(paint,8,node.x,node.y-(node.actor?46:20)+1.6*Math.sin(tick*.12),25);
  paint.restore();
}

export function pathAndPetals(ctx: CanvasRenderingContext2D, player: Point,
  route: readonly Point[], tick: number, village: boolean, reduce: boolean) {
  ctx.save();
  let last = player;
  for (const point of route) {
    waypoints(ctx,last.x,last.y,point.x,point.y,10,12,reduce?0:tick*.36%12,11);
    last=point;
  }
  stamp(ctx,ring.light,player.x,player.y-1,32,11);
  if (!reduce && village) {
    for (let i = 0; i < 26; i++) {
      const angle = i * 4.9 + tick * .05;
      const x = (i * 113 + tick * .32 + Math.sin(angle) * 7) % WORLD_WIDTH;
      const y = (i * 107 + tick * (.28 + (i % 3) * .069)) % WORLD_HEIGHT;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      stamp(ctx,9,0,0,10,5+Math.abs(Math.sin(angle))*5);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawMinimap(paint: CanvasRenderingContext2D, scene: CanvasImageSource, position: Point,
  nodes: Landmark[], target: string) {
  const { width, height } = paint.canvas;
  const x = (point: Point) => point.x / WORLD_WIDTH * width;
  const y = (point: Point) => point.y / WORLD_HEIGHT * height;
  paint.drawImage(scene, 0, 0, width, height);
  paint.fillStyle = '#141b1b35';
  paint.fillRect(0, 0, width, height);
  const pin = width < 200 ? 4 : 8;
  for (const node of nodes) {
    if (node.id !== target && !node.sign) continue;
    paint.fillStyle = node.id === target ? '#ffd375' : '#faf0cf';
    paint.fillRect(x(node) - pin / 2, y(node) - pin / 2, pin, pin);
  }
  paint.fillStyle = '#9ce5df';
  paint.fillRect(x(position)-pin*.75,y(position)-pin*.75,pin*1.5,pin*1.5);
  stamp(paint,ring.water,x(position),y(position),pin*2.6);
}
