(() => {
  'use strict';
  const $=(q,r=document)=>r.querySelector(q);
  const all=(q,r=document)=>Array.from(r.querySelectorAll(q));
  const scene=$('#premium'),site=window.Maxima;
  if(!scene)return;
  const motion=()=>site.motion&&!site.reduced.matches;
  const time=$('.day time',scene),video=$('.sun video',scene),pause=$('.pause-film',scene);
  const sun=$('.sun',scene),edition=scene.closest('.edition');
  let visible=false,entered=false,paused=false,ready=false,failed=false;
  const allowed=()=>!site.reduced.matches&&!navigator.connection?.saveData&&!failed;
  function preload(){
    if(ready||!allowed())return;
    ready=true;video.muted=true;
    all('source',video).forEach(s=>s.src=s.dataset.src);video.load();
  }
  function setButton(){
    pause.setAttribute('aria-label',paused?'Воспроизвести фоновое видео':'Остановить фоновое видео');
    pause.dataset.state=paused?'stopped':'playing';
    pause.hidden=!(ready&&allowed());
  }
  function playback(){
    if(!allowed()){sun.classList.remove('rolling');pause.hidden=true}
    if(!allowed()||!visible||paused||document.hidden){
      if(!video.paused)video.pause();
      return;
    }
    preload();
    video.play()?.catch(e=>{
      if(e.name==='AbortError')return;
      if(e.name==='NotAllowedError'){paused=true;setButton();return}
      failed=true;sun.classList.remove('rolling');pause.hidden=true;
    });
  }
  video.addEventListener('playing',()=>{
    if(!allowed()||!visible||paused){video.pause();return}
    sun.classList.add('rolling');setButton();
  });
  video.addEventListener('error',()=>{failed=true;sun.classList.remove('rolling');pause.hidden=true});
  pause.onclick=()=>{paused=!paused;setButton();playback()};
  const startTime='08:59',endTime=time.dateTime;
  let roll;
  function setTime(value){
    time.classList.remove('ticking');
    time.textContent=value;
    time.setAttribute('aria-label',value);
  }
  if(motion())setTime(startTime);
  function morning(){
    if(entered)return;
    entered=true;
    if(!motion()){setTime(endTime);return}
    // Keep the leading zero and colon in register. Only the three changed
    // digits advance, from minutes to hours, once the clock itself is in view.
    const digits=[];
    time.classList.add('ticking');
    time.replaceChildren(...Array.from(startTime,(ch,i)=>{
      if(ch===endTime[i])return ch;
      const wheel=document.createElement('span');
      wheel.textContent=ch;wheel.dataset.next=endTime[i];
      wheel.setAttribute('aria-hidden','true');
      digits.unshift(wheel);
      return wheel;
    }));
    roll=gsap.to(digits,{yPercent:-100,delay:.42,duration:.69,stagger:.085,ease:'power3.inOut',onComplete:()=>{roll=null;setTime(endTime)}});
  }
  if('IntersectionObserver' in window){
    // A direct link can queue both the pre-scroll and post-scroll entries
    // in one update. The last entry is the view the reader actually sees.
    const near=new IntersectionObserver(entries=>{if(entries.at(-1).isIntersecting){preload();near.disconnect()}},{rootMargin:'470px 0px'});
    near.observe(scene);
    const live=new IntersectionObserver(entries=>{
      visible=entries.at(-1).isIntersecting;
      playback();
    });
    live.observe(scene);
    const clock=new IntersectionObserver(entries=>{
      const e=entries.at(-1);
      if(e.isIntersecting&&e.intersectionRatio>=.6){morning();clock.disconnect()}
    },{threshold:.6});
    clock.observe(time);
  }else{visible=true;playback();morning()}
  if(motion()&&edition){
    gsap.matchMedia().add('(prefers-reduced-motion:no-preference)',()=>{
      gsap.fromTo($('.daylight',sun),{scale:1.12,yPercent:-3},{scale:1,yPercent:0,ease:'none',scrollTrigger:{trigger:edition,start:'top bottom',end:'top top',scrub:.5}});
    });
  }
  site.reduced.addEventListener('change',()=>{
    if(site.reduced.matches){entered=true;roll?.kill();roll=null;setTime(endTime)}
    playback();
  });
  document.addEventListener('visibilitychange',playback);
  window.addEventListener('pageshow',playback);
  window.addEventListener('pagehide',()=>video.pause());

  const open=$('#showBrief'),brief=$('#brief'),close=$('.close',brief),buttons=all('.brief-items button',brief);
  const bars=$('.spark',brief),axis=$('.spark-labels',brief),note=$('#breakdown p',brief),shift=$('.change-date');
  const dock=$('.brief-foot',brief),wrap=$('.wrap',scene);
  function putControls(){
    if(!brief.hidden&&site.mobile.matches)dock.append(pause);
    else if(pause.parentElement!==scene)wrap.before(pause);
    open.firstChild.textContent=brief.hidden?'Посмотреть сводку':'Закрыть сводку';
  }
  site.mobile.addEventListener('change',putControls);
  const {report,profiles,money}=window.MaximaLedger;
  const saved=site.visit?.morning;
  let book=report(Object.hasOwn(profiles,saved?.sector)?saved.sector:'clinics',!!saved?.moved);
  let index=[0,1,2].includes(saved?.index)?saved.index:2,current=[],highlight=-1,held=-1,barAnim,mask,rendered;
  const names=['Клиника','Счёт','День'];
  const readings=['Выручка по точкам','Остаток на каждом счёте','Прогноз остатка по дням'];
  function totals(){
    names[0]=book.p.unit;
    $('.label',brief).textContent='Пример · Сеть из 5 '+book.p.group;
    $('b',buttons[0]).textContent=money(book.revenue);
    $('b',buttons[1]).textContent=money(book.balance);
    $('b',buttons[2]).textContent=book.first?'На '+book.first+'-й день':'Разрыва нет';
    buttons[2].classList.toggle('safe',!book.first);
    shift.setAttribute('aria-pressed',String(book.moved));
    $('span',shift).textContent=book.moved?'Вернуть платёж на '+book.shift.from+'-й день':'Сдвинуть платёж 1,5 млн ₽ на '+book.shift.to+'-й день';
  }
  const clearFocus=()=>{
    const over=$('i.point',bars);
    if(over)over.classList.remove('point');
    highlight=-1;
  };
  const caption=()=>{
    if(!current.length)return;
    const k=Math.max(0,highlight);
    const label=names[index]+' '+(k+1),value=money(current[k]*(index===2?1000:1));
    bars.setAttribute('aria-valuenow',String(k+1));
    bars.setAttribute('aria-valuetext',label+': '+value);
    axis.classList.toggle('active',highlight>=0);
    if(highlight>=0){
      axis.firstElementChild.textContent=label;
      axis.lastElementChild.textContent=value;
    }else{
      axis.firstElementChild.textContent=names[index]+' 1';
      axis.lastElementChild.textContent=names[index]+' '+current.length+(index===2?': '+money(current.at(-1)*1000):'');
    }
  };
  function point(i){
    if(i===highlight)return;
    clearFocus();
    if(i>=0&&i<current.length){highlight=i;bars.children[i].classList.add('point')}
    caption();
  }
  function draw(indexToShow,play=true){
    const same=index===indexToShow&&bars.childElementCount>0&&rendered===book.sector;
    rendered=book.sector;
    clearFocus();barAnim?.kill();
    index=indexToShow;
    const forecast=index===2;
    // Only the chart's forecast axis is in thousands. Do not add the shift twice.
    current=forecast?book.forecast.map(n=>n/1000):index===0?book.p.sales:book.p.accounts;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    shift.hidden=!forecast;
    const low=Math.min(...current),peak=Math.max(...current);
    const hi=forecast?4500:peak,lo=forecast?-1400:0;
    const rate=100/(hi-lo);
    bars.style.setProperty('--axis',(-lo*rate)+'%');
    if(!same){
      held=-1;
      bars.setAttribute('aria-label',readings[index]);
      bars.setAttribute('aria-valuemax',String(current.length));
      bars.replaceChildren(...current.map(()=>document.createElement('i')));
      axis.replaceChildren(document.createElement('span'),document.createElement('span'));
    }
    if(held>=0)point(held);else caption();
    const barsNow=Array.from(bars.children);
    const tick=(el,v)=>{
      el.style.height=Math.max(.75,Math.abs(v)*rate)+'%';
      el.style.bottom=((Math.min(v,0)-lo)*rate)+'%';
      el.classList.toggle('minus',v<0);
      el.dataset.position=v;
    };
    barsNow.forEach((el,i)=>el.classList.toggle('lowest',forecast&&current[i]===low));
    if(play&&motion()){
      const p={v:0};
      const from=barsNow.map(el=>same?+el.dataset.position||0:0);
      const paint=()=>barsNow.forEach((el,i)=>{
        const t=Math.min(1,Math.max(0,p.v*1.22-.22*i/current.length));
        tick(el,from[i]+(current[i]-from[i])*t);
      });
      paint();
      barAnim=gsap.to(p,{v:1,duration:.71,ease:'power2.out',onUpdate:paint});
    }else barsNow.forEach((el,i)=>tick(el,current[i]));
    if(forecast){
      note.innerHTML='Минимум за 14 дней: <b>'+money(book.low,true)+'</b> на '+book.minDay+'-й день. '+(!book.first?'Разрыва нет. Итог на 14-й день не изменился.':'Денег не хватит на '+book.first+'-й день. Что, если согласовать отсрочку?');
    }else if(index===0){
      note.innerHTML='За вчера: <b>'+money(book.revenue)+'</b>. '+book.p.unit+' № '+(current.indexOf(peak)+1)+': '+money(peak)+'. Это на '+money(peak-low)+' больше, чем у точки № '+(current.indexOf(low)+1)+'.';
    }else{
      note.innerHTML='На трёх счетах <b>'+money(book.balance)+'</b>. Сопоставьте остатки с ближайшими платежами, прежде чем выводить деньги.';
    }
  }
  const bound=i=>Math.max(0,Math.min(i,current.length-1));
  function examine(e,lock){
    const rect=bars.getBoundingClientRect();
    const n=bound(Math.floor((e.clientX-rect.left)*current.length/rect.width));
    if(lock)held=n;
    point(n);
  }
  bars.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)examine(e,true)});
  bars.addEventListener('pointermove',e=>{
    if(e.isPrimary&&(e.pointerType==='mouse'||e.buttons))examine(e,e.buttons===1);
  });
  bars.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')point(held)});
  bars.addEventListener('click',e=>{if(e.detail>0)examine(e,true)});
  bars.addEventListener('focus',()=>{if(highlight<0)point(Math.max(held,0))});
  bars.addEventListener('blur',()=>point(held));
  bars.addEventListener('keydown',e=>{
    const i=Math.max(0,highlight);
    const n={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i+1,ArrowDown:i-1,PageUp:i+3,PageDown:i-3,Home:0,End:current.length-1}[e.key];
    if(n===undefined)return;
    e.preventDefault();held=bound(n);point(held);
  });
  buttons.forEach((b,i)=>{
    b.onclick=()=>{draw(i);site.refresh()};
    b.onkeydown=e=>{
      if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
      e.preventDefault();
      const n={ArrowUp:(i+2)%3,ArrowDown:(i+1)%3,Home:0,End:2}[e.key];
      buttons[n].focus({preventScroll:true});buttons[n].click();
    };
  });
  function change(sector,moved,origin){
    if(!Object.hasOwn(profiles,sector))return;
    book=report(sector,!!moved);
    totals();
    if(!brief.hidden)draw(index,origin==='brief');
    scene.dispatchEvent(new CustomEvent('maxima:report',{detail:{origin}}));
    site.refresh();
  }
  shift.onclick=()=>change(book.sector,!book.moved,'brief');
  function toggle(on){
    open.setAttribute('aria-expanded',String(on));
    brief.hidden=!on;
    putControls();
    mask?.kill();
    if(on){
      draw(index);
      // The document stays at its final bounds while the contents unfold.
      // Otherwise scrollIntoView centres the translated sheet above the viewport.
      if(motion()){
        mask=gsap.timeline()
          .fromTo(brief,{opacity:.3,clipPath:'inset(0 0 45% 0)'},{opacity:1,clipPath:'inset(0 0 0% 0)',duration:.57,ease:'power3.out',clearProps:'opacity,clipPath'})
          .fromTo(all('h3,.brief-items,#breakdown',brief),{y:15},{y:0,duration:.55,ease:'power3.out',stagger:.055,clearProps:'transform'},0);
      }
      buttons[index].focus({preventScroll:true});
    }else{
      barAnim?.kill();open.focus({preventScroll:true});
      if(motion())site.appear($('.day',scene),11);
    }
    site.refresh();
    requestAnimationFrame(()=>{
      if(brief.hidden===on)return;
      const target=on?brief:open,b=target.getBoundingClientRect();
      // Seeing a strip of the next scene below the film is normal on a phone.
      // Only move a clipped control, allowing for the returning sticky header.
      const head=$('.film-on .sitehead');
      const inset=head&&(head.classList.contains('returned')||b.top<0)?head.offsetHeight:0;
      const gap=on?12:0;
      if(b.top>=inset+gap&&b.bottom<=innerHeight-gap)return;
      const room=innerHeight-inset-b.height;
      const top=inset+(on?Math.max(gap,room/2):Math.max(0,Math.min(room,b.top-inset)));
      window.scrollBy({top:b.top-top,behavior:motion()?'smooth':'instant'});
    });
  }
  open.onclick=()=>toggle(brief.hidden);
  close.onclick=()=>toggle(false);
  // Model state only. No free-text fields or chat history in navigation entries.
  site.morning={get report(){return book},get index(){return index},get open(){return !brief.hidden},
    move:()=>change(book.sector,!book.moved,'chat'),
    select:sector=>change(sector,false,'chat')};
  site.morningState=()=>({open:!brief.hidden,index,moved:book.moved,sector:book.sector,screen:site.demoScreen?.()});
  totals();
  if(saved?.open){
    brief.hidden=false;open.setAttribute('aria-expanded','true');putControls();draw(index,false);
  }
})();
