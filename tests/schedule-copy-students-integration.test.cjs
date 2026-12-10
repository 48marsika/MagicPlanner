const test=require('node:test');const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const journalId='a'.repeat(32),otherId='b'.repeat(32),fakeKey='k'.repeat(86);
async function account(f,uid){f.run(`setStudentJournalAccount(${JSON.stringify(uid)})`);await f.window.MagicPlannerPersistence.switchAccount(uid||null);}
function connectSynthetic(f){
  f.run(`writeStudentBalanceLinks([{id:'${journalId}',key:'${fakeKey}',alias:'Journal Student A',journalName:'Cached Name'}]);studentBalanceRows=[{id:'${journalId}',student:{name:'Live Name',price:999,months:[]}}];renderStudentBalance(readStudentBalanceLinks())`);
}
function openNew(f,date='2026-12-14'){
  f.run(`openPlannerScheduleEntry(null,'${date}',600)`);const form=f.document.getElementById('plannerScheduleForm');form.elements.kind.value='work';change(f,form.elements.kind);form.elements.duration.value='50';return form;
}
function select(f,form,value){form.elements.lessonStudent.value=value;change(f,form.elements.lessonStudent);}
function assertNoSecrets(f){const state=f.state();assert.equal(JSON.stringify(state).includes(fakeKey),false);for(const item of f.window.ScheduleLessonStudents.catalog())assert.deepEqual(Object.keys(item).sort(),['id','name','source']);}

test('existing journal selection keeps its stable ID and exposes no key, price or payment record',async()=>{
  const f=await createApp();try{
    await account(f,'synthetic-account-a');connectSynthetic(f);const financial=f.state().treasury;
    const catalog=JSON.parse(JSON.stringify(f.window.ScheduleLessonStudents.catalog()));assert.deepEqual(catalog,[{source:'journal',id:journalId,name:'Journal Student A'}]);
    const form=openNew(f);select(f,form,'journal:'+journalId);submit(f,form);
    assert.equal(f.state().scheduleEntries.length,1);const saved=f.state().scheduleEntries[0];assert.equal(saved.studentId,journalId);assert.equal(saved.studentSource,'journal');assert.equal(saved.studentName,'Journal Student A');assert.equal(saved.title,'Journal Student A');
    assert.deepEqual(f.state().treasury,financial);assert.equal((f.state().scheduleStudents||[]).length,0);assertNoSecrets(f);f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});

test('new planner student and lesson are created once on Save and never while typing a draft',async()=>{
  const f=await createApp();try{
    const form=openNew(f);select(f,form,'new');const input=form.elements.lessonStudentNewName;input.value='Planner Student A';input.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    assert.equal((f.state().scheduleStudents||[]).length,0);assert.equal((f.state().scheduleEntries||[]).length,0);submit(f,form);submit(f,form);
    assert.equal(f.state().scheduleStudents.length,1);assert.equal(f.state().scheduleEntries.length,1);assert.equal(f.state().scheduleEntries[0].studentId,f.state().scheduleStudents[0].id);assert.equal(f.state().scheduleEntries[0].studentSource,'planner');assert.equal(f.state().scheduleStudents[0].name,'Planner Student A');assertNoSecrets(f);f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});

test('copying a weekly lesson through the Ctrl-copy path makes a new one-off and its Undo preserves later source changes',async()=>{
  const f=await createApp();try{
    await account(f,'synthetic-account-a');connectSynthetic(f);const form=openNew(f);select(f,form,'journal:'+journalId);form.elements.recurrence.value='weekly';submit(f,form);
    const series=f.state().scheduleEntries[0],sourceBefore=JSON.stringify(series);
    f.run(`scheduleProposeChange(scheduleCurrentEntry('${series.id}@2026-12-21'),{date:'2026-12-22',startMinute:660,durationMinutes:50},scheduleScope(),'copy',window.MagicPlannerBridge)`);click(f,'#plannerScheduleConfirmSave');
    assert.equal(f.state().scheduleEntries.length,2);const copy=f.state().scheduleEntries.find(item=>item.id!==series.id);assert.notEqual(copy.id,series.id);assert.equal(copy.recurrence,'none');assert.equal(copy.studentId,journalId);assert.equal(copy.studentName,'Journal Student A');assert.equal(JSON.stringify(f.state().scheduleEntries.find(item=>item.id===series.id)),sourceBefore);
    for(const field of ['seriesId','occurrenceDate','exceptions','_seriesToken','_exceptionToken','importKey','importSource'])assert.equal(Object.hasOwn(copy,field),false,field);
    f.run(`PlannerScheduleCore.update(scheduleEntries(),scheduleCurrentEntry('${series.id}@2026-12-28'),{notes:'Later source occurrence'})`);click(f,'#undoDelete');assert.equal(f.state().scheduleEntries.length,1);assert.equal(f.run(`scheduleCurrentEntry('${series.id}@2026-12-28').notes`),'Later source occurrence');assertNoSecrets(f);assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});

test('changing one weekly lesson to personal clears only that occurrence student reference',async()=>{
  const f=await createApp();try{
    await account(f,'synthetic-account-a');connectSynthetic(f);let form=openNew(f);select(f,form,'journal:'+journalId);form.elements.recurrence.value='weekly';submit(f,form);const id=f.state().scheduleEntries[0].id;
    f.run(`openPlannerScheduleEntry('${id}@2026-12-21')`);form=f.document.getElementById('plannerScheduleForm');form.elements.kind.value='personal';change(f,form.elements.kind);submit(f,form);
    const current=f.run(`scheduleCurrentEntry('${id}@2026-12-21')`),sibling=f.run(`scheduleCurrentEntry('${id}@2026-12-28')`);assert.equal(current.kind,'personal');for(const field of ['studentId','studentSource','studentName'])assert.equal(current[field],null,field);assert.equal(sibling.studentId,journalId);assert.equal(sibling.studentName,'Journal Student A');assert.equal(sibling.kind,'work');
    f.run('PlannerPersistenceCore.validateState(state,defaults)');assertNoSecrets(f);assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});

test('account switching discards the previous lesson draft and catalog while preserving that account cache',async()=>{
  const f=await createApp();try{
    await account(f,'synthetic-account-a');connectSynthetic(f);const form=openNew(f);select(f,form,'new');const name=form.elements.lessonStudentNewName;name.value='Uncommitted Draft';name.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    await account(f,'synthetic-account-b');assert.equal(f.document.getElementById('plannerScheduleEditorDialog').open,false);assert.deepEqual(JSON.parse(JSON.stringify(f.window.ScheduleLessonStudents.catalog())),[]);submit(f,form);assert.equal((f.state().scheduleEntries||[]).length,0);assert.equal((f.state().scheduleStudents||[]).length,0);
    await account(f,'synthetic-account-a');assert.equal(f.window.ScheduleLessonStudents.catalog()[0].id,journalId);assert.equal((f.state().scheduleStudents||[]).length,0);assertNoSecrets(f);assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});

test('legacy unlinked work events remain editable without creating a catalog student',async()=>{
  const f=await createApp();try{
    f.run(`state.scheduleEntries=[{id:'legacy',title:'Legacy lesson',date:'2026-12-14',startMinute:600,durationMinutes:50,notes:'Old note',status:'scheduled',kind:'work',color:'blue',revision:0}];renderAll();openPlannerScheduleEntry('legacy')`);
    const form=f.document.getElementById('plannerScheduleForm');assert.equal(form.elements.lessonStudent.value,'');form.elements.notes.value='Edited old lesson';submit(f,form);
    assert.equal(f.state().scheduleEntries.length,1);assert.equal(f.state().scheduleEntries[0].notes,'Edited old lesson');assert.equal(f.state().scheduleEntries[0].title,'Legacy lesson');assert.equal(f.state().scheduleEntries[0].studentId,null);assert.equal((f.state().scheduleStudents||[]).length,0);f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});
