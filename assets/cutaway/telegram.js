// A local, interactive walkthrough. The only data source is the morning report.
(() => {
  'use strict';
  const stage=document.querySelector('#telegram'),site=window.Maxima;
  if(!stage||!site?.morning)return;
  const morning=site.morning, {money}=window.MaximaLedger;
  const $=(q,el=stage)=>el.querySelector(q);
  const all=(q,el=stage)=>Array.from(el.querySelectorAll(q));
  const film=document.querySelector('#premium');
  const device=$('#tgDevice'),glass=$('.tg-glass'),lock=$('.tg-lock'),banner=$('.tg-banner');
  const app=$('.tg-app'),chat=$('#botChat'),form=$('#botForm'),input=$('#botInput');
  const play=$('.tg-play'),next=$('.tg-next'),reset=$('.tg-reset'),live=$('.tg-live');
  const layout=$('.tg-layout'),index=$('.tg-index'),hint=$('.tg-hint'),rail=$('.tg-rail i'),counter=$('.tg-counter b');
  const steps=all('.tg-step'),sectors=all('[data-sector]');
  const chapters=steps.map(b=>b.dataset.chapter);
  const wide=matchMedia('(min-width:951px)'),fine=matchMedia('(hover:hover) and (pointer:fine)');
  const clamp=n=>Math.max(0,Math.min(1,n));
  const motion=()=>site.motion&&!site.reduced.matches;
  const parent=key=>({forecast:'digest',accounts:'digest',point:'points',bill:'payments',reply:'why',menu:'why'}[key]||key);
  const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const fmt=n=>n.toLocaleString('ru-RU');
  const warn=n=>n<0?'tg-warn':'';
  const line=(label,amount,style='')=>`<div class="tg-line"><span>${label}</span><b class="${style}">${amount}</b></div>`;
  const action=(id,title,extra='')=>`<button type="button" class="tg-action" data-tg="${id}" ${extra}>${title}</button>`;
  const ask=text=>`<button type="button" class="tg-action" data-ask-demo>${text}</button>`;
  const choices=(...items)=>`<div class="tg-choices">${items.join('')}</div>`;
  const prompt=text=>`<div class="tg-me">${safe(text)}</div>`;
  const message=(title,body,after='')=>`<div class="tg-reply"><div class="tg-bubble"><h3>${title}</h3>${body}</div>${after}</div>`;
  const risk=r=>r.first?`Денег не хватит на ${r.first}-й день.`:'На все платежи хватит.';
  const navTitle=key=>$('b',steps[Math.max(0,chapters.indexOf(parent(key)))]).textContent;
  const detailLink=(id,title,value,explain,alert=false)=>`<button class="tg-detail" type="button" data-tg="${id}">
    <span><b>${title}</b><small>${explain}</small></span><strong class="${alert?'tg-warn':''}">${value}</strong></button>`;

  function digest(r){
    return message('Сводка за 7 декабря',`<p class="tg-focus">${money(r.revenue)}</p>
      <p>Выручка сети при плане ${money(r.plan)}</p>
      ${line('Прибыль за день',money(r.profit),warn(r.profit))}
      ${line('Сейчас на счетах',money(r.balance))}
      <p class="tg-insight">${risk(r)} Минимум на ${r.minDay}-й день: <b class="${warn(r.low)}">${money(r.low,true)}</b>.</p>`,
      choices(action('points','По точкам'),action('forecast','Прогноз на 14 дней'),action('accounts','Остатки')));
  }
  function accounts(r){
    return message('Деньги на утро 8 декабря',r.p.accounts.map((n,i)=>line('Счёт №'+(i+1),money(n))).join('')+
      line('Всего',money(r.balance))+'<p>'+risk(r)+'</p>',choices(action('forecast','Проверить прогноз'),action('payments','Ближайшие счета')));
  }
  function points(r){
    return message('Пять точек за 7 декабря',`<div class="tg-matrix">
      <div><span>Точка</span><span>Выручка, ₽</span><span>К плану</span><span>Прибыль, ₽</span></div>
      ${r.points.map(x=>`<button type="button" data-tg="point:${x.number}" aria-label="${x.name}. Выручка ${money(x.revenue)}. Выполнение плана ${x.rate}%. Прибыль ${money(x.profit)}">
        <b>№${x.number}</b><span>${fmt(x.revenue)}</span><span>${x.rate}%</span><b class="${warn(x.profit)}">${fmt(x.profit).replace('-','−')}</b></button>`).join('')}</div>`,
      choices(action('why','Почему точка №'+r.lagging.number+' в минусе?'),action('alerts','Сигналы')));
  }
  function point(r,n){
    const x=r.points[n-1];
    return message(x.name+' · 7 декабря',
      line('Выручка',money(x.revenue))+line('План',money(x.plan))+line('Расходы',money(x.expenses))+
      line('Прибыль',money(x.profit,true),warn(x.profit))+
      `<p>${x.profit<0?r.p.reason:'Выполнение плана по выручке: '+x.rate+'%.'}</p>`,
      choices(action('points','Все точки'),action('why','Разобрать убыток')));
  }
  function alerts(r){
    const x=r.lagging,b=r.invoices.find(i=>i.extra);
    return message('На что обратить внимание',
      detailLink('why',x.name,money(x.profit,true),`Выручка ниже плана на ${money(x.plan-x.revenue)}`,true)+
      detailLink('bill:'+b.id,'Счёт №'+b.id,'+'+money(b.extra),'Превышение лимита: '+b.name.toLowerCase(),true)+
      detailLink('forecast','Остаток на '+r.minDay+'-й день',money(r.low,true),risk(r),!!r.first));
  }
  function why(r){
    const p=r.p,x=r.lagging;
    return message('Убыток: '+money(-x.profit),
      `<p>${p.reason}</p>${line('Выручка',money(x.revenue))}${line('Расходы',money(x.expenses))}
      ${line('Недобор выручки',money(x.plan-x.revenue))}
      <p>${p.action}</p>`,choices(ask('Кто лидер?'),ask('Хватит ли денег?')));
  }
  // One fixed scale across all three invoices. A mark at 100% separates
  // money in the budget from the part that requires another decision.
  const meter=(id,summary=false)=>`<div class="tg-meter" data-for="${id}">
    <div aria-hidden="true"><i></i><i></i><i></i></div>
    ${summary?'<div class="tg-meter-caption" aria-live="polite" aria-atomic="true"><span></span><b></b></div>':''}</div>`;
  function inspectBill(id){
    const graph=$('.tg-meter');
    if(!graph||graph.dataset.current===String(id))return;
    const {invoices}=morning.report;
    const x=invoices.find(b=>b.id===id);
    if(!x)return;
    const scale=Math.max(120,...invoices.map(b=>b.percent));
    const total=x.used+x.amount,left=x.budget-total;
    graph.dataset.current=String(id);
    graph.style.setProperty('--cut',10000/scale+'%');
    graph.style.setProperty('--used',x.used/x.budget*100/scale);
    graph.style.setProperty('--sum',Math.min(100,x.percent)/scale);
    graph.style.setProperty('--extra',Math.max(0,x.percent-100)/(scale-100));
    const caption=$('.tg-meter-caption',graph);
    if(!caption)return;
    all('.tg-invoices button').forEach(b=>b.classList.toggle('is-inspected',b.dataset.tg==='bill:'+id));
    $('span',caption).textContent='С №'+x.id+': '+fmt(total)+' из '+money(x.budget);
    const value=$('b',caption);
    value.textContent=left<0?'Сверх лимита '+money(-left):left>0?'Останется '+money(left):'Лимит исчерпан';
    value.classList.toggle('tg-warn',left<0);
  }
  function payments(r){
    const issue=r.invoices.find(x=>x.extra);
    return message('Счета на ближайшие три дня',
      '<div class="tg-invoices">'+r.invoices.map(x=>detailLink('bill:'+x.id,'№'+x.id+' · '+x.name,money(x.amount),
        `День ${x.day} · ${x.percent}% лимита${x.extra?'<span class="tg-excess"> · сверх на '+money(x.extra)+'</span>':''}`,!!x.extra)).join('')+
      '</div>'+meter(issue.id,true),
      choices(action('bill:'+issue.id,'Разобрать превышение'),action('desk','Календарь')));
  }
  function bill(r,id){
    const x=r.invoices.find(b=>b.id===id);
    return message('№'+id+' · '+x.what,
      line('Бюджет на месяц',money(x.budget))+line('Использовано',money(x.used))+
      line('Новый счёт',money(x.amount))+line('С учётом счёта',money(x.used+x.amount)+' · '+x.percent+'%',x.extra?'tg-warn':'')+meter(id)+
      `<p>${x.extra?'Сверх лимита '+money(x.extra)+'. Уточните объём закупки до оплаты.':'Сумма укладывается в лимит.'} Счёт уже учтён в прогнозе.</p>`,
      choices(action('payments','Все счета'),action('desk','Платёжный календарь')));
  }
  function calendar(r,desk,day){
    const {shift,low,minDay,forecast,moved}=r;
    const floor=-1400000,scale=100/(4500000-floor);
    return message(desk?'Прогноз на 8–21 декабря':'Остаток на 14 дней',
      `<p>${risk(r)} Минимум: <b class="${warn(low)}">${money(low,true)}</b> на ${minDay}‑й день.</p>
       <div class="tg-plot" style="--zero:${-floor*scale}%">
         ${forecast.map((v,i)=>`<i class="${v<0?'below':''} ${i===day-1?'picked':''}" style="height:${Math.abs(v)*scale}%;bottom:${(Math.min(v,0)-floor)*scale}%"></i>`).join('')}
         <input type="range" min="1" max="14" step="1" value="${day}" id="tgDay" aria-label="День платёжного календаря">
       </div>
       <div class="tg-caption">${line('День '+day,money(forecast[day-1]))}</div>
       <p>Платёж поставщику: 1,5 млн ₽ на ${moved?shift.to:shift.from}‑й день. Итог на 14‑й день: ${money(forecast.at(-1))}.</p>`,
      choices(action('move',moved?'Вернуть на 6-й день':'Перенести на 12-й день','aria-pressed="'+moved+'"'),
        desk?action('export','Скачать CSV'):action('desk','В кабинет')));
  }
  function cabinet(r,kind){
    const buttons=[['calendar','Календарь'],['flow','Деньги'],['income','Прибыль']];
    const switches=`<div class="tg-views" role="group" aria-label="Отчёты">${buttons.map(([id,title])=>
      action('sheet:'+id,title,'aria-pressed="'+(kind===id)+'"')).join('')}</div>`;
    if(kind==='calendar')return switches+calendar(r,true,day||r.minDay);
    const [head,...data]=window.MaximaLedger.sheet(r,kind);
    const rows=kind==='flow'?data.map(([label,v])=>line(label,money(v))).join(''):
      `<table class="tg-pnl"><thead><tr><th>Точка</th><th>Выручка</th><th>Расходы</th><th>Прибыль</th></tr></thead>
        <tbody>${data.map(([name,...values])=>`<tr><th>${name.includes('№')?name.slice(name.indexOf('№')):name}</th>
          ${values.map(v=>`<td class="${warn(v)}">${fmt(v).replace('-','−')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    return switches+message(kind==='flow'?head[0]:'7 декабря, ₽',rows,choices(action('export','Скачать CSV')));
  }
  function topics(){
    return message('О чём спросить?',
      '<p>Выберите вопрос или напишите свой по данным этой сети.</p>',
      choices(ask('Где больше выручка?'),ask('Почему точка №4 в минусе?'),ask('Хватит ли денег?'),
        ask('Какой счёт выше лимита?'),ask('Сколько на счетах?'),ask('Какая прибыль?')));
  }
  function answer(r,value){
    const q=value.toLowerCase().replaceAll('ё','е'),who=prompt(value);
    const top=r.points.reduce((a,b)=>a.revenue>b.revenue?a:b);
    const branch=q.match(/(?:№\s*|(?:точк|клиник|кафе|магазин)\S*\s*)(\d{1,2})(?!\d)/u);
    const invoice=r.invoices.find(i=>q.includes(String(i.id)));
    let body;
    if(invoice)body=bill(r,invoice.id);
    else if(branch&&+branch[1]>0&&+branch[1]<=r.points.length){
      body=+branch[1]===r.lagging.number&&/почему|причин|минус|убыт/u.test(q)?why(r):point(r,+branch[1]);
    }else if(branch)body=message('Такой точки в примере нет','<p>У сети «'+r.p.title+'» пять точек.</p>',choices(action('points','Показать точки')));
    else if(/лимит|превыш|сверх|бюджет|материал|420/u.test(q))body=bill(r,420);
    else if(/на счет|баланс|сегодня|сейчас|сколько денег/u.test(q))body=accounts(r);
    else if(/разрыв|хватит|касс|прогноз|денег|деньг|сдви|перен|остат|отсроч|календар/u.test(q))body=calendar(r,false,r.minDay);
    else if(/плат[её]|оплат|счет/u.test(q))body=payments(r);
    else if(/просел|потер|минус|хуж|почему|убыт|слаб|неяв/u.test(q))body=why(r);
    else if(/лучш|лидер|больш|макс|сильн/u.test(q))body=message('Лидер по выручке: '+top.name,
      line('Выручка',money(top.revenue))+line('Прибыль',money(top.profit)),choices(action('points','Все точки')));
    else if(/точк|клиник|ресторан|магазин|кафе|филиал/u.test(q))body=points(r);
    else if(/прибыл|заработ|расход|затрат/u.test(q))body=message('Результат сети за 7 декабря',
      line('Выручка',money(r.revenue))+line('Расходы',money(r.revenue-r.profit))+line('Прибыль',money(r.profit)),
      choices(action('points','Сравнить точки'),ask('Сколько на счетах?')));
    else if(/выруч|оборот|план|продаж|сводк|доход|вчера|отчет|дайджест/u.test(q))body=digest(r);
    else body=message('В демо нет ответа на этот вопрос',
      '<p>Могу показать выручку и прибыль, остатки, счета или прогноз на 14 дней.</p>',choices(action('menu','Примеры вопросов')));
    return who+body;
  }
  // UTF-8, semicolon-separated and plain numeric values, ready for a spreadsheet.
  function download(r){
    const csv=window.MaximaLedger.sheet(r,pane);
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\ufeff',csv.map(row=>row.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    a.download='Maxima-'+r.sector+'-'+pane+'-day-'+(r.moved?r.shift.to:r.shift.from)+'.csv';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    live.textContent='Отчёт подготовлен для скачивания';
  }

  let view='lock',day=0,freeText='',trail=[],slide=-1,running=false,timer,unload,pane='calendar';
  const key=()=>view.split(':')[0];
  function content(r){
    const n=Number(view.split(':')[1]);
    switch(key()){
      case 'digest':return digest(r);
      case 'accounts':return accounts(r);
      case 'points':return points(r);
      case 'point':return point(r,n);
      case 'alerts':return alerts(r);
      case 'why':return prompt('Почему точка №'+r.lagging.number+' в минусе?')+why(r);
      case 'menu':return topics();
      case 'reply':return answer(r,freeText);
      case 'payments':return payments(r);
      case 'bill':return bill(r,n);
      case 'desk':return cabinet(r,pane);
      case 'forecast':return calendar(r,false,day||r.minDay);
    }
  }
  function pickDay(preview=0){
    const range=$('#tgDay');
    if(!range)return;
    const n=preview||Number(range.value),balance=morning.report.forecast[n-1],amount=money(balance);
    if(!preview){
      day=n;
      range.setAttribute('aria-valuetext','День '+n+': '+amount);
    }
    all('.tg-plot i').forEach((bar,i)=>bar.classList.toggle('picked',i===n-1));
    $('.tg-caption span').textContent='День '+n;
    const value=$('.tg-caption b');
    value.textContent=amount;
    value.classList.toggle('tg-warn',balance<0);
  }
  function updateTransport(){
    const done=slide===chapters.length-1;
    play.dataset.mode=running?'pause':'play';
    $('span',play).textContent=running?'Пауза':done?'Повторить':slide<0?'Смотреть демо':'Продолжить';
    next.title=done?'В начало':'Следующий шаг';
    next.setAttribute('aria-label',next.title);
    stage.classList.toggle('is-playing',running);
  }
  function stop(){
    clearTimeout(timer);
    if(!running)return;
    running=false;updateTransport();
  }
  function render(effect=true){
    const r=morning.report,locked=view==='lock',waking=!locked&&!lock.hidden&&!lock.inert;
    const scrolling=effect==='down'||effect==='up',direction=effect==='up'?-1:1;
    const active=locked?'digest':parent(key());
    steps.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.chapter===active)));
    sectors.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sector===r.sector)));
    slide=locked?-1:chapters.indexOf(active);
    counter.textContent=Math.max(1,slide+1);
    progress((slide+1)/chapters.length);
    updateTransport();
    device.dataset.screen=key();
    $('b',$('.tg-bar')).textContent=view==='desk'?'Кабинет':'Maxima Premium';
    $('.tg-status').textContent='«'+r.p.title+'»'+(view==='desk'?' · финдиректор':' · демо-бот');
    $('small',banner).textContent='Сводка за 7 декабря готова';
    form.hidden=view==='desk';
    live.textContent=locked?'Открыть уведомление':r.p.label+'. '+navTitle(key());
    const focusInside=chat.contains(document.activeElement)||lock.contains(document.activeElement);
    unload?.cancel();unload=null;
    lock.inert=!locked;lock.hidden=!locked;
    app.hidden=locked;
    if(!locked){
      chat.innerHTML=content(r);
      const graph=$('.tg-meter');
      if(graph)inspectBill(Number(graph.dataset.for));
      pickDay();
      chat.scrollTop=0;
      if(effect&&motion()){
        const a={duration:scrolling?260:390,easing:'cubic-bezier(.16,1,.3,1)'};
        if(waking){
          lock.hidden=false;
          unload=lock.animate([{transform:'translateY(0)'},{transform:'translateY(-103%)'}],{...a,duration:scrolling?350:520});
          unload.onfinish=()=>{lock.hidden=true;unload=null};
          app.animate([{transform:'scale(.94)'},{transform:'scale(1)'}],{...a,duration:scrolling?360:540});
        }
        const reply=$('.tg-reply');
        if(reply)reply.animate([{opacity:.35,transform:'translateY('+direction*13+'px)'},{opacity:1,transform:'none'}],{...a,delay:waking&&!scrolling?120:0,fill:'backwards'});
        all('.tg-detail,.tg-matrix button,.tg-plot i').forEach((el,i)=>el.animate(
          el.tagName==='I'?[{transform:'scaleY(.05)'},{transform:'scaleY(1)'}]:[{opacity:.25,transform:'translateY('+direction*6+'px)'},{opacity:1,transform:'none'}],
          {...a,delay:scrolling?i*11:45+i*25,fill:'backwards'}));
      }
      if(focusInside)chat.focus({preventScroll:true});
    }else{
      chat.replaceChildren();
      if(effect==='up'&&motion())lock.animate([{opacity:.52,transform:'translateY(-14px)'},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out'});
      if(app.contains(document.activeElement))banner.focus({preventScroll:true});
    }
    stage.dispatchEvent(new Event('maxima:screen'));
  }
  function open(target,log=true,effect=true,align=true){
    if(log&&view!==target){
      // Retain only navigation commands. Never put a person's question in history.
      trail.push(key()==='reply'?'menu':view);
      if(trail.length>14)trail.shift();
    }
    if(target!=='reply')freeText='';
    view=target;day=0;pane='calendar';
    render(effect);
    if(align)alignChapter();
  }
  function previous(){
    stop();open(trail.pop()||'lock',false);
  }
  function revealDevice(){
    // A chapter can be opened as soon as its label enters the viewport.
    // Finish the approach on request, keeping the glass in the same place.
    const gap=stage.getBoundingClientRect().top;
    if(stride&&(gap>1||gap<-run-1)){
      landing=true;
      if(gap>1)site.jump(stage);
      else{marker.style.top=run+'px';site.jump(marker)}
      return;
    }
    if(pair.classList.contains('is-passing')){
      site.jump(stage);
      return;
    }
    const b=device.getBoundingClientRect();
    if(b.top<-20||b.bottom>innerHeight+24)device.scrollIntoView({block:'center',behavior:motion()?'smooth':'instant'});
  }
  function jump(to){
    stop();
    if(to.startsWith('sheet:')){
      pane=to.slice(6);render();
      $('.tg-views [aria-pressed=true]').focus({preventScroll:true});
      return;
    }
    if(to==='export'){download(morning.report);return}
    if(to==='move'){
      const focus=document.activeElement=== $('[data-tg="move"]');
      const y=chat.scrollTop;
      morning.move();
      if(focus)$('[data-tg="move"]')?.focus({preventScroll:true});
      chat.scrollTop=y;
      return;
    }
    open(to);
    revealDevice();
  }
  function question(value){
    stop();
    const text=value.trim().slice(0,180);
    input.value='';
    if(!text){open('menu');return}
    freeText=text;open('reply');
    if(matchMedia('(pointer:coarse)').matches)input.blur();
  }
  function arm(){
    clearTimeout(timer);
    if(slide===chapters.length-1){stop();return}
    timer=setTimeout(()=>{
      if(!running)return;
      open(chapters[slide+1]);arm();
    },6800);
  }
  play.onclick=()=>{
    if(running){stop();return}
    if(slide<0||slide===chapters.length-1){trail=[];open('digest')}
    running=true;updateTransport();revealDevice();arm();
  };
  next.onclick=()=>jump(chapters[(slide+1)%chapters.length]);
  reset.onclick=()=>{
    stop();trail=[];view='lock';day=0;freeText=input.value='';
    morning.select(morning.report.sector);alignChapter();revealDevice();
  };
  steps.forEach((b,i)=>{
    b.onclick=()=>{
      if(view===b.dataset.chapter){stop();alignChapter();revealDevice()}
      else jump(b.dataset.chapter);
    };
    b.onkeydown=e=>{
      const d=['ArrowDown','ArrowRight'].includes(e.key)?1:['ArrowUp','ArrowLeft'].includes(e.key)?-1:0;
      if(!d)return;
      e.preventDefault();const btn=steps[(i+d+steps.length)%steps.length];
      btn.focus({preventScroll:true});btn.click();
    };
  });
  sectors.forEach(b=>b.onclick=()=>{
    stop();
    if(b.dataset.sector===morning.report.sector)return;
    trail=[];freeText=input.value='';day=0;
    if(view==='reply')view='menu';
    if(view==='lock')view='digest';
    morning.select(b.dataset.sector);
    alignChapter();revealDevice();
  });
  banner.onclick=()=>jump('digest');
  $('.tg-back').onclick=previous;
  $('.tg-questions').onclick=()=>jump('menu');
  form.onsubmit=e=>{e.preventDefault();question(input.value)};
  form.addEventListener('focusin',stop);
  chat.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-ask-demo'))question(button.textContent);
    else if(button.dataset.tg)jump(button.dataset.tg);
  });
  chat.addEventListener('input',e=>{if(e.target.id==='tgDay'){stop();pickDay()}});
  // A pointer can sample a bar without changing the day chosen with a key,
  // click or drag. The selected value reappears as soon as it leaves.
  function invoiceUnder(target){
    const row=target.closest('.tg-invoices [data-tg]');
    if(row)inspectBill(Number(row.dataset.tg.split(':')[1]));
  }
  chat.addEventListener('focusin',e=>invoiceUnder(e.target));
  chat.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||e.buttons||!fine.matches)return;
    if(e.target.id!=='tgDay'){invoiceUnder(e.target);return}
    const r=e.target.getBoundingClientRect(),n=Number(e.target.max);
    const preview=Math.min(n,1+Math.floor(clamp((e.clientX-r.left)/r.width)*n));
    if(!$('.tg-plot i:nth-child('+preview+')')?.classList.contains('picked'))pickDay(preview);
  },{passive:true});
  chat.addEventListener('pointerout',e=>{if(e.target.id==='tgDay')pickDay()});
  stage.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||view==='lock'||e.isComposing)return;
    e.stopPropagation();
    if(document.activeElement===input&&input.value){input.value='';return}
    previous();
  });
  stage.addEventListener('wheel',()=>{stop();bypass=false;cancelAim()},{passive:true});
  film.addEventListener('maxima:report',e=>{stop();render(e.detail.origin==='chat')});
  $('.in-chat',film).addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey)return;
    stop();trail=[];open(['points','accounts','forecast'][morning.index],false,false,false);
    landing=!!stride;
  });
  $('.tg-skip').addEventListener('click',()=>{stop();bypass=true});
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{
    if(!entries.at(-1).isIntersecting)stop();
  }).observe(device);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',()=>{stop();freeText=input.value='';if(view==='reply')open('menu',false,false,false)});
  site.demoScreen=()=>chapters.includes(key())||['forecast','accounts'].includes(key())?key():view==='lock'?'lock':parent(key());
  const saved=site.visit?.morning?.screen;
  if(chapters.includes(saved)||['forecast','accounts'].includes(saved))view=saved;
  const pair=stage.parentElement,sun=$('.sun',film),clock=$('time',film);
  const copy=$('.tg-handoff',pair),target=$('.tg-hour'),heading=$('.day h1,.day h2',film);

  // Normal document scroll is the timeline. A separate, non-sticky marker
  // lets the same anchor helper work with both native scrolling and Lenis.
  const marker=document.createElement('span'),lead=.36;
  marker.className='tg-marker';
  marker.setAttribute('aria-hidden','true');
  stage.append(marker);
  let stride,run=0,slot=-2,bypass=false,landing=false;
  const canAim=()=>fine.matches&&wide.matches&&motion();
  const distance=i=>i<0?0:Math.round((i+lead+.5)*stride);
  function progress(value){
    rail.style.transform='scaleX('+clamp(value).toFixed(4)+')';
  }
  function configure(){
    // No pin when the last action would be below the fold, including at
    // larger browser font sizes. The sticky layout has the same size at rest.
    const fits=motion()&&wide.matches&&innerHeight>=650&&Math.abs(layout.offsetHeight-innerHeight)<=1;
    const pace=fits?Math.round(Math.max(168,Math.min(222,innerHeight*.21))):0;
    const text=pace?(canAim()?'Листайте или наведите курсор':'Листайте или выберите раздел'):
      canAim()?'Наведите курсор на раздел':'Выберите раздел';
    if(hint.textContent!==text)hint.textContent=text;
    if(pace===stride)return;
    stride=pace;run=Math.round(stride*(chapters.length+lead));
    stage.classList.toggle('is-live',!!stride);
    stage.classList.toggle('is-rest',!stride);
    stage.style.setProperty('--run',run+'px');
    stage.classList.remove('is-reading');
    bypass=landing=false;slot=-2;
    if(!stride)progress((slide+1)/chapters.length);
    site.refresh();
  }
  function alignChapter(){
    if(!stride||bypass)return;
    const y=-stage.getBoundingClientRect().top;
    // Only move between two identical, fully pinned frames. Never pull a
    // reader back into the scene or scroll the page in response to a wheel.
    if(y<-1||y>run+1){landing=true;return}
    landing=false;
    slot=slide;
    const to=distance(slide);
    if(Math.abs(y-to)<=1)return;
    marker.style.top=to+'px';
    site.jump(marker,true);
  }
  function follow(gap){
    if(!stride)return;
    const y=-gap,inside=y>=-1&&y<=run+1;
    stage.classList.toggle('is-reading',inside);
    // Sentinels -2 and length mean before and after. -1 is the notification.
    const previous=slot;
    slot=y<-1?-2:y>run+1?chapters.length:Math.min(chapters.length-1,Math.floor(y/stride-lead));
    if(bypass){
      if(!inside)bypass=false;
      return;
    }
    // A chapter can be requested before the film settles, or from the
    // expanded report. Finish that approach first, then match its position.
    if(landing&&inside){
      landing=false;
      if(slot<0||slot===chapters.length-1){alignChapter();return}
    }
    const reverseExit=slot===-2&&previous>=0&&previous<chapters.length;
    const entering=slot===-1&&previous===-2;
    if(slot!==previous&&!entering&&(inside||reverseExit)){
      const step=Math.max(-1,slot);
      if(step!==slide){
        stop();
        trail=step<0?[]:['lock',...chapters.slice(0,step)];
        open(chapters[step]||'lock',false,reverseExit?false:slot>previous?'down':'up',false);
      }
    }
    if(inside&&slot===slide)progress(y/distance(chapters.length-1));
  }

  // A real move with a short dwell, not pointerenter: scrolling past a
  // stationary cursor must never select a different row. Keep the chosen
  // chapter open while crossing to the glass to inspect it.
  let aimed,hoverTimer;
  function cancelAim(){
    clearTimeout(hoverTimer);
    aimed?.classList.remove('is-aimed');aimed=null;
  }
  function mayPreview(){
    return canAim()&&!running&&!document.hidden&&(!mode||stage.getBoundingClientRect().top<.09*innerHeight)&&!input.value&&
      !form.contains(document.activeElement)&&!chat.querySelector(':focus-visible');
  }
  index.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||e.buttons||!mayPreview())return;
    const row=e.target.closest('.tg-step');
    if(row===aimed)return;
    cancelAim();
    if(!row||row.dataset.chapter===view)return;
    aimed=row;row.classList.add('is-aimed');
    hoverTimer=setTimeout(()=>{
      cancelAim();
      if(mayPreview()&&row.matches(':hover'))open(row.dataset.chapter);
    },155);
  },{passive:true});
  index.addEventListener('pointerleave',cancelAim);
  stage.addEventListener('pointerdown',cancelAim,{passive:true});
  stage.addEventListener('keydown',cancelAim);
  window.addEventListener('blur',cancelAim);

  // The rim and bakery photograph move at different depths. No perpetual
  // ticker, and neither the controls nor their hit areas ever rotate.
  let lookFrame=0,x=0,y=0,dx=0,dy=0;
  function look(){
    lookFrame=0;
    x+=(dx-x)*.12;y+=(dy-y)*.12;
    const done=Math.abs(dx-x)+Math.abs(dy-y)<.002;
    if(done){x=dx;y=dy}
    device.classList.toggle('is-looking',!!(x||y));
    device.style.setProperty('--look-x',x.toFixed(4));
    device.style.setProperty('--look-y',y.toFixed(4));
    device.style.setProperty('--look-scale',1+.055*Math.max(Math.abs(x),Math.abs(y)));
    if(!done)lookFrame=requestAnimationFrame(look);
  }
  function rest(now=false){
    dx=dy=0;
    if(now){
      cancelAnimationFrame(lookFrame);lookFrame=x=y=0;
      device.classList.remove('is-looking');
    }else if(!lookFrame&&(x||y))lookFrame=requestAnimationFrame(look);
  }
  device.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||e.buttons||!canAim()||mode)return;
    const b=device.getBoundingClientRect();
    dx=clamp((e.clientX-b.left)/b.width)*2-1;
    dy=clamp((e.clientY-b.top)/b.height)*2-1;
    if(!lookFrame)lookFrame=requestAnimationFrame(look);
  },{passive:true});
  device.addEventListener('pointerleave',()=>rest());
  window.addEventListener('blur',()=>rest(true));

  // Touch keeps native vertical travel and zoom. A deliberate horizontal
  // swipe on the glass changes chapter, but never on the calendar slider.
  let finger=null,swiped=false;
  device.addEventListener('pointerdown',e=>{
    stop();swiped=false;
    finger=e.pointerType==='touch'&&e.isPrimary&&!e.target.closest('form,input,.tg-plot')?
      {id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  },{passive:true});
  device.addEventListener('pointercancel',()=>{finger=null});
  device.addEventListener('pointerup',e=>{
    if(!finger||e.pointerId!==finger.id)return;
    const h=e.clientX-finger.x,v=e.clientY-finger.y;
    finger=null;
    if(Math.abs(h)<46||Math.abs(h)<1.6*Math.abs(v))return;
    swiped=true;
    const i=slide+(h<0?1:-1);
    if(i>=-1&&i<chapters.length)open(chapters[i]||'lock');
  },{passive:true});
  device.addEventListener('click',e=>{
    if(swiped&&e.detail){e.preventDefault();e.stopPropagation();swiped=false}
  },true);

  // The film's landing point is relative to the sticky layout, not to the
  // start of the longer section. It stays correct when resizing mid-demo.
  const ease=(a,b,p)=>{const t=clamp((p-a)/(b-a));return t*t*(3-2*t)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const shift=(x,y,k)=>`translate3d(${x}px,${y}px,0) scale(${k})`;
  let frame=0,near=false,bounds,last=-1,mode='';
  let reading=false,restoreFrame=0,viewportW=innerWidth,viewportH=innerHeight;
  function clear(){
    pair.classList.remove('is-passing','has-panel');
    copy.hidden=true;
    for(const key of ['--lift','--reveal','--dimming','--notify','--clock-in'])pair.style.removeProperty(key);
    for(const key of ['opacity','clip-path','transform'])sun.style.removeProperty(key);
    $('.tg-still').style.removeProperty('transform');
    mode='';
  }
  function measure(){
    clear();
    const start=film.getBoundingClientRect(),end=layout.getBoundingClientRect();
    const from=clock.getBoundingClientRect(),to=target.getBoundingClientRect();
    const plate=glass.getBoundingClientRect(),h=Math.min(start.height,innerHeight);
    const title=heading.getBoundingClientRect();
    bounds={
      h,w:start.width,height:start.height,top:start.height-h,
      gx:plate.left-start.left,gy:plate.top-end.top,gw:plate.width,gh:plate.height,
      x:from.left-start.left,y:from.top-start.top,px:parseFloat(getComputedStyle(clock).fontSize),
      tx:to.left-start.left,ty:to.top-end.top,pt:parseFloat(getComputedStyle(target).fontSize),
      r:parseFloat(getComputedStyle(glass).borderTopLeftRadius),
      heading:title.top-start.top,
      wide:start.width>950&&h>=600&&!morning.open&&(view!=='lock'||to.width>0)&&start.height<=1.12*h
    };
    last=-1;
  }
  function paint(){
    frame=0;
    if(restoreFrame)return;
    const gap=near?stage.getBoundingClientRect().top:Infinity;
    reading=near&&(stride?gap<=1&&gap>=-run-1:Math.abs(gap)<.32*innerHeight);
    if(!motion()||!near){
      if(mode)clear();
      last=-1;return;
    }
    follow(gap);
    if(!bounds)measure();
    const b=bounds;
    const p=gap<=1?1:gap>=b.h-1?0:clamp(1-gap/b.h);
    if(p===last)return;
    last=p;
    if(p<=0||p>=1){if(mode)clear();return}
    if(!mode)rest(true);
    if(!b.wide){
      // Narrow phones and the expanded balance sheet have their own natural
      // reading order. A short match cut avoids dragging type across controls.
      mode='compact';
      const a=ease(.12,.86,p);
      sun.style.transform=shift(b.w*.032*a,b.h*.13*a,1-.064*a);
      sun.style.opacity=1-.96*a;
      sun.style.clipPath='inset(0 round '+24*a+'px)';
      $('.tg-still').style.transform='scale('+(1.14-.14*ease(.12,.94,p))+')';
      if(!morning.open&&b.w<951)pair.style.setProperty('--clock-in',ease(.42,.605,p));
      pair.style.setProperty('--notify',ease(.48,.82,p));
      return;
    }
    if(mode!=='wide'){pair.classList.add('is-passing');mode='wide'}
    const locked=view==='lock';
    const edge=ease(.03,.695,p),reveal=locked?ease(.61,.76,p):ease(.39,.65,p);
    // Crop at the same focal point as object-fit:cover, with no anamorphic stretch.
    const w=mix(b.w,b.gw,edge),h=mix(b.height,b.gh,edge),k=Math.max(w/b.w,h/b.height);
    const cropX=Math.max(0,b.w-w/k),cropY=Math.max(0,b.height-h/k);
    const x=b.gx*edge-.62*cropX*k;
    const y=b.height-gap+mix(-b.top,b.gy,ease(.23,.695,p))-.54*cropY*k;
    sun.style.transform=shift(x,y,k);
    sun.style.clipPath=`inset(${cropY*.54}px ${cropX*.38}px ${cropY*.46}px ${cropX*.62}px round ${b.r*edge/k}px)`;
    sun.style.opacity=1-reveal;
    pair.style.setProperty('--dimming',.56*ease(.02,.69,p));
    pair.style.setProperty('--reveal',reveal);
    pair.style.setProperty('--lift',-gap+'px');
    pair.style.setProperty('--notify',ease(.71,.935,p));
    pair.classList.toggle('has-panel',reveal>.6);
    if(!locked){copy.hidden=true;return}
    // Start above the film title, cross the shopfront, then settle on the
    // tablet's clock, which uses the same typeface and tabular figures.
    const turn=Math.min(.36,Math.max(.18,(b.heading-b.top-b.pt*.96-45)/b.h));
    const across=ease(0,turn,p),down=ease(turn,.695,p);
    const middle=Math.min(40,b.heading-b.top-turn*b.h-b.pt*.96-14);
    const tx=mix(b.x,b.tx,across);
    const ty=p<turn?mix(b.y-b.top,middle,p/turn):mix(middle,b.ty,down);
    copy.style.transform=shift(tx,b.height-gap+ty,mix(b.px,b.pt,across)/180);
    copy.hidden=false;
  }
  function schedule(){if(!frame&&near)frame=requestAnimationFrame(paint)}
  function resize(){bounds=null;schedule()}
  function reflow(){
    const changed=viewportW!==innerWidth||viewportH!==innerHeight,before=stride;
    viewportW=innerWidth;viewportH=innerHeight;
    cancelAim();rest(true);configure();
    // The page retains a fraction of each section on resize. Within the
    // reader retain the actual chapter instead, even when the pin goes away.
    if(reading&&!bypass&&!landing&&(before||stride)&&(changed||before!==stride)){
      cancelAnimationFrame(restoreFrame);
      restoreFrame=requestAnimationFrame(()=>{
        // The first frame remaps the main story, including its narrow
        // breakpoints. Take the new marker coordinates only after that pass.
        restoreFrame=requestAnimationFrame(()=>{
          restoreFrame=0;
          slot=stride?slide:-2;
          marker.style.top=distance(slide)+'px';
          site.jump(marker,true);
          resize();
        });
      });
    }
    resize();
  }
  render(false);
  configure();
  if('IntersectionObserver' in window){
    new IntersectionObserver(entries=>{
      near=entries.at(-1).isIntersecting;
      if(near)resize();
      else{
        stage.classList.remove('is-reading');
        cancelAim();rest(true);bypass=landing=reading=false;
        if(mode)clear();
      }
    },{rootMargin:'140px 0px'}).observe(pair);
  }else{near=true;schedule()}
  if('ResizeObserver' in window){
    const watcher=new ResizeObserver(reflow);
    [film,layout,glass,clock].forEach(el=>watcher.observe(el));
  }
  window.addEventListener('scroll',()=>{if(aimed)cancelAim();schedule()},{passive:true});
  window.addEventListener('resize',reflow,{passive:true});
  window.addEventListener('pageshow',reflow);
  stage.addEventListener('maxima:screen',resize);
  site.reduced.addEventListener('change',reflow);
  fine.addEventListener('change',reflow);
  document.fonts.ready.then(reflow);
})();
