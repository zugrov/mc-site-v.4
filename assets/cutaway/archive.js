(() => {
  'use strict';
  const dialog=document.querySelector('#collection');
  if(!dialog||!dialog.showModal)return;
  const site=window.Maxima,animated=()=>site.motion&&!site.reduced.matches;
  const $=q=>dialog.querySelector(q),list=q=>[...dialog.querySelectorAll(q)];
  const opener=[...document.querySelectorAll('.cabinet [data-show]')];
  const view=$('.inspect-photo'),mode=$('.loupe-mode'),lens=$('canvas');
  const photos=list('[data-subject]'),texts=list('[data-info]'),ctx=lens.getContext('2d');
  const originals=photos.map(im=>im.src),studies=new Map();
  const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
  let selected=0,zoom=true,x=.5,y=.5,frame=0,drag=null,noClickUntil=0;

  // The magnifier samples the original image coordinates, never the CSS
  // thumbnail. When approaching an edge the glass stays inside the photo.
  function paint(){
    frame=0;
    if(!dialog.open||!zoom||!ctx)return;
    const img=photos[selected],w=view.clientWidth,h=view.clientHeight;
    if(!w||!h||!img.complete||!img.naturalWidth)return;
    const size=Math.min(276,h*.58),half=size/2;
    const left=clamp(x*w-half,0,w-size),top=clamp(y*h-half,0,h-size);
    const pixels=img.naturalWidth/w*size/2.4;
    const sx=clamp(x*img.naturalWidth-pixels/2,0,img.naturalWidth-pixels);
    const sy=clamp(y*img.naturalHeight-pixels/2,0,img.naturalHeight-pixels);
    lens.style.width=size+'px';lens.style.height=size+'px';
    lens.style.transform='translate3d('+left+'px,'+top+'px,0)';
    const c=lens.width/2,r=c-22,turn=Math.PI*2;
    ctx.clearRect(0,0,c*2,c*2);
    ctx.save();ctx.beginPath();ctx.arc(c,c,r,0,turn);ctx.clip();
    ctx.drawImage(img,sx,sy,pixels,pixels,0,0,c*2,c*2);ctx.restore();
    ctx.beginPath();ctx.arc(c,c,r,0,turn);ctx.strokeStyle='#fffef6';ctx.lineWidth=11;ctx.stroke();
    ctx.beginPath();ctx.arc(c,c,r+7,0,turn);ctx.strokeStyle='#004c3e';ctx.lineWidth=5;ctx.stroke();
    ctx.beginPath();
    for(let i=0;i<80;i++){
      const angle=turn*i/80,v=Math.sin(angle),u=Math.cos(angle),tick=i%10?7:17;
      ctx.moveTo(c+u*(r-5),c+v*(r-5));ctx.lineTo(c+u*(r-5-tick),c+v*(r-5-tick));
    }
    ctx.strokeStyle='#fffef6';ctx.lineWidth=2.6;ctx.stroke();
    lens.hidden=false;
  }
  const draw=()=>{if(!frame)frame=requestAnimationFrame(paint)};
  function setZoom(next){
    zoom=!!ctx&&next;
    lens.hidden=!zoom;
    view.setAttribute('aria-pressed',String(zoom));
    mode.querySelector('span').textContent=zoom?'Убрать лупу':'Показать лупу';
    if(zoom)draw();
  }
  function enhance(im){
    if(studies.has(im)||navigator.connection?.saveData)return;
    const full=new Image();
    full.decoding='async';full.src=im.dataset.hdSrc;
    studies.set(im,full);
    full.decode().then(()=>{
      if(full.naturalWidth)im.src=full.src;
    }).catch(()=>studies.delete(im));
  }
  photos.forEach((img,i)=>{
    img.onload=()=>{if(i===selected)draw()};
    img.onerror=()=>{
      // The mounted detail is also a usable plate if the network is gone.
      const last=opener[i+1].querySelector('img').src;
      if(img.src===last)return;
      if(img.src===originals[i])img.src=last;
      else img.src=originals[i];
    };
  });
  function show(n,move=true){
    selected=(n+photos.length)%photos.length;
    const img=photos[selected];
    [x,y]=img.dataset.point.split(',').map(Number);
    for(let i=0;i<photos.length;i++)texts[i].hidden=photos[i].hidden=i!==selected;
    view.setAttribute('aria-label',img.alt+'. Увеличительное стекло');
    $('.plate-count').textContent=(selected+1)+' из '+photos.length;
    img.loading='eager';enhance(img);
    lens.hidden=true;draw();
    if(move&&animated()){
      gsap.fromTo(texts[selected],{opacity:.5,y:9},{opacity:1,y:0,ease:'power3.out',duration:.4,overwrite:true,clearProps:'transform,opacity'});
      gsap.fromTo(view,{opacity:.62},{opacity:1,duration:.28,overwrite:true,clearProps:'opacity'});
    }
  }
  for(const a of opener){
    a.setAttribute('aria-haspopup','dialog');a.setAttribute('aria-controls','collection');
    a.addEventListener('click',ev=>{
      if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;
      ev.preventDefault();
      show(photos.findIndex(img=>img.dataset.subject===a.dataset.show),false);
      dialog.showModal();
      setZoom(true);
      dialog.scrollTop=0;
      view.focus({preventScroll:true});
      if(animated())gsap.fromTo(dialog,{opacity:.32,y:20},{opacity:1,y:0,duration:.41,ease:'power3.out',overwrite:true,clearProps:'transform,opacity'});
    });
  }
  mode.onclick=()=>setZoom(!zoom);
  view.onclick=e=>{
    if(e.detail&&performance.now()<noClickUntil)return;
    setZoom(!zoom);
  };
  const focusAt=e=>{
    const a=view.getBoundingClientRect();
    x=clamp((e.clientX-a.left)/a.width);
    y=clamp((e.clientY-a.top)/a.height);
    draw();
  };
  view.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    noClickUntil=0;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    view.setPointerCapture(e.pointerId);
    if(e.pointerType!=='mouse'){
      setZoom(true);noClickUntil=performance.now()+650;
    }
    focusAt(e);
  });
  view.addEventListener('pointermove',e=>{
    if(!zoom||!e.isPrimary||e.pointerType!=='mouse'&&!drag)return;
    if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4)drag.moved=true;
    focusAt(e);
  });
  const release=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(drag.moved||e.pointerType!=='mouse')noClickUntil=performance.now()+480;
    drag=null;
  };
  for(const event of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(event,release);
  list('[data-shift]').forEach(button=>button.onclick=()=>show(selected+Number(button.dataset.shift)));
  dialog.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Escape'){e.stopPropagation();return}
    const vector={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!vector)return;
    if(e.target===view&&!e.shiftKey){
      e.preventDefault();setZoom(true);
      x=clamp(x+.046*vector[0]);y=clamp(y+.069*vector[1]);draw();
    }else if(vector[0]){
      e.preventDefault();show(selected+vector[0]);
    }
  });
  $('.close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)dialog.close();
  });
  dialog.addEventListener('close',()=>{drag=null;lens.hidden=true});
  if('ResizeObserver' in window)new ResizeObserver(draw).observe(view);
  window.addEventListener('resize',draw,{passive:true});
  if(animated()&&'IntersectionObserver' in window){
    const cabinet=document.querySelector('.cabinet');
    const reveal=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return;
      reveal.disconnect();
      if(animated())gsap.fromTo(cabinet.querySelectorAll('img'),{scale:1.23,yPercent:5},{scale:1,yPercent:0,stagger:.092,duration:1.18,ease:'power3.out',clearProps:'transform'});
    });
    reveal.observe(cabinet);
  }
})();
