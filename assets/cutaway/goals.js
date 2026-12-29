// Goal seeking uses the actual controls' domain, including their step. For
// example, if 4.99% were feasible, the coffee model must still suggest 4%.
(function(scenarios){
  'use strict';
  const {cases,money,num,pct,cups,word,signed}=scenarios;
  const days=n=>num(n)+' '+word(n,'день','дня','дней');
  const shifts=n=>num(n)+' '+word(n,'смена','смены','смен');
  const settings={
    coffee:{
      title:'Какую скидку можно дать?',name:'План продаж за месяц',
      max:()=>4800,min:1200,step:10,initial:()=>1500,unit:cups,largest:true,
      answer:x=>x?'Скидка до '+pct(x):'Без скидки',
      note:(x,y,r)=>'Чтобы сохранить валовую прибыль, нужно продать минимум '+cups(r.amount).replace(/чашка$/,'чашку')+'.',
      edge:(r,x)=>r.amount===null?'При скидке '+pct(x)+' маржи уже не будет.':'При скидке '+pct(x)+' понадобится '+cups(r.amount)+'.'
    },
    clinic:{
      title:'Сколько неявок допустимо?',name:'Потери выручки не выше',
      max:y=>250*y,step:1000,initial:y=>40*y,largest:true,
      answer:x=>x?'Неявки до '+pct(x):'Без неявок',
      note:(x,y,r)=>'Это '+num(10*x)+' из 1 000 записей. Речь об упущенной выручке, а не о прибыли.',
      edge:(r,x)=>'При '+pct(x)+' неявок можно потерять '+money(r.amount)+'.'
    },
    dentistry:{
      title:'Какая загрузка нужна?',name:'Нужная прибыль в месяц',
      max:()=>1500000,step:10000,initial:y=>Math.min(600000,3000000-y),
      answer:x=>'Загрузка от '+pct(x),
      note:x=>'Нужно занять не меньше '+num(x*10)+' из 1 000 часов. Час даёт 3 000 ₽ на покрытие расходов.',
      edge:(r,x)=>'При загрузке '+pct(x)+' результат составит '+signed(r.amount)+'.',
      fail:r=>'Даже если занять все 1 000 часов, результат за месяц составит '+signed(r.amount)+'.'
    },
    wash:{
      title:'На какую аренду соглашаться?',name:'Запас сверх нужного остатка',
      max:()=>150000,step:5000,initial:y=>Math.min(30000,200000-y),largest:true,
      answer:x=>'До '+money(x),
      note:(x,y)=>'После аренды останется '+money(300000-x)+'. Из них '+money(y)+' вы хотели оставить в бизнесе.',
      edge:(r,x)=>'При аренде '+money(x)+' запас составит '+signed(r.amount)+'.',
      fail:r=>'При минимальной аренде 100 000 ₽ запас составит '+money(r.amount)+'.'
    },
    factory:{
      title:'Сколько смен потребуется?',name:'Нужная прибыль в месяц',
      max:()=>1200000,step:10000,initial:y=>Math.max(0,Math.min(300000,y*20-720000)),
      answer:x=>shifts(x/5),
      note:x=>'Это '+pct(x)+' мощности цеха. В месяце доступно 20 смен.',
      edge:(r,x)=>'Если отработать '+shifts(x/5).replace(/смена$/,'смену')+', результат составит '+signed(r.amount)+'.',
      fail:r=>'Предел цеха: 20 смен. При полной загрузке результат за месяц составит '+signed(r.amount)+'.'
    },
    shop:{
      title:'На сколько дней хватит денег?',name:'Бюджет на закупку',
      max:y=>90*y,step:5000,initial:y=>30*y,largest:true,
      answer:x=>'Запас: '+days(x),
      note:(x,y,r)=>'При себестоимости продаж '+money(y)+' в день закупка обойдётся в '+money(r.amount)+'.',
      edge:(r,x)=>'На '+days(x)+' потребуется уже '+money(r.amount)+'.',
      fail:r=>'Для минимального запаса на 5 дней нужно '+money(r.amount)+'.'
    },
    restaurant:{
      title:'Какой чек нужен в зале?',name:'Нужная прибыль в месяц',
      max:()=>2000000,step:10000,initial:()=>720000,
      answer:x=>'Чек от '+money(x),
      note:(x,y)=>'Считаем на '+num(y*30)+' гостей за месяц. После переменных затрат остаётся 60% выручки.',
      edge:(r,x)=>'При чеке '+money(x)+' результат составит '+signed(r.amount)+'.',
      fail:r=>'Даже при чеке 3 000 ₽ результат за месяц составит '+signed(r.amount)+'.'
    }
  };
  function seek(key,held){
    const model=cases[key],cfg=settings[key],first=model.inputs[0],unit=cfg.unit||money;
    const min=cfg.min||0,max=cfg.max(held),points=[];
    const ceiling=['clinic','coffee','shop'].includes(key);
    for(let x=first.min;x<=first.max;x+=first.step)points.push({x,r:model.compute(x,held)});
    if(cfg.largest)points.reverse();
    function find(target){
      const i=points.findIndex(({r})=>r.amount!==null&&(ceiling?r.amount<=target:r.amount>=target));
      const {x,r}=i<0?points.at(-1):points[i];
      const effect=i<0?'Цель недостижима':cfg.answer(x);
      const edge=i>0?cfg.edge(points[i-1].r,points[i-1].x):'Это предел шкалы модели.';
      const advice=i<0?cfg.fail(r):cfg.note(x,held,r)+' '+edge;
      return {x,possible:i>=0,effect,label:cfg.name+': '+unit(target),advice,
        better:i>=0,goal:true,limit:i===0,target};
    }
    return {find,min,max,initial:cfg.initial(held),step:cfg.step,unit,title:cfg.title,name:cfg.name};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports=seek;
  else window.MaximaGoal=seek;
})(typeof module!=='undefined'&&module.exports?require('./scenarios.js'):window.MaximaScenarios);
