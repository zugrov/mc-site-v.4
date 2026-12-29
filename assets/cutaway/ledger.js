// One illustrative ledger for the morning report, the chat and the calendar.
// Roubles throughout. Profit belongs to yesterday; the forecast starts today.
(function(){
  'use strict';
  const profiles={
    clinics:{
      label:'Клиники',title:'ДентаЛюкс',unit:'Клиника',group:'клиник',count:'Приёмы',goods:'Материалы',item:'импланты',
      sales:[127400,98400,156200,89600,140800],plans:[120000,100000,146000,112000,132000],
      costs:[107000,88600,124500,95400,114100],accounts:[1820000,1250000,1750000],
      checks:28,planned:35,ticket:3200,reason:'Семь пациентов не пришли. Администратор не успел заполнить окна.',
      action:'Сверьте отмены с листом ожидания.'
    },
    horeca:{
      label:'HoReCa',title:'Север',unit:'Кафе',group:'кафе',count:'Гости',goods:'Продукты',item:'партия зерна',
      sales:[142800,110400,178500,132000,153600],plans:[140000,108000,170000,165000,150000],
      costs:[122400,97000,142000,142100,130000],accounts:[1980000,1390000,1650000],
      checks:80,planned:100,ticket:1650,reason:'В обед пришло на 20 гостей меньше, чем ожидали. Средний чек не изменился.',
      action:'Сравните загрузку зала по часам с графиком смен.'
    },
    retail:{
      label:'Ритейл',title:'Полка',unit:'Магазин',group:'магазинов',count:'Покупки',goods:'Товары',item:'пополнение склада',
      sales:[230400,196800,248000,180000,217500],plans:[225000,195000,240000,225000,210000],
      costs:[207400,174600,211000,192000,185000],accounts:[1600000,1330000,1790000],
      checks:60,planned:75,ticket:3000,reason:'Поставщик задержал ходовой товар. Вчера прошло на 15 покупок меньше плана.',
      action:'Проверьте, на сколько дней хватит остатка до поставки.'
    }
  };
  const sum=values=>values.reduce((a,b)=>a+b,0);
  const shift={amount:1500000,from:6,to:12};
  // Daily net flows excluding the three invoices and the negotiable purchase.
  const other=[-461500,-840000,-144000,-1040000,-540000,-140000,-570000,
    250000,-590000,1010000,390000,370000,490000,190000];
  function report(sector='clinics',moved=false){
    const p=profiles[sector];
    const invoices=[
      {id:418,day:1,name:'Обслуживание',what:'сервис оборудования',amount:148500,budget:300000,used:67500},
      {id:401,day:2,name:'Аренда',what:'аренда помещения',amount:240000,budget:240000,used:0},
      {id:420,day:3,name:p.goods,what:p.item,amount:86000,budget:200000,used:138000}
    ].map(b=>({...b,percent:(b.used+b.amount)*100/b.budget,extra:Math.max(0,b.used+b.amount-b.budget)}));
    const points=p.sales.map((revenue,i)=>({
      number:i+1,name:p.unit+' №'+(i+1),revenue,plan:p.plans[i],expenses:p.costs[i],
      profit:revenue-p.costs[i],rate:Math.round(revenue*100/p.plans[i])
    }));
    const lagging=points.reduce((a,b)=>a.rate<=b.rate?a:b);
    const revenue=sum(p.sales),plan=sum(p.plans),profit=revenue-sum(p.costs),balance=sum(p.accounts);
    const flows=other.slice();
    for(const {day,amount} of invoices)flows[day-1]-=amount;
    flows[(moved?shift.to:shift.from)-1]-=shift.amount;
    let cash=balance;
    const forecast=flows.map(delta=>cash+=delta);
    const low=Math.min(...forecast),minDay=forecast.indexOf(low)+1,first=forecast.findIndex(v=>v<0)+1;
    return {sector,p,moved,shift,points,invoices,lagging,revenue,plan,profit,balance,flows,forecast,low,minDay,first};
  }
  const money=(n,plus=false)=>(n<0?'−':plus&&n>0?'+':'')+Math.abs(n).toLocaleString('ru-RU')+' ₽';
  // The in-device reports and the download share the same rows and units.
  function sheet(r,kind){
    if(kind==='income')return [
      ['7 декабря','Выручка, ₽','Расходы, ₽','Прибыль, ₽'],
      ...r.points.map(x=>[x.name,x.revenue,x.expenses,x.profit]),
      ['Сеть',r.revenue,r.revenue-r.profit,r.profit]
    ];
    if(kind==='flow')return [
      ['Прогноз с 8 по 21 декабря','Сумма, ₽'],
      ['На начало',r.balance],
      ...r.invoices.map(x=>[x.name+' · №'+x.id,-x.amount]),
      ['Поставщик · день '+(r.moved?r.shift.to:r.shift.from),-r.shift.amount],
      ['Прочие потоки, нетто',sum(other)],
      ['На конец',r.forecast.at(-1)]
    ];
    return [
      ['Декабрь','День','На начало, ₽','Чистый поток, ₽','На конец, ₽','Платёж поставщику, ₽'],
      ...r.forecast.map((v,i)=>[8+i,i+1,i?r.forecast[i-1]:r.balance,r.flows[i],v,
        i+1===(r.moved?r.shift.to:r.shift.from)?r.shift.amount:0])
    ];
  }
  const api={profiles,report,money,sheet};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else window.MaximaLedger=api;
})();
