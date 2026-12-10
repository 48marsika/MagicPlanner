const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,submit}=require('./app-fixture.cjs');
const copy=value=>JSON.parse(JSON.stringify(value));
const source=(extra={})=>({id:'copy-ui',title:'Тестовое событие',date:'2026-12-07',startMinute:600,durationMinutes:50,notes:'План события',status:'scheduled',kind:'personal',color:'blue',recurrence:'weekly',revision:3,importSource:'test-only',importKey:'row-1',extension:{retained:true},...extra});
function seed(f,entries=[source()]){f.run('state.scheduleEntries='+JSON.stringify(entries)+';scheduleNavigate("2026-12-14");renderAll()');geometry(f);}
function geometry(f){
  f.document.getElementById('plannerScheduleGrid').getBoundingClientRect=()=>({left:0,top:100,width:748,height:800,right:748,bottom:900});
  f.document.querySelectorAll('[data-schedule-column]').forEach(column=>{column.getBoundingClientRect=()=>({left:48+Number(column.dataset.scheduleDayIndex)*100,top:152,width:100,height:672});});
}
function pointer(f,target,type,props={}){
  const event=new f.window.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:98,clientY:200,...props});
  Object.defineProperty(event,'pointerType',{value:'mouse'});Object.defineProperty(event,'pointerId',{value:1});target.dispatchEvent(event);return event;
}
function drag(f,{moveCtrl=false,endCtrl=false,dx=100,dy=24}={}){
  const button=f.document.querySelector('[data-schedule-gesture="move"]');pointer(f,button,'pointerdown');
  pointer(f,f.window,'pointermove',{clientX:98+dx,clientY:200+dy,ctrlKey:moveCtrl});pointer(f,f.window,'pointerup',{clientX:98+dx,clientY:200+dy,ctrlKey:endCtrl});
}
function native(f,{startCtrl=false,overCtrl=false,dropCtrl=false,date='2026-12-15',minute=660}={}){
  const card=f.document.querySelector('[data-schedule-entry]'),column=f.document.querySelector('[data-schedule-column="'+date+'"]');
  const transfer={values:{},setData(type,value){this.values[type]=value;},effectAllowed:'',dropEffect:''};
  const start=new f.window.MouseEvent('dragstart',{bubbles:true,cancelable:true,ctrlKey:startCtrl});Object.defineProperty(start,'dataTransfer',{value:transfer});card.dispatchEvent(start);
  const over=new f.window.MouseEvent('dragover',{bubbles:true,cancelable:true,ctrlKey:overCtrl});Object.defineProperty(over,'dataTransfer',{value:transfer});column.dispatchEvent(over);
  const indicated=transfer.dropEffect,drop=new f.window.MouseEvent('drop',{bubbles:true,cancelable:true,ctrlKey:dropCtrl,clientY:152+(minute-480)*.8});Object.defineProperty(drop,'dataTransfer',{value:transfer});column.dispatchEvent(drop);
  f.document.getElementById('plannerScheduleHost').dispatchEvent(new f.window.Event('dragend',{bubbles:true}));
  return {transfer,indicated};
}

test('Ctrl on pointer release copies only the selected weekly occurrence, with a copy preview and an explicit confirmation',async()=>{
  const f=await createApp();try{
    seed(f);const before=copy(f.state().scheduleEntries[0]),button=f.document.querySelector('[data-schedule-gesture="move"]');pointer(f,button,'pointerdown');
    pointer(f,f.window,'pointermove',{clientX:198,clientY:224,ctrlKey:true});const preview=f.document.querySelector('.planner-schedule-gesture-preview');assert.equal(preview.dataset.scheduleOperation,'copy');assert.match(preview.textContent,/^\+ /);assert.deepEqual(f.state().scheduleEntries,[before]);
    pointer(f,f.window,'pointermove',{clientX:198,clientY:224,ctrlKey:false});pointer(f,f.window,'pointerup',{clientX:198,clientY:224,ctrlKey:true});
    assert.equal(f.document.getElementById('plannerScheduleConfirmTitle').textContent,'Копировать событие?');assert.match(f.document.getElementById('plannerScheduleConfirmText').textContent,/Копия будет разовой/);assert.equal(f.document.getElementById('plannerScheduleConfirmSave').textContent,'Создать копию');assert.deepEqual(f.state().scheduleEntries,[before]);click(f,'#plannerScheduleConfirmSave');
    const entries=f.state().scheduleEntries;assert.equal(entries.length,2);assert.deepEqual(entries[0],before);assert.equal(entries[1].date,'2026-12-15');assert.equal(entries[1].startMinute,630);assert.equal(entries[1].recurrence,'none');assert.equal(entries[1].revision,0);assert.equal(entries[1].status,'scheduled');assert.notEqual(entries[1].id,before.id);
    for(const key of ['importSource','importKey','exceptions','seriesId','occurrenceDate','_seriesToken','extension'])assert.equal(Object.hasOwn(entries[1],key),false,key);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('releasing Ctrl before pointer drop performs a normal scheduled move and a copy at the same slot acknowledges the original overlap',async()=>{
  const f=await createApp();try{
    seed(f);drag(f,{moveCtrl:true,endCtrl:false});assert.equal(f.document.getElementById('plannerScheduleConfirmTitle').textContent,'Изменить время?');click(f,'#plannerScheduleConfirmSave');assert.equal(f.state().scheduleEntries.length,1);assert.equal(f.state().scheduleEntries[0].exceptions['2026-12-14'].date,'2026-12-15');
    seed(f);drag(f,{moveCtrl:false,endCtrl:true,dx:0,dy:5});assert.equal(f.document.getElementById('plannerScheduleConfirmOverlap').hidden,false);click(f,'#plannerScheduleConfirmSave');assert.equal(f.state().scheduleEntries.length,1);assert.match(f.document.getElementById('plannerScheduleConfirmError').textContent,/Разреши/);f.document.getElementById('plannerScheduleConfirmAllowed').checked=true;click(f,'#plannerScheduleConfirmSave');assert.equal(f.state().scheduleEntries.length,2);assert.equal(f.state().scheduleEntries[1].date,'2026-12-14');assert.equal(f.state().scheduleEntries[1].startMinute,600);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('completed and cancelled grid events can be copied, and releasing Ctrl aborts instead of moving them',async()=>{
  const f=await createApp();try{
    for(const status of ['done','cancelled']){
      seed(f,[source({status})]);const before=copy(f.state().scheduleEntries[0]);assert.ok(f.document.querySelector('[data-schedule-entry]'));
      drag(f,{moveCtrl:true,endCtrl:false});assert.equal(f.document.getElementById('plannerScheduleConfirmDialog').open,false);assert.deepEqual(f.state().scheduleEntries,[before]);assert.match(f.document.getElementById('plannerScheduleMessage').textContent,/Ctrl/);
      drag(f,{moveCtrl:true,endCtrl:true});click(f,'#plannerScheduleConfirmSave');assert.deepEqual(f.state().scheduleEntries[0],before);assert.equal(f.state().scheduleEntries[1].status,'scheduled');assert.equal(f.state().scheduleEntries[1].recurrence,'none');
    }assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('native drag advertises copyMove, uses the modifier at drop and supports copying a cancelled source',async()=>{
  const f=await createApp();try{
    seed(f,[source({status:'cancelled'})]);const before=copy(f.state().scheduleEntries[0]),result=native(f,{startCtrl:false,overCtrl:true,dropCtrl:true});assert.equal(result.transfer.effectAllowed,'copyMove');assert.equal(result.indicated,'copy');assert.equal(f.document.getElementById('plannerScheduleConfirmTitle').textContent,'Копировать событие?');click(f,'#plannerScheduleConfirmSave');assert.deepEqual(f.state().scheduleEntries[0],before);assert.equal(f.state().scheduleEntries[1].startMinute,660);assert.equal(f.state().scheduleEntries[1].date,'2026-12-15');
    seed(f,[source({status:'done'})]);const done=copy(f.state().scheduleEntries);const released=native(f,{startCtrl:true,overCtrl:false,dropCtrl:false});assert.equal(released.indicated,'none');assert.equal(f.document.getElementById('plannerScheduleConfirmDialog').open,false);assert.deepEqual(f.state().scheduleEntries,done);assert.match(f.document.getElementById('plannerScheduleMessage').textContent,/Ctrl/);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('the editor copy button opens a separate draft for mobile and keyboard, and Undo preserves later source changes',async()=>{
  const f=await createApp();try{
    seed(f);const before=copy(f.state().scheduleEntries[0]);f.window.openPlannerScheduleEntry('copy-ui@2026-12-14');click(f,'#plannerScheduleCopy');const form=f.document.getElementById('plannerScheduleForm');
    assert.equal(f.document.getElementById('plannerScheduleEditorTitle').textContent,'Копия события');assert.equal(form.elements.date.value,'2026-12-14');assert.equal(form.elements.recurrence.value,'none');assert.equal(form.elements.recurrence.disabled,true);assert.equal(form.elements.status.value,'scheduled');assert.equal(f.document.getElementById('plannerScheduleDelete').hidden,true);assert.deepEqual(f.state().scheduleEntries,[before]);
    form.elements.date.value='2026-12-16';submit(f,form);assert.equal(f.state().scheduleEntries.length,2);assert.deepEqual(f.state().scheduleEntries[0],before);assert.equal(f.state().scheduleEntries[1].notes,before.notes);
    f.run('PlannerScheduleCore.update(scheduleEntries(),scheduleCurrentEntry("copy-ui@2026-12-21"),{notes:"Поздняя правка"})');const later=copy(f.state().scheduleEntries[0]);click(f,'#undoDelete');assert.deepEqual(f.state().scheduleEntries,[later]);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('stale copy confirmations and old-scope copy attempts never create a new event',async()=>{
  const f=await createApp();try{
    seed(f);drag(f,{endCtrl:true});f.run('PlannerScheduleCore.update(scheduleEntries(),scheduleCurrentEntry("copy-ui@2026-12-14"),{notes:"Новая правка"})');click(f,'#plannerScheduleConfirmSave');assert.equal(f.state().scheduleEntries.length,1);assert.match(f.document.getElementById('plannerScheduleConfirmError').textContent,/изменились/);
    f.document.getElementById('plannerScheduleConfirmDialog').close();f.run('renderPlannerSchedule()');geometry(f);drag(f,{endCtrl:true});const oldScope=f.window.scheduleScope(),old=JSON.parse(f.run('JSON.stringify(scheduleCurrentEntry("copy-ui@2026-12-14"))'));
    await f.window.MagicPlannerPersistence.switchAccount('copy-other');seed(f);assert.equal(f.document.getElementById('plannerScheduleConfirmDialog').open,false);assert.throws(()=>f.window.scheduleProposeChange(old,{date:'2026-12-15',startMinute:660,durationMinutes:50},oldScope,'copy'),/Аккаунт/);assert.equal(f.state().scheduleEntries.length,1);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('editor student hooks commit before closing and a failed commit never publishes its schedule draft',async()=>{
  const f=await createApp();try{
    seed(f,[source({kind:'work'})]);f.window.openPlannerScheduleEntry('copy-ui@2026-12-14');const form=f.document.getElementById('plannerScheduleForm'),before=copy(f.state().scheduleEntries);
    f.window.scheduleStudentEditorRead=()=>({studentId:'test-student',studentSource:'planner',studentName:'Тестовый ученик'});
    f.window.scheduleStudentEditorCommit=(passed,input,apply)=>{assert.equal(passed,form);assert.equal(f.document.getElementById('plannerScheduleEditorDialog').open,true);apply();throw new Error('Проверка отката');};
    form.elements.notes.value='Не публиковать';submit(f,form);assert.deepEqual(f.state().scheduleEntries,before);assert.equal(f.document.getElementById('plannerScheduleEditorDialog').open,true);assert.match(f.document.getElementById('plannerScheduleEditorError').textContent,/Проверка отката/);
    f.window.scheduleStudentEditorCommit=(passed,input,apply)=>apply();submit(f,form);assert.equal(f.document.getElementById('plannerScheduleEditorDialog').open,false);assert.equal(f.state().scheduleEntries[0].exceptions['2026-12-14'].studentId,'test-student');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
