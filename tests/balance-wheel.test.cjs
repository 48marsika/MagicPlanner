/* Magic Planner build: 48 */
const test=require('node:test'),assert=require('node:assert/strict');
const core=require('../balance-wheel.js'),persistence=require('../persistence.js');
const clone=value=>JSON.parse(JSON.stringify(value));
const apply=(state,change,undo=false)=>core.applyChange(state,change,undo);
const score=(state,values,month='2026-12')=>apply(state,core.prepareScores(state,month,values));
function populated(){const state={week:{Понедельник:[{text:'Старая задача без ID',done:false,extra:{keep:true}}]},inbox:[],settings:{title:'Планнер'},other:{keep:'legacy'}};score(state,{health:6,relations:4});state.balanceWheel.extra={keep:'wheel'};state.balanceWheel.areas[0].extra={keep:'area'};state.balanceWheel.months['2026-12'].extra={keep:'month'};return state;}

test('wheel defaults and read helpers stay RAM-only, preserve legacy tasks without IDs and accept old backups',()=>{
 const state={settings:{title:'Старый планнер'},week:{Понедельник:[{text:'Без ID',done:false}]},extension:{keep:true}},before=clone(state);
 assert.equal(core.validateState(state),state);assert.equal(core.activeAreas(state).length,8);assert.equal(core.score(state,'2026-12','health'),0);assert.equal(core.monthNote(state,'2026-12'),'');assert.equal(core.config(state).version,1);const config=core.config(state);config.areas[0].name='Не записывать';assert.equal(core.config(state).areas[0].name,'Здоровье');assert.deepEqual(state,before);assert.equal(state.week.Понедельник[0].id,undefined);
 assert.deepEqual(persistence.validateState(state,{settings:{title:'Планнер'},week:{Понедельник:[]}}),state);
});

test('wheel schema bounds months, IDs, score types, colors and archive counts without discarding unknown fields',()=>{
 const state=populated(),before=clone(state);assert.equal(core.validateState(state),state);assert.deepEqual(state,before);
 const cases=[s=>s.balanceWheel.version=2,s=>s.balanceWheel.areas[0].id='__proto__',s=>s.balanceWheel.areas[0].id=0,s=>s.balanceWheel.areas[1].id=s.balanceWheel.areas[0].id,s=>s.balanceWheel.areas[0].name=' ',s=>s.balanceWheel.areas[0].color='url(javascript:alert(1))',s=>s.balanceWheel.areas[0].archived='true',s=>s.balanceWheel.months['2026-13']={scores:{}},s=>s.balanceWheel.months['2026-12'].scores.health=10.5,s=>s.balanceWheel.months['2026-12'].scores.health=-1,s=>s.balanceWheel.months['2026-12'].scores.health='5',s=>s.balanceWheel.months['2026-12'].note='x'.repeat(5001),s=>s.balanceWheel.months['2026-12'].scores=JSON.parse('{"__proto__":7}'),s=>s.balanceWheel.areas=s.balanceWheel.areas.slice(0,2)];
 for(const change of cases){const bad=clone(state);change(bad);const saved=clone(bad);assert.throws(()=>core.validateState(bad));assert.deepEqual(bad,saved);}
 const unsafe=clone(state);unsafe.balanceWheel.extra=JSON.parse('{"constructor":{}}');assert.throws(()=>core.validateState(unsafe));assert.deepEqual(state,before);
});

test('multi-sector painting preflights every score atomically and Undo keeps other sectors, months and unknown metadata',()=>{
 const state=populated(),change=core.prepareScores(state,'2026-12',{health:8,family:7}),before=clone(state);assert.deepEqual(state,before);state.balanceWheel.months['2026-12'].scores.family=9;const later=clone(state);assert.throws(()=>apply(state,change));assert.deepEqual(state,later);
 delete state.balanceWheel.months['2026-12'].scores.family;apply(state,change);score(state,{rest:5});score(state,{health:3},'2027-01');apply(state,change,true);assert.equal(core.score(state,'2026-12','health'),6);assert.equal(Object.hasOwn(state.balanceWheel.months['2026-12'].scores,'family'),false);assert.equal(core.score(state,'2026-12','rest'),5);assert.equal(core.score(state,'2027-01','health'),3);assert.deepEqual(state.balanceWheel.extra,{keep:'wheel'});assert.deepEqual(state.balanceWheel.areas[0].extra,{keep:'area'});assert.deepEqual(state.balanceWheel.months['2026-12'].extra,{keep:'month'});assert.equal(state.week.Понедельник[0].id,undefined);
 const stale=core.prepareScores(state,'2026-12',{health:9});score(state,{health:1});const newState=clone(state);assert.throws(()=>apply(state,stale));assert.deepEqual(state,newState);
});

test('monthly history is independent; note Undo targets its text and score Undo restores absence rather than inventing zero',()=>{
 const state={};const change=core.prepareScores(state,'2026-11',{health:0});apply(state,change);assert.equal(Object.hasOwn(state.balanceWheel.months['2026-11'].scores,'health'),true);const note=core.prepareNote(state,'2026-11','Оставить время для отдыха');apply(state,note);score(state,{health:8},'2026-12');apply(state,change,true);assert.equal(Object.hasOwn(state.balanceWheel.months['2026-11'].scores,'health'),false);assert.equal(core.monthNote(state,'2026-11'),'Оставить время для отдыха');assert.equal(core.score(state,'2026-12','health'),8);apply(state,note,true);assert.equal(core.monthNote(state,'2026-11'),'');
 const edit=core.prepareNote(state,'2026-12','Первое');apply(state,edit);apply(state,core.prepareNote(state,'2026-12','Позднее'));const before=clone(state);assert.throws(()=>apply(state,edit,true));assert.deepEqual(state,before);
 for(const [month,valid]of [['1900-01',true],['9998-12',true],['1899-12',false],['9999-01',false],['2026-1',false],['2026-00',false]])assert.equal(core.validMonth(month),valid,month);assert.equal(core.shiftMonth('2026-12',1),'2027-01');assert.equal(core.shiftMonth('2027-01',-1),'2026-12');assert.equal(core.shiftMonth('1900-01',-1),null);assert.equal(core.shiftMonth('9998-12',1),null);
});

test('sphere rename, recolor and archive retain historical IDs/scores; reordering and its Undo preserve later names',()=>{
 const state=populated(),original=clone(state.balanceWheel.areas[0]);const change=core.prepareArea(state,'health',{name:'Тело и энергия',color:'#123ABC',archived:false});apply(state,change);assert.equal(state.balanceWheel.areas[0].id,'health');assert.equal(core.score(state,'2026-12','health'),6);assert.deepEqual(state.balanceWheel.areas[0].extra,{keep:'area'});
 const order=core.prepareOrder(state,core.config(state).areas.map(a=>a.id).reverse());apply(state,order);apply(state,core.prepareArea(state,'rest',{name:'Восстановление',color:'#114477',archived:false}));apply(state,order,true);assert.equal(core.config(state).areas[0].id,'health');assert.equal(core.config(state).areas.find(a=>a.id==='rest').name,'Восстановление');
 apply(state,core.prepareArea(state,'health',{name:'Тело и энергия',color:'#123ABC',archived:true}));assert.equal(core.activeAreas(state).some(a=>a.id==='health'),false);assert.equal(core.score(state,'2026-12','health'),6);assert.throws(()=>core.prepareScores(state,'2027-01',{health:3}));assert.throws(()=>apply(state,change,true));assert.equal(original.name,'Здоровье');assert.throws(()=>core.prepareOrder(state,['health']));
});

test('sphere limits reject a fourth-to-second archive or thirteenth active addition without partial mutation',()=>{
 const state={};for(const id of ['health','relations','family','work','money'])apply(state,core.prepareArea(state,id,{...core.config(state).areas.find(a=>a.id===id),archived:true}));assert.equal(core.activeAreas(state).length,3);const min=clone(state);assert.throws(()=>core.prepareArea(state,'growth',{name:'Развитие',color:'#112233',archived:true}));assert.deepEqual(state,min);
 for(let i=0;i<9;i++)apply(state,core.prepareArea(state,'extra-'+i,{name:'Новая '+i,color:'#123456',archived:false}));assert.equal(core.activeAreas(state).length,12);const max=clone(state);assert.throws(()=>core.prepareArea(state,'extra-overflow',{name:'Тринадцатая',color:'#123456',archived:false}));assert.deepEqual(state,max);
});

test('SVG cell geometry and hit testing agree on ten radial levels and stay bounded at pointer edges',()=>{
 for(const count of [3,8,12])for(let index=0;index<count;index++){const angle=-Math.PI/2+(index+.5)*Math.PI*2/count;for(const level of [1,5,10]){const radius=(level-.5)*18.2,hit=core.hitTest(300+Math.cos(angle)*radius,300+Math.sin(angle)*radius,count);assert.deepEqual(hit,{index,level});const path=core.cellPath(index,count,level);assert.match(path,/^M /);assert.match(path,/ Z$/);assert.doesNotMatch(path,/NaN|Infinity|undefined/);}}
 assert.equal(core.hitTest(300,300,8).level,0);assert.equal(core.hitTest(900,300,8),null);assert.equal(core.hitTest(NaN,300,8),null);assert.equal(core.hitTest(300,300,2),null);assert.throws(()=>core.cellPath(8,8,5));assert.throws(()=>core.cellPath(0,8,0));assert.throws(()=>core.cellPath(0,13,1));
});

test('validated backup round trips exact scores, colors, history and extension metadata; malformed wheel is rejected',()=>{
 const state=populated(),defaults={settings:{title:'Планнер'},week:{Понедельник:[]}};score(state,{rest:9},'2027-01');apply(state,core.prepareNote(state,'2026-12','Итог месяца'));const before=clone(state),backup=persistence.parseBackup(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state}),defaults);assert.deepEqual(backup,state);assert.deepEqual(state,before);const bad=clone(state);bad.balanceWheel.months['2026-12'].scores.health=11;assert.throws(()=>persistence.parseBackup(JSON.stringify(bad),defaults));
});
