// Paste in the preview console during preparation, before selecting a unit or item.
// Checks tap targets and reserve slots, then restores the previous store state.
(() => {
  const main=document.querySelector('.main[data-pocket]');
  const count=(selector,n)=>{
    const size=main.querySelectorAll(selector).length;
    if(size!==n)throw Error(selector+' expected '+n+' got '+size);
  };
  const shop=main?.querySelector('.ac-market');
  if(!shop?.offsetWidth||main.querySelector('[data-live-phase],.ac-inspect,dialog[open],.match-menu[open]'))
    throw Error('Open the mobile arena during preparation without selection or popup');
  const before=shop.getAttribute('aria-expanded');
  const expect=selector=>{
    for(const el of main.querySelectorAll(selector)){
      const {x,y,width:w,height:h}=el.getBoundingClientRect();
      if(w<1||h<1||x<-.2||y<-.2||x+w>innerWidth+.2||y+h>innerHeight+.2||
        !el.contains(document.elementFromPoint(x+w/2,y+h/2)))
        throw Error('Not reachable: '+el.outerHTML.slice(0,100));
    }
  };
  const test=()=>{
    count('.shop-unit',5);
    for(const card of main.querySelectorAll('[data-buy]')){
      const tags=card.querySelectorAll('.ac-tags span');
      if(tags.length!==2||[...tags].some(tag=>!tag.textContent.trim()||tag.textContent.includes('undefined')))
        throw Error('Missing element or job');
      if(shop.getAttribute('aria-expanded')==='true'&&[...tags].some(tag=>!tag.offsetHeight))
        throw Error('Hidden element or job');
    }
    count('[data-chess-bench-slot]',9);
    count('[data-cell]',28);
    count('.rival-cell',28);
    expect('[data-chess-bench-slot],[data-cell],[data-chess-fight],[data-chess-refresh],[data-chess-xp],[data-chess-lock]');
    expect('.ac-market,.ac-bonds,.ac-rank,.ac-capacity,.strategy-display,.match-menu summary');
    if(shop.getAttribute('aria-expanded')==='true')expect('[data-buy]');
    else if(main.querySelector('.shop-row').offsetHeight)throw Error('Shop did not close');
  };
  try{
    test();shop.click();
    if(before===shop.getAttribute('aria-expanded'))throw Error('Toggle failed');
    test();
    const rect=main.querySelector('.chess-formation').getBoundingClientRect();
    return [innerWidth,innerHeight,Math.round(rect.width),Math.round(rect.height),'OK'];
  }finally{
    if(before!==shop.getAttribute('aria-expanded'))shop.click();
  }
})()
