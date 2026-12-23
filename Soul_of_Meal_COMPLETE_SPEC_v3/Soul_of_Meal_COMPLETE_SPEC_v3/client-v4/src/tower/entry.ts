import {claimStone,inlay,isGem,isRoom,roomLine,unlocked} from './vault.ts';
import type {Room} from './vault.ts';
import {crossVault} from './save.ts';
import {galleryHint} from './pass.ts';
import {orderBoard} from './order-board.ts';
import {claimOrder} from './save.ts';
import {camps,canHunt} from './orders.ts';
import {price,forge,sell} from './forge.ts';
import {roadBook,conversation,indicator,hereName,destination} from './road-book.ts';
import {act,tracker} from './errands.ts';
import {exitRoad,lockReason,nearest,place,remember,travelIssue,region,signs} from './roads.ts';
import type {Stop} from './roads.ts';
import {house,houses,villageStep} from './hometown.ts';
import type {House} from './hometown.ts';
import type {Token} from './roads.ts';
import {getSave} from '../adventure/progress.ts';
import {leaveHouse,serveHearth,travel} from './save.ts';
import mapThumb from './art/roads/chart.webp';
import { seals, validSeal, matchingGear, sceneFor, chapterClear } from './first-feast.ts';
import type { Seal } from './first-feast.ts';
import reunion from './art/reunion.webp';
import './chapter.css';
import { pathChoice, album } from './fork.ts';
import { paperDoll, enableDrop } from './equipment.ts';
import { directions, echoCount, recoveredLine, trail } from './trail.ts';
import { plannedSupper, provisionsText, validParcel } from '../village/supper.ts';
import { icon } from '../village/art.ts';
import { animateOverlay, fxOverlay } from '../fx/scene.js';
import { spriteActor } from '../fx/bridge.js';
import { ResultPause } from '../../../client/src/render/resultPause.js';
import { FixedClock } from '../core/clock.ts';
import { displayButton } from '../core/display.ts';
import { focusCue, musicScene, resumeMusic, setMusicSettings } from '../core/music.ts';
import type { SaveStore } from '../core/save.ts';
import { drawSprite, elementIcons, loadSprite, portraits } from '../adventure/art.ts';
import type { SpiritId } from '../adventure/content.ts';
import { bossName } from './combat.ts';
import type { TowerBattle } from './combat.ts';
import { mixerSettings, towerSound } from './audio.ts';
import { technique,ATTRIBUTES, ELEMENTS, ITEMS, LABELS, RARITIES, RELIC_TEXT, RECIPES, RUNES, SKILLS, SLOTS, experience, learn, loot, newBuild, offers } from './progression.ts';
import type { Attribute, Element as Affinity, Find, Slot } from './progression.ts';
import { battleFor, dailyKey, nextFloor, openRun, reachFloor, restoreCheckpoint, saveRun, towerStatus } from './save.ts';
import type { Mode, Run } from './save.ts';
import type { Detour, ChestKind, Landmark } from './world.ts';
import { finales,riverScene,fragments } from './river.ts';
import { HEROES, signature, towerSummons } from './heroes.ts';
import { DETOURS, GENERATOR, detourFor, HEIGHT, HZ, TYPES, WIDTH, chestNames, landmarkName, generateFloor, landmarkAction, layoutNames, objectNames } from './world.ts';
import { AUDIO_GROUP } from './progression.ts';
import { chapterEntry, towerJournal, letter, keepsakes, leavePromise } from './story.ts';
import { paintRuneLinks, runeArt, runeBoard, runeDetails } from './rune-screen.ts';
import { landscape, towerView, warmTowerArt } from './view.ts';
import cover from '../art/moon-tower.png';
import spirit from '../../../client/assets/original/items/flavor_seal.webp';
import './tower.css';

const MODES: Record<Mode, string> = { adventure:'Hành trình',hardcore:'Hardcore',daily:'Tháp hằng ngày' };
const hexSeed = (seed: number) => seed.toString(16).toUpperCase().padStart(8,'0');
const seconds = (n: number) => Math.max(0,Math.ceil(n/HZ));
const defaults = { left:'ArrowLeft', right:'ArrowRight', jump:'Space', attack:'KeyJ', dash:'KeyK', interact:'KeyE',stats:'KeyI',tree:'KeyB',
  slot0:'Digit1',slot1:'Digit2',slot2:'Digit3',slot3:'Digit4',ultimate:'KeyR' };
const names: Record<keyof typeof defaults,string> = {left:'Trái',right:'Phải',jump:'Nhảy',attack:'Đánh',dash:'Né',
  interact:'Tương tác',stats:'Chỉ số',tree:'Linh Ấn',slot0:'Kỹ năng 1',slot1:'Kỹ năng 2',slot2:'Kỹ năng 3',slot3:'Kỹ năng 4',ultimate:'Tuyệt kỹ' };
type Motion = -1|0|1;
type Panel = 'orders'|'roads'|'talk'|'seals'|'reunion'|'fork'|'trail'|'lobby'|'pause'|'stats'|'tree'|'gear'|'merchant'|'camp'|'options'|'journal'|'upgrade'|'defeat';
const number = new Intl.NumberFormat('vi-VN');

export function mountTower(host: HTMLElement, store: SaveStore, exit: () => void,
  music: { muted: () => boolean; toggle: () => void }, toBag?: () => void) {
  const owner = new AbortController();
  const { signal } = owner;
  const profile = store.inspect();
  let saved = 'save' in profile ? profile.save : undefined;
  const levels = mixerSettings(store);
  const reduced = saved?.settings.reducedMotion===true || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keys = {...defaults};
  try {
    const previous = JSON.parse(localStorage.getItem('soul-of-meal.tower.keys') ?? '{}');
    for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) {
      if (typeof previous[key]==='string' && /^(?:Key[A-Z]|Digit[0-9]|Arrow(?:Left|Right|Up|Down)|Space|ShiftLeft|ShiftRight)$/.test(previous[key])) keys[key]=previous[key];
    }
  } catch { /* Default bindings are available without device storage. */ }
  host.innerHTML = `
    <section class="tower" aria-label="Tháp Linh Hồn" style="--tower-cover:url('${cover}')">
      <div class="tower-cover" id="tower-lobby"></div>
      <dialog id="tower-letter" aria-labelledby="letter-title"></dialog>
      <div class="tower-field" id="tower-field" hidden>
        <canvas id="tower-canvas" width="${WIDTH}" height="${HEIGHT}" aria-label="Bản đồ Tháp Linh Hồn" tabindex="0"></canvas>
        <div class="tower-hud">
          <button type="button" class="tower-vitals" data-tower="stats" aria-label="Chỉ số nhân vật"><img id="tower-portrait" alt=""><span class="tower-vitals-bars">
            <strong id="tower-level"></strong>
            <meter id="tower-hp" min="0" value="0" max="100" aria-label="Sinh lực"></meter>
            <meter id="tower-mp" min="0" value="0" max="40" aria-label="Mana"></meter>
            <meter id="tower-xp" min="0" value="0" max="100" aria-label="Kinh nghiệm"></meter>
          </span><small class="tower-vitals-caption" aria-hidden="true">Chỉ số</small></button>
          <button type="button" class="tower-status" data-tower="trail" aria-label="Bản đồ tầng"><strong id="tower-floor"></strong><small id="tower-goal"></small><small id="tower-route"></small></button>
          <div class="tower-tools"><button type="button" class="tower-rune-shortcut" data-tower="tree" aria-label="Cây Linh Ấn">Linh Ấn <b id="tower-rune-points" hidden></b></button>${displayButton()}<button type="button" data-tower="plan" aria-label="Tạm dừng">Menu</button></div>
          <button type="button" id="tower-map" aria-label="Mở bản đồ nhỏ" data-tower="trail"><canvas width="450" height="105" aria-hidden="true"></canvas></button>
        </div>
        <button type="button" id="road-open" data-tower="roads" hidden><img src="${mapThumb}" alt=""><span>Địa đồ <small id="road-name"></small></span></button>
        <div id="village-path" hidden>
          <button data-walk="road">${icon('lotus_charm')}Lên Tháp</button>
          <button data-walk="kitchen">${icon('herb_broth')}Bếp</button>
          <button data-walk="garden">${icon('sprout')}Vườn</button>
          <button data-walk="bag">${icon('bag')}Túi</button>
          <button data-walk="fishing">${icon('river_carp')}Câu cá</button>
          <button data-walk="restaurant">${icon('ginger_rice')}Quán</button>
        </div>
        <div class="portrait-kit"><button type="button" data-tower="gear">${icon('bag')}Trang bị</button>
           <button type="button" data-tower="trail">${icon('lotus_charm')}Đường đi</button></div>
        <div class="tower-notice" id="tower-notice" role="status"></div>
        <aside class="tower-loot" id="tower-loot" hidden aria-label="Chiến lợi phẩm">
          <div role="status"><strong id="tower-loot-title"></strong><span id="tower-loot-detail"></span></div>
          <button type="button" class="secondary" data-tower="gear">Túi đồ</button>
        </aside>
        <div class="tower-controls">
          <div class="tower-stick" role="group" aria-label="Kéo ngang để di chuyển">
            <div class="tower-stick-face">
              <button type="button" class="tower-control" data-move="left" aria-label="Trái">‹</button>
              <span class="tower-thumb" aria-hidden="true"></span>
              <button type="button" class="tower-control" data-move="right" aria-label="Phải">›</button>
            </div>
          </div>
          <div class="tower-actions">
            <div id="tower-skills"></div>
            <button type="button" class="tower-control tower-interact" data-tower="interact" aria-label="Tương tác">Tương tác</button>
            <button type="button" class="tower-control" data-tower="dash" aria-label="Né">Né</button>
            <button type="button" class="tower-control tower-jump" data-tower="jump" aria-label="Nhảy"><span aria-hidden="true">↑</span>Nhảy</button>
            <button type="button" class="tower-control tower-attack" data-tower="attack" aria-label="Đánh"><img src="${runeArt.blade}" alt="">Đánh<b id="tower-chain" hidden aria-hidden="true"></b></button>
          </div>
        </div>
      </div>
      <dialog class="tower-dialog" id="tower-dialog" aria-labelledby="tower-dialog-title"></dialog>
    </section>`;
  const get = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>('#'+id)!;
  const lobby = get('tower-lobby'), field=get('tower-field'), note=get('tower-notice');
  const canvas = get<HTMLCanvasElement>('tower-canvas'), mapCanvas=get('tower-map').querySelector('canvas')!;
  const dialog=get<HTMLDialogElement>('tower-dialog');
  let delivered=false;
  let startingSeal:Seal='ward';
  const sealChoices=(current:Seal,locked=false)=>`<div class="seal-choices">${Object.entries(seals).map(([id,s])=>
    `<button class="secondary" data-seal="${id}" aria-pressed="${current===id}" ${locked?'disabled':''}>${icon(s.icon)}${s.name}</button>`).join('')}</div>`;
  let chosenItem='',slot:Slot|undefined,point='',pinned='';
  enableDrop(dialog,signal);
  const skills=get('tower-skills');
  const clock = new FixedClock(HZ);
  const held = new Set<string>();
  const pad = host.querySelector<HTMLElement>('.tower-stick')!;
  const attacks = new Set<number>();
  let steerTouch: {id:number;start:number;direction:Motion} | undefined;
  let lootTime = 0;
  let movementOrder: Motion = 0;
  let audio: ReturnType<typeof towerSound> | undefined;
  let view: Awaited<ReturnType<typeof towerView>> | undefined;
  let scene: AbortController | undefined;
  let demo: AbortController | undefined;
  let run: Run | undefined, battle: TowerBattle | undefined;
  let walkTo:Token|undefined;
  let inside:(()=>void)|undefined;
  let frame=0, previous=0, lastAutosave=0, lastHud=-1, hitStop=0, loading=false, practice=false;
  let mode: Mode='adventure', runeFilter: Affinity='fire', tab: Panel='lobby';
  let action = {jump:false,dash:false,attack:undefined as string|undefined};
  let ending = new ResultPause();
  let runePicked: string | undefined;
  let runeObserver: ResizeObserver | undefined;
  let saving: Promise<void> | null = null;
  let saveRequested=false;
  let changingBinding: keyof typeof defaults | null = null;
  let musicKey = '';
  let stopAuto = false;
  let tipTime = 0;
  let orderNotice='';

  function sound() { audio ??= towerSound(levels);return audio; }
  function say(message: string) {note.textContent=message;tipTime=performance.now()+4500;}
  function clear() {
    targetWalk();held.clear();attacks.clear();movementOrder=0;
    if (steerTouch && pad.hasPointerCapture(steerTouch.id)) pad.releasePointerCapture(steerTouch.id);
    steerTouch=undefined;pad.dataset.direction='0';
    action={jump:false,dash:false,attack:undefined};battle?.clearInput();
  }
  function findName(find: Find) {
    return chestNames[find.kind as ChestKind] ?? objectNames[find.kind as Landmark['type']];
  }
  function findSummary(find: Find) {
    const item=find.item ? ITEMS[find.item] : undefined;
    return [
      item && (find.traded ? item.name+' · đã đổi ra vàng' : item.name+' · +'+item.value+' '+ATTRIBUTES[item.stat]),
      find.gold && '+'+find.gold+' vàng',
      find.ingredients && '+'+find.ingredients+' nguyên liệu nấu món',
      find.hp && '+'+find.hp+' HP',find.mana && '+'+find.mana+' Mana',find.points && '+'+find.points+' điểm Linh Ấn',find.shield && '+'+find.shield+' hộ thuẫn',
    ].filter(Boolean).join(' · ') || (find.kind==='well' || find.kind==='rest' ? 'Sinh lực và Mana đã đầy.' : 'Đã nhận.');
  }
  function showFind(find: Find) {
    get('tower-loot-title').textContent=findName(find);
    get('tower-loot-detail').textContent=findSummary(find);
    get('tower-loot').hidden=false;
    lootTime=performance.now()+10500;
  }
  function changeMusic(key: 'forest'|'village'|'adventure_battle'|'epic_boss_battle') {
    if (key===musicKey) return;
    musicKey=key;
    musicScene(key,true);
  }
  const book = get<HTMLDialogElement>('tower-letter');
  let promise = letter(0, saved?.quest.towerPromise).selected;
  function readLetter(page?: number) {
    const story = letter(towerStatus(store).best, promise, promise ? page : 0);
    const speaker = ({ 'Hỏa Linh':'chr_bunbo_holinh','Bạch Ngọc':'chr_banhbao_bachngoc',
      'Diệp Nhi':'chr_goicuon_diepnhi','Lam Vũ':'chr_pho_lamvu','Dạ Vũ':'chr_caphe_davu' } as const)[story.speaker];
    book.innerHTML = `<header><small>THƯ NHÀ · ${story.page + 1} / 11</small>
        <button class="secondary" data-letter-close>Đóng</button></header>
      <h2 id="letter-title" tabindex="-1">${story.title}</h2>
      <div class="letter-voice"><img alt="" src="${portraits[speaker]}"><div><strong>${story.speaker}</strong>
        <p>${story.line}</p></div></div>
      ${promise ? `<div class="letter-reply"><strong>${keepsakes[promise]}</strong><p>${story.reply}</p></div>
        <div class="tower-dialog-actions">
          ${story.page ? `<button class="secondary" data-letter="${story.page-1}">Thư trước</button>` : ''}
          ${story.page < story.last ? `<button data-letter="${story.page+1}">Thư sau</button>` : ''}
        </div>` : `<p>Trước khi lên tháp, mình để lại gì cho người về muộn?</p>
        <div class="tower-dialog-actions"><button data-promise="bowl">${keepsakes.bowl}</button>
          <button data-promise="bell">${keepsakes.bell}</button></div>
        <p><small>Chọn một lần cho hồ sơ này. Lựa chọn sẽ thay đổi những lá thư sau.</small></p>`}
      <small role="status">${story.page===story.last && story.last<10 ? 'Thư tiếp theo mở khi vượt tầng '+(story.last+1)*10+'.' : ''}</small>`;
    if (!book.open) book.showModal();
    get('letter-title').focus();
  }
  function practiceMenu(){
    const best=towerStatus(store).best;
    book.innerHTML=`<header><small>Luyện tập</small><button class="secondary" data-letter-close>Đóng</button></header>
      <h2 id="letter-title" tabindex="-1">Thử Vị Linh</h2>
      <p>Chọn cả những Vị Linh chưa mở. Có sẵn một chiêu và tuyệt kỹ. Lượt thử không cấp thưởng hay thay đổi lượt leo.</p>
      <div class="practice-spirits">${HEROES.map(actor=>{
        const talent=signature(actor.id);
        return `<button data-trial="${actor.id}"><img alt="" src="${portraits[actor.id]}"><span><strong>${actor.name} · ${talent.name}</strong>
          <small>${talent.desc} · ${SKILLS[talent.ultimate]!.name}</small></span></button>`;
      }).join('')}</div>
      <p>Đòn thường thứ ba trúng địch kích hoạt nội tại. Hồi sau 6 giây. Dùng R hoặc chạm tuyệt kỹ.</p>
      <div class="tower-dialog-actions">${[10,20,30].filter(n=>best>=n).map(n=>`<button data-rematch="${n}">Đấu lại tầng ${n}</button>`).join('')}</div>`;
    book.showModal();get('letter-title').focus();
  }
  function showLobby() {
    tab='lobby';
    const record=towerStatus(store);
    field.hidden=true;
    lobby.hidden=false;
    const story=letter(record.best,promise);
    const recent=record.runs[mode];
    const snapshot=store.inspect();
    const current='save' in snapshot?snapshot.save:undefined;
    const recruits=towerSummons();
    const available=recent&&(mode!=='daily'||recent.day===dailyKey())?recent:undefined;
    lobby.innerHTML = `
      <div class="tower-lobby-inner">
        <div class="tower-lobby-head">
          <button type="button" class="secondary" data-tower="exit">Về sảnh</button>
          ${displayButton()}
        </div>
        <h1 tabindex="-1">Tháp Linh Hồn <br>Vô Tận</h1>
        <button class="tower-letter-open" data-letter="latest"><b>Thư nhà · ${promise ? story.title : 'Tro bếp còn ấm'}</b><span>Đọc thư</span></button>
        <div class="tower-chapter"><span>${record.best>=100?'Vô tận':'Chương '+(story.page+1)+' · '+story.title}</span>
          <span>Tầng ${record.best} / ${(Math.floor(record.best/10)+1)*10}</span></div>
        <progress aria-label="Đường tới boss" max="10" value="${record.best%10}"></progress>
        <div class="tower-records"><span>Kỷ lục <b>${record.best?number.format(record.best):'—'}</b></span>
          <span>Hardcore <b>${record.hardcore?number.format(record.hardcore):'—'}</b></span>
          ${record.mastery?`<span>Thông thạo <b>${record.mastery}</b></span>`:''}</div>
        <div class="tower-mode-pick" role="group" aria-label="Chế độ leo tháp">
          ${Object.entries(MODES).map(([id,name])=>`<button type="button" class="secondary" data-mode="${id}" aria-pressed="${id===mode}">${name}</button>`).join('')}
        </div>
        <small>${mode==='adventure'?'Bắt đầu ở Làng Ẩm Thực. Tìm Lilia, chuẩn bị bữa cơm rồi theo cổng tím lên Tháp.':mode==='hardcore'
          ?'Một mạng. Có thể tạm dừng và tiếp tục trên thiết bị này.':'Mọi người chơi cùng seed theo ngày. Kỷ lục lưu trên thiết bị.'}</small>
        <div class="tower-setup">
          ${mode!=='daily'?`<label>Vị Linh<select id="tower-hero-select">${HEROES.map(actor=>{
            const locked=actor.floor>record.best&&!recruits.includes(actor.id);
            return `<option value="${actor.id}" ${locked?'disabled':''}>${actor.name}${locked?' · Tầng '+actor.floor+' hoặc Gacha':''}</option>`;
          }).join('')}</select></label>
          <label>Seed chia sẻ <input id="tower-seed" maxlength="8" placeholder="Ngẫu nhiên" spellcheck="false" aria-label="Seed chia sẻ"></label>`:''}
        </div>
        ${mode==='adventure'&&current?`<div class="parcel-note">
          <button type="button" class="secondary" data-tower="bag">${icon('bag')}Túi làng</button>
          <div><b id="tower-loadout"></b>
          ${recent&&!recent.ended?'<small>Tiếp tục · '+(recent.build.supplies?.meal?
            'Đã dùng một món. Hộp mới sẽ dành cho lượt sau.':validParcel(current.quest.parcel)?
            'Nhận món đã gói. Ghé làng để đổi trang bị.':'Có thể nhận một món từ Túi làng.')+'</small>':''}</div>
        </div>`:''}
        ${mode==='adventure'?`<div class="seal-choice"><b>Dấu bếp · Lượt mới</b>${sealChoices(startingSeal)}
          <small aria-live="polite" id="seal-hint">${seals[startingSeal].effect}</small></div>`:''}
        <div class="tower-lobby-actions">
          ${!available&&mode==='adventure'?'<button type="button" data-tower="arrival">Vào làng</button>':''}
          ${available&&!available.ended?`<button type="button" data-tower="resume">Tiếp tục · ${available.roads?.here!=null?hereName(available.roads.here,available):'Tầng '+available.floor}</button>`:''}
          ${available?.ended&&mode==='adventure'?`<button type="button" data-tower="restore-lobby">Về mốc · Tầng ${available.checkpoint?.floor??1}</button>`:''}
          ${!(available&&mode==='daily')?`<button type="button" ${available||mode==='adventure'?'class="secondary"':''} data-tower="start">${available?'Lượt mới':'Vào tháp'}</button>`:''}
          <button type="button" class="secondary" data-tower="training">Luyện tập</button>
          ${record.best>=10?`<button type="button" class="secondary" data-tower="boss">Đấu lại boss</button>`:''}
        </div>
        <p id="tower-lobby-message" role="status"></p>
      </div>`;
    const pick=lobby.querySelector<HTMLSelectElement>('#tower-hero-select');
    if(pick && current && mode==='adventure'){
      const preview=()=>{
        const support=provisionsText(plannedSupper(current,pick.value));
        get('tower-loadout').textContent=support?'Lượt mới · '+support:'Rèn đồ cho Vị Linh hoặc gói cơm để tăng sức mạnh.';
      };
      pick.onchange=preview;
      preview();
    }
    lobby.querySelector('h1')?.focus();
    changeMusic('forest');
    audio?.scene('forest');
  }
  function refreshSkills() {
    const b=battle!;
    const ids=[...b.build.skills,b.roadSkill,b.build.ultimate].filter((id):id is string=>!!id);
    skills.innerHTML=ids.map(id=>{
      const skill=SKILLS[id]!;
      return `<button type="button" class="tower-control tower-skill" data-spell="${id}" data-element="${skill.element}" title="${skill.description}">
        <img src="${elementIcons[AUDIO_GROUP[skill.element]]}" alt=""><small>${skill.ultimate?'R':id===b.roadSkill?'Q':b.build.skills.indexOf(id)+1}</small><span>${skill.name}</span><b></b></button>`;
    }).join('');
  }
  function hud() {
    const b=battle!, h=b.hero;
    const hp=get<HTMLMeterElement>('tower-hp'),mp=get<HTMLMeterElement>('tower-mp'),xp=get<HTMLMeterElement>('tower-xp');
    hp.max=b.stats.hp;hp.value=h.hp;hp.title=`${Math.ceil(h.hp)} / ${b.stats.hp} HP`;
    mp.max=b.stats.mana;mp.value=h.mana;mp.title=`${Math.floor(h.mana)} / ${b.stats.mana} MP`;
    xp.max=experience(b.build.level);xp.value=b.build.exp;
    get('tower-level').textContent=`Cấp ${b.build.level} · ${number.format(b.build.gold)} vàng`;
    get('tower-floor').textContent=practice?`Luyện tập · ${b.map.name}`:`Tầng ${number.format(b.map.floor)} · ${b.map.detour?DETOURS[b.map.detour].name:b.map.name}`;
    const objective=b.objective;
    const multi=riverScene(b.map)?.seals;
    const behind=(b.map.detour==='lantern'||!!riverScene(b.map) && ['survival','challenge','elite'].includes(b.map.type)) && !objective.complete && b.activeEnemies.some(e=>e.hp>0 && e.gate) && b.activeEnemies.every(e=>e.hp<=0 || !e.gate || e.x<h.x-155);
    get('tower-goal').textContent=b.state.ready&&b.state.end==='cleared'?'Cổng đã mở'
      :b.map.type==='boss'?`${bossName(b.map)} · Pha ${(b.enemies[0]?.phase??0)+1}`
      :multi?`${fragments[b.map.floor]} · ${objective.done}/${objective.total}`
      :behind?`← Còn ${objective.total-objective.done} địch phía sau`
      :b.map.type==='survival'?`Đợt ${b.state.wave+1}/3 · ${objective.done}/${objective.total} quái`
      :`${TYPES[b.map.type]} · ${objective.done}/${objective.total}`;
    const rise=Math.max(0,Math.round((b.map.spawn.y-h.y)/8));
    const route=get('tower-route');
    if(pinned && b.state.opened.includes(pinned)) {
      pinned=pinned.startsWith('echo') ? b.map.landmarks.find(n=>n.type==='echo'&&!b.state.opened.includes(n.id))?.id??'' : '';
    }
    if(multi && !pinned)pinned=b.map.landmarks.find(n=>n.type==='key'&&!b.state.opened.includes(n.id))?.id??'portal';
    const roadPoint=pinned.startsWith('road:')?signs(b).find(t=>t.key===pinned.slice(5)):undefined;
    if(pinned.startsWith('road:')&&!roadPoint)pinned='';
    const target=pinned==='portal'?b.map.portal:pinned?b.map.landmarks.find(n=>n.id===pinned):undefined;
    route.dataset.pinned=String(!!target);
    route.textContent=target?landmarkName(target)+' · '+directions(b,target):layoutNames[b.map.layout]+(rise?' · ↑ '+rise+' m':'')+(b.map.landmarks.some(n=>n.type==='echo')?' · Ký ức '+echoCount(b)+'/2':'')+' · Bản đồ';
    if(b.state.deliveryEnd && !b.state.end) {
      const remaining=seconds(b.state.deliveryEnd-b.tick);
      route.textContent=(remaining?'Còn '+remaining+' s':'Hết thưởng')+' · '+directions(b,b.map.portal);
    }
    const chain=get('tower-chain');
    const strike=h.cast?.skill==='basic' ? h.cast.chain : undefined;
    chain.hidden=strike===undefined;chain.textContent=strike===undefined?'':(strike+1)+'/3';
    const points=get('tower-rune-points');
    points.hidden=!b.build.points;points.textContent=String(b.build.points);
    const interact=field.querySelector<HTMLButtonElement>('[data-tower="interact"]')!;
    const nearby=b.landmark();
    const road=get('road-open');
    road.hidden=!b.roads;
    const token=nearest(b);
    if(b.roads){
      get('road-name').textContent=indicator(b);
      const zone=region(b.roads);
      if(zone){
        const task=tracker(b);
        get('tower-floor').textContent=b.map.name;
        get('tower-goal').textContent=task.title+(task.subtitle?' · '+task.subtitle:'');
        route.textContent=task.local?task.direction||'Địa đồ':task.label;
      }else if(b.roads.here!==null){
        get('tower-floor').textContent=hereName(b.roads.here,run!);
        get('tower-goal').textContent='Đã qua · Đi tiếp hoặc mở Địa đồ';
      }
    }
    if(roadPoint){
      route.dataset.pinned='true';
      route.textContent=roadPoint.title+' · '+directions(b,roadPoint);
    }
    const hunt=b.roads?.patrol;
    if(hunt&&hunt.camp===b.map.district){
      const quarry=b.enemies.filter(e=>e.hp>0&&e.id.startsWith('hunt-')).sort((a,c)=>Math.abs(h.x-a.x)-Math.abs(h.x-c.x))[0];
      if(!pinned)route.textContent=quarry?'Mục tiêu · '+directions(b,quarry):'Địa đồ · Về làng';
      get('tower-goal').textContent=hunt.kills.length<camps[hunt.camp].size?
        'Đợt săn '+hunt.round+' · '+hunt.kills.length+'/'+camps[hunt.camp].size:'Đã dọn đường · Về làng';
    }
    const guard=b.map.gallery&&b.enemies.find(e=>e.hp>0&&e.home.startsWith('gallery-'));
    if(guard&&!pinned&&b.enemies.every(e=>e.hp<=0||e===guard)){
      route.textContent='Quái trên gác · '+directions(b,guard);
    }else if(b.map.gallery&&!b.state.deliveryEnd&&(!pinned||pinned==='portal')&&(b.objective.complete||b.state.ready||h.x>b.map.width-360)){
      route.textContent=galleryHint(b.map,h);
    }
    if(b.map.gallery?.sky && b.roads && h.y<b.map.portal.y-200){
      const parcel=signs(b).find(t=>t.key==='parcel');
      const left=Math.ceil(((b.state.gustUntil??0)-b.tick)/60);
      get('tower-floor').textContent=b.map.gallery.sky.title+' · Thư trên mây';
      get('tower-goal').textContent=parcel?'Giao thư · '+(b.roads.mail?.sent??0)+'/3':'Xem người nhận ở Địa đồ';
      route.textContent=parcel?(left>0?'Gió · '+left+'s · +12 vàng · ':'')+parcel.title+' · '+directions(b,parcel):'Chạm Về gác để quay lại';
    }
    if(b.roads?.here==='vault'){
      const v=b.roads.vault!,remaining=b.enemies.filter(e=>e.hp>0);
      const hall=v.room==='hall',done=isGem(v.room)&&v.seals.includes(v.room);
      const targetKey=hall?(unlocked(v)?'heart':v.seals.includes('kiln')?'tide':'kiln'):done?'hall':'claim';
      const point=remaining.sort((a,c)=>Math.abs(a.x-h.x)-Math.abs(c.x-h.x))[0]??
        signs(b).filter(t=>t.key===targetKey||targetKey==='hall'&&t.key==='returnHall').sort((a,c)=>Math.abs(a.x-h.x)-Math.abs(c.x-h.x))[0];
      get('road-name').textContent='Bếp Ngầm · '+v.seals.length+'/3 ngọc';
      get('tower-floor').textContent=b.map.name;
      get('tower-goal').textContent=hall?(v.seals.includes('heart')?'Đã tìm lại lửa làng':unlocked(v)?'Đỉnh Vạn Vị đã mở':'Vào Lò Ớt và Hầm Muối · '+v.seals.length+'/2 ấn'):
        done?'Đã nhận ngọc · Về sảnh':remaining.length?(v.room==='heart'?'Hạ thú giữ đỉnh':'Lính canh còn lại · '+remaining.length):v.room==='heart'?'Chạm vào ruột đỉnh':'Nhảy lên gác nhận ngọc';
      if(!roadPoint&&point)route.textContent=hall&&v.seals.includes('heart')?'Về làng · Địa đồ':('title' in point?point.title:'Mục tiêu')+' · '+directions(b,point);
    }
    const atPortal=b.map.district!=='vault'&&b.near(b.map.portal);
    const openedChest=nearby?.type==='chest' && b.state.opened.includes(nearby.id);
    const label=token&&(!nearby || Math.abs(token.x-h.x)<Math.abs(nearby.x-h.x))?token.actor?'Trò chuyện':token.key==='back'?'Quay về':token.key.startsWith('bell')?'Gõ chuông':token.to?'Đi tới':token.title:
      atPortal&&b.map.district?'Đổi vùng':atPortal&&b.state.ready?'Lên tầng':openedChest?'Rương đã mở':nearby?landmarkAction(nearby):'Tương tác';
    interact.classList.toggle('near',atPortal||!!nearby||!!token);
    if (interact.textContent!==label) {interact.textContent=label;interact.setAttribute('aria-label',label);}
    for (const button of skills.querySelectorAll<HTMLButtonElement>('[data-spell]')) {
      const skill=SKILLS[button.dataset.spell!]!;
      const wait=seconds((h.cooldowns[skill.id]??0)-b.tick);
      const affordable=h.mana>=skill.mana;
      button.setAttribute('aria-disabled',String(Boolean(wait)||!affordable));
      button.querySelector('b')!.textContent=wait?wait+'s':affordable?'':skill.mana+' MP';
    }
    view?.miniMap(mapCanvas,pinned);
  }
  async function persist() {
    if (inside||practice||stopAuto||!run||!battle) return;
    saveRequested=true;
    if (saving) return saving;
    const drain = async () => {
      while (saveRequested&&run&&battle&&!stopAuto) {
        saveRequested=false;
        const candidate=reachFloor(run,battle);
        try {
          const savedRun=await saveRun(store,candidate);
          if (run?.id===savedRun.id) run=savedRun;
        } catch {
          stopAuto=true;
          say('Chưa lưu được lượt. Kiểm tra tab khác hoặc dung lượng lưu rồi lưu lại từ Menu.');
        }
      }
    };
    saving=drain().finally(()=>{saving=null;});
    return saving;
  }
  async function reloadFloor(record: Run) {
    if (signal.aborted) return;
    cancelAnimationFrame(frame);
    scene?.abort();view?.dispose();view=undefined;
    scene=new AbortController();
    clear();dialog.close();tab='lobby';
    run=record;slot=undefined;chosenItem=point=pinned='';
    battle=battleFor(record);
    lobby.hidden=true;
    field.hidden=false;
    saved=getSave(store);
    field.dataset.home=String(battle.map.district==='town');
    get('village-path').hidden=battle.map.district!=='town';
    field.style.setProperty('--vista',`url('${landscape(battle.map)}')`);
    field.setAttribute('aria-busy','true');
    field.inert=true;
    get<HTMLImageElement>('tower-portrait').src=portraits[record.hero as SpiritId];
    refreshSkills();hud();
    say('Đang chuẩn bị tầng…');
    changeMusic(battle.map.type==='boss'?'epic_boss_battle':battle.map.type==='rest'?'village':'forest');
    sound().scene(battle.map.biome);
    ending=new ResultPause();
    try {
      const local=scene;
      const loaded=await towerView(canvas,battle,record.hero,{
        signal:local.signal,reduced,ambience:levels.ambience,effects:saved?.settings.effectsLimited!==true,
      });
      if (signal.aborted||local.signal.aborted) {loaded.dispose();return;}
      view=loaded;
      if (record.floor<Number.MAX_SAFE_INTEGER-1) {
        const next=generateFloor(record.seed,record.floor+1,record.mode==='hardcore');
        if (next.biome!==battle.map.biome) void warmTowerArt(next.biome).catch(()=>{});
      }
      field.inert=false;
      field.setAttribute('aria-busy','false');
      view.render(0,false);
      const message=battle.map.detour ? DETOURS[battle.map.detour].desc : record.floor===1 ? (matchMedia('(pointer: coarse)').matches ? 'Giữ hướng bên trái. Chạm Nhảy hoặc Đánh bằng ngón kia.' : 'Giữ A/D hoặc ← → và bấm Space để vượt khe. J đánh · K né · E tương tác') : chapterEntry(record.floor,battle.map.biome);
      say(battle.roads?.here==='vault'?roomLine[battle.roads.vault!.room]:battle.map.gallery?.sky&&battle.hero.y<battle.map.portal.y-200?'Thư trên mây · Qua cầu lấy thư. Chạm Về gác để xuống.':
        battle.map.district==='town'&&!battle.roads?.step?'Gặp Lilia trước bếp. Chạm người hoặc mái nhà để tự đi đến đó.':battle.roads?.here!=null?tracker(battle).line:battle.roads && record.floor===1 && !battle.roads.step?
        'Gặp Lilia · Chạm Trò chuyện hoặc bấm E. Mở Địa đồ bằng phím M.':practice && record.floor===1 ? 'Thử chiêu 1 và tuyệt kỹ R · '+signature(record.hero).name+' · '+signature(record.hero).desc : message||sceneFor(battle.map)?.hint||(record.floor===3?'Chạm Linh Ấn trên HUD để chọn hệ chính.':record.floor===5?'Đã mở kỹ năng nguyên tố đầu tiên trong Linh Ấn.':''));
      previous=performance.now();clock.reset();lastHud=-1;lastAutosave=previous;
      canvas.focus({preventScroll:true});
      frame=requestAnimationFrame(loop);
      if (battle.state.ready&&battle.state.end==='lost') openPanel('defeat');
    } catch {
      if (signal.aborted) return;
      showLobby();
      get('tower-lobby-message').textContent='Chưa tải được cảnh tháp. Tệp lưu vẫn có thể tiếp tục.';
    }
  }
  function loop(now: number) {
    if (signal.aborted||inside||!battle||!view) return;
    const b=battle;
    const dt=Math.max(0,Math.min(100,now-previous));
    previous=now;
    const paused=dialog.open||document.hidden;
    if (!paused&&!loading) {
      const left=held.has(keys.left)||held.has('KeyA');
      const right=held.has(keys.right)||held.has('KeyD');
      let motion=steerTouch?.direction ?? (left&&right?movementOrder:left?-1:right?1:0);
      if(motion||action.jump||action.dash||action.attack)targetWalk();
      if(walkTo){
        const step=villageStep(b,walkTo);
        if(step.arrived){
          targetWalk();
          b.clearInput();
          interact();
          if(loading||dialog.open){frame=requestAnimationFrame(loop);return;}
        }else{
          motion=step.motion;
          action.jump=step.jump;
        }
      }
      const repeat = attacks.size && !b.hero.cast && b.tick >= (b.hero.cooldowns.basic??0);
      b.inputState({...action,motion,attack:action.attack ?? (repeat?'basic':undefined)});
      action={jump:false,dash:false,attack:undefined};
      hitStop=Math.max(0,hitStop-dt);
      if (!hitStop) clock.advance(dt,ticks=>b.advance(ticks));
    }
    if(b.roads&&b.map.district){
      const old=b.roads.step,fire=b.roads.flame;
      remember(b.roads,b);
      if(old!==b.roads.step){
        say(tracker(b).line);sound().confirm();void persist();
      }else if(fire&&!b.roads.flame)say('Lửa đã tắt. Về gặp Lam Vũ để thử lại.');
    }
    const events=b.drain();
    if (events.some(e=>e.type==='hit'&&!e.hostile&&e.amount)) hitStop=reduced?0:events.some(e=>e.critical)?48:28;
    if (events.some(e=>e.type==='cast'&&e.hostile)&&b.map.type!=='boss') changeMusic('adventure_battle');
    if (!b.state.end&&b.map.type!=='boss'&&b.tick%24===0&&b.safeArea()) changeMusic(b.map.type==='rest'?'village':'forest');
    if(levels.sfx && events.some(e=>e.skill==='boss-windup')) focusCue();
    view.events(events);
    audio?.events(events);
    view.render(dt/1000,paused);
    if (!paused&&b.state.end&&!b.state.ready&&ending.ready(dt,!b.settled()||view.pending)) {
      b.state.ready=true;
      hud();
      void persist();
      if (b.state.end==='lost') openPanel('defeat');
      else {
        sound().victory();
        say(!practice && run?.mode==='adventure' && b.build.supplies?.meal && !saved?.quest.liliaReturned && !delivered
          ? 'Chiếc bát hiện tên Lilia! +2 tinh hoa về làng. Hãy gặp lại cô ấy.'
          : b.map.gallery?'Đã mở cổng · '+galleryHint(b.map,b.hero)+'. Chạm trụ ngọc để lên gác.':'Đã hoàn thành tầng. Đi tới cổng để tiếp tục.');
        if(!practice&&b.build.supplies?.meal)delivered=true;
        if (practice) openPanel('defeat');
        else if (run?.mode==='adventure' && (b.map.floor===10 || finales[b.map.floor])) openPanel('reunion');
      }
    }
    if (events.some(event=>event.type==='reward' && event.fx==='ui/level-up') && b.state.choices.length) {
      say('Đã lên cấp. Chạm Chỉ số để cộng thuộc tính.');
    }
    if (b.tick-lastHud>=4) {lastHud=b.tick;hud();}
    if (note.textContent&&now>tipTime) note.textContent='';
    if (now>lootTime) get('tower-loot').hidden=true;
    if (!paused&&!loading&&now-lastAutosave>=3800) {lastAutosave=now; void persist();}
    frame=requestAnimationFrame(loop);
  }
  function disposeBattle() {
    cancelAnimationFrame(frame);scene?.abort();view?.dispose();view=undefined;battle=undefined;run=undefined;
    stopAuto=false;practice=false;clear();dialog.close();get('tower-loot').hidden=true;
  }
  async function lobbyAfterSave() {
    if (loading) return;
    loading=true;
    await persist();
    if (!stopAuto || practice) {
      disposeBattle();
      showLobby();
    }
    loading=false;
  }
  function openPanel(next: Panel) {
    if (!battle) return;
    if(next==='gear'&&tab!=='gear'){chosenItem='';slot=undefined;}
    if(next==='trail'&&tab!=='trail')point=pinned;
    const dialogScroll=dialog.open&&next===tab&&(next==='gear'||next==='orders')?dialog.scrollTop:0;
    tab=next;
    demo?.abort();
    runeObserver?.disconnect();
    clear();
    dialog.dataset.panel=next;
    const scroll=dialog.querySelector('.rack-items')?.scrollTop??0;
    const left=dialog.querySelector('.trail-scroll')?.scrollLeft;
    dialog.innerHTML=panelContents(next);
    if (!dialog.open) dialog.showModal();
    if(next==='gear')dialog.querySelector('.rack-items')!.scrollTop=scroll;
    if(next==='trail'){
      const rail=dialog.querySelector('.trail-scroll')!;
      rail.scrollLeft=left??(dialog.querySelector<HTMLElement>('.trail-you')!.offsetLeft-rail.clientWidth/2);
    }
    if (next==='tree') {
      const board=dialog.querySelector<HTMLElement>('.tower-rune-board')!;
      inspectRune(runePicked);
      runeObserver=new ResizeObserver(()=>paintRuneLinks(board,runePicked));
      runeObserver.observe(board);
    }
    dialog.querySelector('h2')?.focus({preventScroll:true});
    dialog.scrollTop=dialogScroll;
  }
  function panelContents(next: Panel): string {
    const b=battle!, build=b.build;
    const title={orders:'Bảng việc làng',roads:'Địa đồ Vạn Vị',talk:'Chuyến đò mất bóng',seals:'Chọn Dấu bếp',reunion:'Bữa cơm đoàn tụ',fork:'Chọn đường · Tầng '+number.format(b.map.floor+1),trail:'Đường lên Tháp',lobby:'Lượt leo',pause:'Tạm dừng',stats:'Chỉ số nhân vật',tree:'Bảng Linh Ấn',gear:'Túi trang bị',merchant:'Quầy Lilia',camp:'Lửa trại',
      options:'Điều khiển và âm thanh',journal:'Sổ bếp của Lilia',upgrade:'Linh hồn thức tỉnh',defeat:b.state.end==='lost'?'Vị Linh đã gục':'Đã xong lượt luyện'}[next];
    const close = next!=='defeat'?`<button type="button" class="secondary tower-close" data-tower="${next==='pause'||next==='orders'||next==='fork'||next==='roads'||next==='talk'?'continue':next==='upgrade'?'stats':'plan'}">${next==='pause'?'Tiếp tục':next==='orders'||next==='roads'||next==='talk'?'Đóng':'Quay lại'}</button>`:'';
    let body='';
    const button=(action:string,text:string,disabled=false)=>`<button type="button" data-tower="${action}" ${disabled?'disabled':''}>${text}</button>`;
    if(next==='orders'&&b.roads)body=orderBoard(getSave(store),b,orderNotice);
    if(next==='roads'&&b.roads)body=roadBook(b,run!,getSave(store));
    if(next==='talk'&&b.roads)body=conversation(b);
    const ending=finales[b.map.floor];
    if(next==='reunion' && ending) body=`<section class="tower-reunion"><img src="${landscape(b.map)}" alt="${b.map.name}">
      <div><b>${ending.title}</b><p>${ending.ending}</p>
      <p>${icon(b.map.floor===20?'ginger_rice':'lotus_porridge')} ${ending.gift}</p>
      ${button('continue','Tới cổng tầng '+(b.map.floor+1))}
      ${toBag ? button('village','Lưu và mở túi làng') : ''}</div></section>`;
    else if(next==='reunion') body=`<section class="tower-reunion"><img src="${reunion}" alt="Lilia mời Nấm Vương ăn canh nấm hành">
      <div><b>Chương I · Tro bếp còn ấm</b><p>${chapterClear}</p>
      <p>${icon('shiitake')} Nấm hương và hành lá gửi về làng lần đầu. Hãy nấu Canh nấm hành cho vị khách mới.</p>
      ${button('continue','Tới cổng tầng 11')}
      ${toBag ? button('village','Lưu và mở túi làng') : ''}</div></section>`;
    if(next==='seals') {
      const id=build.seal??'ward';
      const seal=seals[id];
      body=`<p>${b.safeArea()?'Đổi tự do ở nơi an toàn. Dấu có hiệu lực ngay trong lượt này.':'Lùi xa địch để đổi Dấu bếp.'}</p>
        ${sealChoices(id,!b.safeArea())}
        <div class="seal-detail">${icon(seal.icon)}<div><b>${seal.name}</b><p>${seal.effect}</p>
        <strong>${matchingGear(build)?'Đang cộng hưởng':'Kết hợp'}</strong> · ${seal.pair}</div></div>
        ${build.blessing?`<p>${build.blessing==='moon'?'Trăng hộ mệnh · Bắt đầu trận boss với khiên 30% HP trong 25 giây.':'Đèn dẫn lửa · Tăng 15% sát thương lên boss.'}</p>`:''}
        ${button('continue','Tiếp tục leo')}`;
    }
    if(next==='fork') body=pathChoice(run!.seed,run!.floor+1);
    const scene=sceneFor(b.map);
    const talent=signature(b.heroSprite);
    const wait=seconds((b.hero.cooldowns.signature??0)-b.tick);
    if (next==='pause') body=`${b.map.version>=5?`<div class="talent-note"><b>${talent.name} · ${wait?'Còn '+wait+' s':'Sẵn sàng'}</b><br>Đòn thường thứ ba trúng địch · ${talent.desc} Hồi sau 6 giây.</div>`:''}${scene?`<div class="chapter-cue"><b>${scene.name}</b><p>${scene.hint}</p></div>`:''}<p>Mã tháp <b>${hexSeed(run!.seed)}</b> · Tầng ${run!.floor} · ${MODES[run!.mode]}</p>
      <div class="tower-dialog-actions">${build.seal?button('seals','Dấu bếp · '+seals[build.seal].name):''}${(b.map.floor===10 || ending) && b.state.end==='cleared' && !practice && run?.mode==='adventure'?button('reunion',ending?'Xem lại kết chương':'Bữa cơm đoàn tụ'):''}${b.roads?button('roads','Địa đồ Vạn Vị')+button('orders','Bảng việc · Săn quái'):''}${button('trail','Bản đồ tầng')}${button('stats','Chỉ số nhân vật')}${button('tree','Bảng Linh Ấn')}${button('gear','Trang bị')}${button('journal','Sổ bếp')}${button('options','Cài đặt')}
        ${button('save','Lưu lượt',practice)}${button('leave','Về sảnh Tháp')}</div>`;
    if (next==='stats') {
      const h=b.hero, stats=b.stats, percent=(n:number)=>number.format(Math.round(n*100))+'%';
      const name=HEROES.find(hero=>hero.id===run!.hero)?.name ?? 'Vị Linh';
      const resources=[
        {label:'Sinh lực',value:Math.ceil(h.hp),max:stats.hp,kind:'hp'},
        {label:'Mana',value:Math.floor(h.mana),max:stats.mana,kind:'mp'},
        {label:'Kinh nghiệm',value:build.exp,max:experience(build.level),kind:'xp'},
      ];
      const keyStats=[
        {label:'Tấn công',value:number.format(Math.round(stats.attack)),art:runeArt.blade},
        {label:'Phòng thủ',value:number.format(stats.defense),art:runeArt.guard},
        {label:'Tốc độ',value:percent(stats.move),art:runeArt.feather},
        {label:'Chí mạng',value:percent(stats.crit),art:runeArt.ascension},
      ];
      const notes=[['Sát thương chí mạng',percent(stats.critDamage)],['Hút máu',percent(stats.lifesteal)],
        ['Giảm hồi chiêu',percent(stats.haste)],['Hồi HP mỗi giây',number.format(stats.regen)]];
      const slots=[...Array.from({length:4},(_,i)=>build.skills[i]),build.ultimate];
      body=`<div class="tower-profile">
        <section class="tower-profile-identity" aria-label="${name}">
          <div class="tower-sheet-head"><img src="${portraits[run!.hero as SpiritId]}" alt=""><div>
            <strong>${name}</strong><span>Cấp ${build.level} · ${build.primary?LABELS[build.primary]:'Chưa chọn hệ'}</span>
          </div></div>
          ${resources.map(item=>`<label class="tower-profile-meter" data-meter="${item.kind}">
            <span>${item.label}</span><b>${number.format(item.value)} / ${number.format(item.max)}</b>
            <meter min="0" max="${item.max}" value="${item.value}" aria-label="${item.label}"></meter></label>`).join('')}
          <p class="tower-profile-coins">${number.format(build.gold)} vàng · ${build.ingredients} nguyên liệu</p>
        </section>
        <section class="tower-profile-build" aria-label="Sức mạnh và kỹ năng">
          <dl class="tower-profile-stats">${keyStats.map(item=>`<div><img src="${item.art}" alt=""><dt>${item.label}</dt><dd>${item.value}</dd></div>`).join('')}</dl>
          <dl class="tower-profile-secondary">${notes.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
          <div class="tower-profile-loadout"><h3>Kỹ năng đang dùng</h3><div>
            <img src="${runeArt.blade}" alt="Đánh thường" title="Đánh thường · chuỗi ba đòn">
            ${slots.map((id,i)=>{const skill=SKILLS[id??''];return skill?
              `<button class="spell-help" data-tooltip="${skill.id}" title="${skill.name}"><img src="${elementIcons[AUDIO_GROUP[skill.element]]}" alt="${skill.name}"></button>`:
              `<span aria-label="Ô kỹ năng trống">${i===4?'R':i+1}</span>`;}).join('')}
          </div></div><small id="spell-detail">${build.skills.length?'Chạm kỹ năng để xem tác dụng.':'Tầng 3 chọn hệ chính. Từ tầng 5 học chiêu trong Linh Ấn.'}</small>
        </section>
      </div>
      <div class="tower-dialog-actions tower-profile-nav">
        ${b.state.choices.length?button('upgrade','Cộng thuộc tính ('+b.state.choices.length+')'):''}
        ${button('tree','Linh Ấn · '+build.points+' điểm')}${button('gear','Trang bị · '+Object.keys(build.gear).length+'/8')}
      </div>`;
    }
    if (next==='upgrade') {
      const lv=b.state.choices[0]!;
      body=`<p>Chọn thuộc tính cho cấp ${lv}. Điểm Linh Ấn dùng riêng để học kỹ năng.</p><div class="tower-offers">
        ${offers(run!.seed,run!.floor,lv).map(stat=>`<button type="button" data-attribute="${stat}"><img src="${spirit}" alt="">
          <strong>${ATTRIBUTES[stat]}</strong><small>+1 · Cấp ${lv}</small></button>`).join('')}</div>`;
    }
    if (next==='tree') {
      body=`<div class="tower-rune-header"><div>
        <b>${build.points} điểm Linh Ấn</b><small>Hệ chính ${build.primary?LABELS[build.primary]:'—'} · Hệ phụ ${build.secondary?LABELS[build.secondary]:'—'}</small>
        </div><div class="tower-element-pick">${ELEMENTS.map(element=>`<button type="button" class="secondary" data-element-filter="${element}" data-element="${element}" aria-pressed="${element===runeFilter}">
          <img src="${elementIcons[AUDIO_GROUP[element]]}" alt="">${LABELS[element]}</button>`).join('')}</div></div>
        ${!build.primary&&run!.floor>=3?`<button type="button" class="tower-choose-element" data-choose-element="${runeFilter}">Chọn hệ chính ${LABELS[runeFilter]}</button>`
          :(!build.secondary&&run!.floor>=25&&build.primary!==runeFilter)?`<button type="button" class="tower-choose-element" data-choose-element="${runeFilter}">Chọn hệ phụ ${LABELS[runeFilter]}</button>`:''}
        ${runeBoard(build,run!.floor,runeFilter)}`;
    }
    if (next==='trail') body=(b.roads?button('roads','Địa đồ Vạn Vị'):'')+trail(b,point,landscape(b.map),pinned);
    if (next==='gear'){
      const last=build.lastFind;
      const receipt=last?`<aside class="rack-receipt"><strong>${findName(last)} · Tầng ${last.floor}</strong><p>${findSummary(last)}</p></aside>`:'';
      body=paperDoll(b,run!.hero,chosenItem,slot,receipt);
    }
    if (next==='merchant'||next==='camp') body=`<p>${build.gold} vàng · ${build.ingredients} nguyên liệu trong Tháp</p>
      <p>${build.meal===null?'Chọn một món để hồi máu và tăng sức mạnh.':'Đang dùng '+RECIPES[build.meal]!.name+'. Món mới sẽ thay thế hiệu ứng hiện tại.'}</p>
      ${next==='merchant'?`<div class="tower-market">
        ${[0,1,2].map(i=>{
          const id=loot(b.map.seed,b.map.floor,55+i,b.map.floor>=7&&i===2);
          return `<button type="button" class="secondary" data-buy-gear="${i}" ${build.gold<price(i,b.map.floor)||build.inventory.length>=48||build.inventory.includes(id)||b.state.opened.includes('buy:'+i)?'disabled':''}>${icon(ITEMS[id]!.slot)}<b>${ITEMS[id]!.name}</b>+${ITEMS[id]!.value} ${ATTRIBUTES[ITEMS[id]!.stat]} · ${build.inventory.includes(id)?'Đã sở hữu':build.inventory.length>=48?'Kho đầy':price(i,b.map.floor)+' vàng'}</button>`;
        }).join('')}</div>`:''}
      <div class="tower-market">${RECIPES.map((meal,index)=>`<button type="button" class="secondary" data-recipe="${index}" ${build.ingredients<meal.ingredients?'disabled':''}>
        ${icon(['river_grill','carp_soup','herb_broth','lotus_porridge','moon_broth','ginger_rice'][index]!)}
        <b>${meal.name} · ${meal.ingredients} nguyên liệu</b>+${meal.hp} HP · +17% sát thương ${meal.element==='all'?'mọi hệ':LABELS[meal.element]}${index===2?' · Giảm 10% hồi chiêu':''}</button>`).join('')}</div>`;
    const record=next==='journal'?towerStatus(store):null;
    if (record) body=`${album(record.memories)}<div class="tower-runes">
      ${promise?`<article><strong>Thư nhà · ${keepsakes[promise]}</strong><p>${letter(record.best,promise).reply}</p></article>`:''}${towerJournal(Math.max(record.best,run!.reached),record.bosses)
      .filter(chapter=>chapter.intro).map(chapter=>`<article><small>${chapter.region}</small><strong>${chapter.title}</strong>
        <p>${chapter.intro}</p>${chapter.ending?`<p>${chapter.ending}</p>`:''}</article>`).join('')}</div>`;
    if (next==='options') body=`<div class="tower-mix">${Object.entries({music:'Nhạc nền',ambience:'Môi trường',sfx:'Chiến đấu',ui:'Giao diện'})
      .map(([id,label])=>`<label>${label}<input type="range" min="0" max="100" step="5" value="${levels[id as keyof typeof levels]}" data-volume="${id}"></label>`).join('')}</div>
      <div class="tower-market">${Object.entries(keys).map(([id,key])=>`<button type="button" class="secondary" data-binding="${id}">${names[id as keyof typeof keys]} · ${key}</button>`).join('')}</div>
      <p id="tower-bind-msg" role="status"></p>
      <button type="button" class="secondary" data-open-restart aria-haspopup="dialog">Đặt lại game</button>`;
    if (next==='defeat') body=`<p>Tầng ${run!.floor} · Cấp ${build.level} · ${practice?'Luyện tập miễn phí':`Mốc cao nhất lượt này ${Math.max(run!.reached,b.state.end==='cleared'?run!.floor:0)}`}</p>
       <div class="tower-dialog-actions">${!practice&&run!.mode==='adventure'&&b.state.end==='lost'?b.roads?.here!=null?button('rescue','Hồi sinh ở làng'):button('checkpoint','Quay về mốc lưu'):''}${button('leave','Về sảnh Tháp')}</div>`;
    return `<header><h2 id="tower-dialog-title" tabindex="-1">${title}</h2>${close}</header>${body}`;
  }

  function inspectRune(id: string | undefined) {
    if (!battle || tab!=='tree') return;
    const node=id?RUNES[id]:undefined;
    runePicked=node?.element===runeFilter?id:undefined;
    const detail=dialog.querySelector<HTMLElement>('#tower-rune-detail');
    const board=dialog.querySelector<HTMLElement>('.tower-rune-board');
    if (!detail || !board) return;
    const room=dialog.querySelector<HTMLElement>('#tower-demo');
    if (room && detail.dataset.node!==runePicked) {demo?.abort();room.hidden=true;}
    detail.dataset.node=runePicked ?? '';
    detail.innerHTML=runeDetails(runePicked?RUNES[runePicked]:undefined,battle.build,run!.floor,battle.safeArea());
    paintRuneLinks(board,runePicked);
  }

  function runeFocus(event: Event) {
    const node=(event.target as Element).closest<HTMLElement>('[data-rune-node]');
    if (node && runePicked!==node.dataset.runeNode) inspectRune(node.dataset.runeNode);
  }
  dialog.addEventListener('pointerover',event=>{if (event.pointerType==='mouse') runeFocus(event);},{signal});
  dialog.addEventListener('focusin',runeFocus,{signal});

  async function previewSkill(id: string) {
    const skill=SKILLS[id], room=dialog.querySelector<HTMLElement>('#tower-demo');
    if (!skill||!room||!run) return;
    demo?.abort();
    const controller=new AbortController();
    demo=controller;
    room.hidden=false;
    room.replaceChildren();
    const label=document.createElement('strong');
    label.textContent=skill.name;
    room.append(label);
    const actor=document.createElement('canvas');
    actor.width=230;actor.height=100;
    room.append(actor);
    room.scrollIntoView({block:'nearest'});
    const sprite=await loadSprite(run.hero);
    if (controller.signal.aborted) return;
    const cue=animateOverlay(fxOverlay(room,230,100),[skill.fx],{signal:controller.signal,reduced});
    const context=actor.getContext('2d')!;
    const origin={x:103,y:83};
    const masks=document.createElement('canvas');
    masks.width=masks.height=66;
    const mask=masks.getContext('2d')!;
    drawSprite(mask,sprite,'idle',0,33,62,1,65);
    const image=spriteActor(mask.getImageData(0,0,66,66),{x:33,y:62});
    await cue?.ready;
    if (controller.signal.aborted) return;
    const start=performance.now();
    let player=0,cast=false;
    const animate=(now:number)=>{
      if (controller.signal.aborted) return;
      const age=Math.max(0,(now-start)*.06);
      context.clearRect(0,0,230,100);
      drawSprite(context,sprite,age<skill.duration?(skill.ultimate?'ultimate_01':'skill_01'):'idle',
        reduced?0:age,origin.x,origin.y,1,78,age<skill.duration?skill.duration:undefined);
      if (!cast&&age>=skill.windup) {
        cast=true;
        cue?.play(skill.fx,{x:skill.shape==='bolt'?origin.x+48:origin.x,y:origin.y-25},
          {seconds:.9,durationScale:.44,actor:image,reach:skill.reach,radius:skill.reach});
      }
      if (age<115) player=requestAnimationFrame(animate);
    };
    player=requestAnimationFrame(animate);
    controller.signal.addEventListener('abort',()=>cancelAnimationFrame(player),{once:true});
  }

  async function start(next: string,trial?:string,rematch?:number) {
    if (loading) return;
    loading=true;
    const arrival=next==='arrival'||(next==='start'&&mode==='adventure'&&!!towerStatus(store).runs.adventure);
    if(next==='arrival')next='start';
    for (const button of lobby.querySelectorAll<HTMLButtonElement>('button')) button.disabled=true;
    sound().confirm();resumeMusic();
    try {
      if (next==='training'||next==='boss') {
        practice=true;
        const status=towerStatus(store);
        const copy=status.runs.adventure;
        const floor=next==='boss'?(rematch??Math.max(10,Math.floor(status.best/10)*10)):1;
        const build=copy?structuredClone(copy.build):newBuild();
        const hero=trial??copy?.hero??HEROES[0]!.id;
        if(trial){
          const kit=signature(hero);
          build.skills=[kit.skill];build.ultimate=kit.ultimate;build.seal=startingSeal;
        }
        await reloadFloor({id:'practice',seq:0,version:GENERATOR,seed:23338,floor,mode:'adventure',day:null,build,state:null,life:null,
          checkpoint:null,reached:0,hero,ended:false,cleared:false});
        return;
      }
      practice=false;
      stopAuto=false;
      const text=(lobby.querySelector<HTMLInputElement>('#tower-seed')?.value??'').trim();
      if (next==='start'&&text&&!/^[0-9a-f]{1,8}$/i.test(text)) throw new Error('Seed phải có tối đa 8 ký tự 0–9 hoặc A–F.');
      const seed=text?Number.parseInt(text,16):crypto.getRandomValues(new Uint32Array(1))[0]!;
      const hero=lobby.querySelector<HTMLSelectElement>('#tower-hero-select')?.value??HEROES[0]!.id;
      if (next==='start'&&towerStatus(store).runs[mode]&&mode!=='daily'&&!window.confirm('Bỏ lượt đang lưu và bắt đầu lượt mới?')) return;
      let record=await openRun(store,mode,seed,hero,next==='start',Date.now(),startingSeal,arrival);
      if (next==='restore-lobby'&&record.ended) record=await saveRun(store,restoreCheckpoint(record));
      await reloadFloor(record);
    } catch (error) {
      get('tower-lobby-message').textContent=error instanceof Error&&error.message.startsWith('Seed')?error.message:
        'Chưa mở được lượt. Hãy kiểm tra bộ nhớ và thử lại.';
    } finally {
      loading=false;
      for (const button of lobby.querySelectorAll<HTMLButtonElement>('button')) button.disabled=false;
    }
  }
  async function transition(checkpoint = false, detour:Detour|null=null) {
    if (loading||!battle||!run) return;
    loading=true;
    try {
      if (!practice) {
        await persist();
        if (stopAuto) return;
      }
      const candidate=checkpoint?restoreCheckpoint(run):nextFloor(run,battle,detour);
      const next=practice?candidate:await saveRun(store,candidate);
      await reloadFloor(next);
    } catch {say('Chưa chuyển được tầng. Hãy thử lại tại cổng hoặc kiểm tra tệp lưu.');}
    finally {loading=false;}
  }
  async function visit(to:Stop|null,edge=false,room?:Room){
    if(!run||!battle||!battle.roads||loading)return;
    const issue=travelIssue(battle);
    if(issue&&battle.state.end!=='lost'){say(issue);return;}
    loading=true;
    try{
      await persist();
      if(stopAuto)return;
      const candidate=room?crossVault(run,battle,room):travel(run,battle,to,edge);
      const next=await saveRun(store,candidate);
      sound().confirm();
      await reloadFloor(next);
    }catch{say('Chưa thể qua vùng. Hãy kiểm tra nhiệm vụ và tệp lưu.');}
    finally{loading=false;}
  }
  function confirmToken(choice=''){
    if(!battle)return;
    const gift=choice==='start'&&!getSave(store).quest.hometownPantry;
    const response=act(battle,choice);
    const line=gift&&response?'Lilia tặng 1 hành lá và 1 nấm hương. Nấu Canh nấm hành ở bếp. Đã mở chiêu Q.':response;
    if(!line){if(!choice)openPanel('talk');return;}
    sound().confirm();dialog.close();canvas.focus({preventScroll:true});
    battle.emit('reward',battle.hero,{fx:'pickups/collect-burst'});
    refreshSkills();hud();say(line);void persist();
    if(choice==='finish'){
      openPanel('talk');
      const copy=dialog.querySelector('.road-talk p');
      if(copy)copy.textContent+=' '+line;
    }
  }
  // Village destinations suspend the exact same climb instead of opening a second game.
  function targetWalk(target?:Token){
    if(target===walkTo)return;
    walkTo=target;
    for(const btn of get('village-path').querySelectorAll<HTMLButtonElement>('button')){
      if(target&&btn.dataset.walk===target.key)btn.setAttribute('aria-current','location');
      else btn.removeAttribute('aria-current');
    }
  }
  function walk(key:string){
    if(!battle||battle.map.district!=='town'||loading||inside)return;
    const target=signs(battle).find(t=>t.key===key);
    if(!target)return;
    dialog.close();
    clear();
    canvas.focus({preventScroll:true});
    targetWalk(target);
    say('Đang đến '+target.title+' · Di chuyển để dừng');
  }
  canvas.addEventListener('click',event=>{
    const target=view?.villageTarget(event.clientX,event.clientY);
    if(target)walk(target.key);
  },{signal});
  async function enter(key:House|'adventure'){
    dialog.close();
    if(inside||loading||!battle||!run||battle.map.district!=='town'||nearest(battle)?.key!==(key==='adventure'?'scribe':key))return;
    const room=document.getElementById('adventure-screen')!;
    loading=true;
    clear();
    try {
      await persist();
      if(signal.aborted||stopAuto)return;
      const {mountAdventure}=await import('../adventure/entry.ts');
      if(signal.aborted)return;
      host.hidden=true;
      room.hidden=false;
      inside=mountAdventure(room,store,()=>void stepOutside(false),music,'',key,()=>void stepOutside(true));
      cancelAnimationFrame(frame);
    }catch{
      host.hidden=false;
      room.hidden=true;
      say('Chưa mở được '+(key==='adventure'?'Hồi ức':houses[key])+'. Hãy thử lại.');
    }finally{loading=false;}
  }
  async function stepOutside(climb:boolean){
    if(loading||!inside||!run)return;
    loading=true;
    const prior=provisionsText(run.build.supplies);
    try{
      const next=await leaveHouse(store,run);
      if(signal.aborted)return;
      inside();inside=undefined;
      document.getElementById('adventure-screen')!.hidden=true;
      host.hidden=false;
      if(climb){
        try{
          const up=travel(next,battleFor(next),null);
          await reloadFloor(await saveRun(store,up));
        }catch{
          await reloadFloor(next);
          say('Chưa qua được cổng. Hãy thử lại khi đứng trên mặt đất.');
          return;
        }
      }else await reloadFloor(next);
      const change=provisionsText(next.build.supplies);
      if(prior!==change)say(change?'Đã chuẩn bị · '+change:'Đã cất trang bị ở làng.');
    }catch{
      if(signal.aborted)return;
      if(inside){
        inside();inside=undefined;
        document.getElementById('adventure-screen')!.hidden=true;
        host.hidden=false;
        disposeBattle();showLobby();
        get('tower-lobby-message').textContent='Lượt chơi đã thay đổi. Mở lại lượt mới nhất để tiếp tục.';
      }else say('Chưa qua được cổng. Hãy thử lại.');
    }finally{loading=false;}
  }
  async function serve(){
    if(!battle||!run||loading)return;
    loading=true;clear();
    try{
      await persist();
      if(stopAuto||signal.aborted)return;
      const next=await serveHearth(store,run);
      if(!next){
        const line=dialog.querySelector('.road-talk p');
        if(line)line.textContent='Cần một bát Cháo hạt sen trong Túi đồ. Nấu bằng gạo đỏ và hạt sen rồi chọn Cất vào túi.';
        return;
      }
      await reloadFloor(next);
      if(battle&&nearest(battle)?.key==='lilia'){sound().victory();openPanel('talk');}
    }catch{dialog.close();say('Chưa thể dọn bữa. Hãy kiểm tra lượt lưu.');}
    finally{loading=false;}
  }
  async function orders(task?:string,day?:number){
    if(!battle?.roads||!run||loading||practice||run.mode!=='adventure'||battle.state.end==='lost')return;
    loading=true;clear();orderNotice='';
    try{
      await persist();
      if(signal.aborted||stopAuto)return;
      if(task&&day!==undefined){
        const next=await claimOrder(store,run,task,day);
        if(signal.aborted)return;
        orderNotice='Đã nhận '+(next.build.gold-run.build.gold)+' vàng Tháp và tinh hoa về làng.';
        battle.build.gold=next.build.gold;
        run=next;sound().victory();hud();
      }
      openPanel('orders');
    }catch{
      orderNotice='Bảng việc đã thay đổi. Kiểm tra lại phần thưởng và ngày nhận.';
      if(!signal.aborted)openPanel('orders');
    }finally{loading=false;}
  }
  function interact() {
    if (!battle||loading) return;
    const token=nearest(battle),obj=battle.landmark();
    if(battle.roads?.here==='vault'){
      const v=battle.roads.vault!;
      if(!token){say(roomLine[v.room]);return;}
      if(token.key==='leave')void visit('town',true);
      else if(token.key==='heart'&&!unlocked(v))say('Cần cả Hồng ngọc và Ngọc triều để mở đỉnh.');
      else if(token.key==='returnHall')void visit('vault',false,'hall');
      else if(isRoom(token.key))void visit('vault',false,token.key);
      else if(token.key==='claim'){
        const before=v.seals.length;
        say(claimStone(battle,token));
        if(v.seals.length>before){sound().victory();void persist();}
      }else say(v.seals.includes('heart')?'Lilia đã nhóm lại bếp. Ngọn lửa sẽ theo con suốt hành trình.':roomLine.hall);
      return;
    }
    if(token&&(!obj||Math.abs(token.x-battle.hero.x)<Math.abs(obj.x-battle.hero.x))){
      if(battle.map.district==='town'&&house(token.key)){void enter(token.key);return;}
      if(token.to!==undefined){void visit(token.to,true);return;}

      if(token.key==='board'){void orders();return;}
      if(token.key==='shop'){openPanel('merchant');return;}
      confirmToken();return;
    }
    if (battle.near(battle.map.portal)) {
      if(battle.map.district&&battle.roads&&run){
        const to=exitRoad(battle.roads);
        const locked=lockReason(run,to);
        if(locked){say(locked);return;}
        void visit(to,true);return;
      }
      if(typeof battle.roads?.here==='number'){
        const to=battle.roads.here+1;
        void visit(to===run?.floor?null:to,true);return;
      }
      if (battle.state.ready&&battle.state.end==='cleared') {
        if(!practice && run?.mode==='adventure' && detourFor(run.floor+1)) openPanel('fork');
        else void transition();
      }
      else say('Hãy hoàn thành mục tiêu trước khi đi qua cổng.');
      return;
    }
    const landmark=battle.landmark();
    if (!landmark) {say('Hãy tới gần vật thể cần tương tác.');return;}
    const found=battle.interact(landmark);
    if (found) {
      sound().confirm();hud();void persist();
      if(found.kind==='echo') {
        showFind(found);
        say(echoCount(battle)===2?recoveredLine(battle.map):'Ký ức 1/2 · Vượt sang cầu bên cạnh để tìm nửa còn lại.');
      } else if (found.kind==='key') {
        const nextKey=battle.map.landmarks.find(n=>n.type==='key'&&!battle!.state.opened.includes(n.id));
        pinned=nextKey?.id??'portal';
        say(nextKey?'Đã nhận '+landmarkName(landmark)+' · Tiếp theo '+landmarkName(nextKey):battle.state.deliveryEnd?'Nhanh chân đến cổng trong 18 giây · +1 điểm Linh Ấn':'Đã lấy ấn chìa khóa. Đi theo chỉ dẫn đến cổng.');
      }
      else if (found.kind!=='merchant' && found.kind!=='rest') showFind(found);
    } else if (landmark.type==='chest') say('Rương này đã mở. Xem món nhận gần nhất trong Túi đồ.');
    if (landmark.type==='rest'||landmark.type==='merchant') openPanel(landmark.type==='rest'?'camp':'merchant');
  }

  function movePriority(event: KeyboardEvent) {
    if (event.code===keys.left||event.code===keys.right||event.code==='KeyA'||event.code==='KeyD') {
      movementOrder=event.code===keys.left||event.code==='KeyA'?-1:1;
      held.add(event.code);event.preventDefault();return true;
    }
    return false;
  }
  function requestAttack(id: string) { if (battle&&battle.hero.hp>0&&!dialog.open) action.attack=id; }
  window.addEventListener('keydown',event=>{
    if (host.hidden||document.querySelector('#restart-dialog[open]')||event.ctrlKey||event.metaKey||event.altKey) return;
    if (changingBinding) {
      const code=event.code;
      if (code==='Escape') {changingBinding=null;openPanel('options');return;}
      if (!/^(?:Key[A-Z]|Digit[0-9]|Arrow(?:Left|Right|Up|Down)|Space|ShiftLeft|ShiftRight)$/.test(code)) return;
      event.preventDefault();
      const other=(Object.keys(keys) as (keyof typeof keys)[]).find(key=>keys[key]===code);
      if (other&&other!==changingBinding) keys[other]=keys[changingBinding];
      keys[changingBinding]=code;
      try {localStorage.setItem('soul-of-meal.tower.keys',JSON.stringify(keys));}catch { /* Session bindings still apply. */ }
      changingBinding=null;openPanel('options');
      return;
    }
    if (!battle||event.target instanceof HTMLInputElement||event.target instanceof HTMLSelectElement) return;
    if (dialog.open) return;
    if (event.code==='Escape'&&!event.repeat) {event.preventDefault();openPanel('pause');return;}
    if(event.code==='KeyM'&&battle.roads&&!event.repeat&&!Object.values(keys).includes(event.code)){event.preventDefault();openPanel('roads');return;}
    if(event.code==='KeyQ'&&battle.roadSkill&&!Object.values(keys).includes(event.code)){event.preventDefault();requestAttack(battle.roadSkill);return;}
    if (movePriority(event)) return;
    if (event.target instanceof HTMLButtonElement && event.code==='Space') return;
    const code=event.code;
    if (!event.repeat && (code===keys.stats || code===keys.tree)) {event.preventDefault();openPanel(code===keys.stats?'stats':'tree');}
    else if (code===keys.interact&&!event.repeat) {event.preventDefault();interact();}
    else if (code===keys.jump||code==='KeyW'||code==='ArrowUp') {event.preventDefault();if (!event.repeat) action.jump=true;}
    else if (code===keys.dash) {event.preventDefault();if (!event.repeat) action.dash=true;}
    else if (code===keys.attack) {event.preventDefault();requestAttack('basic');}
    else if (code===keys.ultimate && battle.build.ultimate) {event.preventDefault();requestAttack(battle.build.ultimate);}
    else for (const [i,id] of battle.build.skills.entries()) if (code===keys[`slot${i}` as keyof typeof keys]) {
      event.preventDefault();requestAttack(id);break;
    }
  },{signal});
  window.addEventListener('keyup',event=>held.delete(event.code),{signal});
  window.addEventListener('blur',clear,{signal});
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) {clear();void persist();}
    audio?.visibility(!document.hidden);
  },{signal});
  window.addEventListener('pagehide',()=>void persist(),{signal});
  pad.addEventListener('pointerdown',event=>{
    if (event.button!==0 || dialog.open || loading || steerTouch) return;
    event.preventDefault();
    const side=(event.target as Element).closest<HTMLElement>('[data-move]')?.dataset.move;
    steerTouch={id:event.pointerId,start:event.clientX,direction:side==='left'?-1:side==='right'?1:0};
    pad.dataset.direction=String(steerTouch.direction);
    pad.setPointerCapture(event.pointerId);
  },{signal});
  pad.addEventListener('pointermove',event=>{
    if (steerTouch?.id!==event.pointerId) return;
    const delta=event.clientX-steerTouch.start;
    if (Math.abs(delta)>=12) steerTouch.direction=delta<0?-1:1;
    pad.dataset.direction=String(steerTouch.direction);
  },{signal});
  for (const name of ['pointerup','pointercancel','lostpointercapture'] as const) {
    pad.addEventListener(name,event=>{
      if (steerTouch?.id!==event.pointerId) return;
      steerTouch=undefined;pad.dataset.direction='0';
    },{signal});
  }
  for (const button of pad.querySelectorAll<HTMLButtonElement>('[data-move]')) {
    const movement=button.dataset.move as 'left'|'right';
    button.addEventListener('keydown',event=>{
      if (event.code==='Space'||event.code==='Enter') {
        event.preventDefault();event.stopPropagation();held.add(keys[movement]);
      }
    },{signal});
    button.addEventListener('keyup',event=>{
      if (event.code==='Space'||event.code==='Enter') held.delete(keys[movement]);
    },{signal});
    button.addEventListener('blur',()=>held.delete(keys[movement]),{signal});
  }
  const controls=host.querySelector<HTMLElement>('.tower-actions')!;
  controls.addEventListener('pointerdown',event=>{
    if (event.button!==0 || dialog.open || loading || !battle) return;
    const button=(event.target as Element).closest<HTMLButtonElement>('button');
    if (!button || button.disabled || button.getAttribute('aria-disabled')==='true') return;
    const command=button.dataset.tower;
    if (command==='jump') action.jump=true;
    else if (command==='dash') action.dash=true;
    else if (command==='attack') {attacks.add(event.pointerId);requestAttack('basic');}
    else if (button.dataset.spell) requestAttack(button.dataset.spell);
    else return;
    button.setPointerCapture(event.pointerId);
  },{signal});
  for (const name of ['pointerup','pointercancel','lostpointercapture'] as const) {
    controls.addEventListener(name,event=>attacks.delete(event.pointerId),{signal});
  }
  dialog.addEventListener('close',()=>{demo?.abort();runeObserver?.disconnect();},{signal});
  dialog.addEventListener('cancel',event=>{
    event.preventDefault();
    if (tab==='pause'||tab==='roads'||tab==='talk') {dialog.close();canvas.focus({preventScroll:true});}
    else if (tab!=='defeat'&&tab!=='upgrade') openPanel('pause');
  },{signal});
  host.addEventListener('input',event=>{
    const input=event.target as HTMLInputElement;
    const id=input.dataset?.volume as keyof typeof levels|undefined;
    if (!id) return;
    levels[id]=Number(input.value);
    if (id==='music') setMusicSettings(levels.music,music.muted());
    else audio?.update();
  },{signal});
  host.addEventListener('change',event=>{
    const {volume}= (event.target as HTMLInputElement).dataset;
    if (!volume) return;
    void store.transact(draft=>{
      draft.settings[volume==='ui'?'towerUi':volume]=levels[volume as keyof typeof levels];
      return {changed:true,value:null};
    }).catch(()=>say('Chưa lưu được âm lượng.'));
  },{signal});
  host.addEventListener('click',event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('button');
    if (!button||button.disabled) return;
    const d=button.dataset;
    if(d.trial && book.open && HEROES.some(a=>a.id===d.trial)){
      book.close();void start('training',d.trial);return;
    }
    if(d.rematch && book.open && [10,20,30].includes(Number(d.rematch)) && Number(d.rematch)<=towerStatus(store).best){
      book.close();void start('boss',undefined,Number(d.rematch));return;
    }
    if (d.letter!==undefined) {readLetter(Number(d.letter));return;}
    if (d.letterClose!==undefined) {book.close();return;}
    if (d.promise==='bowl'||d.promise==='bell') {
      book.querySelectorAll<HTMLButtonElement>('[data-promise]').forEach(b=>b.disabled=true);
      void leavePromise(store,d.promise).then(choice=>{
        if (signal.aborted) return;
        promise=choice;
        if (book.open) readLetter(0);
      }).catch(()=>{
        book.querySelectorAll<HTMLButtonElement>('[data-promise]').forEach(b=>b.disabled=false);
        book.querySelector('[role=status]')!.textContent='Chưa thể lưu lời hẹn. Hãy thử lại.';
      });
      return;
    }
    if (d.mode) {mode=d.mode as Mode;showLobby();return;}
    const command=d.tower;
    if (validSeal(d.seal)) {
      if (!lobby.hidden && mode==='adventure') {
        startingSeal=d.seal;
        get('seal-hint').textContent=seals[startingSeal].effect;
        for(const el of lobby.querySelectorAll<HTMLElement>('[data-seal]')) el.setAttribute('aria-pressed',String(el.dataset.seal===startingSeal));
      } else if (battle && tab==='seals' && dialog.open && battle.build.seal && battle.safeArea()) {
        battle.build.seal=d.seal;
        sound().confirm();openPanel('seals');void persist();
      }
      return;
    }
    if(command==='bag' && !lobby.hidden && !loading){toBag?.();return;}
    if (command==='exit') {exit();return;}
    if (command==='training'){practiceMenu();return;}
    if (command&&['start','arrival','resume','restore-lobby','boss'].includes(command)) {void start(command);return;}
    if (!battle||loading) return;
    const b=battle, build=b.build;
    if(d.vaultEnter!==undefined&&tab==='roads'&&dialog.open&&b.roads?.here==='town'){void visit('vault');return;}
    if(isGem(d.inlay)&&tab==='gear'&&dialog.open){
      if(inlay(b,d.inlay)){sound().confirm();openPanel('gear');void persist();}
      return;
    }
    if(d.walk){walk(d.walk);return;}
    if(command==='orders'){void orders();return;}
    if(tab==='orders'&&dialog.open&&b.roads&&run){
      const r=b.roads;
      if(d.order){void orders(d.order,Number(d.day));return;}
      if(d.hunt&&canHunt(r,d.hunt)){
        if(travelIssue(b)){orderNotice=travelIssue(b);openPanel('orders');return;}
        r.patrol={camp:d.hunt,round:(r.patrol?.round??0)+1,kills:[]};
        void visit(d.hunt);return;
      }
      if(d.camp&&r.patrol?.camp===d.camp){
        const issue=travelIssue(b);
        if(issue){orderNotice=issue;openPanel('orders');}else void visit(r.patrol.camp);
        return;
      }
    }
    if(command==='memories'&&tab==='talk'&&dialog.open){void enter('adventure');return;}
    if(command==='serve'&&tab==='talk'&&dialog.open){void serve();return;}
    if(command==='rescue'&&tab==='defeat'&&b.roads?.here!=null){void visit('town');return;}
    if(command==='roads'&&b.roads){openPanel('roads');return;}
    if(d.say&&tab==='talk'&&dialog.open){confirmToken(d.say);return;}
    if(tab==='roads'&&dialog.open&&b.roads&&run){
      if(d.zone){
        const zone=place(d.zone)?d.zone:Number(d.zone);
        const detail=get('roads-detail');
        detail.innerHTML=destination(b,run,zone);
        detail.scrollIntoView({block:'nearest'});
        return;
      }
      if(d.trip){
        void visit(d.trip==='up'?null:place(d.trip)?d.trip:Number(d.trip));return;
      }
    }
    if(d.path && tab==='fork' && dialog.open && run?.mode==='adventure' && !practice) {
      const path=detourFor(run.floor+1);
      if(path && (d.path==='main'||d.path===path)) void transition(false,d.path==='main'?null:path);
      return;
    }
    if(d.pin && tab==='trail'){
      pinned=pinned===d.pin?'':d.pin;
      dialog.close();hud();canvas.focus({preventScroll:true});return;
    }
    if (command==='continue') {dialog.close();canvas.focus({preventScroll:true});return;}
    if (command==='seals' && build.seal) openPanel('seals');
    if (command==='reunion' && b.state.end==='cleared' && (b.map.floor===10 || finales[b.map.floor])) openPanel('reunion');
    if (command==='plan') openPanel('pause');
    if(command==='trail')openPanel('trail');
    if(d.point && tab==='trail'){point=d.point;openPanel('trail');}
    if(d.inspectItem && tab==='gear' && build.inventory.includes(d.inspectItem)){
      chosenItem=d.inspectItem;openPanel('gear');
    }
    if(d.wearSlot!==undefined && tab==='gear'){
      slot=Object.hasOwn(SLOTS,d.wearSlot)&&slot!==d.wearSlot?d.wearSlot as Slot:undefined;
      chosenItem=slot?build.gear[slot]??'':'';
      openPanel('gear');
    }
    if (command&&['stats','tree','gear','journal','options','upgrade'].includes(command)) openPanel(command as Panel);
    if (command==='leave') void lobbyAfterSave();
    if(command==='village'&&tab==='reunion'){
      void visit('town').then(()=>{if(battle?.map.district==='town')walk('bag');});
    }
    if (command==='checkpoint') void transition(true);
    if (command==='jump' && event.detail===0) action.jump=true;
    if (command==='dash' && event.detail===0) action.dash=true;
    if (command==='attack' && event.detail===0) requestAttack('basic');
    if (command==='interact') interact();
    if (command==='save') {stopAuto=false;void persist().then(()=>{if(!stopAuto) say('Đã lưu lượt.');});}
    if(d.tooltip&&tab==='stats'){
      const spell=SKILLS[d.tooltip];if(spell)get('spell-detail').textContent=spell.name+' · '+technique(spell,build);
    }
    if (d.spell && event.detail===0) requestAttack(d.spell);
    if (d.elementFilter) {runePicked=undefined;runeFilter=d.elementFilter as Affinity;openPanel('tree');}
    if (d.runeNode) {
      inspectRune(d.runeNode);
      if (matchMedia('(pointer:coarse) and (orientation:portrait)').matches) dialog.querySelector('.tower-rune-info')?.scrollIntoView({block:'nearest'});
    }
    if (d.chooseElement&&ELEMENTS.includes(d.chooseElement as Affinity)) {
      const selected=d.chooseElement as Affinity;
      if (!build.primary&&run!.floor>=3) build.primary=selected;
      else if (!build.secondary&&run!.floor>=25&&build.primary!==selected) build.secondary=selected;
      openPanel('tree');void persist();
    }
    if (d.previewSkill) void previewSkill(d.previewSkill).catch(()=>say('Chưa tải được hoạt ảnh mẫu.'));
    if (d.rune) {
      const node=RUNES[d.rune];
      if (node&&learn(build,node,run!.floor)) {sound().confirm();b.refreshPower();refreshSkills();openPanel('tree');void persist();}
    }
    if (d.equipSpell&&b.safeArea()) {
      const skill=SKILLS[d.equipSpell];
      const learned=build.learned.some(id=>RUNES[id]?.skill===skill?.id&&RUNES[id]?.kind!=='evolve');
      if (skill&&learned) {
        if (skill.ultimate) build.ultimate=build.ultimate===skill.id?null:skill.id;
        else if (build.skills.includes(skill.id)) build.skills=build.skills.filter(id=>id!==skill.id);
        else if (build.skills.length<4) build.skills.push(skill.id);
        else say('Gỡ một kỹ năng trước khi đổi.');
        refreshSkills();openPanel('tree');void persist();
      }
    }
    if (d.attribute&&b.state.choices.length&&Object.hasOwn(ATTRIBUTES,d.attribute)&&
      offers(run!.seed,run!.floor,b.state.choices[0]!).includes(d.attribute as Attribute)) {
      b.state.selected=b.state.choices.shift()!;
      build.attributes[d.attribute as Attribute]++;
      b.refreshPower();sound().confirm();
      if (b.state.choices.length) openPanel('upgrade');
      else openPanel('stats');
      void persist();
    }
    if ((d.forge||d.sell)&&tab==='gear'&&dialog.open&&b.safeArea()){
      if(d.forge){
        const parts=Array.from(dialog.querySelectorAll<HTMLInputElement>('.forge-parts input:checked'),el=>el.value);
        const output=forge(build,d.forge,parts);
        if(!output){
          dialog.querySelector('.forge-note')!.textContent='Chọn đúng hai món khác và kiểm tra số vàng.';
          return;
        }
        chosenItem=output.id;
      }else if(d.sell&&sell(build,d.sell))chosenItem='';
      else return;
      sound().confirm();openPanel('gear');hud();void persist();return;
    }
    if (d.item&&build.inventory.includes(d.item)&&b.safeArea()) {
      const item=ITEMS[d.item]!;
      build.gear[item.slot]=item.id;chosenItem=item.id;sound().confirm();b.refreshPower(true);openPanel('gear');void persist();
    }
    if (d.gearRemove&&Object.hasOwn(SLOTS,d.gearRemove)&&b.safeArea()) {
      delete build.gear[d.gearRemove as Slot];sound().confirm();b.refreshPower(true);openPanel('gear');void persist();
    }
    if (d.buyGear!==undefined&&(b.map.type==='merchant'||nearest(b)?.key==='shop')) {
      const i=Number(d.buyGear);
      const cost=price(i,b.map.floor);
      if (Number.isInteger(i)&&i>=0&&i<3&&build.gold>=cost&&build.inventory.length<48&&!build.inventory.includes(loot(b.map.seed,b.map.floor,55+i,b.map.floor>=7&&i===2))&&!b.state.opened.includes('buy:'+i)) {
        b.state.opened.push('buy:'+i);if(b.roads?.here==='town')b.roads.shop.push(i);build.gold-=cost;b.give(loot(b.map.seed,b.map.floor,55+i,b.map.floor>=7&&i===2));openPanel('merchant');void persist();
      }
    }
    if (d.recipe!==undefined&&['merchant','rest'].includes(b.map.type)) {
      const id=Number(d.recipe),meal=RECIPES[id];
      if (meal&&build.ingredients>=meal.ingredients) {
        build.ingredients-=meal.ingredients;build.meal=id;b.hero.hp=Math.min(b.stats.hp,b.hero.hp+meal.hp);openPanel(tab);void persist();
      }
    }
    if (d.binding&&Object.hasOwn(keys,d.binding)) {
      changingBinding=d.binding as keyof typeof keys;
      get('tower-bind-msg').textContent=`Bấm phím mới cho ${names[changingBinding]}. Escape để hủy.`;
    }
  },{signal});

  showLobby();
  return () => {owner.abort();inside?.();demo?.abort();runeObserver?.disconnect();disposeBattle();audio?.dispose();host.replaceChildren();};
}
