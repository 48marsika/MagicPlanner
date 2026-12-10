const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../schedule.js');
const clone=value=>JSON.parse(JSON.stringify(value));
const lesson=(extra={})=>({id:'copy-source',title:'Тестовый урок',date:'2026-12-07',startMinute:600,durationMinutes:50,notes:'План занятия',status:'scheduled',kind:'work',color:'blue',recurrence:'weekly',studentId:'test-student',studentSource:'planner',studentName:'Тестовый ученик',revision:4,importSource:'private-test',importKey:'test-row',extra:{mustNotCopy:true},...extra});
const at=(entries,date)=>Core.findOccurrence(entries,entries[0].id+'@'+date);

test('copying one weekly occurrence creates a single scheduled record through an explicit whitelist',()=>{
  const entries=[lesson()];Core.update(entries,at(entries,'2026-12-14'),{notes:'Отдельная заметка',color:'green',studentId:'other-student',studentName:'Другой ученик'});
  const original=at(entries,'2026-12-14'),before=clone(entries[0]),change=Core.copy(entries,original,{date:'2026-12-15',startMinute:660},'2026-12-10T09:00:00Z'),copy=entries[1];
  assert.equal(entries.length,2);assert.notEqual(copy.id,original.id);assert.notEqual(copy.id,original.seriesId);assert.doesNotMatch(copy.id,/@/);assert.equal(copy.date,'2026-12-15');assert.equal(copy.startMinute,660);assert.equal(copy.durationMinutes,50);assert.equal(copy.title,original.title);assert.equal(copy.notes,'Отдельная заметка');assert.equal(copy.color,'green');assert.equal(copy.kind,'work');assert.equal(copy.studentId,'other-student');assert.equal(copy.studentName,'Другой ученик');assert.equal(copy.studentSource,'planner');assert.equal(copy.recurrence,'none');assert.equal(copy.status,'scheduled');assert.equal(copy.revision,0);assert.equal(change.kind,'create');
  for(const key of ['seriesId','occurrenceDate','seriesRevision','_seriesToken','_exceptionToken','exceptions','importSource','importKey','extra'])assert.equal(Object.hasOwn(copy,key),false,key);
  assert.deepEqual(entries[0],before);assert.equal(Core.project(entries,['2026-12-21']).length,1);
});

for(const status of ['done','cancelled'])test('copying a '+status+' event resets its status and excludes unrelated source data',()=>{
  const entries=[lesson({status,recurrence:'none',credit:{price:1000}})],before=clone(entries[0]);Core.copy(entries,clone(entries[0]),{status:'done',recurrence:'weekly'});
  assert.equal(entries[1].status,'scheduled');assert.equal(entries[1].recurrence,'none');assert.equal(Object.hasOwn(entries[1],'credit'),false);assert.deepEqual(entries[0],before);
});

test('copy Undo uses only the new record CAS and preserves later source changes',()=>{
  const entries=[lesson()],original=at(entries,'2026-12-14'),change=Core.copy(entries,original,{date:'2026-12-15'});
  Core.update(entries,at(entries,'2026-12-21'),{notes:'Поздняя правка источника'});const source=clone(entries[0]);Core.undo(entries,change);assert.equal(entries.length,1);assert.deepEqual(entries[0],source);
  const edited=Core.copy(entries,at(entries,'2026-12-14'));Core.update(entries,clone(entries[1]),{title:'Правка копии'});const before=clone(entries);assert.throws(()=>Core.undo(entries,edited),/изменилось/);assert.deepEqual(entries,before);
});

test('copy requires a fresh selected occurrence while permitting an independent later source occurrence',()=>{
  const entries=[lesson()],original=at(entries,'2026-12-14');Core.update(entries,at(entries,'2026-12-21'),{color:'pink'});Core.copy(entries,original,{date:'2026-12-15'});assert.equal(entries.length,2);
  Core.update(entries,at(entries,'2026-12-14'),{color:'green'});const before=clone(entries);assert.throws(()=>Core.copy(entries,original),/изменились/);assert.deepEqual(entries,before);
  const fresh=at(entries,'2026-12-14');Core.remove(entries,clone(entries[0]));assert.throws(()=>Core.copy(entries,fresh),/изменились/);
});

test('copy conflict detection includes the original active event at the same time and ignores cancelled originals',()=>{
  const entries=[lesson()],original=at(entries,'2026-12-14');assert.equal(Core.overlaps(entries,Core.copyValues(original),null)[0].id,original.id);
  entries[0].status='cancelled';const cancelled=at(entries,'2026-12-14');assert.equal(Core.overlaps(entries,Core.copyValues(cancelled),null).length,0);
});

test('student references transport through occurrence overrides, including explicit nulls, and reject invalid pairs',()=>{
  const entries=[lesson()];Core.update(entries,at(entries,'2026-12-14'),{kind:'personal',studentId:null,studentSource:null,studentName:null});const occurrence=at(entries,'2026-12-14'),copy=Core.copyValues(occurrence);assert.equal(copy.studentId,null);assert.equal(copy.studentSource,null);assert.equal(copy.studentName,null);assert.equal(at(entries,'2026-12-21').studentId,'test-student');
  for(const fields of [{studentId:'missing-source',studentSource:null},{studentSource:'external'},{studentId:'constructor'},{studentName:'x'.repeat(201)}])assert.throws(()=>Core.values({...lesson(),...fields}),/ученика/);
});

test('safe legacy personal references normalize to null while malformed partial references still fail',()=>{
  const legacy=lesson({kind:'personal',recurrence:'none'}),before=clone(legacy),clean=Core.values(legacy);
  assert.equal(clean.studentId,null);assert.equal(clean.studentSource,null);assert.equal(clean.studentName,null);assert.deepEqual(legacy,before);
  for(const fields of [{studentId:null},{studentSource:null},{studentSource:'external'},{studentId:'constructor'},{studentName:'x'.repeat(201)}])assert.throws(()=>Core.values({...legacy,...fields}),/ученика/);
});
