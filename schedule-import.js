/* Magic Planner build: 31 */
/* Generic private-file import. No personal roster is embedded in this module. */
(function(root){
  'use strict';
  const FORMAT='magic-planner-schedule',VERSION=1,MAX_BYTES=4000000;
  const clone=value=>JSON.parse(JSON.stringify(value));
  const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
  const safeId=value=>typeof value==='string'&&value.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(value)&&!['constructor','prototype','__proto__'].includes(value);
  function scheduler(){
    if(typeof PlannerScheduleCore!=='undefined')return PlannerScheduleCore;
    if(root.PlannerScheduleCore)return root.PlannerScheduleCore;
    if(typeof require==='function')return require('./schedule.js');
    throw new Error('Расписание ещё загружается.');
  }
  function parseText(text,core=scheduler()){
    if(typeof text!=='string'||text.length>MAX_BYTES)throw new Error('Файл расписания слишком большой. Максимум — 4 МБ.');
    let data;try{data=JSON.parse(text)}catch{throw new Error('Файл не является корректным JSON.');}
    if(!plain(data)||data.format!==FORMAT||data.version!==VERSION)throw new Error('Это не поддерживаемый файл расписания.');
    if(!safeId(data.sourceId))throw new Error('В файле нет стабильного идентификатора источника.');
    if(!core.validDate(data.startWeek)||core.monday(data.startWeek)!==data.startWeek)throw new Error('Начальная неделя должна начинаться с понедельника.');
    if(data.group!=null&&(typeof data.group!=='string'||data.group.length>240))throw new Error('Название группы слишком длинное или имеет неверный тип.');
    if(!Array.isArray(data.items)||data.items.length>2000)throw new Error('В файле должно быть не более 2000 записей расписания.');
    const errors=[],items=[],keys=new Set();
    data.items.forEach((row,index)=>{
      try{
        if(!plain(row)||!safeId(row.key))throw new Error('Нужен стабильный идентификатор записи.');
        if(keys.has(row.key))throw new Error('Идентификатор записи повторяется.');keys.add(row.key);
        if(!Number.isInteger(row.weekday)||row.weekday<0||row.weekday>6)throw new Error('День недели должен быть числом от 0 до 6.');
        if(typeof row.title!=='string'||row.notes!=null&&typeof row.notes!=='string'||!Number.isInteger(row.startMinute)||!Number.isInteger(row.durationMinutes))throw new Error('Проверь название, время и длительность записи.');
        const recurrence=row.recurrence??'weekly';
        if(!['none','weekly'].includes(recurrence))throw new Error('Повторение должно быть none или weekly.');
        const input=core.values({title:row.title,date:core.addDays(data.startWeek,row.weekday),startMinute:row.startMinute,durationMinutes:row.durationMinutes,notes:row.notes||'',status:row.status||'scheduled',kind:row.kind||'work',color:row.color||'accent',recurrence});
        if(input.recurrence!==recurrence)throw new Error('Эта версия расписания ещё не поддерживает выбранное повторение.');
        items.push({key:row.key,input});
      }catch(error){errors.push({index:index+1,message:error.message||'Некорректная запись.'});}
    });
    return {format:FORMAT,version:VERSION,sourceId:data.sourceId,startWeek:data.startWeek,group:data.group||'',items,total:data.items.length,errors};
  }
  function identity(entry){return typeof entry?.importSource==='string'&&typeof entry?.importKey==='string'?JSON.stringify([entry.importSource,entry.importKey]):null;}
  const token=entries=>JSON.stringify(entries);
  function plan(entries,data,core=scheduler()){
    if(!Array.isArray(entries))throw new Error('Не удалось прочитать текущее расписание.');
    if(data.errors?.length)throw new Error('Сначала исправь ошибки в файле расписания.');
    const existing=new Set(entries.map(identity).filter(Boolean)),added=[],skipped=[];
    for(const item of data.items){
      const key=JSON.stringify([data.sourceId,item.key]);
      if(existing.has(key)){skipped.push(item.key);continue;}
      existing.add(key);added.push({key:item.key,input:clone(item.input)});
    }
    if(entries.length+added.length>10000)throw new Error('После импорта в расписании будет больше 10 000 событий.');
    const occupied=new Set(entries.map(entry=>entry.id));
    const previews=added.map((item,index)=>{let id='schedule-import-preview-'+index;while(occupied.has(id))id+='x';occupied.add(id);return {id,...item.input,revision:0};});
    const projected=typeof core.project==='function'?core.project([...entries,...previews],core.weekDates(data.startWeek)):[...entries,...previews];
    const newIds=new Set(previews.map(entry=>entry.id)),warnings=[],seen=new Set();
    const baseId=entry=>entry.seriesId||entry.id;
    for(const candidate of projected.filter(entry=>newIds.has(baseId(entry))))for(const overlap of core.overlaps(projected,candidate,candidate.id)){
      const key=JSON.stringify([candidate.date,...[baseId(candidate),baseId(overlap)].sort()]);if(seen.has(key))continue;seen.add(key);
      if(warnings.length<100)warnings.push({date:candidate.date,left:candidate.title,right:overlap.title,startMinute:Math.max(candidate.startMinute,overlap.startMinute),endMinute:Math.min(candidate.startMinute+candidate.durationMinutes,overlap.startMinute+overlap.durationMinutes)});
    }
    return {added,skipped,warnings,token:token(entries)};
  }
  function append(entries,data,expectedToken,core=scheduler(),now=new Date().toISOString()){
    if(token(entries)!==expectedToken)throw new Error('Расписание изменилось. Обнови предпросмотр перед добавлением.');
    const prepared=plan(entries,data,core),next=entries.slice(),added=[];
    for(const item of prepared.added){
      const change=core.create(next,item.input,now),entry=next.find(entry=>entry.id===change.after.id);
      Object.assign(entry,{importSource:data.sourceId,importKey:item.key,importStartWeek:data.startWeek});
      if(data.group)entry.importGroup=data.group;
      added.push(clone(entry));
    }
    return {entries:next,added,skipped:prepared.skipped,warnings:prepared.warnings};
  }
  function undo(entries,added,core=scheduler()){
    const ids=new Set(added.map(entry=>entry.id));
    for(const snapshot of added){const current=entries.find(entry=>entry.id===snapshot.id);if(!current||!core.equal(current,snapshot))throw new Error('Добавленная запись уже изменена или удалена. Импорт нельзя отменить целиком.');}
    return entries.filter(entry=>!ids.has(entry.id));
  }
  const Core={FORMAT,VERSION,MAX_BYTES,parseText,identity,token,plan,append,undo};
  root.PlannerScheduleImportCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;

  let ready=false,job=0,preview=null,applyingContext=null;
  const element=id=>document.getElementById(id);
  const scope=()=>typeof scheduleScope==='function'?scheduleScope():root.MagicPlannerPersistence?.getScope()||'local';
  const entries=()=>Array.isArray(state.scheduleEntries)?state.scheduleEntries:[];
  const status=text=>{element('plannerScheduleImportStatus').textContent=text;};
  function guard(context){if(!context||context.owner!==state||context.scope!==scope())throw new Error('Аккаунт или данные изменились. Выбери файл расписания заново.');}
  function drawPreview(context){
    guard(context);const data=context.data;
    element('plannerScheduleImportGroup').textContent=data.group||'Расписание';
    element('plannerScheduleImportWeek').textContent='Начальная неделя: '+data.startWeek.split('-').reverse().join('.');
    const errors=element('plannerScheduleImportErrors');errors.replaceChildren();
    data.errors.forEach(error=>{const row=document.createElement('li');row.textContent='Строка '+error.index+': '+error.message;errors.append(row);});
    let prepared=null;
    if(!data.errors.length)try{prepared=plan(entries(),data)}catch(error){const row=document.createElement('li');row.textContent=error.message;errors.append(row);}
    context.prepared=prepared;
    element('plannerScheduleImportCount').textContent='В файле: '+data.total+' · готово к добавлению: '+(prepared?.added.length||0)+' · уже есть: '+(prepared?.skipped.length||0);
    const warnings=element('plannerScheduleImportWarnings');warnings.replaceChildren();
    for(const warning of prepared?.warnings||[]){const row=document.createElement('li');row.textContent=warning.date.split('-').reverse().join('.')+', '+scheduler().time(warning.startMinute)+'–'+scheduler().time(warning.endMinute)+': '+warning.left+' / '+warning.right;warnings.append(row);}
    element('plannerScheduleImportWarningPanel').hidden=!(prepared?.warnings.length);
    const rows=element('plannerScheduleImportPreviewRows');rows.replaceChildren();
    const days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
    for(const item of data.items){const tr=document.createElement('tr');for(const text of [days[(new Date(item.input.date+'T12:00:00Z').getUTCDay()+6)%7],scheduler().time(item.input.startMinute)+'–'+scheduler().time(item.input.startMinute+item.input.durationMinutes),item.input.title,item.input.recurrence==='weekly'?'Каждую неделю':'Один раз']){const td=document.createElement('td');td.textContent=text;tr.append(td);}rows.append(tr);}
    element('plannerScheduleImportApply').textContent='Добавить ('+(prepared?.added.length||0)+')';
    element('plannerScheduleImportApply').disabled=!prepared?.added.length||applyingContext===context;
    element('plannerScheduleImportRefresh').disabled=applyingContext===context;
    element('plannerScheduleImportPreviewStatus').textContent=data.errors.length?'Файл содержит ошибки. Ничего не добавлено.':prepared&&!prepared.added.length?'Все записи этого источника уже есть в расписании.':'';
  }
  async function readFile(file){
    if(typeof file.text==='function')return file.text();
    return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Не удалось прочитать файл.'));reader.readAsText(file);});
  }
  async function chooseFile(event){
    event.stopPropagation();const file=event.target.files?.[0];if(!file)return;
    const dialog=element('plannerScheduleImportDialog');if(dialog.open)dialog.close();
    const observed={job:++job,owner:state,scope:scope()};preview=null;status('Читаю файл расписания…');
    try{
      if(file.size>MAX_BYTES)throw new Error('Файл расписания слишком большой. Максимум — 4 МБ.');
      const text=await readFile(file);if(observed.job!==job)return;guard(observed);
      const context={...observed,data:parseText(text)};preview=context;drawPreview(context);
      dialog.showModal();status('Проверь предпросмотр и нажми «Добавить».');
    }catch(error){if(observed.job===job&&observed.owner===state&&observed.scope===scope())status(error.message||'Не удалось прочитать файл.');}
    finally{if(observed.job===job)event.target.value='';}
  }
  async function applyPreview(){
    const context=preview;
    if(applyingContext)return;
    try{
      guard(context);if(!context.prepared?.added.length)throw new Error('Нет новых записей для добавления.');
      const expectedToken=context.prepared.token;
      if(token(entries())!==expectedToken)throw new Error('Расписание изменилось. Обнови предпросмотр перед добавлением.');
      applyingContext=context;element('plannerScheduleImportApply').disabled=true;element('plannerScheduleImportRefresh').disabled=true;
      if(root.MagicPlannerPersistence?.checkpoint){
        element('plannerScheduleImportPreviewStatus').textContent='Создаю защитную копию…';
        await root.MagicPlannerPersistence.checkpoint('Перед импортом расписания',clone(state),context.scope);
      }
      guard(context);if(preview!==context)throw new Error('Импорт отменён. Выбери файл расписания заново.');
      const result=append(entries(),context.data,expectedToken);guard(context);
      state.scheduleEntries=result.entries;
      if(typeof undoStack!=='undefined'){
        const owner=state,observed=scope(),snapshots=clone(result.added);
        undoStack.push({label:'Расписание импортировано',restore:()=>{
          try{if(owner!==state||observed!==scope())throw new Error('Аккаунт или данные изменились. Открой нужную копию для отмены.');state.scheduleEntries=undo(entries(),snapshots);if(typeof scheduleRenderAll==='function')scheduleRenderAll();else if(typeof renderAll==='function')renderAll();return {ok:true};}catch(error){return {ok:false,message:error.message};}
        }});if(undoStack.length>20)undoStack.shift();if(typeof updateUndoBar==='function')updateUndoBar();
      }
      const saved=save();element('plannerScheduleImportDialog').close();preview=null;
      if(typeof scheduleNavigate==='function')scheduleNavigate(context.data.startWeek);
      if(typeof scheduleRenderAll==='function')scheduleRenderAll();else if(typeof renderAll==='function')renderAll();
      status('Добавлено записей: '+result.added.length+(saved===false?'. Проверь статус сохранения на устройстве.':'.'));
    }catch(error){if(context===preview)element('plannerScheduleImportPreviewStatus').textContent=error.message||'Не удалось добавить расписание.';}
    finally{if(applyingContext===context)applyingContext=null;if(context===preview){element('plannerScheduleImportApply').disabled=!context?.prepared?.added.length;element('plannerScheduleImportRefresh').disabled=false;}}
  }
  function initPlannerScheduleImport(){
    if(ready)return;
    const settings=document.querySelector('#plannerScheduleHost .planner-schedule-settings');if(!settings)return;
    ready=true;
    const controls=document.createElement('div');controls.id='plannerScheduleImportControls';controls.className='planner-schedule-import';
    const label=document.createElement('label');label.htmlFor='plannerScheduleImportFile';label.textContent='Импорт расписания';
    const input=document.createElement('input');input.id='plannerScheduleImportFile';input.type='file';input.accept='.json,application/json';input.onchange=chooseFile;label.append(input);
    const info=document.createElement('p');info.className='small';info.textContent='Добавляет записи из JSON в эту копию планнера. Повторный импорт того же источника не создаёт дубликаты.';
    const message=document.createElement('p');message.id='plannerScheduleImportStatus';message.className='small';message.setAttribute('role','status');message.setAttribute('aria-live','polite');
    controls.append(label,info,message);settings.append(controls);
    const dialog=document.createElement('dialog');dialog.id='plannerScheduleImportDialog';dialog.className='week-dialog planner-schedule-import-dialog';
    dialog.innerHTML='<div class="row-between"><h2>Импорт расписания</h2><button class="btn ghost" type="button" data-schedule-import-close aria-label="Закрыть импорт">×</button></div><h3 id="plannerScheduleImportGroup"></h3><p id="plannerScheduleImportWeek" class="small"></p><p id="plannerScheduleImportCount"></p><ul id="plannerScheduleImportErrors" class="planner-schedule-import-errors"></ul><details id="plannerScheduleImportWarningPanel" hidden open><summary>Пересечения в начальной неделе</summary><p class="small">Проверь пересечения. Если они запланированы, записи можно добавить вместе.</p><ul id="plannerScheduleImportWarnings"></ul></details><div class="planner-schedule-import-preview"><table><thead><tr><th>День</th><th>Время</th><th>Название</th><th>Повторение</th></tr></thead><tbody id="plannerScheduleImportPreviewRows"></tbody></table></div><p id="plannerScheduleImportPreviewStatus" class="small" role="status" aria-live="polite"></p><div class="week-transfer-actions"><button class="btn ghost" type="button" data-schedule-import-close>Отмена</button><button id="plannerScheduleImportRefresh" class="btn secondary" type="button">Обновить предпросмотр</button><button id="plannerScheduleImportApply" class="btn" type="button">Добавить (0)</button></div>';
    document.body.append(dialog);dialog.querySelectorAll('[data-schedule-import-close]').forEach(button=>button.onclick=()=>dialog.close());
    dialog.addEventListener('close',()=>{
      // A cancelled checkpoint may still finish later. Release its UI lease now;
      // its captured preview identity prevents that obsolete operation committing.
      // Ignore an older queued close event if a newer preview is already open.
      if(dialog.open)return;
      preview=null;applyingContext=null;job++;
      element('plannerScheduleImportApply').disabled=true;element('plannerScheduleImportRefresh').disabled=false;
    });
    element('plannerScheduleImportApply').onclick=applyPreview;
    element('plannerScheduleImportRefresh').onclick=()=>{try{guard(preview);drawPreview(preview);}catch(error){element('plannerScheduleImportPreviewStatus').textContent=error.message;}};
    document.addEventListener('planner:scope-change',()=>{
      preview=null;applyingContext=null;job++;if(dialog.open)dialog.close();input.value='';status('');
      ['plannerScheduleImportGroup','plannerScheduleImportWeek','plannerScheduleImportCount','plannerScheduleImportErrors','plannerScheduleImportWarnings','plannerScheduleImportPreviewRows','plannerScheduleImportPreviewStatus'].forEach(id=>element(id).replaceChildren());
    });
  }
  root.initPlannerScheduleImport=initPlannerScheduleImport;
})(typeof globalThis!=='undefined'?globalThis:this);
