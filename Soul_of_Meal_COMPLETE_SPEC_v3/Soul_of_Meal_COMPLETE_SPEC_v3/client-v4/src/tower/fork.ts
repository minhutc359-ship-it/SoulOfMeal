import { icon } from '../village/art.ts';
import { landscape } from './view.ts';
import { pages } from './memories.ts';
import { DETOURS, GENERATOR, TYPES, detourFor, generateFloor, layoutNames } from './world.ts';

export function pathChoice(seed:number,floor:number) {
  const side=detourFor(floor);
  if(!side) return '';
  const routes=[null,side].map(path=>{
    const m=generateFloor(seed,floor,false,GENERATOR,path??undefined);
    const detail=path ? DETOURS[path] : null;
    const main=m.landmarks.some(n=>n.type==='echo')?'Ghép hai mảnh trên cầu cao để nhận thêm trang bị.':
      m.type==='elite'?'Hạ tinh anh mang khiên ở đầu đường.':
      m.type==='rest'?'Hồi đầy HP và Mana, nấu món trước trận boss.':
      m.type==='shrine'?'Đến đàn nhận 1 điểm Linh Ấn và hồi tối đa 20 HP.':'Một chặng an toàn để đổi vật phẩm.';
    const boon=path==='moon'?'Khiên 30% HP trong 25 giây đầu trận boss.':path==='lantern'?'+15% sát thương lên boss.':'';
    const facts=[m.route.length+' đảo',m.encounters.length+' địch',m.hazards.length+' bẫy'];
    return `<button type="button" data-path="${path??'main'}">
      <span class="fork-art" style="background-image:url('${landscape(m)}')">
        <small>${path==='moon'?'Nhánh khám phá':path==='lantern'?'Nhánh thử thách':'Đường chính'}</small>
        <strong>${detail?.name??m.name}</strong>
      </span>
      <span class="fork-brief"><b>${TYPES[m.type]}</b>
        <small>${layoutNames[m.layout]} · ${facts.join(' · ')}</small>
        <span>${icon(path==='moon'?'essence':path?'relic':m.type==='elite'?'Hạ tinh anh mang khiên ở đầu đường.':
      m.type==='rest'?'Hồi đầy HP và Mana, nấu món trước trận boss.':
      m.type==='shrine'?'amulet':'box')}${detail?.desc??main}</span>
        ${boon?'<small>Ghép đủ thay phúc cũ · '+boon+'</small>':''}
      </span></button>`;
  });
  return `<div class="tower-fork">${routes.join('')}</div><p class="fork-note">Hai lối gặp lại ở tầng ${floor+1}. Chọn một lối để qua cổng.</p>`;
}

export function album(known:string[]) {
  const unlocked=pages.filter(p=>known.includes(p.id));
  return `<section class="tower-album">
    <strong>Chiếc bát mất tên · ${unlocked.length}/${pages.length} trang</strong>
    <p>Trong Hành trình, ghép hai mảnh trên cùng tầng. Cứ hai tầng đầu truyện có một trang chung. Sau tầng 10, mỗi vùng có một trang.</p>
    <div>${icon('moon_broth')}${unlocked.length>=3?'Đã gửi Cá nguyệt và Hạt sen vào túi để nấu Canh nguyệt sen.':'Tìm thêm '+(3-unlocked.length)+' trang khác nhau để nhận Cá nguyệt và Hạt sen.'}</div>
    ${unlocked.map(page=>`<details><summary>${page.title}</summary><p>${page.text}</p></details>`).join('')}
    </section>`;
}
