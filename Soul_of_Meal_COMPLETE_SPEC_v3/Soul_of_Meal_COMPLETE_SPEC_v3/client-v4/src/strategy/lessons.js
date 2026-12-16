import { createTcgMatch, tcgTableDeck, playTcgCard, strikeTcg, decideTcgTrap, passTcgPriority, tcgCanStrike } from '../../../client/src/modes/tcg.js';
import { TCG_TABLE_VERSION } from '../../../client/src/modes/tcgCards.js';

// No live match reference, saves, rewards or automatic bot decisions.
export function trainingTable(catalog, lesson) {
  const deck=tcgTableDeck(catalog);
  const table=createTcgMatch(catalog,deck,41,deck,'normal',TCG_TABLE_VERSION);
  Object.assign(table,{battleId:'practice_tcg',round:3,mulliganDone:true});
  const card=id=>({...catalog.cards.find(c=>c.card_id===id),instance_id:id});
  const unit=(id,lane)=>{const c=card(id);return {...c,current_def:c.max_def,lane,ready:true};};
  const [me,foe]=table.players;
  me.hand=[];foe.hand=[];
  if(lesson===1) {
    me.mana=me.maxMana=1;
    me.hand=['card_demo_01','card_hearth_pepper'].map(card);
    foe.hp=340;
  } else if(lesson===2) {
    me.hp=200;
    me.traps=[{card:card('card_trap_mirror'),token:1,setRound:2,setTurn:1,slot:0,faceDown:true}];
    foe.units=[unit('card_demo_02',0)];
    table.activePlayer=table.priority=1;
    return strikeTcg(table,1,foe.units[0].instance_id,'commander');
  } else {
    me.mana=me.maxMana=2;
    me.units=['card_demo_01','card_demo_02','card_demo_03'].map(unit);
    me.flavorElements=['fire','water'];
    me.hand=['card_demo_17','card_demo_12'].map(card);
    foe.hp=720;
  }
  return table;
}
export function practiceMove(table,id) {
  let m=table.phase==='trap_choice'?decideTcgTrap(table,0,id==='pass'?null:id)
    :id==='strike'?strikeTcg(table,0,table.players[0].units[0].instance_id,'commander')
    :playTcgCard(table,0,id,table.players[0].hand.find(c=>c.instance_id===id).type==='unit'?null:'commander');
  for(let i=0;i<10 && !m.result && (m.stack.length || m.phase==='reaction' || m.priority===1 && m.activePlayer===0);i++)
    m=passTcgPriority(m,m.priority);
  return m;
}
const lessons=[
  ['Đòn đánh đầu tiên','Địch còn 340 HP. Dùng 1 mana triệu hồi quân có Xung kích, rồi đánh ngay trong lượt.','Quân thường cần chờ lượt sau. Tiêu Tinh có Xung kích nên đánh được ngay.'],
  ['Bẫy cứu chủ soái','Lam Vũ sắp đánh 500 sát thương. Bạn còn 200 HP và một bẫy đã đặt từ lượt trước.','Gương Triều chặn đòn trực tiếp rồi phản sát thương. Giữ bẫy sẽ khiến chủ soái bị hạ.'],
  ['Hương Vị Bùng Nổ','Bạn có đủ ba Vị Linh Hỏa, Thủy, Mộc. Phép Hỏa và Thủy đã trúng trong lượt. Hãy hạ địch còn 720 HP.','Phép Mộc gây 530 sát thương và hoàn thành ba hệ. Combo gây thêm 200 lên chủ soái và 350 lên mỗi quân địch.'],
];
export function lessonsDialog(openDialog,catalog,art) {
  const d=openDialog('Tập đấu thẻ','<section class="practice-table"></section>');
  const root=d.querySelector('.practice-table');
  let lesson=1,table;
  function start(n){lesson=n;table=trainingTable(catalog,n);paint(false);}
  function paint(played) {
    const [title,goal,explain]=lessons[lesson-1], [me,foe]=table.players;
    const strike=!table.result && lesson===1 && me.units.length && tcgCanStrike(table,0,me.units[0]);
    const done=played&&!strike;
    const won=done && (lesson===2?me.hp>0:foe.hp===0);
    root.innerHTML=`<nav>${lessons.map(([name],i)=>`<button class="button light" data-lesson="${i+1}" aria-pressed="${lesson===i+1}">${i+1} · ${name}</button>`).join('')}</nav>
      <p>${goal}</p><div class="practice-meter">Bạn · ${me.hp} HP · ${me.mana} mana <strong>Địch · ${foe.hp} HP</strong></div>
      <div class="practice-cards"></div><p role="status">${done?(won?'Đạt! ':'Thử lại nhé. ')+explain:strike?'Tiêu Tinh sẵn sàng. Chọn đòn đánh vào chủ soái.':'Chọn một lá để xử lý tình huống.'}</p>
      <footer><button class="button light" data-lesson="${lesson}">Làm lại</button>${won && lesson<3?`<button class="button" data-lesson="${lesson+1}">Bài tiếp theo</button>`:''}
      <small>Bàn tập riêng · Ván đang chơi được giữ nguyên</small></footer>`;
    for(const c of strike?me.units:me.traps.map(t=>t.card).concat(me.hand,me.units)){
      const btn=document.createElement('button');
      const img=new Image();img.alt='';img.src=art(c);
      const label=document.createElement('span');
      const onTable=me.units.includes(c);
      label.textContent=strike?'Đánh chủ soái':c.display_name+' · '+(onTable?'Trên sân':c.type==='trap'?'Lật bẫy':c.type==='unit'?c.atk+' ATK'+(c.keywords?.includes('haste')?' · Xung kích':''):c.effect.value+' · '+(c.element==='wood'?'Mộc':'Hỏa'));
      btn.append(img,label);
      btn.dataset.move=strike?'strike':c.instance_id;btn.disabled=done||!!(onTable&&!strike);
      root.querySelector('.practice-cards').append(btn);
    }
    if(lesson===2 && !done) root.querySelector('.practice-cards').insertAdjacentHTML('beforeend','<button data-move="pass">Giữ bẫy</button>');
  }
  root.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn||btn.disabled)return;
    if(btn.dataset.lesson) start(Number(btn.dataset.lesson));
    if(btn.dataset.move){table=practiceMove(table,btn.dataset.move);paint(true);}
  };
  start(1);
}
