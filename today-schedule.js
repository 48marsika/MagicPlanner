/* Magic Planner build: 59 */
/* A single-day schedule view of the existing account-owned event records. */
(function(root){
 'use strict';
 const S=()=>typeof PlannerScheduleCore!=='undefined'?PlannerScheduleCore:typeof require==='function'?require('./schedule.js'):null;
 const clone=v=>JSON.parse(JSON.stringify(v));
 function dateParts(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now),get=type=>parts.find(p=>p.type===type).value;
  return {date:get('year')+'-'+get('month')+'-'+get('day'),minute:Number(get('hour'))*60+Number(get('minute'))};
 }
 function model(entries,now=new Date(),preferences={},width=400){
  const point=dateParts(now),prefs=S().preferences(preferences),events=S().project(entries||[],[point.date]),range=S().visibleRange(prefs,events,true),px=.8;
  const clusters=S().clusters(events,true).map(cluster=>({...cluster,grouped:(Math.max(100,width)-48)/cluster.lanes<74}));
  return {...point,events,clusters,range,px,height:(range.end-range.start)*px};
 }
 function proposal(entry,deltaY,mode='move',preferences={},px=.8){
  if(!['move','resize-start','resize-end'].includes(mode)||!Number.isFinite(deltaY)||!Number.isFinite(px)||px<=0)throw new Error('Проверь перенос события.');
  return S().proposal(entry,{deltaDays:0,deltaMinutes:deltaY/px,mode,step:S().preferences(preferences).step});
 }
 const Core={dateParts,model,proposal};root.TodayScheduleCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
 if(typeof document==='undefined')return;
 const get=id=>document.getElementById(id),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
 const owner=()=>({state,scope:scope(),bridge:root.MagicPlannerBridge}),current=o=>o&&o.state===state&&o.scope===scope()&&o.bridge===root.MagicPlannerBridge;
 const preferences=()=>typeof plannerSchedulePreferences!=='undefined'?plannerSchedulePreferences:{};
 const entries=()=>Array.isArray(state.scheduleEntries)?state.scheduleEntries:[];
 const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(className)n.className=className;return n;};
 const contexts=new WeakMap(),interactions=new WeakMap(),pendingOwners=new WeakMap();let ready=false,rendering=false,queued=false,cache=null,active=null,gesture=null,suppressed=null,ownConfirmation=null;
 function message(text,confirmationHint=false){const node=get('plannerTodayScheduleMessage');if(node){node.textContent=text;if(confirmationHint)node.dataset.confirmationHint='true';else delete node.dataset.confirmationHint;}}
 function clearClosedConfirmation(){if(get('plannerScheduleConfirmDialog')?.open)return;ownConfirmation=null;const node=get('plannerTodayScheduleMessage');if(node?.dataset.confirmationHint==='true'){node.textContent='';delete node.dataset.confirmationHint;}}
 function check(observed,date){if(!current(observed))throw new Error('Аккаунт или данные изменились. Открой актуальное расписание.');if(date&&dateParts().date!==date)throw new Error('Наступил новый день. Открой событие в актуальном расписании.');}
 function bind(button,context){contexts.set(button,context);return button;}
 function bindAdd(){const add=get('plannerTodayScheduleAdd');if(add)bind(add,{...owner(),date:dateParts().date});}
 function cancelGesture(text=''){
  const prior=gesture;gesture=null;get('plannerTodaySchedulePreview')?.remove();
  try{prior?.button.releasePointerCapture?.(prior.pointerId);}catch{}
  if(text)message(text);
 }
 function eventCard(entry,lane,lanes,data){
  const card=el('div',null,'planner-schedule-event today-schedule-event schedule-status-'+entry.status);
  card.dataset.scheduleEntry=entry.id;card.dataset.todayEvent=entry.id;card.dataset.scheduleColor=entry.color||'accent';card.dataset.scheduleKind=entry.kind||'personal';
  card.style.top=(entry.startMinute-data.range.start)*data.px+'px';card.style.height=Math.max(18,entry.durationMinutes*data.px)+'px';card.style.left='calc('+lane/lanes*100+'% + 2px)';card.style.width='calc('+100/lanes+'% - 4px)';
  const copy=el('div',null,'planner-schedule-event-copy'),time=el('time',S().time(entry.startMinute)+'–'+S().time(entry.startMinute+entry.durationMinutes)+(entry.recurrence==='weekly'?' ↻':''));time.dateTime=entry.date+'T'+S().time(entry.startMinute);copy.append(time,el('strong',entry.title));card.append(copy);
  const labels={scheduled:'В планах',done:'Готово',cancelled:'Отменено'},context={...owner(),date:data.date,original:clone(entry)};
  const hit=el('button',null,'planner-schedule-event-hit');hit.type='button';hit.dataset.todayEntry=entry.id;hit.dataset.todayGesture='move';hit.setAttribute('aria-label',entry.title+', '+S().time(entry.startMinute)+'–'+S().time(entry.startMinute+entry.durationMinutes)+', '+labels[entry.status]+(entry.recurrence==='weekly'?', еженедельный повтор':'')+'. Открыть событие');bind(hit,context);card.append(hit);
  if(entry.status==='scheduled')for(const [mode,label]of [['resize-start','Изменить начало'],['resize-end','Изменить длительность']]){const button=el('button',null,'planner-schedule-resize planner-schedule-'+mode);button.type='button';button.dataset.todayEntry=entry.id;button.dataset.todayGesture=mode;button.setAttribute('aria-label',label+': '+entry.title);bind(button,context);card.append(button);}
  return card;
 }
 function dayKey(){return 'magic-planner:today-view:'+scope()+':'+(root.innerWidth<=600?'phone':'wide');}
 function listMode(){
  try{return root.localStorage.getItem(dayKey())!=='grid';}catch{return true;}
 }
 function switchMode(){
  if(gesture)cancelGesture();
  const target=get('plannerAgenda'),scroll=get('plannerTodayScheduleScroll'),toggle=get('plannerTodayMode');
  const list=listMode();
  target.hidden=!list;scroll.hidden=list;
  toggle.textContent=list?'Сетка':'Список';
  toggle.title=list?'Показать сетку для перетаскивания':'Компактный список';
  if(!list&&active){
    const t=active.events.find(e=>e.startMinute+e.durationMinutes>active.minute)?.startMinute??active.events[0]?.startMinute??active.range.start;
    scroll.scrollTop=Math.max(0,(t-active.range.start)*active.px-35);
  }
 }
 function renderList(data,grid){
   const list=get('plannerAgenda'),top=list.scrollTop,previous=list.dataset.date;
   list.replaceChildren();list.dataset.date=data.date;
   const originals=new Map([...grid.querySelectorAll('[data-schedule-entry]')].map(e=>[e.dataset.scheduleEntry,e]));
   let until=0;
   for(const e of [...data.events].sort((a,b)=>a.startMinute-b.startMinute)){
     const start=e.startMinute,finish=start+e.durationMinutes,cancelled=e.status==='cancelled';
     if(!cancelled&&until&&start-until>=30){
       const gap=el('div',null,'agenda-gap');
       gap.append(el('time',S().time(until)),el('span','Свободно · '+(start-until)+' мин'));list.append(gap);
     }
     if(!cancelled)until=Math.max(until,finish);
     const row=el('button',null,'agenda-row');row.type='button';row.dataset.state=e.status;
     const tile=el('span',null,'agenda-copy');tile.dataset.scheduleColor=e.color||'accent';
     const original=originals.get(e.id);
     if(original)for(const property of ['--schedule-color-bg','--schedule-color-text','--schedule-color-line']){
        const value=original.style.getPropertyValue(property);if(value)tile.style.setProperty(property,value);
     }
     const label=cancelled?'Отменено':e.status==='done'?'Готово':e.kind==='personal'?'Личное':e.durationMinutes+' мин';
     tile.append(el('strong',e.title),el('small',S().time(start)+'–'+S().time(finish)+(e.recurrence==='weekly'?' ↻':'')+' · '+label),el('b',e.status==='done'?'✓':'›'));
     row.append(el('time',S().time(start)),tile);
     const ctx={...owner(),date:data.date,original:clone(e)};
     row.onclick=()=>{try{check(ctx,ctx.date);S().fresh(entries(),ctx.original);openPlannerScheduleEntry(e.id,ctx.date,start,'quick');}catch(error){message(error.message);}};
     list.append(row);
   }
   if(!data.events.length)list.append(el('p','На сегодня событий нет.','small'));
   list.scrollTop=previous===data.date?top:0;
 }
 function render(now=new Date()){
  if(!ready||rendering)return;
  clearClosedConfirmation();
  if(gesture){if(current(gesture.owner)&&gesture.date===dateParts(now).date)return;cancelGesture();}
  const host=get('plannerTodaySchedule');if(!host)return;rendering=true;
  try{
   const scroll=get('plannerTodayScheduleScroll'),width=host.getBoundingClientRect().width||host.clientWidth||400,point=dateParts(now),prefs=preferences(),categoryToken=typeof scheduleCategoriesRenderToken==='function'?scheduleCategoriesRenderToken():null;
   const token=JSON.stringify([scope(),point.date,entries(),prefs.start,prefs.end,prefs.step,Math.round(width),categoryToken]);
   if(cache&&cache.owner===state&&cache.bridge===root.MagicPlannerBridge&&cache.token===token){tickLine(point);bindAdd();return;}
   const oldDate=active?.date,oldScroll=scroll.scrollTop,data=model(entries(),now,prefs,width);active=data;host.dataset.todayDate=data.date;host.dataset.todayEmpty=String(!data.events.length);
   get('plannerTodayScheduleDate').textContent=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',weekday:'long',day:'numeric',month:'long'}).format(now);get('plannerTodayScheduleCount').textContent='Событий: '+data.events.length;
   const grid=get('plannerTodayScheduleGrid'),hours=el('div',null,'today-schedule-hours'),column=el('div',null,'today-schedule-column');column.id='plannerTodayScheduleColumn';hours.style.height=column.style.height=data.height+'px';
   for(let minute=data.range.start;minute<=data.range.end;minute+=30){const at=(minute-data.range.start)*data.px,label=el('span',minute%60===0||minute===data.range.start||minute===data.range.end?S().time(minute):'');label.style.top=at+'px';hours.append(label);if(minute<data.range.end){const slot=el('button',null,'today-schedule-slot');slot.type='button';slot.tabIndex=-1;slot.style.top=at+'px';slot.style.height=30*data.px+'px';slot.dataset.todayMinute=minute;slot.setAttribute('aria-label','Добавить событие: '+S().time(minute));bind(slot,{...owner(),date:data.date});column.append(slot);}}
   for(const cluster of data.clusters){if(cluster.grouped&&cluster.rows.length>1){const group=el('button',null,'planner-schedule-event-group today-schedule-group');group.type='button';group.dataset.todayGroup=JSON.stringify(cluster.rows.map(r=>r.entry.id));group.style.top=(cluster.from-data.range.start)*data.px+'px';group.style.height=Math.max(28,(cluster.to-cluster.from)*data.px)+'px';group.append(el('time',S().time(cluster.from)+'–'+S().time(cluster.to)),el('strong',cluster.rows.length+' события'));group.setAttribute('aria-label','Пересекающиеся события: '+cluster.rows.length+'. Открыть список');bind(group,{...owner(),date:data.date});column.append(group);}else for(const row of cluster.rows)column.append(eventCard(row.entry,row.lane,row.lanes,data));}
   const line=el('div',null,'today-schedule-now');line.id='plannerTodayScheduleNow';line.append(el('span','Сейчас'));column.append(line);grid.replaceChildren(hours,column);grid.dataset.todayStart=data.range.start;grid.dataset.todayPx=data.px;
   if(typeof scheduleCategoriesDecorate==='function')scheduleCategoriesDecorate(grid);
   renderList(data,grid);
   const first=!cache||cache.owner!==state||oldDate!==data.date;cache={owner:state,bridge:root.MagicPlannerBridge,token};tickLine(point);
   if(first){const target=point.minute>=data.range.start&&point.minute<data.range.end?point.minute:data.events[0]?.startMinute??data.range.start;scroll.scrollTop=Math.max(0,(target-data.range.start)*data.px-60);}else scroll.scrollTop=oldScroll;bindAdd();
  }finally{rendering=false;}
 }
 function tickLine(point){const line=get('plannerTodayScheduleNow');if(!line||!active)return;line.hidden=point.date!==active.date||point.minute<active.range.start||point.minute>active.range.end;line.style.top=(point.minute-active.range.start)*active.px+'px';line.setAttribute('aria-label','Сейчас '+S().time(point.minute));}
 function tick(now=new Date()){if(!ready)return;const point=dateParts(now);if(!active||active.date!==point.date)render(now);else tickLine(point);}
 function queue(){if(queued||!ready)return;queued=true;Promise.resolve().then(()=>{queued=false;render();});}
 function click(event){const button=event.target.closest('button');if(!button)return;const context=contexts.get(button);if(!context)return;try{
  check(context,context.date);
  if(button.dataset.todayEntry){if(suppressed?.id===button.dataset.todayEntry&&Date.now()<suppressed.until&&event.detail!==0){suppressed=null;event.preventDefault();return;}S().fresh(entries(),context.original);openPlannerScheduleEntry(context.original.id,context.date,context.original.startMinute,button.dataset.todayGesture==='move'?'quick':button.dataset.todayGesture==='resize-start'?'start':'duration');}
  else if(button.dataset.todayGroup)scheduleOpenGroup(context.date,JSON.parse(button.dataset.todayGroup));
  else if(button.hasAttribute('data-today-minute'))openPlannerScheduleEntry(null,context.date,Number(button.dataset.todayMinute));
 }catch(error){message(error.message);render();}}
 function begin(event){const button=event.target.closest('[data-today-gesture]'),context=button&&contexts.get(button);if(!context||event.button!==0||event.pointerType==='touch'||event.isPrimary===false)return;try{check(context,context.date);S().fresh(entries(),context.original);const column=get('plannerTodayScheduleColumn');gesture={owner:{state:context.state,scope:context.scope,bridge:context.bridge},date:context.date,original:clone(context.original),button,mode:button.dataset.todayGesture,x:event.clientX,y:event.clientY,columnTop:column.getBoundingClientRect().top,px:active.px,step:S().preferences(preferences()).step,pointerId:event.pointerId,moved:false,proposal:null,lastPreview:''};try{button.setPointerCapture?.(event.pointerId);}catch{}if(gesture.mode!=='move')event.stopPropagation();}catch(error){message(error.message);}}
 function move(event){const g=gesture;if(!g||event.pointerId!==g.pointerId)return;if(!g.moved&&Math.hypot(event.clientX-g.x,event.clientY-g.y)<5)return;try{check(g.owner,g.date);}catch(error){cancelGesture(error.message);render();return;}event.preventDefault();g.moved=true;const column=get('plannerTodayScheduleColumn'),delta=event.clientY-g.y+g.columnTop-column.getBoundingClientRect().top;g.proposal=proposal(g.original,delta,g.mode,{...preferences(),step:g.step},g.px);let preview=get('plannerTodaySchedulePreview');if(!preview){preview=el('div',null,'planner-schedule-gesture-preview today-schedule-preview');preview.id='plannerTodaySchedulePreview';preview.setAttribute('aria-hidden','true');column.append(preview);}const copy=event.ctrlKey&&g.mode==='move';preview.dataset.scheduleOperation=copy?'copy':'move';preview.style.top=(g.proposal.startMinute-active.range.start)*g.px+'px';preview.style.height=Math.max(18,g.proposal.durationMinutes*g.px)+'px';const text=(copy?'Копия: ':'Новое время: ')+S().time(g.proposal.startMinute)+'–'+S().time(g.proposal.startMinute+g.proposal.durationMinutes);if(text!==g.lastPreview){preview.textContent=text;message(text+'. Escape — отменить.');g.lastPreview=text;}}
 function end(event){const g=gesture;if(!g||event.pointerId!==g.pointerId)return;cancelGesture();if(!g.moved||!g.proposal)return;suppressed={id:g.original.id,until:Date.now()+400};try{check(g.owner,g.date);S().fresh(entries(),g.original);const copy=event.ctrlKey&&g.mode==='move';if(!copy&&g.original.status!=='scheduled'){message('Готовое или отменённое событие можно скопировать: удерживай Ctrl при переносе.');return;}if(!copy&&!['startMinute','durationMinutes'].some(key=>g.original[key]!==g.proposal[key]))return;const previousPending=typeof plannerSchedulePending!=='undefined'?plannerSchedulePending:null;scheduleProposeChange(g.original,g.proposal,g.owner.scope,copy?'copy':'move',g.owner.bridge);if(typeof plannerSchedulePending!=='undefined'&&plannerSchedulePending&&plannerSchedulePending!==previousPending){ownConfirmation=plannerSchedulePending;pendingOwners.set(plannerSchedulePending,{...g.owner,date:g.date});message(copy?'Проверь копию в окне подтверждения.':'Проверь новое время в окне подтверждения.',true);}else message('Время события изменено.');}catch(error){message(error.message);render();}}
 function init(){
  if(ready||!get('plannerDayEvents'))return;ready=true;const old=get('plannerDayEvents'),host=el('section',null,'today-schedule');host.id='plannerTodaySchedule';host.setAttribute('aria-label','Расписание на сегодня');host.innerHTML='<div class="today-schedule-heading"><div><h3>Расписание на сегодня</h3><time id="plannerTodayScheduleDate"></time></div><button id="plannerTodayScheduleAdd" class="btn secondary" type="button">+ Событие</button></div><p id="plannerTodayScheduleCount" class="small"></p><p class="today-schedule-hint small">Переноси блок мышью; Ctrl — копировать. Края блока меняют начало и длительность.</p><div id="plannerTodayScheduleScroll" class="today-schedule-scroll" tabindex="0" role="region" aria-label="Временная сетка сегодняшнего дня"><div id="plannerTodayScheduleGrid" class="today-schedule-grid"></div></div><p id="plannerTodayScheduleMessage" class="small" role="status" aria-live="polite"></p>';old.hidden=true;old.dataset.todayScheduleLegacy='';old.after(host);
  const add=get('plannerTodayScheduleAdd'),toggle=el('button','Сетка','btn ghost'),agenda=el('div',null,'planner-agenda');
  toggle.type='button';toggle.id='plannerTodayMode';add.before(toggle);
  agenda.id='plannerAgenda';get('plannerTodayScheduleScroll').before(agenda);
  toggle.onclick=()=>{try{root.localStorage.setItem(dayKey(),listMode()?'grid':'list');switchMode();}catch{message('Не удалось сохранить вид расписания.');}};
  root.matchMedia?.('(max-width: 600px)').addEventListener?.('change',switchMode);
  switchMode();
  bindAdd();add.onclick=()=>{const observed=interactions.get(add)||contexts.get(add);interactions.delete(add);try{check(observed,observed.date);const point=dateParts();openPlannerScheduleEntry(null,point.date,Math.min(1435,Math.round(point.minute/5)*5));}catch(error){message(error.message);}};add.addEventListener('pointerdown',()=>interactions.set(add,contexts.get(add)));add.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key))interactions.set(add,contexts.get(add));});
  host.addEventListener('click',click);host.addEventListener('pointerdown',begin);root.addEventListener('pointermove',move,{passive:false});root.addEventListener('pointerup',end);root.addEventListener('pointercancel',()=>cancelGesture('Перенос отменён.'));root.addEventListener('keydown',event=>{if(event.key==='Escape'&&gesture){cancelGesture('Перенос отменён.');event.preventDefault();}});root.addEventListener('blur',()=>cancelGesture());
  const confirm=get('plannerScheduleConfirmSave');confirm.addEventListener('click',event=>{const pending=typeof plannerSchedulePending!=='undefined'?plannerSchedulePending:null,observed=pending&&pendingOwners.get(pending);if(!observed)return;try{check(observed,observed.date);}catch(error){event.preventDefault();event.stopImmediatePropagation();get('plannerScheduleConfirmError').textContent=error.message;}},true);
  get('plannerScheduleConfirmDialog').addEventListener('close',clearClosedConfirmation);get('plannerScheduleConfirmDialog').addEventListener('click',clearClosedConfirmation);
  get('plannerScheduleDialogs').addEventListener('click',event=>{if(event.target.closest('#plannerScheduleConfirmDialog'))clearClosedConfirmation();});
  const previousRender=renderAll;renderAll=function(){const result=previousRender.apply(this,arguments);render();bindAdd();return result;};const previousSave=save;save=function(){const result=previousSave.apply(this,arguments);queue();return result;};const previousOpen=openPlannerView;openPlannerView=function(view){const result=previousOpen.apply(this,arguments);if(document.body.dataset.view==='overview'){render();bindAdd();}return result;};
  document.addEventListener('planner:scope-change',()=>{cancelGesture();cache=null;active=null;suppressed=null;switchMode();render();bindAdd();});root.addEventListener('focus',queue);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelGesture();else queue();});root.setInterval(()=>{if(!document.hidden&&document.body.dataset.view==='overview')tick();},15000);render();
 }
 root.PlannerTodaySchedule={render,tick,cancelGesture,get dragging(){return !!gesture;}};root.initPlannerTodaySchedule=init;
})(typeof globalThis!=='undefined'?globalThis:this);
