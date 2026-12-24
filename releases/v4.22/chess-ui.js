// Mobile presentation layer. Keep all original cells, drag sources and command bindings.
const somChessMobile = (() => {
  let open=true,roundKey='';
  const icons={
    team:'M9 12a4 4 0 1 0-.01 0M2 21v-2a7 6 0 0 1 14 0v2M16 5a4 4 0 0 1 0 7m2 2q4 1 4 7',
    hp:'M12 21C-9 7 6-1 12 6c6-7 21 1 0 15Z',
    rank:'M3 20h18M5 16V9h4v7m1 0V4h4v12m1 0v-5h4v5',
    shop:'M3 9l2-6h14l2 6q-3 5-6 0-3 5-6 0-3 5-6 0ZM5 13v8h14v-8m-9 8v-6h4v6',
    bonds:'M12 2l8 5v10l-8 5-8-5V7L12 2Zm0 6 4 4-4 4-4-4Z',
    gold:'M12 2 22 12 12 22 2 12Z M12 8l4 4-4 4-4-4Z',
    reload:'M20 10a8 8 0 1 0-2 8M20 4v6h-6',
    lock:'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3m-4 5v2',
    unlock:'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8-1m-4 9v2',
    swords:'M4 3l4 1 12 15-1 1L4 7 4 3Zm12 17 5-5M13 8l3-4 4-1-1 4-4 4m-6 3-5 6m-1-5 6 6'
  };
  const icon=name=>`<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[name]}"/></svg>`;
  function control(parent,name,content,action,label){
    const el=document.createElement('button');
    el.className='ac-pocket ac-'+name;
    el.type='button';
    el.innerHTML=content;
    if(label)el.setAttribute('aria-label',label);
    el.addEventListener('click',action);
    parent.append(el);
    return el;
  }
  return function mount(root,run,opponent,xp,traits,counts,selected,elements,jobs){
    const main=root.querySelector('[data-screen="chess"] .main');
    if(!main)return;
    const q=s=>main.querySelector(s);
    const match=q('.chess-match'),shop=q('.shop-row'),hud=q('.chess-hud');
    if(!shop||!match||!hud)return;
    main.setAttribute('data-pocket','');
    const key=run.seed+'/'+run.round;
    if(key!==roundKey){open=true;roundKey=key;}
    if(selected)open=false;
    const controls=q('.chess-controls');
    const proxy=selector=>()=>{if(!match.hasAttribute('data-live-phase'))q(selector)?.click();};
    const capacity=control(main,'capacity',icon('team')+run.board.length+'/'+run.level,
      proxy('[data-chess-tactics]'),'Đội hình '+run.board.length+'/'+run.level+' · Gợi ý xếp đội');
    if(!q('[data-chess-tactics]'))capacity.disabled=true;
    const empty=q('.chess-item-empty');
    const rival=opponent?.neutral?opponent.name:opponent?'Đối thủ '+opponent.id+' · '+opponent.hp+' HP':'';
    if(empty){
      const caption=document.createElement('span');
      caption.className='ac-pocket ac-caption';
      caption.textContent=rival;
      empty.after(caption);
    }
    const belt=q('.chess-item-belt');
    if(belt&&belt.children.length>2){
      // Keep later loot reachable without relying on swiping a drag source.
      const items=Array.from(belt.children);
      let first=Math.max(0,items.findIndex(item=>item.getAttribute('aria-pressed')==='true'));
      first-=first%2;
      function page(){
        items.forEach((el,i)=>el.classList.toggle('ac-parked',i<first||i>first+1));
        cycle.textContent=(1+first/2)+'/'+Math.ceil(items.length/2)+' ›';
        cycle.setAttribute('aria-label','Linh kiện tiếp theo. Trang '+(1+first/2)+' trên '+Math.ceil(items.length/2));
      }
      const cycle=control(belt,'cycle','',()=>{first=first+2>=items.length?0:first+2;page();});
      page();
    }
    const hp=hud.children[1],gold=hud.children[3];
    hp.insertAdjacentHTML('afterbegin',icon('hp'));
    hp.style.setProperty('--hp',Math.min(100,Math.max(0,run.hp))+'%');
    const round=hud.children[0];
    round.title=opponent?.neutral?opponent.name:opponent?'Đối thủ '+opponent.id:'';
    if(q('[data-market]'))control(gold,'interest','',proxy('[data-market]'),'Tính lãi và tư vấn mua quân');
    const xpButton=q('[data-chess-xp]');
    xpButton.style.setProperty('--xp',(xp?Math.min(100,100*run.experience/xp):100)+'%');
    xpButton.insertAdjacentHTML('beforeend',`<span class="ac-pocket ac-level">Cấp ${run.level} <small>${xp?run.experience+'/'+xp:'MAX'}</small></span>`);
    const actionLabels=[
      ['refresh',icon('reload')+'Đổi · 2'],
      ['xp',run.lobby?'+4 XP · 4':'Lên cấp · 4'],
      ['lock',icon(run.shopLocked?'lock':'unlock')+(run.shopLocked?'Mở khóa':'Khóa')],
      ['fight',icon('swords')+'Đấu'],
      ['bench','Rút quân'],['sell','Bán quân']
    ];
    for(const [key,text] of actionLabels){
      const el=q('[data-chess-'+key+']');
      if(!el)continue;
      const title=el.firstChild.textContent;
      const label=document.createElement('span');
      label.className='ac-label';
      label.textContent=title;el.firstChild.replaceWith(label);
      el.insertAdjacentHTML('beforeend','<span class="ac-pocket ac-short">'+text+'</span>');
      el.setAttribute('aria-label',title.replace('◈','vàng'));
    }
    const versus=document.createElement('span');
    versus.className='ac-pocket ac-versus';versus.textContent=rival;
    q('.shop-heading').prepend(versus);
    const market=control(controls,'market',icon('shop')+'<span></span>',()=>{open=!open;sync();});
    shop.id='ac-offers';
    market.setAttribute('aria-controls',shop.id);
    function sync(){
      match.dataset.market=open?'open':'closed';
      market.setAttribute('aria-expanded',String(open));
      market.querySelector('span').textContent=open?'Thu chợ':'Mở chợ';
    }
    sync();
    for(const card of shop.querySelectorAll('[data-buy]')){
      const unit=run.shop[Number(card.dataset.buy)];
      if(!unit)continue;
      card.dataset.cost=unit.cost;
      const line=card.querySelector('.card-copy small');
      line.className='ac-tags';
      line.replaceChildren();
      const tags=[
        [unit.element,elements[unit.element],{fire:'✹',water:'◈',wood:'❧',light:'✦',shadow:'☾'}],
        [unit.job,jobs[unit.job],{fighter:'⚔',guardian:'⬡',support:'✚',ranged:'➶',mage:'✧',assassin:'☽'}]
      ];
      for(const [id,name,icons] of tags){
        if(!id)continue;
        const tag=document.createElement('span');
        const symbol=document.createElement('i');
        symbol.textContent=icons[id]||'◆';
        tag.append(symbol,name||id);
        if(traits.some(([key])=>key===id)&&counts.get(id)>=2)tag.className='active';
        line.append(tag);
      }
      const owned=[...run.board,...run.bench].filter(member=>member.id===unit.id&&member.star===1).length;
      if(owned){
        const badge=document.createElement('span');
        badge.className='ac-copies';
        badge.textContent=owned===2?'↑ 2★':owned+'/3';
        card.append(badge);
      }
      card.setAttribute('aria-label',card.getAttribute('aria-label')+' · Nghề '+(jobs[unit.job]||unit.job)+
        ' · Đang có '+owned+'/3 quân một sao');
    }
    const bonds=control(controls,'bonds',icon('bonds')+'<b>Hiệp lực</b>',proxy('[data-chess-synergy]'));
    const rows=traits.filter(([id])=>counts.get(id)>0).sort(([a],[b])=>counts.get(b)-counts.get(a));
    for(const [id,trait] of rows.slice(0,3)){
      const line=document.createElement('span');
      line.textContent=trait.name+' '+Math.min(counts.get(id),2)+'/2';
      line.className=counts.get(id)>=2?'active':'';
      bonds.append(line);
    }
    const rank=control(controls,'rank',icon('rank')+'<b>Xếp hạng</b>',proxy('[data-chess-standings]'),'Bảng xếp hạng và do thám');
    const leaders=[{id:0,hp:run.hp},...run.opponents].sort((a,b)=>b.hp-a.hp||a.id-b.id);
    for(const player of leaders.slice(0,4)){
      const line=document.createElement('span');
      if(!player.id)line.className='own';
      else if(!opponent?.neutral&&player.id===opponent?.id)line.className='rival';
      line.style.setProperty('--hp',Math.min(100,Math.max(0,player.hp))+'%');
      line.textContent=player.id?'Bot '+player.id:'Bạn';
      const score=document.createElement('strong');score.textContent=String(player.hp);
      line.append(score);rank.append(line);
    }
    if(q('[data-chess-inspect]'))control(controls,'inspect','Chi tiết',proxy('[data-chess-inspect]'));
    const clock=q('[data-chess-clock]');
    if(clock){
      const timer=()=>hud.style.setProperty('--seconds',clock.hasAttribute('data-chess-clock')&&/ s$/.test(clock.textContent)?Math.max(0,Math.min(100,run.preparationSeconds*100/30))+'%':'100%');
      timer();
      // The game owns the clock. No second countdown or timer that survives a render.
      new MutationObserver(timer).observe(clock,{childList:true});
    }
  };
})();
