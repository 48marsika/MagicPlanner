const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
function seed(f){
 f.run(`state.scheduleEntries=[{id:'sample',title:'Тест 58',date:'2027-01-04',startMinute:600,durationMinutes:50,notes:'',status:'scheduled',kind:'work',color:'blue',recurrence:'weekly',studentId:'test',studentSource:'planner',studentName:'Тест',revision:0}];state.scheduleStudents=[{id:'test',name:'Тест'}];scheduleNavigate('2027-01-11');renderAll()`);
}
const action=(f,re)=>{const b=[...f.document.querySelectorAll('#plannerScheduleQuick button')].find(b=>re.test(b.textContent));assert.ok(b,String(re));b.click()};
test('quick lesson move previews exactly one occurrence, undo works, review navigation guards unsaved notes',async()=>{
 const f=await createApp();
 try{
  seed(f);const before=f.state().scheduleEntries,get=id=>f.document.getElementById(id);
  click(f,'#plannerScheduleGrid [data-schedule-gesture="move"]');action(f,/Перенести/);
  const options=f.document.querySelectorAll('#plannerScheduleQuick .lesson-quick-actions button');assert.equal(options.length,5);
  options[0].click();assert.match(get('plannerScheduleQuick').textContent,/→/);assert.deepEqual(f.state().scheduleEntries,before);
  action(f,/Подтвердить перенос/);
  const entries=f.state().scheduleEntries;assert.equal(entries.length,1);assert.equal(Object.keys(entries[0].exceptions).length,1);
  click(f,'#undoDelete');assert.equal(f.run('scheduleCurrentEntry("sample@2027-01-11").startMinute'),600);
  click(f,'#plannerScheduleGrid [data-schedule-gesture="move"]');action(f,/Изменить или/);
  const form=get('plannerScheduleForm');form.elements.notes.value='Черновик';click(f,'#workCoachEditorReview');
  assert.equal(get('plannerScheduleEditorDialog').open,true);assert.match(get('plannerScheduleEditorError').textContent,/Черновик/);
  assert.equal(form.elements.notes.value,'Черновик');assert.deepEqual(f.errors,[]);
 }finally{f.close()}
});
test('editing this and following lessons splits the series, persists boundaries and protects previous dates',async()=>{
 const f=await createApp();
 try{
  seed(f);const get=id=>f.document.getElementById(id);
  f.window.openPlannerScheduleEntry('sample@2027-01-11');const form=get('plannerScheduleForm');
  form.elements.editScope.value='following';change(f,form.elements.editScope);assert.equal(form.elements.actualMinutes.disabled,true);
  form.elements.start.value='12:30';submit(f,form);assert.equal(get('plannerScheduleEditorError').textContent,'');
  const records=f.state().scheduleEntries;assert.equal(records[0].weeklyUntil,'2027-01-04');assert.equal(records.length,2);
  assert.equal(f.run('PlannerScheduleCore.project(scheduleEntries(),["2027-01-18"])[0].startMinute'),750);
  const P=f.window.MagicPlannerPersistence;await P.whenStored();
  assert.equal(P.hasConflict(),false);assert.equal(P.getRecord().state.scheduleEntries[0].weeklyUntil,'2027-01-04');
  click(f,'#undoDelete');assert.equal(f.state().scheduleEntries.length,1);assert.deepEqual(f.errors,[]);
 }finally{f.close()}
});
