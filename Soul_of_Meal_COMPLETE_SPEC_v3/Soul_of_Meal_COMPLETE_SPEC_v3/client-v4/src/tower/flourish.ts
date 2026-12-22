import { stamp, ring } from '../art/marks.ts';
import type { guardFrame, legendFrame } from './performance.ts';

type Frame = NonNullable<ReturnType<typeof legendFrame>>;
type Guard = NonNullable<ReturnType<typeof guardFrame>>;
type Ctx = CanvasRenderingContext2D;
const tau = 2*Math.PI;

function seal(ctx:Ctx,cell:number,size:number,angle:number,alpha:number) {
  ctx.save();
  ctx.globalAlpha*=alpha;
  ctx.rotate(angle);
  stamp(ctx,cell,0,0,size);
  ctx.restore();
}

function texture(ctx:Ctx,image:HTMLImageElement,x:number,y:number,size:number,angle:number,alpha:number) {
  ctx.save();
  ctx.globalAlpha*=alpha;
  ctx.translate(x,y);
  ctx.rotate(angle);
  const h=size*image.height/image.width;
  ctx.drawImage(image,-size/2,-h/2,size,h);
  ctx.restore();
}

// Use the spirit's signature for the portrait. The ground marker, hit color
// and skill caption continue to reflect the equipped ability.
export function flourish(ctx:Ctx,frame:Frame,place:{x:number;sign:number;scale:number},
  portrait:HTMLImageElement,trail:HTMLImageElement,burst:HTMLImageElement|undefined) {
  const {theme,alpha,charge:q,release:r,dx,dy}=frame;
  const t=q+r*.65;
  ctx.save();
  ctx.translate(place.x,111);
  ctx.scale(place.scale,place.scale);
  ctx.globalAlpha=alpha;
  ctx.imageSmoothingEnabled=true;
  seal(ctx,ring[theme],78+24*q+17*r,t*(theme==='shadow'?-2:1),.86-.46*r);
  ctx.scale(place.sign,1);
  if (burst) texture(ctx,burst,0,13,87+47*q+24*r,0,.44+.4*q-.7*r);
  if (theme==='shadow') {
    for (const i of [2,1]) texture(ctx,portrait,dx-i*(9+12*r),dy-5*i,103,0,.15*(3-i));
  }
  if (theme==='fire') {
    for (let i=0;i<3;i++) {
      const a=t*3.5+i*tau/3;
      texture(ctx,trail,Math.cos(a)*44,Math.sin(a)*37,48+10*q,a+Math.PI/2,.9);
    }
  }
  if (theme==='water') {
    for (const side of [-1,1]) {
      const a=t*2.5+side*Math.PI/2;
      texture(ctx,trail,Math.cos(a)*41,Math.sin(a)*35,67,a+Math.PI/2,.95);
    }
  }
  if (theme==='wood') {
    for (let i=0;i<7;i++) {
      const p=(q*.9+r*.45+i/7)%1;
      ctx.save();
      ctx.translate((i%2?1:-1)*(20+p*36)+8*Math.sin(p*tau),45-p*103);
      seal(ctx,9,9+4*p,p*4+i,Math.sin(Math.PI*p));
      ctx.restore();
    }
  }
  if (theme==='light') {
    for (let i=0;i<5;i++) {
      const a=-Math.PI+(i+1)*Math.PI/6;
      const radius=66-17*q+15*r;
      stamp(ctx,10,Math.cos(a)*radius,Math.sin(a)*radius-8,9+7*q);
    }
  }
  const h=96+7*q;
  texture(ctx,portrait,dx,dy,h*portrait.width/portrait.height,0,1);
  if (r>0) texture(ctx,trail,dx+65*r,29-46*r,62+24*r,-.6,.84*(1-r));
  ctx.restore();
}

export function guardSeal(ctx:Ctx,g:Guard,cell:number,x:number,y:number) {
  ctx.save();
  ctx.translate(x,y-52);
  ctx.globalAlpha=g.alpha;
  seal(ctx,cell,g.radius*2,g.t*1.8,.84);
  if (g.stage===3) seal(ctx,cell,g.radius*1.5,-g.t*2.8,.68);
  // Inward travel mirrors the invulnerability interval. It never draws
  // another red danger zone on the floor.
  const n=g.stage===3?6:3;
  for(let i=0;i<n;i++) {
    const a=i*tau/n+g.t*2;
    const radius=g.radius+17*(1-g.t)**2;
    stamp(ctx,10,Math.cos(a)*radius,Math.sin(a)*radius,8+7*(1-g.t));
  }
  ctx.restore();
}
