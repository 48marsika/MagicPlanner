const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change}=require('./app-fixture.cjs');

const molvaId='custom-launch-qa-molva',lipchankaId='custom-launch-qa-lipchanka',otherId='custom-launch-qa-other';
const get=(f,id)=>f.document.getElementById(id);
const revision=f=>f.window.MagicPlannerPersistence.getRecord().revision;
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const marks=f=>f.state().notebookAdditions?.molvaLaunchChecklist;
const unrelated=f=>{const value=f.state();delete value.notebookAdditions.molvaLaunchChecklist;return value;};
const checkbox=(f,id,completed=false)=>get(f,completed?'molvaLaunchCompleted':'molvaLaunchPending').querySelector('[data-molva-launch-check="'+id+'"]');
const rows=f=>[...get(f,'molvaLaunchSource').querySelectorAll('[data-molva-launch-item]')];
const mark=(f,id,done,completed=false)=>{const field=checkbox(f,id,completed);assert.ok(field,'The requested checkbox must exist');field.checked=done;change(f,field);return field;};
function open(f){
 click(f,'.navbtn[data-view="'+molvaId+'"]');
 click(f,'[data-molva-launch-open="'+molvaId+'"]');
 assert.equal(get(f,'overviewWindow-molvaLaunch').open,true);
 return get(f,'molvaLaunchSource');
}
async function seeded(){
 const f=await createApp();
 f.run(`{
  const date=localPlannerDate();
  state.notebookAdditions={
   books:[{id:'launch-book-qa',title:'Книга QA',genre:'Другое',rating:'5',notes:'Сохранить заметку'}],
   daily:{[date]:true},
   pets:[{id:'launch-pet-qa',name:'Питомец QA',weight:'4,7',visit:date,history:'Сохранить историю',files:[],extension:{budget:'Не менять'}}],
   projects:{molva:{calendar:{[date]:'Существующий контент МОЛВЫ'},marketing:MarketingTemplateCore.make(BuilderBlocksCore).marketing,extension:{keep:'molva'}},lipchanka:{calendar:{[date]:'Существующий контент Липчанки'},marketing:MarketingTemplateCore.make(BuilderBlocksCore).marketing,extension:{keep:'lipchanka'}}},
   extension:{keep:'notebook'}
  };
  PlannerBuilder.mutate(config=>{
   config.sections.push({id:'${molvaId}',title:'МОЛВÁ',builtin:false,hidden:false,blocks:[]},{id:'${lipchankaId}',title:'Липчанка Онлайн',builtin:false,hidden:false,blocks:[]},{id:'${otherId}',title:'Другие заметки',builtin:false,hidden:false,blocks:[]});
   let n=0;const shared=MarketingTemplateCore.make(BuilderBlocksCore,()=> 'launch-qa-shared-'+(++n));shared.title='Копия SMM МОЛВА';config.blocks.push(shared);config.sections.find(s=>s.id==='${otherId}').blocks.push(shared.id);
  });
  renderAll();
 }`);
 await tick();
 assert.deepEqual(f.errors,[]);
 return f;
}

test('only the existing MOLVA sidebar has one visible launch button; opening and repeated renders do not save or duplicate the template',async()=>{
 const f=await seeded();try{
  const source=get(f,'molvaLaunchSource'),before=f.state(),r=revision(f),core=f.window.MolvaLaunchCore;
  const all=[...f.document.querySelectorAll('[data-molva-launch-open]')];assert.equal(all.length,1);assert.equal(all[0].dataset.molvaLaunchOpen,molvaId);assert.ok(all[0].parentElement.classList.contains('builder-section-toolbar'));assert.equal(all[0].closest('.planner-more-actions'),null);
  for(const id of ['overview','projects',lipchankaId,otherId]){assert.equal(get(f,id).querySelector('[data-molva-launch-open]'),null);f.run(`openPlannerView('${id}')`);assert.equal(f.window.PlannerMolvaLaunch.open(id),null);}
  let external=0;f.window.open=()=>{external++;};open(f);
  assert.equal(get(f,'overviewWindow-molvaLaunch').contains(source),true);assert.equal(get(f,'molvaLaunchCompleted').open,false);assert.equal(get(f,'molvaLaunchCount').textContent,'Выполнено 0 из '+core.summary(undefined).total);
  assert.equal(rows(f).length,core.summary(undefined).total);assert.equal(new Set(rows(f).map(n=>n.dataset.molvaLaunchItem)).size,rows(f).length);assert.equal(source.querySelectorAll('iframe,a,form').length,0);assert.equal(external,0);
  for(let n=0;n<3;n++){f.run('initPlannerMolvaLaunch();renderAll();PlannerMolvaLaunch.decorate();');f.window.OverviewFloatingWindows.close('molvaLaunch');open(f);}
  await tick();assert.equal(f.document.querySelectorAll('[data-molva-launch-open]').length,1);assert.equal(f.document.querySelectorAll('#molvaLaunchSource').length,1);assert.equal(f.document.querySelectorAll('#overviewWindow-molvaLaunch').length,1);assert.equal(rows(f).length,core.summary(undefined).total);
  assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.equal(marks(f),undefined);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('checking hides the intact item in Completed; revealing and unchecking restores it without touching existing records',async()=>{
 const f=await seeded();try{
  open(f);const preserved=unrelated(f),id=f.window.MolvaLaunchCore.groups[0].items[0].id,total=rows(f).length;
  mark(f,id,true);assert.equal(marks(f).checked[id],true);assert.equal(checkbox(f,id),null);assert.equal(checkbox(f,id,true).checked,true);assert.equal(get(f,'molvaLaunchCompleted').open,false);assert.equal(rows(f).length,total);assert.match(get(f,'molvaLaunchCount').textContent,/Выполнено 1 из/);
  const afterMark=f.state(),r=revision(f);get(f,'molvaLaunchCompleted').querySelector('summary').click();await tick();assert.equal(get(f,'molvaLaunchCompleted').open,true);assert.equal(checkbox(f,id,true).checked,true);assert.deepEqual(f.state(),afterMark);assert.equal(revision(f),r);
  const groupId=f.window.MolvaLaunchCore.groups[0].id,originalGroup=get(f,'molvaLaunchPending').querySelector('[data-molva-launch-group="'+groupId+'"]');assert.equal(originalGroup.open,true);originalGroup.querySelector('summary').click();await tick();assert.equal(originalGroup.open,false);
  mark(f,id,false,true);assert.equal(marks(f).version,1);assert.equal(marks(f).checked[id],undefined);assert.equal(checkbox(f,id).checked,false);assert.equal(checkbox(f,id,true),null);assert.equal(rows(f).length,total);assert.match(get(f,'molvaLaunchCount').textContent,/Выполнено 0 из/);
  assert.equal(checkbox(f,id).closest('[data-molva-launch-group]').open,true);assert.equal(f.document.activeElement,checkbox(f,id));
  assert.deepEqual(unrelated(f),preserved);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('marks survive reload and backup roundtrip while old SMM calendars and personal records stay identical',async()=>{
 const f=await seeded();let reloaded;try{
  open(f);const preserved=unrelated(f),core=f.window.MolvaLaunchCore,first=core.groups[0].items[0].id,last=core.groups.at(-1).items.at(-1).id;
  mark(f,first,true);mark(f,last,true);const saved=f.state();
  assert.deepEqual(unrelated(f),preserved);
  const roundtrip=JSON.parse(f.run('JSON.stringify(PlannerPersistenceCore.parseBackup(JSON.stringify({format:"magic-planner-backup",schemaVersion:5,state}),defaults))'));assert.deepEqual(roundtrip,saved);
  reloaded=await createApp(saved);const beforeRead=reloaded.state(),r=revision(reloaded);open(reloaded);
  assert.equal(checkbox(reloaded,first,true).checked,true);assert.equal(checkbox(reloaded,last,true).checked,true);assert.equal(checkbox(reloaded,first),null);assert.equal(rows(reloaded).length,core.summary(undefined).total);assert.deepEqual(marks(reloaded),marks(f));assert.deepEqual(unrelated(reloaded),preserved);assert.deepEqual(reloaded.state(),beforeRead);assert.equal(revision(reloaded),r);
  assert.throws(()=>f.run('PlannerPersistenceCore.validateState({...state,notebookAdditions:{...state.notebookAdditions,molvaLaunchChecklist:{version:1,checked:{"brand-logo":"yes"}}}},defaults)'),/отмет|чек-лист/i);
  assert.deepEqual(f.errors,[]);assert.deepEqual(reloaded.errors,[]);
 }finally{f.close();reloaded?.close();}
});

test('failed save restores the checkbox, entire state and revision; retry changes only the intended mark',async()=>{
 const f=await seeded();try{
  open(f);const id=f.window.MolvaLaunchCore.groups[0].items[0].id,before=f.state(),r=revision(f),undo=f.run('undoStack.length');
  f.run('globalThis.launchQAOriginalSave=save;save=()=>false;');mark(f,id,true);
  assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.equal(f.run('undoStack.length'),undo);assert.equal(checkbox(f,id).checked,false);assert.equal(checkbox(f,id,true),null);assert.match(get(f,'molvaLaunchStatus').textContent,/сохран/i);
  f.run('save=launchQAOriginalSave;');mark(f,id,true);assert.equal(marks(f).checked[id],true);assert.deepEqual(unrelated(f),before);assert.ok(revision(f)>r);assert.deepEqual(f.errors,[]);
 }finally{f.run('if(globalThis.launchQAOriginalSave)save=launchQAOriginalSave;');f.close();}
});

test('detached rows cannot write after navigation, state replacement or account change',async()=>{
 const f=await seeded();try{
  open(f);const id=f.window.MolvaLaunchCore.groups[0].items[0].id,old=checkbox(f,id);click(f,'.navbtn[data-view="'+lipchankaId+'"]');let before=f.state(),r=revision(f);assert.equal(get(f,'overviewWindow-molvaLaunch').open,false);old.checked=true;change(f,old);assert.deepEqual(f.state(),before);assert.equal(revision(f),r);
  open(f);const beforeReplacement=checkbox(f,id);f.run('MagicPlannerBridge.setState(JSON.parse(JSON.stringify(state)),{persist:false});');before=f.state();r=revision(f);beforeReplacement.checked=true;change(f,beforeReplacement);assert.deepEqual(f.state(),before);assert.equal(revision(f),r);
  open(f);const beforeAccount=checkbox(f,id);await f.window.MagicPlannerPersistence.switchAccount('launch-qa-other-account');before=f.state();r=revision(f);beforeAccount.checked=true;change(f,beforeAccount);assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.equal(get(f,'overviewWindow-molvaLaunch').open,false);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('removing the MOLVA section closes the window and stale controls cannot create a checklist in another section',async()=>{
 const f=await seeded();try{
  open(f);const id=f.window.MolvaLaunchCore.groups[0].items[0].id,old=checkbox(f,id);f.run(`PlannerBuilder.mutate(config=>{config.sections=config.sections.filter(s=>s.id!=='${molvaId}');});`);await tick();
  assert.equal(get(f,molvaId),null);assert.equal(get(f,'overviewWindow-molvaLaunch').open,false);assert.equal(f.document.querySelectorAll('[data-molva-launch-open]').length,0);const before=f.state(),r=revision(f);old.checked=true;change(f,old);assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.equal(marks(f),undefined);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('phone fallback leases the same checklist into one modal and returns the source on close without saves',async()=>{
 const f=await seeded();try{
  f.document.body.dataset.device='phone';const before=f.state(),r=revision(f),source=get(f,'molvaLaunchSource');open(f);const dialog=get(f,'overviewWindow-molvaLaunch');assert.equal(dialog.getAttribute('aria-modal'),'true');assert.equal(dialog.dataset.mobile,'true');assert.equal(dialog.contains(source),true);assert.equal(f.document.querySelectorAll('#molvaLaunchSource').length,1);
  f.window.OverviewFloatingWindows.close('molvaLaunch');assert.equal(dialog.open,false);assert.equal(source.hidden,true);assert.equal(source.parentElement,f.document.body);assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});
