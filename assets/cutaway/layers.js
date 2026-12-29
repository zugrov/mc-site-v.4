(() => {
  'use strict';
  const site=window.Maxima;
  const stage=document.querySelector('.sculpture');
  if(!stage)return;
  const slab=stage.querySelector('.slices'),stack=stage.querySelector('.stack');
  const paper=Array.from(stack.children).slice(12).reverse();
  const ctrl=Array.from(stage.querySelectorAll('[data-tax]')),score=stage.querySelector('.level-score b');
  const clamp=v=>Math.max(0,Math.min(1,v));
  const ease=v=>v*v*(3-2*v);
  const motion=()=>site.motion&&!site.reduced.matches;
  let progress=-1,display=-1,tween,driver,manual=false;
  function paint(f){
    const t=clamp(f);
    if(Math.abs(t-progress)<.00025&&progress>0&&progress<1&&t!==0&&t!==1||t===progress)return;
    progress=t;
    const value=22-Math.round(10*t);
    if(value!==display){
      display=value;
      score.textContent=value+'%';
      slab.setAttribute('aria-pressed',String(t>=.5));
      slab.setAttribute('aria-label','Нагрузка '+value+'%. '+(t>=.5?'Показать до проекта':'Показать после проекта'));
      ctrl.forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.tax===value)));
    }
    slab.style.setProperty('--lift',t);
    paper.forEach((img,i)=>{
      const u=ease(clamp((t*1.48-i*.103)/.55));
      const fly=u*u;
      img.style.transform='translate3d('+((20+.6*i)*fly)+'%,'+(-62*u)+'%,0) rotate('+(u*(8-i*.31))+'deg) rotateX('+u*22+'deg)';
      img.style.opacity=String(1-ease(clamp((u-.18)/.8)));
    });
  }
  function inspect(target){
    manual=true;tween?.kill();
    if(!motion()){paint(target);return}
    const p={t:progress};
    tween=gsap.to(p,{t:target,ease:'power2.inOut',duration:.39+.88*Math.abs(progress-target),onUpdate:()=>paint(p.t),onComplete:()=>paint(target)});
  }
  slab.onclick=()=>inspect(progress>=.5?0:1);
  ctrl.forEach((button,i)=>{
    button.onclick=()=>inspect(i);
    button.onkeydown=e=>{
      if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;
      e.preventDefault();
      const choice=+(e.key==='End'||e.key==='ArrowRight');
      ctrl[choice].focus({preventScroll:true});inspect(choice);
    };
  });
  function bind(){
    driver?.kill();tween?.kill();manual=false;
    if(!motion()){paint(1);return}
    // Unpinned. A deliberate manual choice persists until the sculpture leaves view.
    const p={t:0};
    paint(0);
    driver=gsap.to(p,{t:1,ease:'none',paused:true,onUpdate:()=>{if(!manual)paint(p.t)},scrollTrigger:{
      trigger:slab,start:'top 78%',end:'top 18%',scrub:.26,invalidateOnRefresh:true
    }});
    if('IntersectionObserver' in window){
      const observer=new IntersectionObserver(([entry])=>{
        if(!entry.isIntersecting&&manual){tween?.kill();manual=false;paint(p.t)}
        if(!motion())observer.disconnect();
      });
      observer.observe(stage);
    }
  }
  if(motion()&&matchMedia('(pointer:fine)').matches){
    const tilt=gsap.quickTo(stack,'rotationY',{duration:.83,ease:'power3.out'});
    const shift=gsap.quickTo(stack,'rotationX',{duration:.83,ease:'power3.out'});
    slab.onpointermove=e=>{
      if(!motion())return;
      const r=slab.getBoundingClientRect();
      tilt(((e.clientX-r.x)/r.width-.5)*10);shift(((e.clientY-r.y)/r.height-.5)*-9);
    };
    slab.onpointerleave=()=>{tilt(0);shift(0)};
  }
  site.reduced.addEventListener('change',bind);
  bind();
})();
