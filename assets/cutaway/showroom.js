(() => {
  'use strict';
  const $=(s,root=document)=>root.querySelector(s),all=(s,root=document)=>Array.from(root.querySelectorAll(s));
  const site=window.Maxima, {cases}=window.MaximaScenarios, {titles}=window.MaximaOwners;
  const active=()=>site.motion&&!site.reduced.matches;
  const stage=$('.stage'),figure=$('.visual'),cafe=$('.cafe'),opener=$('.pick-business'),selector=$('#business-list');
  const gallery=$('.gallery-stage',selector),picture=$('img',gallery),buttons=all('[data-visit]',selector),photos=all('.floor img',stage);
  const control=$('.business-switch'),rail=$('.model-rail',control),samples=all('[data-sample]',rail);
  const note=$('.swap-note',control),notice=$('span',note),retry=$('button',note);
  const order=buttons.map(b=>b.dataset.visit),originals=photos.map(im=>im.src),alts=photos.map(im=>im.alt);
  const surfaces=['foundation','ledger'].map(name=>new URL('models/'+name+'.webp',originals[0]).href);
  const variants=key=>key==='coffee'?originals:[...surfaces,$('[data-art="'+key+'"] .render').src];
  const fallback=new Map([...originals.map((url,i)=>[url,photos[i].dataset.proof]),
    [surfaces[0],cafe.dataset.foundation],[surfaces[1],cafe.dataset.ledger]]);
  function recover(pic){
    const safe=fallback.get(pic.src);
    if(safe)pic.src=safe;
  }
  photos.forEach(pic=>{
    pic.onerror=()=>recover(pic);
    if(pic.complete&&!pic.naturalWidth)recover(pic);
  });
  all('[data-visit] img,[data-sample] img').forEach(pic=>{
    const k=pic.parentElement.dataset.visit||pic.parentElement.dataset.sample;
    pic.onerror=()=>{if(!pic.src.startsWith('data:'))pic.src=site.lab.proof(k)};
    if(pic.complete&&!pic.naturalWidth)pic.onerror();
  });
  const cache=new Map();
  function ready(src){
    if(cache.has(src))return cache.get(src);
    const im=new Image();
    im.src=src;
    const ok=im.decode().then(()=>im).catch(()=>{cache.delete(src);return null});
    cache.set(src,ok);return ok;
  }
  function warm(k){
    if(k!=='coffee')site.lab.enlarge(k);
    return Promise.all(variants(k).map(async src=>{
      const full=await ready(src);
      return full||ready(fallback.get(src)||site.lab.proof(k));
    }));
  }
  const roomUrl=k=>samples.find(el=>el.dataset.sample===k).dataset.roomSrc;
  const still=$('.interior img'),fieldNote=$('.field-note'),memo=$('.meeting-note');
  const copyList=$('button',memo),copyLabel=$('span',copyList),copyTitle=copyLabel.textContent;
  let restoreTitle;
  function prepareMeeting(key){
    if(memo.dataset.for===key)return;
    const [heading,...items]=window.MaximaOwners.meeting[key];
    memo.dataset.for=key;
    $('#meeting-title',memo).textContent=heading;
    all('li',memo).forEach((li,i)=>li.textContent=items[i]);
    copyLabel.textContent=copyTitle;
  }
  copyList.hidden=false;
  copyList.onclick=async()=>{
    const key=memo.dataset.for;
    const [title,...lines]=window.MaximaOwners.meeting[key];
    // No form fields or example values are ever read by this action.
    try{
      await navigator.clipboard.writeText(title+'\n'+lines.map(line=>'• '+line).join('\n'));
      if(key!==memo.dataset.for)return;
      copyLabel.textContent='Список скопирован';
    }catch{
      if(key!==memo.dataset.for)return;
      const selection=getSelection(),part=document.createRange();
      part.selectNodeContents($('.meeting-copy',memo));
      selection.removeAllRanges();selection.addRange(part);
      copyLabel.textContent='Список выделен. Скопируйте его';
    }
    clearTimeout(restoreTitle);
    restoreTitle=setTimeout(()=>{copyLabel.textContent=copyTitle},3600);
  };
  // Changing the showroom, the dial or an applied comparison should all lead
  // to the same question. A default demo is not the visitor's own selection.
  function changeRoom(key){
    if(still.dataset.room===key)return;
    still.dataset.room=key;
    still.classList.remove('drawing');
    still.src=roomUrl(key);
  }
  still.dataset.room='coffee';
  still.onerror=()=>{
    if(still.classList.contains('drawing'))return;
    still.classList.add('drawing');
    still.src=site.lab.proof(still.dataset.room);
  };
  site.reflect=({key,values})=>{
    if(!order.includes(key))return;
    const [first,second,example,action]=window.MaximaOwners.debrief(key,values);
    if(fieldNote.dataset.room!==key){
      fieldNote.dataset.room=key;
      changeRoom(key);
      prepareMeeting(key);
      $('h2',fieldNote).replaceChildren(first,document.createElement('br'),second);
      $('.field-answer',fieldNote).hidden=false;
      $('.field-answer',fieldNote).textContent=action;
      $('.button',fieldNote).hidden=false;
    }
    $('.lead',fieldNote).textContent=example;
  };
  if('ResizeObserver' in window&&site.motion){
    // Only the biography and the sections below it move when the question
    // changes. A global refresh, even a deferred one, resets the scroll
    // position and can stop the next native trip from a folder to the lab.
    const resize=new ResizeObserver(()=>{
      for(const effect of ScrollTrigger.getAll()){
        if(effect.trigger?.closest('#about,.edition,#process'))effect.refresh();
      }
    });
    resize.observe(fieldNote);
  }
  let requested='coffee',current='coffee',show='coffee',version=0,swap,pending;
  const page=()=>new URL(location.href).searchParams.get('business');
  const names=all('.copy h1 span',stage);
  function drawChoice(key,position,first,images){
    const m=cases[key],s=titles[key],old=stage.dataset.business;
    const motion=active()&&!first;
    swap?.kill();
    $('.leaving',cafe)?.remove();
    // The theatre owns all transforms on the carriers, never on the photographs.
    let last;
    if(motion){
      gsap.killTweensOf(photos);
      last=document.createElement('div');last.className='leaving';last.setAttribute('aria-hidden','true');
      photos.forEach(im=>{
        im.removeAttribute('style');
        const item=im.parentElement.cloneNode(true);
        item.classList.add('exit-floor');
        last.appendChild(item);
      });
      cafe.prepend(last);
    }
    photos.forEach((img,i)=>{
      img.classList.toggle('retail',key!=='coffee'&&i===2);
      img.alt=key==='coffee'?alts[i]:['Стеклянное основание макета','Листы финансового расчёта',m.alt][i];
      if(i===2&&key!=='coffee')site.lab.mount(img,key);
      else {
        site.lab.release(img);
        img.onerror=()=>recover(img);
        if(img.src!==images[i].src)img.src=images[i].src;
      }
    });
    current=key;stage.dataset.business=key;
    stage.setAttribute('aria-label',m.name+'. Учебный пример');
    figure.setAttribute('aria-label',m.name+'. Выберите показатель');
    names.forEach((n,i)=>n.textContent=s.lines[i]);
    $('.wide-copy',stage).textContent=s.pitch;
    $('.slim-copy',stage).textContent=s.short;
    $('.pick-active b',opener).textContent=m.name;
    buttons.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.visit===key)));
    samples.forEach(el=>{
      const chosen=el.dataset.sample===key;
      el.setAttribute('aria-pressed',String(chosen));
      el.tabIndex=chosen?0:-1;
    });
    rail.style.setProperty('--choice',order.indexOf(key));
    site.turnBusiness(key,first);
    if(motion){
      // Two set changes: paper and glass stay on the table between two shops.
      const reuse=old!=='coffee'&&key!=='coffee';
      const enter=reuse?photos.slice(2):photos,exit=all('.exit-floor img',last);
      if(reuse)exit.splice(0,2).forEach(img=>img.remove());
      swap=gsap.timeline({defaults:{ease:'power3.out'},onComplete:()=>{last.remove();swap=null}});
      swap.to(exit,{xPercent:-10*position,yPercent:-7,rotation:-4*position,opacity:0,duration:.34,stagger:{each:.05,from:'end'}},0)
        .fromTo(enter,{yPercent:10,xPercent:5.5*position,rotation:2.4*position,scale:.89,opacity:0},{yPercent:0,xPercent:0,rotation:0,scale:1,opacity:1,duration:.75,stagger:.072,clearProps:'transform,opacity'},.08)
        .fromTo(names,{yPercent:17,opacity:.2},{yPercent:0,opacity:1,duration:.48,stagger:.042,clearProps:'transform,opacity'},0)
        .fromTo($('.copy p'),{opacity:.24,y:8},{opacity:1,y:0,duration:.47,clearProps:'transform,opacity'},.05)
        .fromTo(all('.spot span',stage),{scale:.65,opacity:.18},{scale:1,opacity:1,duration:.38,stagger:.05,clearProps:'transform,opacity'},.28);
    }
  }
  function address(key,reset){
    try{
      const url=new URL(location.href);
      if(reset)url.hash='';
      if(key==='coffee')url.searchParams.delete('business');else url.searchParams.set('business',key);
      history.replaceState(null,'',url);
    }catch{}
  }
  async function choose(key,direction=1,first=false){
    if(!order.includes(key))return;
    const stamp=++version;
    requested=key;
    clearTimeout(pending);
    if(retry===document.activeElement)opener.focus({preventScroll:true});
    note.hidden=retry.hidden=true;
    if(!first&&scrollY>1)window.scrollTo({top:0,behavior:'instant'});
    if(current===key&&!first){address(key,true);opener.removeAttribute('aria-busy');return}
    opener.setAttribute('aria-busy','true');
    pending=setTimeout(()=>{
      note.hidden=false;notice.textContent='Загружаем макет: '+cases[key].name;
    },360);
    const images=await warm(key);
    if(version!==stamp)return;
    clearTimeout(pending);
    note.hidden=true;
    opener.removeAttribute('aria-busy');
    if(images.some(im=>!im)){
      requested=current;
      if(first)address(current,false);
      retry.onclick=()=>choose(key,direction);
      note.hidden=retry.hidden=false;
      notice.textContent='Макет не загрузился.';
      return;
    }
    if(!first)address(key,true);
    drawChoice(key,direction,first,images);
  }
  const adjacent=d=>order[(order.indexOf(requested)+d+order.length)%order.length];
  const cycle=d=>choose(adjacent(d),d);
  const glance=$('.room-glance',rail),filmstrip=$('img',glance),caption=$('span',glance);
  filmstrip.onload=()=>{filmstrip.hidden=false};
  if(filmstrip.naturalWidth)filmstrip.hidden=false;
  // Point, then choose. Looking at another room must never change the
  // calculation. A vertical stroke belongs to the page, not this toolbar.
  let pointing,gesture,skipClick=0,drop;
  function look(el){
    if(!el||pointing===el)return;
    pointing?.classList.remove('inspecting');
    glance.classList.toggle('travelling',!!pointing);
    pointing=el;
    pointing.classList.add('inspecting');
    glance.style.setProperty('--frame',samples.indexOf(el));
    caption.textContent=el.getAttribute('aria-label');
    glance.classList.add('open');
  }
  function hideGlance(){
    if(!pointing)return;
    pointing.classList.remove('inspecting');
    pointing=null;
    glance.classList.remove('open','travelling');
  }
  function visitSample(el){
    hideGlance();
    choose(el.dataset.sample,samples.indexOf(el)>order.indexOf(current)?1:-1);
  }
  samples.forEach(el=>{
    el.onclick=e=>{if(!e.detail||performance.now()>=skipClick)visitSample(el)};
    el.onpointerenter=e=>{
      // Release can deliver a late enter in WebKit, even after a paint.
      // Ignore only the first arrival and only if it's the drop target.
      const released=drop;
      drop=null;
      if(el===released)return;
      if(e.pointerType==='mouse'&&!gesture&&!e.buttons){look(el);warm(el.dataset.sample)}
    };
    el.onfocus=()=>{if(el.matches(':focus-visible'))look(el)};
  });
  rail.onpointerleave=()=>{drop=null;if(!gesture)hideGlance()};
  rail.onfocusout=e=>{if(!rail.contains(e.relatedTarget))hideGlance()};
  rail.onpointerdown=e=>{
    const el=e.target.closest('[data-sample]');
    if(!el||!e.isPrimary||e.button!==0)return;
    drop=null;skipClick=0;
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,bounds:rail.getBoundingClientRect(),moved:false};
    el.setPointerCapture(e.pointerId);
    look(el);
  };
  function cancelScrub(){
    if(gesture)skipClick=performance.now()+400;
    gesture=null;hideGlance();
  }
  rail.onpointermove=e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    const dx=Math.abs(e.clientX-gesture.x),dy=Math.abs(e.clientY-gesture.y);
    if(!gesture.moved){
      if(dy>dx&&dy>6){cancelScrub();return}
      if(dx<7||dx<=dy*1.4)return;
      gesture.moved=true;
    }
    const b=gesture.bounds;
    const index=Math.floor((e.clientX-b.left)*samples.length/b.width);
    if(!samples[index]||e.clientY<b.top-32||e.clientY>b.bottom+32)hideGlance();
    else look(samples[index]);
  };
  rail.onpointerup=e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    const el=pointing,moved=gesture.moved;
    gesture=null;hideGlance();
    if(!moved)return; // Normal taps, mouse presses and keyboard clicks stay native.
    skipClick=performance.now()+400;
    if(el){
      if(e.pointerType==='mouse'){
        drop=el;
        if(rail.contains(document.activeElement))el.focus({preventScroll:true});
      }
      visitSample(el);
    }
  };
  rail.onpointercancel=cancelScrub;
  rail.onlostpointercapture=()=>{if(gesture)cancelScrub()};
  window.addEventListener('blur',cancelScrub);
  window.addEventListener('scroll',cancelScrub,{passive:true});
  for(const d of [-1,1]){
    const b=$(d<0?'.prev':'.next',control);
    b.onclick=()=>cycle(d);b.onpointerenter=()=>warm(adjacent(d));
  }
  control.onkeydown=e=>{
    const sample=e.target.closest('[data-sample]');
    if(e.key==='Escape'){cancelScrub();return}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();cycle(e.key==='ArrowRight'?1:-1);
    }else if(sample&&(e.key==='Home'||e.key==='End')){
      e.preventDefault();choose(e.key==='Home'?order[0]:order.at(-1),e.key==='Home'?-1:1);
    }else return;
    if(sample)samples[order.indexOf(requested)].focus({preventScroll:true});
  };
  // A tap opens a floor. A deliberate horizontal stroke can start anywhere
  // on the cutaway, even over a floor marker. Let the browser pan vertically.
  let start;
  figure.addEventListener('touchstart',e=>{
    const t=e.touches[0];
    start=e.touches.length===1?{x:t.clientX,y:t.clientY,id:t.identifier,top:scrollY}:null;
  },{passive:true});
  figure.addEventListener('touchcancel',()=>{start=null},{passive:true});
  figure.addEventListener('touchend',e=>{
    const from=start,t=e.changedTouches[0];
    start=null;
    if(!from||!t||t.identifier!==from.id||e.touches.length||Math.abs(scrollY-from.top)>10)return;
    const dx=t.clientX-from.x,dy=Math.abs(t.clientY-from.y);
    if(Math.abs(dx)<=55||dy>=30||Math.abs(dx)<=dy*2.4)return;
    if(e.cancelable)e.preventDefault();
    cycle(dx<0?1:-1);
  },{passive:false});
  function preview(k,anim=true){
    if(!order.includes(k))return;
    const same=show===k;
    show=k;
    buttons.forEach(el=>el.classList.toggle('looking',el.dataset.visit===k));
    if(site.mobile.matches)return;
    warm(k);
    $('p',gallery).textContent=titles[k].question;
    site.lab.mount(picture,k);
    if(!same&&anim&&active())gsap.fromTo(gallery.children,{y:14,opacity:.58},{y:0,opacity:1,duration:.42,ease:'power3.out',stagger:.035,overwrite:true,clearProps:'transform,opacity'});
  }
  opener.onclick=()=>{
    preview(current,false);
    selector.showModal();
    const chosen=buttons[order.indexOf(current)];
    chosen.focus({preventScroll:true});
    chosen.scrollIntoView({block:'nearest',behavior:'instant'});
    if(active())gsap.fromTo(selector,{opacity:0,y:24},{y:0,opacity:1,duration:.39,ease:'power3.out',overwrite:true,clearProps:'transform,opacity'});
  };
  site.mobile.addEventListener('change',()=>{if(selector.open)preview(show,false)});
  buttons.forEach((el,n)=>{
    el.onclick=()=>{
      const dir=n>order.indexOf(current)?1:-1;
      selector.close();choose(el.dataset.visit,dir);
    };
    el.onfocus=()=>preview(el.dataset.visit);
    el.onpointerenter=e=>{if(e.pointerType==='mouse')preview(el.dataset.visit)};
    el.onkeydown=e=>{
      const j={ArrowDown:n+1,ArrowUp:n-1,Home:0,End:buttons.length-1}[e.key];
      if(j===undefined)return;
      e.preventDefault();buttons[(j+buttons.length)%buttons.length].focus();
    };
  });
  $('.close',selector).onclick=()=>selector.close();
  selector.addEventListener('click',e=>{
    if(e.target!==selector)return;
    const b=selector.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)selector.close();
  });
  site.showroom={
    get current(){return current},
    room:key=>ready(roomUrl(key)),
    start(){
      const k=site.visit?.business||page();
      if(order.includes(k)&&k!=='coffee')choose(k,1,true);
      else if(!navigator.connection?.saveData){
        const soon=()=>warm('clinic');
        if('requestIdleCallback' in window)requestIdleCallback(soon,{timeout:1800});
        else setTimeout(soon,750);
      }
    }
  };
})();
