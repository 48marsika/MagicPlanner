const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../schedule.js');
const copy=value=>JSON.parse(JSON.stringify(value));
const event=(overrides={})=>({id:'entry-a',title:'Испанский',date:'2026-12-08',startMinute:600,durationMinutes:60,notes:'Сохранить заметку',status:'scheduled',revision:4,extra:{preserved:true},...overrides});
test('calendar keys remain stable across month/year boundaries and reject impossible dates',()=>{
  assert.equal(Core.monday('2026-12-08'),'2026-12-07');assert.equal(Core.addDays('2026-12-31',1),'2027-01-01');assert.equal(Core.addDays('2028-03-01',-1),'2028-02-29');
  for(const date of ['2026-02-29','2026-04-31','2026-13-01','1899-12-31','9999-01-01'])assert.equal(Core.validDate(date),false,date);
  assert.equal(Core.weekDates('9998-12-28').length,7,'last supported week can be displayed safely');assert.throws(()=>Core.addDays('9998-12-31',1));
});
test('event values validate same-day bounds, statuses and safe title/note limits',()=>{
  assert.equal(Core.values({title:'  Урок  ',date:'2026-12-08',start:'23:55',duration:5}).startMinute,1435);
  assert.equal(Core.values({title:'День',date:'2026-12-08',start:'00:00',duration:1440}).durationMinutes,1440);
  for(const fields of [{start:'23:56',duration:5},{start:'23:55',duration:6},{start:'24:00',duration:5},{start:'10:00',duration:4},{start:'10:00',duration:5.5},{start:'10:00',duration:60,status:'unknown'},{start:'10:00',duration:60,notes:'x'.repeat(5001)}])assert.throws(()=>Core.values({title:'Событие',date:'2026-12-08',...fields}));
  assert.equal(Core.time(1440),'24:00');assert.equal(Core.minutes('24:00',true),1440);assert.equal(Core.minutes('24:00'),null);
});
test('moving uses a snapped delta, preserves duration and crosses dates without timezone conversion',()=>{
  const original=event({date:'2026-12-31'}),snapshot=copy(original);
  assert.deepEqual(Core.proposal(original,{deltaMinutes:23,deltaDays:1,step:15}),{date:'2027-01-01',startMinute:630,durationMinutes:60});
  assert.deepEqual(Core.proposal(original,{deltaMinutes:-9999,deltaDays:0,step:15}),{date:'2026-12-31',startMinute:0,durationMinutes:60});
  assert.equal(Core.proposal(original,{deltaMinutes:9999}).startMinute,1380);assert.deepEqual(original,snapshot);
});
for(const step of [5,15,30,60])test('both resize edges respect day bounds and preserve the opposite edge at step '+step,()=>{
  const original=event(),end=original.startMinute+original.durationMinutes;
  const top=Core.proposal(original,{deltaMinutes:step,deltaDays:2,mode:'resize-start',step});
  assert.equal(top.date,original.date);assert.equal(top.startMinute+top.durationMinutes,end);
  const bottom=Core.proposal(original,{deltaMinutes:step,deltaDays:2,mode:'resize-end',step});
  assert.equal(bottom.startMinute,original.startMinute);assert.equal(bottom.durationMinutes,60+step);
  assert.equal(Core.proposal(original,{deltaMinutes:9999,mode:'resize-start',step}).durationMinutes,5);
  assert.equal(Core.proposal(original,{deltaMinutes:-9999,mode:'resize-start',step}).startMinute,0);
  assert.equal(Core.proposal(original,{deltaMinutes:9999,mode:'resize-end',step}).durationMinutes,840);
  assert.equal(Core.proposal(original,{deltaMinutes:-9999,mode:'resize-end',step}).durationMinutes,5);
});
test('overlap excludes cancellations and exact adjacency but includes completed events',()=>{
  const entries=[event(),event({id:'done',startMinute:660,status:'done'}),event({id:'cancelled',startMinute:720,status:'cancelled'})];
  assert.deepEqual(Core.overlaps(entries,event({id:'new',startMinute:660,durationMinutes:60})).map(row=>row.id),['done']);
  assert.deepEqual(Core.overlaps(entries,event({id:'new',startMinute:720,durationMinutes:60})),[]);
  assert.deepEqual(Core.overlaps(entries,event({id:'new',status:'cancelled'})),[]);
  assert.deepEqual(Core.overlaps(entries,event()),[]);
});
test('overlap lanes are allocated by connected clusters without mutating records',()=>{
  const entries=[event({id:'a',startMinute:600,durationMinutes:60}),event({id:'b',startMinute:630,durationMinutes:60}),event({id:'c',startMinute:660,durationMinutes:30}),event({id:'d',startMinute:720,durationMinutes:30})],before=copy(entries);
  const clusters=Core.clusters(entries);assert.equal(clusters.length,2);assert.equal(clusters[0].lanes,2);assert.equal(clusters[0].rows[2].lane,0);assert.equal(clusters[1].lanes,1);assert.deepEqual(entries,before);
});
test('visible hours expand outward to retain early and late scheduled events',()=>{
  assert.deepEqual(Core.visibleRange({start:480,end:1320},[event({startMinute:365,durationMinutes:20}),event({id:'late',startMinute:1390,durationMinutes:50}),event({id:'cancel',startMinute:0,status:'cancelled'})]),{start:360,end:1440});
  assert.deepEqual(Core.preferences({start:900,end:600,step:17,confirm:'false'}),{start:480,end:1320,step:15,confirm:true,view:'week'});
});
test('create/update/delete and Undo preserve IDs, extension fields and monotonic revisions',()=>{
  const entries=[],created=Core.create(entries,{title:'Работа',date:'2026-12-08',start:'10:00',duration:60},'2026-12-08T07:00:00Z');
  entries[0].extra={kept:'yes'};const original=copy(entries[0]);
  const changed=Core.update(entries,original,{date:'2026-12-09',startMinute:630},'2026-12-08T07:01:00Z');
  assert.equal(entries[0].id,original.id);assert.equal(entries[0].revision,1);assert.deepEqual(entries[0].extra,{kept:'yes'});
  Core.undo(entries,changed,'2026-12-08T07:02:00Z');assert.equal(entries[0].date,original.date);assert.equal(entries[0].revision,2);assert.deepEqual(entries[0].extra,{kept:'yes'});
  const removed=Core.remove(entries,copy(entries[0]));assert.equal(entries.length,0);Core.undo(entries,removed);assert.equal(entries[0].revision,3);assert.deepEqual(entries[0].extra,{kept:'yes'});
  const freshCreate=Core.create(entries,{title:'Другое',date:'2026-12-08',start:'12:00',duration:30});Core.undo(entries,freshCreate);assert.equal(entries.length,1);
  assert.equal(created.after.revision,0);
});
test('stale edits and Undo never overwrite a later change or resurrect over an existing record',()=>{
  const entries=[event()],old=copy(entries[0]),change=Core.update(entries,old,{title:'Новое'});
  const before=copy(entries);assert.throws(()=>Core.update(entries,old,{title:'Устаревшее'}),/изменилось/);assert.deepEqual(entries,before);
  entries[0].revision++;entries[0].notes='Новейшее';const current=copy(entries);assert.throws(()=>Core.undo(entries,change),/изменилось/);assert.deepEqual(entries,current);
  const removed=Core.remove(entries,copy(entries[0]));entries.push(event());assert.throws(()=>Core.undo(entries,removed),/уже существует/);
});
test('failed validations do not mutate a schedule or unrelated weekly task records',()=>{
  const entries=[event()],before=copy(entries),weekly={Понедельник:[{text:'Исходная задача',done:false}]},weeklyBefore=copy(weekly);
  assert.throws(()=>Core.update(entries,event(),{durationMinutes:2000}));assert.deepEqual(entries,before);assert.deepEqual(weekly,weeklyBefore);
});
