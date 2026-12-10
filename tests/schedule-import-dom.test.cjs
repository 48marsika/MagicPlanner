const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createApp,click,change}=require('./app-fixture.cjs');
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
function packageData(){return {format:'magic-planner-schedule',version:1,sourceId:'test-ui-source',group:'Учебная группа',startWeek:'2026-12-07',items:[{key:'mon-a',weekday:0,startMinute:600,durationMinutes:50,title:'Учебный блок A',kind:'work',color:'blue',recurrence:'weekly'},{key:'tue-b',weekday:1,startMinute:720,durationMinutes:60,title:'Самостоятельный блок B',kind:'personal',color:'green',recurrence:'weekly'}]};}
async function fixture(t){const f=await createApp();t.after(()=>f.close());if(typeof f.window.initPlannerScheduleImport!=='function')f.run(fs.readFileSync(path.join(__dirname,'../schedule-import.js'),'utf8'));f.run('initPlannerScheduleImport()');return f;}
async function choose(f,data=packageData(),text){const input=f.document.getElementById('plannerScheduleImportFile');Object.defineProperty(input,'files',{configurable:true,value:[{size:1024,text:()=>text||Promise.resolve(JSON.stringify(data))}]});change(f,input);await tick();return input;}
async function apply(f){click(f,'#plannerScheduleImportApply');await tick();await tick();}
test('file preview is read-only, append is atomic and repeat import adds no duplicates',async t=>{
  const f=await fixture(t),before=f.state();await choose(f);
  assert.deepEqual(f.state(),before);assert.equal(f.document.getElementById('plannerScheduleImportDialog').open,true);assert.match(f.document.getElementById('plannerScheduleImportCount').textContent,/готово к добавлению: 2/);
  await apply(f);assert.equal(f.state().scheduleEntries.length,2);const after=f.state();const original={...before},current={...after};delete original.scheduleEntries;delete current.scheduleEntries;assert.deepEqual(current,original);
  assert.equal(after.scheduleEntries[0].recurrence,'weekly');assert.equal(after.scheduleEntries[0].importSource,'test-ui-source');
  await choose(f);assert.equal(f.document.getElementById('plannerScheduleImportApply').disabled,true);assert.match(f.document.getElementById('plannerScheduleImportCount').textContent,/уже есть: 2/);assert.equal(f.state().scheduleEntries.length,2);
});
test('one invalid row shows an errors list and disables the whole batch',async t=>{
  const f=await fixture(t),data=packageData();data.items[1].durationMinutes=2000;const before=f.state();await choose(f,data);
  assert.equal(f.document.querySelectorAll('#plannerScheduleImportErrors li').length,1);assert.equal(f.document.getElementById('plannerScheduleImportApply').disabled,true);assert.deepEqual(f.state(),before);
});
test('changed schedule requires preview refresh before merging with the latest records',async t=>{
  const f=await fixture(t);await choose(f);
  f.run(`state.scheduleEntries=Array.isArray(state.scheduleEntries)?state.scheduleEntries:[];PlannerScheduleCore.create(state.scheduleEntries,{title:'Свежий блок',date:'2026-12-10',startMinute:900,durationMinutes:20});save();`);
  click(f,'#plannerScheduleImportApply');assert.equal(f.state().scheduleEntries.length,1);assert.match(f.document.getElementById('plannerScheduleImportPreviewStatus').textContent,/изменилось/);
  click(f,'#plannerScheduleImportRefresh');await apply(f);assert.equal(f.state().scheduleEntries.length,3);assert.ok(f.state().scheduleEntries.some(entry=>entry.title==='Свежий блок'));
});
test('async file reads are scoped and the latest selected file wins',async t=>{
  const f=await fixture(t);let firstResolve;const first=new Promise(resolve=>{firstResolve=resolve});await choose(f,packageData(),first);
  const second=packageData();second.sourceId='newer-ui-source';second.group='Последний файл';await choose(f,second);firstResolve(JSON.stringify(packageData()));await tick();
  assert.equal(f.document.getElementById('plannerScheduleImportGroup').textContent,'Последний файл');
  click(f,'[data-schedule-import-close]');let pendingResolve;await choose(f,packageData(),new Promise(resolve=>{pendingResolve=resolve}));
  await f.window.MagicPlannerPersistence.switchAccount('other-account');pendingResolve(JSON.stringify(packageData()));await tick();
  assert.equal(f.document.getElementById('plannerScheduleImportDialog').open,false);assert.equal(f.state().scheduleEntries?.length||0,0);assert.equal(f.document.getElementById('plannerScheduleImportGroup').textContent,'');
});
test('preview owner changes cancel stale commits and completed imports offer safe Undo',async t=>{
  const f=await fixture(t);await choose(f);await f.window.MagicPlannerPersistence.switchAccount('new-account');f.document.getElementById('plannerScheduleImportApply').onclick();assert.equal(f.state().scheduleEntries?.length||0,0);
  await choose(f);await apply(f);assert.equal(f.state().scheduleEntries.length,2);
  f.run(`PlannerScheduleCore.create(state.scheduleEntries,{title:'Другой блок',date:'2026-12-10',startMinute:900,durationMinutes:20});save();`);
  click(f,'#undoDelete');assert.equal(f.state().scheduleEntries.length,1);assert.equal(f.state().scheduleEntries[0].title,'Другой блок');
  await choose(f);await apply(f);f.run(`const edited=state.scheduleEntries.find(entry=>entry.importSource==='test-ui-source');edited.notes='Более поздняя правка';edited.revision++;save();`);
  const before=f.state();click(f,'#undoDelete');assert.deepEqual(f.state(),before);assert.match(f.document.getElementById('toast').textContent,/изменена|нельзя/);
});
test('checkpoint runs before append and account or schedule changes during it cancel the commit',async t=>{
  const f=await fixture(t);await choose(f);let release;
  const P=f.window.MagicPlannerPersistence,original=P.checkpoint;
  P.checkpoint=()=>new Promise(resolve=>{release=resolve});click(f,'#plannerScheduleImportApply');
  assert.equal(f.state().scheduleEntries?.length||0,0);assert.equal(f.document.getElementById('plannerScheduleImportApply').disabled,true);
  await P.switchAccount('checkpoint-account');release();await tick();assert.equal(f.state().scheduleEntries?.length||0,0);
  P.checkpoint=original;await choose(f);P.checkpoint=()=>new Promise(resolve=>{release=resolve});click(f,'#plannerScheduleImportApply');
  f.run(`state.scheduleEntries=[];PlannerScheduleCore.create(state.scheduleEntries,{title:'Новая запись во время копирования',date:'2026-12-10',startMinute:900,durationMinutes:20});save();`);
  release();await tick();assert.equal(f.state().scheduleEntries.length,1);assert.match(f.document.getElementById('plannerScheduleImportPreviewStatus').textContent,/изменилось/);P.checkpoint=original;
});
test('cancelling a pending checkpoint releases buttons and a new preview can commit before the old checkpoint finishes',async t=>{
  const f=await fixture(t);await choose(f);let release;
  const P=f.window.MagicPlannerPersistence,original=P.checkpoint;
  P.checkpoint=()=>new Promise(resolve=>{release=resolve});click(f,'#plannerScheduleImportApply');
  assert.equal(f.document.getElementById('plannerScheduleImportApply').disabled,true);
  click(f,'[data-schedule-import-close]');
  assert.equal(f.document.getElementById('plannerScheduleImportDialog').open,false);assert.equal(f.document.getElementById('plannerScheduleImportRefresh').disabled,false);
  P.checkpoint=original;await choose(f);assert.equal(f.document.getElementById('plannerScheduleImportApply').disabled,false);
  await apply(f);assert.equal(f.state().scheduleEntries.length,2);
  release();await tick();assert.equal(f.state().scheduleEntries.length,2,'the cancelled operation must never append a second batch');
});
test('a failed checkpoint leaves data unchanged and enables a deliberate retry',async t=>{
  const f=await fixture(t);await choose(f);const before=f.state(),P=f.window.MagicPlannerPersistence,original=P.checkpoint;
  P.checkpoint=async()=>{throw new Error('Не удалось создать защитную копию.');};await apply(f);
  assert.deepEqual(f.state(),before);assert.match(f.document.getElementById('plannerScheduleImportPreviewStatus').textContent,/защитную копию/);
  assert.equal(f.document.getElementById('plannerScheduleImportApply').disabled,false);assert.equal(f.document.getElementById('plannerScheduleImportRefresh').disabled,false);
  P.checkpoint=original;await apply(f);assert.equal(f.state().scheduleEntries.length,2);
});
