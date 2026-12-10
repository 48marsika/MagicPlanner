/* Magic Planner build: 43 */
/* Lesson selection reads an account-scoped catalog; it never creates payments. */
(function(root){
  'use strict';
  const contexts=new WeakMap(),forms=new Set();let ready=false,catalogToken='';
  const safeId=value=>typeof value==='string'&&value.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(value)&&!['constructor','prototype','__proto__'].includes(value);
  function cleanName(value){const text=String(value??'').trim();if(!text||text.length>200)throw new Error('Имя ученика должно содержать от 1 до 200 символов.');return text;}
  function safeReference(value){return !!value&&['journal','planner'].includes(value.studentSource)&&safeId(value.studentId);}
  const fields=(source=null,id=null,name=null)=>({studentSource:source,studentId:id,studentName:name});
  const scope=()=>root.MagicPlannerPersistence?.getScope()||'local';
  function plannerCatalog(){return (Array.isArray(state.scheduleStudents)?state.scheduleStudents:[]).filter(item=>item&&safeId(item.id)&&typeof item.name==='string'&&item.name.trim()).map(item=>({source:'planner',id:item.id,name:item.name.trim().slice(0,200)}));}
  function journalCatalog(){
    if(typeof readStudentBalanceLinks!=='function'||typeof studentJournalAccount==='undefined'||!studentJournalAccount||scope()!=='account:'+studentJournalAccount)return [];
    const records=typeof studentBalanceRows!=='undefined'&&Array.isArray(studentBalanceRows)?new Map(studentBalanceRows.map(row=>[row.id,row.student])):new Map();
    return readStudentBalanceLinks().filter(link=>safeId(link.id)).map((link,index)=>{
      const name=typeof journalDisplayName==='function'?journalDisplayName(link,records.get(link.id)):link.alias||link.journalName||'';
      return {source:'journal',id:link.id,name:String(name||'Ученик '+(index+1)).trim().slice(0,200)};
    });
  }
  function catalog(){return [...journalCatalog(),...plannerCatalog()];}
  const key=item=>item.source+':'+item.id;
  const kind=form=>form.elements.kind?.value||'personal';
  function requireContext(form){const context=contexts.get(form);if(!context||context.owner!==state||context.scope!==scope())throw new Error('Аккаунт или данные изменились. Открой событие заново.');return context;}
  function autoTitle(form,name){const context=contexts.get(form),title=form.elements.title;if(!context||!title||context.titleTouched||kind(form)!=='work')return;if(!title.value.trim()||title.value===context.autoTitle){title.value=name;context.autoTitle=name;}}
  function refresh(form){
    const context=contexts.get(form);if(!context||context.owner!==state||context.scope!==scope())return;
    const host=form.querySelector('[data-lesson-student-panel]'),select=host.querySelector('select'),newInput=host.querySelector('[data-lesson-new-name]');
    const selected=context.selected,items=catalog();select.replaceChildren();
    const option=(value,label)=>{const item=document.createElement('option');item.value=value;item.textContent=label;select.append(item);};
    option('',context.legacyAllowed?'Без ученика (сохранённая запись)':'— Выбери ученика —');
    for(const item of items)option(key(item),item.name+(item.source==='journal'?' · журнал':' · планнер'));
    if(context.originalRef&&!items.some(item=>key(item)===context.originalRef))option(context.originalRef,(context.originalName||'Ученик')+' · связь недоступна');
    option('new','+ Новый ученик');select.value=selected;
    if(select.value!==selected)select.value='';
    newInput.value=context.newName;newInput.closest('label').hidden=selected!=='new';
    host.hidden=kind(form)!=='work';
    host.querySelector('[data-lesson-student-hint]').textContent=selected==='new'?'Новый ученик появится в списке планнера после сохранения урока.':context.originalRef===selected&&!items.some(item=>key(item)===selected)?'Сохранённая связь останется у события. Можно выбрать другого ученика.':'Выбор связывает урок с учеником. Оплаты и записи журнала здесь не создаются.';
  }
  function init(form){
    if(!form||form.querySelector('[data-lesson-student-panel]'))return;
    const host=document.createElement('div');host.className='schedule-lesson-students';host.dataset.lessonStudentPanel='';host.hidden=true;
    const selectLabel=document.createElement('label');selectLabel.textContent='Ученик';
    const select=document.createElement('select');select.name='lessonStudent';select.setAttribute('aria-label','Ученик урока');selectLabel.append(select);
    const newLabel=document.createElement('label');newLabel.hidden=true;newLabel.textContent='Имя нового ученика';const input=document.createElement('input');input.type='text';input.name='lessonStudentNewName';input.maxLength=200;input.placeholder='Имя ученика';input.dataset.lessonNewName='';newLabel.append(input);
    const hint=document.createElement('p');hint.className='small';hint.dataset.lessonStudentHint='';host.append(selectLabel,newLabel,hint);
    const kindField=form.elements.kind?.closest('label');if(kindField)kindField.after(host);else (form.querySelector('.planner-schedule-form-grid')||form).append(host);
    select.onchange=()=>{const context=contexts.get(form);if(!context)return;context.selected=select.value;if(select.value==='new'){context.newId ||= 'schedule-student-'+crypto.randomUUID();autoTitle(form,context.newName.trim());}else{const item=catalog().find(item=>key(item)===select.value);if(item)autoTitle(form,item.name);}refresh(form);};
    input.oninput=()=>{const context=contexts.get(form);if(!context)return;context.newName=input.value;autoTitle(form,input.value.trim());};
    form.elements.title?.addEventListener('input',()=>{const context=contexts.get(form);if(context)context.titleTouched=true;});
    form.elements.kind?.addEventListener('change',()=>refresh(form));
    form.closest('dialog')?.addEventListener('close',()=>{contexts.delete(form);host.hidden=true;select.replaceChildren();input.value='';});
    forms.add(form);
  }
  function write(form,entry={}){
    init(form);const draft=entry._lessonStudentDraft||{},hasRef=safeReference(entry);
    const savedRef=typeof draft.originalRef==='string'?draft.originalRef.split(':'):[];
    const originalRef=hasRef?entry.studentSource+':'+entry.studentId:['journal','planner'].includes(savedRef[0])&&safeId(savedRef.slice(1).join(':'))?draft.originalRef:null;
    const selected=draft.new?'new':draft.selection??originalRef??'';
    contexts.set(form,{owner:state,scope:scope(),selected,originalRef,originalName:typeof entry.studentName==='string'?entry.studentName.slice(0,200):typeof draft.originalName==='string'?draft.originalName.slice(0,200):'',
      legacyAllowed:typeof draft.legacyAllowed==='boolean'?draft.legacyAllowed:!!entry.id&&entry.kind==='work'&&!hasRef,
      newId:safeId(draft.id)?draft.id:null,newName:typeof draft.name==='string'?draft.name:'',
      titleTouched:typeof draft.titleTouched==='boolean'?draft.titleTouched:!!form.elements.title?.value?.trim()&&form.elements.title.value!==entry.studentName,
      autoTitle:typeof draft.autoTitle==='string'?draft.autoTitle:hasRef?entry.studentName||'':''});refresh(form);
  }
  function read(form,options={}){
    const context=requireContext(form),draft={new:context.selected==='new',selection:context.selected,id:context.newId,name:context.newName,titleTouched:context.titleTouched,autoTitle:context.autoTitle,legacyAllowed:context.legacyAllowed,originalRef:context.originalRef,originalName:context.originalName};
    const output=value=>options.draft?{...value,_lessonStudentDraft:draft}:value;
    if(kind(form)!=='work')return output(fields());
    if(context.selected==='new'){
      context.newId ||= 'schedule-student-'+crypto.randomUUID();draft.id=context.newId;
      const name=options.draft?context.newName.trim():cleanName(context.newName);
      return output(fields('planner',context.newId,name));
    }
    if(!context.selected){if(!options.draft&&!context.legacyAllowed)throw new Error('Выбери ученика или добавь нового.');return output(fields());}
    const item=catalog().find(item=>key(item)===context.selected);
    if(item)return output(fields(item.source,item.id,item.name));
    if(context.originalRef===context.selected){const divider=context.selected.indexOf(':');return output(fields(context.selected.slice(0,divider),context.selected.slice(divider+1),context.originalName));}
    if(options.draft)return output(fields());
    throw new Error('Выбранный ученик больше недоступен. Выбери ученика заново.');
  }
  function commit(form,input,applyEvent){
    const context=requireContext(form),reference=read(form);
    if(input.kind!=='work'){
      if(input.studentId!=null||input.studentSource!=null)throw new Error('Личное событие не должно быть связано с учеником.');
      return applyEvent();
    }
    for(const field of ['studentId','studentSource','studentName'])if((input[field]??null)!==(reference[field]??null))throw new Error('Выбор ученика изменился. Проверь событие перед сохранением.');
    let students=null;
    if(context.selected==='new'){
      const student={id:reference.studentId,name:cleanName(reference.studentName)},current=Array.isArray(state.scheduleStudents)?state.scheduleStudents:[];
      if(current.some(item=>item.id===student.id))throw new Error('Этот ученик уже добавлен. Выбери его из списка.');
      students=[...current,student];
    }
    const result=applyEvent();
    if(result&&typeof result.then==='function')throw new Error('Сохранение урока должно применяться целиком.');
    if(context.owner!==state||context.scope!==scope())throw new Error('Аккаунт изменился во время сохранения. Открой событие заново.');
    if(students)state.scheduleStudents=students;
    return result;
  }
  function notifyCatalog(){
    const next=JSON.stringify({scope:scope(),items:catalog()});if(next===catalogToken)return;catalogToken=next;
    for(const form of forms)refresh(form);
    document.dispatchEvent(new CustomEvent('planner:lesson-students-change'));
  }
  function initScheduleLessonStudents(){
    if(ready)return;ready=true;init(document.getElementById('plannerScheduleForm'));
    if(typeof writeStudentBalanceLinks==='function'){const previous=writeStudentBalanceLinks;writeStudentBalanceLinks=function(...args){const result=previous(...args);notifyCatalog();return result;};}
    if(typeof updateStudentJournalFromCloud==='function'){const previous=updateStudentJournalFromCloud;updateStudentJournalFromCloud=function(...args){const result=previous(...args);if(result?.then)return result.then(value=>{notifyCatalog();return value;});notifyCatalog();return result;};}
    if(typeof renderStudentBalance==='function'){const previous=renderStudentBalance;renderStudentBalance=function(...args){const result=previous(...args);notifyCatalog();return result;};}
    document.addEventListener('planner:scope-change',()=>{for(const form of forms){contexts.delete(form);const panel=form.querySelector('[data-lesson-student-panel]');panel.hidden=true;panel.querySelector('select').replaceChildren();panel.querySelector('input').value='';}catalogToken='';notifyCatalog();});
    root.addEventListener('storage',notifyCatalog);notifyCatalog();
  }
  const API={init,open:write,collect:read,commit,catalog};root.ScheduleLessonStudents=API;
  root.scheduleStudentEditorInit=init;root.scheduleStudentEditorWrite=write;root.scheduleStudentEditorRead=read;root.scheduleStudentEditorCommit=commit;root.initScheduleLessonStudents=initScheduleLessonStudents;
  if(typeof module!=='undefined'&&module.exports)module.exports={safeId,cleanName,safeReference};
})(typeof globalThis!=='undefined'?globalThis:this);
