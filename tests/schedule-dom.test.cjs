const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const copy=value=>JSON.parse(JSON.stringify(value));
const base=(extra={})=>({id:'scheduled-one',title:'Испанский',date:'2026-12-08',startMinute:600,durationMinutes:60,notes:'Исходная заметка',status:'scheduled',revision:0,extra:{preserved:true},...extra});
function seed(f,entries=[base()]){f.run('state.scheduleEntries='+JSON.stringify(entries)+';scheduleNavigate("2026-12-08");renderAll();');}
function editor(f,fields={}){const form=f.document.getElementById('plannerScheduleForm');for(const [name,value]of Object.entries(fields))form.elements.namedItem(name).value=value;return form;}
function pointer(f,target,type,props={}){
  const event=new f.window.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:198,clientY:200,...props});
  Object.defineProperty(event,'pointerType',{value:props.pointerType||'mouse'});Object.defineProperty(event,'pointerId',{value:props.pointerId||1});target.dispatchEvent(event);return event;
}
function gridGeometry(f){
  const grid=f.document.getElementById('plannerScheduleGrid');grid.getBoundingClientRect=()=>({left:0,top:100,width:748,height:800,right:748,bottom:900});
  grid.querySelectorAll('[data-schedule-column]').forEach(column=>{column.getBoundingClientRect=()=>({left:48+Number(column.dataset.scheduleDayIndex)*100,top:152,width:100,height:672});});
  return grid;
}
test('schedule mounts once in its supplied host and rendering does not materialize weekly tasks or new entries',async()=>{
  const f=await createApp();try{
    const snapshot=f.state();f.run('initPlannerSchedule();renderPlannerSchedule();renderPlannerSchedule()');
    assert.equal(f.document.querySelectorAll('#plannerScheduleHost').length,1);assert.equal(f.document.querySelectorAll('#plannerScheduleEditorDialog').length,1);
    assert.equal(f.document.getElementById('plannerScheduleHost').querySelectorAll('#plannerScheduleGrid').length,1);assert.equal(f.document.querySelectorAll('[data-schedule-column]').length,7);
    assert.deepEqual(f.state().week,snapshot.week);assert.deepEqual(f.state().weekHistory,snapshot.weekHistory);
    assert.equal(f.state().scheduleEntries,undefined);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('shared editor creates a late-night event, edits and deletes it with revision-aware Undo without changing weekly tasks',async()=>{
  const f=await createApp();try{
    const week=copy(f.state().week);f.run('openPlannerScheduleEntry(null,"2026-12-08",1410)');
    let form=editor(f,{title:'Позднее чтение',notes:'Пять страниц'});
    assert.equal(form.elements.start.value,'23:30');assert.equal(form.elements.duration.value,'30');submit(f,form);
    let entry=f.state().scheduleEntries[0];assert.equal(entry.startMinute,1410);assert.equal(entry.durationMinutes,30);assert.equal(entry.revision,0);
    f.window.openPlannerScheduleEntry(entry.id);form=editor(f,{date:'2026-12-10',start:'20:00',duration:'45',status:'done'});submit(f,form);
    entry=f.state().scheduleEntries[0];assert.equal(entry.date,'2026-12-10');assert.equal(entry.revision,1);assert.equal(entry.status,'done');
    f.window.openPlannerScheduleEntry(entry.id);click(f,'#plannerScheduleDelete');assert.equal(f.state().scheduleEntries.length,0);
    click(f,'#undoDelete');entry=f.state().scheduleEntries[0];assert.equal(entry.revision,2);assert.equal(entry.notes,'Пять страниц');assert.deepEqual(f.state().week,week);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('overlap creation requires acknowledgement, cancellations do not block and changed conflicts reset the acknowledgement',async()=>{
  const f=await createApp();try{
    seed(f,[base({status:'done'}),base({id:'cancelled',title:'Отменённое',startMinute:630,status:'cancelled'})]);
    f.run('openPlannerScheduleEntry(null,"2026-12-08",630)');const form=editor(f,{title:'Второе событие'});submit(f,form);
    assert.equal(f.state().scheduleEntries.length,2);assert.equal(f.document.getElementById('plannerScheduleEditorOverlap').hidden,false);assert.doesNotMatch(f.document.getElementById('plannerScheduleEditorOverlapText').textContent,/Отменённое/);
    form.elements.allowOverlap.checked=true;form.elements.start.value='10:45';submit(f,form);assert.equal(f.state().scheduleEntries.length,2);assert.equal(form.elements.allowOverlap.checked,false,'changing time invalidates an old acknowledgement even without an input event');
    form.elements.allowOverlap.checked=true;submit(f,form);assert.equal(f.state().scheduleEntries.length,3);
    f.run('openPlannerScheduleEntry(null,"2026-12-08",600)');editor(f,{title:'Отмена',status:'cancelled'});submit(f,form);assert.equal(f.state().scheduleEntries.length,4);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('pointer move and both resize edges keep preview separate, snap correctly, preserve identity and save only after confirmation',async()=>{
  const f=await createApp();try{
    seed(f);gridGeometry(f);const before=copy(f.state().scheduleEntries[0]);
    let button=f.document.querySelector('[data-schedule-gesture="move"]');pointer(f,button,'pointerdown');pointer(f,f.window,'pointermove',{clientX:298,clientY:224});
    assert.deepEqual(f.state().scheduleEntries[0],before);assert.ok(f.document.querySelector('.planner-schedule-gesture-preview'));pointer(f,f.window,'pointerup',{clientX:298,clientY:224});
    assert.equal(f.document.getElementById('plannerScheduleConfirmDialog').open,true);assert.deepEqual(f.state().scheduleEntries[0],before);click(f,'#plannerScheduleConfirmSave');
    let entry=f.state().scheduleEntries[0];assert.equal(entry.date,'2026-12-09');assert.equal(entry.startMinute,630);assert.equal(entry.durationMinutes,60);assert.equal(entry.id,before.id);assert.deepEqual(entry.extra,{preserved:true});
    button=f.document.querySelector('[data-schedule-gesture="resize-end"]');pointer(f,button,'pointerdown');pointer(f,f.window,'pointermove',{clientY:224});pointer(f,f.window,'pointerup',{clientY:224});click(f,'#plannerScheduleConfirmSave');
    entry=f.state().scheduleEntries[0];assert.equal(entry.startMinute,630);assert.equal(entry.durationMinutes,90);
    button=f.document.querySelector('[data-schedule-gesture="resize-start"]');pointer(f,button,'pointerdown');pointer(f,f.window,'pointermove',{clientY:224});pointer(f,f.window,'pointerup',{clientY:224});click(f,'#plannerScheduleConfirmSave');
    entry=f.state().scheduleEntries[0];assert.equal(entry.startMinute,660);assert.equal(entry.durationMinutes,60);assert.equal(entry.revision,3);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('Escape and touch cancel gestures; stale editor/confirmation/Undo never replace newer schedule data',async()=>{
  const f=await createApp();try{
    seed(f);gridGeometry(f);let button=f.document.querySelector('[data-schedule-gesture="move"]');
    pointer(f,button,'pointerdown',{pointerType:'touch'});pointer(f,f.window,'pointermove',{clientY:240,pointerType:'touch'});pointer(f,f.window,'pointerup',{clientY:240,pointerType:'touch'});assert.equal(f.document.querySelector('.planner-schedule-gesture-preview'),null);
    pointer(f,button,'pointerdown');pointer(f,f.window,'pointermove',{clientY:224});f.window.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'Escape'}));pointer(f,f.window,'pointerup',{clientY:224});assert.equal(f.state().scheduleEntries[0].revision,0);
    f.window.openPlannerScheduleEntry('scheduled-one');const form=editor(f,{title:'Старый черновик'});f.run('state.scheduleEntries[0].revision++;state.scheduleEntries[0].title="Из другого окна"');submit(f,form);assert.equal(f.state().scheduleEntries[0].title,'Из другого окна');assert.match(f.document.getElementById('plannerScheduleEditorError').textContent,/изменилось/);
    f.document.getElementById('plannerScheduleEditorDialog').close();f.run('renderPlannerSchedule()');gridGeometry(f);button=f.document.querySelector('[data-schedule-gesture="move"]');pointer(f,button,'pointerdown');pointer(f,f.window,'pointermove',{clientY:224});pointer(f,f.window,'pointerup',{clientY:224});
    f.run('state.scheduleEntries[0].revision++;state.scheduleEntries[0].notes="Новейшая заметка"');click(f,'#plannerScheduleConfirmSave');assert.equal(f.state().scheduleEntries[0].startMinute,600);assert.match(f.document.getElementById('plannerScheduleConfirmError').textContent,/изменилось/);
    f.document.getElementById('plannerScheduleConfirmDialog').close();f.window.openPlannerScheduleEntry('scheduled-one');editor(f,{title:'Сохранённая правка'});submit(f,form);
    f.run('state.scheduleEntries[0].revision++;state.scheduleEntries[0].title="Новая правка после сохранения"');click(f,'#undoDelete');assert.equal(f.state().scheduleEntries[0].title,'Новая правка после сохранения');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('native drag-and-drop uses the actual target day and snapped minute and ignores external drops',async()=>{
  const f=await createApp();try{
    seed(f);gridGeometry(f);const card=f.document.querySelector('[data-schedule-entry]'),column=f.document.querySelector('[data-schedule-column="2026-12-10"]');
    const transfer={values:{},setData(type,value){this.values[type]=value;},effectAllowed:'',dropEffect:''};
    const start=new f.window.Event('dragstart',{bubbles:true,cancelable:true});Object.defineProperty(start,'dataTransfer',{value:transfer});card.dispatchEvent(start);
    assert.equal(transfer.values['application/x-planner-schedule'],'scheduled-one');
    const drop=new f.window.MouseEvent('drop',{bubbles:true,cancelable:true,clientY:152+(660-480)*.8});Object.defineProperty(drop,'dataTransfer',{value:transfer});column.dispatchEvent(drop);
    assert.equal(f.document.getElementById('plannerScheduleConfirmDialog').open,true);click(f,'#plannerScheduleConfirmSave');
    assert.equal(f.state().scheduleEntries[0].date,'2026-12-10');assert.equal(f.state().scheduleEntries[0].startMinute,660);
    f.document.getElementById('plannerScheduleHost').dispatchEvent(new f.window.Event('dragend',{bubbles:true}));const before=copy(f.state().scheduleEntries);
    column.dispatchEvent(new f.window.MouseEvent('drop',{bubbles:true,clientY:200}));assert.deepEqual(f.state().scheduleEntries,before);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('narrow overlap groups rebuild from current IDs, while agenda and invalid hour settings remain usable',async()=>{
  const f=await createApp();try{
    f.document.getElementById('plannerScheduleHost').getBoundingClientRect=()=>({width:500});
    seed(f,[base(),base({id:'second',title:'Второе',startMinute:615}),base({id:'third',title:'Третье',startMinute:630})]);
    assert.equal(f.document.querySelectorAll('.planner-schedule-event-group').length,1);click(f,'[data-schedule-group-date]');assert.equal(f.document.querySelectorAll('#plannerScheduleGroupContent [data-schedule-edit]').length,3);
    f.run('state.scheduleEntries.splice(1,1);renderAll()');assert.equal(f.document.querySelectorAll('#plannerScheduleGroupContent [data-schedule-edit]').length,2);
    f.run('state.scheduleEntries[0].date="2026-12-09";state.scheduleEntries.splice(1,1);renderAll()');assert.match(f.document.getElementById('plannerScheduleGroupContent').textContent,/Список изменился/);
    f.document.getElementById('plannerScheduleGroupDialog').close();click(f,'#plannerScheduleViewAgenda');assert.equal(f.document.getElementById('plannerScheduleHost').dataset.scheduleView,'agenda');
    const start=f.document.getElementById('plannerScheduleStart'),end=f.document.getElementById('plannerScheduleEnd');start.value='1200';end.value='600';change(f,end);assert.match(f.document.getElementById('plannerScheduleMessage').textContent,/раньше окончания/);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('account changes close drafts, reset account preferences and reject an old-scope save even for identical entry IDs',async()=>{
  const f=await createApp();try{
    await f.window.MagicPlannerPersistence.switchAccount('schedule-a');seed(f,[base({title:'Аккаунт A'})]);const oldScope=f.window.scheduleScope(),old=copy(f.state().scheduleEntries[0]);
    const confirm=f.document.getElementById('plannerScheduleConfirmDrag');confirm.checked=false;change(f,confirm);
    f.window.openPlannerScheduleEntry(old.id);editor(f,{title:'Приватный черновик A',notes:'Не переносить'});
    await f.window.MagicPlannerPersistence.switchAccount('schedule-b');seed(f,[base({title:'Аккаунт B'})]);
    assert.equal(f.document.getElementById('plannerScheduleEditorDialog').open,false);assert.equal(f.document.getElementById('plannerScheduleForm').elements.title.value,'');assert.equal(f.document.getElementById('plannerScheduleConfirmDrag').checked,true);
    assert.throws(()=>f.window.scheduleSave(old,{title:'Чужая правка'},oldScope,'Нельзя'),/Аккаунт/);assert.equal(f.state().scheduleEntries[0].title,'Аккаунт B');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('render cache preserves schedule controls for unrelated edits but invalidates changed records, owner, scope, viewport and DOM identity',async()=>{
  const f=await createApp();try{
    seed(f);let button=f.document.querySelector('[data-schedule-gesture="move"]'),slot=f.document.querySelector('.planner-schedule-slot');
    f.run('renderPlannerSchedule();renderAll();state.settings.quote="Несвязанная правка";renderAll()');
    assert.equal(f.document.querySelector('[data-schedule-gesture="move"]'),button);assert.equal(f.document.querySelector('.planner-schedule-slot'),slot);
    f.run('state.scheduleEntries[0].title="Изменённая запись";state.scheduleEntries[0].revision++;renderAll()');
    let updated=f.document.querySelector('[data-schedule-gesture="move"]');assert.notEqual(updated,button);assert.match(updated.getAttribute('aria-label'),/Изменённая запись/);
    button=updated;f.run('MagicPlannerBridge.setState(MagicPlannerBridge.getState(),{persist:false})');updated=f.document.querySelector('[data-schedule-gesture="move"]');assert.notEqual(updated,button,'identical incoming JSON with a new state owner rebinds controls');
    button=updated;Object.defineProperty(f.window,'innerWidth',{value:390,configurable:true});f.run('renderPlannerSchedule()');updated=f.document.querySelector('[data-schedule-gesture="move"]');assert.notEqual(updated,button,'mobile breakpoint invalidates the cache');
    button=updated;const grid=f.document.getElementById('plannerScheduleGrid'),replacement=grid.cloneNode(true);grid.replaceWith(replacement);f.run('renderPlannerSchedule()');assert.notEqual(f.document.querySelector('[data-schedule-gesture="move"]'),button,'replaced DOM is rebound even with identical content');
    const form=f.document.getElementById('plannerScheduleForm');f.window.openPlannerScheduleEntry('scheduled-one');form.elements.title.value='Старый bridge';
    const previousBridge=f.window.MagicPlannerBridge;f.window.MagicPlannerBridge={...previousBridge};submit(f,form);assert.match(f.document.getElementById('plannerScheduleEditorError').textContent,/перезагружен/);assert.equal(f.state().scheduleEntries[0].title,'Изменённая запись');
    f.window.MagicPlannerBridge=previousBridge;assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
