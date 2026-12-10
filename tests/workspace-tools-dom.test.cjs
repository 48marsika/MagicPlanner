const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
async function app(){const f=await createApp();if(!f.window.PlannerWorkspaceToolsCore)f.run(fs.readFileSync(path.join(__dirname,'..','workspace-tools.js'),'utf8'));f.run('initPlannerWorkspaceTools()');return f;}
const panel=(f,id='work')=>f.document.querySelector('.workspace-tools-filter[data-workspace-section="'+id+'"]');
function saveView(f,name){panel(f).querySelector('[data-workspace-view-save]').click();f.document.getElementById('workspaceViewName').value=name;submit(f,f.document.getElementById('workspaceViewForm'));assert.equal(f.document.getElementById('workspaceViewError').textContent,'');}

test('init, RAM filters and search are pure; filters intersect existing area exclusions',async()=>{
  const f=await app();try{
    f.run(`mutateBuilder(config=>{config.blocks.push({id:'qa-note',type:'note',title:'Книга QA',body:'Содержимое'},{id:'qa-table',type:'table',title:'Числа QA',table:{columns:[{id:'c',label:'Текст',type:'text'}],rows:[]}});config.sections.find(section=>section.id==='work').blocks.push('qa-note','qa-table')});openPlannerView('work')`);
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision,input=panel(f).querySelector('[data-workspace-filter-query]');input.focus();input.value='Книга';input.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    assert.equal(f.document.querySelector('#work [data-builder-instance="qa-table"]').hidden,true);const note=f.document.querySelector('#work [data-builder-instance="qa-note"]');note.dataset.spaceAreaExcluded='true';f.run('renderPlannerWorkspaceTools()');assert.equal(note.dataset.spaceAreaExcluded,'true');assert.equal(input.value,'Книга');assert.equal(panel(f).querySelector('[data-workspace-filter-count]').textContent,'0 из 2');note.dataset.spaceAreaExcluded='false';f.run('renderPlannerWorkspaceTools()');assert.equal(panel(f).querySelector('[data-workspace-filter-count]').textContent,'1 из 2');
    f.run('PlannerWorkspaceTools.openSearch()');const query=f.document.getElementById('workspaceSearchQuery');query.value='Книга';query.dispatchEvent(new f.window.Event('input',{bubbles:true}));assert.equal(f.document.querySelectorAll('.workspace-search-result').length,1);
    assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('template preview and cancel create nothing; one confirmation creates one block in the requested area',async()=>{
  const f=await app();try{
    if(!f.window.PlannerSpaces)f.window.PlannerSpaces={areas:()=>[{id:'notes',label:'Заметки'}],currentArea:()=> 'notes',defaultArea:()=> 'notes',open(){}};
    const section='personal',area=f.window.PlannerSpaces.currentArea(section),before=f.state();f.window.PlannerWorkspaceTools.openTemplates(section,area);
    change(f,Object.assign(f.document.getElementById('workspaceTemplateSelect'),{value:'shopping-list'}));assert.deepEqual(f.state(),before);f.document.getElementById('workspaceTemplateDialog').close();assert.deepEqual(f.state(),before);
    f.window.PlannerWorkspaceTools.openTemplates(section,area);const select=f.document.getElementById('workspaceTemplateSelect');select.value='shopping-list';change(f,select);submit(f,f.document.getElementById('workspaceTemplateForm'));assert.equal(f.document.getElementById('workspaceTemplateError').textContent,'');
    const block=f.state().workspaceBuilder.blocks.find(block=>block.templateKey==='shopping-list');assert.ok(block);assert.equal(block.table.rows.length,5);assert.equal(block.workspaceAreas[section],area);assert.ok(f.state().workspaceBuilder.sections.find(s=>s.id===section).blocks.includes(block.id));
    click(f,'#undoDelete');assert.equal(f.state().workspaceBuilder.blocks.some(item=>item.id===block.id),false);assert.deepEqual(f.state().treasury,before.treasury);assert.deepEqual(f.state().week,before.week);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('template Undo refuses to remove later edits or another placement',async()=>{
  const f=await app();try{
    f.window.PlannerWorkspaceTools.openTemplates('work');submit(f,f.document.getElementById('workspaceTemplateForm'));const block=f.state().workspaceBuilder.blocks.at(-1);assert.ok(block);
    f.run(`mutateBuilder(config=>{config.blocks.find(block=>block.id==='${block.id}').body='Более новое содержимое';BuilderBlocksCore.attach(config,'personal','${block.id}')})`);const before=f.state();click(f,'#undoDelete');assert.deepEqual(f.state(),before);assert.match(f.document.getElementById('toast').textContent,/изменён|размещён/);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('views save only on explicit action and targeted Undo keeps later views; backup and account caches stay isolated',async()=>{
  const f=await app();try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('qa-tools-a');f.window.PlannerWorkspaceTools.setFilter('work',{query:'книга',type:'note'});assert.equal(f.state().settings.workspaceViews,undefined);saveView(f,'Книги');const first=f.state().settings.workspaceViews.views[0];
    const saved=JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:f.state()});f.run(`state.settings.workspaceViews.views.push({id:'qa-later',name:'Позднее',sectionId:'work',query:'',type:'all'});save();renderAll()`);click(f,'#undoDelete');assert.deepEqual(f.state().settings.workspaceViews.views.map(view=>view.id),['qa-later']);
    await P.switchAccount('qa-tools-b');assert.equal(f.state().settings.workspaceViews,undefined);assert.equal(panel(f).querySelector('[data-workspace-filter-query]').value,'');assert.equal(await P.importText(saved),true);assert.equal(f.state().settings.workspaceViews.views[0].id,first.id);
    await P.switchAccount('qa-tools-a');assert.deepEqual(f.state().settings.workspaceViews.views.map(view=>view.id),['qa-later']);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('old template/view/search drafts cannot mutate or disclose another account records',async()=>{
  const f=await app();try{
    f.window.PlannerWorkspaceTools.openTemplates('work');const form=f.document.getElementById('workspaceTemplateForm');await f.window.MagicPlannerPersistence.switchAccount('qa-tools-new');const before=f.state();submit(f,form);assert.deepEqual(f.state(),before);
    panel(f).querySelector('[data-workspace-view-save]').click();const viewForm=f.document.getElementById('workspaceViewForm');f.document.getElementById('workspaceViewName').value='Старый вид';await f.window.MagicPlannerPersistence.switchAccount('qa-tools-other');const other=f.state();submit(f,viewForm);assert.deepEqual(f.state(),other);assert.equal(f.state().settings.workspaceViews,undefined);
    f.window.PlannerWorkspaceTools.openSearch();f.run(`state.inbox.push({id:'qa-search',text:'Исчезающий результат QA',done:false});save()`);const query=f.document.getElementById('workspaceSearchQuery');query.value='Исчезающий';query.dispatchEvent(new f.window.Event('input',{bubbles:true}));const old=f.document.querySelector('.workspace-search-result');assert.ok(old);
    await f.window.MagicPlannerPersistence.switchAccount('qa-tools-last');const last=f.state();old.click();assert.deepEqual(f.state(),last);assert.equal(f.document.getElementById('workspaceSearchResults').textContent,'');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('search navigation uses the existing inbox source and rejects an old result after the record changes',async()=>{
  const f=await app();try{
    const calls=[],prior=f.window.PlannerSpaces;f.window.PlannerSpaces={...(prior||{}),open:(section,target)=>calls.push([section,target])};
    f.run(`state.inbox.push({id:'qa-inbox-search',text:'Исходная задача QA',done:false});save();renderAll()`);const before=f.state();
    f.window.PlannerWorkspaceTools.openSearch();const query=f.document.getElementById('workspaceSearchQuery');query.value='Исходная задача';query.dispatchEvent(new f.window.Event('input',{bubbles:true}));click(f,'.workspace-search-result');assert.deepEqual(calls,[['other','inboxList']]);assert.deepEqual(f.state(),before);
    f.window.PlannerWorkspaceTools.openSearch();query.value='Исходная задача';query.dispatchEvent(new f.window.Event('input',{bubbles:true}));const old=f.document.querySelector('.workspace-search-result');f.run(`state.inbox[0].text='Более новое имя';save()`);const newer=f.state();old.click();assert.deepEqual(f.state(),newer);assert.equal(calls.length,1);assert.match(f.document.getElementById('workspaceSearchCount').textContent,/изменилась|удалена/);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('deleting a saved view checks the rendered version and Undo retains a later independent view',async()=>{
  const f=await app();try{
    saveView(f,'Исходный вид');let select=panel(f).querySelector('[data-workspace-view-select]');select.value=f.state().settings.workspaceViews.views[0].id;change(f,select);
    const button=panel(f).querySelector('[data-workspace-view-delete]');assert.equal(button.disabled,false);f.run(`state.settings.workspaceViews.views[0].name='Более новый вид'`);const before=f.state();button.click();assert.deepEqual(f.state(),before);assert.match(f.document.getElementById('workspaceToolsStatus').textContent,/уже изменился/);
    f.run('renderPlannerWorkspaceTools()');select=panel(f).querySelector('[data-workspace-view-select]');select.value=f.state().settings.workspaceViews.views[0].id;change(f,select);panel(f).querySelector('[data-workspace-view-delete]').click();assert.equal(f.state().settings.workspaceViews.views.length,0);
    f.run(`state.settings.workspaceViews.views.push({id:'qa-view-later',name:'Позднее',sectionId:'work',query:'',type:'all'});save();renderAll()`);click(f,'#undoDelete');assert.equal(f.state().settings.workspaceViews.views.length,2);assert.ok(f.state().settings.workspaceViews.views.some(view=>view.id==='qa-view-later'));assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('real search opens the existing native or shared source area and Personal filters leave nested planning blocks alone',async()=>{
  const f=await app();try{
    f.run(`state.week[days[0]]=[{text:'Нативная задача QA',done:false}];mutateBuilder(config=>{config.blocks.push({id:'qa-private-plan',type:'note',title:'Старый planning QA',body:'Не фильтровать как personal'},{id:'qa-trip-note',type:'note',title:'Поездка QA',body:'Маршрут',workspaceAreas:{personal:'trips'}});config.sections.find(section=>section.id==='planning').blocks.push('qa-private-plan');config.sections.find(section=>section.id==='personal').blocks.push('qa-trip-note')});renderAll()`);
    const week=f.document.getElementById('week'),before=f.state();assert.equal(f.document.querySelectorAll('.workspace-tools-filter[data-workspace-section="planning"]').length,0);
    f.window.PlannerWorkspaceTools.setFilter('personal',{query:'Ничего не найдётся',type:'table'});const planningBlock=f.document.querySelector('[data-builder-section="planning"] [data-builder-instance="qa-private-plan"]');assert.ok(planningBlock);assert.equal(planningBlock.hidden,false);
    f.window.PlannerWorkspaceTools.openSearch();let query=f.document.getElementById('workspaceSearchQuery');query.value='Поездка QA';query.dispatchEvent(new f.window.Event('input',{bubbles:true}));click(f,'.workspace-search-result');assert.equal(f.document.body.dataset.view,'personal');assert.equal(f.window.PlannerSpaces.currentArea('personal'),'trips');assert.equal(f.document.querySelector('[data-builder-instance="qa-trip-note"]').hidden,false);assert.equal(panel(f,'personal').querySelector('[data-workspace-filter-count]').textContent,'1 из 1');
    f.window.PlannerWorkspaceTools.setFilter('personal',{query:'Нет совпадения',type:'all'});assert.equal(panel(f,'personal').querySelector('[data-workspace-filter-count]').textContent,'0 из 1');
    f.window.PlannerWorkspaceTools.openSearch();query=f.document.getElementById('workspaceSearchQuery');query.value='Нативная задача';query.dispatchEvent(new f.window.Event('input',{bubbles:true}));click(f,'.workspace-search-result');assert.equal(f.document.body.dataset.view,'personal');assert.equal(f.window.PlannerSpaces.currentArea('personal'),'plans');assert.equal(f.document.getElementById('week'),week);assert.equal(panel(f,'personal').querySelector('[data-workspace-filter-count]').textContent,'0 из 1');assert.deepEqual(f.state(),before);assert.equal(f.state().week.Понедельник[0].id,undefined);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
