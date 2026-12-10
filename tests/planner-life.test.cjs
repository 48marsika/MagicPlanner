const test=require('node:test');const assert=require('node:assert/strict');const C=require('../planner-life.js');
const days=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'],copy=v=>JSON.parse(JSON.stringify(v));
const seed=()=>({weekStart:'2026-12-07',week:Object.fromEntries(days.map(day=>[day,[]])),inbox:[],scheduledWeekTasks:[],scheduleEntries:[]});
const life=()=>({version:1,dailyPins:{},taskEvents:[],trips:[]});
test('canonical task moves preserve the same object, all fields, deferred date and scheduled wrapper metadata',()=>{
 const s=seed(),task={id:'a',text:'Исходная задача',done:false,goalId:0,plannerSection:'work',returnOn:'2026-12-20',extension:{keep:true}};s.week[days[0]].push(task);C.moveTask(s,{kind:'task',id:'a'},{date:'2027-01-03'});assert.equal(s.scheduledWeekTasks[0].task,task);assert.equal(s.week[days[0]].length,0);assert.equal(task.returnOn,'2026-12-20');s.scheduledWeekTasks[0].extension={wrapper:true};C.moveTask(s,{kind:'task',id:'a'},{date:'2027-01-04'});assert.deepEqual(s.scheduledWeekTasks[0].extension,{wrapper:true});C.moveTask(s,{kind:'task',id:'a'},{date:null});assert.equal(s.inbox[0],task);assert.deepEqual(task,{id:'a',text:'Исходная задача',done:false,goalId:0,plannerSection:'work',returnOn:'2026-12-20',extension:{keep:true}});
 C.moveTask(s,{kind:'task',id:'a'},{date:'2026-12-09',section:'personal',returnOn:null});assert.equal(s.week[days[2]][0],task);assert.equal(task.returnOn,undefined);assert.equal(task.plannerSection,'personal');
});
test('invalid or ambiguous task moves are rejected before changing any source collection',()=>{
 const s=seed();s.inbox=[{id:'a',text:'A',done:false},{id:'a',text:'B',done:false}];const before=copy(s);assert.throws(()=>C.moveTask(s,{kind:'task',id:'a'},{date:'2026-12-10'}));assert.deepEqual(s,before);assert.throws(()=>C.moveTask(s,{kind:'task',id:'a'},{date:'2026-02-31'}));assert.deepEqual(s,before);
});
test('Life metadata is optional and its own schema rejects unknown keys, unsafe references and excessive pins',()=>{
 const s=seed();s.inbox=[{text:'Без ID',done:false}];const before=copy(s);C.validateState(s);C.taskRows(s);assert.deepEqual(s,before);assert.equal(s.inbox[0].id,undefined);
 const good={...copy(s),lifePlan:life()};good.lifePlan.dailyPins['2026-12-10']=[{kind:'task',id:0},{kind:'task',id:'0'}];C.validateState(good);
 for(const mutate of [s=>s.lifePlan.extra=true,s=>s.lifePlan.dailyPins['2026-12-10'].push({kind:'task',id:'a'},{kind:'task',id:'b'}),s=>s.lifePlan.taskEvents=[{id:'l',eventId:'e',taskRef:{kind:'goal',id:'a'}}],s=>s.lifePlan.taskEvents=[{id:'l',eventId:'e',taskRef:{kind:'task',id:'a'},surprise:true}],s=>s.lifePlan.dailyPins['2026-12-10']=[{kind:'task',id:'__proto__'}],s=>s.inbox[0].plannerSection='settings',s=>s.week[days[0]].push({text:'',done:false,plannerSection:'invalid'})]){const next=copy(good);mutate(next);assert.throws(()=>C.validateState(next));}
});
test('calendar joins require personal one-off events while missing references stay valid for restoration',()=>{
 const s=seed();s.lifePlan=life();s.lifePlan.taskEvents=[{id:'link',taskRef:{kind:'task',id:'missing-task'},eventId:'missing-event'}];C.validateState(s);s.scheduleEntries=[{id:'missing-event',kind:'work',recurrence:'none'}];assert.throws(()=>C.validateState(s));s.scheduleEntries[0].kind='personal';s.scheduleEntries[0].recurrence='weekly';assert.throws(()=>C.validateState(s));s.scheduleEntries[0].recurrence='none';C.validateState(s);
});
test('trip preview preserves stable offsets and missing links without assigning task IDs or mutating sources',()=>{
 const s=seed();s.inbox=[{id:'a',text:'Документы',done:false}];const trip={id:'trip',title:'Поездка',startDate:'2026-12-20',endDate:'2026-12-25',route:'Маршрут',links:[{title:'Проверенная ссылка',url:'https://example.test/a'}],tasks:[{ref:{kind:'task',id:'a'},offsetDays:-7},{ref:{kind:'task',id:'missing'},offsetDays:-2}]};s.lifePlan={...life(),trips:[trip]};const before=copy(s),preview=C.tripPreview(s,trip,'2026-12-25');assert.equal(preview[0].date,'2026-12-18');assert.equal(preview[1].missing,true);assert.deepEqual(s,before);C.validateState(s);
 for(const mutate of [s=>s.lifePlan.trips[0].links[0].url='https://user:pass@example.test',s=>s.lifePlan.trips[0].tasks[0].extra=true,s=>s.lifePlan.trips[0].tasks[0].offsetDays=3651,s=>s.lifePlan.trips[0].extra=true]){const next=copy(s);mutate(next);assert.throws(()=>C.validateState(next));}
});
