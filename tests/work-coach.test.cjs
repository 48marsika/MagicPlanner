const test=require('node:test');const assert=require('node:assert/strict');
const C=require('../work-coach.js'),S=require('../schedule.js');
const clone=v=>JSON.parse(JSON.stringify(v));
const series=()=>({id:'coach-series',title:'Урок QA',date:'2026-12-07',startMinute:600,durationMinutes:60,kind:'work',color:'blue',recurrence:'weekly',notes:'',status:'scheduled',studentSource:'planner',studentId:'coach-student',studentName:'Ученик QA',revision:0,createdAt:'2026-12-01T00:00:00Z',updatedAt:'2026-12-01T00:00:00Z'});
test('work metadata is optional, bounded and pure; URL credentials, unsafe IDs and prototypes are rejected',()=>{
 const legacy={scheduleEntries:[series()]},before=clone(legacy);assert.equal(C.validateState(legacy),legacy);assert.deepEqual(legacy,before);
 const good={...legacy,workCoach:{version:1,resources:[{id:'resource-a',studentSource:'planner',studentId:'coach-student',title:'Материал QA',url:'https://example.test/lesson'}],availability:{days:[1,3],startMinute:540,endMinute:1080,bufferMinutes:10},extension:{keep:true}}};assert.equal(C.validateState(good),good);
 for(const mutate of [s=>s.workCoach.resources[0].url='javascript:alert(1)',s=>s.workCoach.resources[0].url='https://user:pass@example.test',s=>s.workCoach.resources[0].blockId='block-a',s=>s.workCoach.resources[0].studentId='__proto__',s=>s.workCoach.availability.days=[1,1],s=>s.scheduleEntries[0].lessonReview={doneText:'x'.repeat(5001),nextStep:''},s=>s.scheduleEntries[0].exceptions={'2026-12-14':{lessonReview:{doneText:'',nextStep:5}}}]){const value=clone(good);mutate(value);assert.throws(()=>C.validateState(value));}
 assert.throws(()=>C.availability(Object.create({days:[1],startMinute:540,endMinute:1080,bufferMinutes:0})));
});
test('completion updates one occurrence, never inherits reflection or actual time, and targeted Undo keeps another occurrence',()=>{
 const entries=[series()],original=S.findOccurrence(entries,'coach-series@2026-12-14');const change=C.applyReview(entries,original,{doneText:'Разобрали тему',nextStep:'Повторить правило',status:'done',actualMinutes:55},'2026-12-14T12:00:00Z');
 assert.equal(S.findOccurrence(entries,original.id).status,'done');assert.deepEqual(C.reviewOf(entries,original),{doneText:'Разобрали тему',nextStep:'Повторить правило'});
 const other=S.findOccurrence(entries,'coach-series@2026-12-21');assert.equal(other.actualMinutes,undefined);assert.equal(C.reviewOf(entries,other),null);S.update(entries,other,{title:'Новая тема'});
 S.undo(entries,change);assert.equal(S.findOccurrence(entries,original.id).status,'scheduled');assert.equal(C.reviewOf(entries,original),null);assert.equal(S.findOccurrence(entries,other.id).title,'Новая тема');
 const copy=S.copyValues(S.findOccurrence(entries,original.id));assert.equal(copy.lessonReview,undefined);assert.equal(copy.actualMinutes,null);
});
test('stale lesson reflection cannot replace a later occurrence edit',()=>{
 const entries=[series()],original=S.findOccurrence(entries,'coach-series@2026-12-14');C.applyReview(entries,original,{doneText:'Первая правка',nextStep:'',status:'done',actualMinutes:40});const before=clone(entries);
 assert.throws(()=>C.applyReview(entries,original,{doneText:'Старая правка',nextStep:'',status:'done',actualMinutes:30}));assert.deepEqual(entries,before);
});
test('a legacy series reflection belongs only to its first occurrence and can be explicitly cleared',()=>{
 const entries=[{...series(),lessonReview:{doneText:'Первое занятие',nextStep:'Повторить'}}];const first=S.findOccurrence(entries,'coach-series@2026-12-07'),next=S.findOccurrence(entries,'coach-series@2026-12-14');assert.equal(C.reviewOf(entries,first).doneText,'Первое занятие');assert.equal(C.reviewOf(entries,next),null);C.applyReview(entries,first,{doneText:'',nextStep:'',status:'done',actualMinutes:null});assert.equal(C.reviewOf(entries,first),null);assert.equal(C.validateState({scheduleEntries:entries}).scheduleEntries,entries);
});
test('free slots respect personal events, weekly moves, cancellations and buffers without materializing entries',()=>{
 const entries=[series(),{...series(),id:'personal',date:'2026-12-14',startMinute:720,durationMinutes:30,kind:'personal',recurrence:'none'}];entries[0].exceptions={'2026-12-14':{date:'2026-12-15',startMinute:660,revision:1}};
 const input={from:'2026-12-14',dayCount:2,durationMinutes:60,days:[1,2],startMinute:540,endMinute:900,bufferMinutes:15},before=clone(entries),slots=C.freeSlots(entries,input);
 assert.ok(slots.some(x=>x.date==='2026-12-14'&&x.startMinute===600),'moved occurrence frees its original slot');assert.ok(!slots.some(x=>x.date==='2026-12-15'&&x.startMinute===600),'buffer before moved occurrence is respected');assert.ok(!slots.some(x=>x.date==='2026-12-14'&&x.startMinute===690),'personal events also occupy time');assert.deepEqual(entries,before);
 entries[0].exceptions['2026-12-14'].status='cancelled';assert.ok(C.freeSlots(entries,input).some(x=>x.date==='2026-12-15'&&x.startMinute===660));
});
test('student history resolves only stable source plus ID, including an explicit occurrence reassignment',()=>{
 const entries=[series(),{...series(),id:'unbound',studentSource:null,studentId:null,title:'Ученик QA'}];entries[0].exceptions={'2026-12-14':{studentSource:'journal',studentId:'journal-a',studentName:'Другой QA',revision:1}};
 assert.deepEqual(C.studentLessons(entries,{studentSource:'journal',studentId:'journal-a'},'2026-12-14',7).map(e=>e.id),['coach-series@2026-12-14']);assert.equal(C.studentLessons(entries,{studentSource:'planner',studentId:'coach-student'},'2026-12-14',7).length,0);
 assert.throws(()=>C.studentLessons(entries,{studentSource:'planner',studentId:'coach-student'},'2026-12-14',367));
 const lessons=C.studentLessons(entries,{studentSource:'planner',studentId:'coach-student'},'2026-12-07',21);assert.equal(C.nextLesson(lessons,'2026-12-07',630).date,'2026-12-07');assert.equal(C.nextLesson(lessons,'2026-12-07',700).date,'2026-12-21','an earlier unfinished lesson is not labelled as the next lesson');
});
test('resource CRUD and Undo preserve unrelated resources and refuse a later edit',()=>{
 const resources=[],change=C.putResource(resources,{studentSource:'planner',studentId:'a',title:'Ссылка',url:'https://example.test'},null,'r1');C.putResource(resources,{studentSource:'planner',studentId:'b',title:'Блок',blockId:'block-a'},null,'r2');C.undoResource(resources,change);assert.equal(resources.length,1);assert.equal(resources[0].id,'r2');
 const edit=C.putResource(resources,{studentSource:'planner',studentId:'b',title:'Новая',blockId:'block-a'},clone(resources[0]));resources[0].title='Поздняя правка';assert.throws(()=>C.undoResource(resources,edit));assert.equal(resources[0].title,'Поздняя правка');
});
module.exports={series};
