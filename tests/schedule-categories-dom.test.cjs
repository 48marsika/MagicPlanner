const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const clone=value=>JSON.parse(JSON.stringify(value));
const category=(id='cat-a',name='Спорт',extra={})=>({id,name,color:'green',archived:false,revision:0,...extra});
const event=(extra={})=>({id:'cat-event',title:'Проверочное событие',date:'2026-12-07',startMinute:600,durationMinutes:50,notes:'Исходная заметка',status:'scheduled',kind:'personal',color:'blue',recurrence:'weekly',revision:0,categoryId:'cat-a',...extra});
function seed(f,entries=[event()],categories=[category(),category('cat-b','Учёба',{color:'purple'})],date='2026-12-07'){
  f.run('state.scheduleCategories='+JSON.stringify(categories)+';state.scheduleEntries='+JSON.stringify(entries)+';scheduleNavigate('+JSON.stringify(date)+');renderAll()');
}
const element=(f,id)=>f.document.getElementById(id);
function filter(f,kind='all',category='all'){
  element(f,'plannerScheduleKindFilter').value=kind;element(f,'plannerScheduleCategoryFilter').value=category;change(f,element(f,'plannerScheduleCategoryFilter'));
}
function editor(f,id='cat-event@2026-12-14'){f.window.openPlannerScheduleEntry(id);return element(f,'plannerScheduleForm');}
function manager(f){f.window.openPlannerScheduleCategories();return element(f,'plannerScheduleCategoryForm');}
function row(f,id='cat-a'){return f.document.querySelector('[data-category-row="'+id+'"]');}

test('category init and repeated rendering are pure, keep all seven days and mark the current day accessibly',async()=>{
  const f=await createApp();try{
    const before=f.state(),today=f.run('scheduleToday()');f.window.scheduleNavigate(today);f.run('initPlannerScheduleCategories();renderAll();renderAll()');
    assert.deepEqual(f.state(),before);assert.equal(f.document.querySelectorAll('#plannerScheduleCategoryFilters').length,1);assert.equal(f.document.querySelectorAll('[data-schedule-column]').length,7);assert.equal(f.document.querySelectorAll('.planner-schedule-day-heading').length,7);assert.equal(f.document.querySelectorAll('.planner-schedule-day-heading.is-today button[aria-current="date"]').length,1);
    const host=element(f,'plannerScheduleHost');element(f,'work').append(host);f.run('renderAll()');assert.equal(element(f,'plannerScheduleCategoryFilters').closest('#plannerScheduleHost'),host);assert.equal(f.document.querySelectorAll('[data-schedule-column]').length,7);assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('a personal category is created explicitly and assigned to an event without changing its card palette',async()=>{
  const f=await createApp();try{
    const create=manager(f);create.elements.name.value='Тестовая категория';create.elements.color.value='pink';submit(f,create);
    const catalog=f.state().scheduleCategories;assert.equal(catalog.length,1);const id=catalog[0].id;assert.equal(catalog[0].color,'pink');element(f,'plannerScheduleCategoryDialog').close();
    f.run('openPlannerScheduleEntry(null,"2026-12-07",600)');const form=element(f,'plannerScheduleForm');form.elements.title.value='Событие с категорией';form.elements.kind.value='personal';form.elements.color.value='blue';form.elements.categoryId.value=id;submit(f,form);
    const stored=f.state().scheduleEntries[0];assert.equal(stored.categoryId,id);assert.equal(stored.color,'blue');const tag=f.document.querySelector('.planner-schedule-event .schedule-category-tag');assert.equal(tag.textContent,'Тестовая категория');assert.equal(tag.dataset.categoryColor,'pink');assert.equal(tag.closest('[data-schedule-entry]').dataset.scheduleColor,'blue');assert.match(f.document.querySelector('.planner-schedule-event-hit').getAttribute('aria-label'),/Тестовая категория/);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('renaming and recoloring a category update its labels everywhere while archive and Undo retain event assignments',async()=>{
  const f=await createApp();try{
    seed(f);const before=clone(f.state().scheduleEntries);manager(f);let form=row(f);form.elements.name.value='Движение';form.elements.color.value='orange';submit(f,form);
    assert.equal(f.state().scheduleCategories[0].id,'cat-a');assert.deepEqual(f.state().scheduleEntries,before);assert.equal(f.document.querySelector('.planner-schedule-event .schedule-category-tag').textContent,'Движение');assert.equal(f.document.querySelector('.planner-schedule-event .schedule-category-tag').dataset.categoryColor,'orange');
    form=row(f);form.querySelector('[data-category-archive]').click();assert.equal(f.state().scheduleCategories[0].archived,true);assert.deepEqual(f.state().scheduleEntries,before);element(f,'plannerScheduleCategoryDialog').close();let entry=editor(f);assert.match(entry.elements.categoryId.selectedOptions[0].textContent,/архив/);element(f,'plannerScheduleEditorDialog').close();
    f.run('openPlannerScheduleEntry(null,"2026-12-09",600)');entry=element(f,'plannerScheduleForm');assert.equal([...entry.elements.categoryId.options].some(option=>option.value==='cat-a'),false);element(f,'plannerScheduleEditorDialog').close();
    filter(f,'all','cat-a');
    // Today may also show a later occurrence of the weekly series.
    const occurrences=f.document.querySelectorAll('#plannerScheduleHost [data-schedule-entry]');
    assert.deepEqual([...occurrences].map(node=>node.dataset.scheduleEntry),['cat-event@2026-12-07']);
    assert.deepEqual(f.state().scheduleEntries,before);
    click(f,'#undoDelete');assert.equal(f.state().scheduleCategories[0].archived,false);assert.equal(f.state().scheduleCategories[0].name,'Движение');assert.deepEqual(f.state().scheduleEntries,before);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('synced category filters affect only visible events and never hide conflict checks or remove calendar days',async()=>{
  const f=await createApp();try{
    seed(f,[event({recurrence:'none'}),event({id:'lesson-b',title:'Урок B',date:'2026-12-08',startMinute:660,kind:'work',categoryId:'cat-b',recurrence:'none'}),event({id:'plain',date:'2026-12-09',categoryId:null,recurrence:'none'}),event({id:'lesson-a',title:'Занятый урок',startMinute:720,kind:'work',recurrence:'none'})]);const before=clone(f.state().scheduleEntries);
    filter(f,'work','cat-a');assert.equal(f.document.querySelectorAll('[data-schedule-entry]').length,1);assert.equal(f.document.querySelectorAll('[data-schedule-column]').length,7);assert.match(element(f,'plannerScheduleCategoryCount').textContent,/1 из 4/);assert.deepEqual(f.state().settings.scheduleCategoryFilter,{kind:'work',category:'cat-a'});assert.deepEqual(f.state().scheduleEntries,before);
    filter(f,'personal','none');assert.equal(f.document.querySelectorAll('[data-schedule-entry]').length,1);f.run('openPlannerScheduleEntry(null,"2026-12-07",720)');const form=element(f,'plannerScheduleForm');form.elements.title.value='Проверить занятое время';submit(f,form);assert.match(element(f,'plannerScheduleEditorOverlapText').textContent,/Занятый урок/);assert.deepEqual(f.state().scheduleEntries,before);element(f,'plannerScheduleEditorDialog').close();click(f,'#plannerScheduleFilterReset');assert.equal(f.document.querySelectorAll('[data-schedule-entry]').length,4);assert.deepEqual(f.state().settings.scheduleCategoryFilter,{kind:'all',category:'all'});assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('occurrence/series drafts and copy preserve category IDs while explicit clearing affects only one recurrence',async()=>{
  const f=await createApp();try{
    seed(f);let form=editor(f);form.elements.categoryId.value='cat-b';form.elements.editScope.value='series';change(f,form.elements.editScope);assert.equal(form.elements.categoryId.value,'cat-a');form.elements.categoryId.value='';form.elements.editScope.value='occurrence';change(f,form.elements.editScope);assert.equal(form.elements.categoryId.value,'cat-b');submit(f,form);
    assert.equal(f.state().scheduleEntries[0].categoryId,'cat-a');assert.equal(f.state().scheduleEntries[0].exceptions['2026-12-14'].categoryId,'cat-b');form=editor(f);click(f,'#plannerScheduleCopy');assert.equal(form.elements.categoryId.value,'cat-b');form.elements.date.value='2026-12-15';submit(f,form);assert.equal(f.state().scheduleEntries[1].categoryId,'cat-b');assert.equal(f.state().scheduleEntries[1].recurrence,'none');
    form=editor(f,'cat-event@2026-12-21');form.elements.categoryId.value='';submit(f,form);assert.equal(f.state().scheduleEntries[0].exceptions['2026-12-21'].categoryId,null);assert.equal(f.run('scheduleCurrentEntry("cat-event@2026-12-28").categoryId'),'cat-a');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('old filter interactions and category drafts cannot write into another account with matching IDs',async()=>{
  const f=await createApp();try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('category-a');seed(f);filter(f,'work','cat-a');
    const oldFilter=element(f,'plannerScheduleKindFilter');oldFilter.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));manager(f).elements.name.value='Не переносить';const staleRow=row(f);staleRow.elements.name.value='Старый черновик';
    await P.switchAccount('category-b');seed(f,[event({title:'Другой аккаунт'})],[category('cat-a','Новая категория')]);const before=clone(f.state());oldFilter.value='work';change(f,oldFilter);assert.equal(f.state().settings.scheduleCategoryFilter,undefined);assert.equal(oldFilter.value,'all');assert.equal(element(f,'plannerScheduleCategoryDialog').open,false);assert.equal(element(f,'plannerScheduleCategoryForm').elements.name.value,'');
    element(f,'plannerScheduleCategoryRows').append(staleRow);submit(f,staleRow);assert.deepEqual(f.state(),before);await P.switchAccount('category-a');assert.deepEqual(f.state().settings.scheduleCategoryFilter,{kind:'work',category:'cat-a'});assert.equal(f.state().scheduleCategories[0].name,'Спорт');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('category CAS rejects stale edits, and catalog, filter and assignments roundtrip through backup import',async()=>{
  const f=await createApp();try{
    seed(f);manager(f);const form=row(f);form.elements.name.value='Устаревшее';f.run('state.scheduleCategories[0].name="Актуальная категория";state.scheduleCategories[0].revision++');submit(f,form);assert.equal(f.state().scheduleCategories[0].name,'Актуальная категория');assert.match(element(f,'plannerScheduleCategoryError').textContent,/изменилась/);element(f,'plannerScheduleCategoryDialog').close();filter(f,'personal','cat-a');
    const snapshot=f.state();await f.window.MagicPlannerPersistence.switchAccount('category-import');assert.equal(await f.window.MagicPlannerPersistence.importText(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:snapshot})),true);assert.deepEqual(f.state().scheduleCategories,snapshot.scheduleCategories);assert.deepEqual(f.state().settings.scheduleCategoryFilter,snapshot.settings.scheduleCategoryFilter);assert.deepEqual(f.state().scheduleEntries,snapshot.scheduleEntries);assert.equal(f.document.querySelector('.schedule-category-tag').textContent,'Актуальная категория');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
