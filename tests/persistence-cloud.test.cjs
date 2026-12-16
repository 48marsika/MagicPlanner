const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const {webcrypto}=require('node:crypto');
const persistenceSource=fs.readFileSync(path.join(__dirname,'../persistence.js'),'utf8');
const cloudSource=fs.readFileSync(path.join(__dirname,'../cloud.js'),'utf8');
const clone=value=>JSON.parse(JSON.stringify(value));
const defaults={settings:{title:'Планер'},week:{Понедельник:[]},yearGoals:[],habits:[],treasury:{funds:[],transactions:[]}};
const tick=()=>new Promise(resolve=>setTimeout(resolve,15));
async function harness(){
  const dom=new JSDOM('<div id="cloudStatus"></div><section id="settings"><div class="settings-grid"></div></section><div id="authOverlay"><div class="auth-card"><form id="authForm"><input id="authEmail"><input id="authPassword"></form><div id="authError"></div></div></div>',{url:'https://planner.test/',runScripts:'outside-only'});
  const w=dom.window;Object.defineProperty(w,'crypto',{value:webcrypto});w.TextEncoder=TextEncoder;
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.confirm=()=>true;w.alert=()=>{};w.toast=()=>{};w.console={...console,warn:()=>{}};
  w.eval(persistenceSource);const P=w.MagicPlannerPersistence;let local=P.load(w.JSON.parse(JSON.stringify(defaults)),x=>x);
  w.MagicPlannerBridge={getState:()=>w.JSON.parse(JSON.stringify(local)),normalize:x=>x,setState:x=>{local=w.JSON.parse(JSON.stringify(x));}};P.init();await P.ready;
  let remote={state:clone(defaults),plannerRevision:'r1'},subscriber,fail=false,transactions=0,writes=0,onCommit=null;
  const snapshot=data=>({exists:()=>!!data,data:()=>w.JSON.parse(JSON.stringify(data)),metadata:{hasPendingWrites:false,fromCache:false}});
  const user={uid:'alice',email:'alice@example.test'};
  const api={initializeApp:()=>({}),getAuth:()=>({}),getFirestore:()=>({}),setPersistence:async t=>{},enableIndexedDbPersistence:async t=>{},browserLocalPersistence:{},
    onAuthStateChanged:(_auth,callback)=>{queueMicrotask(()=>callback(user));},doc:(_db,...parts)=>parts.join('/'),serverTimestamp:()=>0,
    onSnapshot:(_ref,_options,callback)=>{subscriber=callback;queueMicrotask(()=>callback(snapshot(remote)));return()=>{};},
    runTransaction:async(_db,work)=>{transactions++;if(fail)throw Object.assign(new Error('offline'),{code:'unavailable'});let update;const result=await work({get:async()=>snapshot(remote),set:(_ref,data)=>{update=data;writes++;}});if(update){remote={...remote,...update};if(onCommit)onCommit();subscriber?.(snapshot(remote));}return result;},
    signInWithEmailAndPassword:async t=>{},signOut:async t=>{}
  };
  w.__firebaseTest=api;
  w.readStudentJournalSyncState=()=>({migrated:true,pending:{}});w.setStudentSyncStatus=()=>{};w.setStudentJournalAccount=()=>{};w.receiveStudentJournalCloud=()=>{};w.studentJournalNeedsSync=()=>false;
  let replacements=0;
  const tested=cloudSource.replace(/import\('https:\/\/www\.gstatic\.com\/firebasejs\/12\.2\.1\/firebase-(?:app|auth|firestore)\.js'\)/g,()=>{replacements++;return 'Promise.resolve(window.__firebaseTest)'});
  assert.equal(replacements,3);w.eval(tested);await tick();await tick();
  return {dom,w,P,state:()=>clone(local),edit(next){local=w.JSON.parse(JSON.stringify(next));return P.persist(local)},remote:()=>clone(remote),setRemote:data=>{remote=clone(data)},setFail:value=>{fail=value},setOnCommit:fn=>{onCommit=fn},transactions:()=>transactions,writes:()=>writes,flush:()=>w.MagicPlannerCloud.flush()};
}
test('network write failure leaves the actual local outbox and state intact',async t=>{
  const f=await harness();t.after(()=>f.dom.window.close());f.setFail(true);
  const next={...clone(defaults),yearGoals:[{id:'g',text:'Сохранить при обрыве'}]};assert.equal(f.edit(next),true);await f.P.whenStored();await f.flush();
  assert.equal(f.P.getRecord().dirty,true);assert.equal(f.state().yearGoals[0].text,'Сохранить при обрыве');assert.equal(f.remote().state.yearGoals.length,0);assert.ok(f.transactions()>0);
  const stored=JSON.parse(f.w.localStorage.getItem('magic-planner:v5:state:account:alice'));assert.equal(stored.dirty,true);assert.equal(stored.state.yearGoals[0].text,'Сохранить при обрыве');
  f.dom.window.close();
});

test('a clean accepted cloud version reports synchronized without queuing a false pending write',async t=>{
  const f=await harness();t.after(()=>f.dom.window.close());
  assert.equal(f.P.getRecord().dirty,false);
  f.w.MagicPlannerCloud.queueSave();
  assert.equal(f.w.document.getElementById('cloudStatus').dataset.state,'ok');
  assert.match(f.w.document.getElementById('cloudStatus').textContent,/Синхронизировано/);
});
test('oversized payload stays local and is not repeatedly sent to Firestore',async t=>{
  const f=await harness();t.after(()=>f.dom.window.close());f.edit({...clone(defaults),settings:{title:'Планер',quote:'x'.repeat(930*1024)}});await f.flush();
  assert.equal(f.transactions(),0);assert.equal(f.P.getRecord().dirty,true);assert.equal(f.w.document.getElementById('plannerCloudLimit').hidden,false);assert.match(f.w.document.getElementById('cloudStatus').textContent,/слишком большая/);
  f.dom.window.close();
});
test('transaction detects a newer server revision even before its listener arrives',async t=>{
  const f=await harness();t.after(()=>f.dom.window.close());f.edit({...clone(defaults),yearGoals:[{id:'g',text:'Ноутбук'}]});
  f.setRemote({state:{...clone(defaults),yearGoals:[{id:'g',text:'Телефон'}]},plannerRevision:'r2'});
  await f.flush();assert.equal(f.writes(),0);assert.equal(f.P.hasConflict(),true);assert.equal(f.state().yearGoals[0].text,'Ноутбук');assert.equal(f.remote().state.yearGoals[0].text,'Телефон');
  f.dom.window.close();
});
test('server echo of an in-flight write does not conflict with a later local edit',async t=>{
  const f=await harness();t.after(()=>f.dom.window.close());f.edit({...clone(defaults),yearGoals:[{id:'g',text:'Первая'}]});
  f.setOnCommit(()=>f.edit({...clone(defaults),yearGoals:[{id:'g',text:'Вторая'}]}));
  await f.flush();await tick();assert.equal(f.writes(),1);assert.equal(f.P.hasConflict(),false);assert.equal(f.P.getRecord().dirty,true);assert.equal(f.state().yearGoals[0].text,'Вторая');assert.ok(f.P.getRecord().baseToken.startsWith(f.remote().plannerRevision+':'));
  f.dom.window.close();
});
test('an older client that leaves plannerRevision unchanged cannot be silently overwritten',async t=>{
  const f=await harness();t.after(()=>f.dom.window.close());f.edit({...clone(defaults),yearGoals:[{id:'g',text:'Ноутбук'}]});
  f.setRemote({state:{...clone(defaults),yearGoals:[{id:'g',text:'Старое приложение на телефоне'}]},plannerRevision:'r1'});
  await f.flush();assert.equal(f.writes(),0);assert.equal(f.P.hasConflict(),true);assert.equal(f.remote().state.yearGoals[0].text,'Старое приложение на телефоне');
});

test('weekly focus text and independent marks travel in the same simulated planner write',async t=>{
  const app=await require('./app-fixture.cjs').createApp();
  t.after(()=>app.close());
  const week=app.window.PlannerFocusHabitsCore.dateInfo().week;
  const raw='  Начало  \r\n\r\nВторая задача\n';
  app.run('state.weeklyFocus='+JSON.stringify({[week]:raw})+'; PlannerFocusHabits.renderWeekFocus()');
  app.document.querySelectorAll('#plannerWeekFocusRows input')[2].click();
  const {weeklyFocus,weeklyFocusChecks}=app.state();
  const f=await harness();t.after(()=>f.dom.window.close());
  f.w.eval(fs.readFileSync(path.join(__dirname,'../focus-habits.js'),'utf8'));
  f.edit({...clone(defaults),weeklyFocus,weeklyFocusChecks});
  await f.flush();await tick();
  assert.equal(f.writes(),1);
  assert.deepEqual(f.remote().state.weeklyFocus,{[week]:raw});
  assert.deepEqual(f.remote().state.weeklyFocusChecks,weeklyFocusChecks);
  assert.deepEqual(weeklyFocusChecks[week].done,[2]);
  assert.equal(f.P.hasConflict(),false);
});
