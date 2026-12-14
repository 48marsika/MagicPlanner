/* Magic Planner build: 59 */
/* Pet dates have one canonical record, read by both the pet card and Today. */
(function(root){
 'use strict';
 const LEGACY='legacy-visit',kinds=['visit','vaccine','food','other'],labels={visit:'Ветеринар',vaccine:'Прививка',food:'Корм',other:'Своя запись'};
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),copy=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
 const fail=m=>{throw new Error(m);},safeId=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/.test(v)&&!['__proto__','prototype','constructor'].includes(v);
 function validDate(v){if(typeof v!=='string'||!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(v)||v<'1900-01-01'||v>'9998-12-31')return false;const d=new Date(v+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
 const normalized=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ru');
 function jsonSafe(v,depth=0){if(depth>12)fail('Слишком сложная запись питомца.');if(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&v.length<=20000)return;if(Array.isArray(v)&&v.length<=1000){for(const x of v)jsonSafe(x,depth+1);return;}if(!plain(v)||Object.keys(v).some(k=>['__proto__','constructor','prototype'].includes(k)))fail('Некорректная запись питомца.');for(const x of Object.values(v))jsonSafe(x,depth+1);}
 function entry(pet,id){
  if(id===LEGACY)return validDate(pet.visit)?{id:LEGACY,title:pet.visitTitle||'Ветеринар',date:pet.visit,kind:'visit',done:pet.visitCompletedDate===pet.visit,legacy:true}:null;
  const found=(Array.isArray(pet.careDates)?pet.careDates:[]).filter(r=>r.id===id);if(found.length!==1)return null;const r=found[0];return {id:r.id,title:r.title,date:r.date,kind:r.kind,done:r.done,legacy:false};
 }
 function petEntries(pet,{includeDone=false}={}){const rows=[];const visit=entry(pet,LEGACY);if(visit)rows.push(visit);for(const r of Array.isArray(pet.careDates)?pet.careDates:[]){const e=entry(pet,r.id);if(e)rows.push(e);}return rows.filter(r=>includeDone||!r.done).sort((a,b)=>Number(a.done)-Number(b.done)||a.date.localeCompare(b.date)||a.title.localeCompare(b.title,'ru'));}
 const duplicateKey=r=>r.date+'\n'+r.kind+'\n'+(r.kind==='visit'?'':normalized(r.title));
 function validatePet(pet){
  if(pet.visitTitle!==undefined&&(typeof pet.visitTitle!=='string'||!pet.visitTitle.trim()||pet.visitTitle.length>240))fail('Проверь название визита.');
  if(pet.visitCompletedDate!==undefined&&!validDate(pet.visitCompletedDate))fail('Некорректная отметка выполненного визита.');
  if(pet.careDates===undefined)return pet;
  if(!Array.isArray(pet.careDates)||pet.careDates.length>300)fail('У питомца допустимо до 300 своих дат.');
  const ids=new Set(),dupes=new Set();const visit=entry(pet,LEGACY);if(visit)dupes.add(duplicateKey(visit));
  for(const r of pet.careDates){if(!plain(r)||!safeId(r.id)||r.id===LEGACY||ids.has(r.id)||typeof r.title!=='string'||!r.title.trim()||r.title.length>240||!validDate(r.date)||!kinds.includes(r.kind)||typeof r.done!=='boolean')fail('Проверь название, дату и тип записи питомца.');jsonSafe(r);ids.add(r.id);const key=duplicateKey(r);if(dupes.has(key))fail('Такая дата у этого питомца уже есть. Открой существующую запись.');dupes.add(key);}
  if(JSON.stringify(pet.careDates).length>300000)fail('Записи питомца слишком большие.');return pet;
 }
 function validateState(snapshot){for(const pet of Array.isArray(snapshot?.notebookAdditions?.pets)?snapshot.notebookAdditions.pets:[])if(pet&&(pet.careDates!==undefined||pet.visitCompletedDate!==undefined||pet.visitTitle!==undefined))validatePet(pet);return snapshot;}
 function entries(snapshot,{petId,includeDone=false}={}){return (Array.isArray(snapshot?.notebookAdditions?.pets)?snapshot.notebookAdditions.pets:[]).filter(p=>safeId(p?.id)&&(!petId||p.id===petId)).flatMap(p=>petEntries(p,{includeDone}).map(r=>({...r,petId:p.id,petName:p.name||'Питомец'}))).sort((a,b)=>Number(a.done)-Number(b.done)||a.date.localeCompare(b.date)||a.petName.localeCompare(b.petName,'ru'));}
 function requireEntry(pet,id,expected){const live=entry(pet,id);if(!live)fail('Эта дата удалена или изменена. Открой окно заново.');if(expected!==undefined&&!same(live,expected))fail('Дата уже изменена. Открой запись заново.');return live;}
 const presence=(o,k)=>own(o,k)?{exists:true,value:copy(o[k])}:{exists:false};
 function fieldChanges(before,after,keys){return Object.fromEntries(keys.filter(k=>!same(presence(before,k),presence(after,k))).map(k=>[k,{before:presence(before,k),after:presence(after,k)}]));}
 function transaction(pet,operation){const draft=copy(pet),result=operation(draft);validatePet(draft);for(const k of ['visit','visitTitle','visitCompletedDate','careDates']){if(own(draft,k))pet[k]=draft[k];else delete pet[k];}return result;}
 function validateValues(values){if(!plain(values)||typeof values.title!=='string'||!values.title.trim()||values.title.trim().length>240||!validDate(values.date)||!kinds.includes(values.kind)||typeof values.done!=='boolean')fail('Заполни название, дату и тип записи.');return {...values,title:values.title.trim()};}
 function add(pet,values,idFactory=()=>root.crypto.randomUUID()){
  const v=validateValues(values);return transaction(pet,d=>{
   if(petEntries(d,{includeDone:true}).some(r=>duplicateKey(r)===duplicateKey(v)))fail('Такая дата у этого питомца уже есть. Открой существующую запись.');
   if(v.kind==='visit'&&!d.visit){const before=copy(d);d.visit=v.date;d.visitTitle=v.title;if(v.done)d.visitCompletedDate=v.date;else delete d.visitCompletedDate;return {id:LEGACY,legacy:true,fields:fieldChanges(before,d,['visit','visitTitle','visitCompletedDate']),anchorDate:v.date};}
   const id=idFactory();if(!safeId(id)||id===LEGACY||(d.careDates||[]).some(r=>r.id===id))fail('Не удалось создать уникальную запись.');const record={id,title:v.title,date:v.date,kind:v.kind,done:v.done},createdList=!own(d,'careDates');d.careDates??=[];d.careDates.push(record);return {id,legacy:false,before:null,after:copy(record),index:d.careDates.length-1,createdList};
  });
 }
 function edit(pet,id,values,expected){const v=validateValues(values);requireEntry(pet,id,expected);return transaction(pet,d=>{
  const before=entry(d,id);if(id===LEGACY){if(v.kind!=='visit')fail('Тип прежнего визита остаётся «Ветеринар».');const original=copy(d);d.visit=v.date;d.visitTitle=v.title;if(v.done)d.visitCompletedDate=v.date;else delete d.visitCompletedDate;return {id,legacy:true,fields:fieldChanges(original,d,['visit','visitTitle','visitCompletedDate']),anchorDate:v.date};}
  const index=d.careDates.findIndex(r=>r.id===id),raw=copy(d.careDates[index]);Object.assign(d.careDates[index],{title:v.title,date:v.date,kind:v.kind,done:v.done});return {id,legacy:false,before:raw,after:copy(d.careDates[index]),fields:fieldChanges(raw,d.careDates[index],['title','date','kind','done']),anchorDate:v.date,index};
 });}
 function complete(pet,id,done,expected){if(typeof done!=='boolean')fail('Проверь отметку выполнения.');const r=requireEntry(pet,id,expected);return edit(pet,id,{...r,done},r);}
 function remove(pet,id,expected){const r=requireEntry(pet,id,expected);return transaction(pet,d=>{if(id===LEGACY){const before=copy(d);d.visit='';delete d.visitTitle;delete d.visitCompletedDate;return {id,legacy:true,fields:fieldChanges(before,d,['visit','visitTitle','visitCompletedDate']),anchorDate:''};}const index=d.careDates.findIndex(x=>x.id===id),raw=d.careDates.splice(index,1)[0];return {id,legacy:false,before:copy(raw),after:null,index};});}
 function restoreFields(target,fields){for(const [k,v]of Object.entries(fields)){if(!same(presence(target,k),v.after))fail('Это поле уже изменено. Отмена сохранит более поздние правки.');}for(const [k,v]of Object.entries(fields)){if(v.before.exists)target[k]=copy(v.before.value);else delete target[k];}}
 function restore(pet,receipt){return transaction(pet,d=>{
  if(receipt.legacy){if(d.visit!==receipt.anchorDate)fail('Дата визита уже изменена. Отмена сохранит её.');restoreFields(d,receipt.fields);return;}
  const list=d.careDates||[],index=list.findIndex(r=>r.id===receipt.id),live=index<0?null:list[index];
  if(receipt.before===null){if(!same(live,receipt.after))fail('Новая запись уже изменена. Отмена сохранит её.');list.splice(index,1);if(receipt.createdList&&!list.length)delete d.careDates;return;}
  if(receipt.after===null){if(live)fail('Эта запись уже восстановлена.');d.careDates??=[];d.careDates.splice(Math.min(receipt.index,d.careDates.length),0,copy(receipt.before));return;}
  if(!live||live.date!==receipt.anchorDate)fail('Дата уже изменена. Отмена сохранит её.');restoreFields(live,receipt.fields);
 });}
 const Core={LEGACY,kinds:kinds.slice(),labels:{...labels},safeId,validDate,validatePet,validateState,entry,petEntries,entries,add,edit,complete,remove,restore};root.PetCareCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
 if(typeof document==='undefined')return;
 const get=id=>document.getElementById(id),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;},scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
 const owner=()=>({state,scope:scope()}),current=c=>c&&c.state===state&&c.scope===scope();let ready=false,rendering=false,editor=null;
 const dateToday=()=>root.PlannerFocusHabitsCore?.dateInfo().date||localPlannerDate();
 const pets=()=>Array.isArray(state.notebookAdditions?.pets)?state.notebookAdditions.pets:[];
 function petById(id,snapshot=state){const found=(snapshot.notebookAdditions?.pets||[]).filter(p=>p.id===id);if(found.length!==1)fail('Питомец удалён или изменился. Открой окно заново.');return found[0];}
 function requireOwner(c){if(!current(c))fail('Аккаунт или данные изменились. Открой окно заново.');if(c.petId)petById(c.petId);}
 function status(message=''){const node=get('petCareStatus');if(node)node.textContent=message;if(get('petCareError'))get('petCareError').textContent=message;}
 function run(c,action){try{requireOwner(c);return action();}catch(e){status(e.message);if(typeof toast==='function')toast(e.message);return false;}}
 function button(text,action,c,cls='btn ghost'){const b=el('button',text,cls);b.type='button';b.onclick=()=>run(c,action);return b;}
 function write(c,action){requireOwner(c);const target=c.state,previous=target.notebookAdditions,had=own(target,'notebookAdditions'),next=copy(previous||{}),pet=petById(c.petId,{notebookAdditions:next});const result=action(pet);validateState({...target,notebookAdditions:next});root.PlannerPersistenceCore?.validateState({...target,notebookAdditions:next},defaults);requireOwner(c);target.notebookAdditions=next;try{if(save()===false)fail('Не удалось сохранить дату. Изменения не применены.');requireOwner(c);}catch(e){if(had)target.notebookAdditions=previous;else delete target.notebookAdditions;throw e;}renderAll();return result;}
 function remember(c,label,receipt){undoStack.push({label,restore:()=>{try{requireOwner(c);write(c,pet=>Core.restore(pet,receipt));return {ok:true};}catch(e){return {ok:false,message:e.message};}}});if(undoStack.length>20)undoStack.shift();updateUndoBar();}
 function commit(c,label,action){const receipt=write(c,action);remember(c,label,receipt);status('');return receipt;}
 const relative=date=>{const formatted=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:date.slice(0,4)!==dateToday().slice(0,4)?'numeric':undefined,timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));return date<dateToday()?formatted+' · дата прошла':date===dateToday()?'Сегодня':formatted;};
 function row(r,c,{showPet=false}={}){const li=el('li',null,'pet-care-row');li.dataset.petCareEntry=r.id;li.dataset.petCarePet=r.petId;li.dataset.overdue=String(r.date<dateToday()&&!r.done);const check=el('input');check.type='checkbox';check.checked=r.done;check.setAttribute('aria-label',(r.done?'Вернуть в планы: ':'Выполнено: ')+r.title+' — '+r.petName);const expected=Core.entry(petById(r.petId),r.id);check.onchange=()=>{const wanted=check.checked,result=run(c,()=>{commit(c,'Дата питомца отмечена',p=>Core.complete(p,r.id,wanted,expected));if(editor?.petId===r.petId)drawEditor(true);return true;});if(result===false)check.checked=expected.done;};const openButton=button((showPet?r.petName+' · ':'')+r.title,()=>open(r.petId,r.id),c,'pet-care-entry');openButton.setAttribute('aria-label','Редактировать '+r.title+' — '+r.petName);const time=el('time',r.done?'Выполнено · '+relative(r.date):relative(r.date),'pet-care-date');time.dateTime=r.date;time.title=r.date;li.append(check,openButton,time);return li;}
 function upcoming(host,entries,limit,showPet){
  const today=dateToday(),past=[],now=[],later=[];
  for(const entry of entries)(entry.date===today?now:entry.date<today?past:later).push(entry);
  function list(target,items){
    if(!items.length)return;
    const ul=el('ul',null,'pet-care-list');
    for(const r of items)ul.append(row(r,{...owner(),petId:r.petId},{showPet}));
    target.append(ul);
  }
  function fold(label,entries){
    if(!entries.length)return;
    const details=el('details');details.className='pet-care-fold';
    details.append(el('summary',label+' · '+entries.length));list(details,entries);host.append(details);
  }
  list(host,now);
  fold('Прошедшие даты',past.slice().reverse());
  const room=Math.max(0,limit-now.length);
  list(host,later.slice(0,room));fold('Дальше',later.slice(room));
 }
 function compact(host,petId){const c={...owner(),petId},all=Core.entries(state,{petId,includeDone:true}),rows=all.filter(r=>!r.done);host.replaceChildren();const head=el('div',null,'pet-care-heading');head.append(el('h3','Что скоро'),button('+ Дата',()=>open(petId),c,'btn secondary'));host.append(head);
  if(rows.length){
   const next=rows.find(r=>r.date>=dateToday())||rows[rows.length-1];
   const list=el('ul',null,'pet-care-list');list.append(row(next,c));host.append(list);
   if(rows.length>1){
    const rest=el('details',null,'pet-care-fold');
    const others=rows.filter(r=>r!==next),overdue=others.filter(r=>r.date<dateToday()).length;
    const title='Ещё · '+others.length+(overdue?' (прошло '+overdue+')':'');
    const items=el('ul',null,'pet-care-list');for(const r of others)items.append(row(r,c));
    rest.append(el('summary',title),items);host.append(rest);
   }
  }else host.append(el('p',all.length?'Всё выполнено':'Ближайших дат нет','pet-care-empty'));
  if(all.length>rows.length)host.append(button('Все даты',()=>open(petId),c,'btn ghost pet-all-dates'));}
 function mountPet(card,petId){if(!ready||!safeId(petId))return;let host=[...card.children].find(n=>n.classList.contains('pet-care-compact'));if(!host){host=el('section',null,'pet-care-compact');host.dataset.petCarePet=petId;if(card.classList.contains('pet-tile'))card.append(host);else card.prepend(host);}try{compact(host,petId);}catch(e){host.remove();}}
 function renderToday(){const schedule=get('plannerTodaySchedule');if(!schedule)return;let host=get('petCareToday');if(!host){host=el('section',null,'pet-care-today');host.id='petCareToday';host.setAttribute('aria-label','Что скоро у питомцев');schedule.after(host);}host.hidden=!pets().length;if(host.hidden)return;host.replaceChildren();const head=el('div',null,'pet-care-heading'),firstId=pets()[0].id;head.append(el('h3','Питомцы · что скоро'),button('+ Дата',()=>open(firstId),{...owner(),petId:firstId},'btn ghost'));host.append(head);const rows=Core.entries(state);if(rows.length){upcoming(host,rows,4,true);}else host.append(el('p','Ближайших дат нет.','pet-care-empty'));}
 function input(labelText,id,type,value){const label=el('label',labelText),field=el('input');field.id=id;field.name=id;field.type=type;field.value=value||'';label.append(field);return {label,field};}
 function drawEditor(force=false){if(!editor)return;if(!current(editor)){editor=null;root.OverviewFloatingWindows.close('petCare');return;}const source=get('petCareSource');if(!force&&source.contains(document.activeElement)&&document.activeElement?.matches('input,textarea,select'))return;const d=editor;let pet;try{pet=petById(d.petId);}catch{editor=null;root.OverviewFloatingWindows.close('petCare');return;}source.replaceChildren();const form=el('form');form.id='petCareForm';form.className='pet-care-form';const grid=el('div',null,'pet-care-fields'),petLabel=el('label','Питомец'),petSelect=el('select');petSelect.id='petCarePet';for(const p of pets())petSelect.add(new Option(p.name||'Питомец',p.id));petSelect.value=d.petId;petSelect.disabled=!!d.entryId;petLabel.append(petSelect);petSelect.onchange=()=>run(d,()=>{if(editor!==d)fail('Редактор уже заменён.');open(petSelect.value);});
  const initial=d.expected||{title:'',date:'',kind:'other',done:false},title=input('Название','petCareTitle','text',initial.title),date=input('Дата','petCareDate','date',initial.date),kindLabel=el('label','Тип'),kind=el('select');title.field.maxLength=240;title.field.required=true;date.field.required=true;date.field.min='1900-01-01';date.field.max='9998-12-31';kind.id='petCareKind';for(const k of kinds)kind.add(new Option(labels[k],k));kind.value=initial.kind;kind.disabled=d.entryId===LEGACY;kindLabel.append(kind);kind.onchange=()=>{if(!title.field.value.trim())title.field.value=labels[kind.value];};grid.append(petLabel,kindLabel,title.label,date.label);const doneLabel=el('label','Выполнено'),done=el('input');done.id='petCareDone';done.type='checkbox';done.checked=initial.done;doneLabel.prepend(done);doneLabel.className='pet-care-done';const error=el('p');error.id='petCareError';error.setAttribute('role','alert');const actions=el('div',null,'pet-care-actions'),saveButton=el('button',d.entryId?'Сохранить':'Добавить дату','btn');saveButton.type='submit';saveButton.id='petCareSave';const cancel=button('Отмена',()=>{if(editor!==d)fail('Редактор уже заменён.');root.OverviewFloatingWindows.close('petCare');},d,'btn secondary');cancel.id='petCareCancel';actions.append(saveButton,cancel);form.append(grid,doneLabel,error,actions);form.onsubmit=e=>{e.preventDefault();run(d,()=>{if(editor!==d)fail('Редактор уже заменён.');const values={title:title.field.value,date:date.field.value,kind:kind.value,done:done.checked};if(d.entryId)commit(d,'Дата питомца изменена',p=>Core.edit(p,d.entryId,values,d.expected));else commit(d,'Дата питомца добавлена',p=>Core.add(p,values));open(d.petId);});};source.append(form);
  const heading=el('div',null,'pet-care-heading');heading.append(el('h3','Все даты'),button('+ Новая дата',()=>open(d.petId),d,'btn ghost'));source.append(heading);const rows=Core.entries(state,{petId:d.petId,includeDone:true});if(!rows.length)source.append(el('p','Дат пока нет. Они появятся после добавления.','pet-care-empty'));else{const list=el('ul',null,'pet-care-list pet-care-all');for(const r of rows){const li=row(r,d),expected=Core.entry(pet,r.id),removeButton=button('Удалить',()=>{commit(d,'Дата питомца удалена',p=>Core.remove(p,r.id,expected));open(d.petId);},d,'btn ghost');removeButton.setAttribute('aria-label','Удалить '+r.title+' — '+r.petName);li.append(removeButton);list.append(li);}source.append(list);}
 }
 function open(petId,entryId=null){const c={...owner(),petId};requireOwner(c);const pet=petById(petId),expected=entryId?Core.entry(pet,entryId):null;if(entryId&&!expected)fail('Дата удалена. Открой окно заново.');editor={...c,entryId,expected:expected&&copy(expected)};root.OverviewFloatingWindows.setTitle('petCare','Что скоро · '+(pet.name||'Питомец'));drawEditor(true);return root.OverviewFloatingWindows.open('petCare');}
 function render(){if(!ready||rendering)return;rendering=true;try{renderToday();for(const host of document.querySelectorAll('.pet-care-compact[data-pet-care-pet]'))try{compact(host,host.dataset.petCarePet);}catch{host.remove();}if(root.OverviewFloatingWindows.isOpen('petCare'))drawEditor();}finally{rendering=false;}}
 function init(){if(ready)return;const source=el('div');source.id='petCareSource';source.hidden=true;document.body.append(source);const statusNode=el('p',null,'pet-care-status');statusNode.id='petCareStatus';statusNode.setAttribute('role','status');statusNode.setAttribute('aria-live','polite');document.body.append(statusNode);root.OverviewFloatingWindows.register('petCare',{title:'Что скоро',source:source.id,refresh:()=>drawEditor()});const oldRender=renderAll;renderAll=function(){const result=oldRender.apply(this,arguments);render();return result;};const oldOpen=openPlannerView;openPlannerView=function(){const result=oldOpen.apply(this,arguments);render();return result;};document.addEventListener('planner:scope-change',()=>{editor=null;root.OverviewFloatingWindows.close('petCare');status('');render();});ready=true;render();}
 root.PlannerPetCare={init,mountPet,render,open};root.initPlannerPetCare=init;
})(typeof globalThis!=='undefined'?globalThis:this);
