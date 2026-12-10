const test=require('node:test');const assert=require('node:assert/strict');const C=require('../today-schedule.js'),S=require('../schedule.js');
const clone=v=>JSON.parse(JSON.stringify(v));
const entry=(extra={})=>({id:'day-a',title:'Урок QA',date:'2026-12-10',startMinute:600,durationMinutes:50,notes:'',status:'scheduled',kind:'work',color:'blue',recurrence:'none',revision:0,...extra});
test('today is the current Moscow day across midnight independently of any selected planner period',()=>{
 assert.deepEqual(C.dateParts(new Date('2026-12-10T20:59:00Z')),{date:'2026-12-10',minute:1439});assert.deepEqual(C.dateParts(new Date('2026-12-10T21:00:00Z')),{date:'2026-12-11',minute:0});
});
test('one-day projection shares recurring exceptions, cancellations and colours without materializing or editing records',()=>{
 const records=[entry({id:'outgoing',recurrence:'weekly',exceptions:{'2026-12-10':{date:'2026-12-11',revision:1}}}),entry({id:'incoming',date:'2026-12-03',recurrence:'weekly',color:'pink',exceptions:{'2026-12-03':{date:'2026-12-10',startMinute:700,revision:1},'2026-12-10':{deleted:true,revision:1}}}),entry({id:'cancelled',status:'cancelled',color:'orange'})],before=clone(records),data=C.model(records,new Date('2026-12-10T09:00:00Z'));
 assert.deepEqual(data.events,S.project(records,['2026-12-10']));assert.deepEqual(data.events.map(e=>e.id),['cancelled','incoming@2026-12-03']);assert.equal(data.events[1].color,'pink');assert.deepEqual(records,before);
});
test('the time axis includes late-night events and overlap lanes use the same fifty-minute scale as Work',()=>{
 const records=[entry({startMinute:5}),entry({id:'overlap',startMinute:10}),entry({id:'late',startMinute:1390,durationMinutes:50})],data=C.model(records,new Date('2026-12-10T10:00:00Z'),{},500);
 assert.equal(data.range.start,0);assert.equal(data.range.end,1440);assert.equal(data.events[0].durationMinutes*data.px,40);assert.equal(data.clusters[0].lanes,2);assert.equal(data.clusters[0].grouped,false);assert.equal(C.model(records,new Date('2026-12-10T10:00:00Z'),{},180).clusters[0].grouped,true);
});
test('pointer geometry snaps and clamps through the shared schedule proposal without moving to another day or writing',()=>{
 const original=entry(),before=clone(original);assert.deepEqual(C.proposal(original,24,'move',{step:15}),{date:'2026-12-10',startMinute:630,durationMinutes:50});assert.deepEqual(C.proposal(original,100,'resize-start',{step:15}),{date:'2026-12-10',startMinute:645,durationMinutes:5});assert.equal(C.proposal(entry({startMinute:1390}),200,'move').startMinute,1390);assert.equal(C.proposal(original,12,'resize-end',{step:15}).durationMinutes,65);assert.deepEqual(original,before);assert.throws(()=>C.proposal(original,NaN));
});
