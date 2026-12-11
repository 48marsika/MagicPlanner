const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../project-week.js');
const P=require('../project-planning.js');
const clone=value=>JSON.parse(JSON.stringify(value));
const meta=(deadline=null,dependsOn=[])=>({milestone:false,deadline,dependsOn});
const seed=()=>({molvaCards:[],lipchankaCards:[],peresvetCards:[],yearGoals:[{id:'goal',progress:47}],expenses:[{id:'expense',amount:12345}],scheduleStudents:[{id:'student',name:'Проверочный ученик'}]});
const card=(id,title,deadline,extra={})=>({id,title,stage:'next',note:'',planning:meta(deadline),...extra});

test('calendar helpers use Monday and exact calendar dates across leap years, year ends and daylight changes',()=>{
 assert.equal(C.weekStart('2026-12-07'),'2026-12-07');assert.equal(C.weekStart('2026-12-13'),'2026-12-07');assert.equal(C.weekStart('2027-01-01'),'2026-12-28');
 assert.equal(C.weekStart('1900-01-01'),'1900-01-01');assert.equal(C.addDays('2028-02-28',1),'2028-02-29');assert.equal(C.addDays('2028-02-29',1),'2028-03-01');assert.equal(C.addDays('1900-02-28',1),'1900-03-01');
 for(const zone of ['UTC','Europe/Moscow','America/New_York','Pacific/Auckland']){
  const prior=process.env.TZ;try{process.env.TZ=zone;assert.equal(C.weekStart('2026-03-29'),'2026-03-23');assert.equal(C.addDays('2026-03-28',2),'2026-03-30');assert.equal(C.addDays('2026-12-31',1),'2027-01-01');}finally{if(prior===undefined)delete process.env.TZ;else process.env.TZ=prior;}
 }
 assert.equal(C.validDate('2000-02-29'),true);assert.equal(C.validDate('1900-02-29'),false);assert.equal(C.validDate('2026-02-31'),false);assert.equal(C.validDate('9998-12-31'),true);
 for(const date of ['1899-12-31','9999-01-01','2026-2-01','2026-12-00',null,new Date()])assert.throws(()=>C.weekStart(date));
 for(const amount of [0.5,NaN,Infinity,'1',Number.MAX_SAFE_INTEGER+1])assert.throws(()=>C.addDays('2026-12-07',amount));
 assert.throws(()=>C.addDays('1900-01-01',-1));assert.throws(()=>C.addDays('9998-12-31',1));assert.throws(()=>C.week(seed(),'molva','9998-12-31'));
});

test('weekly projections share canonical cards and indices while excluding archives and retaining undated and outside-week rows',()=>{
 const s=seed();s.molvaCards=[card('mon','Понедельник','2026-12-07'),card('archive','Архив','2026-12-08',{archived:true}),{title:'Без ID и даты',note:'Черновик',stage:'idea'},card('sun','Воскресенье','2026-12-13'),card('before','До недели','2026-12-06'),card('after','После недели','2026-12-14')];
 const before=clone(s),result=C.week(s,'molva','2026-12-09');assert.equal(result.start,'2026-12-07');assert.equal(result.end,'2026-12-13');assert.deepEqual(result.days.map(day=>day.date),['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12','2026-12-13']);
 assert.equal(result.days[0].rows[0].card,s.molvaCards[0]);assert.equal(result.days[6].rows[0].card,s.molvaCards[3]);assert.equal(result.days[6].rows[0].index,3);assert.equal(result.undated[0].card,s.molvaCards[2]);assert.equal(result.undated[0].index,2);
 assert.deepEqual(result.before.map(row=>row.index),[4]);assert.deepEqual(result.after.map(row=>row.index),[5]);assert.equal(result.days.flatMap(day=>day.rows).length,2);assert.deepEqual(s,before);assert.equal(Object.hasOwn(s.molvaCards[2],'id'),false);
 assert.deepEqual(C.week(s,'lipchanka','2026-12-07').undated,[]);assert.throws(()=>C.week(s,'constructor','2026-12-07'));
});

test('search matches titles and notes case insensitively without changing source order or assigning IDs',()=>{
 const s=seed();s.molvaCards=[card('title','ПЛАН урока','2026-12-07'),{title:'Материалы',note:'Проверить План',stage:'doing'},card('archive','План','2026-12-08',{archived:true}),card('other','Другое','2026-12-09')];
 const before=clone(s),result=C.week(s,'molva','2026-12-07','  пЛаН  ');assert.deepEqual(result.days[0].rows.map(row=>row.card.id),['title']);assert.equal(result.undated[0].card,s.molvaCards[1]);assert.equal(result.undated[0].index,1);assert.equal(result.days.flatMap(day=>day.rows).length+result.undated.length,2);assert.deepEqual(s,before);
 assert.equal(C.week(s,'molva','2026-12-07','нет совпадений').days.flatMap(day=>day.rows).length,0);assert.throws(()=>C.week(s,'molva','2026-12-07','a'.repeat(2001)));assert.throws(()=>C.week(s,'molva','2026-12-07',{}));
});

test('summary and row status use canonical cross-project dependencies and count unfinished blockers only',()=>{
 const s=seed();s.peresvetCards=[card(0,'Предыдущий этап',null,{stage:'done',archived:true}),card('0','Ещё один этап',null)];
 s.molvaCards=[card('ready','Можно начать','2026-12-07',{planning:meta('2026-12-07',[{board:'peresvet',id:0}])}),card('blocked','Ждёт','2026-12-07',{planning:meta('2026-12-07',[{board:'peresvet',id:'0'}])}),card('done','Готово',null,{stage:'done',planning:meta(null,[{board:'peresvet',id:'missing'}])}),card('archive','Архив',null,{archived:true})];
 const before=clone(s),result=C.week(s,'molva','2026-12-07');assert.deepEqual(result.days[0].rows[0].status,P.taskStatus(s,'molva',s.molvaCards[0]));assert.equal(result.days[0].rows[0].status.blocked,false);assert.equal(result.days[0].rows[1].status.blocked,true);assert.equal(result.undated[0].status.pending[0].missing,true);
 assert.deepEqual(C.summary(s,'molva'),{total:3,done:1,percent:33,blocked:1});assert.deepEqual(C.summary(s,'lipchanka'),{total:0,done:0,percent:0,blocked:0});assert.deepEqual(s,before);
});

test('same deadline actions are true no-ops, including an idless undated card',()=>{
 const s=seed();s.molvaCards=[{title:'Без срока',stage:'next',note:''},card(0,'Со сроком','2026-12-07')];const before=clone(s);
 for(const [index,date]of [[0,null],[0,''],[1,'2026-12-07']]){const change=C.prepareDeadline(s,'molva',index,s.molvaCards[index],date);assert.equal(change.changed,false);C.applyDeadline(s,change);C.applyDeadline(s,change,true);assert.deepEqual(s,before);}
 assert.equal(Object.hasOwn(s.molvaCards[0],'id'),false);assert.equal(Object.hasOwn(s.molvaCards[0],'planning'),false);
 for(const date of [undefined,'2026-02-31','1899-12-31','9999-01-01',{},true])assert.throws(()=>C.prepareDeadline(s,'molva',0,s.molvaCards[0],date));assert.deepEqual(s,before);
});

test('an explicit idless deadline change assigns one stable ID only on apply and Undo preserves later text and that identity',()=>{
 const s=seed(),raw={title:'Проверочная карточка',stage:'idea',note:'Исходная заметка',extension:{keep:true}};s.molvaCards=[raw];const before=clone(s),change=C.prepareDeadline(s,'molva',0,raw,'2026-12-10');assert.equal(change.changed,true);assert.deepEqual(s,before);
 C.applyDeadline(s,change);assert.equal(s.molvaCards[0],raw);assert.equal(P.entityId(raw.id),true);assert.equal(raw.id,change.id);assert.deepEqual(raw.planning,meta('2026-12-10'));const id=raw.id;
 raw.title='Поздний текст';raw.note='Поздняя заметка';raw.stage='doing';raw.extension.keep='поздняя правка';C.applyDeadline(s,change,true);
 assert.equal(s.molvaCards[0],raw);assert.equal(raw.id,id);assert.equal(raw.planning,undefined);assert.equal(raw.title,'Поздний текст');assert.equal(raw.note,'Поздняя заметка');assert.equal(raw.stage,'doing');assert.deepEqual(raw.extension,{keep:'поздняя правка'});assert.deepEqual(s.expenses,before.expenses);assert.deepEqual(s.scheduleStudents,before.scheduleStudents);assert.deepEqual(s.yearGoals,before.yearGoals);
});

test('deadline writes and targeted Undo retain dependencies, milestones, extensions and later planning changes',()=>{
 const s=seed();s.peresvetCards=[card('prerequisite','Этап',null,{stage:'done'})];s.molvaCards=[card('target','Задача','2026-12-07',{planning:{milestone:true,deadline:'2026-12-07',dependsOn:[{board:'peresvet',id:'prerequisite',extension:true}],extension:{keep:true}}}),card('neighbor','Соседняя карточка','2026-12-08')];
 const raw=s.molvaCards[0],before=clone(s),change=C.prepareDeadline(s,'molva',0,raw,'2026-12-11');C.applyDeadline(s,change);assert.equal(raw.planning.deadline,'2026-12-11');assert.equal(raw.planning.milestone,true);assert.deepEqual(raw.planning.dependsOn,before.molvaCards[0].planning.dependsOn);assert.deepEqual(raw.planning.extension,{keep:true});assert.deepEqual(s.molvaCards[1],before.molvaCards[1]);
 raw.title='Поздняя редакция';raw.stage='done';raw.planning.milestone=false;raw.planning.dependsOn=[];raw.planning.extension.keep='новое';raw.planning.another='сохранить';C.applyDeadline(s,change,true);
 assert.equal(raw.planning.deadline,'2026-12-07');assert.equal(raw.title,'Поздняя редакция');assert.equal(raw.stage,'done');assert.equal(raw.planning.milestone,false);assert.deepEqual(raw.planning.dependsOn,[]);assert.deepEqual(raw.planning.extension,{keep:'новое'});assert.equal(raw.planning.another,'сохранить');
});

test('clearing a deadline is explicit and Undo keeps metadata introduced after an originally undated card',()=>{
 const s=seed();s.molvaCards=[card('dated','Со сроком','2026-12-10'),{id:'no-meta',title:'Без метаданных',stage:'next',note:'',planning:null}];
 const cleared=C.prepareDeadline(s,'molva',0,s.molvaCards[0],'');C.applyDeadline(s,cleared);assert.equal(s.molvaCards[0].planning.deadline,null);s.molvaCards[0].note='Позднее';C.applyDeadline(s,cleared,true);assert.equal(s.molvaCards[0].planning.deadline,'2026-12-10');assert.equal(s.molvaCards[0].note,'Позднее');
 const raw=s.molvaCards[1],added=C.prepareDeadline(s,'molva',1,raw,'2026-12-09');C.applyDeadline(s,added);raw.planning.milestone=true;raw.planning.extension={later:true};C.applyDeadline(s,added,true);assert.equal(raw.planning.deadline,null);assert.equal(raw.planning.milestone,true);assert.deepEqual(raw.planning.extension,{later:true});
 const nullMeta={id:'null-meta',title:'Null',stage:'next',note:'',planning:null};s.molvaCards.push(nullMeta);const restoreNull=C.prepareDeadline(s,'molva',2,nullMeta,'2026-12-12');C.applyDeadline(s,restoreNull);C.applyDeadline(s,restoreNull,true);assert.equal(nullMeta.planning,null);
});

test('forward CAS rejects stale snapshots, later edits, deleted cards and replaced idless lookalikes without writing',()=>{
 const s=seed();s.molvaCards=[card('stable','Задача','2026-12-07'),{title:'Без ID',stage:'next',note:''}];
 const stale=clone(s.molvaCards[0]);s.molvaCards[0].note='Новая заметка';assert.throws(()=>C.prepareDeadline(s,'molva',0,stale,'2026-12-10'),/изменилась/);
 const change=C.prepareDeadline(s,'molva',0,s.molvaCards[0],'2026-12-10');s.molvaCards[0].stage='doing';let before=clone(s);assert.throws(()=>C.applyDeadline(s,change),/изменилась/);assert.deepEqual(s,before);
 const idless=s.molvaCards[1],idlessChange=C.prepareDeadline(s,'molva',1,idless,'2026-12-11');s.molvaCards[1]=clone(idless);before=clone(s);assert.throws(()=>C.applyDeadline(s,idlessChange),/заменена/);assert.deepEqual(s,before);assert.throws(()=>C.prepareDeadline(s,'molva',1,idless,'2026-12-11'),/заменена/);
 const removed=C.prepareDeadline(s,'molva',0,s.molvaCards[0],'2026-12-12');s.molvaCards.shift();before=clone(s);assert.throws(()=>C.applyDeadline(s,removed),/удалена/);assert.deepEqual(s,before);
 assert.throws(()=>C.applyDeadline(s,clone(change)),/недоступно/);
});

test('Undo refuses a changed deadline or deleted/ambiguous identity while allowing later card replacement with the same stable ID',()=>{
 const s=seed();s.molvaCards=[card('target','Задача','2026-12-07')];const change=C.prepareDeadline(s,'molva',0,s.molvaCards[0],'2026-12-10');C.applyDeadline(s,change);
 s.molvaCards[0]={...s.molvaCards[0],title:'Поздняя карточка'};C.applyDeadline(s,change,true);assert.equal(s.molvaCards[0].title,'Поздняя карточка');assert.equal(s.molvaCards[0].planning.deadline,'2026-12-07');
 const second=C.prepareDeadline(s,'molva',0,s.molvaCards[0],'2026-12-11');C.applyDeadline(s,second);s.molvaCards[0].planning.deadline='2026-12-12';let before=clone(s);assert.throws(()=>C.applyDeadline(s,second,true),/Срок.*изменён/);assert.deepEqual(s,before);
 s.molvaCards[0].planning.deadline='2026-12-11';s.molvaCards.push(clone(s.molvaCards[0]));before=clone(s);assert.throws(()=>C.applyDeadline(s,second,true),/неоднозначен/);assert.deepEqual(s,before);
 s.molvaCards=[];assert.throws(()=>C.applyDeadline(s,second,true),/удалена/);
});

test('typed numeric identities, reordering and invalid targets cannot redirect deadline changes to another card',()=>{
 const s=seed();s.molvaCards=[card(0,'Числовая','2026-12-07'),card('0','Строковая','2026-12-08')];const raw=s.molvaCards[0],change=C.prepareDeadline(s,'molva',0,raw,'2026-12-09');s.molvaCards.reverse();C.applyDeadline(s,change);assert.equal(raw.id,0);assert.equal(raw.planning.deadline,'2026-12-09');assert.equal(s.molvaCards[0].planning.deadline,'2026-12-08');C.applyDeadline(s,change,true);assert.equal(raw.planning.deadline,'2026-12-07');
 s.molvaCards.push(clone(raw));const before=clone(s);assert.throws(()=>C.prepareDeadline(s,'molva',1,raw,'2026-12-10'),/неоднозначен/);assert.deepEqual(s,before);
 for(const board of ['constructor','__proto__','unknown'])assert.throws(()=>C.prepareDeadline(s,board,0,raw,'2026-12-10'));
 for(const index of [-1,0.5,1000,NaN])assert.throws(()=>C.prepareDeadline(s,'molva',index,raw,'2026-12-10'));
 const inherited=Object.create({title:'Чужой прототип'});assert.throws(()=>C.prepareDeadline(s,'molva',0,inherited,'2026-12-10'));
 const alias={title:'Одна физическая карточка',stage:'next',note:''};s.molvaCards=[alias,alias];assert.throws(()=>C.prepareDeadline(s,'molva',0,alias,'2026-12-10'),/неоднозначна/);
 const archived=card('archived','Архив',null,{archived:true});s.molvaCards=[archived];assert.throws(()=>C.prepareDeadline(s,'molva',0,archived,'2026-12-10'),/Архивная/);
});
