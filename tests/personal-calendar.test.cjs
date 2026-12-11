/* Magic Planner build: 46 */
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../personal-calendar.js'),S=require('../schedule.js'),L=require('../planner-life.js');
const copy=value=>JSON.parse(JSON.stringify(value)),days=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
const seed=()=>({settings:{},weekStart:'2026-12-07',week:Object.fromEntries(days.map(day=>[day,[]])),inbox:[],scheduledWeekTasks:[],scheduleEntries:[]});
function add(s,kind,title,date='2026-12-07',recurrence='none'){S.create(s.scheduleEntries,{title,date,start:'10:00',duration:30,notes:'Private source note',status:'scheduled',kind,color:kind==='personal'?'purple':'blue',recurrence});return s.scheduleEntries.at(-1);}

test('calendar settings are optional, strictly bounded and pure; default work background is off',()=>{
 const s=seed(),before=copy(s);C.validateState(s);assert.deepEqual(C.preferences(undefined,'2026-12-10'),{mode:'week',date:'2026-12-10',day:'2026-12-10',busy:false});assert.deepEqual(s,before);C.validateSettings({mode:'day',date:'2026-12-10',busy:true});
 for(const value of [null,[],{mode:'year',date:'2026-12-10',busy:false},{mode:'day',date:'2026-02-30',busy:false},{mode:'day',date:'2026-12-10',busy:1},{mode:'day',date:'2026-12-10',busy:false,day:'9999-01-01'},{mode:'day',date:'2026-12-10',busy:false,extra:1},JSON.parse('{"mode":"week","date":"2026-12-10","busy":false,"__proto__":{}}')])assert.throws(()=>C.validateSettings(value));
});

test('one date drives day, Monday-based week and six-row month ranges without overflowing supported years',()=>{
 assert.deepEqual(C.range('day','2026-12-10'),['2026-12-10']);assert.deepEqual(C.range('week','2026-12-10'),['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12','2026-12-13']);assert.equal(C.range('month','2026-12-10').length,42);assert.equal(C.range('month','2026-12-10')[0],'2026-11-30');assert.ok(C.range('month','9998-12-31').every(C.validDate));assert.ok(C.range('week','1900-01-01').every(C.validDate));assert.equal(C.range('week','9998-12-31').at(-1),'9998-12-31');assert.equal(C.addDays('1900-01-01',-1),null);assert.equal(C.addDays('9998-12-31',1),null);
});

test('period navigation preserves the date where possible and clamps only shorter calendar months',()=>{
 assert.equal(C.moveDate('day','2026-12-31',1),'2027-01-01');assert.equal(C.moveDate('week','2026-12-28',1),'2027-01-04');assert.equal(C.moveDate('month','2028-01-31',1),'2028-02-29');assert.equal(C.moveDate('month','2027-01-31',1),'2027-02-28');assert.equal(C.moveDate('month','9998-12-31',1),null);assert.equal(C.moveDate('day','1900-01-01',-1),null);assert.throws(()=>C.range('week','2026-02-30'));
});

test('personal weekly projection respects moved and deleted exceptions while leaving the canonical series untouched',()=>{
 const s=seed(),series=add(s,'personal','Weekly personal','2026-12-07','weekly');S.update(s.scheduleEntries,S.project(s.scheduleEntries,['2026-12-14'])[0],{date:'2026-12-15',startMinute:660});S.remove(s.scheduleEntries,S.project(s.scheduleEntries,['2026-12-21'])[0]);const before=copy(s),dates=C.range('week','2026-12-15'),rows=C.project(s,dates);assert.equal(rows.length,1);assert.equal(rows[0].entry.date,'2026-12-15');assert.equal(rows[0].entry.id,series.id+'@2026-12-14');assert.equal(C.project(s,['2026-12-21']).length,0);assert.deepEqual(s,before);assert.ok(s.scheduleEntries.every(e=>!e.id.includes('@')));
});

test('work background is opt-in and reveals no source student title, notes or student binding',()=>{
 const s=seed();const work=add(s,'work','Synthetic secret learner');work.studentName='Synthetic secret learner';work.studentId='private-id';work.studentSource='planner';add(s,'personal','Meet friend');assert.equal(C.project(s,['2026-12-07']).length,1);const rows=C.project(s,['2026-12-07'],true);assert.equal(rows.length,2);const busy=rows.find(r=>r.work);assert.equal(busy.title,'Занято · урок');assert.doesNotMatch(JSON.stringify(busy),/secret|Private source note|private-id/);work.status='cancelled';assert.equal(C.project(s,['2026-12-07'],true).length,1);
});

test('linked tasks use typed references once; date-only and legacy tasks stay visible without creating IDs',()=>{
 const s=seed();s.week[days[0]]=[{id:0,text:'Linked numeric task',done:false,plannerSection:'personal'}];s.week[days[1]]=[{id:'0',text:'Dated string task',done:false,plannerSection:'personal'}];s.inbox=[{text:'Legacy without ID',done:false,plannerSection:'personal'}];const event=add(s,'personal','Old event label','2026-12-07');s.lifePlan={version:1,dailyPins:{},taskEvents:[{id:'link',eventId:event.id,taskRef:{kind:'task',id:0}}],trips:[]};const before=copy(s),tasks=C.unassigned(s);assert.deepEqual(tasks.map(t=>t.title),['Dated string task','Legacy without ID']);assert.equal(tasks[0].date,'2026-12-08');assert.equal(C.project(s,['2026-12-07'])[0].title,'Linked numeric task');assert.deepEqual(s,before);assert.equal(s.inbox[0].id,undefined);s.scheduleEntries=[];assert.equal(C.unassigned(s).length,3);L.validateState(s);
});

test('done, work and deferred tasks do not enter the personal unscheduled strip before their return date',()=>{
 const s=seed();s.inbox=[{id:'done',text:'Done',done:true,plannerSection:'personal'},{id:'work',text:'Work',done:false,plannerSection:'work'},{id:'later',text:'Later',done:false,plannerSection:'personal',returnOn:'2026-12-20'},{id:'now',text:'Now',done:false,plannerSection:'personal'}];assert.deepEqual(C.unassigned(s,undefined,'2026-12-10').map(r=>r.title),['Now']);assert.deepEqual(C.unassigned(s,undefined,'2026-12-20').map(r=>r.title),['Later','Now']);
});
