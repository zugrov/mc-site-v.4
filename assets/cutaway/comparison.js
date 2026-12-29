(() => {
  'use strict';
  const $=(q,r=document)=>r.querySelector(q);
  const dialog=$('#comparison');
  if(!dialog)return;
  const site=window.Maxima,lab=site.lab,owners=window.MaximaOwners;
  const {cases,word}=window.MaximaScenarios;
  const get=q=>$(q,dialog),slider=get('#alternative'),sleeve=slider.parentElement;
  const variants=Array.from(dialog.querySelectorAll('.variants>div'));
  const save=get('.keep-plan'),use=get('.use-plan'),status=get('.save-info');
  const format=(key,n)=>key==='shop'?n+' '+word(n,'день','дня','дней'):cases[key].inputs[0].format(n);
  let key,first,second,a,b,base,delta,goal;
  function adjust(){
    const input=+slider.value,answer=goal?.find(input);
    b=answer?.x??input;
    const ratio=v=>(v-slider.min)/(slider.max-slider.min);
    const txt=goal?goal.unit(input):first.format(input);
    sleeve.style.setProperty('--ratio',ratio(input));
    if(!goal)sleeve.style.setProperty('--point',ratio(a));
    slider.setAttribute('aria-valuetext',goal?txt:format(key,b));
    get('output').value=txt;
    delta=owners.compare(key,a,b,base);
    if(answer)Object.assign(delta,answer,{question:goal.title});
    const {from,to,diff,effect,advice,label,better}=delta;
    $('small',variants[1]).textContent=!answer?'Что если':answer.possible?'По цели':'Предел';
    const lo=Math.min(from.amount||0,to.amount||0,0);
    const hi=Math.max(from.amount||0,to.amount||0,0),span=hi-lo||1;
    [from,to].forEach((res,i)=>{
      const col=variants[i];
      $('p span',col).textContent=format(key,i?b:a);
      const raw=res.value,value=$('b',col);
      value.textContent=raw;
      col.classList.toggle('text-result',raw.length>12||res.amount===null);
      col.classList.toggle('debit',res.negative);
      const bar=$('i',col);
      bar.style.setProperty('--left',(Math.min(0,res.amount||0)-lo)/span*100+'%');
      bar.style.setProperty('--extent',Math.abs(res.amount||0)/span*100+'%');
      bar.style.setProperty('--zero',-lo/span*100+'%');
    });
    get('.difference p').textContent=label;
    const result=get('.difference strong');
    result.textContent=effect;
    result.classList.toggle('text-result',(!answer&&(diff===null||diff===0))||effect.length>13);
    get('.difference div').textContent=advice;
    dialog.classList.toggle('unfavorable',better===false);
    dialog.classList.toggle('same',better===null);
    use.disabled=b===a||answer?.possible===false;
    if(answer){
      const label=!answer.possible?'Вне диапазона':b===a?'Уже в расчёте':'Применить вариант';
      use.firstChild.nodeValue=label;
    }
    status.textContent='';
  }
  function openSheet(fromGoal){
    key=lab.key;
    [a,base]=lab.snapshot();[first,second]=cases[key].inputs;
    goal=fromGoal?window.MaximaGoal(key,base):null;
    const cfg=goal||first;
    slider.min=cfg.min;slider.max=cfg.max;slider.step=cfg.step;
    slider.value=fromGoal?goal.initial:owners.proposal(key,a);
    $('i',sleeve).hidden=fromGoal;
    use.firstChild.nodeValue='Применить вариант';
    const meta=owners.titles[key];
    get('label').textContent=cfg.name;
    get('#plan-title').textContent=fromGoal?goal.title:meta.compare;
    get('.plan-head p').textContent=cases[key].name+' · '+second.name+': '+second.format(base);
    get('.hypothesis').textContent='Учебный пример. '+meta.basis;
    dialog.classList.toggle('from-goal',fromGoal);
    adjust();
    dialog.showModal();dialog.scrollTop=0;
    slider.focus({preventScroll:true});
    if(site.motion&&!site.reduced.matches){
      gsap.fromTo(dialog,{opacity:.3,y:23},{opacity:1,y:0,duration:.39,overwrite:true,ease:'power3.out',clearProps:'transform,opacity'});
      gsap.fromTo([...variants,get('.difference')],{opacity:.4,y:12},{opacity:1,y:0,duration:.43,stagger:.048,overwrite:true,ease:'power3.out',clearProps:'transform,opacity'});
    }
  }
  $('.compare-action').onclick=()=>openSheet(false);
  $('.goal-action').onclick=()=>openSheet(true);
  get('.close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  slider.oninput=adjust;
  use.onclick=()=>{
    lab.accept(key,[b,base],true);dialog.close();
    const output=$('.outcome'),r=output.getBoundingClientRect();
    if(r.top<0||r.bottom>innerHeight)output.scrollIntoView({block:'center',behavior:site.reduced.matches?'instant':'smooth'});
  };

  // Draw only the chosen case and its hypothetical values, never the lead form.
  async function print(k,x,y,fixed,d){
    const cfg=cases[k],meta=owners.titles[k];
    // An embedded, origin-clean print plate also works in an opaque iframe.
    // Do not read pixels from the on-screen image or make its load depend on CORS.
    const printable=src=>{const img=new Image();img.crossOrigin='anonymous';img.src=src;return img};
    const cover=printable(lab.proof(k)),logo=printable(dialog.dataset.sign);
    await Promise.all([document.fonts.ready,cover.decode(),logo.decode()]);
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=1500;
    const c=canvas.getContext('2d'),paper='#f7f7f1',ink='#102f2a',muted='#466258',accent='#006453',rust='#934029';
    const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const font=(size,weight)=>{c.font=weight+' '+size+'px Onest, Arial, sans-serif';if('letterSpacing' in c)c.letterSpacing=-size*(size>=45?.047:.021)+'px'};
    function write(text,x,y,size=34,w=450,color=ink,max=1040,align='left'){
      font(size,w);
      while(c.measureText(text).width>max&&size>19)font(--size,w);
      c.textAlign=align;c.fillStyle=color;c.fillText(text,x,y,max);
    }
    function wrap(text,x,y,max,size,leading,w=430,color=ink){
      font(size,w);
      let row='';
      for(const item of text.split(' ')){
        if(row&&c.measureText(row+' '+item).width>max){
          write(row,x,y,size,w,color,max);y+=leading;row='';
        }
        row+=(row?' ':'')+item;
      }
      if(row)write(row,x,y,size,w,color,max);
      return y;
    }
    box(0,0,1200,1500,paper);
    c.drawImage(logo,76,55,66,66);
    write('maxima',154,102,43,690);write('consulting',313,102,43,445);
    write('Расчёт для собственника',1126,101,31,455,muted,520,'right');
    box(76,151,1048,2,'#bdd0c6');
    c.save();c.shadowColor='#17362925';c.shadowBlur=26;c.shadowOffsetY=18;c.drawImage(cover,716,157,435,391.5);c.restore();
    write(cfg.name,76,248,43,530,accent,610);
    wrap(d.question||meta.compare,73,329,635,d.goal?53:61,61,525);
    wrap(cfg.inputs[1].name+': '+cfg.inputs[1].format(fixed),76,490,637,31,39,455,muted);
    box(76,572,1048,2,'#bdd0c6');box(598,572,2,221,'#bdd0c6');
    write(cfg.inputs[0].name,76,630,32,470,muted);
    [d.from,d.to].forEach((res,i)=>{
      const left=i?654:76;
      const group=!i?'Сейчас: ':d.possible===false?'Предел: ':d.goal?'По цели: ':'Вариант: ';
      write(group+format(k,i?y:x),left,696,40,490,ink,459);
      write(res.value,left-2,775,63,530,res.negative?rust:accent,465);
    });
    box(0,850,1200,385,ink);
    write(d.label,76,925,34,475,'#d7e5dd');
    write(d.effect,72,1034,95,510,d.better===false?'#ffd1ad':d.better?'#b3f1cb':paper);
    wrap(d.advice,77,1108,1040,32,42,420,'#fffef7');
    wrap('Учебная модель. '+meta.basis,76,1304,1038,32,41,430,muted);
    box(76,1390,1048,2,'#bdd0c6');
    write('Максим Зугров · Внешний финдиректор',76,1452,29,445,muted,650);
    write('maxima-consulting.ru',1124,1452,31,550,accent,420,'right');
    const file=await new Promise((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error('png')),'image/png'));
    const href=URL.createObjectURL(file),anchor=document.createElement('a');
    anchor.download='maxima-'+k+(d.goal?'-goal-'+d.target:'')+'-'+x+'-'+y+'.png';anchor.href=href;
    dialog.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(href),45000);
  }
  save.onclick=async()=>{
    if(save.disabled)return;
    const current=delta;save.disabled=true;save.setAttribute('aria-busy','true');
    try{
      await print(key,a,b,base,current);
      if(current===delta)status.textContent='PNG готов. В файле только учебные цифры.';
    }catch{
      if(current===delta)status.textContent='Не удалось создать файл. Можно сделать снимок экрана.';
    }finally{save.disabled=false;save.removeAttribute('aria-busy')}
  };
})();
