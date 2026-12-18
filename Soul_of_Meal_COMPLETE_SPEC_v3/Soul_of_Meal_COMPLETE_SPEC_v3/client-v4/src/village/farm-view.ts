import { SPIRITS, isSpirit } from '../adventure/content.ts';
import { drawSprite, loadSprite, portraits } from '../adventure/art.ts';
import { CROPS,RECIPES } from './content.ts';
import type { Crop } from './content.ts';
import { busyWorkers } from './state.ts';
import { button, newid, node, seconds, selector } from './dom.ts';
import type { Panel } from './dom.ts';
import { stamp } from './art.ts';

type Preference={crop:Crop;spot:number;from:number};

// The same frame atlas as exploration. Only the save transaction changes a plot.
function farmer(parent:HTMLElement, signal:AbortSignal, from:number) {
  const figure=node(parent,'canvas','','farm-actor');
  figure.width=152;figure.height=152;
  const ctx=figure.getContext('2d')!;
  const still=parent.closest('[data-still=true]')!==null;
  let left=from<0?4:(from%3)*33+6, top=from<0?14:Math.floor(from/3)*50+29;
  let goalX=left,goalY=top,facing=1, tick=0,frame=0, last=0;
  void loadSprite('chr_bunbo_holinh').then(actor=>{
    const step=(time:number)=>{
      if(signal.aborted)return;
      const delta=last?Math.min(70,time-last):0;
      if(!last||delta>=40){
        last=time;
        const distance=Math.hypot(goalX-left,goalY-top);
        const d=still||distance<1?1:Math.min(1,delta*.16/distance);
        left+=(goalX-left)*d;top+=(goalY-top)*d;
        figure.style.left=left+'%'; figure.style.top=top+'%';
        ctx.clearRect(0,0,152,152);
        drawSprite(ctx,actor,distance>1?'run':'idle',still?0:tick++,76,150,facing,140);
      }
      if(!still)frame=requestAnimationFrame(step);
    };
    step(performance.now());
  }).catch(()=>figure.remove());
  signal.addEventListener('abort',()=>cancelAnimationFrame(frame),{once:true});
  return (slot:number)=>{
    goalX=(slot%3)*33+6;goalY=Math.floor(slot/3)*50+29;
    facing=goalX>=left?1:-1;
  };
}

export function farmView({ host, service, snapshot, run,signal }: Panel, preference: Preference) {
  const { save, village, time } = snapshot;
  const tools = node(host, 'div', '', 'farm-tools');
  const kind = selector(tools, 'Hạt giống', Object.entries(CROPS).map(([id,value])=>[id,value.name]));
  kind.parentElement!.classList.add('seed-select');
  const occupied = busyWorkers(village);
  const available = save.collection.filter(isSpirit).filter(id => !occupied.has(id));
  const worker = selector(tools, 'Người chăm', [['', 'Tự trồng'], ...available.map<[string, string]>(id => [id, SPIRITS[id].name])]);
  const detail=node(tools,'span');
  const watered=village.plots.flatMap(p=>p && p.readyAt!==null?[{id:p.id,at:p.readyAt}]:[]);
  if(watered.length>=2){
    const all=button(tools,'Hái cả vườn',()=>void run(()=>service.harvestAll(watered.map(p=>p.id)),'harvest'));
    const when=watered.map(p=>p.at).sort((a,b)=>a-b)[1]!;
    all.dataset.harvestBatch=String(when);
    all.hidden=time<when;detail.hidden=!all.hidden;
  }
  const plots = node(host, 'div', '', 'garden-grid');
  const walk=farmer(plots,signal,preference.from);
  if(preference.spot>=0)walk(preference.spot);
  preference.from=preference.spot;
  const seedBar=node(host,'div','','seed-belt');
  const note=node(seedBar,'span','','seed-note');
  const seeds=node(seedBar,'div');
  const input=new Map<Crop,HTMLButtonElement>();
  function choose(id:Crop) {
    preference.crop=id;
    kind.value=id;
    for(const [key,control] of input)control.setAttribute('aria-pressed',String(id===key));
    const spec=CROPS[id];
    detail.textContent=worker.value?'Nhanh hơn 20% · 3 phần':'2 phần · Cử Vị Linh để thu 3 phần';
    if(save.quest.stoneSupper && id==='red_rice')detail.textContent+=' · Diệp Nhi +1';
    const needed= !save.quest.liliaReturned && (id==='scallion'||id==='shiitake') && !save.inventory.stacks[id];
    note.textContent=(needed?'Lilia cần · ':'')+seconds(spec.maturity*(worker.value ? .8:1))+'  ·  Dùng nấu '+Object.values(RECIPES).filter(r=>r.ingredients[id]).map(r=>r.name).slice(0,2).join(', ');
  }
  kind.onchange=()=>choose(kind.value as Crop);
  worker.onchange=()=>choose(preference.crop);
  for(const id of Object.keys(CROPS) as Crop[]) {
    const spec=CROPS[id];
    const pick=button(seeds,'',()=>choose(id));
    stamp(pick,id);node(pick,'b',spec.name);node(pick,'small',spec.cost+' vàng');
    input.set(id,pick);
    // Drag a seed onto a bed or select, then tap. A failed drop never buys a seed.
    pick.onpointerdown=e=>{
      if(e.button!==0)return;
      pick.setPointerCapture(e.pointerId);
      choose(id);
      let ghost:HTMLElement|undefined;
      const clean=()=>{ghost?.remove();pick.onpointermove=pick.onpointerup=pick.onpointercancel=null;};
      pick.onpointermove=m=>{
        if(!ghost && Math.hypot(m.clientX-e.clientX,m.clientY-e.clientY)<9)return;
        ghost??=node(host,'span','','seed-ghost');
        if(!ghost.children.length)stamp(ghost,id);
        ghost.style.left=m.clientX+'px';ghost.style.top=m.clientY+'px';
      };
      pick.onpointercancel=clean;
      pick.onpointerup=u=>{
        const plot=document.elementFromPoint(u.clientX,u.clientY)?.closest<HTMLElement>('[data-growth="empty"]');
        if(plot && host.contains(plot))plot.querySelector('button')!.click();
        clean();
      };
    };
  }
  choose(preference.crop);
  village.plots.forEach((plot,slot)=>{
    const card=node(plots,'article','','garden-card');
    card.dataset.plot=String(slot);
    const growth=!plot?'empty':plot.readyAt===null?'dry':plot.readyAt<=time?'ripe':
      time-(plot.waterAt??time)>(plot.readyAt-(plot.waterAt??time))/2?'leaf':'wet';
    card.dataset.growth=growth;
    const action=!plot?'Gieo':plot.readyAt===null?'Tưới':'Thu hoạch';
    const control=button(card,'',()=>{
      const previous=preference.spot;
      preference.from=previous;preference.spot=slot;walk(slot);control.focus({preventScroll:true});
      const effect=!plot?'plant':plot.readyAt===null?'water':'harvest';
      void run(()=>!plot?service.plant(slot,preference.crop,newid(),worker.value||null):
        plot.readyAt===null?service.water(slot,plot.id):service.harvest(slot,plot.id),effect).then(ok=>{
        if(!ok)preference.spot=previous;
      });
    });
    control.setAttribute('aria-label',action+' luống '+(slot+1));
    const bed=node(control,'span','','soil');
    for(const id of ['earth','seed','green']) stamp(bed,id).classList.add(id);
    const tag=node(control,'span','','crop-name');
    if(!plot) {tag.textContent='+  Gieo';return;}
    const spec=CROPS[plot.crop];
    stamp(control,plot.crop).classList.add('plant-fruit');
    tag.textContent=spec.name+(save.quest.stoneSupper && plot.crop==='red_rice'?' +1':'');
    if(plot.worker && isSpirit(plot.worker)){
      const helper=node(control,'img','','farm-helper');
      helper.src=portraits[plot.worker];helper.alt=SPIRITS[plot.worker].name;
    }
    if(plot.readyAt===null){
      stamp(control,'water').classList.add('pour');
      node(tag,'small','Tưới nước');
    } else {
      const left=plot.readyAt-time;
      const timer=node(tag,'small',left>0?'Chín sau '+seconds(left):'Có thể thu hoạch');
      timer.dataset.harvestAt=String(plot.readyAt);
      timer.dataset.duration=String(plot.readyAt-(plot.waterAt??time));
      control.dataset.unlockAt=String(plot.readyAt);
      control.disabled=left>0;
    }
  });
}
