(() => {
'use strict';
const $=(q,el=document)=>el.querySelector(q), all=(q,el=document)=>Array.from(el.querySelectorAll(q));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const mobile=matchMedia('(max-width:760px),(max-width:950px) and (orientation:portrait)');
const motion=Boolean(!reduced.matches && window.gsap && window.ScrollTrigger);
let smooth;
if(motion){
 gsap.registerPlugin(ScrollTrigger);
 ScrollTrigger.config({ignoreMobileResize:true});
 if(window.Lenis&&matchMedia('(pointer:fine)').matches){
  smooth=new Lenis({lerp:.14,allowNestedScroll:true,prevent:n=>n.matches('textarea,select,nav')});
  smooth.on('scroll',ScrollTrigger.update);
  gsap.ticker.add(t=>smooth.raf(1000*t));
 }
}
const jump=(target,immediate=false)=>{
 if(target.id==='money-history')target=document.body;
 if(target.id==='journal'&&target.closest('.journal-edge'))target=target.closest('.journal-edge');
 if(target.id==='premium'&&target.closest('.edition'))target=target.closest('.edition');
 if(smooth){
  // Focus and native scrolling may have moved the page since the last animation frame.
  smooth.resize();
  smooth.scrollTo(target,{immediate:immediate||reduced.matches,duration:.83,force:true});
 }else target.scrollIntoView({block:'start',behavior:!motion||reduced.matches||immediate?'instant':'smooth'});
};
const appear=(el,y=14)=>{if(motion&&!reduced.matches&&el) gsap.fromTo(el,{opacity:.22,y},{opacity:1,y:0,duration:.48,ease:'power3.out',overwrite:'auto',clearProps:'opacity,transform'})};
const refresh=()=>{if(motion)requestAnimationFrame(()=>{smooth?.resize();ScrollTrigger.refresh()})};
// Back can recreate the entire page and restore only the raw range controls.
// Rehydrate the model, the dial and the outputs from one snapshot.
const returning=performance.getEntriesByType('navigation')[0]?.type==='back_forward';
const visit=returning?history.state?.maxima:null;
const site=window.Maxima={motion,mobile,reduced,jump,refresh,appear,visit};
const anchorId=hash=>{
 try{return decodeURIComponent(hash.slice(1))}catch{return hash.slice(1)}
};
const portrait=$('.profile img');
if(portrait){
 const original=()=>portrait.removeAttribute('srcset');
 portrait.addEventListener('error',original,{once:true});
 if(portrait.complete&&!portrait.naturalWidth)original();
}
all('input[type=range]').forEach(el=>el.autocomplete='off');
const chapters=all('main>section, main>div, #telegram, .journal-edge, footer.foot');
function bookmark(){
 if(!site.lab&&!site.morningState)return;
 let chapter=0;
 chapters.forEach((el,i)=>{if(el.getBoundingClientRect().top<2)chapter=i});
 const box=chapters[chapter].getBoundingClientRect();
 // Only the view and hypothetical settings. No question, name or contact fields.
 const maxima={chapter,offset:-box.top/Math.max(1,box.height),
   business:site.showroom?.current,model:site.lab?.state(),suggest:site.recommend?.key,
   morning:site.morningState?.(),issue:$('#journal .issue:not([hidden])')?.id};
 try{history.replaceState({...history.state,maxima},'')}catch{}
}
window.addEventListener('pageshow',async e=>{
 if(!visit||e.persisted||!chapters[visit.chapter])return;
 await document.fonts.ready;
 requestAnimationFrame(()=>{
   site.lab?.repaint();
   const box=chapters[visit.chapter].getBoundingClientRect();
   const top=scrollY+box.top+box.height*visit.offset;
   if(smooth)smooth.scrollTo(top,{immediate:true});
   else window.scrollTo({top,behavior:'instant'});
 });
});
const menuButton=$('#menuButton'),head=$('.sitehead'),navigation=$('#menu');
const compactHead=matchMedia('(max-width:900px),(max-width:950px) and (orientation:portrait)');
const pageParts=all('body>main,body>footer,body>.skip');
const experiment=$('a[href="#simulator"]',navigation);
function showMenuModel(){
 if(!experiment||!head.classList.contains('open'))return;
 const key=site.menuModel?.();
 if(!key)return;
 const sample=$('[data-sample="'+key+'"] img');
 if(!sample)return;
 const icon=sample.cloneNode(false);
 icon.className='menu-model';
 $('.menu-model',experiment)?.remove();
 experiment.append(icon);
}
site.refreshMenu=showMenuModel;
let menuAnimation;
function menu(open){
 if(open===head.classList.contains('open'))return;
 head.classList.toggle('open',open);
 menuButton.setAttribute('aria-expanded',open);
 menuButton.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');
 pageParts.forEach(el=>{el.inert=open});
 if(open){
  smooth?.stop();
  navigation.scrollTop=0;
  showMenuModel();
  const items=all('a',navigation).filter(a=>a.getClientRects().length);
  items[0]?.focus({preventScroll:true});
  if(motion&&!reduced.matches)menuAnimation=gsap.fromTo(items,{y:16,opacity:.25},{y:0,opacity:1,duration:.41,ease:'power3.out',stagger:.032,clearProps:'transform,opacity'});
 }else{
  menuAnimation?.revert();menuAnimation=null;
  $('.menu-model',navigation)?.remove();
  smooth?.start();
 }
}
menuButton.onclick=()=>menu(!head.classList.contains('open'));
compactHead.addEventListener('change',e=>{if(!e.matches)menu(false)});
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href]');
 if(a||!head.contains(e.target))menu(false);
 if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey)return;
 if(!a.getAttribute('href').startsWith('#')){
  if(a.origin===location.origin&&!a.target&&!a.hasAttribute('download'))bookmark();
  return;
 }
 const id=anchorId(a.hash),target=document.getElementById(id);
 if(!target)return;
 e.preventDefault();
 if(id==='contact'&&a.hasAttribute('data-ask')&&form.isConnected){
  // The service question is a visitor choice. Keep it alongside a calculation
  // and any text they wrote themselves, even on a second trip to the form.
  returnToQuestion();
  addSuggestion($('.decision',a.parentElement).textContent);
 }else if(id==='contact'&&site.recommend)site.compose(site.recommend);
 if(location.hash!==a.hash){try{history.pushState(null,'',a.hash)}catch{/* Some preview frames have an opaque origin. */}}
 if(site.navigate?.(target,a))return;
 if(target.classList.contains('lab-target'))site.lab?.select(id);
 jump(target);if(!target.hasAttribute('tabindex'))target.tabIndex=-1;
 target.focus({preventScroll:true});
});
document.addEventListener('keydown',e=>{
 if(e.key==='Tab'&&head.classList.contains('open')){
  const valid=all('a[href],button',head).filter(el=>el.getClientRects().length);
  const first=valid[0],last=valid.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 }
 if(e.key==='Escape'){
  if($('dialog[open]'))return;
  if(head.classList.contains('open')){menu(false);menuButton.focus({preventScroll:true})}
  else if(!e.target.closest('#telegram')&&$('#brief')&&!$('#brief').hidden&&$('#brief').getBoundingClientRect().bottom>0)$('#brief .close').click();
 }
});
all('details').forEach(d=>d.addEventListener('toggle',()=>{if(d.open)appear($('.answer',d),-7);refresh()}));
// The home page adds its continuous, native-scroll scene in journey.js.
const quotes=all('.quotes blockquote');
let index=0;
all('.quotecontrols button').forEach((button,i)=>button.onclick=()=>{
 index=(index+(i?1:-1)+quotes.length)%quotes.length;
 quotes.forEach((q,j)=>q.hidden=index!==j);
 $('.quotecontrols span').textContent=(index+1)+' из '+quotes.length;
 appear(quotes[index]);refresh();
});
const tabs=all('#journal .switch button'),issues=all('#journal .issue');
function issue(i,play=true){
 tabs.forEach((a,j)=>a.setAttribute('aria-pressed',i===j));
 issues.forEach((a,j)=>{a.hidden=j!==i});
 if(play&&motion&&!reduced.matches){
  gsap.fromTo(issues[i].children,{y:12,opacity:.45},{y:0,opacity:1,duration:.38,stagger:.046,ease:'power3.out',overwrite:true,clearProps:'opacity,transform'});
 }
 if(play)refresh();
}
tabs.forEach((b,i)=>{
 b.onclick=()=>{if(issues[i].hidden)issue(i)};
 b.onkeydown=e=>{
  const n={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:tabs.length-1}[e.key];
  if(n===undefined)return;
  e.preventDefault();
  const next=(n+tabs.length)%tabs.length;
  tabs[next].focus({preventScroll:true});issue(next);
 };
});
const storedIssue=issues.findIndex(el=>el.id===visit?.issue);
if(storedIssue>=0)issue(storedIssue,false);
else if(visit?.guides)issue(1,false);
const rows=all('.rows>a'),filter=all('.filters button'),query=$('#query');
if(rows.length){
 let selected='';
 const normalize=s=>s.trim().toLowerCase().replaceAll('ё','е');
 const search=()=>{
  const value=normalize(query?.value||'');
  rows.forEach(row=>row.hidden=!!(selected&&row.dataset.cat!==selected)||!normalize(row.textContent+' '+(row.dataset.search||'')).includes(value));
  if($('#empty'))$('#empty').hidden=rows.some(a=>!a.hidden);
  refresh();
 };
 const archive=filter.findIndex(b=>b.textContent==='Забавно-Полезно');
 const pageUrl=new URL(location.href);
 const isBlog=pageUrl.pathname==='/blog/'||pageUrl.pathname==='/blog/index.html';
 const filterBy=i=>{selected=i?filter[i].textContent:'';filter.forEach((a,j)=>a.setAttribute('aria-pressed',i===j));search()};
 filter.forEach((b,i)=>b.onclick=()=>{
  filterBy(i);
  if(isBlog){
   const next=new URL(location.href);
   next.searchParams.delete('page');
   if(i)next.searchParams.set('category',selected);
   else next.searchParams.delete('category');
   next.hash=i===archive?'money-history':'';
   if(next.href!==location.href)history.pushState(history.state,'',next);
  }
 });
 function readFilter(){
  const params=new URLSearchParams(location.search);
  const index=filter.findIndex(el=>el.textContent===params.get('category'));
  filterBy(location.hash==='#money-history'&&archive>=0?archive:Math.max(0,index));
 }
 if(isBlog){
  readFilter();
  addEventListener('popstate',readFilter);
  addEventListener('pageshow',readFilter);
  // Older journal links point at a specific page of ten entries.
  const pageNumber=Number(pageUrl.searchParams.get('page'));
  if(pageNumber>1&&!returning&&!location.hash){
   addEventListener('load',()=>requestAnimationFrame(()=>{
    const row=rows.filter(item=>!item.hidden)[(pageNumber-1)*10];
    if(row)jump(row,true);
   }),{once:true});
  }
 }
 if(query) query.oninput=search;
}
const chooser=$('#chooser');
if(chooser){
 const q=[
  ['Что важнее сейчас?','Налоги и НДС','Деньги и прибыль','Решение о росте'],
  ['Что нужно выяснить?',['Как выбрать ставку НДС?','Как подготовить переход?','Где снизить нагрузку?'],['Где теряем деньги?','Как наладить учёт?','Как контролировать прибыль?'],['Окупится ли проект?','Что изменит кредит?','Как принимать решения регулярно?']],
  ['Какой формат вам ближе?','Разовый разбор','Работа над проектом','Ежемесячная поддержка']
 ];
 let answers=[];
 const render=()=>{
  const n=answers.length;
  if(n===3){
   const [a,b,c]=answers;
   const id=c===2?(a===2?8:7):a===0?[0,6,5][b]:a===1?[[2,1],[3,3],[1,3]][b][c]:b===2?8:4;
   const row=rows[id];
   chooser.innerHTML='<p>Вам подойдёт</p><h3>'+$('h3',row).textContent+'</h3><p>'+$('p',row).textContent+'</p><br><a class="button" href="'+row.getAttribute('href')+'">Подробнее об услуге</a>';
  }else{
   const options=n===1?q[1][answers[0]+1]:q[n].slice(1);
   chooser.innerHTML='<p>Вопрос '+(n+1)+' из 3</p><h3>'+q[n][0]+'</h3>'+options.map(t=>'<button>'+t+$('.arr').outerHTML+'</button>').join('');
   all('button',chooser).forEach((b,i)=>b.onclick=()=>{answers.push(i);render()});
  }
  if(n>0){
   const back=document.createElement('button');back.className='restart';back.textContent=n===3?'Начать заново':'Назад';back.onclick=()=>{if(n===3)answers=[];else answers.pop();render()};chooser.append(back);
  }
  appear(chooser);refresh();
 };render();
}
const signals=$('[id^="signal-"][type=checkbox]')?.closest('table'),score=$('#signal-count');
if(signals&&score){
 signals.classList.add('scorecard');
 const boxes=all('input[type=checkbox]',signals);
 const count=()=>{score.value=boxes.filter(input=>input.checked).length+' из '+boxes.length};
 signals.addEventListener('change',count);
 window.addEventListener('pageshow',count);
 count();
}
const form=$('#lead'),submit=$('#next'),back=$('[data-back]'),error=$('.error',form);
const steps=all('fieldset',form);
let current=0;
const field=name=>form.elements.namedItem(name);
const finalLabel=form.dataset.product==='premium'?'Обсудить подключение':'Записаться на разбор';
function go(n,quiet=false){
 current=n;
 steps.forEach((el,i)=>el.hidden=i!==current);error.textContent='';
 $('#counter').textContent='Шаг '+(n+1)+' из '+steps.length;
 $('.meter i').style.transform='scaleX('+(n+1)/steps.length+')';
 back.hidden=!n;$('span',submit).textContent=n===2?finalLabel:'Далее';
 // Quiet means we are about to navigate to the form. Its top does not
 // move; refreshing ScrollTrigger on the next frame cancels native scrolling.
 // Lenis resizes synchronously in jump(), and no scene lives below the form.
 if(quiet)return;
 // Fade the new questions without moving a control under the cursor or
 // changing its scroll target during a fast Back → Next sequence.
 appear(steps[n],0);refresh();
 const rect=form.getBoundingClientRect();
 if(rect.top<0||rect.bottom>innerHeight)form.scrollIntoView({block:'center',behavior:'instant'});
 if(matchMedia('(pointer:fine)').matches)$('input,textarea,select',steps[n]).focus({preventScroll:true});
}
let prepared='',automaticIndustry='',manualIndustry=false;
const proposal=$('.front .suggest button:first-child');
const question=field('question'),industryField=field('industry');
// Only remove a paragraph we inserted. Editing it makes it the visitor's
// own text; adding a separate comment before or after it is reversible.
const fromExample=()=>prepared&&question.value.includes(prepared);
function promptState(){
 if(!proposal||!site.recommend)return;
 const {key}=site.recommend;
 const mode=fromExample()?'remove':question.value.trim()?'append':'add';
 if(mode===proposal.dataset.mode&&proposal.dataset.sampleKey===key)return;
 proposal.dataset.mode=mode;proposal.dataset.sampleKey=key;
 $('span',proposal).textContent=mode==='remove'?'Убрать пример':
  (mode==='append'?'Добавить расчёт: ':'Взять расчёт: ')+window.MaximaScenarios.cases[key].name;
}
site.consider=example=>{
 site.recommend=example;
 site.reflect?.(example);
 if(proposal)question.placeholder=window.MaximaOwners.titles[example.key].question;
 promptState();
};
question.addEventListener('input',()=>{if(!fromExample())prepared='';promptState()});
industryField.addEventListener('change',()=>{manualIndustry=true});
function insertMessage(message){
 if(message.length>question.maxLength){
  error.textContent='Чтобы добавить текст, освободите ещё '+(message.length-question.maxLength)+' симв. Ваш вопрос сохранён.';
  return false;
 }
 question.value=message;error.textContent='';return true;
}
function returnToQuestion(){
 if(form.isConnected&&current!==0&&!submit.disabled)go(0,true);
}
function addSuggestion(suggestion){
 if(!question.value.includes(suggestion)){
  insertMessage(question.value.trim()?question.value+'\n\n'+suggestion:suggestion);
 }
}
site.compose=({ask,industry},append=false)=>{
 if(!form.isConnected||submit.disabled)return;
 const q=question,sector=industryField;
 const prior=fromExample(),empty=!q.value.trim();
 if(empty||prior||append){
  const separated=prior?prepared.startsWith('\n\n'):append&&!empty;
  const extra=separated?'\n\n'+ask:ask;
  const message=prior?q.value.replace(prepared,()=>extra):empty?ask:q.value+extra;
  if(!insertMessage(message))return;
  prepared=extra;
  if(!manualIndustry&&(!sector.value||sector.value===automaticIndustry)){
   sector.value=industry||'';
   automaticIndustry=sector.value;
  }
 }
 promptState();
 returnToQuestion();
};
back.onclick=()=>go(current-1);
all('.suggest button').forEach(b=>b.onclick=()=>{
 const topic=form.dataset.topic,prompt=b.textContent.trim();
 error.textContent='';
 if(b.dataset.mode==='add'||b.dataset.mode==='append')site.compose(site.recommend,true);
 else if(b.dataset.mode==='remove'){
  if(fromExample()){
   question.value=question.value.replace(prepared,'');
   prepared='';
   if(!manualIndustry&&industryField.value===automaticIndustry)industryField.value=automaticIndustry='';
  }
 }else{
  const suggestion=topic?(prompt===topic?'Хочу обсудить услугу «'+topic+'».':'Хочу уточнить стоимость и сроки: '+topic+'.'):prompt;
  addSuggestion(suggestion);
 }
 promptState();question.focus();question.setSelectionRange(question.value.length,question.value.length);
});
function validate(el){
 const value=el.value.trim();
 if(el.required&&(!value||(el.type==='checkbox'&&!el.checked)))return el.type==='checkbox'?'Подтвердите согласие на обработку персональных данных.':'Заполните поле «'+(el.name==='question'?'Ваш вопрос':el.parentElement.firstChild.textContent.trim())+'».';
 if(el.name==='question'&&value.length<10)return 'Опишите вопрос немного подробнее: не менее 10 символов.';
 if(el.name==='name'&&!/^[\p{L}\s-]{2,60}$/u.test(value))return 'Укажите имя буквами, от 2 до 60 символов.';
 if(el.name==='contact'&&!/^(?:@|(?:https?:\/\/)?t\.me\/)[a-z0-9_]{5,32}$/i.test(value)&&!(/^[+\d\s()-]+$/.test(value)&&/^(?:[78]\d{10}|9\d{9})$/.test(value.replace(/\D/g,''))))return 'Введите российский номер с +7 или Telegram в формате @username.';
}
form.addEventListener('input',()=>{error.textContent=''});
const showError=(message,el)=>{
 error.textContent=message;
 form.dispatchEvent(new Event('mc:form-error'));
 el?.focus();
};
function answer(){
 const values={question:question.value.trim(),industry:industryField.value};
 // The transport accepts a common services code. Retain the more precise
 // choice in the question, without modifying the visitor's textarea.
 if(['clinic','dentistry'].includes(values.industry)){
  const sector=industryField.selectedOptions[0].text;
  if(!values.question.toLowerCase().includes(sector.toLowerCase())){
   values.question=sector+'. '+values.question;
  }
  values.industry='services';
 }
 return values;
}
form.onsubmit=async e=>{
 e.preventDefault();
 if(submit.disabled)return;
 for(let n=0;n<=current;n++){
  for(const el of all('input,textarea,select',steps[n])){
   const issue=validate(el);
   if(issue){
    if(n!==current)go(n);
    showError(issue,el);return;
   }
  }
 }
 const data=answer();
 if(data.question.length>question.maxLength){
  go(0);
  showError('Сократите вопрос на '+(data.question.length-question.maxLength)+' симв., чтобы указать отрасль. Ваш текст сохранён.',question);
  return;
 }
 if(current<2){go(current+1);return}
 const contact=field('contact').value.trim();
 if(/^[+\d\s()-]+$/.test(contact)){
  const digits=contact.replace(/\D/g,'').slice(-10);
  data.contact='+7 ('+digits.slice(0,3)+') '+digits.slice(3,6)+'-'+digits.slice(6,8)+'-'+digits.slice(8);
 }
 if(location.hostname!=='maxima-consulting.ru'||typeof form.submitLead!=='function'){
  showError('Отправка недоступна. Напишите Максиму в Telegram или позвоните.');return;
 }
 submit.disabled=back.disabled=true;form.setAttribute('aria-busy','true');
 $('span',submit).textContent='Отправляем…';
 let wrap;
 try{
  wrap=await form.submitLead(data);
 }catch{
  if(form.isConnected){
   form.removeAttribute('aria-busy');
   submit.disabled=back.disabled=false;$('span',submit).textContent=finalLabel;
   showError('Не удалось отправить заявку. Повторите попытку или напишите в Telegram.');
  }
  return;
 }
 const title=$('.lead-thankyou__title',wrap);
 title.tabIndex=-1;title.focus({preventScroll:true});refresh();
 if(title.getBoundingClientRect().top<0||title.getBoundingClientRect().bottom>innerHeight)jump(wrap,true);
};
// Disabled in the initial HTML so a script loading failure cannot send a
// partial form or put personal data in the address bar.
submit.disabled=false;
all('[data-copy-link]').forEach(button=>button.addEventListener('click',async()=>{
 const label=button.dataset.copyLabel;
 try{
  await navigator.clipboard.writeText(button.dataset.copyLink);
  button.textContent='Ссылка скопирована';
 }catch{
  const url=button.nextElementSibling;
  if(url?.matches('input')){url.hidden=false;url.focus();url.select();}
  button.textContent='Скопируйте выделенную ссылку';
 }
 setTimeout(()=>button.textContent=label,2400);
}));
if(motion){
 if($('.portfolio')){
  const mq=gsap.matchMedia();
  mq.add('(min-width:951px) and (min-height:620px) and (prefers-reduced-motion:no-preference)',()=>{
   gsap.fromTo('#journal',{scale:.78,rotate:-3.5,y:44},{scale:1,rotate:0,y:0,ease:'power1.out',scrollTrigger:{trigger:'.journal-edge',start:'top bottom',end:'top 13%',scrub:.16}});
  });
  mq.add('(prefers-reduced-motion: no-preference)',()=>{
   gsap.fromTo('#about',{'--dawn':0},{'--dawn':1,ease:'sine.in',scrollTrigger:{trigger:'.interior',start:'top bottom',end:'bottom 60%',scrub:.25}});
   // Animate the interior inside its own frame, never across the portrait.
   gsap.fromTo('.interior img',{scale:1.16,yPercent:-7},{scale:1.02,yPercent:.85,ease:'none',scrollTrigger:{trigger:'.interior',start:'top bottom',end:'bottom top',scrub:.34}});
   gsap.fromTo('.issue .post img',{clipPath:'inset(0 0 86% 0)'},{clipPath:'inset(0 0 0% 0)',ease:'power1.out',stagger:.07,scrollTrigger:{trigger:'.journal-edge',start:'top 82%',end:'top 23%',scrub:.21}});
   // The faint underdrawing is always there. The pencil and the timeline
   // advance on the same pass, without holding or snapping the page.
   gsap.timeline({defaults:{ease:'none'},scrollTrigger:{trigger:'#process',start:'top 78%',endTrigger:'#process .steps',end:'bottom 62%',scrub:.24}})
    .fromTo('.plan-sheet',{yPercent:3.1},{yPercent:-3.1,duration:1},0)
    .fromTo('.plan-trace',{clipPath:'polygon(0 0, 12% 0, -14% 100%, 0 100%)'},{clipPath:'polygon(0 0, 128% 0, 102% 100%, 0 100%)',duration:.61,ease:'power1.inOut'},0)
    .fromTo('#process .steps',{'--through':0},{'--through':1,duration:.79},.21);
  });
 }
 // The line joins actual steps. Exclusions are not steps, and the distance
 // between markers follows the height of the text at the current width.
 if($('#method .steps')){
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)',()=>{
   for(const item of all('#method .steps li:not(:last-child)')){
    gsap.fromTo(item,{'--reach':0},{'--reach':1,ease:'none',
     scrollTrigger:{trigger:item,start:'top 74%',end:'bottom 74%',scrub:.16}});
   }
  });
 }
 const reveal=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   reveal.unobserve(entry.target);gsap.from(entry.target,{y:22,opacity:.52,duration:.72,ease:'power3.out',clearProps:'transform,opacity'});
  }
 },{threshold:.08});
 all('#process .steps li, .faq details, #articles-issue .post, .bio>div, .prices article, .quotes').forEach(e=>reveal.observe(e));
}
window.addEventListener('load',()=>{
 if(motion)ScrollTrigger.refresh();
 const target=document.getElementById(anchorId(location.hash));
 if(target?.matches('details[data-deep-link]'))target.open=true;
 if(target&&!returning)requestAnimationFrame(()=>jump(target,true));
});
})();
