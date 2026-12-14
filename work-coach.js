/* Magic Planner build: 59 */
/* Student context, lesson reflection and availability share canonical records. */
(function(root){
  'use strict';
  const clone=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
  const fail=text=>{throw new Error(text);};
  const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype&&!Object.keys(v).some(k=>['__proto__','constructor','prototype'].includes(k));
  const safeId=v=>typeof v==='string'&&v.length>0&&v.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
  const text=(v,max,empty=true)=>typeof v==='string'&&v.length<=max&&(empty||v.trim().length>0);
  const reference=v=>plain(v)&&['journal','planner'].includes(v.studentSource)&&safeId(v.studentId);
  function schedule(){return typeof PlannerScheduleCore!=='undefined'?PlannerScheduleCore:typeof require==='function'?require('./schedule.js'):null;}
  function safeUrl(value){if(!text(value,2048,false))return false;try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password;}catch{return false;}}
  function reviewValues(input){
    if(!plain(input)||!text(input.doneText,5000)||!text(input.nextStep,2000))fail('Итог — до 5000 символов, следующий шаг — до 2000.');
    return {doneText:input.doneText.trim(),nextStep:input.nextStep.trim()};
  }
  function availability(input){
    if(!plain(input)||!Array.isArray(input.days)||!input.days.length||input.days.length>7||new Set(input.days).size!==input.days.length||input.days.some(n=>!Number.isInteger(n)||n<0||n>6)||!Number.isInteger(input.startMinute)||!Number.isInteger(input.endMinute)||input.startMinute<0||input.startMinute>1435||input.endMinute<5||input.endMinute>1440||input.startMinute>=input.endMinute||!Number.isInteger(input.bufferMinutes)||input.bufferMinutes<0||input.bufferMinutes>180)fail('Проверь рабочие дни, часы и перерыв от 0 до 180 минут.');
    return {days:input.days.slice(),startMinute:input.startMinute,endMinute:input.endMinute,bufferMinutes:input.bufferMinutes};
  }
  function resourceValues(input){
    if(!reference(input)||!text(input.title,240,false)||!!input.url===!!input.blockId||input.url&&!safeUrl(input.url)||input.blockId&&!safeId(input.blockId))fail('Укажи название и безопасную ссылку либо существующий общий блок.');
    return {studentSource:input.studentSource,studentId:input.studentId,title:input.title.trim(),...(input.url?{url:input.url.trim()}:{blockId:input.blockId})};
  }
  function validateState(snapshot){
    const data=snapshot.workCoach;
    if(data!=null){
      if(!plain(data)||data.version!==1||!Array.isArray(data.resources)||data.resources.length>10000)fail('Некорректные материалы учеников.');
      const ids=new Set();for(const item of data.resources){if(!plain(item)||!safeId(item.id)||ids.has(item.id))fail('Некорректный ID материала.');ids.add(item.id);resourceValues(item);}
      if(data.availability!==undefined)availability(data.availability);
    }
    for(const entry of snapshot.scheduleEntries||[]){if(entry.lessonReview!=null)reviewValues(entry.lessonReview);for(const exception of Object.values(entry.exceptions||{}))if(exception?.lessonReview!=null)reviewValues(exception.lessonReview);}
    return snapshot;
  }
  function reviewOf(entries,entry){
    if(!entry)return null;
    const raw=entries.find(x=>x.id===(entry.seriesId||entry.id));
    const exception=raw?.exceptions?.[entry.occurrenceDate];
    const value=entry.seriesId?Object.hasOwn(exception||{},'lessonReview')?exception.lessonReview:entry.occurrenceDate===raw?.date?raw.lessonReview:null:raw?.lessonReview;
    return value?clone(value):null;
  }
  function applyReview(entries,original,input,now){
    const review=reviewValues(input),S=schedule();
    if(!['scheduled','done','cancelled'].includes(input.status)||input.actualMinutes!==null&&(!Number.isInteger(input.actualMinutes)||input.actualMinutes<0||input.actualMinutes>1440))fail('Проверь статус и фактическое время от 0 до 1440 минут.');
    S.fresh(entries,original);
    if (original.status==='cancelled' && input.status!=='cancelled' && S.overlaps(entries,{...original,status:input.status},original.id).length)
      fail('Есть пересечение. Выбери другое время или разреши пересечение в редакторе урока.');
    const change=S.update(entries,original,{status:input.status,actualMinutes:input.actualMinutes},now);
    const raw=entries.find(x=>x.id===(original.seriesId||original.id)),target=original.seriesId?raw.exceptions[original.occurrenceDate]:raw;
    if(review.doneText||review.nextStep)target.lessonReview=review;else if(original.seriesId&&original.occurrenceDate===raw.date&&raw.lessonReview)target.lessonReview=null;else delete target.lessonReview;
    if(change.kind==='occurrence')change.afterException=clone(target);else change.after=clone(target);
    return change;
  }
  function freeSlots(entries,input,excludeId){
    const S=schedule(),hours=availability(input),count=input.dayCount,duration=input.durationMinutes;
    if(!S.validDate(input.from)||!Number.isInteger(count)||count<1||count>31||!Number.isInteger(duration)||duration<5||duration>1440)fail('Выбери дату, период до 31 дня и длительность от 5 минут.');
    const dates=Array.from({length:count},(_,i)=>S.addDays(input.from,i)),busy=S.project(entries,dates).filter(e=>e.status!=='cancelled'&&e.id!==excludeId),slots=[];
    for(const date of dates){
      if(!hours.days.includes(new Date(date+'T12:00:00Z').getUTCDay()))continue;
      const day=busy.filter(e=>e.date===date);
      for(let start=Math.ceil(hours.startMinute/5)*5;start+duration<=hours.endMinute;start+=15){if(!day.some(e=>start<e.startMinute+e.durationMinutes+hours.bufferMinutes&&start+duration>e.startMinute-hours.bufferMinutes))slots.push({date,startMinute:start,durationMinutes:duration,endMinute:start+duration});}
    }
    return slots;
  }
  function alternatives(entries,original,hours,day,minute){
    const S=schedule();S.fresh(entries,original);
    const from=original.date<day?day:original.date;
    const slots=freeSlots(entries,{...hours,from,dayCount:14,durationMinutes:original.durationMinutes},original.id);
    // Distinct choices, not three minor variations on the same interval.
    const choices=[];
    for (const slot of slots) {
      if (slot.date===day && slot.startMinute<minute) continue;
      if (slot.date===original.date && slot.startMinute===original.startMinute) continue;
      if (choices.some(s=>s.date===slot.date && slot.startMinute<s.endMinute+hours.bufferMinutes)) continue;
      choices.push(slot);if (choices.length===3) break;
    }
    return choices;
  }
  function studentLessons(entries,ref,from,dayCount=90){
    const S=schedule();if(!reference(ref)||!S.validDate(from)||!Number.isInteger(dayCount)||dayCount<1||dayCount>366)fail('Проверь ученика и период истории до 366 дней.');const dates=Array.from({length:dayCount},(_,i)=>S.addDays(from,i)),matches=e=>e.studentSource===ref.studentSource&&e.studentId===ref.studentId;
    return S.project(entries.filter(e=>matches(e)||Object.values(e.exceptions||{}).some(matches)),dates).filter(e=>e.kind==='work'&&matches(e));
  }
  function nextLesson(rows,date,minute){return rows.filter(e=>e.status==='scheduled'&&(e.date>date||e.date===date&&e.startMinute+e.durationMinutes>minute)).sort((a,b)=>a.date.localeCompare(b.date)||a.startMinute-b.startMinute)[0]||null;}
  function putResource(resources,input,original=null,id){
    const clean=resourceValues(input);
    if(original){const at=resources.findIndex(r=>r.id===original.id);if(at<0||!same(resources[at],original))fail('Материал уже изменён. Открой его заново.');const after={...resources[at],...clean};delete after.url;delete after.blockId;Object.assign(after,clean);resources[at]=after;return {before:clone(original),after:clone(after),index:at};}
    if(resources.length>=10000||!safeId(id)||resources.some(r=>r.id===id))fail('Не удалось создать материал.');const after={id,...clean};resources.push(after);return {before:null,after:clone(after),index:resources.length-1};
  }
  function removeResource(resources,original){const at=resources.findIndex(r=>r.id===original.id);if(at<0||!same(resources[at],original))fail('Материал уже изменён. Обнови карточку.');resources.splice(at,1);return {before:clone(original),after:null,index:at};}
  function undoResource(resources,change){const at=resources.findIndex(r=>r.id===(change.after||change.before).id);if(change.after){if(at<0||!same(resources[at],change.after))fail('Материал уже изменён. Отмена сохранит новые правки.');if(change.before)resources[at]=clone(change.before);else resources.splice(at,1);}else{if(at>=0)fail('Материал с таким ID уже существует.');resources.splice(Math.min(change.index,resources.length),0,clone(change.before));}}
  const Core={validateState,safeId,safeUrl,reference,reviewValues,availability,resourceValues,reviewOf,applyReview,freeSlots,alternatives,studentLessons,nextLesson,putResource,removeResource,undoResource};
  root.WorkCoachCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;
  let ready=false,student=null,studentContext=null,resourceContext=null,reviewContext=null,slotsContext=null,editorOwner=null,historyMonth='',rendering=false;
  const get=id=>document.getElementById(id),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()}),current=o=>o&&o.state===state&&o.scope===scope();
  const catalog=()=>root.ScheduleLessonStudents?.catalog?.()||[],entries=()=>Array.isArray(state.scheduleEntries)?state.scheduleEntries:[];
  const data=()=>state.workCoach||{version:1,resources:[]};
  const today=()=>typeof localPlannerDate==='function'?localPlannerDate():new Date().toISOString().slice(0,10);
  const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(className)n.className=className;return n;};
  const button=(label,action,className='btn secondary')=>{const b=el('button',label,className);b.type='button';const observed=owner();b.onclick=()=>guard(observed,action);return b;};
  function guard(observed,action,errorId='workCoachMessage'){try{if(!current(observed))fail('Аккаунт или данные изменились. Открой окно заново.');return action();}catch(e){if(get(errorId))get(errorId).textContent=e.message;return false;}}
  function show(dialog){if(!dialog.open)dialog.showModal();}
  function refresh(){if(typeof renderAll==='function')renderAll();else render();}
  function undo(label,observed,restore){if(typeof undoStack==='undefined')return;undoStack.push({label,restore:()=>{try{if(!current(observed))fail('Открой нужный аккаунт.');restore();refresh();return {ok:true};}catch(e){return {ok:false,message:e.message};}}});if(undoStack.length>20)undoStack.shift();updateUndoBar();}
  function ensure(){if(!state.workCoach)state.workCoach={version:1,resources:[]};return state.workCoach;}
  function render(){
    if(!ready||rendering)return;rendering=true;
    try{
      const host=get('workCoachHost');host.replaceChildren();const heading=el('div',null,'work-coach-heading');heading.append(el('h2','Ученики и уроки'),button('Найти свободное время',openSlots));host.append(heading);
      const items=catalog(),selected=el('select');selected.id='workCoachStudent';selected.setAttribute('aria-label','Выбрать ученика');selected.append(new Option('Выбери ученика',''));
      for(const row of items)selected.append(new Option(row.name+' · '+(row.source==='journal'?'журнал':'планнер'),JSON.stringify([row.source,row.id])));
      if(student)selected.value=JSON.stringify([student.studentSource,student.studentId]);const observed=owner();selected.onchange=()=>guard(observed,()=>{if(!selected.value){student=null;render();return;}const [source,id]=JSON.parse(selected.value);openStudent(source,id);});host.append(selected);
      const description=el('p',items.length?'Карточка собирает связанные уроки и материалы. Оплаты открываются в Финансах.':'Ученика можно добавить при создании урока. Старые названия уроков не связываются автоматически.','small');host.append(description);
      if(!student)return;
      studentContext=owner();const pupil=items.find(r=>r.source===student.studentSource&&r.id===student.studentId),title=pupil?.name||student.name||'Ученик недоступен';host.append(el('h3',title));
      if(!pupil)host.append(el('p','Связь с учеником недоступна; сохранённая история и материалы остаются.','small'));
      const {studentSource,studentId}=student;
      const action=button(studentSource==='journal'?'Открыть баланс ученика':'Открыть балансы учеников',()=>studentSource==='journal'?openBalance(studentSource,studentId):root.PlannerFinanceWorkspace?.open('students'));action.id='workCoachBalance';host.append(action);
      const S=schedule(),month=historyMonth||today().slice(0,7),monthLength=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).getUTCDate(),future=studentLessons(entries(),student,today(),61).filter(e=>e.status==='scheduled'),past=studentLessons(entries(),student,month+'-01',monthLength).filter(e=>e.date<=today()).reverse();
      const timeParts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()).split(':'),nextEvent=nextLesson(future,today(),Number(timeParts[0])*60+Number(timeParts[1]));const next=el('div',null,'work-coach-next');next.append(el('h3','Следующий урок'));if(nextEvent)lessonRow(next,nextEvent);else next.append(el('p','Предстоящих связанных уроков пока нет.','small'));host.append(next);
      const history=el('details');history.id='workCoachHistory';history.open=!!historyMonth;history.append(el('summary','История уроков · '+past.length));const monthLabel=el('label','Месяц истории '),monthInput=el('input');monthInput.type='month';monthInput.id='workCoachHistoryMonth';monthInput.min='1900-01';monthInput.max=today().slice(0,7);monthInput.value=month;const monthOwner=owner();monthInput.onchange=()=>guard(monthOwner,()=>{if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthInput.value)||monthInput.value<'1900-01'||monthInput.value>today().slice(0,7))fail('Выбери прошедший или текущий месяц.');historyMonth=monthInput.value;render();});monthLabel.append(monthInput);history.append(monthLabel);if(!past.length)history.append(el('p','За выбранный месяц проведённых или запланированных прошедших уроков нет.','small'));for(const event of past.slice(0,100))lessonRow(history,event);if(past.length>100)history.append(el('p','Показаны последние 100 уроков месяца.','small'));host.append(history);
      const material=el('section'),addMaterial=button('+ Материал',()=>openResource());addMaterial.id='workCoachMaterialAdd';material.append(el('h3','Материалы'),addMaterial);
      const resources=data().resources.filter(r=>r.studentSource===student.studentSource&&r.studentId===student.studentId);if(!resources.length)material.append(el('p','Добавь ссылку или выбери общий блок с материалами.','small'));
      for(const resource of resources){const row=el('div',null,'work-coach-resource');row.dataset.workResource=resource.id;if(resource.url){const a=el('a',resource.title);a.href=resource.url;a.target='_blank';a.rel='noopener noreferrer';row.append(a);}else row.append(button(resource.title,()=>openBlock(resource.blockId),'btn ghost'));row.append(button('Изменить',()=>openResource(resource)),button('Удалить',()=>deleteResource(resource)));material.append(row);}host.append(material);
    }finally{rendering=false;}
  }
  function lessonRow(host,event){const row=el('article',null,'work-coach-lesson');row.append(el('strong',event.date.split('-').reverse().join('.')+' · '+schedule().time(event.startMinute)+' · '+event.title));const review=reviewOf(entries(),event);row.append(el('p',({scheduled:'В планах',done:'Проведён',cancelled:'Отменён'})[event.status]+(event.actualMinutes!=null?' · '+event.actualMinutes+' мин фактически':''),'small'));if(review?.doneText)row.append(el('p',review.doneText));if(review?.nextStep)row.append(el('p','Следующий шаг: '+review.nextStep));row.append(button('Открыть урок',()=>openPlannerScheduleEntry(event.id)),button('Итог урока',()=>openReview(event.id)));host.append(row);}
  function openStudent(source,id){if(!['journal','planner'].includes(source)||!safeId(id))return false;if(student?.studentSource!==source||student?.studentId!==id)historyMonth='';const match=catalog().find(r=>r.source===source&&r.id===id);student={studentSource:source,studentId:id,name:match?.name};root.PlannerSpaces?.open('work','workCoachHost');render();get('workCoachHost')?.scrollIntoView?.({block:'start'});return true;}
  function openBlock(id){const cfg=typeof builderConfig==='function'?builderConfig():state.workspaceBuilder,placement=cfg?.sections?.find(s=>s.blocks.includes(id));if(placement)root.PlannerSpaces?.open(placement.id,id);else if(typeof openBlockRegistry==='function')openBlockRegistry();}
  function openResource(resource=null){if(!student)return;resourceContext={...owner(),student:clone(student),original:resource?clone(resource):null};const form=get('workCoachResourceForm');form.reset();form.elements.title.value=resource?.title||'';form.elements.url.value=resource?.url||'';const select=form.elements.blockId;select.replaceChildren(new Option('Не выбран',''));for(const block of (typeof builderConfig==='function'?builderConfig():state.workspaceBuilder)?.blocks||[])select.append(new Option(block.title,block.id));if(resource?.blockId&&![...select.options].some(option=>option.value===resource.blockId))select.append(new Option('Недоступный блок',resource.blockId));select.value=resource?.blockId||'';form.elements.type.value=resource?.blockId?'block':'url';resourceMode();get('workCoachResourceError').textContent='';show(get('workCoachResourceDialog'));}
  function resourceMode(){const f=get('workCoachResourceForm');f.elements.url.disabled=f.elements.type.value!=='url';f.elements.blockId.disabled=f.elements.type.value!=='block';f.elements.url.closest('label').hidden=f.elements.url.disabled;f.elements.blockId.closest('label').hidden=f.elements.blockId.disabled;}
  function saveResource(event){event.preventDefault();const ctx=resourceContext;if(!ctx)return;guard(ctx,()=>{const f=event.target,input={...ctx.student,title:f.elements.title.value,...(f.elements.type.value==='block'?{blockId:f.elements.blockId.value}:{url:f.elements.url.value})};const next=clone(data().resources),change=putResource(next,input,ctx.original,crypto.randomUUID());ensure().resources=next;undo('Материал ученика изменён',ctx,()=>undoResource(ensure().resources,change));save();get('workCoachResourceDialog').close();refresh();},'workCoachResourceError');}
  function deleteResource(resource){const observed=owner(),next=clone(data().resources),change=removeResource(next,resource);ensure().resources=next;undo('Материал ученика удалён',observed,()=>undoResource(ensure().resources,change));save();refresh();}
  function openReview(id){const entry=schedule().findOccurrence(entries(),id);if(!entry||entry.kind!=='work')return false;reviewContext={...owner(),original:clone(entry)};const f=get('workCoachReviewForm'),review=reviewOf(entries(),entry);f.reset();f.elements.doneText.value=review?.doneText||'';f.elements.nextStep.value=review?.nextStep||'';f.elements.status.value=entry.status==='scheduled'?'done':entry.status;f.elements.actualMinutes.value=entry.actualMinutes??'';get('workCoachReviewTitle').textContent='Итог · '+entry.title;get('workCoachReviewDate').textContent=entry.date+' · '+schedule().time(entry.startMinute)+(entry.seriesId?' · только это вхождение':'');get('workCoachReviewError').textContent='';show(get('workCoachReviewDialog'));return true;}
  function saveReview(event){event.preventDefault();const ctx=reviewContext;if(!ctx)return;guard(ctx,()=>{const f=event.target,actual=f.elements.actualMinutes.value===''?null:Number(f.elements.actualMinutes.value);if(f.elements.actualMinutes.validity.badInput)fail('Проверь фактическое время.');const next=clone(entries()),change=applyReview(next,ctx.original,{doneText:f.elements.doneText.value,nextStep:f.elements.nextStep.value,status:f.elements.status.value,actualMinutes:actual});state.scheduleEntries=next;undo('Итог урока изменён',ctx,()=>schedule().undo(entries(),change));save();get('workCoachReviewDialog').close();refresh();},'workCoachReviewError');}
  function slotsInput(){const f=get('workCoachSlotsForm');return {from:f.elements.from.value,dayCount:Number(f.elements.dayCount.value),durationMinutes:Number(f.elements.duration.value),days:[...f.querySelectorAll('[name="day"]:checked')].map(n=>Number(n.value)),startMinute:schedule().minutes(f.elements.start.value),endMinute:schedule().minutes(f.elements.end.value,true),bufferMinutes:Number(f.elements.buffer.value)};}
  function openSlots(){slotsContext={...owner(),availability:clone(data().availability||null)};const f=get('workCoachSlotsForm'),hours=data().availability||{days:[1,2,3,4,5],startMinute:540,endMinute:1200,bufferMinutes:0};f.reset();f.elements.from.value=today();f.elements.start.value=schedule().time(hours.startMinute);f.elements.end.value=schedule().time(hours.endMinute);f.elements.buffer.value=hours.bufferMinutes;f.querySelectorAll('[name="day"]').forEach(n=>n.checked=hours.days.includes(Number(n.value)));get('workCoachSlotsResults').replaceChildren();get('workCoachSlotsError').textContent='';show(get('workCoachSlotsDialog'));}
  function findSlots(event){event.preventDefault();const ctx=slotsContext;if(!ctx)return;guard(ctx,()=>{const input=slotsInput(),slots=freeSlots(entries(),input),host=get('workCoachSlotsResults');host.replaceChildren(el('p',slots.length?'Найдено вариантов: '+slots.length+'. Выбор откроет новое событие без сохранения.':'Подходящих окон нет. Измени период, часы или длительность.','small'));const token=JSON.stringify(entries());for(const slot of slots.slice(0,100)){const b=button(slot.date.split('-').reverse().join('.')+' · '+schedule().time(slot.startMinute)+'–'+schedule().time(slot.endMinute),()=>{if(JSON.stringify(entries())!==token)fail('Расписание изменилось. Найди свободное время заново.');get('workCoachSlotsDialog').close();root.PlannerSpaces?.open('work','plannerScheduleHost');openPlannerScheduleEntry(null,slot.date,slot.startMinute);const form=get('plannerScheduleForm');form.elements.duration.value=slot.durationMinutes;form.elements.kind.value='work';root.scheduleStudentEditorWrite?.(form,{kind:'work',...(student||{})});scheduleEditorEnd();scheduleEditorMetadata();});host.append(b);}if(slots.length>100)host.append(el('p','Показаны первые 100 вариантов. Уменьши период для точного выбора.','small'));},'workCoachSlotsError');}
  function saveHours(){const ctx=slotsContext;if(!ctx)return;guard(ctx,()=>{const value=availability(slotsInput());if(!same(data().availability,ctx.availability))fail('Рабочие часы уже изменились. Открой поиск заново.');const previous=clone(data().availability||null);ensure().availability=clone(value);undo('Рабочие часы изменены',ctx,()=>{if(!same(data().availability,value))fail('Рабочие часы уже изменились.');if(previous)ensure().availability=clone(previous);else delete ensure().availability;});ctx.availability=clone(value);save();get('workCoachSlotsError').textContent='Рабочие часы сохранены.';},'workCoachSlotsError');}
  function makeDialog(id,html){const d=el('dialog',null,'week-dialog work-coach-dialog');d.id=id;d.innerHTML=html;const h=d.querySelector('h2');if(h){h.id||=id+'Title';d.setAttribute('aria-labelledby',h.id);}d.querySelectorAll('[data-work-coach-close]').forEach(b=>b.onclick=()=>d.close());document.body.append(d);return d;}
  function openBalance(source,id){
    if (source!=='journal') return openStudent(source,id);
    const observed=owner(),match=()=>catalog().some(r=>r.source===source&&r.id===id);
    if (!match()) return false;
    root.PlannerFinanceWorkspace?.open('students');
    const rows=get('studentBalanceRows');if (!rows) return false;
    let activeRow=null;
    const reveal=()=>{
      if(!current(observed)||!match())return;
      const index=readStudentBalanceLinks().findIndex(r=>r.id===id);
      const row=rows.querySelector('[data-student-rename="'+index+'"]')?.closest('tr');
      if (!row||row===activeRow)return;
      activeRow=row;row.tabIndex=-1;row.focus({preventScroll:true});row.scrollIntoView?.({block:'center'});
    };
    // A journal refresh replaces the entire table body after opening.
    const watch=new MutationObserver(reveal);watch.observe(rows,{childList:true});
    const stop=()=>{watch.disconnect();rows.closest('dialog')?.removeEventListener('close',stop);};
    rows.closest('dialog')?.addEventListener('close',stop);
    setTimeout(stop,4000);reveal();return true;
  }
  function balanceLabel(id){
    if (!catalog().some(r=>r.source==='journal'&&r.id===id)) return '';
    const row=studentBalanceRows.find(r=>r.id===id);
    if (!row?.student||row.failed) return 'Баланс ученика';
    const period=monthlyFocusPeriod(),count=journalLessonsRemaining(row.student.months,period.key);
    return count===null?'Баланс ученика':'Осталось занятий · '+count+' · '+period.label;
  }
  function quickActions(original,editor){
    const observed=owner(),S=schedule(),dialog=get('plannerScheduleEditorDialog');
    const panel=el('section'),content=el('div'),warning=el('p','','small');
    panel.id='plannerScheduleQuick';content.className='lesson-quick-actions';
    warning.id='lessonQuickWarning';warning.setAttribute('role','status');
    function control(text,action,style='btn secondary') {
      const b=el('button',text,style);b.type='button';
      b.onclick=()=>guard(observed,()=>{
        if(!panel.isConnected||!dialog.open||plannerScheduleEditor!==editor) return;
        warning.textContent='';S.fresh(entries(),original);action();
      },'lessonQuickWarning');return b;
    }
    const stamp=e=>scheduleDateLabel(e.date)+' · '+S.time(e.startMinute)+'–'+S.time(e.startMinute+e.durationMinutes);
    const lesson=original.kind==='work';
    const heading=el('div',null,'row-between'),title=el('h2',original.title);
    title.id='lessonQuickTitle';heading.append(title,control('Закрыть',()=>dialog.close(),'btn ghost'));
    panel.append(heading,el('p',stamp(original)+(original.seriesId?' · один повтор':''),'small'),content,warning);
    function full(){
      dialog.removeAttribute('data-quick');panel.remove();dialog.scrollTop=0;get('plannerScheduleForm').elements.title.focus();
    }
    function saveOne(patch,label){
      const candidate={...original,...patch};
      if ((original.status==='cancelled'||patch.date) && S.overlaps(entries(),candidate,original.id).length)
        fail('Уже занято. Выбери другое время или проверь пересечение в редакторе.');
      scheduleSave(original,patch,editor.scope,label);dialog.close();
      if (patch.date && get('work')?.classList.contains('active')) scheduleNavigate(patch.date);
    }
    function suggestions(){
      const hours=data().availability||{days:[1,2,3,4,5],startMinute:540,endMinute:1200,bufferMinutes:10};
      const point=root.TodayScheduleCore?.dateParts()||{date:today(),minute:0};
      const choices=alternatives(entries(),original,hours,point.date,point.minute);
      const token=JSON.stringify([entries(),data().availability]);
      content.replaceChildren(el('strong',choices.length?'Свободное время':'Нет свободного окна на две недели'),el('p',original.durationMinutes+' мин · перерыв '+hours.bufferMinutes+' мин','small'));
      for (const slot of choices) content.append(control(stamp(slot),()=>{
        content.replaceChildren(el('strong',stamp(original)+' → '+stamp(slot)),el('p',original.seriesId?'Изменится одно занятие. Остальная серия останется на месте.':'Сохранится та же запись.','small'),
          control('Подтвердить перенос',()=>{
            if (token!==JSON.stringify([entries(),data().availability]))fail('Расписание изменилось. Подбери время заново.');
            saveOne({date:slot.date,startMinute:slot.startMinute,status:'scheduled'},'Время события изменено');
          },'btn'),control('Другое время',suggestions),control('Назад',actions,'btn ghost'));
      }));
      content.append(control('Выбрать вручную',full),control('Назад',actions,'btn ghost'));
    }
    function actions(){
      content.replaceChildren();
      if(original.status==='scheduled')content.append(control(lesson?'✓ Урок проведён':'✓ Выполнено',()=>saveOne({status:'done'},'Выполнение отмечено'),'btn'));
      else content.append(control('Вернуть в план',()=>saveOne({status:'scheduled'},'Событие возвращено в план'),'btn'));
      if(original.status!=='done')content.append(control('Перенести',suggestions));
      if(lesson)content.append(control('Итог урока',()=>{dialog.close();openReview(original.id);}));
      if(lesson&&reference(original)){
        const label=original.studentSource==='journal'&&balanceLabel(original.studentId);
        if(label)content.append(control(label,()=>{dialog.close();openBalance('journal',original.studentId);}));
        content.append(control('Карточка ученика',()=>{dialog.close();openStudent(original.studentSource,original.studentId);}));
      }
      content.append(control('Изменить или скопировать',full));
      if (original.status==='scheduled')content.append(control(lesson?'Отменить урок':'Отменить событие',()=>saveOne({status:'cancelled'},'Событие отменено'),'btn ghost lesson-cancel'));
    }
    actions();dialog.dataset.quick='true';dialog.prepend(panel);dialog.scrollTop=0;
    content.querySelector('button').focus({preventScroll:true});
  }
  function init(){
    if(ready||!get('work'))return;ready=true;const host=el('section',null,'card work-coach');host.id='workCoachHost';const pane=get('space-pane-work-materials')||get('work');pane.prepend(host);
    const status=el('p',null,'small');status.id='workCoachMessage';status.setAttribute('role','status');host.after(status);
    const resource=makeDialog('workCoachResourceDialog','<form id="workCoachResourceForm"><h2>Материал ученика</h2><label>Название<input name="title" maxlength="240" required></label><label>Тип<select name="type"><option value="url">Ссылка</option><option value="block">Общий блок</option></select></label><label>Ссылка<input name="url" type="url" maxlength="2048"></label><label>Блок<select name="blockId"></select></label><p id="workCoachResourceError" role="status" class="small"></p><div class="row-between"><button type="button" class="btn ghost" data-work-coach-close>Отмена</button><button type="submit" class="btn">Сохранить</button></div></form>');get('workCoachResourceForm').onsubmit=saveResource;get('workCoachResourceForm').elements.type.onchange=resourceMode;resource.addEventListener('close',()=>resourceContext=null);
    const review=makeDialog('workCoachReviewDialog','<form id="workCoachReviewForm"><h2 id="workCoachReviewTitle">Итог урока</h2><p id="workCoachReviewDate" class="small"></p><label>Статус<select name="status"><option value="done">Проведён</option><option value="scheduled">В планах</option><option value="cancelled">Отменён</option></select></label><label>Что сделали<textarea name="doneText" maxlength="5000" rows="4"></textarea></label><label>Следующий шаг<textarea name="nextStep" maxlength="2000" rows="2"></textarea></label><label>Фактическое время, минут<input name="actualMinutes" type="number" min="0" max="1440" step="1" placeholder="Не записано"></label><p class="small">Итог относится только к этому уроку. Балансы и оплаты автоматически не меняются.</p><p id="workCoachReviewError" role="status" class="small"></p><div class="row-between"><button type="button" class="btn ghost" data-work-coach-close>Отмена</button><button type="submit" class="btn">Сохранить итог</button></div></form>');get('workCoachReviewForm').onsubmit=saveReview;review.addEventListener('close',()=>reviewContext=null);
    const slots=makeDialog('workCoachSlotsDialog','<form id="workCoachSlotsForm"><h2>Свободное время</h2><div class="work-coach-fields"><label>Начиная с<input type="date" name="from" min="1900-01-01" max="9998-12-31" required></label><label>Дней вперёд<input type="number" name="dayCount" min="1" max="31" value="7" required></label><label>Длительность, минут<input type="number" name="duration" min="5" max="1440" value="60" required></label><label>Начало рабочего дня<input type="time" name="start" required></label><label>Конец рабочего дня<input type="text" name="end" inputmode="numeric" placeholder="18:00 или 24:00" required></label><label>Перерыв вокруг событий, минут<input type="number" name="buffer" min="0" max="180" value="0" required></label></div><fieldset id="workCoachWeekdays"><legend>Рабочие дни</legend></fieldset><p class="small">Учитываются все события, повторы и отдельные переносы. Отменённые уроки не занимают время. Ничего не перемещается автоматически.</p><p id="workCoachSlotsError" role="status" class="small"></p><div class="work-panel-actions"><button type="button" class="btn ghost" data-work-coach-close>Закрыть</button><button type="button" id="workCoachSaveHours" class="btn secondary">Сохранить рабочие часы</button><button type="submit" class="btn">Найти окна</button></div></form><div id="workCoachSlotsResults" class="work-coach-slots"></div>');for(const [i,label]of [[1,'Пн'],[2,'Вт'],[3,'Ср'],[4,'Чт'],[5,'Пт'],[6,'Сб'],[0,'Вс']]){const n=el('label',label),check=el('input');check.type='checkbox';check.name='day';check.value=i;n.prepend(check);get('workCoachWeekdays').append(n);}get('workCoachSlotsForm').onsubmit=findSlots;get('workCoachSaveHours').onclick=saveHours;slots.addEventListener('close',()=>slotsContext=null);
    const editor=get('plannerScheduleForm'),tools=el('div',null,'work-panel-actions');tools.id='workCoachEditorActions';tools.hidden=true;const pupil=el('button','Карточка ученика','btn secondary');pupil.type='button';pupil.id='workCoachEditorStudent';pupil.onclick=()=>guard(editorOwner,()=>{const ref=root.scheduleStudentEditorRead?.(editor,{draft:true});if(ref&&reference(ref)){get('plannerScheduleEditorDialog').close();openStudent(ref.studentSource,ref.studentId);}},'plannerScheduleEditorError');const finish=el('button','Итог этого урока','btn secondary');finish.type='button';finish.id='workCoachEditorReview';finish.onclick=()=>guard(editorOwner,()=>{const edit=typeof plannerScheduleEditor!=='undefined'?plannerScheduleEditor:null;if(!edit?.original)return;const id=edit.occurrenceOriginal?.id||edit.original.id;get('plannerScheduleEditorDialog').close();openReview(id);},'plannerScheduleEditorError');tools.append(pupil,finish);editor?.append(tools);get('plannerScheduleEditorDialog').addEventListener('close',()=>editorOwner=null);
    const stamp=()=>JSON.stringify([...editor.elements].map(n=>[n.name,n.value,n.checked]));
    let pristine;
    tools.addEventListener('click',event=>{
      if (stamp()===pristine) return;
      event.stopImmediatePropagation();
      get('plannerScheduleEditorError').textContent='Сохрани изменения перед переходом. Черновик остался в форме.';
      get('plannerScheduleEditorError').scrollIntoView?.({block:'center'});
    },true);
    const previousOpen=openPlannerScheduleEntry;openPlannerScheduleEntry=function(){
      const result=previousOpen.apply(this,arguments),edit=plannerScheduleEditor,entry=edit?.occurrenceOriginal||edit?.original;
      editorOwner=owner();tools.hidden=!entry||entry.kind!=='work';finish.hidden=!entry;pupil.hidden=!entry?.studentId;pristine=stamp();
      if (entry&&arguments[3]==='quick')quickActions(entry,edit);
      return result;
    };
    const previousRender=renderAll;renderAll=function(){const result=previousRender.apply(this,arguments);render();return result;};
    document.addEventListener('planner:students-catalog-change',render);document.addEventListener('planner:scope-change',()=>{student=null;studentContext=null;resourceContext=null;reviewContext=null;slotsContext=null;historyMonth='';for(const id of ['workCoachResourceDialog','workCoachReviewDialog','workCoachSlotsDialog'])get(id).close();render();});render();
  }
  root.PlannerWorkCoach={openStudent,openBalance,openReview,openSlots,render};root.initPlannerWorkCoach=init;
})(typeof globalThis!=='undefined'?globalThis:this);
