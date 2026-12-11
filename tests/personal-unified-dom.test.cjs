const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const get=(f,id)=>f.document.getElementById(id);
const mode=f=>get(f,'personalWorkspaceTabs').querySelector('[aria-pressed="true"]').dataset.personalView;
const pane=f=>get(f,'self').querySelector('.planner-space-pane:not([hidden])')?.dataset.spaceArea;
const dispatch=(f,node,type)=>node.dispatchEvent(new f.window.Event(type,{bubbles:true,cancelable:true}));

test('one Personal sidebar entry preserves the former Self source, configuration and record identities on read',async()=>{
 const f=await createApp();try{
  const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;
  const original=Object.fromEntries(['self','plannerMindmapHost','plannerPersonalCanvasHost','goals','monthlyGoalBox','goalLinksHost','developmentBodyHost'].map(id=>[id,get(f,id)]));
  f.run('openPlannerView("personal");renderAll();renderAll();');
  assert.equal(f.document.querySelector('.navbtn[data-view="self"]').hidden,true);
  assert.equal(f.document.querySelector('.navbtn[data-view="personal"]').hidden,false);
  assert.equal(get(f,'self').parentElement.id,'personalSelfHost');
  for(const [id,node]of Object.entries(original)){assert.equal(get(f,id),node);assert.equal(f.document.querySelectorAll('#'+id).length,1);}
  assert.equal(get(f,'personalWorkspaceTabs').children.length,8);assert.ok(get(f,'personalBalanceHost'));
  assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
  click(f,'#builderConfigureMenu');assert.equal(get(f,'builderMenuList').querySelector('[data-menu-section="self"]'),null);
  assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('Self, goal and body aliases enter Personal with the original selected native area without writes',async()=>{
 const f=await createApp();try{
  const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;
  for(const [alias,expected]of [['self','maps'],['goals','goals'],['mandatory','goals'],['body','care']]){
   f.run(`openPlannerView('${alias}');renderAll();`);assert.equal(f.document.body.dataset.view,'personal');assert.equal(mode(f),expected);assert.equal(pane(f),expected);assert.equal(get(f,'self').classList.contains('active'),true);assert.equal(get(f,'personalSelfHost').hidden,false);
  }
  assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('public source routes, workspace jumps and goal backlink buttons reveal their existing records',async()=>{
 const f=await createApp();try{
  const before=f.state();
  for(const [target,expected]of [['plannerMindmapHost','maps'],['goals','goals'],['goalLinksHost','goals'],['developmentBodyHost','care']]){
   assert.equal(f.window.PlannerSpaces.open('self',target),true);assert.equal(f.document.body.dataset.view,'personal');assert.equal(mode(f),expected);assert.equal(pane(f),expected);assert.equal(get(f,target).closest('#self'),get(f,'self'));
  }
  f.run('workspaceGoTo("developmentBodyHost")');assert.equal(mode(f),'care');
  click(f,'#goalLinksOpen');assert.equal(mode(f),'goals');assert.equal(pane(f),'goals');
  assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('opening native goals returns an Overview floating lease before displaying the same source in Personal',async()=>{
 const f=await createApp();try{
  const source=get(f,'goals'),before=f.state();f.window.OverviewFloatingWindows.open('goals');assert.equal(get(f,'overviewWindow-goals').open,true);
  f.window.PlannerSpaces.open('self','goals');assert.equal(get(f,'overviewWindow-goals').open,false);assert.equal(get(f,'goals'),source);assert.equal(source.closest('#self'),get(f,'self'));assert.equal(mode(f),'goals');assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('Self materials lease one entire source with existing filters, preserve edits and restore the active native pane',async()=>{
 const f=await createApp();try{
  f.run(`mutateBuilder(c=>{c.blocks.push({id:'self-note-qa',type:'note',title:'Прежняя заметка',body:'Исходный текст'});c.sections.find(s=>s.id==='self').blocks.push('self-note-qa');});openPlannerView('body');renderAll();`);
  const source=get(f,'self'),before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;
  click(f,'#personalWorkspaceNotes');const dialog=get(f,'overviewWindow-personalSelfMaterials');assert.equal(dialog.open,true);assert.equal(get(f,'self'),source);assert.equal(source.closest('dialog'),dialog);assert.equal(source.querySelectorAll('[data-builder-section="self"]').length,1);assert.ok(source.querySelector('.workspace-tools-filter'));
  assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
  f.run(`mutateBuilder(c=>c.blocks.find(b=>b.id==='self-note-qa').body='Изменено в том же блоке');`);f.window.OverviewFloatingWindows.close('personalSelfMaterials');
  assert.equal(get(f,'self'),source);assert.equal(source.parentElement.id,'personalSelfHost');assert.equal(mode(f),'care');assert.equal(pane(f),'care');assert.equal(f.state().workspaceBuilder.blocks.find(b=>b.id==='self-note-qa').body,'Изменено в том же блоке');assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('the Materials area picker stays in its window and preserves original block placements without preference writes',async()=>{
 const f=await createApp();try{
  f.run(`mutateBuilder(c=>{c.blocks.push({id:'self-map-note',type:'note',title:'Материал карты',body:'Текст',workspaceAreas:{self:'maps'}});c.sections.find(s=>s.id==='self').blocks.push('self-map-note');});openPlannerView('self');renderAll();`);
  const before=f.state();click(f,'#personalWorkspaceNotes');const select=get(f,'personalSelfMaterialArea');select.value='goals';change(f,select);assert.equal(get(f,'overviewWindow-personalSelfMaterials').open,true);assert.equal(pane(f),'goals');assert.equal(mode(f),'maps');select.value='maps';change(f,select);assert.ok(get(f,'self').querySelector('[data-builder-instance="self-map-note"]'));assert.deepEqual(f.state(),before);f.window.OverviewFloatingWindows.close('personalSelfMaterials');assert.equal(pane(f),'maps');assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('new native-area tabs persist only their Personal view; reload restores it and keeps all previous self preferences',async()=>{
 const f=await createApp();let second;try{
  f.run(`state.settings.workspacePanels={...(state.settings.workspacePanels||{}),self:'care'};openPlannerView('personal');`);
  const before=f.state();click(f,'[data-personal-view="maps"]');const saved=f.state();assert.equal(saved.settings.personalWorkspace.view,'maps');assert.equal(saved.settings.workspacePanels.self,'care');assert.deepEqual(saved.mindmaps,before.mindmaps);
  second=await createApp(saved);second.run('openPlannerView("personal")');assert.equal(mode(second),'maps');assert.equal(pane(second),'maps');assert.equal(get(second,'personalSelfHost').hidden,false);assert.equal(get(second,'personalWorkspaceSearch').hidden,true);assert.equal(get(second,'personalWorkspaceCategories').hidden,true);assert.deepEqual(second.errors,[]);assert.deepEqual(f.errors,[]);
 }finally{second?.close();f.close();}
});

test('native goal record links open Personal goals while preserving typed references and their source IDs',async()=>{
 const f=await createApp();try{
  f.run(`state.yearGoals=[{id:0,text:'Моя прежняя цель',done:false}];renderAll();`);const before=f.state();assert.equal(f.run(`PlannerRecordLinks.open({kind:'goal',id:0})`),true);assert.equal(f.document.body.dataset.view,'personal');assert.equal(mode(f),'goals');assert.equal(pane(f),'goals');assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('an old account toolbar gesture cannot persist a merged view in the next account',async()=>{
 const f=await createApp();try{
  f.run('openPlannerView("personal")');const button=get(f,'personalWorkspaceTabs').querySelector('[data-personal-view="maps"]');dispatch(f,button,'pointerdown');
  f.run('state=JSON.parse(JSON.stringify(state));delete state.settings.personalWorkspace;document.dispatchEvent(new Event("planner:scope-change"));');const before=f.state();button.click();assert.deepEqual(f.state(),before);assert.match(get(f,'personalWorkspaceStatus').textContent,/Аккаунт/);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('the merged menu remains visible if either former section was visible and one explicit visibility control hides both',async()=>{
 const f=await createApp();try{
  f.run(`mutateBuilder(c=>{c.sections.find(s=>s.id==='personal').hidden=true;c.sections.find(s=>s.id==='self').hidden=false;});renderAll();`);const before=f.state();
  assert.equal(f.document.querySelector('.navbtn[data-view="personal"]').hidden,false);assert.equal(f.document.querySelector('.navbtn[data-view="self"]').hidden,true);click(f,'#builderConfigureMenu');const row=get(f,'builderMenuList').querySelector('[data-menu-section="personal"]'),check=row.querySelector('input');assert.equal(check.checked,true);assert.deepEqual(f.state(),before);
  check.checked=false;change(f,check);assert.equal(f.state().workspaceBuilder.sections.find(s=>s.id==='personal').hidden,true);assert.equal(f.state().workspaceBuilder.sections.find(s=>s.id==='self').hidden,true);assert.equal(f.document.querySelector('.navbtn[data-view="personal"]').hidden,true);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('global search reaches the original goal in the unified Personal view without writing a preference',async()=>{
 const f=await createApp();try{
  f.run(`state.yearGoals=[{id:'search-goal',text:'Цель для поиска QA',done:false}];renderAll();`);const before=f.state();f.window.PlannerWorkspaceTools.openSearch();const query=get(f,'workspaceSearchQuery');query.value='Цель для поиска QA';dispatch(f,query,'input');click(f,'.workspace-search-result');assert.equal(f.document.body.dataset.view,'personal');assert.equal(mode(f),'goals');assert.equal(pane(f),'goals');assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});
