import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrikeFx } from '../src/fx/strike.js';

function fixture(enabled=true,compact=true) {
  const calls=[], rings=[], stack=[];
  let state={x:0,y:0,alpha:1,flip:1};
  const context={
    save(){ stack.push({...state}); },restore(){ state=stack.pop(); },
    translate(x,y){state.x=x;state.y=y;},scale(x){state.flip=x;},rotate(a){state.angle=a;},
    set globalAlpha(a){state.alpha=a;},
    drawImage(image,...args){calls.push({image,...state,args});},
  };
  const fx=createStrikeFx({
    context, enabled, compact, width:480,height:270, shield:'shield',
    textures:new Map(['fire','ice','storm','wood','shadow','neutral'].map(x=>[x,x])),
    mark:(...args)=>rings.push(args),
  });
  return {fx,calls,rings,stack};
}
const shot = Object.freeze({x:235,y:134,id:4,vx:-4.1,element:'fire',hostile:true});
const hit = Object.freeze({type:'hit',x:115,contactX:102,y:120,element:'ice',amount:20,grounded:true});

test('Bolt follows real motion, accounts for camera, vanishes on removal and never extrapolates past launch',()=>{
  const {fx,calls,stack}=fixture();
  fx.begin(.016,[shot]);
  fx.missiles([shot],10,10,0);
  assert.equal(calls.length,1);
  const moved=Object.freeze({...shot,x:219});
  fx.begin(.016,[moved]);
  fx.missiles([moved],20,15,4);
  const core=calls.at(-1);
  assert.deepEqual([core.x,core.y,core.flip,core.alpha],[199,119,-1,1]);
  assert.equal(calls.length,4);
  assert.ok(calls.slice(1,-1).every(t=>t.x>199&&t.x<=215&&t.alpha<1));
  calls.length=0;
  fx.begin(.016,[]);
  fx.missiles([],0,0,5);
  assert.equal(calls.length,0);
  fx.begin(.016,[shot]);
  fx.missiles([shot],0,0,6);
  assert.equal(calls.length,1);
  assert.equal(stack.length,0);
});

test('Only grounded hits start delayed rings, at contact before knockback, frozen on pause',()=>{
  const {fx,calls,rings}=fixture();
  fx.contact(hit,12);
  fx.contact(hit,12);
  fx.contact({...hit,x:210,contactX:210,grounded:false},12);
  fx.begin(.01,[]);
  fx.ground(10,15);
  assert.equal(rings.length,0);
  fx.begin(.05,[]);
  fx.ground(10,15);
  assert.equal(rings.length,1);
  assert.deepEqual(rings[0].slice(0,3),['ice',92,105]);
  fx.burst(10,15);
  const first=calls.splice(0);
  fx.begin(0,[]);
  fx.burst(10,15);
  assert.deepEqual(calls.splice(0),first);
  for(let i=0;i<10;i++)fx.begin(.05,[]);
  fx.burst(0,0);
  assert.equal(calls.length,0);
});

test('Blocks respond with a shield. Misses, periodic damage and disposal leave no residual burst',()=>{
  const {fx,calls,rings}=fixture();
  fx.contact({...hit,amount:0},1);
  fx.contact({...hit,contactX:150,periodic:true},1);
  fx.contact({...hit,type:'effect',contactX:160},1);
  fx.begin(.06,[]);
  fx.burst(0,0);
  fx.ground(0,0);
  assert.deepEqual(calls.map(c=>c.image),['shield']);
  assert.equal(rings.length,0);
  fx.dispose();
  fx.burst(0,0);
  assert.equal(calls.length,1);
});

test('Charge converges before release. All five elements have distinct bounded trajectories',()=>{
  const paths=new Set();
  for(const element of ['ice','storm','wood','shadow','fire']){
    const {fx,calls}=fixture();
    fx.begin(0,[]);
    fx.charge(element,60,60,1,.1,false);
    const radius=()=>Math.hypot(calls[0].x-60,calls[0].y-60);
    const before=radius();
    calls.length=0;
    fx.charge(element,60,60,1,.9,false);
    assert.ok(radius()<before);
    calls.length=0;
    fx.charge(element,60,60,1,1,false);
    assert.equal(calls.length,0);
    fx.contact({...hit,element},8);
    fx.begin(.06,[]);
    fx.burst(0,0);
    assert.ok(calls.length && calls.every(c=>c.image===element&&Number.isFinite(c.x+c.y)));
    paths.add(JSON.stringify(calls.map(c=>[c.x,c.y])));
  }
  assert.equal(paths.size,5);
});

test('Stress cap and reduced motion never suppress a visible projectile or spend time on offscreen heads',()=>{
  for(const [enabled,compact,max] of [[true,true,26],[true,false,54],[false,true,0]]){
    const {fx,calls,stack,rings}=fixture(enabled,compact);
    const shots=Array.from({length:32},(_,id)=>({...shot,id,x:id===31 ? 910 : 230}));
    fx.begin(.01,shots);
    for(let i=0;i<96;i++)fx.contact({...hit,contactX:i*12,critical:true},23);
    for(const s of shots)s.x-=31;
    fx.begin(.05,shots);
    fx.charge('wood',30,40,-1,.45,true);
    fx.ground(0,0);
    fx.burst(0,0);
    fx.missiles(shots,0,0,25);
    assert.equal(calls.filter(c=>c.alpha===1).length,31);
    assert.ok(calls.length<=max+31);
    if(!enabled)assert.equal(rings.length,0);
    assert.equal(stack.length,0);
  }
});
