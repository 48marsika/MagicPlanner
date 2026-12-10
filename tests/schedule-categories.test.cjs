const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../schedule-categories.js');
const Schedule=require('../schedule.js');
const clone=value=>JSON.parse(JSON.stringify(value));
const category=(extra={})=>({id:'category-one',name:'Спорт',color:'green',archived:false,revision:0,...extra});
const event=(extra={})=>({id:'entry-one',title:'Тестовое событие',date:'2026-12-07',startMinute:600,durationMinutes:50,notes:'',status:'scheduled',kind:'personal',color:'blue',recurrence:'weekly',revision:0,categoryId:'category-one',...extra});

test('category create, rename and color changes retain stable IDs without editing assigned entries',()=>{
  const records=[],created=Core.create(records,{name:'  Спорт  ',color:'green'}),entries=[event({categoryId:created.after.id})],before=clone(entries);
  const renamed=Core.update(records,clone(records[0]),{name:'Движение',color:'pink'});assert.equal(records[0].id,created.after.id);assert.equal(records[0].name,'Движение');assert.equal(records[0].color,'pink');assert.equal(records[0].revision,1);assert.deepEqual(entries,before);
  Core.undo(records,renamed,entries);assert.equal(records[0].name,'Спорт');assert.equal(records[0].revision,2);assert.deepEqual(entries,before);
});

test('archiving and its targeted Undo preserve assignments and later independent lesson changes',()=>{
  const records=[category()],entries=[event()],change=Core.update(records,clone(records[0]),{archived:true});entries[0].notes='Поздняя заметка';const before=clone(entries);
  assert.equal(records[0].archived,true);Core.undo(records,change,entries);assert.equal(records[0].archived,false);assert.deepEqual(entries,before);
  assert.throws(()=>Core.undo(records,change,entries),/изменилась/);
});

test('category CAS rejects stale edits and Undo, while restoring legacy catalog metadata',()=>{
  const records=[{id:'legacy',name:'Прежняя',color:'accent',extension:{kept:true}}],old=clone(records[0]),change=Core.update(records,old,{name:'Новая'});assert.equal(records[0].revision,1);assert.throws(()=>Core.update(records,old,{color:'red'}),/изменилась/);
  Core.undo(records,change);assert.equal(records[0].revision,2);assert.deepEqual(records[0].extension,{kept:true});
  const later=Core.update(records,clone(records[0]),{color:'red'});Core.update(records,clone(records[0]),{name:'Последняя'});const before=clone(records);assert.throws(()=>Core.undo(records,later),/изменилась/);assert.deepEqual(records,before);
  const bounded=[category({revision:Number.MAX_SAFE_INTEGER-1})],last=Core.update(bounded,clone(bounded[0]),{name:'Предел версии'}),snapshot=clone(bounded);assert.throws(()=>Core.undo(bounded,last),/версию/);assert.deepEqual(bounded,snapshot);
});

test('Undo of category creation cannot leave a dangling raw or occurrence assignment',()=>{
  for(const exception of [false,true]){
    const records=[],change=Core.create(records,{name:'Учёба',color:'blue'}),id=records[0].id,entries=[exception?event({categoryId:null,exceptions:{'2026-12-14':{categoryId:id,revision:1}}}):event({categoryId:id})];
    assert.throws(()=>Core.undo(records,change,entries),/используется/);assert.equal(records.length,1);Core.undo(records,change,[]);assert.equal(records.length,0);
  }
});

test('combined kind/category filters are pure, include uncategorized legacy entries and default to all',()=>{
  const entries=[event(),event({id:'work',kind:'work'}),event({id:'blank',categoryId:null}),event({id:'legacy',kind:undefined,categoryId:undefined})],before=clone(entries);
  assert.equal(Core.filter(entries,{}).length,4);assert.deepEqual(Core.filter(entries,{kind:'work',category:'category-one'}).map(item=>item.id),['work']);assert.deepEqual(Core.filter(entries,{kind:'personal',category:'none'}).map(item=>item.id),['blank','legacy']);assert.equal(Core.filter(entries,{kind:'bad',category:'javascript:bad()'}).length,4);assert.deepEqual(clone(entries),before);
});

test('category values and preference keys use bounded text, palette keys and safe identifiers',()=>{
  assert.deepEqual(Core.preferences(),{kind:'all',category:'all'});assert.equal(Core.safeId('category:one'),true);
  for(const id of ['all','none','__proto__','bad name','x'.repeat(161)])assert.equal(Core.safeId(id),false);
  for(const input of [{name:''},{name:'x'.repeat(121)},{name:'Один',color:'#abcdef'},{name:'Один',archived:'true'}])assert.throws(()=>Core.values(input));
  assert.equal(Core.values({name:'<b>обычный текст</b>'}).name,'<b>обычный текст</b>');
});

test('category assignments transport through weekly projection and one-off copy with explicit occurrence clearing',()=>{
  const entries=[event()],original=Schedule.findOccurrence(entries,'entry-one@2026-12-14');Schedule.update(entries,original,{categoryId:null});
  assert.equal(Schedule.findOccurrence(entries,'entry-one@2026-12-14').categoryId,null);assert.equal(Schedule.findOccurrence(entries,'entry-one@2026-12-21').categoryId,'category-one');assert.equal(entries[0].exceptions['2026-12-14'].categoryId,null);
  const change=Schedule.copy(entries,Schedule.findOccurrence(entries,'entry-one@2026-12-21'),{date:'2026-12-22'});assert.equal(change.after.categoryId,'category-one');assert.equal(change.after.recurrence,'none');
  for(const categoryId of ['bad id','constructor',12])assert.throws(()=>Schedule.values({...event(),categoryId}),/категорию/);
});
