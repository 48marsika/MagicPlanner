const test=require('node:test');
const assert=require('node:assert/strict');
const Import=require('../schedule-import.js');
const Schedule=require('../schedule.js');
const clone=value=>JSON.parse(JSON.stringify(value));
function packageData(){return {format:'magic-planner-schedule',version:1,sourceId:'test-source',group:'Учебные блоки',startWeek:'2026-12-07',items:[{key:'mon-a',weekday:0,startMinute:600,durationMinutes:50,title:'Учебный блок A',kind:'work',color:'blue',recurrence:'weekly'},{key:'tue-b',weekday:1,startMinute:720,durationMinutes:60,title:'Самостоятельный блок B',kind:'personal',color:'green',recurrence:'weekly'}]};}
const parsed=data=>Import.parseText(JSON.stringify(data||packageData()));
test('private schedule format validates weekdays, weekly fields and stable metadata without modifying the package',()=>{
  const raw=packageData(),before=JSON.stringify(raw),data=parsed(raw);
  assert.equal(data.errors.length,0);assert.equal(data.items.length,2);assert.equal(data.items[0].input.date,'2026-12-07');assert.equal(data.items[1].input.date,'2026-12-08');assert.equal(data.items[0].input.recurrence,'weekly');assert.equal(data.items[0].input.color,'blue');assert.equal(JSON.stringify(raw),before);
});
test('row errors are collected and prevent the whole import instead of importing a valid subset',()=>{
  const raw=packageData();raw.items.push({...raw.items[0],key:'bad-time',durationMinutes:2000},{...raw.items[1],key:'bad-color',color:'unknown'},{...raw.items[0],key:'bad-day',weekday:7});
  const data=parsed(raw);assert.equal(data.errors.length,3);assert.equal(data.items.length,2);const entries=[];
  assert.throws(()=>Import.append(entries,data,Import.token(entries)));assert.deepEqual(entries,[]);
  const duplicate=packageData();duplicate.items[1].key=duplicate.items[0].key;assert.equal(parsed(duplicate).errors.length,1);
});
test('unsupported headers, non-Mondays, unsafe identities and oversized packages are rejected',()=>{
  for(const change of [data=>{data.format='another-format'},data=>{data.version=2},data=>{data.startWeek='2026-12-08'},data=>{data.sourceId='constructor'},data=>{data.items=Array.from({length:2001},()=>({}))}]){const data=packageData();change(data);assert.throws(()=>parsed(data));}
  assert.throws(()=>Import.parseText('not JSON'));assert.throws(()=>Import.parseText('x'.repeat(Import.MAX_BYTES+1)));
});
test('append keeps unrelated raw records and stores one weekly series per imported item',()=>{
  const existing=[];Schedule.create(existing,{title:'Существующий блок',date:'2026-12-07',startMinute:900,durationMinutes:30});
  const before=JSON.stringify(existing),data=parsed(),result=Import.append(existing,data,Import.token(existing));
  assert.equal(JSON.stringify(existing),before);assert.equal(result.entries.length,3);assert.equal(result.added.length,2);assert.deepEqual(result.entries[0],existing[0]);
  assert.equal(result.added[0].importSource,'test-source');assert.equal(result.added[0].importKey,'mon-a');assert.equal(result.added[0].importStartWeek,'2026-12-07');assert.equal(result.added[0].importGroup,'Учебные блоки');
  assert.equal(Schedule.project(result.added,Schedule.weekDates('2026-12-14')).length,2);
});
test('source plus key is idempotent even if the package start week or manually edited record changes',()=>{
  const first=Import.append([],parsed(),Import.token([]));first.entries[0].title='Название изменено вручную';first.entries[0].revision++;
  const raw=packageData();raw.startWeek='2026-12-14';const result=Import.append(first.entries,parsed(raw),Import.token(first.entries));
  assert.equal(result.added.length,0);assert.equal(result.skipped.length,2);assert.equal(result.entries.length,2);assert.equal(result.entries[0].title,'Название изменено вручную');
});
test('schedule changes after preview fail CAS without adding any record',()=>{
  const data=parsed(),existing=[],preview=Import.plan(existing,data);Schedule.create(existing,{title:'Свежий блок',date:'2026-12-07',startMinute:500,durationMinutes:30});const before=JSON.stringify(existing);
  assert.throws(()=>Import.append(existing,data,preview.token),/изменилось/);assert.equal(JSON.stringify(existing),before);
});
test('overlap warnings remain visible but explicit import can add a planned overlap',()=>{
  const raw=packageData();raw.items[1]={...raw.items[1],weekday:0,startMinute:620,durationMinutes:30};const data=parsed(raw),preview=Import.plan([],data);
  assert.equal(preview.warnings.length,1);assert.equal(preview.added.length,2);assert.equal(Import.append([],data,preview.token).added.length,2);
  const old=[];Schedule.create(old,{title:'Ранее созданный повтор',date:'2026-11-30',startMinute:610,durationMinutes:20,recurrence:'weekly'});
  assert.ok(Import.plan(old,parsed()).warnings.length>0);
});
test('import Undo removes only unchanged imported records and refuses a later edit atomically',()=>{
  const result=Import.append([],parsed(),Import.token([]));const withExtra=result.entries.slice();Schedule.create(withExtra,{title:'Другой блок',date:'2026-12-10',startMinute:900,durationMinutes:20});
  const restored=Import.undo(withExtra,result.added);assert.equal(restored.length,1);assert.equal(restored[0].title,'Другой блок');assert.equal(withExtra.length,3);
  const changed=clone(withExtra);changed[0].notes='Изменено позже';changed[0].revision++;const before=JSON.stringify(changed);
  assert.throws(()=>Import.undo(changed,result.added),/изменена/);assert.equal(JSON.stringify(changed),before);
});
module.exports={packageData};
