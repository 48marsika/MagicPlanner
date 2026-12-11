const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const vm=require('node:vm');
const {spawnSync}=require('node:child_process');
const {JSDOM,VirtualConsole}=require('jsdom');
const repo=path.resolve(__dirname,'..'),namespace='magic-planner:review:v1';
const generator=fs.existsSync(path.join(repo,'scripts','make-review.py'))?path.join(repo,'scripts','make-review.py'):path.join(repo,'..','make-review.py');
let html;
if(fs.existsSync(generator)){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'planner-review-')),output=path.join(temp,'review.html');
  const generated=spawnSync('python',[generator,'--source',path.join(repo,'index.html'),'--output',output],{encoding:'utf8'});
  assert.equal(generated.status,0,generated.stderr||generated.stdout);
  html=fs.readFileSync(output,'utf8');fs.unlinkSync(output);fs.rmdirSync(temp);
}else html=fs.readFileSync(path.join(repo,'review.html'),'utf8');
const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];

async function review(sessionValue){
  const errors=[],calls={local:0,sessionOther:0,idb:0,firebase:0,worker:0,fetch:0},console=new VirtualConsole();
  console.on('jsdomError',error=>{if(!/CSS|canvas|navigation/i.test(error.message))errors.push(error);});
  const dom=new JSDOM(html.replace(/<style>[\s\S]*?<\/style>/g,''),{url:'https://planner.test/review.html',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:console}),w=dom.window;
  const nativeLocal=w.localStorage,nativeSession=w.sessionStorage,prototype=w.Storage.prototype;
  const native={get:prototype.getItem,set:prototype.setItem,remove:prototype.removeItem,clear:prototype.clear,key:prototype.key};
  native.set.call(nativeLocal,'firebase:authUser:sentinel','PRIVATE-AUTH-SENTINEL');
  native.set.call(nativeLocal,'magic-planner:v5:active','account:private-sentinel');
  native.set.call(nativeLocal,'yuliaPlannerV3','PRIVATE-PLANNER-SENTINEL');
  native.set.call(nativeSession,'auth:unrelated','PRIVATE-SESSION-SENTINEL');
  if(sessionValue)native.set.call(nativeSession,namespace,sessionValue);
  for(const [name,fn]of [['getItem',native.get],['setItem',native.set],['removeItem',native.remove],['clear',native.clear],['key',native.key]])prototype[name]=function(...args){
    if(this===nativeLocal){calls.local++;throw new Error('Review accessed native localStorage');}
    if(this===nativeSession&&(name==='clear'||name==='key'||String(args[0])!==namespace)){calls.sessionOther++;throw new Error('Review accessed another native session key');}
    return fn.apply(this,args);
  };
  Object.defineProperty(w,'indexedDB',{value:{open(){calls.idb++;throw new Error('Native IDB accessed');}},configurable:true});
  Object.defineProperty(w,'firebase',{get(){calls.firebase++;throw new Error('Firebase accessed');},configurable:true});
  Object.defineProperty(w.navigator,'serviceWorker',{value:{register(){calls.worker++;return Promise.reject(new Error('Worker registered'));}},configurable:true});
  w.scrollTo=()=>{};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.Element.prototype.scrollIntoView=function(){};
  w.Element.prototype.animate=function(){return{finished:Promise.resolve(),cancel(){}}};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.show=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  w.confirm=()=>true;w.alert=message=>errors.push(new Error(message));w.fetch=()=>{calls.fetch++;return Promise.reject(new Error('Network disabled'));};
  w.URL.createObjectURL=()=> 'blob:test';w.URL.revokeObjectURL=()=>{};
  const context=dom.getInternalVMContext(),run=source=>vm.runInContext(source,context);
  for(const tag of scripts){
    const src=tag[1].match(/\bsrc\s*=\s*['"]([^'"]+)['"]/i);
    if(src){assert.doesNotMatch(src[1],/cloud\.js|firebase/i);const file=path.basename(src[1].split('?')[0]);new vm.Script(fs.readFileSync(path.join(repo,file),'utf8'),{filename:file}).runInContext(context);}
    else new vm.Script(tag[2],{filename:'review-inline-boot.js'}).runInContext(context);
  }
  await w.MagicPlannerPersistence.ready;await w.MagicPlannerPersistence.whenStored();
  return {dom,w,run,errors,calls,nativeLocal,nativeSession,native,state:()=>JSON.parse(JSON.stringify(w.MagicPlannerBridge.getState())),session:()=>native.get.call(nativeSession,namespace),close:()=>dom.window.close()};
}

function assertNativeUntouched(f){
  assert.equal(f.calls.local,0);assert.equal(f.calls.sessionOther,0);assert.equal(f.calls.idb,0);assert.equal(f.calls.firebase,0);assert.equal(f.calls.worker,0);assert.equal(f.calls.fetch,0);
  assert.equal(f.native.get.call(f.nativeLocal,'firebase:authUser:sentinel'),'PRIVATE-AUTH-SENTINEL');
  assert.equal(f.native.get.call(f.nativeLocal,'magic-planner:v5:active'),'account:private-sentinel');
  assert.equal(f.native.get.call(f.nativeLocal,'yuliaPlannerV3'),'PRIVATE-PLANNER-SENTINEL');
  assert.equal(f.native.get.call(f.nativeSession,'auth:unrelated'),'PRIVATE-SESSION-SENTINEL');
  assert.deepEqual(f.errors,[]);
}

test('generator preserves the actual app boot behind the seed and excludes auth/cloud/service worker startup',()=>{
  assert.match(html,/GENERATED SYNTHETIC REVIEW/);assert.match(html,/<meta name="planner-review" content="synthetic-isolated-v1">/);
  assert.match(scripts[0][1],/review-seed\.js\?planner-build=\d+/);assert.match(scripts[1][1],/data-review-guard/);
  assert.ok(scripts.some(tag=>tag[2].includes('initPlannerDashboard();')));assert.ok(scripts.some(tag=>tag[1].includes('mindmap.js')));
  assert.ok(scripts.some(tag=>tag[1].includes('work-panels.js')));assert.ok(scripts.some(tag=>tag[1].includes('shell-design.js')));
  assert.ok(!scripts.some(tag=>/cloud\.js|firebase|serviceWorker\.register/.test(tag[0])));
  assert.doesNotMatch(html,/<input\b[^>]*id="authEmail"[^>]*value="[^"]+"/);
});

test('actual review scripts and inline boot use only explicit examples and the isolated namespace',async()=>{
  const f=await review();try{
    const state=f.state();assert.equal(f.w.PlannerReviewIsolation.ready,true);assert.equal(f.w.PlannerReviewIsolation.namespace,namespace);
    assert.equal(f.w.indexedDB,undefined);assert.notEqual(f.w.localStorage,f.nativeLocal);assert.equal(f.w.localStorage,f.w.sessionStorage);
    assert.equal(state.settings.appearance,'cozy');assert.match(state.settings.title,/Режим примеров/);assert.equal(f.w.MagicPlannerPersistence.getScope(),'local');
    assert.equal(state.scheduleEntries.length,3);assert.ok(state.scheduleEntries.every(item=>item.recurrence==='weekly'));
    assert.equal(state.mindmaps.maps.length,1);assert.equal(state.mindmaps.maps[0].nodes.length,3);
    assert.equal(state.workspaceBuilder.blocks.filter(block=>block.type==='note').length,2);assert.equal(state.workspaceBuilder.blocks.filter(block=>block.purpose==='readiness').length,1);
    assert.ok(state.settings.overviewWidgets.countdown.date);assert.ok(f.w.document.getElementById('plannerClock'));assert.ok(f.w.document.getElementById('plannerReviewBadge'));
    assert.equal(f.w.document.getElementById('authEmail').value,'');assert.equal(f.w.document.getElementById('authOverlay').hidden,true);
    f.run('PlannerPersistenceCore.validateState(state,defaults)');assertNativeUntouched(f);
  }finally{f.close();}
});

test('synthetic changes survive reload in the review namespace without resetting examples or touching auth data',async()=>{
  const f=await review();let saved;
  try{
    const title=f.w.document.getElementById('titleInput');title.value='Пример после сохранения';f.w.document.getElementById('savePersonal').click();
    f.run('mutateBuilder(cfg=>{const note=cfg.blocks.find(block=>block.type==="note");note.body="Сохранённая пробная заметка";});');
    await f.w.MagicPlannerPersistence.whenStored();saved=f.session();assertNativeUntouched(f);
    assert.match(saved,/Пример после сохранения/);assert.match(saved,/Сохранённая пробная заметка/);
  }finally{f.close();}
  const reloaded=await review(saved);try{
    assert.equal(reloaded.state().settings.title,'Пример после сохранения');assert.equal(reloaded.state().workspaceBuilder.blocks.find(block=>block.type==='note').body,'Сохранённая пробная заметка');
    assert.equal(reloaded.state().scheduleEntries.length,3);assertNativeUntouched(reloaded);
  }finally{reloaded.close();}
});

test('native storage events cannot inject another tab account into the synthetic app',async()=>{
  const f=await review();try{
    const before=f.state(),record=f.w.MagicPlannerPersistence.getRecord();
    const incoming={...record,revision:record.revision+100,state:{...before,settings:{...before.settings,title:'PRIVATE REMOTE RECORD'}}};
    f.w.dispatchEvent(new f.w.StorageEvent('storage',{key:'magic-planner:v5:state:local',newValue:JSON.stringify(incoming),storageArea:f.nativeLocal}));
    assert.deepEqual(f.state(),before);assert.equal(f.w.MagicPlannerPersistence.hasConflict(),false);assertNativeUntouched(f);
  }finally{f.close();}
});

test('parser guard blocks following inline boot if the browser cannot isolate storage',()=>{
  const seed=fs.readFileSync(path.join(repo,'review-seed.js'),'utf8'),guard=scripts[1][2];
  const blocked=new JSDOM('<!doctype html><meta name="planner-review" content="synthetic-isolated-v1"><script>'+seed+'</script><script>'+guard+'</script><script>window.unisolatedAppRan=true;</script>',{
    url:'https://planner.test/review.html',runScripts:'dangerously',beforeParse(w){Object.defineProperty(w,'localStorage',{value:{getItem(){throw new Error('Unisolated read');}},configurable:false});}
  });
  try{assert.equal(blocked.window.PlannerReviewIsolation,undefined);assert.equal(blocked.window.unisolatedAppRan,undefined);assert.match(blocked.window.document.body.textContent,/Приложение не запущено/);}finally{blocked.window.close();}
});
