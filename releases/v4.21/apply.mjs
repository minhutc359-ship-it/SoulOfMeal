// Opt-in adapter for the immutable V4.20 player. Reject any different input.
import {readFileSync,writeFileSync,existsSync,realpathSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const game=realpathSync(process.argv[2]||'dist');
const path=name=>{const p=resolve(game,name);assert(p.startsWith(game+sep));return p;};
const hash=(s,fmt='hex')=>createHash('sha256').update(s).digest(fmt);
const entry='assets/entry-40WRRFGc.js',moduleId='assets/field-v421.js';
let code=readFileSync(path(entry),'utf8');
assert.equal(hash(code),'ecc53324c768bbc22ff4227981a96271359c3100022557720a7ec323f20c786b','Expected V4.20');
function change(old,update){
  assert.equal(code.split(old).length,2,old);
  code=code.replace(old,()=>update);
}
function section(from,to,update){
  const a=code.indexOf(from),b=code.indexOf(to,a+from.length);
  assert(a>=0&&b>a,from);
  change(code.slice(a,b),update);
}
change('this.events.push({type:e,x:n.x,y:n.y,...i})',
 'this.events.push({type:e,x:n.x,y:n.y,actorId:n===this.hero?"@hero":n.statuses?n.id:void 0,...i})');
section('const F=wa({width:ke,height:qe},Rh,','Be=new Map;if(F)',
 'const F=wa({width:ke,height:qe},battleIds(Rh),{signal:a,reduced:!g}),');
change('if(await Promise.all([F?.ready,me?.ready])',
 'const me=g?createField({ctx:o,battle:e,heroId:n,masks:Be,sprite:Xt,signal:a,skills:Te,zones:Dh,signs:Xe}):null;if(await Promise.all([F?.ready,me?.ready])');
section('if(pe.contact($,e.tick),$.fx)', 'const V=$.type==="hit"',
 'pe.contact($,e.tick);me?.event($,F,()=>({x:te,y:ne}));');
section('if(o.fillStyle=ce,o.fillRect(0,0,ke,qe),o.imageSmoothingEnabled=!0,!$&&A>=Q&&me)','for(const f of e.map.decor)',
 'o.fillStyle=ce;o.fillRect(0,0,ke,qe);o.imageSmoothingEnabled=!0;const N=Xe(e);me?.begin(V,te,ne,F,N);F?.tick(V);F?.draw(o,"back");');
change('for(const f of e.map.hazards){const E=f.x-te','me?.draw("ground");for(const f of e.map.hazards){const E=f.x-te');
change('pe.ground(te,ne);let Re','pe.ground(te,ne);me?.draw("body");let Re');
section('me?.count&&(o.save(),o.beginPath(),o.rect(0,0,ke,oe)','F?.draw(o,"front")','me?.draw("front"),');
change('if(l==="pause"&&(T=`','if(l==="pause"&&(T=`<button type="button" data-fxbook>✦ Sổ hiệu ứng</button>');
change('const u=d.dataset;if(u.trial','const u=d.dataset;if(u.fxbook!==void 0){return openFxBook({reduced:m,limited:h?.settings.effectsLimited===true,signal:r})}if(u.trial');
change('if(!s)dojoArt(o,e,Ve,at);if(!s&&Y&&lanternFX','if(g)dojoArt(o,e,Ve,at);if(g&&Y&&lanternFX');
code='import {createField,battleIds,openFxBook} from "./field-v421.js";\n'+code;
const field=readFileSync(new URL('./field.mjs',import.meta.url));
const write=new Map([[entry,Buffer.from(code)],[moduleId,field]]);
const manifestPath='offline-manifest.json',workerPath='offline-worker.js';
const raw=readFileSync(path(manifestPath),'utf8'),manifest=JSON.parse(raw);
const worker=readFileSync(path(workerPath),'utf8');
assert(worker.includes('const OFFLINE_PACKAGE = '+raw.trim()+';'));
assert(!existsSync(path(moduleId)));
manifest.entries.push({url:moduleId});
assert(manifest.entries.some(e=>e.url===entry));
manifest.entries.sort((a,b)=>a.url<b.url?-1:a.url>b.url?1:0);
manifest.bytes=0;
for(const e of manifest.entries){
  const buf=write.get(e.url)??readFileSync(path(e.url));
  const integrity='sha256-'+hash(buf,'base64');
  if(!write.has(e.url))assert.equal(e.integrity,integrity,e.url);
  e.bytes=buf.length;e.integrity=integrity;manifest.bytes+=buf.length;
}
manifest.build=hash(JSON.stringify(manifest.entries));
const next=JSON.stringify(manifest);
write.set(manifestPath,next);
write.set(workerPath,worker.replace(raw.trim(),()=>next));
for(const [name,data] of write)writeFileSync(path(name),data);
console.log('V4.21 •',manifest.entries.length,'offline entries •',manifest.build);
