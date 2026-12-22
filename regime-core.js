/* Magic Planner build: 76 */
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
  function validateRows(rows){
    if(!Array.isArray(rows)||rows.length>50)configError('В режиме может быть до 50 пунктов.');
    const ids=new Set();
    for(const r of rows){
      if(!plain(r)||typeof r.id!=='string'||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(r.id)||['constructor','prototype'].includes(r.id)||ids.has(r.id)||typeof r.title!=='string'||!r.title.trim()||r.title.length>80||typeof r.detail!=='string'||r.detail.length>90||typeof r.optional!=='boolean'||typeof r.archived!=='boolean'||!Number.isInteger(r.amount)||r.amount<0||r.amount>10000000)
        configError('Проверь название, параметры и сумму пункта.');
      ids.add(r.id);
      if(r.archived)continue;
      if(r.type==='weekly'){
        if(!Array.isArray(r.days)||!r.days.length||new Set(r.days).size!==r.days.length||r.days.some(d=>!Number.isInteger(d)||d<0||d>6))
          configError('У еженедельного пункта должен быть выбран хотя бы один день.');
      }else if(r.type==='interval'){
        if(!validDate(r.anchor)||!Number.isInteger(r.every)||!inside(r.every,1,365))configError('Для повтора укажи первую дату и интервал от 1 до 365 дней.');
      }else if(r.type==='once'){
        if(!validDate(r.anchor))configError('Для разового пункта укажи дату.');
      }else configError('Выбери тип расписания.');
    }
    return ids;
  }
  function validate(c){
    if(!plain(c)||![c.start,c.end,c.review].every(validDate)||c.end<c.start||difference(c.end,c.start)>365||c.review<=c.end)
      configError('Проверь даты: до 366 дней в режиме, итог после окончания.');
    const ids=validateRows(c.rows);
    if(c.history!==undefined){
      if(!Array.isArray(c.history)||c.history.length>100)configError('Слишком много версий расписания.');
      let prior='';
      for(const version of c.history){
        if(!plain(version)||!validDate(version.before)||prior>=version.before)configError('Некорректная история расписания.');
        prior=version.before;for(const id of validateRows(version.rows))ids.add(id);
      }
    }
    if(!plain(c.checks)||Object.entries(c.checks).some(([id,days])=>!ids.has(id)||!Array.isArray(days)||days.length>5000||new Set(days).size!==days.length||days.some(d=>!validDate(d))))
      configError('Не удалось прочитать отмеченные даты режима.');
    if(c.exceptions!==undefined){
      if(!plain(c.exceptions)||Object.entries(c.exceptions).some(([id,byDate])=>!ids.has(id)||!plain(byDate)||Object.keys(byDate).length>5000||Object.entries(byDate).some(([origin,entry])=>!validDate(origin)||!plain(entry)||!(entry.kind==='pause'&&!entry.to||entry.kind==='move'&&validDate(entry.to)&&entry.to!==origin))))
        configError('Не удалось прочитать паузы и переносы.');
    }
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
  const sameRows=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const rowsOn=(c,d)=>c.history?.find(v=>d<v.before)?.rows||c.rows;
  function definitions(c){
    const map=new Map();
    for(const r of c.rows)map.set(r.id,r);
    for(const v of c.history||[])for(const r of v.rows)if(!map.has(r.id))map.set(r.id,r);
    return map;
  }
  function versionEdit(c,next,effective){
    if(sameRows(c.rows,next.rows))return validate({...c,start:next.start,end:next.end,review:next.review});
    if(!validDate(effective)||effective>next.end)configError('Дата применения должна быть не позже конца режима.');
    // The edit replaces only the rules from the chosen date onward. Period bounds are global.
    const history=(c.history||[]).filter(v=>v.before<effective);
    const previous=rowsOn(c,shift(effective,-1));
    if(!sameRows(previous,next.rows))history.push({before:effective,rows:previous});
    return validate({...c,start:next.start,end:next.end,review:next.review,rows:next.rows,history});
  }
  function schedule(c){
    const out=[],byShown=new Map(),byOrigin=new Map(),total=difference(c.end,c.start)+1;
    const known=definitions(c), ticks=new Map(Object.entries(c.checks).map(([id,days])=>[id,new Set(days)]));
    for(let i=0;i<total;i++){
      const origin=shift(c.start,i), dayRows=new Map(rowsOn(c,origin).map(r=>[r.id,r]));
      for(const [id,snapshot] of known){
        const r=dayRows.get(id)||snapshot;
        const checked=ticks.get(id)?.has(origin)||false, exception=c.exceptions?.[id]?.[origin];
        if(!(dayRows.has(id)&&!r.archived&&forDay(r,origin))&&!checked&&!exception)continue;
        const paused=(exception?.kind==='pause'||exception?.paused===true)&&!checked;
        const moved=exception?.kind==='move'&&inside(exception.to,c.start,c.end);
        const shown=moved?exception.to:origin;
        const row={row:r,origin,shown,checked,paused,moved};
        out.push(row);
        const day=byShown.get(shown)||[];day.push(row);byShown.set(shown,day);
        byOrigin.set(id+'@'+origin,row);
      }
    }
    return {out,byShown,byOrigin};
  }
  function setException(c,id,origin,kind,target){
    const scheduleNow=schedule(c), entry=scheduleNow.byOrigin.get(id+'@'+origin);
    if(!entry)configError('Этот пункт больше не запланирован.');
    if(entry.checked)configError('Сними галочку перед переносом или паузой.');
    if(kind==='move'){
      if(!validDate(target)||!inside(target,c.start,c.end)||target===origin)configError('Выбери другую дату внутри режима.');
      if((scheduleNow.byShown.get(target)||[]).some(e=>e.row.id===id&&e.origin!==origin))configError('В этот день такой пункт уже есть.');
    }
    const exceptions=c.exceptions??={};
    const group=exceptions[id]??={};
    if(kind==='reset')delete group[origin];
    else if(kind==='pause')group[origin]=entry.moved?{kind:'move',to:entry.shown,paused:true}:{kind};
    else if(kind==='resume'){
      if(entry.moved)group[origin]={kind:'move',to:entry.shown};else delete group[origin];
    }
    else if(kind==='move')group[origin]={kind,to:target};
    else configError('Неизвестное действие.');
    return c;
  }
  function dayPause(c,d,undo=false){
    for(const e of (schedule(c).byShown.get(d)||[])){
      if(e.checked)continue;
      if(!undo&&!e.paused)((c.exceptions??={})[e.row.id]??={})[e.origin]=e.moved?{kind:'move',to:e.shown,paused:true,bulk:true}:{kind:'pause',bulk:true};
      if(undo&&c.exceptions?.[e.row.id]?.[e.origin]?.bulk===true){
        if(e.moved)c.exceptions[e.row.id][e.origin]={kind:'move',to:e.shown};else delete c.exceptions[e.row.id][e.origin];
      }
    }
    return c;
  }
  function summarize(c,today,calendar=schedule(c)){
    const total=difference(c.end,c.start)+1, remaining=limit(difference(c.end,today)+1,0,total);
    const records=new Map([...definitions(c)].map(([id,r])=>[id,{...r,plan:0,due:0,done:0,doneDue:0,optionalDone:0,paused:0,moved:0}]));
    const all={total,remaining,done:0,plan:0,due:0,doneDue:0,optional:0,paused:0,moved:0,missed:0,totalMoney:{done:0,plan:0}};
    for(const e of calendar.out){
      const {row,shown,paused,moved,checked}=e,r=records.get(row.id);
      if(moved){r.moved++;all.moved++;}
      if(paused){r.paused++;all.paused++;continue;}
      if(row.optional){
        if(checked){all.optional++;r.optionalDone++;}
      }else{
        all.plan++;r.plan++;
        if(checked){all.done++;r.done++;}
        if(shown<=today){all.due++;r.due++;if(checked){all.doneDue++;r.doneDue++;}}
        if(shown<today&&!checked)all.missed++;
      }
      if(row.amount){all.totalMoney.plan+=row.amount;if(checked)all.totalMoney.done+=row.amount;}
    }
    all.rows=[...records.values()].filter(r=>!r.archived||r.plan||r.optionalDone||r.paused||r.moved);
    return all;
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
  const api={DAY_NAMES,validDate,shift,difference,weekday,monday,validate,blank,forDay,occurrence,daysOfWeek,weekFor,rowsOn,definitions,versionEdit,schedule,setException,dayPause,summarize,percent,decodePreset,validateState:s=>{if(s.regime!==undefined)validate(s.regime);}};
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.PlannerRegimeCore=api;
})(typeof window==='undefined'?null:window);
