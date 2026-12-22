import {letter,postAction} from './post.ts';
import {counts} from './orders.ts';
import {count,region,remember,signs,nearest,districts} from './roads.ts';
import type {Roads,Place} from './roads.ts';
import type {TowerBattle} from './combat.ts';
import {ITEMS} from './progression.ts';

export const thread=[
  ['Chiếc bát không bóng','Gặp Lilia tại tầng 1 hoặc Làng Ẩm Thực.','town','lilia'],
  ['Dấu men xanh','Tìm ba mảnh sứ trên người nhóm trộm trong Rừng Hạt Dẻ.','grove','hunt'],
  ['Người giấu gạo','Quay về lối vào rừng, đưa mảnh sứ cho Diệp Nhi.','grove','leaf'],
  ['Tiếng trà reo','Nhảy lên các gác trà. Gõ theo thứ tự Gió → Mây → Trăng.','tea','bell'],
  ['Đò không người lái','Kể cho Lam Vũ ở đầu bến nghe tiếng chuông.','port','boat'],
  ['Đừng để tắt lửa','Nhận lửa từ Lam Vũ. Chạy tới bếp bên kia cầu trong 36 giây, tránh rơi xuống vực.','port','flame'],
  ['Nợ một bữa cơm','Đến Lò Than Đỏ tìm Nanh Lửa. Nhảy tránh chấn động khi vòng khép lại.','forge','hunt'],
  ['Mùa đông của Tam Vĩ','Hạ Tam Vĩ hoặc dâng ba Ngọc sương tại bàn tế ở đầu Đền Hồ Tuyết.','snow','peace'],
  ['Chỗ trống bên bếp','Về Làng Ẩm Thực kể sự thật cho Lilia.','town','lilia'],
  ['Bếp sáng đèn','Quán đã đón lại vị khách cũ. Hoàn thành các việc phụ hoặc tiếp tục lên Tháp.','town','done'],
] as const;
export const bells=['Gió','Mây','Trăng'];
export function tracker(b:TowerBattle){
  const r=b.roads!,z=region(r);
  const [title,line,goal,key]=r.step!==9 ? thread[r.step]! : r.hearth ? ['Lửa làng đã về','Lửa bếp sẽ hồi thêm 12 HP và 8 Mana mỗi khi lên tầng.','town','done'] as const :
    !r.archive ? ['Trang cuối của Dạ Vũ','Tìm trang sổ trên gác cao tầng 2, 4 và 7 của Tháp. Ghép sổ ở làng.','town','scribe'] as const :
    ['Bữa cháo đoàn viên','Nấu Cháo hạt sen. Để món trong túi và gặp Lilia ở làng.','town','lilia'] as const;
  const wanted=r.step===3?'bell'+[1,0,2][r.bells]:r.step===5&&!r.flame?'boat':key;
  const token=r.step>=8 && z!=='town'?undefined:signs(b).find(t=>t.key===wanted);
  const enemy=b.activeEnemies.filter(e=>e.hp>0 && !e.id.startsWith('summon')).sort((a,c)=>Math.abs(a.x-b.hero.x)-Math.abs(c.x-b.hero.x))[0];
  const target=token??(z===goal && r.step!==9?enemy:undefined);
  const delta=target?target.x-b.hero.x:0;
  const direction=target?(Math.abs(delta)>46?(delta>0?'→ ':'← ')+Math.ceil(Math.abs(delta)/10)+' m':target.y<b.hero.y-36?'↑ Nhảy':target.y>b.hero.y+36?'↓ Xuống':token?'Tương tác':'Đánh'):'';
  const subtitle=r.step===9&&!r.archive?r.pages.length+'/3 trang':r.step===1?count(r,'grove')+'/3 mảnh':r.step===3?'Gõ '+bells[r.bells]:r.step===5&&r.flame?Math.ceil((r.flame-b.tick)/60)+' giây':r.step===7?'Ngọc '+r.pearls.length+'/3':'';
  const local=z===goal||!!token;
  return {title,line,goal,key:wanted,direction,subtitle,local,label:[local?token?.title??title:districts[goal].name,subtitle,local?direction:''].filter(Boolean).join(' · ')};
}
export type Speech={line:string;choices:[string,string][]};
export function speak(b:TowerBattle,key:string):Speech{
  const r=b.roads!,s=r.step;
  const say=(line:string,...choices:[string,string][])=>({line,choices});
  const n=letter(r);
  if(n && r.mail?.carrying && n.place===r.here && key===n.key)
    return say(n.line+' Chọn quà mỗi khi né được sóng chuông của thủ lĩnh.', ['send-guard','Bùa hộ thân · +5 khiên'],['send-focus','Trà tĩnh tâm · +4 Mana']);
  if(key==='lilia'){
    if(s===0)return say('Đêm Thất Vị, lửa trên Tháp tắt dần. Đến sáng thì bát trong làng bắt đầu mất bóng. Cậu thử soi vào chiếc bát này xem. Mọi người đều thấy bóng mình, trừ bà bán trà. Tối qua lũ sóc tha ba mảnh men của bà lên rừng. Cậu tìm giúp tớ nhé?', ['start','Nhận việc · Dấu men xanh']);
    if(s===8&&r.here!=='town')return say('Bà bán trà đang đợi cả hai chúng ta ở Làng Ẩm Thực. Về đó dọn bữa với tớ nhé.');
    if(s===8&&r.here==='town')return say(r.freed?'Tam Vĩ đã trả bóng cho bà. Nhìn kìa, nó đang đợi ngoài cửa. Cậu kê thêm một ghế nhé?':'Trong đáy bát có một cái tên. Bà bán trà từng dành cả mùa đông nuôi con cáo ấy. Ta sẽ mời cả hai cùng về.', ['finish','Dọn bữa · Linh vật và 2 Linh Ấn']);
    if(s===1&&r.here==='town')return say('Có hành lá và nấm hương thì nấu được Canh nấm hành. Cất vào túi rồi gói lên Tháp, cậu sẽ đỡ đau khi trúng đòn. Lối vào Rừng Hạt Dẻ ở bên phải vườn nhà Dạ Vũ.');
    if(s===9&&r.here!=='town')return say('Về làng gặp Dạ Vũ. Chiếc bát đang đợi một cái tên cuối cùng.');
    if(s===9&&r.archive&&!r.hearth)return say('Ba trang sổ ghép thành một công thức! Bà bán trà từng nấu cháo cho những người gác Tháp. Lấy một gạo đỏ và một hạt sen ở túi, nấu một bát rồi đem lại đây. Đừng gói phần này mang đi nhé.');
    if(s===9&&r.hearth)return say('Tên từng người gác Tháp đã hiện lại trên thành bát. Từ giờ, mỗi lần lên tầng cậu sẽ hồi thêm 12 HP và 8 Mana.');
    if(s===9)return say((r.freed?'Tam Vĩ cuộn đuôi ngủ dưới bếp. Lần đầu tiên cả hai chiếc bóng đều in lên bát.':'Bà bán trà trở về. Mỗi tối bà lại đặt một bát đầy ở bậc cửa, chờ dấu chân trên tuyết.')+' Dạ Vũ nói còn thiếu ba trang sổ trên Tháp. Biết đâu trong đó có ghi món bà thích?');
    return say(thread[s]![1]);
  }
  if(key==='leaf')return s===2?say('Sóc chỉ nhặt mảnh bát để lót ổ. Vết răng trên men là của cáo. Ba tiếng chuông ở Trà Viện sẽ gọi được người lái đò. Nhớ gõ Gió, Mây, rồi Trăng. Mình sẽ dạy cậu Khinh công. Chọn một món mang theo nhé.', ['fire','Muối ớt · +1 lực'],['water','Trà gừng · +1 sinh lực']):say(s<2?'Theo dấu những bao hạt dẻ. Tìm đủ ba mảnh rồi quay lại gặp mình.':'Gió đẩy Mây đi, rồi Trăng mới hiện ra. Hãy tìm chuông trên các gác cao.');
  if(key==='boat')return s===4||s===5?say('Con đò này chở những người đã mất bóng. Ta nghe ba tiếng chuông rồi. Hãy đem than hồng tới bếp cuối cầu. Nếu trượt chân, quay lại lấy lửa khác.', ['light',r.flame?'Nhóm lại · 36 giây':'Nhận lửa · 36 giây']):say(s<4?'Chuông trên đồi chưa reo đủ ba lần. Chưa thể cho đò rời bến.':'Nanh Lửa biết tên người đã lấy bóng. Lúc hắn nâng dao đập đất, hãy nhảy lên.');
  if(key==='peace')return say('Ba giọt sương từ Rừng Hạt Dẻ, Trà Viện và Bến Đom Đóm sẽ soi lại hình bóng đã mất. Ngọc sương nằm trên gác cao. Đã tìm '+r.pearls.length+'/3.',...s===7&&r.pearls.length===3?[['free','Dâng ngọc · Giải lời nguyền'] as [string,string]]:[]);
  if(key==='scribe')return r.archive?say('Ba trang sổ đã về đúng chỗ. Từ nay không ai phải bỏ bữa vì lạc đường.'):say('Sổ đường núi bị gió xé. Ba trang mắc trên cao ở tầng 2, 4 và 7. Cậu có thể trở lại từng tầng từ bản đồ. Đã nhặt '+r.pages.length+'/3.',...r.pages.length===3?[['pages','Ghép sổ · +2 Linh Ấn'] as [string,string]]:[]);
  if(key==='cook'){
    const jobs:[string,string][]=[];
    if(!r.jobs.includes('tea')&&count(r,'tea')>=3)jobs.push(['tea','Trả việc đồi trà · +45 vàng']);
    if(!r.jobs.includes('port')&&count(r,'port')>=4)jobs.push(['port','Trả việc bến đò · +1 Linh Ấn']);
    return say(r.jobs.length===2?'Hàng đã về đủ. Cảm ơn cậu!':'Hộ tống các chuyến hàng bằng cách dọn sạch đường. Đồi trà '+count(r,'tea')+'/3, bến đò '+count(r,'port')+'/4. Xong việc quay lại đây nhận thưởng.',...jobs);
  }
  if(key==='guide')return say(r.here==='forge'?'Khi đất đỏ rực hãy nhảy khỏi mặt đất. Đợt cuối chấn động dội lại lần hai.':'Băng mọc dưới chân rồi nở hai bên. Đứng vào khoảng trống hoặc quay về bàn tế để hóa giải.');
  if(key==='bed')return say('Nồi cháo vẫn nóng. Nghỉ một lát để hồi đầy HP và Mana.', ['rest','Ăn cháo và nghỉ chân']);
  return say(thread[s]![1]);
}
// Re-evaluate proximity and quest phase when confirming. No trust in dialog state.
export function act(b:TowerBattle,action=''){
  const r=b.roads,token=nearest(b);
  if(!r||!token||b.hero.hp<=0)return '';
  const k=token.key;
  if(action && !speak(b,k).choices.some(([id])=>id===action))return '';
  const result=postAction(b,k,action);
  if(result)return result;
  const gift=(id:string)=>b.give(id)?ITEMS[id]!.name:'Quy đổi đồ thành vàng';
  if(k==='bloom'&&!b.state.opened.includes('bloom')&&r.here===null&&b.map.gallery){
    b.state.opened.push('bloom');
    (r.work??=counts()).flower++;
    b.build.ingredients+=2;
    return 'Hái Sen Huyết · +2 nguyên liệu. Mở Bảng việc để nhận thưởng.';
  }
  if((k==='windW'||k==='windE')&&b.map.gallery){
    if(!b.hero.grounded||b.hero.cast)return 'Đáp xuống cạnh trụ trước khi lên gác.';
    const path=k==='windW'?b.map.gallery.left:b.map.gallery.right;
    const top=b.map.surfaces.find(s=>s.id===path.at(-1))!;
    Object.assign(b.hero,{x:top.x+top.width*.5,y:top.y,vx:0,vy:0,grounded:top.id,jumps:0,dashEnd:0});
    return b.map.gallery.title+' · Hái Sen Huyết, tìm cổng trên cao hoặc thả xuống đường dưới.';
  }
  if(action==='rest'){b.hero.hp=b.stats.hp;b.hero.mana=b.stats.mana;return 'Đã hồi đầy HP và Mana.';}
  if(action==='start'){r.step=1;remember(r,b);return 'Mở chiêu riêng của Vị Linh · Phím Q hoặc chạm chiêu. Ghé bếp nấu canh hoặc tới Rừng Hạt Dẻ.';}
  if(action==='fire'||action==='water'){
    r.step=3;r.choice=action;
    b.build.attributes[action==='fire'?'force':'vitality']++;b.refreshPower();
    return 'Đã học Khinh công! Nhảy hai lần hoặc né giữa không trung. Đến Trà Viện gõ chuông.';
  }
  if(k.startsWith('bell')){
    if(r.step!==3)return 'Ba chuông chờ lời nhắn của Diệp Nhi.';
    const match=token.title===bells[r.bells];
    r.bells=match?r.bells+1:0;
    if(r.bells===3){r.step=4;b.build.points++;return 'Có ánh đèn ở bến! +1 Linh Ấn. Hãy tìm Lam Vũ.';}
    return (match?'Đúng nhịp. ':'Sai nhịp. Bắt đầu lại. ')+'Tiếp theo · '+bells[r.bells];
  }
  if(action==='light'){r.step=5;r.flame=b.tick+2160;return 'Đem lửa sang bếp cuối cầu. Đừng rơi xuống nước!';}
  if(k==='flame'){
    if(r.step!==5||r.flame<=b.tick)return r.step>5?'Bếp đã sáng.':'Hãy lấy than hồng từ Lam Vũ.';
    r.step=6;r.flame=0;b.build.gold+=35;return 'Bếp sáng trở lại. +35 vàng. Đường vào Lò Than Đỏ đã mở.';
  }
  if(action==='free'){
    r.step=8;r.freed=true;r.dead.push('snow-2');b.state.enemies=b.enemies.filter(e=>e.type!=='boss');
    return 'Tam Vĩ cúi đầu, thả lại chiếc bóng. Về Làng Ẩm Thực.';
  }
  if(action==='finish'){r.step=9;b.build.points+=2;return 'Bữa cơm đủ người · +2 Linh Ấn · '+gift(r.freed?'relic.special.3.1':'relic.special.0.1');}
  if(k==='pearl'&&region(r)){r.pearls.push(region(r)!);return 'Ngọc sương '+r.pearls.length+'/3 · Dâng tại Đền Hồ Tuyết để cứu Tam Vĩ.';}
  if(k==='page'){r.pages.push(b.map.floor);return 'Trang sổ '+r.pages.length+'/3 · Mang về cho Dạ Vũ ở làng.';}
  if(action==='pages'){r.archive=true;b.build.points+=2;return 'Đã ghép Sổ đường núi · +2 Linh Ấn.';}
  if(action==='tea'||action==='port'){r.jobs.push(action);if(action==='tea')b.build.gold+=45;else b.build.points++;return action==='tea'?'+45 vàng':'+1 Linh Ấn';}
  return '';
}
