/* Magic Planner build: 75 */
(function(root){
  'use strict';
  const unit=86400000;
  const DAY_NAMES=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const date=n=>new Date(n*unit).toISOString().slice(0,10);
  const number=s=>Date.parse(s+'T00:00:00Z')/unit;
  const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s>='1901-01-01'&&s<='9998-12-24'&&Number.isFinite(number(s))&&date(number(s))===s;
  const shift=(s,n)=>date(number(s)+n);
  const difference=(a,b)=>number(a)-number(b);
  const weekday=s=>(number(s)%7+10)%7; // 1970-01-01 was a Thursday
  const monday=s=>shift(s,-weekday(s));
  const inside=(s,a,b)=>s>=a&&s<=b;
  const limit=(v,a,b)=>Math.max(a,Math.min(v,b));
  const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  function configError(message){throw new Error(message);}
  function validate(c){
    if(!plain(c)||![c.start,c.end,c.review].every(validDate)||c.end<c.start||difference(c.end,c.start)>365||c.review<=c.end)
      configError('Проверь даты: до 366 дней в режиме, итог после окончания.');
    if(!Array.isArray(c.rows)||c.rows.length>50)configError('В режиме может быть до 50 пунктов.');
    const ids=new Set();
    for(const r of c.rows){
      if(!plain(r)||typeof r.id!=='string'||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(r.id)||['constructor','prototype'].includes(r.id)||ids.has(r.id)||typeof r.title!=='string'||!r.title.trim()||r.title.length>80||typeof r.detail!=='string'||r.detail.length>90||typeof r.optional!=='boolean'||typeof r.archived!=='boolean'||!Number.isInteger(r.amount)||r.amount<0||r.amount>10000000)
        configError('Проверь название, параметры и сумму пункта.');
      ids.add(r.id);
      if(r.type==='weekly'){
        if(!Array.isArray(r.days)||!r.days.length||new Set(r.days).size!==r.days.length||r.days.some(d=>!Number.isInteger(d)||d<0||d>6))
          configError('У еженедельного пункта должен быть выбран хотя бы один день.');
      }else if(r.type==='interval'){
        if(!validDate(r.anchor)||!Number.isInteger(r.every)||!inside(r.every,1,365))configError('Для повтора укажи первую дату и интервал от 1 до 365 дней.');
      }else if(r.type==='once'){
        if(!validDate(r.anchor))configError('Для разового пункта укажи дату.');
      }else configError('Выбери тип расписания.');
    }
    if(!plain(c.checks)||Object.entries(c.checks).some(([id,days])=>!ids.has(id)||!Array.isArray(days)||days.length>5000||new Set(days).size!==days.length||days.some(d=>!validDate(d))))
      configError('Не удалось прочитать отмеченные даты режима.');
    return c;
  }
  function blank(today){
    const start=shift(today,1);
    return {start,end:shift(start,59),review:shift(start,60),rows:[],checks:{}};
  }
  function forDay(r,d){
    if(r.type==='weekly')return r.days.includes(weekday(d));
    if(r.type==='once')return d===r.anchor;
    return d>=r.anchor&&difference(d,r.anchor)%r.every===0;
  }
  function occurrence(c,r,d,checked=new Set(c.checks[r.id]||[])){
    return inside(d,c.start,c.end)&&(checked.has(d)||(!r.archived&&forDay(r,d)));
  }
  function daysOfWeek(w){return Array.from({length:7},(_,i)=>shift(w,i));}
  function weekFor(c,today){return monday(today<c.start?c.start:today>c.end?c.end:today);}
  function summarize(c,today){
    const total=difference(c.end,c.start)+1;
    const remaining=limit(difference(c.end,today)+1,0,total);
    const rows=c.rows.map(r=>{
      const checked=new Set(c.checks[r.id]||[]);let plan=0,due=0,done=0,doneDue=0;
      for(let i=0;i<total;i++){
        const d=shift(c.start,i);
        if(!occurrence(c,r,d,checked))continue;
        plan++;if(d<=today)due++;
        if(checked.has(d)){done++;if(d<=today)doneDue++;}
      }
      return {...r,plan,due,done,doneDue};
    }).filter(r=>!r.archived||r.done>0);
    const required=rows.filter(r=>!r.optional);
    const sum=(arr,key)=>arr.reduce((a,r)=>a+r[key],0);
    const totalMoney=rows.reduce((a,r)=>{a.done+=r.done*r.amount;a.plan+=r.plan*r.amount;return a;},{done:0,plan:0});
    return {rows,total,remaining,done:sum(required,'done'),plan:sum(required,'plan'),due:sum(required,'due'),doneDue:sum(required,'doneDue'),optional:sum(rows.filter(r=>r.optional),'done'),totalMoney};
  }
  const percent=(done,plan)=>plan?Math.round(done/plan*100):null;
  // A URL fragment seeds a new private plan; it is not sent to the server.
  function decodePreset(encoded){
    if(typeof encoded!=='string'||encoded.length>12000||!/^[A-Za-z0-9_-]+$/.test(encoded))configError('Некорректная ссылка на настройки режима.');
    const base=encoded.replace(/-/g,'+').replace(/_/g,'/');
    const raw=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(base),x=>x.charCodeAt(0))));
    if(!plain(raw)||!Array.isArray(raw.rows)||raw.rows.some(r=>!Array.isArray(r)))configError('Некорректная ссылка на настройки режима.');
    const rows=raw.rows.map((r,i)=>{
      const [title,detail,days,optional,amount,anchor,every]=r;
      return {id:'preset-'+(i+1),title,detail,days:days||[],optional:optional===1,archived:false,amount:amount||0,anchor:anchor||raw.start,every:every||14,type:days?'weekly':every?'interval':'once'};
    });
    return validate({start:raw.start,end:raw.end,review:raw.review,rows,checks:{}});
  }
  const api={DAY_NAMES,validDate,shift,difference,weekday,monday,validate,blank,forDay,occurrence,daysOfWeek,weekFor,summarize,percent,decodePreset,validateState:s=>{if(s.regime!==undefined)validate(s.regime);}};
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.PlannerRegimeCore=api;
})(typeof window==='undefined'?null:window);
