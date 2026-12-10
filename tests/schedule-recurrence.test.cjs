const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../schedule.js');
const clone=value=>JSON.parse(JSON.stringify(value));
function fixture(){
  const entries=[];
  Core.create(entries,{title:'Регулярное занятие',date:'2026-12-07',start:'10:00',duration:50,notes:'Общая заметка',status:'scheduled',kind:'work',color:'blue',recurrence:'weekly'},'2026-12-01T10:00:00Z');
  return {entries,series:entries[0]};
}
const at=(entries,date)=>Core.project(entries,[date]).find(entry=>entry.occurrenceDate===date);
test('one weekly record projects indefinitely only onto requested dates and never before its first date',()=>{
  const {entries,series}=fixture(),before=clone(entries);
  assert.equal(Core.project(entries,Core.weekDates('2026-11-30')).length,0);
  for(const date of ['2026-12-07','2026-12-14','2027-01-04','2030-01-07']){
    const projected=Core.project(entries,Core.weekDates(date));assert.equal(projected.length,1);
    assert.equal(projected[0].id,series.id+'@'+date);assert.equal(projected[0].seriesId,series.id);assert.equal(projected[0].durationMinutes,50);assert.equal(projected[0].kind,'work');assert.equal(projected[0].color,'blue');
  }
  assert.equal(entries.length,1);assert.deepEqual(entries,before);assert.equal(Object.hasOwn(series,'seriesId'),false);
});
test('moving an occurrence creates a minimal exception and does not move its weekly template or other weeks',()=>{
  const {entries,series}=fixture(),original=at(entries,'2026-12-14');
  Core.update(entries,original,{date:'2026-12-15',startMinute:660});
  assert.equal(series.date,'2026-12-07');assert.equal(series.startMinute,600);assert.equal(entries.length,1);
  const exception=series.exceptions['2026-12-14'];assert.equal(exception.date,'2026-12-15');assert.equal(exception.startMinute,660);assert.equal(Object.hasOwn(exception,'title'),false);assert.equal(Object.hasOwn(exception,'kind'),false);
  assert.equal(Core.project(entries,['2026-12-14']).length,0);
  const moved=Core.project(entries,['2026-12-15'])[0];assert.equal(moved.occurrenceDate,'2026-12-14');assert.equal(moved.startMinute,660);
  assert.equal(at(entries,'2026-12-21').startMinute,600);assert.equal(at(entries,'2026-12-07').date,'2026-12-07');assert.ok(entries.every(entry=>!entry.id.includes('@')));
});
test('individual removal suppresses only one occurrence and Undo restores it with a monotonic exception revision',()=>{
  const {entries,series}=fixture(),change=Core.remove(entries,at(entries,'2026-12-14'));
  assert.equal(series.exceptions['2026-12-14'].deleted,true);assert.equal(Core.project(entries,['2026-12-14']).length,0);assert.ok(at(entries,'2026-12-21'));
  Core.undo(entries,change);const restored=at(entries,'2026-12-14');assert.ok(restored);assert.equal(restored.revision,2);assert.equal(series.exceptions['2026-12-14'].deleted,undefined);
});
test('occurrence Undo preserves later independent exceptions and rejects a second Undo or a later edit of the same occurrence',()=>{
  const {entries,series}=fixture();
  const first=Core.update(entries,at(entries,'2026-12-14'),{startMinute:630});
  Core.update(entries,at(entries,'2026-12-21'),{color:'green',kind:'personal',notes:'Личное изменение'});
  const later=clone(series.exceptions['2026-12-21']);Core.undo(entries,first);
  assert.deepEqual(series.exceptions['2026-12-21'],later);assert.equal(at(entries,'2026-12-14').startMinute,600);assert.equal(at(entries,'2026-12-21').color,'green');
  assert.throws(()=>Core.undo(entries,first),/изменились/);
  const change=Core.update(entries,at(entries,'2026-12-14'),{startMinute:645});Core.update(entries,at(entries,'2026-12-14'),{startMinute:660});const before=clone(entries);
  assert.throws(()=>Core.undo(entries,change),/изменились/);assert.deepEqual(entries,before);
});
test('independent occurrence edits can use an old overall series revision, while same-occurrence or base-series changes are rejected',()=>{
  const {entries,series}=fixture(),first=at(entries,'2026-12-14'),second=at(entries,'2026-12-21');
  Core.update(entries,first,{notes:'Правка первой недели'});Core.update(entries,second,{notes:'Правка второй недели'});
  assert.equal(at(entries,'2026-12-21').notes,'Правка второй недели');assert.throws(()=>Core.update(entries,first,{notes:'Устаревшее'}),/изменились/);
  const old=at(entries,'2026-12-28');Core.update(entries,clone(series),{title:'Новая общая тема'});assert.throws(()=>Core.update(entries,old,{title:'Старый черновик'}),/изменились/);
});
test('whole-series edits rebase valid anchor keys but preserve individually moved dates and deleted occurrences',()=>{
  const {entries,series}=fixture();
  Core.update(entries,at(entries,'2026-12-14'),{date:'2026-12-16',startMinute:660});Core.remove(entries,at(entries,'2026-12-21'));
  const changed=Core.update(entries,clone(series),{date:'2026-12-08',startMinute:540,title:'Общая новая тема',color:'purple'});
  const current=entries[0];assert.equal(current.date,'2026-12-08');assert.ok(current.exceptions['2026-12-15']);assert.equal(current.exceptions['2026-12-15'].date,'2026-12-16');assert.equal(current.exceptions['2026-12-22'].deleted,true);
  const moved=Core.project(entries,['2026-12-16'])[0];assert.equal(moved.title,'Общая новая тема');assert.equal(moved.color,'purple');assert.equal(moved.startMinute,660);
  assert.equal(Core.project(entries,['2026-12-22']).length,0);Core.undo(entries,changed);assert.equal(entries[0].date,'2026-12-07');assert.ok(entries[0].exceptions['2026-12-14']);
});
test('invalid effective exception bounds reject a whole-series update atomically',()=>{
  const {entries,series}=fixture();Core.update(entries,at(entries,'2026-12-14'),{startMinute:1380});const before=clone(entries);
  assert.throws(()=>Core.update(entries,clone(series),{durationMinutes:120}),/24:00/);assert.deepEqual(entries,before);
});
test('weekly to single conversion removes active exceptions and whole-series Undo restores them without erasing later changes',()=>{
  const {entries,series}=fixture();Core.remove(entries,at(entries,'2026-12-14'));
  const changed=Core.update(entries,clone(series),{recurrence:'none'});assert.equal(entries[0].exceptions,undefined);assert.equal(Core.project(entries,Core.weekDates('2026-12-14')).length,0);
  Core.undo(entries,changed);assert.equal(entries[0].recurrence,'weekly');assert.equal(entries[0].exceptions['2026-12-14'].deleted,true);
  const changedAgain=Core.update(entries,clone(entries[0]),{recurrence:'none'});Core.update(entries,clone(entries[0]),{title:'Поздняя правка'});const before=clone(entries);assert.throws(()=>Core.undo(entries,changedAgain),/изменилось/);assert.deepEqual(entries,before);
});
test('overlap detection projects weekly templates and retains another occurrence of the same series when moving across weeks',()=>{
  const {entries}=fixture(),original=at(entries,'2026-12-07'),candidate={...original,date:'2026-12-14'};
  const conflicts=Core.overlaps(entries,candidate,original.id);assert.equal(conflicts.length,1);assert.equal(conflicts[0].occurrenceDate,'2026-12-14');
  Core.update(entries,original,{date:'2026-12-14'});assert.equal(Core.project(entries,['2026-12-14']).length,2);
  assert.equal(Core.overlaps(entries,{...candidate,status:'cancelled'},original.id).length,0);
});
test('category, color and repetition are independent enums and legacy single events stay unchanged when projected',()=>{
  const clean=Core.values({title:'Личное занятие',date:'2026-12-08',start:'10:00',duration:50,kind:'personal',color:'blue',recurrence:'weekly'});assert.equal(clean.kind,'personal');assert.equal(clean.color,'blue');assert.equal(clean.recurrence,'weekly');
  for(const fields of [{color:'#123456'},{kind:'regular'},{recurrence:'daily'}])assert.throws(()=>Core.values({...clean,...fields}));
  const legacy={id:'legacy',title:'Прежнее',date:'2026-12-08',startMinute:600,durationMinutes:60,notes:'',status:'scheduled',revision:0};assert.deepEqual(Core.project([legacy],['2026-12-08']),[legacy]);
});

test('a weekly change checks known future single events and repeat-only conversions without changing date-only overlaps',()=>{
  const {entries,series}=fixture();series.recurrence='none';
  const future={id:'future',...Core.values({...series,date:'2026-12-21',recurrence:'none'}),revision:0};entries.push(future);
  const input={...series,recurrence:'weekly'},before=clone(entries);
  assert.equal(Core.overlaps(entries,input,series.id).length,0);
  assert.equal(Core.changeConflicts(entries,input,clone(series))[0].id,'future');assert.deepEqual(entries,before);
  assert.equal(Core.changeConflicts(entries,{...input,status:'cancelled'},clone(series)).length,0);
  assert.equal(Core.changeConflicts([{...future,status:'cancelled'}],input).length,0);
});

test('weekly conflicts find a future common pattern beyond finite deleted or moved exceptions',()=>{
  const {entries,series}=fixture();Core.remove(entries,at(entries,'2026-12-07'));Core.remove(entries,at(entries,'2026-12-14'));
  const input={...Core.values(series),date:'2026-12-14'};
  const conflicts=Core.changeConflicts(entries,input);assert.ok(conflicts.some(entry=>entry.occurrenceDate==='2026-12-21'));
  assert.equal(Core.changeConflicts(entries,{...input,date:'2026-12-15'}).length,0);
  assert.equal(Core.changeConflicts(entries,{...input,startMinute:650}).length,0);
});

test('series conflict checks include moved-in exceptions and same-series overlaps without materializing either series',()=>{
  const {entries,series}=fixture();Core.update(entries,at(entries,'2026-12-14'),{date:'2026-12-15',startMinute:660});
  const before=clone(entries),input={...Core.values(series),date:'2026-12-08',startMinute:660};
  assert.ok(Core.changeConflicts(entries,input).some(entry=>entry.occurrenceDate==='2026-12-14'&&entry.date==='2026-12-15'));assert.deepEqual(entries,before);
  Core.update(entries,at(entries,'2026-12-21'),{date:'2026-12-28',startMinute:660});
  const changed={...Core.values(series),startMinute:660};
  assert.ok(Core.changeConflicts(entries,changed,clone(series)).some(entry=>entry.date==='2026-12-28'));
});

test('a cancelled weekly base still checks its explicitly active exceptions when the series is changed',()=>{
  const {entries,series}=fixture();Core.update(entries,at(entries,'2026-12-21'),{status:'done'});
  const inactive={...Core.values(series),status:'cancelled'},other={id:'one-off',...Core.values({...series,date:'2026-12-21',recurrence:'none'}),revision:0};entries.push(other);
  assert.ok(Core.changeConflicts(entries,inactive,clone(series)).some(entry=>entry.id==='one-off'));
});
