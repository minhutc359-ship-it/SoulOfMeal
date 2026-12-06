import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const load = name => JSON.parse(readFileSync(new URL('../../docs/v4/' + name, import.meta.url), 'utf8'));
const {tickets} = load('backlog.json');
const {effects, count, upstreamCommit} = load('pixelfx-usage-map.json');
assert.equal(tickets.length,52);
const byId = new Map(tickets.map(t=>[t.id,t]));
assert.equal(byId.size,tickets.length,'duplicate ticket');
const active=new Set(), visited=new Set();
function visit(id) {
  assert.ok(byId.has(id),'unknown dependency: '+id);
  assert.ok(!active.has(id),'dependency cycle: '+id);
  if(visited.has(id))return;
  active.add(id);
  for(const dep of byId.get(id).dependsOn)visit(dep);
  active.delete(id);visited.add(id);
}
for(const t of tickets) {
  assert.ok(t.acceptance && t.implementation && Array.isArray(t.evidence));
  if(t.status==='DONE') {
    assert.ok(t.evidence.length,'missing evidence: '+t.id);
    for(const dep of t.dependsOn)assert.equal(byId.get(dep)?.status,'DONE','unfinished dependency: '+dep);
  }
  visit(t.id);
}
assert.equal(upstreamCommit,'5294518ce7c72e48b6100a744596e0acf57f2826');
assert.equal(count,244);assert.equal(effects.length,count);
assert.equal(new Set(effects.map(e=>e.id)).size,count);
assert.equal(new Set(effects.map(e=>e.category)).size,21);
for(const e of effects) {
  assert.ok(e.id.startsWith(e.category+'/'),'category mismatch: '+e.id);
  assert.ok(byId.has(e.registryTicket)&&byId.has(e.reviewTicket),'unknown effect ticket: '+e.id);
  assert.ok(e.proposedUse&&e.strategy,'missing usage: '+e.id);
}
console.log('V4 plan valid: 52 tickets, 244 effects, 21 categories, no dependency cycles.');
