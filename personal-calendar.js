/* Magic Planner build: 58 */
/* A personal view of the shared schedule and existing task/time links. */
(function(root){
  'use strict';
  const MIN='1900-01-01',MAX='9998-12-31',modes=['day','week','month'];
  const fail=text=>{throw new Error(text);};
  const copy=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
  function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<MIN||value>MAX)return false;const date=new Date(value+'T12:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;}
  function addDays(value,amount){if(!validDate(value)||!Number.isInteger(amount))fail('Проверь дату.');const date=new Date(value+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+amount);const result=date.toISOString().slice(0,10);return validDate(result)?result:null;}
  function monday(value){if(!validDate(value))fail('Проверь дату.');return addDays(value,-((new Date(value+'T12:00:00Z').getUTCDay()+6)%7))||MIN;}
  function range(mode,value){if(!modes.includes(mode)||!validDate(value))fail('Проверь вид и дату календаря.');if(mode==='day')return [value];const first=mode==='week'?monday(value):monday(value.slice(0,7)+'-01'),length=mode==='week'?7:42;return Array.from({length},(_,i)=>addDays(first,i)).filter(Boolean);}
  function moveDate(mode,value,delta){if(!modes.includes(mode)||!validDate(value)||!Number.isInteger(delta))fail('Проверь дату календаря.');if(mode!=='month')return addDays(value,delta*(mode==='week'?7:1));const current=new Date(value+'T12:00:00Z'),day=current.getUTCDate();current.setUTCDate(1);current.setUTCMonth(current.getUTCMonth()+delta);const last=new Date(Date.UTC(current.getUTCFullYear(),current.getUTCMonth()+1,0)).getUTCDate();current.setUTCDate(Math.min(day,last));const result=current.toISOString().slice(0,10);return validDate(result)?result:null;}
  function validateSettings(value){if(value===undefined)return;const keys=['mode','date','busy','day'];if(!plain(value)||Object.keys(value).some(k=>!keys.includes(k))||!modes.includes(value.mode)||!validDate(value.date)||typeof value.busy!=='boolean'||value.day!==undefined&&!validDate(value.day))fail('Проверь настройки личного календаря.');}
  function validateState(snapshot){validateSettings(snapshot.settings?.personalCalendar);return snapshot;}
  function preferences(input,today){if(!validDate(today))fail('Проверь сегодняшнюю дату.');if(input!==undefined)validateSettings(input);return {mode:input?.mode||'week',date:input?.date||today,busy:input?.busy===true,day:input?.day||input?.date||today};}
  const schedule=()=>typeof PlannerScheduleCore!=='undefined'?PlannerScheduleCore:root.PlannerScheduleCore||(typeof require==='function'?require('./schedule.js'):null);
  const refs=()=>root.PlannerRecordLinksCore||(typeof require==='function'?require('./record-links.js'):null);
  const life=()=>root.PlannerLifeCore||(typeof require==='function'?require('./planner-life.js'):null);
  function linked(snapshot,row){if(!row.ref)return false;const key=refs().key(row.ref);return (snapshot.lifePlan?.taskEvents||[]).some(link=>refs().key(link.taskRef)===key&&(snapshot.scheduleEntries||[]).some(event=>event.id===link.eventId));}
  function unassigned(snapshot,rows=life().taskRows(snapshot),today=MAX){return rows.filter(row=>row.section==='personal'&&row.task&&!row.task.done&&(!row.task.returnOn||row.task.returnOn<=today)&&!linked(snapshot,row));}
  function project(snapshot,dates,showWork=false){return schedule().project(snapshot.scheduleEntries||[],dates).filter(entry=>entry.kind==='personal'||showWork&&entry.status!=='cancelled').map(entry=>{
    const work=entry.kind!=='personal',link=(snapshot.lifePlan?.taskEvents||[]).find(item=>item.eventId===(entry.seriesId||entry.id)),task=link?refs().resolve(snapshot,link.taskRef):null;
    const visibleEntry=work?{id:entry.id,date:entry.date,startMinute:entry.startMinute,durationMinutes:entry.durationMinutes,status:entry.status,kind:entry.kind,revision:entry.revision}:entry;return {entry:visibleEntry,work,title:work?'Занято · урок':task?.title||entry.title,linked:!!task};
  });}
  const Core={validateState,validateSettings,validDate,addDays,monday,range,moveDate,preferences,project,unassigned};
  root.PersonalCalendarCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;if(typeof document==='undefined')return;
  let host=null,options={},initialized=false,ram=null,ramOwner=null,drag=null,generation=0,renderOwner=null,renderToken=null;
  const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope(),host,generation,prefs:copy(state.settings?.personalCalendar)});
  const current=observed=>observed&&observed.state===state&&observed.scope===scope()&&observed.host===host;
  const today=()=>{if(root.PlannerFocusHabitsCore?.dateInfo)return root.PlannerFocusHabitsCore.dateInfo().date;const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));return parts.year+'-'+parts.month+'-'+parts.day;};
  const effective=()=>ram&&current(ramOwner)?ram:preferences(state.settings?.personalCalendar,today());
  const make=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  const button=(text,action,cls='btn ghost')=>{const node=make('button',cls,text);node.type='button';node.onclick=action;return node;};
  const dateTitle=value=>new Intl.DateTimeFormat('ru-RU',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
  const time=minute=>schedule().time(minute);
  function message(text){const node=host?.querySelector('#personalCalendarMessage');if(node)node.textContent=text;}
  function assertIntent(observed){if(!current(observed)||observed.generation!==generation)fail('Календарь или аккаунт изменился. Выбери действие заново.');}
  function guarded(observed,action){try{assertIntent(observed);return action();}catch(error){message(error.message);return false;}}
  function change(patch,persist=false,observed=owner()){
    assertIntent(observed);if(!same(state.settings?.personalCalendar,observed.prefs))fail('Вид календаря изменился в другом окне.');const next={...effective(),...patch};validateSettings(next);
    if(persist){if(!same(state.settings?.personalCalendar,next)){const candidate={...state,settings:{...state.settings,personalCalendar:next}};root.PlannerPersistenceCore?.validateState(candidate,defaults);state.settings.personalCalendar=copy(next);ram=null;ramOwner=null;renderToken=null;save();}else{ram=null;ramOwner=null;}}
    else {ram=next;ramOwner=owner();}renderToken=null;render();return true;
  }
  function modePatch(mode){const prefs=effective(),dates=range(prefs.mode,prefs.date),selected=dates.includes(prefs.day)?prefs.day:prefs.date;return mode==='day'?{mode,date:selected,day:selected}:{mode};}
  function setMode(mode,persist=false){return guarded(owner(),()=>change(modePatch(mode),persist));}
  function setDate(date,persist=false){return guarded(owner(),()=>change({date,day:date},persist));}
  function captureTask(row){
    const raw=row?.task||refs().sourceAt(state,row?.locator),found=row?.ref?refs().locate(state,row.ref):row?.locator?{item:refs().sourceAt(state,row.locator)}:null;
    if(!row||row.ambiguous||!raw||found?.item!==raw)fail('Задача недоступна или её ID повторяется.');
    return {...owner(),row,raw,snapshot:copy(raw),date:row.date||null};
  }
  function checkTask(captured){
    if(!current(captured))fail('Аккаунт или исходная задача изменились.');const found=captured.row.ref?refs().locate(state,captured.row.ref):{item:refs().sourceAt(state,captured.row.locator)};
    const liveRows=life().taskRows(state),row=liveRows.find(item=>item.task===captured.raw);
    if(found?.item!==captured.raw||!same(captured.raw,captured.snapshot)||!row||(row.date||null)!==captured.date||row.section!=='personal'||row.task.done||linked(state,row))fail('Задача уже изменилась или получила время. Выбери её заново.');
    return row;
  }
  function assignTask(captured,date){const row=checkTask(captured);if(!validDate(date))fail('Проверь дату.');if(options.openTime)return options.openTime(row,date);if(!root.PlannerLife?.openTaskTime)fail('Редактор времени задачи пока недоступен.');return root.PlannerLife.openTaskTime(row,date);}
  function dragTask(rowOrCapture){try{const captured=rowOrCapture?.raw?rowOrCapture:captureTask(rowOrCapture);checkTask(captured);drag=captured;return true;}catch(error){drag=null;message(error.message);return false;}}
  function endTaskDrag(){drag=null;}
  function candidateSlots(snapshot,from,duration,now=new Date()){
    const hours=snapshot.workCoach?.availability||{days:[1,2,3,4,5,6,0],startMinute:540,endMinute:1200,bufferMinutes:10};
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
    const date=parts.year+'-'+parts.month+'-'+parts.day;
    const start=validDate(from)&&from>date?from:date;
    let count=7;while(count>1&&!addDays(start,count-1))count--;
    const slots=root.WorkCoachCore.freeSlots(snapshot.scheduleEntries||[],{...hours,from:start,dayCount:count,durationMinutes:duration});
    const result=[];
    for(const slot of slots){
      if(slot.date===date&&slot.startMinute<=Number(parts.hour)*60+Number(parts.minute))continue;
      if(result.some(other=>other.date===slot.date&&slot.startMinute<other.endMinute+hours.bufferMinutes))continue;
      result.push(slot);if(result.length===3)break;
    }
    return result;
  }
  function slotPicker(row,date){
    if(row.ambiguous||row.task.done||linked(state,row)||!root.WorkCoachCore?.freeSlots)return null;
    const source=captureTask(row),panel=make('div','personal-slot-picker'),choices=make('div','personal-slot-choices');
    const trigger=button('Найти время',()=>{if(!panel.isConnected)return;if(choices.hidden)draw(30);else clear();},'btn ghost');
    function clear(){trigger.setAttribute('aria-expanded','false');choices.hidden=true;choices.replaceChildren();}
    function draw(duration){
      if(!panel.isConnected)return;
      trigger.setAttribute('aria-expanded','true');choices.hidden=false;choices.replaceChildren();
      try{
        checkTask(source);
        const slots=candidateSlots(state,date,duration),bar=make('div','personal-slot-lengths');
        for(const minutes of [30,60]){
          const pick=button(minutes+' мин',()=>draw(minutes),'btn secondary');pick.dataset.personalMinutes=minutes;
          pick.setAttribute('aria-pressed',String(duration===minutes));bar.append(pick);
        }
        choices.append(bar,make('span','small',slots.length?'Выбери вариант и подтверди время. Перерыв · '+(state.workCoach?.availability?.bufferMinutes??10)+' мин.':'На ближайшие семь дней в заданных часах нет свободных окон.'));
        for(const slot of slots){
          const pick=button(dateTitle(slot.date)+' · '+time(slot.startMinute)+'–'+time(slot.endMinute),()=>{
            if(!pick.isConnected)return;
            try{
              checkTask(source);
              if(!candidateSlots(state,date,duration).some(candidate=>same(slot,candidate)))fail('Расписание обновилось. Повтори поиск.');
              assignTask(source,slot.date);
              const form=document.getElementById('plannerTaskTimeForm');
              if(!form?.closest('dialog')?.open)fail('Открой задачу заново.');
              form.elements.start.value=time(slot.startMinute);form.elements.duration.value=slot.durationMinutes;
              form.elements.start.dispatchEvent(new Event('change',{bubbles:true}));clear();
            }catch(error){choices.replaceChildren(make('p','small',error.message));}
          },'btn secondary');
          pick.dataset.personalSlot=slot.date;choices.append(pick);
        }
      }catch(error){choices.replaceChildren(make('p','small',error.message));}
    }
    trigger.dataset.personalFindTime='';panel.append(trigger,choices);clear();return panel;
  }
  function taskNode(row,date,observed){
    const captured=captureTask(row),node=make('div','personal-calendar-task');node.dataset.personalCalendarTask=row.key;node.draggable=!row.ambiguous;
    const title=make('span','personal-calendar-task-title',row.title+(row.date?' · '+dateTitle(row.date):'')),assign=button('Назначить время',()=>guarded(observed,()=>assignTask(captured,date)),'btn secondary');assign.setAttribute('aria-label','Назначить время: '+row.title);node.append(title,assign);const picker=slotPicker(row,date);if(picker)node.append(picker);
    node.ondragstart=event=>{if(!guarded(observed,()=>dragTask(captured))){event.preventDefault();return;}event.dataTransfer?.setData('text/x-planner-personal-task',row.key);if(event.dataTransfer)event.dataTransfer.effectAllowed='move';};node.ondragend=endTaskDrag;return node;
  }
  function openEmpty(date,observed){return guarded(observed,()=>{root.openPlannerScheduleEntry(null,date,600);const form=document.getElementById('plannerScheduleForm');if(!form)fail('Редактор встречи пока недоступен.');form.elements.kind.value='personal';form.elements.kind.dispatchEvent(new Event('change',{bubbles:true}));});}
  function eventNode(item,observed){
    const entry=item.entry,node=item.work?make('div','personal-calendar-event is-work'):button('',()=>guarded(observed,()=>{
      const currentEntry=schedule().project(state.scheduleEntries||[],[entry.date]).find(e=>e.id===entry.id);if(!currentEntry||!same(currentEntry,entry))fail('Событие уже изменилось. Открой календарь заново.');root.openPlannerScheduleEntry(entry.id);
    }),'personal-calendar-event');
    node.dataset.eventId=entry.id;node.dataset.date=entry.date;node.dataset.status=entry.status;if(entry.status==='done')node.classList.add('is-done');if(entry.status==='cancelled')node.classList.add('is-cancelled');
    const hours=time(entry.startMinute)+'–'+time(entry.startMinute+entry.durationMinutes);node.append(make('time','personal-calendar-event-time',hours),make('strong','personal-calendar-event-title',item.title));
    if(entry.status==='done'||entry.status==='cancelled')node.append(make('span','personal-calendar-event-status',entry.status==='done'?'Выполнено':'Отменено'));
    node.setAttribute('aria-label',hours+' · '+item.title+(entry.status==='cancelled'?' · отменено':''));return node;
  }
  function render(){
    if(!initialized||!host)return;if(ram&&!current(ramOwner)){ram=null;ramOwner=null;}if(drag&&!current(drag))drag=null;
    const prefs=effective(),dates=range(prefs.mode,prefs.date),rows=options.tasks?options.tasks():life().taskRows(state),query=String(options.query?.()||'').trim().toLocaleLowerCase('ru'),tasks=unassigned(state,rows,today()).filter(row=>!query||row.title.toLocaleLowerCase('ru').includes(query)),selected=dates.includes(prefs.day)?prefs.day:dates.includes(prefs.date)?prefs.date:dates[0];
    const token=JSON.stringify([prefs,query,state.settings?.personalCalendar,today(),state.scheduleEntries,state.lifePlan?.taskEvents,tasks.map(row=>[row.locator,row.task,row.date,row.section])]);if(renderOwner&&current(renderOwner)&&renderToken===token)return;
    generation++;renderOwner=owner();renderToken=token;const observed=renderOwner;host.replaceChildren();host.classList.add('personal-calendar');host.dataset.mode=prefs.mode;
    const toolbar=make('div','personal-calendar-toolbar'),modeGroup=make('div','personal-calendar-modes');modeGroup.setAttribute('role','group');modeGroup.setAttribute('aria-label','Вид календаря');
    for(const [mode,label]of [['day','День'],['week','Неделя'],['month','Месяц']]){const b=button(label,()=>guarded(observed,()=>change(modePatch(mode),true,observed)));b.dataset.personalCalendarMode=mode;b.setAttribute('aria-pressed',String(prefs.mode===mode));modeGroup.append(b);}
    const nav=make('div','personal-calendar-nav'),prev=moveDate(prefs.mode,prefs.date,-1),next=moveDate(prefs.mode,prefs.date,1);
    const previous=button('‹',()=>guarded(observed,()=>change({date:prev,day:prev},true,observed)));previous.disabled=!prev;previous.setAttribute('aria-label','Предыдущий период');
    const date=make('input');date.id='personalCalendarDate';date.type='date';date.min=MIN;date.max=MAX;date.value=prefs.date;date.setAttribute('aria-label','Дата личного календаря');date.onchange=()=>guarded(observed,()=>change({date:date.value,day:date.value},true,observed));
    const now=button('Сегодня',()=>guarded(observed,()=>change({date:today(),day:today()},true,observed)));const following=button('›',()=>guarded(observed,()=>change({date:next,day:next},true,observed)));following.disabled=!next;following.setAttribute('aria-label','Следующий период');nav.append(previous,date,following,now);
    const busyLabel=make('label','personal-calendar-busy'),busy=make('input');busy.id='personalCalendarBusy';busy.type='checkbox';busy.checked=prefs.busy;busy.onchange=()=>guarded(observed,()=>change({busy:busy.checked},true,observed));busyLabel.append(busy,document.createTextNode('Занятое время работы'));toolbar.append(modeGroup,nav,busyLabel);host.append(toolbar);
    const strip=make('section','personal-calendar-tasks');strip.setAttribute('aria-label','Личные дела без времени');strip.append(make('strong','','Без времени'));
    for(const row of tasks){try{strip.append(taskNode(row,selected,observed));}catch{strip.append(make('span','small','Задача недоступна: '+row.title));}}if(!tasks.length)strip.append(make('span','small',query?'Нет дел по запросу.':'Все личные дела распределены.'));host.append(strip);
    const dayLabel=make('label','personal-calendar-day-picker');dayLabel.append(document.createTextNode('День недели '));const picker=make('select');picker.id='personalCalendarDay';picker.setAttribute('aria-label','День недели личного календаря');for(const d of range('week',prefs.date))picker.add(new Option(dateTitle(d),d));picker.value=selected;picker.onchange=()=>guarded(observed,()=>{if(!range('week',prefs.date).includes(picker.value))fail('Выбери день этой недели.');return change({day:picker.value},true,observed);});dayLabel.append(picker);host.append(dayLabel);
    const entries=project(state,dates,prefs.busy).filter(item=>item.work||!query||item.title.toLocaleLowerCase('ru').includes(query)),grid=make('div','personal-calendar-grid');grid.dataset.mode=prefs.mode;if(prefs.mode==='month')grid.classList.add('is-month');
    for(const dayDate of dates){const day=make('section','personal-calendar-day');day.dataset.date=dayDate;day.dataset.today=String(dayDate===today());day.dataset.selected=String(dayDate===selected);if(dayDate.slice(0,7)!==prefs.date.slice(0,7))day.classList.add('is-outside-month');
      const header=button(dateTitle(dayDate),()=>guarded(observed,()=>change({mode:'day',date:dayDate,day:dayDate},true,observed)),'personal-calendar-date-title');header.dataset.personalCalendarOpenDay=dayDate;day.append(header);
      day.ondragover=event=>{if(!drag)return;try{assertIntent(observed);checkTask(drag);event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='move';day.classList.add('is-drop-target');}catch(error){drag=null;message(error.message);}};
      day.ondragleave=()=>day.classList.remove('is-drop-target');day.ondrop=event=>{event.preventDefault();day.classList.remove('is-drop-target');const captured=drag;drag=null;if(captured)guarded(observed,()=>assignTask(captured,dayDate));};
      const dayEntries=entries.filter(item=>item.entry.date===dayDate),datedTasks=tasks.filter(row=>row.date===dayDate);
      if(prefs.mode==='month'){const count=dayEntries.filter(item=>!item.work).length+datedTasks.length,work=dayEntries.filter(item=>item.work).length;day.append(make('span','personal-calendar-count',count?count+' личных':''));if(work)day.append(make('span','personal-calendar-count is-work',work+' занято'));}
      else {for(const item of dayEntries)day.append(eventNode(item,observed));for(const row of datedTasks){try{day.append(taskNode(row,dayDate,observed));}catch{}}if(!dayEntries.some(item=>!item.work)&&!datedTasks.length)day.append(make('p','small','Нет личных событий'));day.append(button('+ Встреча',()=>openEmpty(dayDate,observed),'btn ghost personal-calendar-add'));}grid.append(day);
    }
    host.append(grid);const status=make('p','personal-calendar-message');status.id='personalCalendarMessage';status.setAttribute('role','status');status.setAttribute('aria-live','polite');host.append(status);
  }
  function init(target,config){const next=typeof target==='string'?document.getElementById(target):target;if(!next)fail('Не найден личный календарь.');if(config)options=config;if(host!==next){host=next;renderToken=null;renderOwner=null;drag=null;}if(!initialized){
      initialized=true;for(const name of ['save','renderAll']){const previous=root[name];if(typeof previous==='function')root[name]=function(){const result=previous.apply(this,arguments);render();return result;};}
      document.addEventListener('planner:scope-change',()=>{ram=null;ramOwner=null;drag=null;renderToken=null;renderOwner=null;render();});
    }render();return api;
  }
  const api={init,render,slotPicker,candidateSlots,setMode,setDate,captureTask,dragTask,endTaskDrag};root.PersonalCalendar=api;
})(typeof window!=='undefined'?window:globalThis);
