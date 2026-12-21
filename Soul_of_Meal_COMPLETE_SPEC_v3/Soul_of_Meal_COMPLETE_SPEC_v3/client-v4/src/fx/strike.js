// Tower combat presentation. All positions are world units, all times seconds.
// No timers, random draws, persistent trails or collision decisions live here.
const styles = {
  fire:    { lift: 20, spread: 22, curl: 3, fall: 14 },
  ice:     { lift: 10, spread: 30, curl: 0, fall: 34 },
  storm:   { lift:  8, spread: 35, curl: 2, fall:  4 },
  wood:    { lift: 17, spread: 17, curl: 5, fall: 21 },
  shadow:  { lift: 12, spread: 27, curl: 4, fall:  1 },
  neutral: { lift: 11, spread: 19, curl: 0, fall: 20 },
};

export function createStrikeFx({ context, textures, shield, mark, width, height, enabled, compact }) {
  // A bounded set of independent reactions. The gameplay projectiles and
  // warning markers never draw from the cosmetic allowance.
  const capacity = enabled ? (compact ? 5 : 9) : 0;
  const slots = Array.from({length:capacity}, () => ({
    weight:0, age:0, life:0, x:0, y:0, element:'neutral', ground:false, blocked:false, phase:0,
  }));
  let launches = new Map(), next = new Map();
  let remaining = 0;
  const visible = (x,y,r) => x >= -r && x <= width+r && y >= -r && y <= height+r;
  function contact(event, tick) {
    if (!capacity || event.type !== 'hit' || event.amount == null || event.periodic) return;
    const x = event.contactX ?? event.x, y = event.y;
    const blocked = event.amount === 0;
    const weight = blocked || event.hostile ? 3 : event.critical ? 2 : 1;
    let slot = slots[0];
    for (const item of slots) {
      // Multiple simultaneous reactions on one body get one readable burst.
      if (item.weight && item.age < .055 && Math.abs(x-item.x)<8 && Math.abs(y-item.y)<8) {
        if (item.weight >= weight) return;
        slot = item;
        break;
      }
      if (item.weight < slot.weight || (item.weight === slot.weight && item.age > slot.age)) slot = item;
    }
    if (slot.weight > weight) return;
    Object.assign(slot, { x, y, age:0, weight, blocked, element:event.element ?? 'neutral',
      ground:!blocked && event.grounded, life:blocked ? .21 : event.critical ? .43 : .31,
      phase:(tick*13+Math.round(x)*7)%31 });
  }

  function begin(dt, shots) {
    remaining = compact ? 26 : 54;
    for (const item of slots) if (item.weight && (item.age += dt) >= item.life) item.weight = 0;
    if (!capacity) return;
    if (!shots.length && !launches.size) return;
    for (const shot of shots) next.set(shot.id,launches.get(shot.id) ?? shot.x);
    launches.clear();
    const empty = launches;
    launches = next;
    next = empty;
  }

  // Only the game's original raster textures are sampled.
  function streak(element,x,y,w,h,rotation,alpha) {
    if (remaining <= 0 || alpha <= 0 || !visible(x,y,w)) return;
    remaining--;
    context.save();
    context.translate(x,y);
    context.rotate(rotation);
    context.globalAlpha = Math.min(.88,alpha);
    context.drawImage(textures.get(element),-w/2,-h/2,w,h);
    context.restore();
  }

  function charge(element, x, y, facing, windup, heavy) {
    if (!capacity || windup <= 0 || windup >= 1) return;
    const count = heavy ? 5 : 3;
    const radius = (heavy ? 36 : 24)*(1-windup)+3;
    for (let i=0;i<count;i++) {
      const a = i*Math.PI*2/count + windup*1.9*facing;
      streak(element, x + Math.cos(a)*radius, y + Math.sin(a)*radius,
        6+windup*9, 4+2*windup, a+Math.PI, .8*Math.sin(windup*Math.PI*.86));
    }
  }

  function ground(sx,sy) {
    for (const item of slots) {
      if (!item.weight || !item.ground || item.age < .045) continue;
      const x = item.x-sx, y = item.y-sy;
      if (!visible(x,y,55)) continue;
      const t = (item.age-.045)/(item.life-.045);
      const size = 12+(item.weight===2 ? 79 : 48)*(1-(1-t)**3);
      context.save();
      context.globalAlpha = .64*(1-t)**2;
      mark(item.element,x,y,size,size*.27);
      context.restore();
    }
  }

  function burst(sx,sy) {
    for (const item of slots) {
      if (!item.weight) continue;
      const x = item.x-sx, y = item.y-sy-23;
      if (!visible(x,y,65)) continue;
      const t = item.age/item.life;
      if (item.blocked) {
        const size = 39+21*t;
        context.save();
        context.globalAlpha = .86*(1-t);
        context.drawImage(shield,x-size/2,y-size/2,size,size);
        context.restore();
        continue;
      }
      const style = styles[item.element];
      const count = item.weight === 2 ? 7 : 4;
      const distance = 1-(1-t)**2;
      const strength = item.weight === 2 ? 1.35 : 1;
      for (let i=0; i<count && remaining>0; i++) {
        const a = item.phase+i*Math.PI*2/count;
        const r = 4 + distance*style.spread*strength;
        const drift = Math.sin(a+7*t)*style.curl;
        const dx = Math.cos(a)*r + drift;
        const dy = Math.sin(a)*r*.58 - style.lift*distance + style.fall*t*t;
        streak(item.element,x+dx,y+dy, (14-9*t)*strength, 5-2*t, Math.atan2(dy,dx), .9*(1-t));
      }
    }
  }

  function missiles(shots,sx,sy,tick) {
    // Draw every head last, even if a large volley used up the trail budget.
    if (capacity) for (const shot of shots) {
      if (!remaining) break;
      const x=shot.x-sx, y=shot.y-sy;
      if (!visible(x,y,64)) continue;
      const direction = shot.vx < 0 ? -1 : 1;
      const distance = Math.min(Math.abs(shot.x-launches.get(shot.id)),Math.abs(shot.vx)*8);
      if (distance < 6) continue;
      const n = compact ? 2 : 3;
      for (let i=1; i<=n; i++) {
        const t=i/n;
        const curl = styles[shot.element].curl*t*Math.sin(tick*.36+shot.id-3*t);
        streak(shot.element,x-direction*distance*t,y+curl,22-9*t,9-6*t,
          direction<0 ? Math.PI : 0,.65-.46*t);
      }
    }
    for (const shot of shots) {
      const x = Math.round(shot.x-sx), y = Math.round(shot.y-sy);
      if (!visible(x,y,16)) continue;
      const size = shot.hostile ? 23 : 29;
      context.save();
      context.translate(x,y);
      context.scale(shot.vx<0 ? -1 : 1,1);
      context.drawImage(textures.get(shot.element),-size/2,-6,size,12);
      context.restore();
    }
  }
  function dispose() {
    launches.clear();
    for (const item of slots) item.weight = 0;
  }
  return { contact, begin, charge, ground, burst, missiles, dispose };
}
