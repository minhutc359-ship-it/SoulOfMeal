// V4.21 adapter for the immutable V4.20 release. Only an effect's local raster may be cached.
import {A as spriteActor, $ as Bridge, Z as load, b6 as catalog} from './audio-D1FcOWSR.js';
const meta=new Map(catalog.map(f=>[f.id,f]));
// Sky first. Every other entry needs a surface in the world, even flying critters.
export const habitats={
 forest:'falling-leaves fire/campfire critters/bird critters/butterfly critters/frog fire/torch',
 ruins:'fog fire/torch critters/bat fire/candle critters/ghost fire/brazier',
 frost:'snow ice/ice-crystal critters/wisp fire/campfire ice/blizzard-vortex',
 inferno:'clouds fire/campfire fire/torch fire/brazier fire/fire-tornado critters/flying-skull',
 storm:'storm lightning/storm-cloud water/rain-splash lightning/spark-arc lightning/ball-lightning',
 garden:'cherry-blossoms water/fountain critters/butterfly critters/frog critters/bird',
 shadow:'fog fire/spirit-flame critters/ghost shadow/shadow-flames critters/bat shadow/void-orb',
 swamp:'rain water/rain-splash critters/frog critters/snake nature/poison-cloud critters/slime',
 crystal:'aurora ice/ice-crystal critters/wisp arcane/arcane-orb water/drip',
 city:'god-rays water/fountain fire/brazier critters/bird fire/candle',
 astral:'shooting-stars arcane/rune-circle critters/wisp arcane/arcane-orb holy/sunburst',
 corruption:'storm shadow/void-orb critters/eyeball shadow/necro-skulls critters/flying-skull shadow/shadow-flames',
 town:'god-rays fire/campfire critters/butterfly critters/bird fire/candle water/fountain fire/spirit-flame fire/brazier',
 grove:'fireflies fire/campfire critters/frog critters/bird critters/butterfly critters/snake',
 tea:'cherry-blossoms water/waterfall critters/butterfly water/drip critters/bird water/fountain',
 port:'fireflies fire/torch water/ripples fire/candle critters/fish-school critters/wisp water/bubbles fire/brazier critters/jellyfish fire/spirit-flame water/whirlpool',
 forge:'clouds fire/campfire fire/brazier fire/torch fire/fire-tornado',
 snow:'blizzard fire/campfire ice/ice-crystal critters/wisp fire/brazier',
 moon:'shooting-stars fire/spirit-flame critters/wisp arcane/rune-circle',
 lantern:'fireflies fire/brazier fire/candle fire/torch critters/wisp'
};
const lift={torch:5,bird:95,butterfly:49,bat:86,'storm-cloud':0,'flying-skull':36,eyeball:32,ghost:19,
 wisp:30,'ball-lightning':57,'spark-arc':38,'void-orb':33,'arcane-orb':28,sunburst:74,'poison-cloud':12};
const glints={chest:'loot-beam',key:'key-glint',potion:'potion',ward:'crystal-shard',
 pouch:'coin-spin',memory:'gem-spin',echo:'xp-orb',shrine:'power-star',rest:'heart-pickup'};
const glint=n=>n.type==='well'?'water/drip':glints[n.type]?'pickups/'+glints[n.type]:null;
const status={stun:'status/stunned',burn:'status/burning',slow:'status/slowed',weak:'status/cursed'};
const focus={fire:'fire/spirit-flame',ice:'water/water-orb',storm:'lightning/electrified',
 wood:'nature/leaf-storm',shadow:'shadow/void-orb',neutral:'arcane/spell-charge'};
const finishing={fire:'spawn/dissolve-burn',ice:'spawn/shatter-death',storm:'lightning/zap-hit',
 wood:'nature/spore-burst',shadow:'spawn/disintegrate'};
const buffs=['holy/divine-shield','status/haste','arcane/portal','holy/halo'];
const extras=['impacts/heavy-landing','water/splash','pickups/chest-open','spawn/coin-drop',
 'ui/quest-complete','holy/feather-burst','explosions/firework-burst',...Object.values(finishing)];
export const finishes=new Set([...Object.values(finishing),...'holy/feather-burst explosions/firework-burst ice/snowflake-burst ice/ice-shatter holy/heal-aoe holy/holy-pillar nature/healing-bloom nature/earth-spike water/geyser water/wave-crash fire/flame-pillar arcane/star-fall arcane/mana-burst shadow/hex-sigil shadow/dark-explosion explosions/implosion explosions/small-explosion explosions/dirt-explosion explosions/smoke-bomb spawn/poof spawn/soul-rise spawn/summon-rise ui/confetti pickups/collect-burst lightning/lightning-strike lightning/thunderclap impacts/ground-slam'.split(' ')]);
const roles={victory:'Kết liễu',melee:'Đòn mở đầu',critters:'Bạn đồng hành',weather:'Thời tiết'};
const keyOf=role=>'som.v421.'+role;
function roleOf(id){
 if(finishes.has(id))return 'victory';
 const group=meta.get(id)?.category;
 if(['melee','critters','weather'].includes(group))return group;
}
function selected(role='victory'){
 try{const id=localStorage.getItem(keyOf(role));if(id&&roleOf(id)===role)return id;}catch{}
}
const responses=['impacts/shield-block','holy/resurrection','holy/blessing','spawn/spawn-portal'];
const loops=['status/rage','status/frozen'];
const variations=catalog.filter(f=>f.category==='melee').map(f=>f.id);
export const battleIds=ids=>[...new Set([...ids,...extras,...finishes,...responses,...variations])];
function habitat(map){
 const [sky,...items]=(habitats[map.detour]??habitats[map.district]??habitats[map.biome]??habitats.forest).split(' ');
 return {sky:'weather/'+sky,items};
}
export function landscape(map,tokens){
 const {items}=habitat(map),blocked=[...tokens,...map.hazards,...map.landmarks,map.portal],result=[];
 map.route.forEach((s,i)=>{
   const id=items[i%items.length],name=id.split('/')[1],water=s.bridge&&map.district==='port';
   if(!water&&['fish-school','jellyfish','ripples','whirlpool','bubbles'].includes(name))return;
   if(s.ledge||(s.bridge&&!water)||s.width<80)return;
   const air=(lift[name]??0)>30;
   const x=[.78,.22,.5,.36,.64,.13,.87].map(k=>Math.round(s.x+s.width*k)).find(x=>
     !blocked.some(t=>Math.abs(t.y-s.y)<60&&Math.abs(t.x-x)<(t.actor||t.key?62:40))
     &&!map.surfaces.some(t=>t!==s&&t.y<s.y&&t.y>s.y-95&&x>t.x-12&&x<t.x+t.width+12&&air));
   if(x===undefined)return;
   result.push({key:'s'+i,id,x,y:s.y+(water?25:-(lift[name]??0)),scale:water?.64:air?.63:.52,opacity:air?.76:.93});
 });
 return result;
}
function actorOf(b,id){return id==='@hero'?b.hero:id?b.enemies.find(u=>u.id===id):undefined;}
export function bindEvent(b,event,camera,zones){
 const id=event.fx;
 const attached=['cast','reward','effect'].includes(event.type)&&
   (/^(melee|holy|status)\//.test(id)||['ui/exclamation','ui/level-up','spawn/respawn-beam','nature/healing-bloom',
   'ice/ice-crystal','lightning/charge-up','nature/leaf-storm','fire/fire-breath','ice/frost-breath','shadow/soul-drain'].includes(id));
 const body=attached&&actorOf(b,event.actorId);
 const def=meta.get(id);
 const foot=def?.actor||zones.has(id)||(event.type==='effect'&&def&&def.origin[1]>=def.size[1]*.75)||['jump','land','defeat','reward'].includes(event.type);
 return ()=>{
   const pos=body||event,view=camera();
   return {x:(event.contactX??pos.x)-view.x,y:pos.y-view.y-(foot?0:21)};
 };
}
function tile(v,module,seed){
 const {size:[w,h],origin:[x,y],actor,fps}=meta.get(v.id);
 const px=actor?24:0,py=actor?36:0,rate=Math.min(30,fps);
 const bridge=new Bridge({width:w+2*px,height:h+py}),origin={x:x+px,y:y+py};
 if(!bridge.spawn('loop',module,{anchor:()=>origin,actor:v.actor,seed,ambient:true,flashReduction:true})){
   bridge.dispose();return;
 }
 let clock=0,frame=0;
 return {id:v.id,dispose:()=>bridge.dispose(),
   update(dt){
     clock+=dt;
     const next=Math.floor(clock*rate);
     if(frame!==next){bridge.update((next-frame)/rate);frame=next;}
   },
   draw(ctx,pass,{x,y,scale}){
     bridge.draw(ctx,pass,undefined,{scale,snapshot:frame,
       drawX:Math.round(x-origin.x*scale),drawY:Math.round(y-origin.y*scale)});
   }
 };
}

export function createField({ctx,battle:b,heroId,masks,sprite,signal,skills,zones,signs}){
 const {map}=b,{sky,items}=habitat(map),live=new Map(),props=landscape(map,signs(b));
 const ids=[sky,...items,...map.landmarks.map(glint).filter(Boolean),...Object.values(status),...Object.values(focus),...buffs,...loops,...(map.academy?['pickups/crystal-shard','arcane/rune-circle']:[])];
 let modules,visible=[],closed=false,camX=0,camY=0,wasReady=b.state.ready;
 const opened=new Set(b.state.opened);
 let skyChoice,companion;
 function applyPreferences(){
   companion=selected('critters');skyChoice=selected('weather')??sky;
   const mods=[companion,skyChoice].filter(id=>id&&!modules?.has(id));
   if(mods.length)return load(mods).then(m=>{if(!closed)for(const [id,mod] of m)modules.set(id,mod);});
 }
 const ready=load(ids).then(m=>{if(!closed){modules=m;return applyPreferences();}});
 window.addEventListener('som-fx-change',applyPreferences,{signal});
 function dispose(){
   closed=true;
   for(const t of live.values())t.dispose();
   live.clear();visible=[];modules=undefined;
   signal.removeEventListener('abort',dispose);
   window.removeEventListener('som-fx-change',applyPreferences);
 }
 signal.addEventListener('abort',dispose,{once:true});
 const spriteOf=u=>u===b.hero?heroId:sprite(u,map);
 function event(cue,combat,camera){
   if(closed||!combat)return;
   const actor=actorOf(b,cue.actorId), id=actor?spriteOf(actor):cue.source??heroId;
   let fx=cue.fx;
   if(cue.skill==='basic'&&cue.type==='effect'&&!cue.chain&&!cue.hostile)fx=selected('melee')??fx;
   if(cue.type==='hit'&&cue.amount===0&&actor)fx='impacts/shield-block';
   if(fx==='spawn/respawn-beam'&&actor?.revived&&!cue.skill)fx='holy/resurrection';
   if(cue.type==='wave')fx='spawn/spawn-portal';
   if(cue.type==='reward'&&fx==='holy/heal')fx='holy/blessing';
   if(cue.type==='land')fx=map.district==='port'&&map.route.some(s=>s.bridge&&cue.x>=s.x&&cue.x<=s.x+s.width)
     ?'water/splash':'impacts/heavy-landing';
   if(cue.type==='defeat'&&fx==='spawn/poof'&&actor)
     fx=selected()??(actor.type==='boss'?'explosions/firework-burst':finishing[actor.statuses.last])??fx;
   if(!fx||cue.projectile||skills[cue.skill]?.shape==='bolt')return;
   if(fx==='holy/divine-shield'&&actor?.shield>0)return;
   const anchor=bindEvent(b,{...cue,fx},camera,zones);
   combat.play(fx,anchor,{seconds:cue.seconds??.55,durationScale:cue.type==='hit'?.30:cue.type==='defeat'?.69:.42,
     reach:cue.size??55,radius:cue.size??45,flip:cue.direction===-1,actor:masks.get(id),critical:cue.hostile,
     seed:(map.seed+Math.round(cue.x*7)+b.tick)>>>0});
 }
 function begin(dt,sx,sy,combat,tokens=[]){
   if(!modules)return;
   camX=sx;camY=sy;
   const list=[];
   function add(v){
     const {x,y}=v;
     if(x<sx-90||x>sx+570||y<sy-75||y>sy+405)return;
     list.push({...v,x:x-sx,y:y-sy});
   }
   if(!wasReady&&b.state.ready&&b.state.end==='cleared')
     combat.play('ui/quest-complete',()=>({x:b.hero.x-camX,y:b.hero.y-camY-54}),{seconds:.6});
   wasReady=b.state.ready;
   if(b.state.ready&&b.state.end==='cleared')
     add({key:'gate',id:'arcane/portal',x:map.portal.x,y:map.portal.y,scale:.63});
   for(const u of [b.hero,...b.activeEnemies]){
     if(u.hp<=0)continue;
     const hero=u===b.hero,key=hero?'H':'E'+u.id;
     const active=Object.keys(status).find(k=>u.statuses[k]>b.tick);
     const channel=u.cast&&b.tick<u.cast.hit&&u.cast.skill!=='basic';
     const rage=!hero&&u.affixes?.includes('berserker')&&u.hp<u.maxHp*.4;
     const frozen=active==='stun'&&u.statuses.last==='ice';
     const aura=frozen?'status/frozen':active?status[active]:rage?'status/rage':u.shield>0?'holy/divine-shield':
       hero&&u.dashEnd>b.tick?'status/haste':hero&&u.riposteUntil>b.tick?'holy/halo':null;
     function follow(suffix,id){
       const above=!meta.get(id).actor;
       add({key:key+suffix,id,x:u.x,y:u.y-(above?38:0),actor:masks.get(spriteOf(u)),
         scale:above?.44:1,opacity:above?.84:.72,body:true});
     }
     if(aura)follow('a',aura);
     if(channel&&!active)follow('c',focus[skills[u.cast.skill]?.element??u.element]??focus.neutral);
   }
   for(const n of map.landmarks){
     const id=glint(n);
     if(b.state.opened.includes(n.id)){
       if(!opened.has(n.id)&&id){
         opened.add(n.id);
         const fx=n.type==='chest'?'pickups/chest-open':n.type==='pouch'?'spawn/coin-drop':'holy/feather-burst';
         combat.play(fx,()=>({x:n.x-camX,y:n.y-camY}),{seconds:.55,durationScale:.55});
       }
     }else if(id)add({key:'p'+n.id,id,x:n.x,y:n.y-(n.type==='chest'?0:21),scale:.48,opacity:.68});
   }
   if(map.academy)for(const n of tokens){
     if(n.key.startsWith('find'))add({key:'item'+n.key,id:'pickups/crystal-shard',x:n.x,y:n.y-34,scale:.35,opacity:.8});
     if(n.key==='exam'&&b.state.ready&&b.state.end==='cleared')
       add({key:'exam',id:'arcane/rune-circle',x:n.x,y:n.y,scale:.53,opacity:.66});
   }
   if(companion&&modules.get(companion)&&b.hero.hp>0){
     const h=b.hero,name=companion.split('/')[1];
     const altitude=lift[name]??(['fish-school','jellyfish'].includes(name)?43:0);
     add({key:'pet',id:companion,x:h.x-39,y:h.y-Math.min(altitude,58),scale:.44,opacity:.89});
   }
   for(const prop of props)add(prop);
   const weather=modules.get(skyChoice)?skyChoice:sky;
   list.push({key:'sky',id:weather,x:240,y:meta.get(weather).origin[1]*1.5,scale:1.5,opacity:.35});
   visible=list.slice(0,8);
   const keys=new Set(visible.map(v=>v.key));
   for(const [key,t] of live)if(!keys.has(key)){t.dispose();live.delete(key);}
   for(const v of visible){
     let t=live.get(v.key);
     if(!modules.get(v.id))continue;
     if(t?.id!==v.id){
       t?.dispose();live.delete(v.key);
       t=tile(v,modules.get(v.id),(map.seed+v.key.length*71+v.key.charCodeAt(1))>>>0);
       if(t)live.set(v.key,t);
     }
     t?.update(dt);
   }
   draw('sky');
 }
 function draw(layer){
   ctx.save();
   for(const v of visible){
     const target=v.body?'body':v.key==='sky'?'sky':'ground';
     if(layer!==target&&!(target==='body'&&layer==='front'))continue;
     ctx.globalAlpha=v.opacity??1;
     for(const pass of target==='body'?[layer==='front'?'front':'back']:['back','front'])
       live.get(v.key)?.draw(ctx,pass,v);
   }
   ctx.restore();
 }
 return {ready,dispose,event,begin,draw};
}

const groups={fire:'Lửa',critters:'Sinh vật',weather:'Thời tiết',water:'Nước',ice:'Băng',lightning:'Sấm sét',
  melee:'Cận chiến',moves:'Chiêu thức',impacts:'Va chạm',nature:'Thiên nhiên',arcane:'Pháp thuật',
  holy:'Thánh quang',shadow:'Bóng tối',status:'Trạng thái',explosions:'Vụ nổ',projectiles:'Đạn bay',
  spawn:'Xuất hiện',pickups:'Vật phẩm',scifi:'Công nghệ',transitions:'Chuyển cảnh',ui:'Giao diện'};
export function openFxBook({signal,reduced,limited}){
 const dialog=document.createElement('dialog');
 dialog.id='somfx';
 dialog.setAttribute('aria-label','Sổ hiệu ứng');
 dialog.innerHTML=`<style>
 #somfx{padding:clamp(10px,2vw,22px);width:min(630px,94vw);max-height:94dvh;border-radius:21px;border:2px solid #c49356;box-sizing:border-box;background:linear-gradient(150deg,#372138,#171327);color:#fff3d3;font:600 15px/1.4 system-ui;overflow:auto;box-shadow:0 16px 70px #090512bb}
 #somfx::backdrop{background:#0d0919c9}
 #somfx section{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:7px 0}
 #somfx b{font-size:20px;color:#ffd78c;margin-right:auto}
 #somfx button,#somfx select,#somfx input{font:inherit;color:#fff0d4;border:1px solid #926249;border-radius:10px;background:#3e2940;min-height:37px;min-width:0;max-width:100%;padding:6px 10px;box-shadow:none;transition:none;transform:none;cursor:pointer}
 #somfx button:hover,#somfx button:focus-visible{border-color:#ffdf8b;background:#75444a}
 #somfx button:disabled{opacity:.47;cursor:default}
 #somfx [data-equip]{background:#83502a}
 #somfx input,#somfx [data-item]{flex:1;cursor:text}
 #somfx canvas{display:block;width:100%;height:clamp(115px,32vh,265px);object-fit:contain;background:radial-gradient(ellipse at 50% 85%,#254455,#100f23);border:1px solid #805642;border-radius:14px;image-rendering:pixelated}
 #somfx small{color:#eac496;font-size:13px;display:block}
 #somfx [data-play]{margin-right:auto}
 </style>
 <section><b>✦ Sổ hiệu ứng</b><small data-count></small><button data-close>Đóng</button></section>
 <section><select aria-label="Nhóm" data-group></select><input type="search" aria-label="Tìm hiệu ứng" placeholder="Tìm tên hoặc mã…" /></section>
 <section><button aria-label="Trước" data-prev>◀</button><select aria-label="Hiệu ứng" data-item></select><button aria-label="Sau" data-next>▶</button></section>
 <canvas width="400" height="205"></canvas>
 <section><button data-play></button><button data-equip>Dùng khi hạ quái</button><button data-reset>Đặt lại tất cả</button></section>
 <small data-info></small><small data-choice aria-live="polite"></small>`;
 const q=s=>dialog.querySelector(s),group=q('[data-group]'),pick=q('[data-item]'),search=q('input');
 const play=q('[data-play]'),equip=q('[data-equip]'),info=q('[data-info]'),choice=q('[data-choice]');
 const ctx=q('canvas').getContext('2d'),portrait=document.createElement('canvas'),hero=new Image();
 portrait.width=portrait.height=58;
 hero.src=new URL('./chr_bunbo_holinh_pose_00-BUAfXxqq.png',import.meta.url).href;
 const picture=hero.decode().then(()=>{
   const p=portrait.getContext('2d');
   p.drawImage(hero,0,0,58,58);
   return spriteActor(p.getImageData(0,0,58,58),{x:29,y:56});
 }).catch(()=>null);
 let version=0,bridge,raf=0,paused=reduced||limited,frameTime=0;
 function stop(){version++;cancelAnimationFrame(raf);bridge?.dispose();bridge=null;ctx.clearRect(0,0,400,205);}
 function close(){dialog.close();}
 signal.addEventListener('abort',close,{once:true});
 dialog.addEventListener('close',()=>{stop();signal.removeEventListener('abort',close);dialog.remove();},{once:true});
 q('[data-close]').onclick=close;
 group.add(new Option('Tất cả',''));
 group.add(new Option('Có thể trang bị','equip'));
 for(const [key,title] of Object.entries(groups))group.add(new Option(title,key));
 function reflect(){
   const role=roleOf(pick.value);
   const chosen=Object.entries(roles).filter(([k])=>selected(k)).map(([k,v])=>v+' · '+meta.get(selected(k)).name);
   choice.textContent=(chosen.join('   /   ')||'Đang dùng hiệu ứng mặc định')+
     (reduced||limited?'  ·  Đang hạn chế hiệu ứng trong trận.':'');
   equip.disabled=!role||pick.value===selected(role);
   equip.textContent=role?'Dùng · '+roles[role]:'Chỉ xem mẫu';
   play.textContent=paused?'Phát':'Tạm dừng';
 }
 function save(value){
   try{if(value)localStorage.setItem(keyOf(roleOf(value)),value);
     else for(const role in roles)localStorage.removeItem(keyOf(role));
     window.dispatchEvent(new Event('som-fx-change'));
     reflect();}
   catch{choice.textContent='Trình duyệt đang chặn lưu lựa chọn.';}
 }
 equip.onclick=()=>{if(roleOf(pick.value))save(pick.value);};
 q('[data-reset]').onclick=()=>save(null);
 async function show(){
   stop();reflect();
   const f=meta.get(pick.value),ticket=version;
   play.disabled=true;
   info.textContent=f?'Đang tải…':'Không có mẫu phù hợp.';
   if(!f)return;
   const [modules,actor]=await Promise.all([load([f.id]),picture]);
   if(ticket!==version||!dialog.open)return;
   const mod=modules.get(f.id);
   if(!mod||(f.actor&&!actor)){info.textContent='Không tải được mẫu này.';return;}
   const [w,h]=f.size,[x,y]=f.origin;
   const scale=Math.min(2.2,380/(w+40),195/(h+32)),at={x:x+20,y:y+25};
   const opts={scale,drawX:Math.round(200-(w+40)*scale/2),drawY:Math.round(102-(h+32)*scale/2)};
   bridge=new Bridge({width:w+40,height:h+32});
   const spawn=()=>bridge.spawn('preview',mod,{anchor:()=>at,actor,seed:48,flashReduction:true});
   if(!spawn()){info.textContent='Không mở được mẫu này.';return;}
   info.textContent=groups[f.category]+'  ·  '+f.id+'  ·  '+(f.loop?'Lặp':f.duration+' giây')+
     (roleOf(f.id)?'  ·  Có thể trang bị':'  ·  Xem mẫu');
   if(paused){for(let d=f.duration*.39;d>0;d-=.09)bridge.update(Math.min(d,.09));}
   frameTime=0;
   function paint(now){
     if(ticket!==version)return;
     if(!paused&&frameTime&&!document.hidden)bridge.update(Math.min(.06,(now-frameTime)/1000));
     frameTime=now;
     if(!bridge.count)spawn();
     ctx.clearRect(0,0,400,205);
     bridge.draw(ctx,'back',undefined,opts);
     if(f.actor)ctx.drawImage(portrait,opts.drawX+(at.x-29)*scale,opts.drawY+(at.y-56)*scale,58*scale,58*scale);
     bridge.draw(ctx,'front',undefined,opts);
     if(!paused)raf=requestAnimationFrame(paint);
   }
   play.disabled=false;
   play.onclick=()=>{paused=!paused;reflect();cancelAnimationFrame(raf);frameTime=0;paint(0);};
   paint(0);
 }
 function filter(){
   const previous=pick.value||'fire/campfire',term=search.value.trim().toLowerCase();
   pick.replaceChildren();
   for(const f of catalog){
     if(group.value&&!(group.value==='equip'?roleOf(f.id):f.category===group.value))continue;
     if(!(f.id+' '+f.name+' '+groups[f.category]).toLowerCase().includes(term))continue;
     pick.add(new Option(f.name,f.id));
   }
   if([...pick.options].some(o=>o.value===previous))pick.value=previous;
   q('[data-count]').textContent=pick.length+' / '+catalog.length;
   show();
 }
 function move(delta){if(pick.length){pick.selectedIndex=(pick.selectedIndex+delta+pick.length)%pick.length;show();}}
 q('[data-prev]').onclick=()=>move(-1);q('[data-next]').onclick=()=>move(1);
 pick.onchange=show;group.onchange=filter;search.oninput=filter;
 document.body.append(dialog);dialog.showModal();
 filter();
}
