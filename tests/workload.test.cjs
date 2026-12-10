const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../workload.js');
const Schedule=require('../schedule.js');
const clone=value=>JSON.parse(JSON.stringify(value));
const event=(extra={})=>({id:'workload-one',title:'Проверочная запись',date:'2026-12-07',startMinute:600,durationMinutes:60,notes:'',status:'scheduled',kind:'work',color:'blue',recurrence:'none',revision:0,...extra});
const snapshot=(extra={})=>({settings:{},scheduleEntries:[],weekStart:'2026-12-07',week:{Понедельник:[]},weekHistory:[],scheduledWeekTasks:[],yearGoals:[],ofzYears:{},...extra});

test('workload defaults and seasonal/weekly limits are derived without materializing settings',()=>{
  const state=snapshot(),before=clone(state);assert.deepEqual(Core.preferences(),{regularHours:45,summerHours:20,overrides:{}});
  assert.equal(Core.limit(state,'2027-05-31').hours,45);assert.equal(Core.limit(state,'2027-06-07').hours,20);assert.equal(Core.limit(state,'2027-08-30').hours,20);assert.equal(Core.limit(state,'2027-09-06').hours,45);assert.deepEqual(state,before);
  state.settings.workload={regularHours:40,summerHours:18,overrides:{'2027-06-07':0}};assert.deepEqual(Core.limit(state,'2027-06-07'),{hours:0,source:'override',hundredths:0});
});

test('configuring one week preserves other overrides and metadata, accepts Russian decimals and rejects invalid hours',()=>{
  const original={regularHours:45,summerHours:20,overrides:{'2026-12-07':30,'2026-12-14':25},extension:{kept:true}},before=clone(original);
  const next=Core.configure(original,{regularHours:'44,5',summerHours:'19',override:''},'2026-12-07');assert.equal(next.regularHours,44.5);assert.deepEqual(next.overrides,{'2026-12-14':25});assert.deepEqual(next.extension,{kept:true});assert.deepEqual(original,before);
  for(const value of ['-1','169','1.111','Infinity','NaN','',null])assert.throws(()=>Core.hours(value));
  assert.throws(()=>Core.configure(original,{regularHours:45,summerHours:20,override:1},'2026-12-08'),/понедельник/);assert.equal(Core.hours('0'),0);assert.equal(Core.hours('168'),168);
});

test('plan, entered actual and done-duration estimates are separate, with explicit zero and cancelled actual honored',()=>{
  const state=snapshot({scheduleEntries:[event({id:'lesson',status:'done'}),event({id:'zero',startMinute:660,status:'done',actualMinutes:0}),event({id:'cancel',startMinute:720,status:'cancelled',actualMinutes:25}),event({id:'work',startMinute:780,kind:'personal',activityType:'work',durationMinutes:90,actualMinutes:75}),event({id:'rest',startMinute:900,kind:'personal',activityType:'rest',durationMinutes:30,status:'done'}),event({id:'ignored',date:'2026-12-08',kind:'personal',durationMinutes:240,status:'done'})]});
  const before=clone(state),result=Core.summary(state,'2026-12-07');assert.equal(result.groups.lesson.planMinutes,120);assert.equal(result.groups.lesson.explicitMinutes,25);assert.equal(result.groups.lesson.estimatedMinutes,60);assert.equal(result.groups.work.planMinutes,90);assert.equal(result.groups.work.explicitMinutes,75);assert.equal(result.plannedWorkMinutes,210);assert.equal(result.actualWorkMinutes,160);assert.equal(result.groups.rest.planMinutes,30);assert.equal(result.groups.rest.estimatedMinutes,30);assert.equal(result.groups.ignore.planMinutes,240);assert.equal(result.eventDone,4);assert.deepEqual(state,before);
});

test('activity classification is explicit or automatically lesson/work-kind and ignored/personal-kind',()=>{
  assert.equal(Core.activity(event()),'lesson');assert.equal(Core.activity(event({kind:'personal'})),'ignore');assert.equal(Core.activity(event({kind:'work',activityType:'rest'})),'rest');assert.equal(Core.activity(event({kind:'personal',activityType:'work'})),'work');assert.equal(Core.activity(event({activityType:null})),'lesson');
  for(const input of [{activityType:'holiday'},{actualMinutes:-1},{actualMinutes:1441},{actualMinutes:1.2},{actualMinutes:'45'}])assert.throws(()=>Schedule.values({...event(),...input}));
});

test('weekly actual inherits only onto its first anchor while explicit occurrence actual and classification are preserved',()=>{
  const entries=[event({recurrence:'weekly',actualMinutes:55,activityType:'work'})],before=clone(entries);
  assert.equal(Schedule.findOccurrence(entries,'workload-one@2026-12-07').actualMinutes,55);assert.equal(Schedule.findOccurrence(entries,'workload-one@2026-12-14').actualMinutes,null);assert.deepEqual(entries,before);
  Schedule.update(entries,Schedule.findOccurrence(entries,'workload-one@2026-12-14'),{actualMinutes:70,activityType:'rest'});
  const occurrence=Schedule.findOccurrence(entries,'workload-one@2026-12-14');assert.equal(occurrence.actualMinutes,70);assert.equal(occurrence.activityType,'rest');assert.equal(Schedule.findOccurrence(entries,'workload-one@2026-12-21').actualMinutes,null);
  const change=Schedule.copy(entries,occurrence,{date:'2026-12-15'});assert.equal(change.after.actualMinutes,null);assert.equal(change.after.activityType,'rest');assert.equal(change.after.status,'scheduled');assert.equal(change.after.recurrence,'none');
});

test('workload over-limit comparisons keep fractional-hour precision and never cancel records',()=>{
  const state=snapshot({settings:{workload:{regularHours:.08,summerHours:20,overrides:{}}},scheduleEntries:[event({durationMinutes:5})]}),before=clone(state);
  assert.equal(Core.summary(state,'2026-12-07').overPlan,true);assert.deepEqual(state,before);state.settings.workload.regularHours=.1;assert.equal(Core.summary(state,'2026-12-07').overPlan,false);
  state.scheduleEntries[0].status='cancelled';state.scheduleEntries[0].actualMinutes=30;const result=Core.summary(state,'2026-12-07');assert.equal(result.overPlan,false);assert.equal(result.overActual,true);assert.equal(result.actualWorkMinutes,30);
});

test('task summary uses current or latest archived week and only explicit scheduled transfer records, deduped by stable task ID',()=>{
  const state=snapshot({week:{Понедельник:[{id:'one',text:'Готово',done:true},{text:'',done:false}]},weekHistory:[{start:'2026-11-30',tasks:{Понедельник:[{text:'Старый снимок',done:false}]}},{start:'2026-11-30',tasks:{Понедельник:[{id:'old',text:'Последний снимок',done:true}]}}],scheduledWeekTasks:[{date:'2026-12-08',task:{id:'one',text:'Повтор ссылки',done:true}},{date:'2026-12-09',task:{id:'future',text:'Назначено переносом',done:false}}]});
  const before=clone(state),current=Core.summary(state,'2026-12-07').tasks;assert.equal(current.source,'current');assert.equal(current.total,2);assert.equal(current.done,1);assert.equal(current.transfers.length,2);
  const archived=Core.summary(state,'2026-11-30').tasks;assert.equal(archived.source,'history');assert.equal(archived.total,1);assert.equal(archived.done,1);assert.equal(Core.summary(state,'2026-11-23').tasks.source,'none');assert.deepEqual(state,before);
});

test('a future scheduled task is identified as a partial plan rather than invented completed transfer history',()=>{
  const result=Core.summary(snapshot({scheduledWeekTasks:[{date:'2026-12-15',task:{text:'Записанный перенос',done:true}}]}),'2026-12-14');
  assert.equal(result.tasks.source,'scheduled');assert.equal(result.tasks.total,1);assert.equal(result.tasks.done,1);assert.equal(result.tasks.transfers.length,1);
});

test('recorded weekly moves include incoming/outgoing date or start-time changes but not resize-only or deleted occurrences',()=>{
  const entries=[event({recurrence:'weekly'})];
  Schedule.update(entries,Schedule.findOccurrence(entries,'workload-one@2026-12-07'),{date:'2026-12-15'});Schedule.update(entries,Schedule.findOccurrence(entries,'workload-one@2026-12-14'),{date:'2026-12-09'});Schedule.update(entries,Schedule.findOccurrence(entries,'workload-one@2026-12-21'),{durationMinutes:90});Schedule.remove(entries,Schedule.findOccurrence(entries,'workload-one@2026-12-28'));
  const result=Core.summary(snapshot({scheduleEntries:entries}),'2026-12-07');assert.equal(result.moves.length,2);assert.equal(result.moves.filter(move=>move.out).length,1);assert.equal(Core.summary(snapshot({scheduleEntries:entries}),'2026-12-21').moves.length,0);
});

test('weekly income uses only dated OFZ receipts once and never apportions monthly salary or student balances',()=>{
  const state=snapshot({salaryMonths:{'2026-12':{sources:[{id:'salary',name:'Месячный доход',amountCents:999999}]}},salaryPaymentHelper:{'2026-12':{checked:true}},ofzYears:{2026:{holdings:[{id:'bond-a',code:'TEST-A',received:{11:{date:'2026-12-08',amountCents:101},10:true}},{id:'bond-b',code:'TEST-B',received:{11:{date:'2026-12-09',amountCents:299}}},{id:'bond-a',code:'TEST-A',received:{11:{date:'2026-12-08',amountCents:101}}}]}}});
  const before=clone(state),result=Core.summary(state,'2026-12-07').income;assert.equal(result.totalCents,400);assert.equal(result.rows.length,2);assert.equal(result.duplicates,1);assert.equal(result.undated,1);assert.deepEqual(state,before);
  assert.equal(Core.summary(state,'2026-12-14').income.totalCents,null);assert.equal(Core.summary(snapshot({salaryMonths:state.salaryMonths}),'2026-12-07').income.totalCents,null);
});

test('conflicting duplicate receipt amounts or unsafe combined sums never yield an invented exact total',()=>{
  const state=snapshot({ofzYears:{2026:{holdings:[{id:'same',received:{11:{date:'2026-12-08',amountCents:100}}},{id:'same',received:{11:{date:'2026-12-08',amountCents:200}}}]}}});let income=Core.summary(state,'2026-12-07').income;assert.equal(income.ambiguous,true);assert.equal(income.totalCents,null);
  state.ofzYears[2026].holdings=[{id:'one',received:{11:{date:'2026-12-08',amountCents:Number.MAX_SAFE_INTEGER}}},{id:'two',received:{11:{date:'2026-12-08',amountCents:100}}}];income=Core.summary(state,'2026-12-07').income;assert.equal(income.overflow,true);assert.equal(income.totalCents,null);
});

test('goal readiness remains current and separates manual percentage from linked-record progress without mutating either',()=>{
  const state=snapshot({yearGoals:[{id:'goal-one',text:'Проверочная цель',progress:40}]}),before=clone(state),links={goals:[{id:'goal-one',title:'Проверочная цель',manualPercent:40,done:2,total:5,derivedPercent:40}]};
  const result=Core.summary(state,'2026-11-30',{goalLinks:links});assert.deepEqual(result.goals,[{id:'goal-one',title:'Проверочная цель',manualPercent:40,linkedDone:2,linkedTotal:5,derivedPercent:40}]);assert.deepEqual(state,before);assert.equal(Core.summary(state,'2026-11-30').goals[0].manualPercent,40);
});
