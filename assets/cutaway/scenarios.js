// One set of definitions for the static page, browser controls, and arithmetic tests.
(function () {
  'use strict';
  const num = n => Math.abs(Math.round(n)).toLocaleString('ru-RU');
  const money = n => num(n)+' ₽';
  const signed = n => (n<0?'−':n>0?'+':'')+money(n);
  const dec = n => n.toLocaleString('ru-RU',{maximumFractionDigits:1});
  const pct = n => dec(n)+'%';
  const word = (n,a,b,c) => n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c;
  const cups = n => num(n)+' '+word(Math.abs(n),'чашка','чашки','чашек');
  function discount(d,m){
    if(d>=m) return {ok:false,n:null,amount:null,heading:d===m?'Маржа 0%':'Продажи в убыток',
      note:d===m?'Цена равна себестоимости':'Цена ниже себестоимости',
      conclusion:d===m?'Нулевая маржа':'Продажи в убыток'};
    const n=Math.ceil(1200*m/(m-d));
    return {ok:true,n,amount:n-1200,heading:(d?'+':'')+pct(d*100/(m-d)),note:'к объёму продаж',
      conclusion:d?'+'+cups(n-1200):'Без изменений'};
  }
  const range = (name,min,max,step,value,format) => ({name,min,max,step,value,format});
  const model = (name,title,alt,industry,inputs,compute) => ({name,title,alt,industry,inputs,compute});
  const breakEven = x => x===0?'Расходы покрыты':x>0?'Прибыль за месяц':'Убыток за месяц';
  const cases={
    clinic:model('Медклиника','Сколько стоят неявки?',
      'Медицинская клиника с регистратурой и кабинетом диагностики','clinic',[
        range('Доля неявок',0,25,1,8,pct),
        range('Средний чек',1000,10000,100,3200,money)
      ],(rate,price)=>{
        const empty=10*rate,loss=empty*price,revenue=(1000-empty)*price;
        // Missed appointments are forgone sales, not an operating loss.
        return {amount:loss,revenue,value:money(loss),caption:'Упущенная выручка за месяц',negative:false,
          hint:(empty?'Пропущено '+num(empty)+' из 1 000 приёмов.':'Все 1 000 приёмов состоялись.')+' Выручка клиники: '+money(revenue)+'.',
          measure:'Пришли: '+num(1000-empty)+' из 1 000',part:1-rate/100,
          formula:'1 000 записей × '+pct(rate)+' × '+money(price)+' = '+money(loss),
          about:'За месяц состоялось '+num(1000-empty)+' приёмов на '+money(revenue)+'. При полной явке выручка составила бы '+money(1000*price)+'. Считаем, что освободившиеся окна пустуют, а средний чек не меняется. Без данных о расходах нельзя судить о прибыли или убытке.',
          ask:'Медицинская клиника. Как снизить потери от пустых окон? При неявках '+pct(rate)+' и чеке '+money(price)+' хочу оценить эффект для моей клиники.'};
      }),
    dentistry:model('Стоматология','Когда кресла выходят в плюс?',
      'Стоматология с креслами и операционными светильниками','dentistry',[
        range('Загрузка кресел',0,100,1,70,pct),
        range('Постоянные расходы в месяц',900000,2700000,30000,1800000,money)
      ],(rate,fixed)=>{
        const hours=10*rate,net=hours*3000-fixed,limit=fixed/30000;
        return {amount:net,value:signed(net),caption:breakEven(net),negative:net<0,limit,
          hint:'Занято '+num(hours)+' из 1 000 ч. Порог безубыточности: '+pct(limit)+'.',
          measure:net===0?'Расходы покрыты':net>0?'Сверх порога: '+num(net/3000)+' ч':'До нуля: '+num(net/3000)+' ч',part:rate/100,target:limit/100,
          formula:num(hours)+' ч × 3 000 ₽ − '+money(fixed)+' = '+signed(net),
          about:'За месяц все кресла доступны 1 000 часов. После оплаты работы врачей и переменных затрат на материалы каждый занятый час даёт 3 000 ₽ на покрытие постоянных расходов. Показываем операционный результат до процентов и налогов.',
          ask:'Стоматология. Хочу проверить загрузку кресел и точку безубыточности: в примере загрузка '+pct(rate)+', постоянные расходы '+money(fixed)+' в месяц.'};
      }),
    wash:model('Автомойка','Сколько платить за аренду?',
      'Вторая точка автомойки самообслуживания','local_services',[
        range('Аренда в месяц',100000,300000,5000,160000,money),
        range('Сколько оставить после аренды',50000,200000,5000,120000,money)
      ],(rent,reserve)=>{
        const limit=300000-reserve,balance=300000-rent,left=balance-reserve;
        return {amount:left,balance,value:signed(left),caption:left>0?'Запас сверх цели за месяц':left<0?'Отклонение от цели за месяц':'Остаток точно по цели',negative:left<0,limit,
          measure:'Останется '+money(balance),part:rent/300000,target:limit/300000,
          hint:'После аренды останется '+money(balance)+'. Лимит аренды: '+money(limit)+'.',
          formula:'После аренды: 300 000 ₽ − '+money(rent)+' = '+money(balance)+'. Отклонение от цели: '+money(balance)+' − '+money(reserve)+' = '+signed(left)+'.',
          about:'До аренды у точки остаётся 300 000 ₽ в месяц. Если оставить бизнесу '+money(reserve)+', на аренду можно потратить до '+money(limit)+'. Минус означает, что денег останется меньше цели, а не что точка убыточна.',
          ask:'Открываю вторую автомойку. Как проверить аренду '+money(rent)+' в месяц, если после неё нужно оставлять '+money(reserve)+'?'};
      }),
    coffee:model('Кофейня','Стоит ли давать скидку?',
      'Кофейня в разрезе, торговый зал и склад с запасами кофе','local_services',[
        range('Скидка',0,30,1,5,pct),range('Маржа до скидки',5,80,1,20,pct)
      ],(sale,margin)=>{
        const z=discount(sale,margin);
        return {amount:z.n,value:z.ok?cups(z.n):z.heading,caption:z.ok?'Нужно продать за месяц':z.note,negative:!z.ok,limit:margin,long:!z.ok,
          measure:z.ok?(sale?'Ещё '+cups(z.amount):'Без скидки'):'Маржи не осталось',part:Math.max(0,1-sale/margin),
          hint:z.ok?'Было 1 200 чашек. '+(sale?'К объёму продаж: '+z.heading+'.':'Объём продаж можно не менять.'):'При такой скидке исходную валовую прибыль не вернуть.',
          formula:z.ok?'1 200 × '+pct(margin)+' / ('+pct(margin)+' − '+pct(sale)+') ≈ '+cups(z.n):'Маржа после скидки в долях исходной цены: '+pct(margin-sale),
          about:'Акцию для одного напитка считаем отдельно от отчёта всей кофейни. До скидки продавали 1 200 чашек в месяц. Сохраняем валовую прибыль при той же себестоимости чашки. Объём округляем вверх. Если цена опустится до себестоимости или ниже, рост объёма уже не поможет.',
          ask:'Кофейня. Как повлияет скидка '+pct(sale)+' на валовую прибыль при марже '+pct(margin)+'?'};
      }),
    factory:model('Производство','Сколько смен окупят цех?',
      'Небольшой цех с конвейером и станками','production',[
        range('Загрузка цеха',0,100,5,75,pct),range('Вклад одной смены',35000,95000,5000,60000,money)
      ],(rate,contribution)=>{
        const shifts=rate/5,minimum=Math.ceil(720000/contribution),net=shifts*contribution-720000;
        return {amount:net,value:signed(net),caption:breakEven(net),negative:net<0,limit:minimum*5,
          measure:'Смен: '+num(shifts)+' из 20',part:shifts/20,target:minimum/20,
          hint:'План: '+num(shifts)+' из 20 смен. Для покрытия затрат '+(minimum>20?'не хватит и 20.':'нужно '+num(minimum)+' '+word(minimum,'смену.','смены.','смен.')),
          formula:num(shifts)+' × '+money(contribution)+' − 720 000 ₽ = '+signed(net),
          about:'Месячная мощность цеха составляет 20 смен. Вклад смены равен выручке минус переменные расходы на продукцию. Постоянные расходы составляют 720 000 ₽. Всю продукцию продаём в том же месяце. Проценты и налоги не учтены.',
          ask:'Производство. Хочу рассчитать безубыточность цеха при загрузке '+pct(rate)+' и вкладе '+money(contribution)+' за смену.'};
      }),
    shop:model('Интернет-магазин','Сколько денег на складе?',
      'Склад интернет-магазина с заказами и зоной упаковки','ecommerce',[
        range('Запас товара, дней',5,90,1,42,num),range('Себестоимость продаж за день',10000,200000,5000,65000,money)
      ],(days,spend)=>{
        const total=days*spend,extra=total-spend*30;
        return {amount:total,value:money(total),caption:'Стоимость товарного запаса',negative:false,limit:30,
          measure:'Запас на '+num(days)+' '+word(days,'день','дня','дней'),part:days/90,target:30/90,
          hint:extra>0?'Сверх запаса на 30 дней: '+money(extra)+'.':extra<0?'На '+money(extra)+' меньше, чем в запасе на 30 дней.':'Запаса хватает ровно на 30 дней.',
          formula:num(days)+' × '+money(spend)+' = '+money(total),
          about:'Считаем запас по закупочной стоимости при ровных продажах и полной оплате поставщикам. Сравниваем с условным запасом на 30 дней. В реальном бизнесе целевой запас зависит от сезонности и сроков поставок.',
          ask:'Интернет-магазин. Сколько оборотных средств можно высвободить? В примере товар на '+num(days)+' дн., себестоимость продаж '+money(spend)+' в день.'};
      }),
    restaurant:model('Ресторан','Какой чек нужен для прибыли?',
      'Ресторан с открытой кухней и накрытыми столиками','local_services',[
        range('Средний чек на гостя',500,3000,50,1450,money),range('Гостей в день',50,180,5,100,num)
      ],(price,people)=>{
        const net=price*people*18-2160000,limit=2160000/(people*18);
        return {amount:net,value:signed(net),caption:breakEven(net),negative:net<0,limit,
          measure:'Безубыточность: '+money(Math.ceil(limit)),part:price/3000,target:limit/3000,
          hint:'Чтобы покрыть расходы при таком потоке гостей, нужен чек от '+money(Math.ceil(limit))+'.',
          formula:money(price)+' × '+num(people)+' × 30 × 60% − 2 160 000 ₽ = '+signed(net),
          about:'Ресторан работает 30 дней в месяц. После переменных затрат остаётся 60% выручки. Из этой суммы вычитаем 2 160 000 ₽ постоянных расходов за месяц. Это операционный результат без процентов и налогов.',
          ask:'Ресторан. Хочу оценить прибыль при среднем чеке '+money(price)+' и потоке '+num(people)+' гостей в день.'};
      })
  };
  const api={cases,discount,num,money,pct,cups,signed,word};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else window.MaximaScenarios=api;
})();
