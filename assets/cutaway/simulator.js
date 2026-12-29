(() => {
  'use strict';
  const $=(q,root=document)=>root.querySelector(q);
  const lab=$('.lab');
  if(!lab)return;
  const {cases}=window.MaximaScenarios;
  const site=window.Maxima;
  const animated=()=>site.motion&&!site.reduced.matches;
  const all=q=>Array.from(lab.querySelectorAll(q));
  const tabs=all('[data-model]'),arts=all('[data-art]'),inputs=all('.lab-inputs input');
  const object=$('.model-object',lab),space=$('.model-space',lab);
  const dialog=$('.assumptions',lab),headline=$('.sim-data h3',lab),result=$('.outcome',lab);
  const compare=$('.compare-action',lab),owners=window.MaximaOwners;
  const figure=$('strong',result),settings=$('.restart-model',lab);
  const meter=all('.lab-inputs .scale i')[0];
  const plan=$('#process .work-plan');
  const legend=$('.measurement',object),dial=$('.measure-dial',space),ctx=dial.getContext('2d');
  const {num,pct,money}=window.MaximaScenarios;
  // The ring under the building is a scale, not a decoration. Label the
  // quantity being filled, and plot a threshold only in the very same units.
  const units={
    coffee:r=>values[0]>values[1]?'Чашка в убыток':'Вклад чашки: '+pct(r.part*100)+' от прежнего',
    clinic:r=>r.measure,
    dentistry:r=>'Занято '+num(r.part*1000)+' из 1 000 ч',
    wash:r=>'Аренда: '+pct(r.part*100)+' от 300 тыс. ₽',
    shop:r=>'Запас: '+num(values[0])+' из 90 дн.',
    restaurant:r=>'Чек: '+money(values[0])+' из 3 000 ₽',
    factory:r=>r.measure
  };
  const needle={at:0};
  function scale(){
    if(!ctx)return;
    const {at}=needle,zero=outcome.target;
    const tint=outcome.negative?'#a43f25':'#006453';
    ctx.setTransform(2.4,0,0,2.4,0,0);
    ctx.clearRect(0,288,600,252);
    const point=(f,extension=0)=>{
      const angle=Math.PI*(1.04*f-.02);
      return [300-(263+extension)*Math.cos(angle),337+(149+extension*.73)*Math.sin(angle)];
    };
    const notch=(f,s,e,w,c)=>{
      ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();
      ctx.moveTo(...point(f,s));ctx.lineTo(...point(f,e));ctx.stroke();
    };
    const count=key==='factory'?20:100;
    for(let i=0;i<=count;i++){
      const f=i/count,lit=f<=at&&at>0,major=i%(count/10)===0;
      notch(f,0,major?27:lit?17:12,count===20?5:major?2.8:2.1,lit?tint:'#b4c9be');
    }
    if(zero>0&&zero<=1)notch(zero,-6,32,4,'#142d29');
    const [x,y]=point(at,30);
    ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);
    ctx.fillStyle=tint;ctx.fill();ctx.strokeStyle='#fafaf5';ctx.lineWidth=2.65;ctx.stroke();
  }
  function calibrate(tween){
    legend.textContent=units[key](outcome);
    if(site.motion)gsap.killTweensOf(needle);
    if(tween&&animated()){
      gsap.to(needle,{at:outcome.part,duration:.45,ease:'power3.out',onUpdate:scale});
    }else{needle.at=outcome.part;scale()}
  }
  const cache=new Map();
  const init=k=>cases[k].inputs.map(x=>x.value);
  const exists=k=>arts.some(a=>a.dataset.art===k);
  const saved=site.visit?.model;
  for(const [k,pair] of Object.entries(saved?.values||{})){
    if(!exists(k)||!Array.isArray(pair)||pair.length!==2)continue;
    if(cases[k].inputs.every(({min,max,step},i)=>Number.isFinite(pair[i])&&pair[i]>=min&&pair[i]<=max&&(pair[i]-min)%step===0))cache.set(k,pair.slice());
  }
  let key='', art, model, values, outcome;
  // Only the reader can change this view. The page's scroll position has no
  // bearing on the cross-section, its button label or the selected business.
  let showingInk;
  const labelView=ink=>{
    if(showingInk===ink)return;
    showingInk=ink;
    const label=ink?'Показать макет':'Показать чертёж';
    $('.view-mode span',object).textContent=label;
    object.setAttribute('aria-pressed',String(ink));
    object.setAttribute('aria-label',label);
  };
  let scanMotion,lastScan=-1,held=null,dragClick=false;
  const remember=()=>site.consider({ask:outcome.ask,industry:model.industry,key,values:values.slice()});
  // Every plate starts with a real, matched pair embedded in the HTML. The
  // gallery, travelling page, drafting table and final drawing can all borrow
  // the same image. Only replace a proof after the larger file has decoded.
  const plates=new Map(),copies=new Map();
  for(const a of arts){
    for(const face of ['render','draft']){
      const pic=$('.'+face,a),id=a.dataset.art+':'+face;
      const hd=new URL(pic.dataset.hdSrc,document.baseURI).href;
      plates.set(id,{pic,hd,proof:pic.src,started:false});
      pic.onerror=()=>{if(pic.src===hd)pic.src=plates.get(id).proof};
    }
  }
  const plate=(k,face='render')=>plates.get(k+':'+face);
  function release(node){
    if(copies.delete(node))node.onerror=null;
  }
  function mount(node,k,face='render'){
    const p=plate(k,face);
    copies.set(node,p);
    node.onerror=()=>{if(node.src===p.hd)node.src=p.proof};
    if(node.src!==p.pic.src)node.src=p.pic.src;
  }
  function enlarge(k,face='render'){
    const p=plate(k,face);
    if(!p||p.started||navigator.connection?.saveData)return;
    p.started=true;
    const full=new Image();
    full.decoding='async';
    full.src=p.hd;
    full.decode().then(()=>{
      if(!full.naturalWidth)return;
      p.pic.src=p.hd;
      // A completion for a previous shop must not change the current one.
      for(const [node,source] of copies)if(source===p)node.src=p.hd;
    }).catch(()=>{p.started=false});
  }
  function loadArt(item){
    if(!item)return;
    enlarge(item.dataset.art);
    enlarge(item.dataset.art,'draft');
  }
  let near=false;
  function prepareArt(){
    if(near){loadArt(art);return}
    if(!plan||navigator.connection?.saveData||document.readyState!=='complete')return;
    // Once the hero is ready, give the current drawing a head start. Ignore stale choices.
    const choice=art;
    const warm=()=>{if(choice===art&&!near)loadArt(choice)};
    if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:1000});
    else setTimeout(warm,250);
  }
  if(plan&&document.readyState!=='complete')window.addEventListener('load',prepareArt,{once:true});
  function hydrate(){
    if(near)return;
    near=true;
    loadArt(art);
  }
  if('IntersectionObserver' in window){
    const io=new IntersectionObserver(([r])=>{if(r.isIntersecting){hydrate();io.disconnect()}},{rootMargin:'1050px'});
    io.observe(lab);
  }else hydrate();
  function paintScan(progress) {
    if(!art)return;
    const t=Math.max(0,Math.min(1,progress));
    if(t===lastScan||(t>0&&t<1&&Math.abs(t-lastScan)<.0002))return;
    lastScan=t;
    const from=(1-t)*100;
    $('.render',art).style.clipPath=t===1?'none':'inset(0 '+from+'% 0 0)';
    $('.draft',art).style.clipPath=t===0?'none':'inset(0 0 0 '+t*100+'%)';
    $('.construction',space).style.opacity=(1-t)*.61;
    const tracer=$('.scanner',space);
    tracer.style.opacity=String(Math.min(1,Math.min(t,1-t)*10));
    object.style.setProperty('--solid',t);
  }
  function scan(target) {
    scanMotion?.kill();
    if(!animated()){paintScan(target);return}
    const obj={at:lastScan};
    scanMotion=gsap.to(obj,{at:target,duration:.63,ease:'power2.inOut',
      onUpdate:()=>paintScan(obj.at),onComplete:()=>{paintScan(target);scanMotion=null}});
  }
  object.onclick=e=>{
    if(e.detail&&dragClick){dragClick=false;return}
    labelView(!showingInk);scan(showingInk?0:1);
  };
  // A tap still toggles. Horizontal inspection is optional and reversible;
  // vertical touch motion is never prevented, even when it starts on a floor.
  object.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    // Only ignore the click generated by the drag itself. A new press on
    // the caption or the drawing is a separate action, even without a pause.
    dragClick=false;
    if(!space.contains(e.target))return;
    held={id:e.pointerId,x:e.clientX,y:e.clientY,rect:art.getBoundingClientRect(),drag:false};
    space.setPointerCapture(e.pointerId);
  });
  function inspectAt(t){
    scanMotion?.kill();scanMotion=null;
    const at=Math.min(1,Math.max(0,t));
    labelView(at<.5);
    paintScan(at);
  }
  space.addEventListener('pointermove',e=>{
    if(!held||held.id!==e.pointerId)return;
    const dx=Math.abs(e.clientX-held.x),dy=Math.abs(e.clientY-held.y);
    if(!held.drag){
      if(dy>dx&&dy>6){held=null;return}
      if(dx<6||dx<=dy*1.6)return;
      held.drag=true;
      object.classList.add('examining');
    }
    inspectAt((e.clientX-held.rect.left)/held.rect.width);
  });
  function letGo(e){
    if(held?.id!==e.pointerId)return;
    dragClick=held.drag&&e.type!=='pointercancel';
    held=null;object.classList.remove('examining');
  }
  for(const type of ['pointercancel','pointerup','lostpointercapture'])space.addEventListener(type,letGo);
  object.addEventListener('keydown',e=>{
    const at={Home:0,End:1,ArrowLeft:lastScan-.1,ArrowRight:lastScan+.1}[e.key];
    if(at==null)return;
    e.preventDefault();inspectAt(Math.round(at*10)/10);
  });
  function update(mark=false){
    outcome=model.compute(...values);
    inputs.forEach((el,i)=>{
      const cfg=model.inputs[i],value=values[i],label=cfg.format(value);
      const scale=el.parentElement;
      el.value=String(value);
      scale.style.setProperty('--ratio',(value-cfg.min)/(cfg.max-cfg.min));
      el.setAttribute('aria-valuetext',label);
      $('output',scale.parentElement).value=label;
    });
    const first=model.inputs[0];
    meter.hidden=!(outcome.limit>first.min&&outcome.limit<first.max);
    if(!meter.hidden)meter.style.setProperty('--point',(outcome.limit-first.min)/(first.max-first.min));
    lab.classList.toggle('bad',Boolean(outcome.negative));
    result.classList.toggle('worded',Boolean(outcome.long || outcome.value.length>13));
    $('.out-what',result).textContent=outcome.caption;
    figure.textContent=outcome.value;
    $('.out-how',result).textContent=outcome.hint;
    calibrate(mark);
    $('.formula',dialog).textContent=outcome.formula;
    $('.method',dialog).textContent=outcome.about;
    settings.disabled=values.every((v,i)=>v===model.inputs[i].value);
    const test=owners.proposal(key,values[0]);
    $('b',compare).textContent=first.format(values[0])+' и '+first.format(test);
    if(mark)remember();
    site.dialSync?.(key,values,mark);
  }
  function select(k,{user=false}={}){
    if(!exists(k))return;
    if(key===k){if(user)remember();return}
    scanMotion?.kill();scanMotion=null;lastScan=-1;held=null;object.classList.remove('examining');
    key=k;model=cases[k];lab.dataset.current=k;
    if(!cache.has(k))cache.set(k,init(k));
    values=cache.get(k);
    labelView(false);
    tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.model===k)));
    arts.forEach(a=>{
      a.hidden=a.dataset.art!==k;
      if(!a.hidden)art=a;
    });
    prepareArt();
    $('.model-name span',lab).textContent=key==='clinic'?'Медицинская клиника':model.name;
    if(plan){
      for(const sheet of plan.querySelectorAll('.plan-sketch img'))mount(sheet,k,'draft');
      $('figcaption span',plan).textContent=model.name;
      $('figcaption a',plan).setAttribute('aria-label','К расчёту: '+model.name);
    }
    headline.textContent=model.title;
    inputs.forEach((el,i)=>{
      const {name,min,max,step}=model.inputs[i];
      el.min=min;el.max=max;el.step=step;
      $('#sim-label-'+i).textContent=name;
    });
    update(user);
    if(user)hydrate();
    paintScan(1);
  }
  function userSelect(k){
    if(k!==key)select(k,{user:true});else remember();
    try{history.replaceState(null,'','#'+k)}catch{}
  }
  tabs.forEach((b,i)=>{
    b.onpointerenter=e=>{if(e.pointerType==='mouse')loadArt(arts[i])};
    b.onfocus=()=>loadArt(arts[i]);
    b.onclick=()=>userSelect(b.dataset.model);
    b.onkeydown=e=>{
      const j={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:tabs.length-1}[e.key];
      if(j===undefined)return;
      e.preventDefault();
      const next=tabs[(j+tabs.length)%tabs.length];
      next.focus({preventScroll:true});userSelect(next.dataset.model);
    };
  });
  inputs.forEach((el,i)=>el.oninput=()=>{
    values[i]=Number(el.value);
    update(true);
  });
  settings.onclick=()=>{values.splice(0,2,...init(key));update(true);inputs[0].focus({preventScroll:true})};
  $('.explain',lab).onclick=()=>{
    dialog.showModal();
    if(animated())gsap.fromTo(dialog,{y:12,opacity:0},{y:0,opacity:1,duration:.34,overwrite:true});
  };
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
  });
  dialog.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation()});
  $('[data-model-lead]',lab).onclick=remember;
  const hashKey=()=>location.hash.slice(1);
  select(exists(saved?.key)?saved.key:exists(hashKey())?hashKey():lab.dataset.default);
  window.addEventListener('hashchange',()=>{if(exists(hashKey()))select(hashKey())});
  site.lab={
    get key(){return key},select,exists,hydrate,
    state:()=>({key,values:Object.fromEntries(cache)}),
    repaint(){
      update();
      if(site.visit?.suggest===key)remember();
    },
    mount,release,enlarge,proof:k=>plate(k).proof,
    snapshot(k=key){return (cache.get(k)||init(k)).slice()},
    accept(k,inputs,mark=false){
      cache.set(k,inputs.slice());
      if(key===k){
        values=cache.get(key);update(mark);
      }
    }
  };
})();
