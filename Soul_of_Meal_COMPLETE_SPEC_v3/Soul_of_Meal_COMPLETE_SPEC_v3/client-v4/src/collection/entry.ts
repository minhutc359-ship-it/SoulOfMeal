import { getSave } from '../adventure/progress.ts';
import { drawSprite, loadSprite, storyBossArt } from '../adventure/art.ts';
import type { Save, SaveStore } from '../core/save.ts';
import { cardCues } from '../fx/card-cues.js';
import { combatAudio } from '../adventure/audio.ts';
import banquet from '../../../client/assets/original/scenes/gacha_banquet.webp';
import cardBack from '../../../client/assets/splash/card-back.webp';
import { actorArt, ELEMENT_NAME, ROSTER, rosterById, spiritSplash, spiritSplashHd } from './data.ts';
import { BESTIARY } from './monsters.ts';
import { bannerOdds, BANNERS, META, summon, summonState } from './summon.ts';
import type { SummonReceipt, SummonRequest } from './summon.ts';
import './collection.css';

type Tab = 'spirits' | 'summon' | 'beasts';
const tabs: Record<Tab, string> = { spirits: 'Vị Linh', summon: 'Triệu hồi', beasts: 'Quái vật' };
const soundlessRole: Record<string, string> = {
  guardian: 'Hộ vệ', fighter: 'Đấu sĩ', mage: 'Pháp sư', ranged: 'Xạ thủ',
  support: 'Hỗ trợ', healer: 'Hồi phục', controller: 'Khống chế', assassin: 'Sát thủ',
};

export function mountCollection(host: HTMLElement, saves: SaveStore, initial: Tab, onExit: (save: Save) => void) {
  const controller = new AbortController();
  const { signal } = controller;
  let tab = initial;
  let bannerId = META.banners[0]!.id;
  let payment: SummonRequest['payment'] = 'ticket';
  let settling = false;
  let modalCleanup: (() => void) | undefined;
  const prefersReduced = () => getSave(saves).settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches;
  host.innerHTML = `
    <section class="rpg-hall" aria-labelledby="hall-title">
      <header class="hall-header">
        <button id="hall-back" type="button" class="secondary">Quay lại</button>
        <h2 id="hall-title" tabindex="-1">Điện Vạn Vị</h2>
        <span id="hall-owned"></span>
      </header>
      <nav class="hall-tabs" aria-label="Điện Vạn Vị">
        ${Object.entries(tabs).map(([id, label]) => `<button type="button" class="secondary" data-hall-tab="${id}">${label}</button>`).join('')}
      </nav>
      <main id="hall-content"></main>
      <p id="hall-status" role="status" hidden></p>
      <dialog id="hall-dialog" aria-labelledby="hall-dialog-title"></dialog>
    </section>`;
  const shell = host.querySelector<HTMLElement>('.rpg-hall')!;
  shell.style.setProperty('--hall-art', `url("${banquet}")`);
  const get = <T extends HTMLElement = HTMLElement>(id: string) => shell.querySelector<T>(`#${id}`)!;
  const panel = get('hall-content');
  const dialogue = get<HTMLDialogElement>('hall-dialog');
  const buttons = [...shell.querySelectorAll<HTMLButtonElement>('[data-hall-tab]')];
  const status = get('hall-status');

  function announce(value = '') {
    status.textContent = value;
    status.hidden = !value;
  }

  function card(title: string, subtitle: string, img: string | undefined, rarity?: string) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hall-card secondary';
    if (rarity) button.dataset.rarity = rarity;
    if (img) {
      const art = new Image();
      art.src = img;
      art.alt = '';
      art.loading = 'lazy';
      button.append(art);
    }
    const caption = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = title;
    const small = document.createElement('small');
    small.textContent = subtitle;
    caption.append(name, small);
    button.append(caption);
    return button;
  }

  function openDialog(title: string) {
    modalCleanup?.();
    dialogue.innerHTML = `<header><h3 id="hall-dialog-title"></h3><button class="secondary" type="button" aria-label="Đóng">Đóng</button></header><div class="hall-dialog-body"></div>`;
    dialogue.querySelector('h3')!.textContent = title;
    dialogue.querySelector('button')!.addEventListener('click', () => dialogue.close(), { once: true });
    if (!dialogue.open) dialogue.showModal();
    return dialogue.querySelector<HTMLElement>('.hall-dialog-body')!;
  }

  function inspect(id: string, title: string, subtitle: string, splash?: string, hd?: () => Promise<string> | undefined) {
    const body = openDialog(title);
    const info = document.createElement('p');
    info.textContent = subtitle;
    body.append(info);
    if (splash) {
      const illustration = new Image();
      illustration.src = splash;
      illustration.alt = `Minh họa ${title}`;
      illustration.className = 'hall-detail-art';
      body.append(illustration);
      if (hd) {
        const large = document.createElement('button');
        large.type = 'button';
        large.textContent = 'Mở ảnh HD';
        large.className = 'secondary';
        large.addEventListener('click', async () => {
          large.disabled = true;
          try {
            const url = await hd();
            if (url && illustration.isConnected) { illustration.src = url; large.textContent = 'Đang xem ảnh HD'; }
            else large.disabled = false;
          } catch {
            large.textContent = 'Thử tải ảnh HD';
            large.disabled = false;
          }
        });
        body.append(large);
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = 208;
    canvas.height = 144;
    canvas.className = 'hall-sprite';
    canvas.setAttribute('aria-label', `Hoạt ảnh ${title}`);
    const actions = document.createElement('div');
    actions.className = 'hall-motion';
    body.append(canvas, actions);
    let clip = 'idle';
    let start = performance.now();
    let raf = 0;
    let active = true;
    modalCleanup = () => { active = false; cancelAnimationFrame(raf); };
    const reduced = prefersReduced();
    for (const [value, label] of [['idle', 'Đứng'], ['walk', 'Đi'], ['attack_a', 'Đánh']] as const) {
      const action = document.createElement('button');
      action.textContent = label;
      action.className = 'secondary';
      action.type = 'button';
      action.disabled = reduced;
      action.addEventListener('click', () => { clip = value; start = performance.now(); });
      actions.append(action);
    }
    void loadSprite(id).then(sprite => {
      if (!active || signal.aborted) return;
      const paint = canvas.getContext('2d')!;
      function render(now: number) {
        const ticks = reduced ? 0 : Math.max(0, Math.floor((now - start) * .03));
        paint.clearRect(0, 0, canvas.width, canvas.height);
        paint.imageSmoothingEnabled = false;
        drawSprite(paint, sprite, clip, ticks, 104, 123, 1, 102);
        if (!reduced) raf = requestAnimationFrame(render);
      }
      raf = requestAnimationFrame(render);
    }).catch(() => { if (active) canvas.replaceWith(document.createTextNode('Chưa tải được hoạt ảnh.')); });
  }

  function showReceipt(receipt: SummonReceipt) {
    const body = openDialog('Kết quả triệu hồi');
    body.classList.add('summon-result');
    const caption = document.createElement('p');
    caption.setAttribute('role', 'status');
    const stage = document.createElement('div');
    stage.className = 'summon-reveal';
    const art = new Image();
    art.src = cardBack;
    art.alt = '';
    const next = document.createElement('button');
    next.type = 'button';
    next.textContent = receipt.count === 10 ? 'Mở gói 10 lá' : 'Lật thẻ';
    const all = document.createElement('button');
    all.type = 'button';
    all.className = 'secondary';
    all.textContent = 'Hiện tất cả';
    stage.append(art);
    body.append(caption, stage, next, all);
    const cueController = new AbortController();
    const audio = combatAudio(getSave(saves).settings.sfx);
    modalCleanup = () => { cueController.abort(); audio.dispose(); };
    const reduced = prefersReduced();
    const effects = cardCues(stage, { width: 260, height: 260, signal: cueController.signal, reduced });
    let index = 0;
    const revealAll = () => {
      stage.replaceChildren(...receipt.items.map(item => {
        const spirit = rosterById.get(item.id)!;
        const reveal = card(spirit.name, item.isNew ? 'Mới' : `+${item.essence} Tinh hoa`, spiritSplash(item.id), spirit.rarity);
        reveal.addEventListener('click', () => inspect(item.id, spirit.name, spirit.rarity, spiritSplash(item.id), () => spiritSplashHd(item.id)));
        return reveal;
      }));
      stage.classList.add('summon-grid');
      cueController.abort();
      caption.textContent = `Đã nhận ${receipt.items.length} Vị Linh · ${receipt.items.filter(item => item.isNew).length} mới`;
      next.hidden = all.hidden = true;
    };
    next.addEventListener('click', async () => {
      if (index >= receipt.items.length) { revealAll(); return; }
      const spirit = rosterById.get(receipt.items[index]!.id)!;
      next.disabled = true;
      try {
        effects?.('open');
        audio.play('light_cast', 1.12);
        if (typeof art.animate === 'function') {
          const turn = art.animate([
            { transform: 'perspective(540px) rotateY(0)' },
            { transform: 'perspective(540px) rotateY(-88deg) scale(.93)' },
          ], { duration: 210, easing: 'ease-in', fill: 'forwards' });
          await turn.finished;
          turn.cancel();
        }
        if (cueController.signal.aborted) return;
        index++;
        art.src = spiritSplash(spirit.id) ?? cardBack;
        art.alt = spirit.name;
        caption.textContent = `${index}/${receipt.count} · ${spirit.rarity} · ${spirit.name}`;
        next.textContent = index === receipt.items.length ? 'Xem toàn bộ kết quả' : 'Lật lá tiếp theo';
        effects?.(spirit.rarity === 'SSR' ? 'legendary' : spirit.rarity === 'SR' ? 'rare' : 'reveal');
        audio.play(spirit.rarity === 'SSR' ? 'light_ultimate' : 'light_impact');
        art.animate?.([
          { transform: 'perspective(540px) rotateY(88deg) scale(.93)' },
          { transform: 'perspective(540px) rotateY(0) scale(1)' },
        ], { duration: 280, easing: 'ease-out' });
      } finally {
        next.disabled = false;
      }
    });
    all.addEventListener('click', revealAll);
    if (reduced) revealAll();
  }

  function renderRoster(save: Save) {
    panel.innerHTML = `<div class="hall-filter"><label>Tìm Vị Linh<input id="hall-search" type="search"></label>
      <label class="hall-owned-filter"><input id="hall-filter-owned" type="checkbox"> Đã sở hữu</label></div><div class="hall-grid"></div>`;
    const grid = panel.querySelector('.hall-grid')!;
    const search = get<HTMLInputElement>('hall-search');
    const onlyOwned = get<HTMLInputElement>('hall-filter-owned');
    const cards = ROSTER.map(spirit => {
      const owned = save.collection.includes(spirit.id);
      const subtitle = `${ELEMENT_NAME[spirit.element]} · ${spirit.rarity} · ${owned ? 'Đã sở hữu' : 'Chưa sở hữu'}`;
      const view = card(spirit.name, subtitle, spiritSplash(spirit.id), spirit.rarity);
      view.addEventListener('click', () => inspect(spirit.id, spirit.name, `${subtitle} · ${soundlessRole[spirit.role] ?? ''}`,
        spiritSplash(spirit.id), () => spiritSplashHd(spirit.id)));
      return { view, owned, name: spirit.name.toLocaleLowerCase('vi') };
    });
    grid.append(...cards.map(item => item.view));
    const filter = () => cards.forEach(({ view, owned, name }) => {
      view.hidden = (onlyOwned.checked && !owned) || !name.includes(search.value.trim().toLocaleLowerCase('vi'));
    });
    search.addEventListener('input', filter);
    onlyOwned.addEventListener('change', filter);
  }

  function renderSummon(save: Save) {
    const meta = summonState(save);
    const banner = BANNERS[bannerId]!;
    const odds = bannerOdds(meta, banner);
    const featured = rosterById.get(banner.featured ?? 'chr_bunbo_holinh')!;
    const units = payment === 'ticket' ? 'vé' : 'Tinh Thạch';
    const price = payment === 'ticket' ? 1 : META.gemCost;
    panel.innerHTML = `
      <div class="hall-banner-tabs" aria-label="Giao ước">${META.banners.map(item =>
        `<button class="secondary" type="button" data-banner="${item.id}" aria-pressed="${item.id === bannerId}">${item.name}</button>`).join('')}</div>
      <article class="hall-banner" data-rarity="${featured.rarity}">
        <img src="${spiritSplash(featured.id)}" alt="Minh họa ${featured.name}">
        <div>
          <h3>${banner.name}</h3>
          <p>${meta.wallet.ticket} vé · ${meta.wallet.gem} Tinh Thạch</p>
          ${meta.serverOwned ? '<p>Hồ sơ này dùng Gacha trên máy chủ ở bản V3.2.</p>' : ''}
          <label>Thanh toán<select id="hall-payment"><option value="ticket">Vé</option><option value="gem">Tinh Thạch</option></select></label>
          <div class="hall-draw">${([1, 10] as const).map(count => `<button type="button" data-summon="${count}"
            ${meta.serverOwned || settling || odds.remaining < count || meta.wallet[payment] < count * price ? 'disabled' : ''}>Triệu hồi ×${count} · ${count * price} ${units}</button>`).join('')}</div>
          <details><summary>Tỷ lệ và bảo đảm</summary><p>${Object.entries(odds.rates).map(([tier, rate]) => `${tier} ${rate}%`).join(' · ')}</p>
            <p>Bảo đảm SSR sau tối đa ${META.ssrPity} lượt · Đã tích ${odds.state.sinceSsr}</p>
            ${banner.limit ? `<p>Còn ${odds.remaining}/${banner.limit} lượt</p>` : ''}</details>
          <button id="hall-history" class="secondary" type="button">Lịch sử triệu hồi</button>
        </div>
      </article>`;
    const select = get<HTMLSelectElement>('hall-payment');
    select.value = payment;
    select.addEventListener('change', () => { payment = select.value === 'gem' ? 'gem' : 'ticket'; render(); get('hall-payment').focus(); });
    panel.querySelectorAll<HTMLButtonElement>('[data-banner]').forEach(button => button.addEventListener('click', () => {
      bannerId = button.dataset.banner!;
      render();
      panel.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    }));
    panel.querySelectorAll<HTMLButtonElement>('[data-summon]').forEach(button => button.addEventListener('click', () => {
      const count = Number(button.dataset.summon) as 1 | 10;
      const body = openDialog('Xác nhận triệu hồi');
      const description = document.createElement('p');
      description.textContent = `Dùng ${count * price} ${units} cho ${count} lượt ở ${banner.name}?`;
      const confirm = document.createElement('button');
      confirm.type = 'button';
      confirm.textContent = 'Xác nhận';
      body.append(description, confirm);
      confirm.addEventListener('click', async () => {
        if (settling) return;
        settling = true;
        confirm.disabled = true;
        try {
          const receipt = await summon(saves, { bannerId, payment, count, key: crypto.randomUUID() });
          if (!signal.aborted) { render(); showReceipt(receipt); }
        } catch (error) {
          dialogue.close();
          announce(error instanceof Error ? error.message : 'Chưa hoàn tất triệu hồi.');
        } finally { settling = false; if (!signal.aborted) render(); }
      }, { once: true });
    }));
    get('hall-history').addEventListener('click', () => {
      const body = openDialog('Lịch sử triệu hồi');
      if (!meta.history.length) { body.textContent = 'Chưa có lượt nào.'; return; }
      for (const receipt of meta.history as SummonReceipt[]) {
        const entry = document.createElement('button');
        entry.className = 'secondary';
        entry.type = 'button';
        entry.textContent = `${BANNERS[receipt.bannerId]?.name ?? 'Giao ước'} · ×${receipt.count}`;
        entry.addEventListener('click', () => showReceipt(receipt));
        body.append(entry);
      }
    });
  }

  function render() {
    const save = getSave(saves);
    get('hall-owned').textContent = `${ROSTER.filter(spirit => save.collection.includes(spirit.id)).length}/${ROSTER.length} Vị Linh`;
    for (const button of buttons) button.setAttribute('aria-current', button.dataset.hallTab === tab ? 'page' : 'false');
    if (tab === 'spirits') renderRoster(save);
    else if (tab === 'summon') renderSummon(save);
    else {
      const grid = document.createElement('div');
      grid.className = 'hall-grid bestiary-grid';
      for (const monster of BESTIARY) {
        const art = 'art' in monster ? actorArt(monster.art) : storyBossArt[monster.id];
        const profile = card(monster.name, monster.area, art);
        profile.addEventListener('click', () => inspect(monster.id, monster.name, monster.area));
        grid.append(profile);
      }
      panel.replaceChildren(grid);
    }
  }

  for (const button of buttons) button.addEventListener('click', () => {
    tab = button.dataset.hallTab as Tab;
    announce();
    render();
  }, { signal });
  dialogue.addEventListener('close', () => { modalCleanup?.(); modalCleanup = undefined; }, { signal });
  get('hall-back').addEventListener('click', () => { if (!settling) onExit(getSave(saves)); }, { signal });
  render();
  get('hall-title').focus();
  return () => { modalCleanup?.(); controller.abort(); host.replaceChildren(); };
}
