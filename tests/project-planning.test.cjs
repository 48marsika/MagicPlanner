const test=require('node:test');const assert=require('node:assert/strict');const C=require('../project-planning.js');
const clone=v=>JSON.parse(JSON.stringify(v));
const seed=()=>({molvaCards:[{id:'a',title:'Задача A',stage:'next',note:''},{id:'b',title:'Задача B',stage:'doing',note:''}],peresvetCards:[{id:0,title:'Числовая',stage:'next',note:''},{id:'0',title:'Строковая',stage:'done',note:''}],lipchankaCards:[]});
const ref=(s,board,index)=>({board,index,before:clone(s[C.boards[board]][index])});
test('project extensions are optional and validation reads preserve legacy IDs and unknown metadata',()=>{
 const s=seed();s.molvaCards.push({title:'Без ID',stage:'next',note:''});const before=clone(s);assert.equal(C.validateState(s),s);C.catalog(s);assert.deepEqual(s,before);
 s.projectPlanning={version:1,passports:{molva:{result:'Выпустить урок',nextAction:'Проверить текст',deadline:'2026-12-31',health:'atRisk',extension:{keep:true}}},extension:true};assert.equal(C.validateState(s),s);assert.equal(C.validDate('2026-02-31'),false);assert.equal(C.validDate('2026-12-00'),false);
 for(const mutate of [s=>s.projectPlanning.passports.molva.deadline='2026-02-31',s=>s.projectPlanning.passports.molva.health='automatic',s=>s.molvaCards[0].planning={milestone:1,deadline:null,dependsOn:[]},s=>s.molvaCards[0].planning={milestone:false,deadline:null,dependsOn:[{board:'constructor',id:'a'}]}]){const next=clone(s);mutate(next);assert.throws(()=>C.validateState(next));}
 assert.throws(()=>C.passportValues(Object.create({result:'',nextAction:'',deadline:null,health:'onTrack'})));
});
test('cross-project dependencies reject self edges and cycles atomically',()=>{
 const s=seed();const first=C.prepareTask(s,ref(s,'molva',0),{milestone:false,deadline:null},[ref(s,'peresvet',0)]);C.applyTask(s,first);const before=clone(s);
 assert.throws(()=>C.prepareTask(s,ref(s,'peresvet',0),{milestone:false,deadline:null},[ref(s,'molva',0)]),/цикл/);assert.deepEqual(s,before);
 assert.throws(()=>C.prepareTask(s,ref(s,'molva',0),{milestone:false,deadline:null},[ref(s,'molva',0)]),/самой/);assert.deepEqual(s,before);
});
test('typed numeric and string IDs are distinct and missing references remain visible blockers',()=>{
 const s=seed();C.applyTask(s,C.prepareTask(s,ref(s,'molva',0),{milestone:true,deadline:'2026-12-30'},[ref(s,'peresvet',0),ref(s,'peresvet',1)]));assert.deepEqual(s.molvaCards[0].planning.dependsOn,[{board:'peresvet',id:0},{board:'peresvet',id:'0'}]);assert.equal(C.taskStatus(s,'molva',s.molvaCards[0]).pending.length,1);
 s.peresvetCards.splice(0,1);const before=clone(s);assert.equal(C.validateState(s),s);assert.equal(C.taskStatus(s,'molva',s.molvaCards[0]).pending[0].missing,true);assert.deepEqual(s,before);
});
test('only explicit dependency save assigns IDs; Undo retains stable identities and later title/stage edits',()=>{
 const s=seed();delete s.molvaCards[0].id;delete s.molvaCards[1].id;const before=clone(s);let n=0;const change=C.prepareTask(s,ref(s,'molva',0),{milestone:true,deadline:null},[ref(s,'molva',1)],()=>`new-id-${++n}`);assert.deepEqual(s,before);C.applyTask(s,change);assert.equal(s.molvaCards[0].id,'new-id-1');assert.equal(s.molvaCards[1].id,'new-id-2');s.molvaCards[0].title='Поздний текст';s.molvaCards[0].stage='doing';C.applyTask(s,change,true);assert.equal(s.molvaCards[0].planning,undefined);assert.equal(s.molvaCards[0].title,'Поздний текст');assert.equal(s.molvaCards[0].stage,'doing');assert.equal(s.molvaCards[1].id,'new-id-2');
});
test('stale saves and Undo cannot overwrite later planning changes',()=>{
 const s=seed(),target=ref(s,'molva',0);s.molvaCards[0].note='Поздняя заметка';const before=clone(s);assert.throws(()=>C.prepareTask(s,target,{milestone:false,deadline:null},[]));assert.deepEqual(s,before);
 const change=C.prepareTask(s,ref(s,'molva',0),{milestone:true,deadline:null},[]);C.applyTask(s,change);s.molvaCards[0].planning.deadline='2026-12-20';assert.throws(()=>C.applyTask(s,change,true));assert.equal(s.molvaCards[0].planning.deadline,'2026-12-20');
});
test('archived completed dependencies still unblock existing cards without touching goals or archive metadata',()=>{
 const s=seed();s.yearGoals=[{id:'goal',progress:47}];s.goalLinks={version:1,links:[]};s.molvaCards[1].stage='done';s.molvaCards[1].archived=true;C.applyTask(s,C.prepareTask(s,ref(s,'molva',0),{milestone:true,deadline:null},[ref(s,'molva',1)]));const before=clone(s);assert.equal(C.taskStatus(s,'molva',s.molvaCards[0]).blocked,false);C.validateState(s);assert.deepEqual(s,before);
});
