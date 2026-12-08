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

export function drawPin(paint: CanvasRenderingContext2D, node: Landmark, active: boolean, goal: boolean) {
  if (!active && !goal && !node.sign && !node.actor) return;
  const y = node.y + 8;
  paint.font = `${active || goal ? '700' : '600'} 7px system-ui`;
  paint.textAlign = 'center';
  paint.textBaseline = 'middle';
  const name = goal ? `◆ ${node.name}` : node.name;
  const width = Math.ceil(paint.measureText(name).width) + 9;
  paint.fillStyle = '#182219ed';
  paint.strokeStyle = active || goal ? '#eac285' : '#b9b38a95';
  paint.lineWidth = .7;
  paint.beginPath();
  paint.roundRect(node.x - width / 2, y - 5.5, width, 11, 2);
  paint.fill();
  paint.stroke();
  paint.fillStyle = active || goal ? '#ffe4ac' : '#ede4cf';
  paint.fillText(name, node.x, y);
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
  paint.strokeStyle = '#072725';
  paint.beginPath();
  paint.arc(x(position), y(position), pin, 0, Math.PI * 2);
  paint.fill();
  paint.stroke();
}
