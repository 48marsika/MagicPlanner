const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {JSDOM}=require('jsdom');
const core=require('../persistence.js');
const source=fs.readFileSync(path.join(__dirname,'../persistence.js'),'utf8');
const defaults={settings:{title:'Мой планер',opacity:93},week:{Понедельник:[]},yearGoals:[],habits:[],inbox:[],recurringTasks:[],treasury:{funds:[],transactions:[]},savings52:{active:null,pots:[],history:[]}};
const clone=value=>JSON.parse(JSON.stringify(value));
function realDefaults(){
  const planner=fs.readFileSync(path.join(__dirname,'../planner.js'),'utf8');
  const prefix=planner.slice(0,planner.indexOf('let applyingIncomingState='));
  return JSON.parse(vm.runInNewContext(prefix+'\nJSON.stringify(defaults)'));
}
test('complete production defaults and populated legacy layout keys pass validation',()=>{
  const actual=realDefaults();assert.deepEqual(core.validateState(actual,actual),actual);
  const saved=clone(actual);saved.cabinetLayout={order:['money','today','savings','projects','debt'],hidden:['debt','expenses']};
  assert.deepEqual(core.validateState(saved,actual),saved);
  const nullable=clone(saved);nullable.cabinetLayout={order:null,hidden:null};assert.deepEqual(core.validateState(nullable,actual),nullable);
  for(const field of ['order','hidden'])for(const invalid of [[null],[{}],[1],false,'today']){const broken=clone(saved);broken.cabinetLayout[field]=invalid;assert.throws(()=>core.validateState(broken,actual));}
});
test('legacy fund current and target accept only numeric money strings or numbers',()=>{
  const actual=realDefaults();
  for(const amount of ['','0','1234.56','1 234,56','-12,5','1e3',0,1234.56]){
    const saved=clone(actual);saved.treasury.funds[0].current=amount;saved.treasury.funds[0].target=amount;
    assert.deepEqual(core.validateState(saved,actual),saved);
  }
  for(const amount of [null,false,[],{},'не число','Infinity','1,2,3'])for(const field of ['current','target']){
    const broken=clone(actual);broken.treasury.funds[0][field]=amount;assert.throws(()=>core.validateState(broken,actual));
  }
});
function fixture(saved={}){
  const dom=new JSDOM('<div id="cloudStatus"></div><section id="settings"><div class="settings-grid"></div></section><div id="authOverlay"><div class="auth-card"></div></div>',{url:'https://planner.test/',runScripts:'outside-only'});
  const w=dom.window;
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
  w.confirm=()=>true;w.alert=()=>{};w.toast=()=>{};
  for(const [key,value]of Object.entries(saved))w.localStorage.setItem(key,value);
  w.eval(source);
  const P=w.MagicPlannerPersistence;
  let state=P.load(w.JSON.parse(JSON.stringify(defaults)),value=>value);
  w.MagicPlannerBridge={getState:()=>w.JSON.parse(JSON.stringify(state)),normalize:next=>w.JSON.parse(JSON.stringify({...defaults,...next})),setState:next=>{state=w.JSON.parse(JSON.stringify(next));}};
  P.init();
  return {dom,w,P,state:()=>clone(state),edit(next){state=w.JSON.parse(JSON.stringify(next));return P.persist(state)},saved(){return Object.fromEntries(Array.from({length:w.localStorage.length},(_,i)=>w.localStorage.key(i)).map(key=>[key,w.localStorage.getItem(key)]));},data:next=>w.JSON.parse(JSON.stringify(next))};
}
test('import rejects null, malformed records, future versions and polluted keys before any mutation',()=>{
  for(const value of [null,{settings:{},week:{},yearGoals:[null]},{settings:{},week:{},yearGoals:[{}]},{settings:{},week:{Понедельник:[{text:'x',done:'yes'}]}},{format:'magic-planner-backup',schemaVersion:99,state:defaults}])assert.throws(()=>core.parseBackup(JSON.stringify(value),defaults));
  assert.throws(()=>core.parseBackup('{"settings":{},"week":{},"__proto__":{"polluted":true}}',defaults));
  assert.throws(()=>core.parseBackup('{"settings":{"title":null},"week":{}}',defaults));
  assert.equal({}.polluted,undefined);
});
test('legacy exports and v5 exports preserve extension fields, signed savings ledger and notes',()=>{
  const value=clone(defaults);value.treasury.funds.push({name:'Резерв',current:100,target:200,ledger:[{id:'a',date:'2026-12-08',amountCents:-100,type:'adjustment',note:'Коррекция'}]});
  value.monthlyPlans={'2026-12':[{id:'p',text:'Здоровье',area:'body',notes:'Подробности'}]};
  value.monthEvents=[{id:'e',title:'Дата',date:'2026-12-08',note:'Заметка'}];value.monthPriorities={'2026-12':[{id:'p',title:'Цель',image:'data:image/jpeg;base64,YQ=='}]};
  assert.deepEqual(core.parseBackup(JSON.stringify(value),defaults),value);
  assert.deepEqual(core.parseBackup(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:value}),defaults),value);
  value.monthPriorities['2026-12'][0].image='https://invalid.test/image.jpg';assert.throws(()=>core.validateState(value,defaults));
});
test('pending local edits survive reload and an older cloud snapshot',async()=>{
  const a=fixture();await a.P.ready;
  const remote={...clone(defaults),yearGoals:[{id:'g',text:'Облако'}]};
  await a.P.receive(a.data(remote),'r1');
  const edited={...remote,yearGoals:[{id:'g',text:'Новая локальная цель'}]};a.edit(edited);await a.P.whenStored();
  const b=fixture(a.saved());await b.P.ready;
  assert.equal(b.P.getRecord().dirty,true);assert.equal(b.P.getRecord().baseToken,'r1');
  assert.equal(await b.P.receive(b.data(remote),'r1'),'write');
  assert.equal(b.state().yearGoals[0].text,'Новая локальная цель');
  a.dom.window.close();b.dom.window.close();
});
test('two devices with independent changes require a choice and retain both versions',async()=>{
  const f=fixture();await f.P.ready;
  const original={...clone(defaults),yearGoals:[{id:'g',text:'Изначально'}]};await f.P.receive(f.data(original),'r1');
  f.edit({...original,yearGoals:[{id:'g',text:'На ноутбуке'}]});
  const remote={...original,yearGoals:[{id:'g',text:'На телефоне'}]};assert.equal(await f.P.receive(f.data(remote),'r2'),'conflict');
  assert.equal(f.state().yearGoals[0].text,'На ноутбуке');assert.equal(f.P.hasConflict(),true);
  f.w.document.getElementById('takeRemotePlanner').click();
  await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(f.state().yearGoals[0].text,'На телефоне');assert.equal(f.P.getRecord().baseToken,'r2');assert.equal(f.P.getRecord().dirty,false);
  const histories=await f.P.history();assert.ok(histories.some(item=>item.state.yearGoals[0]?.text==='На ноутбуке'));assert.ok(histories.some(item=>item.state.yearGoals[0]?.text==='На телефоне'));
  f.dom.window.close();
});
test('account caches and local workspace remain separate across sign-in and sign-out',async()=>{
  const f=fixture();await f.P.ready;
  f.edit({...clone(defaults),yearGoals:[{id:'local',text:'Локально'}]});
  await f.P.switchAccount('alice');assert.equal(f.state().yearGoals.length,0);
  f.edit({...clone(defaults),yearGoals:[{id:'a',text:'Алиса'}]});
  await f.P.switchAccount('bob');assert.equal(f.state().yearGoals.length,0);
  f.edit({...clone(defaults),yearGoals:[{id:'b',text:'Боб'}]});
  await f.P.switchAccount('alice');assert.equal(f.state().yearGoals[0].text,'Алиса');
  await f.P.switchAccount(null);assert.equal(f.state().yearGoals[0].text,'Локально');
  f.dom.window.close();
});
test('acknowledging a prior cloud write retains edits made while it was in flight',async()=>{
  const f=fixture();await f.P.ready;await f.P.receive(f.data(defaults),'r1');
  f.edit({...clone(defaults),yearGoals:[{id:'a',text:'Первая'}]});const sent=f.P.getRecord();
  f.edit({...clone(defaults),yearGoals:[{id:'a',text:'Вторая'}]});
  f.P.acknowledge(sent.state,'r2',sent.revision);
  assert.equal(f.P.getRecord().dirty,true);assert.equal(f.P.getRecord().baseToken,'r2');assert.equal(f.state().yearGoals[0].text,'Вторая');
  f.dom.window.close();
});
test('safe import checkpoints prior data; rejected and cancelled imports do not replace it',async()=>{
  const f=fixture();await f.P.ready;f.edit({...clone(defaults),yearGoals:[{id:'old',text:'Старое'}]});
  const before=f.state();await assert.rejects(f.P.importText('null'));assert.deepEqual(f.state(),before);
  const next={...clone(defaults),yearGoals:[{id:'new',text:'Новое'}]};
  f.w.confirm=()=>false;assert.equal(await f.P.importText(JSON.stringify(next)),false);assert.deepEqual(f.state(),before);
  f.w.confirm=()=>true;assert.equal(await f.P.importText(JSON.stringify(next)),true);assert.equal(f.state().yearGoals[0].text,'Новое');
  assert.ok((await f.P.history()).some(item=>item.label==='Перед импортом'&&item.state.yearGoals[0]?.text==='Старое'));
  f.dom.window.close();
});
test('local app opens without Firebase or IndexedDB and reports total local storage failure',async()=>{
  const f=fixture();await f.P.ready;assert.equal(f.w.document.getElementById('authOverlay').classList.contains('hidden'),true);
  const prototype=Object.getPrototypeOf(f.w.localStorage),original=prototype.setItem;prototype.setItem=function(){throw new Error('QuotaExceededError')};
  assert.equal(f.edit({...clone(defaults),yearGoals:[{id:'a',text:'Не потерять'}]}),false);await f.P.whenStored();
  assert.equal(f.P.hasLocalWriteError(),true);assert.equal(f.w.document.getElementById('persistenceAlert').hidden,false);assert.equal(f.state().yearGoals[0].text,'Не потерять');
  prototype.setItem=original;f.dom.window.close();
});
test('a renderer failure rolls an otherwise valid import back before writing the new state',async()=>{
  const f=fixture();await f.P.ready;f.edit({...clone(defaults),yearGoals:[{id:'old',text:'Старая цель'}]});const before=f.state(),saved=f.P.getRecord();
  const original=f.w.MagicPlannerBridge.setState;f.w.MagicPlannerBridge.setState=next=>{original(next);if(next.yearGoals[0]?.text==='Ошибка рендера')throw new Error('test renderer rejected data');};
  await assert.rejects(f.P.importText(JSON.stringify({...clone(defaults),yearGoals:[{id:'new',text:'Ошибка рендера'}]})));
  assert.deepEqual(f.state(),before);assert.equal(f.P.getRecord().revision,saved.revision);
  const actual=JSON.parse(f.w.localStorage.getItem('magic-planner:v5:state:local'));assert.deepEqual(actual.state,before);
  f.dom.window.close();
});
test('switching account during an import checkpoint cannot apply the old import to the new account',async()=>{
  const f=fixture();await f.P.ready;await f.P.switchAccount('alice');
  const imported={...clone(defaults),yearGoals:[{id:'secret',text:'Копия Алисы'}]};
  const result=f.P.importText(JSON.stringify(imported));const rejection=assert.rejects(result,/Аккаунт изменился/);
  await f.P.switchAccount('bob');await rejection;
  assert.equal(f.P.getScope(),'account:bob');assert.equal(f.state().yearGoals.length,0);
  assert.equal((await f.P.history()).some(item=>item.state.yearGoals[0]?.text==='Копия Алисы'),false);
  f.dom.window.close();
});
test('sync decision never authorizes a stale device to overwrite newer server data',()=>{
  const state={settings:{},week:{}},changed={settings:{title:'x'},week:{}};
  const record=core.makeRecord('account:a',changed,{dirty:true,baseToken:'old'});
  assert.equal(core.decision(record,state,'new'),'conflict');
  assert.equal(core.decision(record,state,'old'),'write');
  assert.equal(core.decision(record,changed,'new'),'same');
  assert.equal(core.decision(record,null,null),'conflict');
});
