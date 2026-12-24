// Apply after the vetted V4.21 build. Never change the simulation, saves or other modes.
import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const dir=realpathSync(resolve(process.argv[2]||'dist','strategy'));
const file=url=>{
  const name=realpathSync(resolve(dir,'client',url));
  assert(name.startsWith(dir+sep),'Outside strategy package');
  return name;
};
const text=url=>readFileSync(file(url),'utf8');
const source=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const hash=(data,format='hex')=>createHash('sha256').update(data).digest(format);
const js='../assets/index-xvlw32lb.js',css='lotus.css',manifest='offline-manifest.json',worker='offline-worker.js';
const script=text(js),styles=text(css),raw=text(manifest).trim(),sw=text(worker);
assert.equal(hash(script),'cd97fee7cf2aef393c512f1f89dc5d90ffc6a460bc12fdae70f82e0aef2efbff','Expected unmodified V4.21 strategy code');
assert.equal(hash(styles),'e8209520696e3867002de88f3146472779d82691b8f69e52a884526a3ffb60e2','Expected unmodified V4.21 strategy styles');
assert(sw.includes('const OFFLINE_PACKAGE = '+raw+';'));
// In this release, renderChess mounts the arena immediately before binding the market.
const marker=',v.querySelector("[data-market]")?.addEventListener';
assert.equal(script.split(marker).length,2);
const hook=',somChessMobile(v,e,s,c,_,l,S||d,Ie,mf)';
const detail='if(t.zone==="shop"){W(n.display_name,';
assert.equal(script.split(detail).length,2);
const withInfo=script.replace(detail,()=> 'if(t.zone==="shop"){const stats=zr(n.id,1,n.baseStats),counts=Pr(e.board),bonds=[n.element,n.job].filter(id=>Da[id]).map(id=>P(Da[id].name)+" "+Math.min(2,counts.get(id)||0)+"/2 · "+P(Da[id].detail)).join("<br>");W(n.display_name,')
  .replace('${n.cost} vàng · Hệ ${Ie[n.element]}</strong>',()=>
    '${n.cost} vàng · Hệ ${Ie[n.element]} · ${mf[n.job]||P(n.job)}</strong><p>${P(n.skill_name||"")} · ${stats.maxHp} HP · ${stats.atk} ATK · ${stats.def} DEF</p><p>${bonds}</p>');
const files=new Map([
 [js,'/* mobile */\n'+source('chess-ui.js')+withInfo.replace(marker,()=>hook+marker)],
 [css,styles+source('chess-mobile.css')]
]);
const data=JSON.parse(raw);
for(const key of files.keys())assert.equal(data.entries.filter(e=>e.url===key).length,1);
for(const [list,bytes] of [['entries','bytes'],['hdEntries','hdBytes']]){
  let total=0;
  for(const row of data[list]){
    const original=readFileSync(file(row.url));
    assert.equal(row.bytes,original.length,row.url);
    assert.equal(row.integrity,'sha256-'+hash(original,'base64'),row.url);
    if(files.has(row.url)){
      const replacement=Buffer.from(files.get(row.url));
      row.bytes=replacement.length;
      row.integrity='sha256-'+hash(replacement,'base64');
    }
    total+=row.bytes;
  }
  data[bytes]=total;
}
data.build=hash(JSON.stringify([data.entries,data.hdEntries]));
const next=JSON.stringify(data);
files.set(manifest,next);
files.set(worker,sw.replace(raw,()=>next));
for(const [name,content] of files)writeFileSync(file(name),content);
console.log('Auto Chess V4.22 ·',data.entries.length,'assets +',data.hdEntries.length,'HD ·',data.build);
