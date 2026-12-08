const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {JSDOM}=require('jsdom');
const core=require('../persistence.js');
const clone=value=>JSON.parse(JSON.stringify(value));
const persistenceSource=fs.readFileSync(path.join(__dirname,'../persistence.js'),'utf8');
function productionDefaults(){
  const source=fs.readFileSync(path.join(__dirname,'../planner.js'),'utf8');
  const boundary=source.indexOf('let applyingIncomingState=');
  assert.ok(boundary>0,'production defaults boundary exists');
  return JSON.parse(vm.runInNewContext(source.slice(0,boundary)+'\nJSON.stringify(defaults)'));
}
function builder(){return {
  version:1,
  sections:[{id:'overview',title:'Обзор',builtin:true,hidden:false,blocks:['note-one','table-one','widget-one']},{id:'custom-study',title:'Мой испанский',builtin:false,hidden:false,blocks:['note-one']}],
  blocks:[
    {id:'note-one',type:'note',title:'Сегодня',body:'Небольшой шаг каждый день',image:'data:image/png;base64,YQ=='},
    {id:'table-one',type:'table',title:'Моя таблица',table:{columns:[{id:'name',label:'Название',type:'text'},{id:'amount',label:'Количество',type:'number'},{id:'date',label:'Дата',type:'date'},{id:'done',label:'Готово',type:'checkbox'}],rows:[{id:'row-one',cells:{name:'Чтение',amount:12.5,date:'2026-12-08',done:true}},{id:'row-empty',cells:{name:'',amount:null,date:'',done:false}}]}},
    {id:'widget-one',type:'widget',title:'Накопления',source:'savings'},
    {id:'unattached-note',type:'note',title:'Сохранённый блок',body:'Блок после удаления раздела сохранён в реестре'}
  ]
};}
function stateWithBuilder(){return {...productionDefaults(),workspaceBuilder:builder()};}
function mutateBuilder(change){const value=stateWithBuilder();change(value.workspaceBuilder);return value;}

test('complete production defaults and real legacy layout/fund shapes remain valid without builder',()=>{
  const defaults=productionDefaults();
  assert.deepEqual(core.validateState(defaults,defaults),defaults);
  const legacy=clone(defaults);delete legacy.workspaceBuilder;
  legacy.cabinetLayout={order:['money','today','savings','projects','debt'],hidden:['debt','expenses']};
  legacy.treasury.funds[0].current='1 234,56';legacy.treasury.funds[0].target='500 000';
  assert.deepEqual(core.validateState(legacy,defaults),legacy);
  const nullable=clone(legacy);nullable.cabinetLayout={order:null,hidden:null};nullable.workspaceBuilder=null;
  assert.deepEqual(core.validateState(nullable,defaults),nullable);
});

test('builder record arrays, shared string references, typed cells and unattached registry blocks all roundtrip',()=>{
  const saved=stateWithBuilder(),defaults=productionDefaults();
  assert.deepEqual(core.validateState(saved,defaults),saved);
  const template={...defaults,workspaceBuilder:builder()};
  assert.deepEqual(core.validateState(saved,template),saved,'sections.blocks must bypass the legacy generic object-list validator');
  const restored=core.parseBackup(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved}),template);
  assert.deepEqual(restored,saved);
  restored.workspaceBuilder.blocks[0].body='Changed copy';assert.notEqual(restored.workspaceBuilder.blocks[0].body,saved.workspaceBuilder.blocks[0].body);
});

test('unknown JSON extension metadata is preserved without schema normalization',()=>{
  const saved=stateWithBuilder();
  saved.workspaceBuilder.extension={vendor:'local',preferences:{tone:'calm'}};
  saved.workspaceBuilder.sections[0].extension={collapsed:false};
  saved.workspaceBuilder.blocks[0].extension={color:'green'};
  saved.workspaceBuilder.blocks[1].table.columns[1].unit='занятий';
  saved.workspaceBuilder.blocks[1].table.rows[0].extension={source:'manual'};
  assert.deepEqual(core.validateState(saved,productionDefaults()),saved);
});

test('all current builtin sections and legacy planning aliases remain valid',()=>{
  const saved=stateWithBuilder();
  for(const id of ['planning','work','personal','other','week','month','cabinet'])saved.workspaceBuilder.sections.push({id,title:'Раздел '+id,builtin:true,hidden:false,blocks:[]});
  assert.deepEqual(core.validateState(saved,productionDefaults()),saved);
});

test('dangling references, duplicate IDs and executable-looking IDs are rejected before restore',()=>{
  const invalid=[
    b=>{b.version=2},b=>{b.sections={}},b=>{b.sections[0].blocks=[null]},b=>{b.sections[0].blocks=['missing']},
    b=>{b.sections[0].blocks=['note-one','note-one']},b=>{b.blocks.push(clone(b.blocks[0]))},b=>{b.sections.push(clone(b.sections[0]))},
    b=>{b.sections[1].id='<script>alert(1)</script>'},b=>{b.sections[1].id='cloudStatus'},b=>{b.blocks[0].id='constructor'},b=>{b.sections[0].builtin=false},
    b=>{b.sections[1].title='   '},b=>{b.sections[1].hidden='yes'},b=>{b.sections[1].builtin=true}
  ];
  for(const change of invalid)assert.throws(()=>core.validateState(mutateBuilder(change),productionDefaults()));
});

test('only known widget sources and safe bounded bitmap images are accepted',()=>{
  for(const source of ['today','goals','monthPlans','savings','credit','development','finance','priorities']){
    const saved=mutateBuilder(b=>{b.blocks[2].source=source});assert.deepEqual(core.validateState(saved,productionDefaults()),saved);
  }
  for(const change of [b=>{b.blocks[2].source='javascript:alert(1)'},b=>{b.blocks[2].source=''},b=>{b.blocks[0].image='data:image/svg+xml;base64,YQ=='},b=>{b.blocks[0].image='https://untrusted.test/image.png'},b=>{b.blocks[0].body='x'.repeat(100001)}])assert.throws(()=>core.validateState(mutateBuilder(change),productionDefaults()));
});

test('table values respect column types, real calendar dates and empty editable cells',()=>{
  const defaults=productionDefaults();
  for(const values of [{name:null,amount:'',date:null,done:''},{name:'Текст',amount:-0.125,date:'2028-02-29',done:false}]){
    const saved=mutateBuilder(b=>{b.blocks[1].table.rows[0].cells=values});assert.deepEqual(core.validateState(saved,defaults),saved);
  }
  const invalid=[
    b=>{b.blocks[1].table.columns.push(clone(b.blocks[1].table.columns[0]))},b=>{b.blocks[1].table.rows.push(clone(b.blocks[1].table.rows[0]))},
    b=>{b.blocks[1].table.rows[0].cells.unknown='Lost column'},b=>{b.blocks[1].table.rows[0].cells.amount='12,5'},
    b=>{b.blocks[1].table.rows[0].cells.amount=Infinity},b=>{b.blocks[1].table.rows[0].cells.date='2026-02-31'},
    b=>{b.blocks[1].table.rows[0].cells.date='2027-02-29'},b=>{b.blocks[1].table.rows[0].cells.done='yes'},
    b=>{b.blocks[1].table.rows[0].cells.name={html:'<b>bad</b>'}},b=>{b.blocks[1].table.rows[0].cells.name='x'.repeat(20001)}
  ];
  for(const change of invalid)assert.throws(()=>core.validateState(mutateBuilder(change),defaults));
});

async function fixture(t){
  const dom=new JSDOM('<div id="cloudStatus"></div><section id="settings"><div class="settings-grid"></div></section><div id="authOverlay"><div class="auth-card"></div></div>',{url:'https://planner.test/',runScripts:'outside-only'});
  t.after(()=>dom.window.close());
  const w=dom.window;w.confirm=()=>true;w.alert=()=>{};w.toast=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
  w.eval(persistenceSource);const P=w.MagicPlannerPersistence;
  const realm=value=>w.JSON.parse(JSON.stringify(value));
  let state=P.load(realm(productionDefaults()),value=>value);
  w.MagicPlannerBridge={getState:()=>realm(state),normalize:value=>realm(value),setState:value=>{state=realm(value)}};
  P.init();await P.ready;
  return {w,P,state:()=>clone(state),edit(value){state=realm(value);return P.persist(state)},realm};
}
test('builder blocks and table values stay scoped to the owning account and return intact',async t=>{
  const f=await fixture(t);await f.P.switchAccount('alice');
  const alice=stateWithBuilder();alice.workspaceBuilder.blocks[0].body='Личная заметка Алисы';f.edit(alice);await f.P.whenStored();
  await f.P.switchAccount('bob');assert.equal(f.state().workspaceBuilder==null,true);
  const bob=stateWithBuilder();bob.workspaceBuilder.blocks[0].body='Личная заметка Боба';bob.workspaceBuilder.blocks[1].table.rows[0].cells.amount=999;f.edit(bob);await f.P.whenStored();
  await f.P.switchAccount('alice');assert.equal(f.state().workspaceBuilder.blocks[0].body,'Личная заметка Алисы');assert.equal(f.state().workspaceBuilder.blocks[1].table.rows[0].cells.amount,12.5);
  await f.P.switchAccount('bob');assert.equal(f.state().workspaceBuilder.blocks[0].body,'Личная заметка Боба');assert.equal(f.state().workspaceBuilder.blocks[1].table.rows[0].cells.amount,999);
});

test('backup import preserves builder data and malformed builder cannot change the prior state',async t=>{
  const f=await fixture(t),saved=stateWithBuilder();
  assert.equal(await f.P.importText(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved})),true);
  assert.deepEqual(f.state().workspaceBuilder,saved.workspaceBuilder);
  const before=f.state(),invalid=mutateBuilder(b=>{b.sections[0].blocks=['missing']});
  await assert.rejects(f.P.importText(JSON.stringify(invalid)));
  assert.deepEqual(f.state(),before);
  const history=await f.P.history();assert.ok(history.length>0,'the pre-import protective copy remains available');
});
