// Decisions use the local player's deck and the public board only.
export function deckAdvice(catalog, draft) {
  const selected = catalog.cards.filter(c=>draft[c.card_id]>0);
  const units = selected.filter(c=>c.type==='unit');
  const missing = selected.filter(c=>c.requires_character && !units.some(u=>u.character_id===c.requires_character));
  if (missing.length) return 'Thiếu Vị Linh thi triển · '+missing.map(c=>c.display_name).join(', ');
  const cheap = units.reduce((n,c)=>n+(c.cost===1?draft[c.card_id]:0),0);
  const total = selected.reduce((n,c)=>n+draft[c.card_id],0);
  if (!units.length || !cheap) return 'Thêm Vị Linh 1 mana để có thể triển khai ngay lượt đầu.';
  if (total!==24) return 'Còn thiếu '+(24-total)+' lá · '+cheap+' Vị Linh giá 1 mana.';
  const miss = [0,1,2,3].reduce((p,i)=>p*(24-cheap-i)/(24-i),1);
  return 'Cơ hội rút Vị Linh 1 mana trong 4 lá đầu · '+Math.round(100*(1-miss))+'%';
}

export function openingAdvice(hand) {
  const cheap = hand.some(card=>card.type==='unit' && card.cost<=2);
  return hand.filter(card=>card.cost>=4 || card.requires_character ||
    (!cheap && (card.type!=='unit' || card.cost>2)))
    .sort((a,b)=>b.cost-a.cost).slice(0,3).map(card=>card.instance_id);
}

export function combatTracker(combat) {
  const actors=new Map(combat.startActors.map(a=>[a.actorId,{...a,dealt:0,taken:0,skills:0}]));
  function record({source_id,target_id,payload,type,tick}) {
    const source=actors.get(source_id), target=actors.get(target_id);
    if (!source || !target || !payload) return 0;
    let hpLoss = 0;
    if (type==='ability' || payload.skill) source.skills++;
    if (type==='hit_resolved') {
      hpLoss=Math.max(0,target.hp-payload.hp);
      source.dealt+=hpLoss;
      target.taken+=hpLoss;
      if(target.hp>0 && !payload.hp && Number.isFinite(tick)) target.fellAt=tick;
    }
    if (Number.isFinite(payload.hp)) target.hp=payload.hp;
    return hpLoss;
  }
  return { record, summary: () => [...actors.values()].filter(a=>a.team==='player').sort((a,b)=>b.dealt-a.dealt) };
}

export function combatStats(combat) {
  if (!combat?.startActors || !combat.events) return [];
  const tracker=combatTracker(combat);
  for (const event of combat.events) tracker.record(event);
  return tracker.summary();
}

// Use the formation at lock-in, and exact simulation ticks, including skipped replays.
const backLine=unit=>['mage','support','ranged'].includes(unit.job);
export function roundAdvice(rows) {
  if(!rows.length)return '';
  const fallen=rows.filter(u=>Number.isFinite(u.fellAt)).sort((a,b)=>a.fellAt-b.fellAt);
  const first=fallen[0];
  const name=u=>u.display_name??u.id;
  if(first){
    const line=name(first)+' gục đầu tiên ở giây '+(first.fellAt/30).toFixed(1).replace('.',',')+'. ';
    if(backLine(first))return line+'Thử đặt ở hàng sau, lệch cánh đối thủ đang tập trung.';
    if(!first.skills)return line+'Chưa kịp dùng kỹ năng. Thử ghép đồ phòng thủ hoặc chia sát thương cho hai quân trước.';
    return line+'Đã dùng '+first.skills+' kỹ năng, nhận '+first.taken+' sát thương.';
  }
  const lead=rows[0];
  const total=rows.reduce((s,u)=>s+u.dealt,0);
  return total?'Cả đội trụ vững. '+name(lead)+' gây '+Math.round(100*lead.dealt/total)+'% sát thương.':'Chưa gây sát thương lên HP đối thủ.';
}
export function planAdvice(run) {
  const {board,bench,shop,gold,level,economy}=run;
  const owned=[...board,...bench];
  const interval=economy?.interest_gold_interval??10;
  const cap=economy?.interest_cap??5;
  const interest=n=>Math.min(cap,Math.floor(n/interval));
  const merge=shop.find(u=>u && u.cost<=gold && owned.filter(v=>v.id===u.id && v.star===1).length===2);
  const exposed=board.find(u=>backLine(u) && board.some(v=>!backLine(v) && v.y<u.y));
  const link=shop.find(u=>u&&u.cost<=gold && !board.some(v=>v.id===u.id) &&
    ['fire','wood','light','guardian','support'].some(id=>(u.element===id||u.job===id) &&
      new Set(board.filter(v=>v.element===id||v.job===id).map(v=>v.id)).size===1));
  const tip=merge?'Mua '+merge.display_name+' để ghép 2 sao.':
    board.length<level && bench.length?'Đưa quân dự bị ra sân. Còn '+(level-board.length)+' chỗ.':
    exposed?'Kéo '+exposed.display_name+' về sau tuyến cận chiến.':
    link?'Thêm '+link.display_name+' vào đội để mở hiệp lực.':
    board.length<level?'Mua quân và kéo vào ô trống phía bạn.':'Do thám trước khi đổi vị trí chủ lực.';
  return tip+' Lãi hiện tại +'+interest(gold)+(interest(gold)<cap?' · Mốc kế '+(interest(gold)+1)*interval+' vàng.': ' · Đã tối đa.');
}
