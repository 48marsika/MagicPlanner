const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../goal-links.js');
const seed=()=>({yearGoals:[{id:'goal-a',text:'Цель A',progress:40},{id:'goal-b',text:'Цель B',progress:75}],week:{Понедельник:[{text:'Старая задача',done:true,goalId:'goal-a'},{id:'task-b',text:'Задача B',done:false}]},inbox:[],scheduledWeekTasks:[],molvaCards:[{id:'card-a',title:'Карточка A',stage:'done'},{id:'card-b',title:'Карточка B',stage:'doing'}],lipchankaCards:[],peresvetCards:[],weekHistory:[{start:'2026-12-01',tasks:{Понедельник:[{text:'Историческая',done:true}]}}]});

test('legacy catalog and inherited goalId progress are read-only and preserve manual progress',()=>{
  const s=seed(),before=JSON.stringify(s),catalog=C.catalog(s),summary=C.summary(s);assert.equal(catalog[0].id,null);assert.equal(summary.goals[0].done,1);assert.equal(summary.goals[0].total,1);assert.equal(summary.goals[0].manualPercent,40);assert.equal(summary.goals[0].derivedPercent,100);assert.equal(JSON.stringify(s),before);assert.equal(s.goalLinks,undefined);
});
test('preparing a legacy task link produces one explicit ID assignment without mutating its source',()=>{
  const s=seed(),before=JSON.stringify(s),prepared=C.prepare(s,{goalId:'goal-a',projectId:'molva'},{collection:'week',day:'Понедельник',index:0},'join-a');
  assert.ok(prepared.assignment.id);assert.equal(prepared.link.task.id,prepared.assignment.id);assert.equal(JSON.stringify(s),before);
  s.week.Понедельник[0].id=prepared.assignment.id;s.goalLinks=prepared.config;const summary=C.summary(s).goals[0];assert.equal(summary.total,1);assert.equal(summary.done,1);assert.equal(s.yearGoals[0].progress,40);
});
test('a project-wide link counts current cards once, including separately linked cards',()=>{
  const s=seed();s.goalLinks=C.prepare(s,{goalId:'goal-a',projectId:'molva'},null,'whole').config;
  s.goalLinks=C.prepare(s,{goalId:'goal-a',projectId:'molva'},{collection:'molva',index:0},'one-card').config;
  const goal=C.summary(s).goals[0];assert.equal(goal.total,3);assert.equal(goal.done,2);assert.equal(goal.projects[0].total,2);assert.equal(goal.manualPercent,40);
});
test('invalid or duplicate joins fail while bounded dangling references remain recoverable',()=>{
  const valid={version:1,links:[{id:'join',goalId:'missing-goal',projectId:'molva',task:{kind:'card',board:'molva',id:'missing-card'}}]};assert.deepEqual(C.validate(valid),valid);
  for(const change of [s=>s.links[0].task.id='',s=>s.links[0].projectId='foreign',s=>s.links[0].task.board='peresvet',s=>s.links.push({...s.links[0],id:'duplicate'}),s=>s.links[0].task=null,s=>s.links[0].goalId='__proto__']){const copy=C.clone(valid);change(copy);if(copy.links[0].task===null)copy.links[0].projectId=null;assert.throws(()=>C.validate(copy));}
  const s=seed();s.goalLinks=valid;assert.equal(C.summary(s).missing,1);
});
test('source goal changes supersede inherited associations without overwriting joins or manual percentages',()=>{
  const s=seed();s.week.Понедельник[0].id='task-a';s.goalLinks=C.prepare(s,{goalId:'goal-a',projectId:'molva'},{collection:'week',day:'Понедельник',index:0},'join-a').config;
  s.week.Понедельник[0].goalId='goal-b';const before=JSON.stringify(s),summary=C.summary(s);assert.equal(summary.goals[0].total,0);assert.equal(summary.goals[0].missing,1);assert.equal(summary.goals[1].total,1);assert.equal(JSON.stringify(s),before);
});
test('ambiguous task IDs and links to a task with another explicit goal cannot be assigned silently',()=>{
  const s=seed();s.week.Понедельник[0].id='task-b';assert.throws(()=>C.prepare(s,{goalId:'goal-a',projectId:null},{collection:'week',day:'Понедельник',index:0}));
  delete s.week.Понедельник[0].id;assert.throws(()=>C.prepare(s,{goalId:'goal-b',projectId:'molva'},{collection:'week',day:'Понедельник',index:0}));
});
test('targeted remove and restore retain later joins and never overwrite a duplicate',()=>{
  const s=seed(),a=C.prepare(s,{goalId:'goal-a',projectId:'molva'},null,'a').link,b=C.prepare(s,{goalId:'goal-b',projectId:'lipchanka'},null,'b').link,data={version:1,links:[a,b]};
  C.remove(data,a);C.restore(data,a,0);assert.deepEqual(data.links,[a,b]);assert.throws(()=>C.restore(data,a,0));
});

test('numeric and string entity IDs remain distinct through keys, joins and derived progress',()=>{
  const s={yearGoals:[{id:123,text:'Числовая цель',progress:20},{id:'123',text:'Строковая цель',progress:80}],week:{Понедельник:[{id:456,text:'Числовая задача',done:true,goalId:123},{id:'456',text:'Строковая задача',done:false,goalId:'123'}]},molvaCards:[{id:789,title:'Числовая карточка',stage:'done'},{id:'789',title:'Строковая карточка',stage:'doing'}]};
  const before=JSON.stringify(s);
  for(const [goalId,locator,id]of [[123,{collection:'week',day:'Понедельник',index:0},'numeric-task'],['123',{collection:'week',day:'Понедельник',index:1},'string-task'],[123,{collection:'molva',index:0},'numeric-card'],['123',{collection:'molva',index:1},'string-card']]){const next=C.prepare(s,{goalId,projectId:'molva'},locator,id);assert.equal(next.assignment,null);s.goalLinks=next.config;}
  assert.notEqual(C.taskKey({kind:'task',id:456}),C.taskKey({kind:'task',id:'456'}));assert.notEqual(C.linkKey(s.goalLinks.links[0]),C.linkKey({...s.goalLinks.links[0],goalId:'123'}));
  const [numeric,string]=C.summary(s).goals;assert.deepEqual([numeric.id,numeric.done,numeric.total,numeric.manualPercent],[123,2,2,20]);assert.deepEqual([string.id,string.done,string.total,string.manualPercent],['123',0,2,80]);
  const source=C.clone(s);delete source.goalLinks;assert.equal(JSON.stringify(source),before);C.validate(JSON.parse(JSON.stringify(s.goalLinks)));
});

test('zero is an existing numeric entity ID and unsupported existing IDs are never replaced',()=>{
  const s={yearGoals:[{id:0,text:'Нулевая цель',progress:10}],week:{Понедельник:[{id:0,text:'Нулевая задача',done:true,goalId:0}]}};
  const prepared=C.prepare(s,{goalId:0,projectId:null},{collection:'week',day:'Понедельник',index:0},'zero');assert.equal(prepared.assignment,null);assert.equal(prepared.link.task.id,0);s.goalLinks=prepared.config;assert.equal(C.summary(s).goals[0].done,1);
  for(const invalid of [false,true,{},1.5,-1,Number.MAX_SAFE_INTEGER+1,'']){const source={yearGoals:[{id:'goal',text:'Цель',progress:0}],week:{Понедельник:[{id:invalid,text:'Запись',done:false}]}};const before=C.clone(source);assert.throws(()=>C.prepare(source,{goalId:'goal',projectId:null},{collection:'week',day:'Понедельник',index:0}));assert.deepEqual(source,before);}
  assert.throws(()=>C.validate({version:1,links:[{id:123,goalId:0,projectId:'molva',task:null}]}));
});
