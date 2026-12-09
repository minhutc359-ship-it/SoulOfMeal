import { elementIcons } from '../adventure/art.ts';
import { ATTRIBUTES, AUDIO_GROUP, KEYSTONE_TEXT, LABELS, RUNES, SKILLS, runeIssue } from './progression.ts';
import type { Build, Element, Rune, Shape } from './progression.ts';
import { HZ } from './world.ts';
import blade from './art/ui/blade.webp';
import guard from './art/ui/guard.webp';
import crystal from './art/ui/crystal.webp';
import feather from './art/ui/feather.webp';
import keystone from './art/ui/keystone.webp';
import ascension from './art/ui/ascension.webp';

export const runeArt = { blade, guard, crystal, feather, keystone, ascension };
const branches = [
  {name:'Căn cơ',kinds:['stat']},
  {name:'Nội tại',kinds:['passive']},
  {name:'Kỹ năng',kinds:['skill']},
  {name:'Then chốt',kinds:['keystone']},
  {name:'Thức tỉnh',kinds:['ultimate','evolve']},
];
const status = (build: Build,node: Rune,floor: number) =>
  build.learned.includes(node.id)?'learned':runeIssue(build,node,floor)?'locked':'ready';
const attributes = {vitality:guard,force:blade,guard,focus:crystal,agility:feather,keen:ascension};
const passiveIcons = [ascension,crystal,guard,feather,guard,blade,keystone,crystal];
const skillIcons: Partial<Record<Shape,string>> = {line:blade, area:keystone, dash:feather, heal:ascension, shield:guard, field:crystal};
const passives = ['+14 điểm phần trăm sát thương chí mạng','+12% sức mạnh nguyên tố','+7 phòng thủ','+7 điểm phần trăm giảm hồi chiêu',
  '+0,3 HP mỗi giây','+2,5 điểm phần trăm tỷ lệ chí mạng','Hút máu thêm bằng 6% sát thương gây ra','+6 Mana tối đa'];

function runeIcon(node: Rune) {
  if (node.stat) return attributes[node.stat];
  const elementIcon=elementIcons[AUDIO_GROUP[node.element]];
  if (node.kind==='passive') return passiveIcons[node.index] ?? elementIcon;
  if (node.kind==='keystone') return [keystone,crystal,guard][node.index] ?? keystone;
  if (node.kind==='ultimate' || node.kind==='evolve') return ascension;
  const skill=node.skill?SKILLS[node.skill]:undefined;
  return skill?skillIcons[skill.shape] ?? elementIcon:elementIcon;
}

export function runeBoard(build: Build, floor: number, element: Element) {
  const nodes=Object.values(RUNES).filter(node=>node.element===element);
  return `<div class="tower-rune-layout"><div class="tower-rune-board" aria-label="Các nhánh Linh Ấn ${LABELS[element]}" data-element="${element}">
    <canvas class="tower-rune-links" aria-hidden="true"></canvas>
    ${branches.map(group=>`<section class="tower-rune-track"><h3>${group.name}</h3><div class="tower-rune-nodes">${nodes
      .filter(node=>group.kinds.includes(node.kind)).map(node=>{
        const state=status(build,node,floor);
        return `<button type="button" class="tower-rune-node" data-rune-node="${node.id}" data-rune-state="${state}" data-kind="${node.kind}"
          aria-label="${node.name} · tầng ${node.gate}" aria-pressed="false">
            <img src="${runeIcon(node)}" alt="" draggable="false"><small>${node.gate}</small></button>`;
      }).join('')}</div></section>`).join('')}
    </div><aside class="tower-rune-info" aria-label="Chi tiết Linh Ấn">
      <div id="tower-rune-detail"></div><div id="tower-demo" hidden></div>
    </aside></div>`;
}

export function runeDetails(node: Rune | undefined, build: Build, floor: number, safe: boolean) {
  if (!node) return `<h3>Mốc kỹ năng</h3><p>Rê chuột hoặc chạm vào biểu tượng để xem chi tiết.</p>
    <ol class="tower-rune-milestones">
      <li><b>3</b> Chọn hệ chính</li><li><b>5</b> Học kỹ năng đầu</li><li><b>10</b> Chọn điểm then chốt</li>
      <li><b>25</b> Chọn hệ phụ</li><li><b>30</b> Mở tuyệt kỹ</li><li><b>40</b> Tiến hóa kỹ năng</li>
    </ol>`;
  const reason=runeIssue(build,node,floor);
  const skill=node.skill?SKILLS[node.skill]:undefined;
  const equipped=skill && (build.skills.includes(skill.id) || build.ultimate===skill.id);
  const canEquip=skill && (node.kind==='skill' || node.kind==='ultimate') && build.learned.includes(node.id);
  return `<article data-learned="${build.learned.includes(node.id)}">
    <header class="tower-rune-detail-head"><img src="${runeIcon(node)}" alt=""><div>
      <h3>${node.name}</h3><small>${LABELS[node.element]} · Tầng ${node.gate} · ${node.cost} điểm</small></div></header>
    ${node.requires?`<p>Cần học <b>${RUNES[node.requires]?.name}</b> trước.</p>`:''}
    ${node.stat?`<p>+2 điểm ${ATTRIBUTES[node.stat]}.</p>`:''}
    ${node.kind==='passive'?`<p>${passives[node.index]}.</p>`:''}
    ${node.kind==='evolve'?'<p>Giữ nguyên ô kỹ năng hiện tại và tăng 42% sát thương của chiêu này.</p>':''}
    ${skill?`<p>${skill.description}</p><p class="tower-rune-meta">${skill.mana} Mana · ${(skill.cooldown/HZ).toFixed(1)} giây hồi</p>`:''}
    ${node.kind==='keystone'?`<p>${KEYSTONE_TEXT[node.element][node.index]}.</p>`:''}
    <div class="tower-dialog-actions">
      ${skill?`<button type="button" class="secondary" data-preview-skill="${skill.id}">Xem hoạt ảnh</button>`:''}
      <button type="button" data-rune="${node.id}" ${reason?'disabled':''}>${reason||'Học'}</button>
      ${canEquip?`<button type="button" class="secondary" data-equip-spell="${skill.id}" ${safe?'':'disabled'}>${safe?(equipped?'Gỡ khỏi thanh chiêu':'Trang bị'):'Đổi ở vùng an toàn'}</button>`:''}
    </div></article>`;
}

export function paintRuneLinks(board: HTMLElement, selected: string | undefined) {
  const canvas=board.querySelector<HTMLCanvasElement>('canvas')!;
  const bounds=board.getBoundingClientRect();
  const scale=Math.min(2,devicePixelRatio || 1);
  const width=Math.round(bounds.width*scale), height=Math.round(bounds.height*scale);
  if (!width || !height) return;
  if (canvas.width!==width || canvas.height!==height) {canvas.width=width;canvas.height=height;}
  const ctx=canvas.getContext('2d')!;
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,bounds.width,bounds.height);
  const traced=new Set<string>();
  for (let id=selected;id;id=RUNES[id]?.requires) traced.add(id);
  const all=new Map([...board.querySelectorAll<HTMLButtonElement>('[data-rune-node]')].map(button=>[button.dataset.runeNode!,button]));
  for (const [id,target] of all) {
    const parent=RUNES[id]?.requires;
    const source=parent?all.get(parent):undefined;
    target.setAttribute('aria-pressed',String(id===selected));
    target.dataset.onPath=String(traced.has(id));
    if (!source) continue;
    const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
    const x=a.left+a.width*.5-bounds.left,y=a.top+a.height*.5-bounds.top;
    const endX=b.left+b.width*.5-bounds.left,endY=b.top+b.height*.5-bounds.top;
    const active=traced.has(id) || target.dataset.runeState==='learned';
    ctx.strokeStyle=active?'#e9c16f':'#637063a8';
    ctx.lineWidth=active?2:1;
    ctx.beginPath();
    ctx.moveTo(x,y);
    const middle=(x+endX)*.5;
    ctx.bezierCurveTo(middle,y,middle,endY,endX,endY);
    ctx.stroke();
  }
}
