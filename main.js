(() => {
  'use strict';
  const $ = (sel, el=document) => el.querySelector(sel);
  const $$ = (sel, el=document) => Array.from(el.querySelectorAll(sel));
  const header = $('.hero'), bar = $('.topbar'), menu = $('#menu-toggle');
  const pref = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hasMotion = () => !pref.matches && window.gsap;
  const titles = $$('.gallery h3').map(el => el.textContent);
  const scenes = $$('.scene');
  const indexOf = n => (n+scenes.length)%scenes.length;
  const navMode = window.matchMedia('(max-width:920px)');
  function dropdown(open, focus=false) {
    bar.classList.toggle('expanded',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.setAttribute('aria-label',open?'Menü schliessen':'Menü öffnen');
    if(focus) menu.focus({preventScroll:true});
  }
  menu.addEventListener('click',() => dropdown(!bar.classList.contains('expanded')));
  // Keep the tab sequence in reading order in both layouts.
  const navigation = $('#navigation');
  function arrangeNavigation() {
    dropdown(false);
    if(navMode.matches) menu.after(navigation);
    else $('.top-tel').before(navigation);
  }
  arrangeNavigation();
  navMode.addEventListener('change',arrangeNavigation);
  document.addEventListener('click',e=>{
    if(!menu.contains(e.target) && bar.classList.contains('expanded')) dropdown(false);
  });
  document.addEventListener('focusin',e=>{if(!bar.contains(e.target)) dropdown(false)});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&bar.classList.contains('expanded'))dropdown(false,true);
  });
  const swipe=(el,fn)=>{
    let start;
    el.addEventListener('touchstart',e=>{
      start=e.touches.length===1 && !e.target.closest('a,button,nav') ? e.touches[0] : null;
    },{passive:true});
    el.addEventListener('touchend',e=>{
      if(!start||!e.changedTouches.length)return;
      const dx=e.changedTouches[0].clientX-start.clientX;
      const dy=e.changedTouches[0].clientY-start.clientY;
      if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.7)fn(dx<0?1:-1);
      start=null;
    },{passive:true});
  };
  // Only the visible chapter runs a clock. All controls share the visitor's pause choice.
  const html=document.documentElement, pages=$$('.leaf'), surfaces=pages.map(p=>$('.surface',p));
  const reels=pages.map((p,i)=>{
    const node=$('[data-reel]',p);
    return node ? {node,frames:$$('.scene,.still',node),index:0,main:i===0} : null;
  });
  let active=0, paused=false, clock=0;
  const interval=3000;
  const label=$('.legend'), number=$('#slide-current');
  const controls=$$('[data-autoplay]');
  function refreshControls(){
    html.classList.toggle('stopped',paused);
    for(const control of controls){
      const title=paused?'Bildwechsel starten':'Bildwechsel pausieren';
      control.title=title;control.setAttribute('aria-label',title);
    }
    $('.slide-info').setAttribute('aria-live',paused||pref.matches?'polite':'off');
  }
  function change(reel,dir) {
    const {frames}=reel, old=frames[reel.index];
    reel.index=(reel.index+dir+frames.length)%frames.length;
    const current=frames[reel.index];
    window.gsap?.killTweensOf(frames);
    for(const el of frames){
      el.classList.toggle('current',el===current);
      el.style.opacity='';el.style.transform='';el.style.zIndex='';
    }
    if(hasMotion()){
      old.style.opacity='1';
      current.style.zIndex='1';
      gsap.fromTo(current,{opacity:0,scale:1.035},{
        opacity:1,scale:1,duration:1.15,ease:'sine.inOut',overwrite:true,
        onComplete:()=>{old.style.opacity='';current.style.zIndex='';current.style.transform=''}
      });
    }
    if(reel.main){
      label.textContent=titles[reel.index];
      number.textContent=String(reel.index+1).padStart(2,'0');
      $('.track span').style.transform='translateX('+(100*reel.index)+'%)';
      if(hasMotion())gsap.fromTo(label,{opacity:.15,y:6},{opacity:1,y:0,duration:.6,ease:'power2.out',overwrite:true});
    }
  }
  const canPlay=()=>!paused && !pref.matches && !document.hidden && reels[active] &&
    !document.querySelector('dialog[open]') && !bar.classList.contains('expanded');
  function schedule(){
    window.clearTimeout(clock);
    if(canPlay()) clock=window.setTimeout(()=>{
      if(canPlay()) change(reels[active],1);
      schedule();
    },interval);
  }
  function manual(reel,step){change(reel,step);schedule()}
  controls.forEach(control=>control.addEventListener('click',()=>{
    paused=!paused;
    refreshControls();
    schedule();
  }));
  refreshControls();
  document.addEventListener('visibilitychange',schedule);
  new MutationObserver(schedule).observe(menu,{attributes:true,attributeFilter:['aria-expanded']});
  for(const reel of reels.filter(Boolean)){
    const {node}=reel;
    $('[data-next],[data-flip]',node).addEventListener('click',()=>manual(reel,1));
    $('[data-prev]',node)?.addEventListener('click',()=>manual(reel,-1));
    $('.arrows,.image-keys',node).addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight') {
        e.preventDefault();manual(reel,e.key==='ArrowLeft'?-1:1);
      }
    });
    swipe(node,dir=>manual(reel,dir));
  }
  // Covers are ordinary document sections. CSS controls pinning, GSAP animates their contents.
  const gs=window.gsap, trigger=window.ScrollTrigger;
  let positions=[], heights=[], busy=false, glide=null;
  function measure(){
    heights=surfaces.map(s=>s.offsetHeight);
    positions=pages.map(p=>Math.round(p.getBoundingClientRect().top+window.scrollY));
    for(let i=0;i<surfaces.length;i++){
      const pin=Math.min(0,window.innerHeight-heights[i])+'px';
      if(surfaces[i].style.getPropertyValue('--pin')!==pin)surfaces[i].style.setProperty('--pin',pin);
    }
    updatePage();
  }
  function updatePage(){
    busy=false;
    let i=0;
    const horizon=window.scrollY+Math.min(window.innerHeight*.45,350);
    while(i<pages.length-1 && horizon>=positions[i+1])i++;
    if(active!==i){
      active=i;
      schedule();
    }
  }
  document.addEventListener('scroll',()=>{
    if(!busy){busy=true;requestAnimationFrame(updatePage)}
  },{passive:true});
  if(gs && trigger){
    gs.registerPlugin(trigger);
    trigger.config({ignoreMobileResize:true});
    const mode=gs.matchMedia();
    mode.add('(prefers-reduced-motion: no-preference)',()=>{
      html.classList.add('motion');
      measure();
      const overlays=[];
      pages.slice(1).forEach((page,index)=>{
        const previous=surfaces[index], next=surfaces[index+1];
        const shade=document.createElement('div');
        shade.className='shade';shade.setAttribute('aria-hidden','true');
        previous.append(shade);overlays.push(shade);
        const tl=gs.timeline({
          defaults:{ease:'none',duration:1},
          scrollTrigger:{trigger:page,start:'top bottom',end:'top top',scrub:true,invalidateOnRefresh:true}
        });
        tl.to(shade,{opacity:.48},0);
        if(!next.classList.contains('signoff')){
          const shadow=document.createElement('div');
          shadow.className='moving-shadow';shadow.setAttribute('aria-hidden','true');
          next.append(shadow);overlays.push(shadow);
          tl.to(shadow,{opacity:1,duration:.22},0);
        }
        const behind=$('.intro,.chapter-copy,.gallery-intro,.about>div',previous);
        if(behind)tl.to(behind,{yPercent:-12},0);
        const picture=$('.window,.about figure,.end-grain',next);
        if(picture)tl.fromTo(picture,{scale:1.105},{scale:1},0);
        const lines=$$('.chapter-copy > *, .gallery-intro, .gallery figure, .about>div, .footer-main>div',next);
        if(lines.length)tl.fromTo(lines,{y:48,opacity:.1},{
          y:0,opacity:1,stagger:.052,duration:.53,ease:'power2.out'
        },.15);
      });
      return ()=>{
        stopGlide();
        overlays.forEach(s=>s.remove());
        html.classList.remove('motion');
        requestAnimationFrame(measure);
      };
    });
    trigger.addEventListener('refreshInit',measure);
  }
  measure();
  new ResizeObserver(measure).observe(document.body);
  window.addEventListener('resize',measure,{passive:true});
  document.fonts.ready.then(()=>{measure();trigger?.refresh()});
  window.addEventListener('pageshow',()=>{measure();schedule()});
  pref.addEventListener('change',()=>{
    refreshControls();
    schedule();
    if(pref.matches && gs){
      for(const reel of reels.filter(Boolean)){
        gs.killTweensOf(reel.frames);
        for(const el of reel.frames){el.style.transform='';el.style.opacity='';el.style.zIndex=''}
      }
    }
  });
  schedule();

  // Let touch momentum finish before aligning the next cover. Long pages keep their free reading area.
  let settleTimer=0, touching=false, origin=null;
  function stopGlide(){
    clearTimeout(settleTimer);
    glide?.kill();glide=null;
    origin=null;
  }
  function settle(){
    if(origin===null||touching||glide||!hasMotion()||$('dialog[open]')||bar.classList.contains('expanded'))return;
    const y=window.scrollY, travel=y-origin;
    origin=null;
    if(Math.abs(travel)<5 || window.visualViewport?.scale>1)return;
    let i=0;
    while(i<positions.length-1 && positions[i+1]<=y+1)i++;
    const bottom=positions[i]+Math.max(0,heights[i]-window.innerHeight);
    if(y<=bottom+1 || i===positions.length-1)return;
    const fraction=(y-bottom)/(positions[i+1]-bottom);
    const threshold=travel>0 ? .22 : .78;
    const destination=fraction>threshold?positions[i+1]:bottom;
    goTo(destination,null,true);
  }
  function queueSettle(){
    clearTimeout(settleTimer);
    if(!touching&&origin!==null)settleTimer=window.setTimeout(settle,140);
  }
  window.addEventListener('scroll',queueSettle,{passive:true});
  window.addEventListener('touchstart',e=>{
    stopGlide();
    touching=true;
    if(e.touches.length===1 && !e.target.closest('dialog,.expanded,select'))origin=window.scrollY;
  },{passive:true});
  window.addEventListener('touchend',e=>{
    touching=e.touches.length>0;queueSettle();
  },{passive:true});
  window.addEventListener('touchcancel',()=>{touching=false;stopGlide()},{passive:true});
  function goTo(top,finished,settling=false){
    stopGlide();
    const point={y:window.scrollY},dist=Math.abs(top-point.y);
    if(!hasMotion()||dist<3) {
      window.scrollTo({top,behavior:'instant'});finished?.();return;
    }
    glide=gs.to(point,{
      y:top,duration:settling ? .52 : Math.min(1.36,.72+.2*dist/window.innerHeight),ease:settling?'power2.out':'power2.inOut',
      onUpdate:()=>window.scrollTo({top:point.y,behavior:'instant'}),
      onComplete:()=>{glide=null;finished?.()}
    });
  }
  // A mouse notch turns a page. Continuous trackpad gestures and touch retain native scrolling.
  document.addEventListener('wheel',e=>{
    if(!hasMotion()||e.ctrlKey||e.metaKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||
      e.target.closest('dialog,select,.expanded')||$('dialog[open]')||bar.classList.contains('expanded'))return;
    const d=Math.abs(e.deltaY);
    const notch=e.deltaMode!==0||[100,120,125,150,160,200,240,300].includes(d);
    if(!notch || !d || origin!==null){
      if(glide)stopGlide();
      if(origin===null)origin=window.scrollY;
      queueSettle();return;
    }
    const y=window.scrollY,down=e.deltaY>0;
    let idx=0;
    while(idx<pages.length-1&&positions[idx+1]<=y+2)idx++;
    const slides=heights[idx]-window.innerHeight;
    if(slides>4 && (down?y<positions[idx]+slides-2:y>positions[idx]+2)){
      origin=y;queueSettle();return;
    }
    const dest=down?idx+1:(y-positions[idx]>3?idx:idx-1);
    if(dest<0||dest>=positions.length)return;
    e.preventDefault();
    if(glide)return;
    goTo(positions[dest]+(down?0:Math.max(0,heights[dest]-window.innerHeight)));
  },{passive:false});
  window.addEventListener('pointerdown',stopGlide,{passive:true});

  window.addEventListener('keydown',stopGlide);
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]');
    if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!hasMotion())return;
    const page=document.getElementById(a.hash.slice(1));
    const dest=pages.indexOf(page);
    if(dest<0)return;
    e.preventDefault();
    if(location.hash!==a.hash)history.pushState(null,'',a.hash);
    goTo(positions[dest],()=>{
      page.tabIndex=-1;page.focus({preventScroll:true});
    });
  });
  // Bring an obscured sticky chapter back into view for keyboard users.
  document.addEventListener('focusin',e=>{
    const leaf=e.target.closest('.leaf');
    if(!leaf || !e.target.matches(':focus-visible') || pref.matches)return;
    const idx=pages.indexOf(leaf);
    if(idx!==active && e.target!==leaf){
      stopGlide();
      window.scrollTo({top:positions[idx],behavior:'instant'});
    }
  });
  function openDialog(modal) {
    dropdown(false);
    stopGlide();
    modal.showModal();
    schedule();
    modal.scrollTop=0;
    if(hasMotion())gsap.fromTo(modal,{y:14,opacity:.4},{y:0,opacity:1,duration:.24,ease:'power2.out',clearProps:'opacity,transform'});
  }
  $$('dialog').forEach(modal=>{
    modal.addEventListener('close',schedule);
    $('[data-close]',modal).addEventListener('click',()=>modal.close());
    modal.addEventListener('click',e=>{
      if(e.target!==modal)return;
      const r=modal.getBoundingClientRect();
      if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)modal.close();
    });
  });
  $$('[data-open]').forEach(button=>button.addEventListener('click',()=>openDialog(document.getElementById(button.dataset.open))));
  const topic=$('#topic'), tip=$('#advice'), basic=tip.textContent;
  const tips=[
    'Wie gross ist Ihre Küche? Erzählen Sie uns, was Sie beim Kochen heute vermissen und was bleiben soll.',
    'Wo soll der Einbau hin? Die ungefähre Breite, Höhe und Tiefe der Nische helfen beim ersten Gespräch.',
    'Wie viele Quadratmeter möchten Sie verlegen lassen? Interessant sind auch der heutige Bodenbelag und Ihre bevorzugte Holzart.',
    'Was möchten Sie montieren lassen? Nennen Sie uns die Anzahl der Teile und sagen Sie uns, ob diese bereits vor Ort sind.'
  ];
  const advise=()=>{tip.textContent=tips[topic.value]||basic;};
  topic.addEventListener('change',advise);
  $$('[data-contact]').forEach(link=>link.addEventListener('click',event=>{
    if(!window.HTMLDialogElement)return;
    event.preventDefault();
    topic.value=link.dataset.contact;
    advise();
    openDialog($('#contact-modal'));
  }));
  const copy=$('[data-copy]'),feedback=$('span',copy);
  let timeout;
  copy.addEventListener('click',async()=>{
    clearTimeout(timeout);
    const number='079 446 94 40';
    let copied=false;
    try{await navigator.clipboard.writeText(number);copied=true;}catch{
      const field=document.createElement('textarea');
      field.value=number;field.setAttribute('readonly','');field.style.cssText='position:absolute;opacity:0;left:0;top:0';
      copy.after(field);field.select();
      try{copied=document.execCommand('copy')}catch{}
      field.remove();copy.focus({preventScroll:true});
    }
    feedback.textContent=copied?'Nummer kopiert':'Bitte 079 446 94 40 manuell kopieren';
    timeout=setTimeout(()=>feedback.textContent='Nummer kopieren',3400);
  });
  const viewer=$('#viewer'), links=$$('[data-view]'), enlarged=$('#view-image');
  let viewIndex=0;
  function changeView(n){
    viewIndex=indexOf(n);
    const a=links[viewIndex];
    enlarged.src=a.href;enlarged.alt=$('img',a).alt;
    $('#viewer-heading').textContent=titles[viewIndex];
  }
  links.forEach((el,i)=>el.addEventListener('click',event=>{
    if(!window.HTMLDialogElement||event.metaKey||event.ctrlKey)return;
    event.preventDefault();changeView(i);openDialog(viewer);
  }));
  $('#view-prev').addEventListener('click',()=>changeView(viewIndex-1));
  $('#view-next').addEventListener('click',()=>changeView(viewIndex+1));
  viewer.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft')changeView(viewIndex-1);
    if(e.key==='ArrowRight')changeView(viewIndex+1);
  });
  swipe(viewer,dir=>changeView(viewIndex+dir));
})();
