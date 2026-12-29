(() => {
 'use strict';
 const $=(s,b=document)=>b.querySelector(s), all=(s,b=document)=>Array.from(b.querySelectorAll(s));
 const site=window.Maxima, models=window.MaximaScenarios, lab=site.lab;
 const wrap=$('.journey'),screen=$('.theater'),head=$('.sitehead');
 const stages=all('.stage,.calc,.folders',screen),[intro,calc,folders]=stages;
 const stops=all('.scene-stop'),locations=stops.map(el=>{const marker=document.createComment(el.id);el.before(marker);return marker});
 const small=site.mobile, reduced=site.reduced;
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const mix=(a,b,t)=>a+(b-a)*t;
 const ramp=(x,a,b)=>clamp((x-a)/(b-a));
 const smooth=t=>t*t*(3-2*t);
 const step=(x,a,b)=>smooth(ramp(x,a,b));
 const TAU=Math.PI*2;
 const set=(el,prop,value)=>{if(el.style[prop]!==value)el.style[prop]=value};
 const fade=(el,v)=>set(el,'opacity',String(Number(v.toFixed(4))));
 const fadeCopy=(el,v)=>{
   fade(el,v);
   // A finished line isn't a live layer. Inherit the chapter's visibility on the way back.
   set(el,'visibility',v<=.001?'hidden':'');
 };
 const move=(el,x,y,more='')=>set(el,'transform','translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) '+more);
 const present=(el,show,live=show)=>{
   set(el,'visibility',show?'visible':'hidden');
   if(el.inert===live)el.inert=!live;
 };
 const anim=()=>site.motion&&!reduced.matches;
 let film=false, H=1,W=1,origin=0,at,dimensions={},previous=-10,readY=0,forced=null;
 const viewport=document.createElement('div');
 viewport.style.cssText='position:fixed;top:0;width:1px;height:100svh;visibility:hidden;pointer-events:none';
 viewport.setAttribute('aria-hidden','true');document.body.append(viewport);

 // Chapter one. The ground glass focuses from model scale to eye level.
 const visual=$('.visual',intro),cafe=$('.cafe',visual),layers=all('.floor',cafe),photos=all('.floor img',cafe);
 const lens=$('.lens',cafe),loupe=lens.getContext('2d'),reading=$('.glass-value',cafe);
 const down=$('.arr',reading);
 const pins=all('.spot',cafe),copy=$('.copy',intro),story=$('.story',intro);
 const heroText=$('.hero-text'),heroFoot=$('.hero-foot');
 const owners=window.MaximaOwners;
 let business='coffee',info=owners.titles.coffee,definition=models.cases.coffee;
 let details=info.notes(),route='dentistry';
 let selected=-9,manual=-1,currentStep=-1,hover=-1,hovering=false,anchored=false;
 const mouse={x:.5,y:.5,dx:0,dy:0};
 const eye={x:.36,y:.60,alpha:0,read:0,depth:0},focus=[[.593,.279],[.36,.592],[.61,.75]];
 let interior=null,roomKey='';
 function atEyeLevel(){
   if(!film||roomKey===business||navigator.connection?.saveData)return;
   const key=roomKey=business;
   site.showroom.room(key).then(image=>{
     // Slow images must not replace a newer selection. On failure the optical
     // view of the real model remains in place.
     if(key===business&&roomKey===key)interior=image;
   });
 }
 function tell(i,play=true,force=false){
   if(!force&&selected===i)return;
   const direction=i>selected?1:-1;
   selected=i;
   if(i===0)atEyeLevel();
  const active=i<0?(small.matches||business!=='coffee'?0:1):i;
  pins.forEach((p,n)=>{
    p.classList.toggle('active',active===n);p.setAttribute('aria-pressed',String(n===i));
  });
  copy.hidden=i>=0;story.hidden=i<0;
  if(i>=0){
    const [amount,description,body]=details[i];
    const el=$('h2',story);
    el.classList.toggle('long-amount',amount.length>=11);
    el.classList.toggle('long-caption',description.length>=17);
    el.setAttribute('aria-label',amount+' '+description);
    el.innerHTML=amount.replace(/\d/g,c=>'<i>'+c+'</i>')+'<span>'+description+'</span>';
    $('p',story).textContent=body;
  }
  if(play&&anim()){
    const part=i<0?copy:story;
    if(i>=0)gsap.fromTo(all('h2 i',part),{yPercent:direction*47,rotation:direction*5,opacity:.32},{yPercent:0,rotation:0,opacity:1,duration:.47,stagger:.025,ease:'power3.out',overwrite:true,clearProps:'opacity,transform'});
    gsap.fromTo(part.children,{opacity:.58,y:8},{opacity:1,y:0,duration:.41,stagger:.035,overwrite:true,ease:'power3.out',clearProps:'opacity,transform'});
  }
 }
 function reset(){
   hover=manual=currentStep=-1;hovering=false;tell(-1);
   window.scrollTo({top:0,behavior:'instant'});
   try{history.replaceState(null,'','#top')}catch{}
 }
 $('#reset').onclick=reset;
 pins.forEach((p,i)=>{
   p.onclick=()=>{
     if(i===manual){reset();return}
     manual=i;hover=-1;tell(i);
     if(!film&&heroText.getBoundingClientRect().top < 0)site.jump(intro);
   };
 });
 if(matchMedia('(hover:hover) and (pointer:fine)').matches){
   cafe.onpointermove=e=>{
     if(!anim()||(!e.movementX&&!e.movementY))return;
     const rect=visual.getBoundingClientRect();
     const x=mouse.x=(e.clientX-rect.x)/rect.width,y=mouse.y=(e.clientY-rect.y)/rect.height;
     const b=e.target.closest('.spot');
     anchored=Boolean(b);
     hovering=Boolean(b)||(x>.17&&x<.83&&y>.14&&y<.85);
     hover=hovering?(b?+b.dataset.id:y<.44?0:y<.715?1:2):-1;
   };
   cafe.onpointerleave=()=>{
     hover=-1;hovering=false;
   };
 }
 function glass(size,x,y,r,dy,seconds,active){
   const pad=13,D=(r+pad)*2,scale=lens.width/D,c=r+pad;
   const mag=1.68;
   if(!loupe||!size||r<2)return;
   set(lens,'width',D.toFixed(2)+'px');
   move(lens,x-c,y-c);
   loupe.setTransform(scale,0,0,scale,0,0);
   loupe.clearRect(0,0,D,D);
   loupe.save();
   loupe.beginPath();loupe.arc(c,c,r,0,TAU);loupe.clip();
   loupe.fillStyle='#f0f2e9';loupe.fillRect(0,0,D,D);
   for(let i=0;i<3;i++){
     if(!photos[i].naturalWidth||!photos[i].complete)continue;
     const px=mag*size/1024,ox=c-x*mag,oy=c-(y-dy[i])*mag;
     if(i===2&&business!=='coffee')loupe.drawImage(photos[i],ox+93*px,oy-24*px,838*px,754*px);
     else loupe.drawImage(photos[i],ox,oy,mag*size,mag*size);
   }
   loupe.fillStyle='rgba(20,104,77,.09)';loupe.fillRect(0,0,D,D);
   const depth=smooth(eye.depth);
   if(depth>.002&&interior){
     // An opening iris, with the focal point following the cursor inside the
     // selected room. It closes back to the precise detail on the next floor.
     loupe.save();
     loupe.beginPath();loupe.arc(c,c,r*depth,0,TAU);loupe.clip();
     const zoom=1.26-.16*depth;
     const dx=(mouse.dx/7)*.073,dy=(mouse.dy/5.5)*.073;
     loupe.drawImage(interior,c-r*(zoom+dx),c-r*(zoom+dy),2*r*zoom,2*r*zoom);
     if(depth<.98){
       loupe.strokeStyle='#f6fff3';loupe.lineWidth=2;loupe.stroke();
     }
     loupe.restore();
   }
   const scan=pad+r*(1-Math.cos((seconds*.52+active*.53)*TAU));
   loupe.globalAlpha=1-depth;
   const gleam=loupe.createLinearGradient(0,scan-.4*r,0,scan);
   gleam.addColorStop(0,'#96f7bd00');gleam.addColorStop(1,'#95f6c68c');
   loupe.fillStyle=gleam;loupe.fillRect(0,scan-.4*r,D,.4*r);
   loupe.fillStyle='#ecfff4';loupe.fillRect(0,scan,D,2);
   loupe.globalAlpha=1;
   if(eye.read>.005){
     const reveal=smooth(eye.read);
     loupe.globalAlpha=reveal;
     loupe.beginPath();loupe.arc(c,c,r,0,TAU);
     loupe.fillStyle='rgba(6,40,34,.94)';loupe.fill();
     const start=.67*Math.PI,sweep=1.66*Math.PI;
     loupe.lineWidth=Math.max(2.2,r*.038);loupe.lineCap='round';
     loupe.beginPath();loupe.arc(c,c,r*.852,start,start+sweep);loupe.strokeStyle='#44645a';loupe.stroke();
     if(ratio>0){
       loupe.beginPath();loupe.arc(c,c,r*.852,start,start+sweep*clamp(ratio)*reveal);
       loupe.strokeStyle=risk?'#ffa77e':'#7cf1b8';loupe.stroke();
     }
   }
   loupe.restore();
   loupe.beginPath();loupe.arc(c,c,r,0,TAU);loupe.strokeStyle='#fffef6';loupe.lineWidth=5;loupe.stroke();
   loupe.beginPath();loupe.arc(c,c,r+2.1,0,TAU);loupe.lineWidth=1.65;loupe.strokeStyle='#006453';loupe.stroke();
   loupe.lineWidth=1.05;loupe.beginPath();
   for(let i=0;i<80;i++){
     const a=i/80*TAU+seconds*.067,v=Math.sin(a),u=Math.cos(a),hi=r+(i%10?8:12);
     loupe.moveTo(c+u*(r+5),c+v*(r+5));loupe.lineTo(c+u*hi,c+v*hi);
   }
   loupe.stroke();
 }
 let lensOrigin={x:0,y:0,r:0};
 function cafeFrame(v,time,damp){
   const {size,left,top}=dimensions.cafe;
   const p=clamp(v/at.iris);
   const next=p<.097?-1:p<.375?0:p<.68?1:2;
   if(next!==currentStep){
     currentStep=next;manual=-1;hover=-1;hovering=false;
   }
   const id=manual>=0?manual:currentStep;
   tell(id);
   const lift=step(p,0,.35),fadeTop=step(p,.32,.49),fadeMid=step(p,.625,.76);
   const unit=small.matches?size*.55:size;
   const dy=[unit*(.025*lift-.042*fadeMid),-unit*(.013*lift+.022*fadeTop),-unit*.047*lift];
   const focusOn=selected>=0,want=focusOn||hovering;
   const radius=Math.max(48,Math.min(size*(small.matches?.172:.158),H*.17));
   const index=selected>=0?selected:hover>=0?hover:1;
   const inspect=hovering&&!anchored&&manual<0&&p<.097;
   const tx=inspect?clamp(mouse.x,.2,.8):focus[index][0],ty=inspect?clamp(mouse.y,.2,.78):focus[index][1];
   const px=hovering?(mouse.x-.5)*14:0,py=hovering?(mouse.y-.5)*11:0;
   mouse.dx=mix(mouse.dx,px,damp);mouse.dy=mix(mouse.dy,py,damp);
   move(cafe,mouse.dx,mouse.dy);
   const targetX=tx,targetY=ty+(inspect?0:dy[2-index]/size);
   if(eye.alpha<.01){eye.x=targetX;eye.y=targetY}
   eye.x=mix(eye.x,targetX,damp);eye.y=mix(eye.y,targetY,damp);
   eye.alpha=mix(eye.alpha,want?1:0,damp);
   eye.read=mix(eye.read,id===2?1:0,damp);
   const enterRoom=id===0||id<0&&hovering&&hover===0&&anchored;
   if(enterRoom)atEyeLevel();
   eye.depth=mix(eye.depth,enterRoom&&interior?1:0,1-Math.pow(1-damp,enterRoom?.44:1.25));
   const r=radius*(.55+.45*eye.alpha)*(1+(small.matches?.065:.118)*eye.depth);
   lensOrigin={x:left+eye.x*size+mouse.dx,y:top+eye.y*size+mouse.dy,r};
   // Leave the next touch target clear even when the cutaway is only 240px.
   // A label needs half its width, plus half a 44px target, between centres.
   const room=Math.max(0,70-(focus[2][0]-focus[1][0])*size);
   const sideways=selected===0&&focus[0][0]<.56&&(focus[1][1]-focus[0][1])*size<radius*.86+48;
   const labelX=sideways?Math.max(r*.98,46+(focus[1][0]-focus[0][0])*size):0;
   const passage=ramp(v,at.iris,at.calc);
   const clearShelf=step(passage,.055,.18);
   layers.forEach((layer,i)=>{
     move(layer,0,dy[i]);
     const low=selected>=0&&i!==2-selected;
     fade(layer,low&&p>.1?i===2?1-.63*fadeTop:i===1?1-.6*fadeMid:1:1);
     const pin=pins[2-i];
     pin.style.translate='0 '+dy[i].toFixed(2)+'px';
     const same=focusOn&&selected===2-i;
     const dx=same?(selected===0?labelX:selected===1?-room:room):0;
     let shift=same?(selected===2?-r-size*.048:sideways?r*.28:r*.86):0;
     if(selected===2&&i===2)shift=Math.min(0,(focus[2][1]-focus[0][1])*size-r-47);
     pin.style.setProperty('--pin-side',dx.toFixed(2)+'px');
     pin.style.setProperty('--pin-shift',shift.toFixed(2)+'px');
     fade(pin,(focusOn&&!same?.72:1)*(1-clearShelf));
   });
   if(eye.alpha>.01)glass(size,eye.x*size,eye.y*size,r,dy,time,index);
   const lit=1-step(passage,.19,.31);
   fade(lens,eye.alpha*lit);
   const show=id===2&&eye.read>.08&&lit>.02;
   if(reading.hidden===show)reading.hidden=!show;
   if(show){
     const change=step(smooth(passage),.08,.18);
     reading.style.setProperty('--glass-r',r.toFixed(2)+'px');
     move(reading,eye.x*size,eye.y*size-r*.72*change,'translate(-50%,-50%) scale('+(1-.24*(1-eye.read)-.36*change)+')');
     fade(down,1-step(passage,.135,.198));
     fade(reading,(1-step(passage,.135,.222))*step(eye.read,.1,.96));
   }
   // Clear the rail and the headline before the circular edge can cut a word.
   const leave=step(passage,.205,.335);
   fadeCopy(heroFoot,1-clearShelf);move(heroFoot,0,12*clearShelf);
   fadeCopy(heroText,1-leave);move(heroText,0,-20*leave);
 }

 // Chapter two. The same 144 marks are the rim of the lens, the margin, and the printed barcode.
 const d=$('#discount'),m=$('#margin'),dial=$('.dial'),number=$('.result'),answer=$('.cup-count');
 const strip=$('.printing'),ticket=$('.slip'),barcode=$('.barcode'),wipe=$('.paper-wipe'),tools=$('.ticket-tools');
 const slipLines=all(':scope>*, :scope>dl>div',ticket);
 const bridge=$('.ring-to-code'),ctx=bridge.getContext('2d'),flat=$('canvas',dial).getContext('2d');
 // Reuse the flying marks in the print window only. The ink never crosses the type.
 const windowInk=document.createElement('canvas'),stamp=windowInk.getContext('2d');
 barcode.append(windowInk);
 const controls=$('.calc-controls'),calcFoot=$('.calc-foot');
 let ratio=.25,liveRatio=.25,turn=0,wasDrawn=false,metricsChanged=true,risk=false;
 const marks=Array.from({length:144},(_,i)=>{
   const a=i/144*TAU-Math.PI/2;
   return {a,u:i/144,c:Math.cos(a),s:Math.sin(a),bw:(i*7+i%4)%11<6?(i%5===0?2.6:1.5):0};
 });
 const recommend=()=>site.consider({ask:definition.compute(+d.value,+m.value).ask,industry:definition.industry,key:business,values:[+d.value,+m.value]});
 const pairs=all('dl>div',ticket).map(row=>[$('dt',row),$('dd',row)]);
 const total=$('[data-extra]',ticket),totalLabel=$('.total-label',ticket);
 const setLine=(i,[label,value])=>{pairs[i][0].textContent=label;pairs[i][1].textContent=value};
 const calcHead=$('#calc-head'),run=$('[data-calc]');
 const units=(n)=>models.num(n)+' '+models.word(n,'день','дня','дней');
 function frameLabels(){
   const coffee=business==='coffee';
   calc.dataset.business=business;ticket.dataset.business=business;
   const name={clinic:'Неявки',dentistry:'Загрузка',factory:'Загрузка',wash:'Аренда',restaurant:'Чек',shop:'Запас'}[business];
   calcHead.replaceChildren(document.createTextNode((coffee?'Дать скидку':name)+' '),Object.assign(document.createElement('span'),{id:'discountText'}));
   if(coffee)calcHead.append('?');
   $('#problems').setAttribute('aria-label',info.topic);
   $('.lead',controls).textContent=coffee?'Акция на один напиток. Сколько чашек нужно продать, чтобы сохранить валовую прибыль?':info.ask;
   $('.note',controls).textContent=coffee?'Отдельный пример. Себестоимость чашки не меняется.':'Учебный расчёт. '+info.basis;
   for(const [i,el] of [d,m].entries()){
     const cfg=definition.inputs[i];
     el.min=cfg.min;el.max=cfg.max;el.step=cfg.step;
     $('span',el.parentElement).textContent=coffee&&i?'Валовая маржа до скидки':cfg.name;
   }
   run.firstChild.textContent=coffee?'Обсудить скидку':'Обсудить расчёт';
   $('p',ticket).textContent=coffee?'Расчёт скидки':definition.name;
   totalLabel.hidden=coffee;totalLabel.textContent=info.total||'';
   answer.classList.toggle('measure',!coffee);
 }
 function valueChanged(source){
   const a=+d.value,b=+m.value,coffee=business==='coffee';
   const z=definition.compute(a,b),labels=definition.inputs.map((cfg,i)=>cfg.format(i?b:a));
   ratio=coffee?a/b:business==='clinic'?a/100:z.part;
   risk=!!z.negative;
   const measure={coffee:'Скидка',clinic:'Неявки',dentistry:'Загрузка',factory:'Загрузка',shop:'Дни запаса',wash:'Аренда',restaurant:'Чек'}[business];
   const shown=business==='wash'?models.num(a/1000)+' тыс.':labels[0];
   $('b',reading).textContent=shown;
   $('span',reading).textContent=measure;
   reading.classList.toggle('wide',shown.length>5);
   reading.setAttribute('aria-label',measure+': '+labels[0]+'. Перейти к расчёту');
   for(const [i,el] of [d,m].entries()){
     el.style.setProperty('--fill',(el.value-el.min)*100/(el.max-el.min)+'%');
     $('output',el.parentElement).value=labels[i];
     el.setAttribute('aria-valuetext',labels[i]);
   }
   $('#discountText').textContent=business==='shop'?units(a):labels[0];
   const sale=coffee?models.discount(a,b):null;
   const primary=coffee?sale.heading:z.value;
   const notes={clinic:'упущенная выручка',shop:'в запасе',wash:z.amount<0?'отклонение от цели':'сверх цели'};
   const explain=coffee?sale.note:notes[business]||(z.amount===0?'безубыточность':z.amount>0?'прибыль за месяц':'убыток за месяц');
   number.classList.toggle('loss',coffee&&!sale.ok);
   number.classList.toggle('long',primary.length>6);
   number.classList.toggle('risk',risk);
   $('b',number).textContent=primary;$('span',number).textContent=explain;
   answer.classList.toggle('invalid',coffee&&!sale.ok);
   $('b',answer).textContent=coffee?(sale.ok?z.value:'Объём не вернёт прибыль'):
     business==='clinic'?(a?'Пустых окон: '+models.num(a*10)+' из 1 000':'Все пациенты пришли'):
     business==='dentistry'?'Порог загрузки: '+models.pct(z.limit):
     business==='wash'?'Лимит: '+models.money(z.limit):
     business==='factory'?(z.limit>100?'Полной загрузки мало':'Нужно смен: '+models.num(z.limit/5)+' из 20'):z.measure;
   if(coffee){
     [['Маржа до скидки',labels[1]],['Скидка',labels[0]],['Было','1 200 чашек'],['Нужно',sale.ok?z.value:'Недостижимо']].forEach((row,i)=>setLine(i,row));
   }else{
     [[info.subject,labels[0]],[info.line2,labels[1]],...info.extra(a,b,z)].forEach((row,i)=>setLine(i,row));
   }
   total.textContent=coffee?sale.conclusion:primary;
   total.classList.toggle('warn',risk);
   turn=coffee?a*.08+(b-20)*.035:4*ratio+1.3*(b-m.min)/(m.max-m.min);
   details=info.notes(a,b,z);
   pins.forEach((el,i)=>{
     const desc=details[i][0];
     $('b',el).textContent=info.pins[i];$('small',el).textContent=desc;
     el.setAttribute('aria-label',info.pins[i]+': '+desc);
   });
   if(selected>=0)tell(selected,false,true);
   metricsChanged=true;
   if(!film)staticDial();
   if(source==='calculator'){
    recommend();route=business;lab.accept(business,[a,b]);
    if(lab.key!==business)lab.select(business);
   }
 }
 site.dialSync=(k,vals,mark)=>{
   if(k!==business)return;
   if(mark)route=k;
   if(+d.value===vals[0]&&+m.value===vals[1])return;
   d.value=vals[0];m.value=vals[1];valueChanged('lab');
 };
 site.turnBusiness=(key,first=false)=>{
   business=key;info=owners.titles[key];definition=models.cases[key];
   focus[0]=info.focus||[.593,.279];
   focus[1]=info.focus?[.375,.57]:[.36,.592];
   focus[2]=[.61,.75];
   // Model coordinates survive clearing the animated layers on rotation.
   visual.style.setProperty('--spot-x',focus[0][0]*100+'%');
   visual.style.setProperty('--spot-y',focus[0][1]*100+'%');
   manual=currentStep=hover=-1;hovering=false;eye.alpha=eye.read=eye.depth=0;reading.hidden=true;
   interior=null;roomKey='';
   if(!first&&film)atEyeLevel();
   tell(-1,false,true);frameLabels();
   const values=lab.snapshot(key);
   d.value=values[0];m.value=values[1];valueChanged('first');
   liveRatio=ratio;
   const returning=first&&lab.exists(site.visit?.model?.key);
   route=returning?site.visit.model.key:key==='coffee'&&first?'dentistry':key;
   const direct=location.hash.slice(1);
   if(returning||!first||!lab.exists(direct))lab.select(route);
   site.refreshMenu();
   if(returning){if(site.visit.suggest===key)recommend()}
   else if(!first||key!=='coffee')recommend();
 };
 d.oninput=m.oninput=()=>valueChanged('calculator');
 $('[data-calc]').onclick=recommend;
 function stroke(c,x0,y0,x1,y1,w,col){
   if(w<.06)return;
   c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();
 }
 function ring(c,time,point,morph=0,paper=null){
   if(!c)return;
   const {x,y,scale,iris,radius}=point;
   const phase=time*.41+turn;
   const bar=paper&&dimensions.bar;
   const cos=paper?Math.cos(paper.rot):0,sin=paper?Math.sin(paper.rot):0;
   const marking=bar&&stamp&&morph>.34&&morph<1;
   if(marking){
     stamp.setTransform(1,0,0,1,0,0);
     stamp.clearRect(0,0,windowInk.width,windowInk.height);
     stamp.scale(windowInk.width/bar.width,windowInk.height/bar.height);
     stamp.translate(-bar.left,-bar.top);
     stamp.scale(1/paper.sc,1/paper.sc);
     stamp.rotate(-paper.rot);stamp.translate(-paper.x,-paper.y);
   }
   const ink=step(morph,.59,.96);
   const color=(a,b,g)=>ink===1?'#102e29':'rgb('+Math.round(mix(a,16,ink))+','+Math.round(mix(b,46,ink))+','+Math.round(mix(g,41,ink))+')';
   const green=risk?color(255,163,121):color(116,239,178),ivory=color(245,246,237);
   for(const mark of marks){
     const {a,u,bw}=mark;
     const hot=u<Math.min(liveRatio,1)-.0001;
     const pulse=.65*Math.sin(2*a-phase)+.23*Math.sin(3*a+phase)+.12*Math.sin(4*a+.3);
     const ri=mix(radius,(207+22*pulse)*scale,iris);
     const outer=ri+mix(10,(90+25*Math.sin(3*a-phase)+17*Math.sin(2*a+phase)-20*pulse)*scale,iris);
     const theta=a+iris*(.13+.125*Math.cos(a*2+phase));
     let x0=x+ri*mark.c,y0=y+ri*mark.s,x1=x+outer*Math.cos(theta),y1=y+outer*Math.sin(theta);
     let width=mix(1.7,(hot?5.3:4.3)*scale,iris);
     if(morph>0&&paper&&bar){
       const q=step(morph,.19*u,.81+.19*u);
       const bx=bar.left+bar.width*u;
       const by=bar.top,end=bar.top+bar.height;
       const lift=Math.sin(Math.PI*q)*Math.sin(Math.PI*u)*Math.min(H*.118,W*.15);
       x0=mix(x0,paper.x+(bx*cos-by*sin)*paper.sc,q);
       y0=mix(y0,paper.y+(bx*sin+by*cos)*paper.sc,q)-lift;
       x1=mix(x1,paper.x+(bx*cos-end*sin)*paper.sc,q);
       y1=mix(y1,paper.y+(bx*sin+end*cos)*paper.sc,q)-lift;
       width=mix(width,bw*(bar.width/288)*paper.sc,q);
     }
     stroke(c,x0,y0,x1,y1,width,hot?green:ivory);
     if(marking)stroke(stamp,x0,y0,x1,y1,width,hot?green:ivory);
   }
 }
 function staticDial(){
   if(!flat)return;
   fitNumber(Math.min(dial.clientWidth,dial.clientHeight));
   liveRatio=ratio;
   flat.setTransform(1,0,0,1,0,0);flat.clearRect(0,0,1100,1100);
   ring(flat,0,{x:550,y:550,scale:1100/650,iris:1,radius:140});
 }
 function fitNumber(diameter){
   // The dial can be shorter than its width in a portrait flex layout.
   number.classList.remove('compact','tight');
   if(!diameter||number.classList.contains('loss'))return;
   const main=$('b',number);
   const spills=()=>Math.hypot(main.offsetWidth,.86*number.offsetHeight)>diameter*.56;
   if(spills()){
     number.classList.add('compact');
     if(spills())number.classList.add('tight');
   }
 }
 function measureTicket(){
   const w=ticket.offsetWidth,h=ticket.offsetHeight;
   if(film){
     const box=dial.getBoundingClientRect(),view=screen.getBoundingClientRect(),size=Math.min(box.width,box.height);
     fitNumber(size);
     dimensions.dial={cx:box.x+box.width*.5-view.x,cy:box.y+box.height*.5-view.y,rad:size/2,scale:size/650};
   }
   dimensions.slip={w,h};
   dimensions.bar={left:barcode.offsetLeft-w/2,top:barcode.offsetTop-h/2,width:barcode.offsetWidth,height:barcode.offsetHeight};
   windowInk.width=2*barcode.offsetWidth;windowInk.height=2*barcode.offsetHeight;
   // Thermal print: write a whole row only once its top clears the moving edge.
   // The dashed rule and bars can start as soon as the paper reaches them.
   dimensions.lines=slipLines.map(el=>{
     const edge=el.offsetTop+(el===barcode||el.tagName==='DL'?el.offsetHeight:0);
     return [el,clamp(1-edge/h,0,.96)];
   });
   wipe.style.width=w+'px';wipe.style.height=h+'px';metricsChanged=false;
 }
 function calcFrame(v,time,damp){
   const iris=step(v,at.iris,at.calc),dark=step(v,at.iris,at.calc-.08);
   const morph=ramp(v,at.print,at.bill);
   const tuck=step(v,at.bill+.12,at.deck);
   // The total clears the paper edge while the inputs are still in view.
   // Feed the short blank margin together with the first line. Keep the
   // rest of the feed tied to distance, so a trackpad can stop on any row.
   const print=.163*(1-(1-ramp(morph,0,.063))**2)+.837*step(morph,.035,.675);
   const bars=ramp(morph,.027,.835);
   const expansion=step(tuck,.02,.68);
   const up=(small.matches?step(iris,.65,.794):step(iris,.684,.832))*(1-step(morph,.239,.395));
   const spread=step(iris,.01,.93);
   const {cx,cy,rad,scale}=dimensions.dial,{w,h}=dimensions.slip;
   const loc=lensOrigin;
   // The answer takes centre stage between the two headlines, then settles
   // beside the inputs. The same path plays backwards, without a timed pause.
   const centre=step(iris,.234,.45)*(1-step(iris,small.matches?.49:.547,small.matches?.69:.765));
   const emphasis=1+centre*(small.matches?.16:.22);
   const x=mix(mix(loc.x,cx,spread),W*.5,centre);
   const y=mix(mix(loc.y,cy,spread),H*.5,centre);
   const r=mix(loc.r,Math.hypot(W,H)*1.11,dark*dark);
   // Hand off the figure inside the lens, then move it with the growing dial.
   const rim=step(iris,.07,.97);
   const size=mix(Math.min(1,loc.r/Math.max(1,207*scale)),1,rim)*emphasis;
   const change=step(iris,.08,.18);
   fade(calc,change);
   set(calc,'clipPath',dark>.999?'none':'circle('+r.toFixed(2)+'px at '+x.toFixed(2)+'px '+y.toFixed(2)+'px)');
   fadeCopy(controls,up);move(controls,0,30*(1-up)*(morph>0?-1:1));
   fadeCopy(calcFoot,up*(1-step(morph,.05,.226)));
   fadeCopy(number,step(iris,.136,.203)*(1-step(morph,.075,.238)));
   move(number,x-cx,y-cy+loc.r*.88*(1-change),'scale('+size.toFixed(4)+')');
   liveRatio=mix(liveRatio,ratio,damp);
   if(Math.abs(ratio-liveRatio)<.0003)liveRatio=ratio;
   // Feed the slip from below the dial, not through its type or the controls.
   const feedX=small.matches?0:w*.49*(1-step(morph,.235,.565));
   const feedY=small.matches?H*.116*(1-step(morph,.08,.45)):0;
   const tx=mix(W*.5+feedX,dimensions.deck.x,tuck),ty=mix(H*.5+feedY,dimensions.deck.y+H*.04,tuck)-H*.125*Math.sin(Math.PI*tuck);
   const rot=-.075*step(morph,0,1)+.08*Math.sin(Math.PI*tuck)-.08*tuck;
   const sc=1-(small.matches?.58:.4)*tuck;
   const paper={x:tx,y:ty,rot,sc};
   const shown=1-step(tuck,.52,.81);
   present(strip,print>.002&&shown>.001,print>.95&&tuck<.22);
   if(print>.002){
     move(strip,tx-w*.5,ty-h*.5,'rotate('+rot+'rad) scale('+sc+')');
     const cut=100*(1-print);
     set(strip,'clipPath',print>=.999?'none':'inset('+cut.toFixed(2)+'% 0 0)');
     // Thermal ink is solid. Pausing the scroll must not leave a faint
     // amount or half of a digit; only the moving bars are continuous.
     for(const [el,edge] of dimensions.lines)fadeCopy(el,el===barcode?step(print,edge,edge+.04):Number(print>=edge));
     barcode.classList.toggle('inking',bars<1);
     fade(strip,shown*step(print,.032,.106));
   }
   present(wipe,expansion>.001,false);
   if(expansion>0){
     move(wipe,(W-w)*.5,(H-h)*.5,'rotate('+(-.075*(1-expansion))+'rad) scale('+(1+expansion*(Math.max(W/w,H/h)*1.15-1))+')');
   }
   const links=step(morph,.85,1)*(1-step(tuck,0,.23));
   present(tools,links>.01,links>.56);fade(tools,links);
   ctx.clearRect(0,0,W,H);wasDrawn=true;
   ctx.globalAlpha=step(iris,0,.085)*(1-step(tuck,.81,1));
   if(iris>0&&bars<1)ring(ctx,time,{x,y,scale:scale*emphasis,iris:rim,radius:Math.min(loc.r,rad)*emphasis},bars,paper);
   ctx.globalAlpha=1;
 }
 // Chapter three. The selected cover, service, price and example move together.
 const portfolio=$('.portfolio'),docs=all('.doc'),paper=$('.folio-paper'),sheet=$('img',paper);
 const heading=$('#folders-head'),indexButtons=all('.deck-index button'),rows=all('.option');
 const choix=$('.choose'),actions=$('.folder-act'),footer=$('.deck-hint'),dots=$('.deck-index');
 const titles=rows.map(r=>$('button',r)),panels=rows.map(r=>$(':scope>div',r));
 const keys=rows.map(r=>$('[data-folder-link]',r).hash.slice(1));
 const hashes=['services','project','support'];
 let chosen=-1,collapsed=false;
 function sheetFor(key){
   if(sheet.dataset.key===key)return;
   sheet.dataset.key=key;lab.mount(sheet,key,'draft');
 }
 function choose(id,play=true,shut=false){
   if(chosen===id&&collapsed===shut)return;
   chosen=id;collapsed=shut;
   const playable=play&&anim()&&film;
   const places=playable?titles.map(b=>b.offsetTop+b.parentElement.offsetTop):[];
   choix.style.minHeight=shut&&film?choix.offsetHeight+'px':'';
   folders.dataset.selected=keys[id];
   rows.forEach((row,i)=>{
     const now=i===id;
     titles[i].setAttribute('aria-expanded',String(!shut&&now));
     panels[i].hidden=!now||shut;
     docs[i].classList.toggle('chosen',now);docs[i].setAttribute('aria-hidden',String(!now));
     indexButtons[i].setAttribute('aria-pressed',String(now));
     if(!film)docs[i].style.transform='';
   });
   sheetFor(keys[id]);
   portfolio.href='#'+keys[id];
   portfolio.setAttribute('aria-label','Открыть папку: '+docs[id].alt);
   const next=$('a:first-child',footer);
   next.href='#'+(hashes[id+1]||'simulator');
   $('span',next).textContent=id===2?'К моделям':'Листайте папки';
   if(playable){
     const dif=titles.map((b,i)=>places[i]-b.offsetTop-b.parentElement.offsetTop);
     titles.forEach((b,i)=>{
       if(Math.abs(dif[i])>1)gsap.fromTo(b,{y:clamp(dif[i],-50,50)},{y:0,ease:'power3.out',duration:.37,overwrite:true,clearProps:'transform'});
     });
   }
   if(play&&anim()&&!shut)site.appear(panels[id],-9);
 }
 function goFolder(i,fromTitle=false){
   i=clamp(i,0,2);
   if(i===chosen&&fromTitle){choose(i,true,!collapsed);return}
   try{history.replaceState(null,'','#'+hashes[i])}catch{}
   if(!film){choose(i);return}
   forced=null;
   if(i===chosen&&collapsed)choose(i);
   const dest=origin+(at.deck+i*at.gap)*H;
   window.scrollTo({top:dest,behavior:'smooth'});
 }
 // In the unpinned layout the three destinations have the same scroll offset.
 window.addEventListener('hashchange',()=>{
   if(film)return;
   const i=hashes.indexOf(location.hash.slice(1));
   if(i!==-1)choose(i,false);
 });
 titles.forEach((b,i)=>{
   b.onclick=()=>goFolder(i,true);indexButtons[i].onclick=()=>goFolder(i);
   b.onkeydown=e=>{
    const j={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:2}[e.key];
    if(j===undefined)return;
    e.preventDefault();
    const n=(j+3)%3;goFolder(n);titles[n].focus({preventScroll:true});
   };
 });
 if(site.motion&&matchMedia('(pointer:fine)').matches){
   const tiltX=gsap.quickTo(portfolio,'rotationX',{duration:.6,ease:'power3.out'});
   const tiltY=gsap.quickTo(portfolio,'rotationY',{duration:.6,ease:'power3.out'});
   portfolio.onpointermove=e=>{
     if(!anim())return;
     const b=portfolio.getBoundingClientRect();
     const ax=(e.clientX-b.left)/b.width-.5,ay=(e.clientY-b.top)/b.height-.5;
     tiltX(-ay*7.5);tiltY(ax*10);
     portfolio.style.setProperty('--shadow-x',(9-22*ax).toFixed(2)+'px');
     portfolio.style.setProperty('--shadow-y',(17-14*ay).toFixed(2)+'px');
   };
   portfolio.onpointerleave=()=>{tiltX(0);tiltY(0);portfolio.style.removeProperty('--shadow-x');portfolio.style.removeProperty('--shadow-y')};
 }
 let lastPanel=-1;
 // Only the cover and the paper inside it turn. The next section never
 // participates in the animation, even during a shortcut from the first cover.
 function deckFrame(v,opening,force){
   const enter=step(v,at.bill+.14,at.deck);
   const stepIndex=force!==null?force:clamp((v-at.deck)/at.gap,0,2);
   const id=Math.round(stepIndex);
   if(lastPanel!==id){choose(id,lastPanel>=0&&v>=at.deck-.01);lastPanel=id}
   sheetFor(opening>0?lab.key:keys[id]);
   const portrait=small.matches;
   const entry=step(enter,.45,.95);
   for(const part of [heading,choix,actions]){
     fadeCopy(part,entry);move(part,0,(1-entry)*H*.082);
   }
   fadeCopy(footer,entry);fadeCopy(dots,entry);
   // Fade in the already assembled stack. Crossfading the three covers
   // separately makes all three titles legible through the front one.
   fade(portfolio,step(enter,0,.29));
   const rise=step(opening,0,.18),uncover=step(opening,.02,.28);
   fade(paper,step(opening,.002,.058));
   if(opening>0)move(paper,0,-dimensions.deck.size*.025*rise,'rotate('+(-9+7*rise)+'deg) scale('+mix(1,1.16,rise)+')');
   docs.forEach((doc,i)=>{
     const behind=Math.max(i-stepIndex,0),peel=step(stepIndex-i,.17,.84);
     const current=stepIndex-i;
     // In a single column peel sideways, clear of the heading above the stack.
     const rotation=behind*6.9-(portrait?9:18)*peel+(1-enter)*11;
     const offset=(1-enter)*(.83+i*.055);
     const openFront=id===i?uncover:rise;
     const deltaY=offset*H+dimensions.deck.size*(-.048*behind+(portrait?.036:-.21)*peel+.43*openFront);
     const deltaX=dimensions.deck.size*(.027*behind-(portrait?.96:.81)*peel-.18*openFront);
     const size=(1-.042*behind)*(1-.065*peel);
     set(doc,'zIndex',String(5-i));
     move(doc,deltaX,deltaY,'rotateY('+(-peel*47-openFront*36)+'deg) rotateX('+(-openFront*45)+'deg) rotate('+(rotation-12*openFront)+'deg) scale('+size+')');
     fade(doc,(1-step(current,.64,.88))*(1-step(opening,.152,.258)));
   });
 }

 function plain(){
   document.body.classList.remove('film-on');
   wrap.classList.remove('film','is-live');wrap.classList.add('is-rest');
   head.classList.remove('away','ink','returned','released');
   head.style.removeProperty('opacity');
   head.style.removeProperty('--release-y');
   stops.forEach((el,i)=>locations[i].after(el));
   reading.hidden=true;eye.read=0;screen.dataset.stock='';screen.style.backgroundColor='';
   barcode.classList.remove('inking');
   slipLines.forEach(el=>{el.style.opacity='';el.style.visibility=''});
   const clear=[...stages,...layers,...pins,heroText,heroFoot,lens,cafe,controls,calcFoot,number,strip,wipe,tools,heading,choix,actions,footer,dots,portfolio,...docs,paper];
   clear.forEach(el=>{
     el.removeAttribute('style');el.inert=false;
   });
   currentStep=hover=-1;hovering=false;tell(manual,false,true);choose(chosen<0?0:chosen,false);staticDial();
 }
 // Store a chapter and progress within it, not just an absolute page offset.
 // Small screens have a shorter first act; a landscape reading layout has no pins.
 const markers=[wrap,...stops,...all('.lab,.case,#about,.edition,#telegram,.journal-edge,#process,#faq,#contact,footer')];
 const positions=()=>markers.map(el=>Math.round(el.getBoundingClientRect().top+scrollY)).concat(document.documentElement.scrollHeight);
 let map=[],savedY=scrollY,resizeId=0,windowHeight=innerHeight;
 const currentViewport=()=>!resizeId&&document.documentElement.clientWidth===W&&innerHeight===windowHeight;
 window.addEventListener('scroll',()=>{if(currentViewport())savedY=scrollY},{passive:true});
 if('ResizeObserver' in window){
   const observer=new ResizeObserver(()=>{
     if(currentViewport()&&map.length)map=positions();
   });
   markers.slice(6).forEach(el=>observer.observe(el));
 }
 function retain(last,changed){
   const old=map,y=savedY;
   map=positions();
   if(changed&&old.length&&y>5&&!$('dialog[open]')){
     let i=0;
     while(i<old.length-2&&old[i+1]<=y+1)i++;
     const readingFolder=!last&&i===5;
     if(readingFolder)i=3+Math.max(chosen,0);
     const fraction=readingFolder?0:clamp((y-old[i])/Math.max(1,old[i+1]-old[i]));
     if(!film&&i>=3&&i<=5)choose(i-3,false);
     const pos=mix(map[i],map[i+1],fraction);
     if(Math.abs(scrollY-pos)>1)window.scrollTo({top:pos,behavior:'instant'});
   }
   savedY=scrollY;windowHeight=innerHeight;
 }
 function measure(){
   const last=film,lastH=H,lastW=W;
   const vh=viewport.offsetHeight||innerHeight;
   H=Math.round(vh);W=screen.offsetWidth;
   const isSmall=small.matches;
   film=Boolean(anim()&&ctx&&W>=320&&(isSmall?H>=610&&W/H<.91:H>=520&&W/H<=3.1));
   const changed=last!==film||lastH!==H||lastW!==W;
   if(changed)forced=null;
   if(!film){
     plain();
     const anchor=hashes.indexOf(location.hash.slice(1));
     if(!map.length&&anchor>=0)choose(anchor,false);
     retain(last,changed);site.refresh();return;
   }
   at=isSmall?
    {iris:1.03,calc:1.55,print:1.95,bill:2.45,deck:3.02,gap:.48}:
    {iris:1.4,calc:2.1,print:2.65,bill:3.28,deck:3.9,gap:.67};
   // Hold the final service just past its stop. The last viewport is the
   // natural exit of the folders, not a second track under the calculator.
   const release=Math.round((at.deck+2*at.gap+(isSmall ? .12 : .16))*H);
   at.open=release/H;
   at.sim=(release+H)/H;
   document.body.classList.add('film-on');wrap.classList.add('film','is-live');wrap.classList.remove('is-rest');
   document.documentElement.style.setProperty('--frame',H+'px');
   wrap.style.setProperty('--length',(release+H)+'px');
   stops.forEach((el,i)=>{
    if(el.parentElement!==wrap)wrap.insertBefore(el,screen);
    const y=[at.calc+.06,at.bill+.055,at.deck,at.deck+at.gap,at.deck+2*at.gap][i]*H;
    el.style.setProperty('--at',y.toFixed(1)+'px');
   });
   origin=wrap.getBoundingClientRect().top+scrollY;
   head.style.setProperty('--release-y',(origin+release)+'px');
   const view=screen.getBoundingClientRect();
   const offset=el=>{
     const b=el.getBoundingClientRect();
     return {x:b.left+b.width/2-view.left,y:b.top+b.height/2-view.top,left:b.left-view.left,top:b.top-view.top,size:Math.min(b.width,b.height)};
   };
   dimensions.cafe=offset(visual);
   dimensions.deck=offset(portfolio);
   measureTicket();
   const res=Math.min(2,devicePixelRatio||1,2200/W);
   bridge.width=Math.round(W*res);bridge.height=Math.round(H*res);ctx.setTransform(res,0,0,res,0,0);
   previous=-1;lastPanel=-1;
   retain(last,changed);
   readY=clamp((scrollY-origin)/H,0,at.sim);
   draw(0,1,true);
   site.refresh();
 }
 let upper=0,lower=0,returning=false;
 function lateNav(y,reset){
   const edge=origin+at.open*H,after=origin+(at.sim+.24)*H;
   if(reset||y<after){
     returning=false;upper=lower=y;
   }else if(!head.classList.contains('open')){
     if(y>lower)lower=y;
     if(y<upper)upper=y;
     if(!returning&&lower-y>54){returning=true;upper=y}
     if(returning&&y-upper>32){returning=false;lower=y}
   }
   // The masthead leaves with the folder, at the same document coordinate
   // in either direction. Only hide it once it is already well offscreen.
   head.classList.toggle('released',y>edge&&y<after);
   head.classList.toggle('returned',returning);
   head.classList.toggle('away',y>edge+.5*H&&!returning);
 }
 function draw(time,dt,initial=false){
   if(!film||document.hidden)return;
   const real=scrollY,raw=clamp((real-origin)/H,0,at.sim);
   lateNav(real,initial);
   if(!initial&&raw>=at.sim&&previous>=at.sim)return;
   const pause=initial||Math.abs(raw-readY)>.56||Math.abs(raw-readY)<.00076||raw>=at.open-.03;
   readY=pause?raw:mix(readY,raw,1-Math.exp(-dt/48));
   let v=readY,force=null;
   if(forced){
     if(raw<forced.start-.08||raw>=at.sim-.002){forced=null}
     else{
       force=forced.id;
       v=mix(at.open,at.sim,ramp(raw,forced.start,at.sim));
     }
   }
   const q=step(v,at.open,at.sim);
   previous=v;
   const damping=initial?1:1-Math.exp(-dt/76);
   const onHero=v<at.calc, onCalc=v>=at.iris-.0001&&v<at.deck, onDeck=v>at.bill+.075&&v<at.sim;
   const stock=v>=at.calc&&v<at.bill+.14?'#0c2924':'';
   if(screen.dataset.stock!==stock){screen.dataset.stock=stock;screen.style.backgroundColor=stock}
   if(metricsChanged)measureTicket();
   const iris=ramp(v,at.iris,at.calc),wipeAt=ramp(v,at.bill,at.deck);
   head.classList.toggle('ink',iris>.59&&wipeAt<.525);
   const overGlass=step(iris,.3,.41)*(1-step(iris,.64,.82));
   const overPaper=step(wipeAt,.33,.46)*(1-step(wipeAt,.57,.72));
   fade(head,1-Math.max(overGlass,overPaper));
   present(intro,onHero,v<mix(at.iris,at.calc,.26));
   present(calc,onCalc,v>mix(at.iris,at.calc,.65)&&v<at.print+.19);
   set(bridge,'visibility',onCalc&&v<at.bill?'visible':'hidden');
   present(folders,onDeck,onDeck&&v>at.deck-.14);
   if(onHero)cafeFrame(v,time,damping);
   if(onCalc)calcFrame(v,time,damping);
   else if(wasDrawn||initial){
     present(strip,false);present(tools,false);present(wipe,false);
     ctx.clearRect(0,0,W,H);wasDrawn=false;
   }
   if(onDeck)deckFrame(v,q,force);
 }
 // Direct access stays independent of the scroll route. Opening an early folder
 // bypasses intervening covers rather than briefly showing the wrong business.
 const beforeLab=()=>scrollY<(film?origin+at.open*H:$('.lab').offsetTop);
 site.menuModel=()=>beforeLab()?business:lab.key;
 site.navigate=(target,a)=>{
   const id=target.id;
   forced=null;
   if(id==='simulator'&&beforeLab()){
     // The header points at the business on display, even on the first coffee visit.
     if(head.contains(a))route=business;
     lab.select(route);
   }
   if(!film){
     const pos=hashes.indexOf(id);
     if(pos!==-1)choose(pos,false);
     if(lab.exists(id))lab.select(id,{user:true});
     if(id==='top'){manual=-1;tell(-1,false,true)}
     return false;
   }
   if(lab.exists(id)||id==='simulator'){
     if(lab.exists(id))lab.select(id,{user:true});
     lab.hydrate();
     if(a.hasAttribute('data-folder-link')){
       forced={start:clamp((scrollY-origin)/H,at.bill,at.open),id:chosen};
     }
     site.jump(target);
     if(!target.hasAttribute('tabindex'))target.tabIndex=-1;
     target.focus({preventScroll:true});
     return true;
   }
   if(id==='top'){manual=hover=-1;hovering=false}
   return false;
 };
 const schedule=()=>{
  cancelAnimationFrame(resizeId);
  resizeId=requestAnimationFrame(()=>{measure();resizeId=0});
 };
 window.addEventListener('resize',()=>{
  // Ignore mobile browser toolbar animation, not an orientation or real viewport change.
  if(screen.offsetWidth!==W||Math.abs((viewport.offsetHeight||innerHeight)-H)>1)schedule();
  else windowHeight=innerHeight;
 },{passive:true});
 small.addEventListener('change',schedule);reduced.addEventListener('change',schedule);
 window.addEventListener('pageshow',e=>{if(e.persisted)schedule()});
 document.fonts.ready.then(schedule);
 if(site.motion)gsap.ticker.add((time,dt)=>draw(time,dt));
 choose(0,false);site.turnBusiness('coffee',true);measure();
 site.showroom.start();
 if(film&&scrollY<H&&!navigator.connection?.saveData){
   if('requestIdleCallback' in window)requestIdleCallback(atEyeLevel,{timeout:1600});
   else setTimeout(atEyeLevel,700);
 }
 if(anim()&&scrollY<H*.16&&!location.hash&&!new URL(location.href).searchParams.has('business')){
   gsap.from('.f2 img',{yPercent:14,duration:1.42,ease:'power4.out'});
   gsap.from('.f1 img',{yPercent:7,duration:1.22,ease:'power4.out'});
   gsap.from(all('.spot span',intro),{scale:.6,delay:.26,duration:.6,stagger:.08,ease:'back.out(1.35)',clearProps:'transform'});
   gsap.from('.copy h1,.copy p,.hero-cta',{y:12,opacity:.75,stagger:.055,duration:.63,ease:'power3.out'});
 }
 window.addEventListener('load',()=>{
  if(film){measure();draw(0,1,true)}
 });
})();
