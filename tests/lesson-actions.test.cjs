const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../schedule.js'),C=require('../work-coach.js');
const series=()=>({id:'s',title:'Тест',date:'2026-12-07',startMinute:600,durationMinutes:50,notes:'',status:'scheduled',kind:'work',color:'blue',recurrence:'weekly',studentId:'test',studentSource:'planner',studentName:'Тест',revision:0});
const occurrence=(rows,date)=>S.project(rows,[date])[0];
test('completion is confined to the selected date, and restore via review cannot double book',()=>{
  const rows=[series()];
  assert.throws(()=>S.update(rows,rows[0],{status:'done'}),/Только это событие/);
  const review={doneText:'Тема',nextStep:'Шаг',status:'done',actualMinutes:40};
  C.applyReview(rows,occurrence(rows,'2026-12-07'),review);
  assert.equal(occurrence(rows,'2026-12-14').status,'scheduled');
  assert.equal(occurrence([{...series(),status:'done'}],'2026-12-14').status,'scheduled');
  S.update(rows,occurrence(rows,'2026-12-14'),{status:'cancelled'});
  const old=occurrence(rows,'2026-12-14');
  rows.push({...series(),id:'other',date:'2026-12-14',recurrence:'none'});
  const before=structuredClone(rows);assert.throws(()=>C.applyReview(rows,old,review),/пересечение/);
  assert.deepEqual(rows,before);
});
test('new weekly segment keeps earlier history, later overrides, deletion, conflicts and guarded undo',()=>{
  const rows=[series()];
  C.applyReview(rows,occurrence(rows,'2026-12-07'),{doneText:'Итог',nextStep:'',status:'done',actualMinutes:44});
  S.update(rows,occurrence(rows,'2026-12-21'),{date:'2026-12-23',startMinute:900});
  S.remove(rows,occurrence(rows,'2026-12-28'));
  const early=structuredClone(rows[0]),old=occurrence(rows,'2026-12-14'),proposal={date:'2026-12-15',startMinute:720};
  rows.push({...series(),id:'other',date:'2027-01-05',startMinute:720,recurrence:'none'});
  assert.equal(S.followingConflicts(rows,old,proposal).length,1);rows.pop();
  assert.equal(S.followingConflicts(rows,old,proposal).length,0);
  const change=S.changeFollowing(rows,old,proposal);
  assert.equal(rows[0].weeklyUntil,'2026-12-07');assert.equal(rows.length,2);
  assert.equal(occurrence(rows,'2026-12-07').actualMinutes,44);
  assert.equal(C.reviewOf(rows,occurrence(rows,'2026-12-07')).doneText,'Итог');
  assert.equal(occurrence(rows,'2026-12-14'),undefined);
  assert.equal(occurrence(rows,'2026-12-15').startMinute,720);
  assert.equal(occurrence(rows,'2026-12-23').startMinute,900);
  assert.equal(occurrence(rows,'2026-12-29'),undefined);
  assert.equal(occurrence(rows,'2027-01-05').studentId,'test');
  const stale=structuredClone(rows);S.update(stale,occurrence(stale,'2027-01-05'),{startMinute:800});assert.throws(()=>S.undo(stale,change));
  S.undo(rows,change);assert.equal(rows.length,1);assert.deepEqual(rows[0].exceptions,early.exceptions);assert.equal(occurrence(rows,'2026-12-14').startMinute,600);
  const cut=S.changeFollowing(rows,occurrence(rows,'2026-12-14'),null);
  assert.equal(occurrence(rows,'2026-12-23'),undefined);S.undo(rows,cut);assert.equal(occurrence(rows,'2026-12-23').startMinute,900);
});
test('three distinct slots respect personal time and buffer, never clone the event',()=>{
  const rows=[series(),{...series(),id:'personal',kind:'personal',startMinute:660,recurrence:'none'}];
  const options=C.alternatives(rows,occurrence(rows,'2026-12-07'),{days:[1],startMinute:540,endMinute:1080,bufferMinutes:10},'2026-12-07',590);
  assert.deepEqual(options.map(s=>s.startMinute),[720,780,840]);assert.equal(rows.length,2);
});
test('one-off replacement and cancellation remain local when editing later times',()=>{
  const rows=[series()];
  S.update(rows,occurrence(rows,'2026-12-14'),{status:'cancelled',title:'Замена',studentId:'other',studentName:'Замена',notes:'Только раз'});
  const original=occurrence(rows,'2026-12-14');
  S.changeFollowing(rows,original,{...original,startMinute:700});
  const first=occurrence(rows,'2026-12-14'),second=occurrence(rows,'2026-12-21');
  assert.equal(first.status,'cancelled');assert.equal(first.studentId,'other');assert.equal(first.notes,'Только раз');
  assert.equal(second.status,'scheduled');assert.equal(second.studentId,'test');assert.equal(second.title,'Тест');
  assert.equal(second.startMinute,700);assert.equal(second.notes,'');
});
test('a later recorded unlinked lesson keeps its own identity and blocks truncation even after an earlier move',()=>{
  const base=series();delete base.studentId;delete base.studentSource;delete base.studentName;
  const rows=[base];
  S.update(rows,occurrence(rows,'2026-12-21'),{date:'2026-12-11'});
  C.applyReview(rows,occurrence(rows,'2026-12-11'),{doneText:'Старый итог',nextStep:'',status:'done',actualMinutes:30});
  S.changeFollowing(rows,occurrence(rows,'2026-12-14'),{startMinute:780,studentId:'other',studentSource:'planner',studentName:'Другой',categoryId:'new',activityType:'lesson'});
  const preserved=occurrence(rows,'2026-12-11');
  for (const field of ['studentId','studentSource','studentName','categoryId','activityType'])assert.equal(preserved[field],null);
  assert.equal(preserved.startMinute,600);assert.equal(C.reviewOf(rows,preserved).doneText,'Старый итог');
  const before=structuredClone(rows);assert.throws(()=>S.changeFollowing(rows,occurrence(rows,'2026-12-14'),null),/итоги/);
  assert.deepEqual(rows,before);
});
test('undo cancellation cannot silently restore a double booking for any scope',()=>{
  for (const mode of ['single','occurrence','series']) {
    const rows=[series()];if(mode==='single')rows[0].recurrence='none';
    const original=mode==='occurrence'?occurrence(rows,'2026-12-07'):rows[0];
    const change=S.update(rows,original,{status:'cancelled'});
    rows.push({...series(),id:'busy',recurrence:'none',date:mode==='series'?'2026-12-21':'2026-12-07'});
    const before=structuredClone(rows);assert.throws(()=>S.undo(rows,change),/занято/);assert.deepEqual(rows,before);
    rows.pop();S.undo(rows,change);assert.equal(occurrence(rows,'2026-12-07').status,'scheduled');
  }
});
