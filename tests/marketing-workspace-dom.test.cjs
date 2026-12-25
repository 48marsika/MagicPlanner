const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');

const get=(f,id)=>f.document.getElementById(id);
const block=(f,id)=>f.state().workspaceBuilder.blocks.find(item=>item.id===id);
const mount=(f,id)=>f.document.querySelector('.smm-mount[data-smm-block="'+id+'"]');
const projectMount=(f,board)=>f.document.querySelector('.smm-mount[data-smm-project="'+board+'"]');
const card=(host,role)=>host.querySelector('.smm-card[data-role="'+role+'"]');
const date=(f,day=3)=>f.run('localPlannerDate().slice(0,7)')+'-'+String(day).padStart(2,'0');
const edit=(f,node,value)=>{assert.ok(node,'The inline editor must exist');node.value=value;change(f,node);};
function template(f,title='SMM для примера',section='other'){
  f.window.PlannerWorkspaceTools.openTemplates(section);
  const select=get(f,'workspaceTemplateSelect');
  assert.ok([...select.options].some(option=>option.value==='smm-marketing'),'The existing template picker must expose SMM и маркетинг');
  select.value='smm-marketing';change(f,select);
  const form=get(f,'workspaceTemplateForm');get(f,'workspaceTemplateTitle').value=title;submit(f,form);
  assert.equal(get(f,'workspaceTemplateError').textContent,'');
  const created=f.state().workspaceBuilder.blocks.find(item=>item.templateKey==='smm-marketing'&&item.title===title);
  assert.ok(created,'One native shared block must be created');return created;
}
function chooseProject(f,board){
  f.run("openPlannerView('projects')");const select=get(f,'projectWorkspaceSelect');select.value=board;change(f,select);return projectMount(f,board);
}
function canonicalExtras(f){return {treasury:f.state().treasury,week:f.state().week,scheduleEntries:f.state().scheduleEntries,developmentItems:f.state().developmentItems};}

test('project views show a separate urgent card without duplicate focus notes and do not write data',async()=>{
  const f=await createApp();try{
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;
    const host=chooseProject(f,'molva');assert.ok(host);assert.equal(host.querySelectorAll('.smm-card[data-smm-section]').length,8);
    for(const role of ['urgent','audience','strategy','calendar','funnel','analytics','ideas','competitors'])assert.ok(card(host,role),role+' must exist');
    assert.equal(host.firstElementChild.className,'smm-project-urgent');assert.equal(card(host,'urgent').parentElement,host.firstElementChild);
    assert.equal(host.querySelector('[data-role^=focus-]'),null);assert.equal(host.querySelector('.smm-focus-archive'),null);
    assert.ok(host.querySelectorAll('textarea[data-smm-date]').length>=28);
    for(const input of host.querySelectorAll('textarea[data-smm-date],textarea[data-smm-note],input[data-smm-row]'))assert.equal(input.value,'','Starter fields must contain no invented entries');
    chooseProject(f,'lipchanka');f.window.PlannerWorkspaceTools.openTemplates('other');const select=get(f,'workspaceTemplateSelect');select.value='smm-marketing';change(f,select);get(f,'workspaceTemplateDialog').close();
    assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('the existing template mechanism creates independent reusable SMM instances with inline calendar and focus editing',async()=>{
  const f=await createApp();try{
    const untouched=canonicalExtras(f),a=template(f,'Первый SMM'),b=template(f,'Второй SMM');assert.notEqual(a.id,b.id);
    assert.equal(f.state().workspaceBuilder.blocks.filter(item=>item.templateKey==='smm-marketing').length,2);
    assert.equal(mount(f,a.id).querySelectorAll('.smm-card[data-smm-section]').length,12);assert.equal(mount(f,b.id).querySelectorAll('.smm-card[data-smm-section]').length,12);
    edit(f,mount(f,a.id).querySelector('textarea[data-smm-date="'+date(f)+'"]'),'Тема первого проекта');
    edit(f,card(mount(f,a.id),'focus-week').querySelector('textarea[data-smm-note]'),'Закончить план недели');
    assert.match(JSON.stringify(block(f,a.id).marketing),/Тема первого проекта/);assert.match(JSON.stringify(block(f,a.id).marketing),/Закончить план недели/);
    assert.doesNotMatch(JSON.stringify(block(f,b.id).marketing),/Тема первого проекта|Закончить план недели/);
    assert.equal(mount(f,b.id).querySelector('textarea[data-smm-date="'+date(f)+'"]').value,'');
    assert.deepEqual(canonicalExtras(f),untouched);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('existing project calendar data is reused once and reads preserve groups, pets and the other project',async()=>{
  const f=await createApp();try{
    const d=date(f);f.run(`state.notebookAdditions={projects:{molva:{calendar:{'${d}':'Существующий календарь МОЛВЫ'},groups:[{id:'owner-group',name:'Своя ветка',items:[{id:'owner-item',title:'Свой пункт',note:'Сохранить'}]}],extension:{keep:true}},lipchanka:{calendar:{'${d}':'Существующий календарь Липчанки'}}},pets:[{id:'qa-pet',name:'Пробный питомец',photo:'',files:[],extension:{keep:true}}]};save();renderAll();`);
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision,host=chooseProject(f,'molva');
    assert.equal(host.querySelector('textarea[data-smm-date="'+d+'"]').value,'Существующий календарь МОЛВЫ');assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
    edit(f,host.querySelector('textarea[data-smm-date="'+d+'"]'),'Изменено в том же календаре');
    assert.equal(f.state().notebookAdditions.projects.molva.calendar[d],'Изменено в том же календаре');
    assert.doesNotMatch(JSON.stringify(f.state().notebookAdditions.projects.molva.marketing||{}),/Изменено в том же календаре|Существующий календарь МОЛВЫ/);
    assert.deepEqual(f.state().notebookAdditions.projects.molva.groups,before.notebookAdditions.projects.molva.groups);assert.deepEqual(f.state().notebookAdditions.pets,before.notebookAdditions.pets);assert.deepEqual(f.state().notebookAdditions.projects.lipchanka,before.notebookAdditions.projects.lipchanka);
    assert.equal(chooseProject(f,'lipchanka').querySelector('textarea[data-smm-date="'+d+'"]').value,'Существующий календарь Липчанки');
    assert.equal(chooseProject(f,'molva').querySelector('textarea[data-smm-date="'+d+'"]').value,'Изменено в том же календаре');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('calendar Undo targets one cell and keeps a later independent date unchanged',async()=>{
  const f=await createApp();try{
    const item=template(f,'Undo SMM'),a=date(f,3),b=date(f,4);edit(f,mount(f,item.id).querySelector('textarea[data-smm-date="'+a+'"]'),'Исходное изменение');
    f.run(`state.workspaceBuilder.blocks.find(item=>item.id==='${item.id}').marketing.sections.find(s=>s.role==='calendar').days['${b}']='Поздняя независимая запись';save();renderAll();`);
    click(f,'#undoDelete');assert.equal(mount(f,item.id).querySelector('textarea[data-smm-date="'+a+'"]').value,'');assert.equal(mount(f,item.id).querySelector('textarea[data-smm-date="'+b+'"]').value,'Поздняя независимая запись');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('section editors stay in a planner floating window and deletion/restoration uses the existing trash',async()=>{
  const f=await createApp();try{
    const item=template(f,'Редактор SMM'),host=mount(f,item.id),focus=card(host,'focus-week'),id=focus.dataset.smmSection;
    focus.querySelector('[data-smm-action="edit"]').click();const dialog=get(f,'overviewWindow-smmEditor');assert.ok(dialog?.open);const form=get(f,'smmEditorForm');assert.ok(dialog.contains(form));
    form.elements.title.value='Важное сегодня';form.elements.body.value='Проверить срок';form.elements.width.value='full';form.elements.height.value='480';submit(f,form);
    const resized=block(f,item.id).marketing.sections.find(s=>s.id===id);assert.equal(resized.width,'full');assert.equal(resized.height,480);
    assert.match(card(mount(f,item.id),'focus-week').textContent,/Важное сегодня/);assert.match(JSON.stringify(block(f,item.id).marketing),/Проверить срок/);
    card(mount(f,item.id),'focus-week').querySelector('[data-smm-action="delete"]').click();assert.equal(mount(f,item.id).querySelector('[data-smm-section="'+id+'"]'),null);
    const entry=f.state().recoveryBin?.items.at(-1);assert.ok(entry);assert.ok(JSON.stringify(entry.payload).includes('Важное сегодня'));
    f.run(`PlannerTrash.restore('${entry.id}')`);assert.ok(mount(f,item.id).querySelector('[data-smm-section="'+id+'"]'));assert.match(card(mount(f,item.id),'focus-week').textContent,/Важное сегодня/);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('section movement, collapse, duplication and typed table edits use independent canonical section records',async()=>{
  const f=await createApp();try{
    const item=template(f,'Подвижный SMM'),before=block(f,item.id).marketing.sections,focus=before.find(s=>s.role==='focus-week'),originalIndex=before.findIndex(s=>s.id===focus.id);
    card(mount(f,item.id),'focus-week').querySelector('[data-smm-action="move-up"]').click();
    assert.equal(block(f,item.id).marketing.sections.findIndex(s=>s.id===focus.id),originalIndex-1);
    card(mount(f,item.id),'focus-week').querySelector('[data-smm-action="collapse"]').click();assert.equal(block(f,item.id).marketing.sections.find(s=>s.id===focus.id).collapsed,true);assert.equal(card(mount(f,item.id),'focus-week').querySelector('.smm-card-body').hidden,true);
    card(mount(f,item.id),'focus-week').querySelector('[data-smm-action="collapse"]').click();edit(f,card(mount(f,item.id),'focus-week').querySelector('textarea[data-smm-note]'),'Скопировать только по явной команде');
    card(mount(f,item.id),'focus-week').querySelector('[data-smm-action="duplicate"]').click();const copies=block(f,item.id).marketing.sections.filter(s=>s.role==='focus-week');assert.equal(copies.length,2);assert.notEqual(copies[0].id,copies[1].id);assert.equal(copies[1].body,'Скопировать только по явной команде');
    const originalCard=mount(f,item.id).querySelector('[data-smm-section="'+focus.id+'"]');edit(f,originalCard.querySelector('textarea[data-smm-note]'),'Изменён только исходный блок');assert.equal(block(f,item.id).marketing.sections.find(s=>s.id===copies[1].id).body,'Скопировать только по явной команде');
    card(mount(f,item.id),'urgent').querySelector('[data-smm-action="add-row"]').click();let urgent=block(f,item.id).marketing.sections.find(s=>s.role==='urgent'),row=urgent.table.rows[0],textCol=urgent.table.columns.find(c=>c.type==='text'),checkCol=urgent.table.columns.find(c=>c.type==='checkbox');assert.ok(row);
    edit(f,card(mount(f,item.id),'urgent').querySelector('[data-smm-row="'+row.id+'"][data-smm-column="'+textCol.id+'"]'),'Срочная задача');
    const checkbox=card(mount(f,item.id),'urgent').querySelector('[data-smm-row="'+row.id+'"][data-smm-column="'+checkCol.id+'"]');checkbox.checked=true;change(f,checkbox);
    urgent=block(f,item.id).marketing.sections.find(s=>s.role==='urgent');assert.equal(urgent.table.rows[0].cells[textCol.id],'Срочная задача');assert.equal(urgent.table.rows[0].cells[checkCol.id],true);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('explicit whole-template duplication remaps IDs and retains an independent copy of entered dates',async()=>{
  const f=await createApp();try{
    const item=template(f,'Дублирование SMM'),d=date(f);edit(f,mount(f,item.id).querySelector('textarea[data-smm-date="'+d+'"]'),'Данные до дублирования');
    mount(f,item.id).querySelector('[data-smm-action="duplicate-template"]').click();const list=f.state().workspaceBuilder.blocks.filter(b=>b.templateKey==='smm-marketing');assert.equal(list.length,2);const duplicated=list.find(b=>b.id!==item.id);assert.ok(duplicated);
    assert.equal(mount(f,duplicated.id).querySelector('textarea[data-smm-date="'+d+'"]').value,'Данные до дублирования');
    const originalIds=new Set(block(f,item.id).marketing.sections.map(s=>s.id));assert.ok(duplicated.marketing.sections.every(s=>!originalIds.has(s.id)));
    edit(f,mount(f,item.id).querySelector('textarea[data-smm-date="'+d+'"]'),'Позднее изменение оригинала');assert.equal(mount(f,duplicated.id).querySelector('textarea[data-smm-date="'+d+'"]').value,'Данные до дублирования');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('stale inline controls refuse newer cell contents and an old project control cannot write after a board switch',async()=>{
  const f=await createApp();try{
    const item=template(f,'CAS SMM'),d=date(f),old=mount(f,item.id).querySelector('textarea[data-smm-date="'+d+'"]');
    f.run(`state.workspaceBuilder.blocks.find(item=>item.id==='${item.id}').marketing.sections.find(s=>s.role==='calendar').days['${d}']='Поздняя запись';save();`);const before=f.state();edit(f,old,'Устаревший ввод');assert.deepEqual(f.state(),before);
    const oldProject=chooseProject(f,'molva').querySelector('textarea[data-smm-date="'+d+'"]');chooseProject(f,'lipchanka');const current=f.state();edit(f,oldProject,'Опоздавшая запись другой доски');assert.deepEqual(f.state(),current);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('account replacement closes SMM editors and invalidates old calendar/form controls',async()=>{
  const f=await createApp();try{
    const item=template(f,'Аккаунт SMM'),old=mount(f,item.id).querySelector('textarea[data-smm-date="'+date(f)+'"]');card(mount(f,item.id),'urgent').querySelector('[data-smm-action="edit"]').click();const form=get(f,'smmEditorForm');
    await f.window.MagicPlannerPersistence.switchAccount('qa-smm-new-owner');const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;assert.equal(get(f,'overviewWindow-smmEditor').open,false);
    edit(f,old,'Запись старого аккаунта');form.elements.title.value='Старое окно';submit(f,form);assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('independent SMM instances retain their calendars and metadata after reload and actual backup/account round trip',async()=>{
  let f=await createApp(),reloaded=null;try{
    const first=template(f,'Перезагрузка A'),second=template(f,'Перезагрузка B'),d=date(f);edit(f,mount(f,first.id).querySelector('textarea[data-smm-date="'+d+'"]'),'План A');edit(f,mount(f,second.id).querySelector('textarea[data-smm-date="'+d+'"]'),'План B');
    const saved=f.state();reloaded=await createApp(saved);assert.deepEqual(block(reloaded,first.id).marketing,block(f,first.id).marketing);assert.deepEqual(block(reloaded,second.id).marketing,block(f,second.id).marketing);
    reloaded.window.PlannerSpaces.open('other',first.id);assert.equal(mount(reloaded,first.id).querySelector('textarea[data-smm-date="'+d+'"]').value,'План A');assert.equal(mount(reloaded,second.id).querySelector('textarea[data-smm-date="'+d+'"]').value,'План B');
    const backup=JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved}),P=f.window.MagicPlannerPersistence;await P.switchAccount('qa-smm-import');assert.equal(await P.importText(backup),true);assert.deepEqual(block(f,first.id).marketing,saved.workspaceBuilder.blocks.find(item=>item.id===first.id).marketing);assert.deepEqual(block(f,second.id).marketing,saved.workspaceBuilder.blocks.find(item=>item.id===second.id).marketing);assert.equal(P.hasConflict(),false);assert.deepEqual(f.errors,[]);assert.deepEqual(reloaded.errors,[]);
  }finally{f.close();reloaded?.close();}
});

test('a removed native project calendar rejects its detached old day editor without touching the canonical calendar',async()=>{
  const f=await createApp();try{
    const d=date(f);f.run(`state.notebookAdditions={projects:{molva:{calendar:{'${d}':'Сохранённая прежняя публикация'}}}};save();renderAll();`);
    const host=chooseProject(f,'molva'),calendar=card(host,'calendar'),oldDay=calendar.querySelector('textarea[data-smm-date="'+d+'"]');assert.equal(oldDay.value,'Сохранённая прежняя публикация');
    calendar.querySelector('[data-smm-action="delete"]').click();assert.equal(card(projectMount(f,'molva'),'calendar'),null);
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision,undoCount=f.run('undoStack.length');
    edit(f,oldDay,'Поздний ввод в удалённое окно');assert.deepEqual(f.state(),before);assert.equal(f.state().notebookAdditions.projects.molva.calendar[d],'Сохранённая прежняя публикация');assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.equal(f.run('undoStack.length'),undoCount);assert.match(get(f,'smmStatus').textContent,/удал|измен/);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('a failed shared SMM note save rolls back state, revision and Undo while retaining a clear save error',async()=>{
  const f=await createApp();try{
    const item=template(f,'Отказ сохранения SMM'),note=card(mount(f,item.id),'focus-week').querySelector('textarea[data-smm-note]');
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision,undoCount=f.run('undoStack.length');f.run('globalThis.smmOriginalSave=save;save=()=>false;');
    edit(f,note,'Этот текст ещё не сохранён');assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.equal(f.run('undoStack.length'),undoCount);assert.match(get(f,'smmStatus').textContent,/сохран/i);assert.deepEqual(f.errors,[]);
  }finally{f.run('if(globalThis.smmOriginalSave)save=globalThis.smmOriginalSave;');f.close();}
});

test('a failed SMM template creation leaves no partial registry record, placement or Undo action',async()=>{
  const f=await createApp();try{
    f.window.PlannerWorkspaceTools.openTemplates('other');const select=get(f,'workspaceTemplateSelect');select.value='smm-marketing';change(f,select);get(f,'workspaceTemplateTitle').value='Неуспешный шаблон';
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision,undoCount=f.run('undoStack.length');f.run('globalThis.smmOriginalSave=save;save=()=>false;');submit(f,get(f,'workspaceTemplateForm'));
    assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.equal(f.run('undoStack.length'),undoCount);assert.match(get(f,'workspaceTemplateError').textContent,/сохран/i);assert.equal((f.state().workspaceBuilder?.blocks||[]).some(b=>b.title==='Неуспешный шаблон'),false);assert.deepEqual(f.errors,[]);
  }finally{f.run('if(globalThis.smmOriginalSave)save=globalThis.smmOriginalSave;');f.close();}
});

test('detached SMM column controls remain harmless after account replacement clears the editor draft',async()=>{
  const f=await createApp();try{
    const item=template(f,'Старые столбцы SMM');card(mount(f,item.id),'urgent').querySelector('[data-smm-action="edit"]').click();
    const first=get(f,'smmEditorColumns').querySelector('.smm-editor-column'),name=first.querySelector('input'),type=first.querySelector('select'),remove=first.querySelector('button');assert.ok(name&&type&&remove);
    await f.window.MagicPlannerPersistence.switchAccount('qa-smm-columns-new-owner');assert.equal(get(f,'overviewWindow-smmEditor').open,false);const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;
    edit(f,name,'Запоздавшее название');type.value='number';change(f,type);remove.click();assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('a failed SMM creation Undo preserves templates, state and revision and remains available for a successful retry',async()=>{
  const f=await createApp();try{
    const existing=template(f,'Сохранить прежний SMM'),created=template(f,'Отменить новый SMM');
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision,undoCount=f.run('undoStack.length');assert.ok(undoCount>0);
    f.run('globalThis.smmOriginalSave=save;save=()=>false;');click(f,'#undoDelete');
    assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.equal(f.run('undoStack.length'),undoCount);assert.equal(get(f,'undoBar').hidden,false);assert.match(get(f,'toast').textContent,/сохран/i);assert.deepEqual(f.errors,[]);
    f.run('save=globalThis.smmOriginalSave;');click(f,'#undoDelete');
    assert.ok(block(f,existing.id));assert.equal(block(f,created.id),undefined);assert.equal(f.run('undoStack.length'),undoCount-1);assert.ok(f.window.MagicPlannerPersistence.getRecord().revision>revision);assert.deepEqual(f.errors,[]);
  }finally{f.run('if(globalThis.smmOriginalSave)save=globalThis.smmOriginalSave;');f.close();}
});

test('a custom sidebar can add an independent SMM template through its actual Add and Templates buttons',async()=>{
  const f=await createApp();try{
    const sectionId='custom-qa-smm-template';f.run(`PlannerBuilder.mutate(config=>config.sections.push({id:'${sectionId}',title:'Тестовый маркетинг',builtin:false,hidden:false,blocks:[]}));`);
    click(f,'.navbtn[data-view="'+sectionId+'"]');assert.equal(f.document.body.dataset.view,sectionId);
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;
    click(f,'#'+sectionId+' [data-builder-add]');assert.equal(get(f,'builderBlockPicker').open,true);click(f,'#builderBlockPicker [data-builder-open-templates]');assert.equal(get(f,'builderBlockPicker').open,false);assert.equal(get(f,'workspaceTemplateDialog').open,true);
    assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
    const select=get(f,'workspaceTemplateSelect');select.value='smm-marketing';change(f,select);get(f,'workspaceTemplateTitle').value='SMM через кнопку раздела';submit(f,get(f,'workspaceTemplateForm'));
    assert.equal(get(f,'workspaceTemplateError').textContent,'');const created=f.state().workspaceBuilder.blocks.find(b=>b.title==='SMM через кнопку раздела');assert.ok(created);
    assert.deepEqual(f.state().workspaceBuilder.sections.filter(s=>s.blocks.includes(created.id)).map(s=>s.id),[sectionId]);assert.equal(mount(f,created.id).closest('.builder-custom-view').id,sectionId);assert.equal(mount(f,created.id).querySelectorAll('.smm-card[data-smm-section]').length,12);
    for(const input of mount(f,created.id).querySelectorAll('textarea[data-smm-date],textarea[data-smm-note],input[data-smm-row]'))assert.equal(input.value,'');assert.equal(f.state().notebookAdditions?.projects?.molva?.marketing,undefined);assert.equal(f.state().notebookAdditions?.projects?.lipchanka?.marketing,undefined);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('named custom project sidebars expose eight non-duplicate SMM cards and edit the existing independent canonical calendars',async()=>{
  const f=await createApp();let reloaded=null;try{
    const d=date(f),molvaId='custom-qa-molva',lipchankaId='custom-qa-lipchanka';
    f.run(`state.notebookAdditions={projects:{molva:{calendar:{'${d}':'Прежний контент МОЛВЫ'},extension:{keep:'molva'}},lipchanka:{calendar:{'${d}':'Прежний контент Липчанки'},extension:{keep:'lipchanka'}}}};PlannerBuilder.mutate(config=>{config.sections.find(s=>s.id==='projects').hidden=true;config.sections.push({id:'${molvaId}',title:'МОЛВÁ',builtin:false,hidden:false,blocks:[]},{id:'${lipchankaId}',title:'Липчанка Онлайн',builtin:false,hidden:false,blocks:[]});});`);
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;assert.equal(f.document.querySelector('.navbtn[data-view="projects"]').hidden,true);
    const custom=(app,id,board)=>get(app,id).querySelector('.smm-project-custom[data-smm-sidebar="'+id+'"][data-smm-project="'+board+'"]');
    click(f,'.navbtn[data-view="'+molvaId+'"]');let host=custom(f,molvaId,'molva');assert.ok(host);assert.equal(host.closest('.builder-custom-view').id,molvaId);assert.equal(host.querySelectorAll('.smm-card[data-smm-section]').length,8);assert.equal(host.querySelector('textarea[data-smm-date="'+d+'"]').value,'Прежний контент МОЛВЫ');
    host.querySelector('[data-smm-action="legacy"]').click();assert.equal(get(f,'overviewWindow-smmLegacy').open,true);assert.equal(get(f,'overviewWindow-smmLegacy').querySelector('textarea[aria-label="Задачи '+d+'"]').value,'Прежний контент МОЛВЫ');f.window.OverviewFloatingWindows.close('smmLegacy');
    click(f,'.navbtn[data-view="'+lipchankaId+'"]');assert.equal(custom(f,lipchankaId,'lipchanka').querySelectorAll('.smm-card[data-smm-section]').length,8);assert.equal(custom(f,lipchankaId,'lipchanka').querySelector('textarea[data-smm-date="'+d+'"]').value,'Прежний контент Липчанки');
    custom(f,lipchankaId,'lipchanka').querySelector('[data-smm-action="legacy"]').click();assert.equal(get(f,'overviewWindow-smmLegacy').open,true);assert.equal(get(f,'overviewWindow-smmLegacy').querySelector('textarea[aria-label="Задачи '+d+'"]').value,'Прежний контент Липчанки');f.window.OverviewFloatingWindows.close('smmLegacy');
    assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.equal(f.state().notebookAdditions.projects.molva.marketing,undefined);assert.equal(f.state().notebookAdditions.projects.lipchanka.marketing,undefined);
    click(f,'.navbtn[data-view="'+molvaId+'"]');edit(f,custom(f,molvaId,'molva').querySelector('textarea[data-smm-date="'+d+'"]'),'Правка из своего sidebar');
    assert.equal(f.state().notebookAdditions.projects.molva.calendar[d],'Правка из своего sidebar');assert.equal(f.state().notebookAdditions.projects.molva.marketing.sidebarSectionId,molvaId);assert.doesNotMatch(JSON.stringify(f.state().notebookAdditions.projects.molva.marketing),/Правка из своего sidebar|Прежний контент МОЛВЫ/);assert.deepEqual(f.state().notebookAdditions.projects.lipchanka,before.notebookAdditions.projects.lipchanka);assert.equal(f.state().workspaceBuilder.blocks.length,before.workspaceBuilder.blocks.length);
    reloaded=await createApp(f.state());click(reloaded,'.navbtn[data-view="'+molvaId+'"]');assert.equal(custom(reloaded,molvaId,'molva').querySelector('textarea[data-smm-date="'+d+'"]').value,'Правка из своего sidebar');click(reloaded,'.navbtn[data-view="'+lipchankaId+'"]');assert.equal(custom(reloaded,lipchankaId,'lipchanka').querySelector('textarea[data-smm-date="'+d+'"]').value,'Прежний контент Липчанки');assert.deepEqual(f.errors,[]);assert.deepEqual(reloaded.errors,[]);
  }finally{f.close();reloaded?.close();}
});

test('custom project names and saved section IDs keep ownership while renamed, switched or removed controls cannot write',async()=>{
  const f=await createApp();try{
    const molvaId='custom-qa-molva-owner',lipchankaId='custom-qa-lipchanka-owner',unrelatedId='custom-qa-molva-unrelated',d=date(f);
    f.run(`PlannerBuilder.mutate(config=>{config.sections.find(s=>s.id==='projects').hidden=true;config.sections.push({id:'${molvaId}',title:'MOLVA',builtin:false,hidden:false,blocks:[]},{id:'${lipchankaId}',title:'Липчанка Онлайн',builtin:false,hidden:false,blocks:[]},{id:'${unrelatedId}',title:'Молва заметки',builtin:false,hidden:false,blocks:[]});});`);
    const custom=id=>get(f,id)?.querySelector('.smm-project-custom[data-smm-sidebar="'+id+'"]');assert.equal(custom(unrelatedId),null);assert.equal(f.state().notebookAdditions?.projects?.molva?.marketing,undefined);
    click(f,'.navbtn[data-view="'+molvaId+'"]');const beforeRename=custom(molvaId).querySelector('textarea[data-smm-date="'+d+'"]');f.run(`PlannerBuilder.mutate(config=>{config.sections.find(s=>s.id==='${molvaId}').title='Другие заметки';});`);assert.equal(custom(molvaId),null);
    let before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;edit(f,beforeRename,'Ввод после переименования без связи');assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
    f.run(`PlannerBuilder.mutate(config=>{config.sections.find(s=>s.id==='${molvaId}').title='МОЛВÁ';});`);click(f,'.navbtn[data-view="'+molvaId+'"]');edit(f,custom(molvaId).querySelector('textarea[data-smm-date="'+d+'"]'),'Запись из личного раздела');assert.equal(f.state().notebookAdditions.projects.molva.marketing.sidebarSectionId,molvaId);
    f.run(`PlannerBuilder.mutate(config=>{config.sections.find(s=>s.id==='${molvaId}').title='Мой маркетинг';});`);assert.equal(custom(molvaId).dataset.smmProject,'molva');assert.equal(custom(molvaId).querySelector('textarea[data-smm-date="'+d+'"]').value,'Запись из личного раздела');
    const beforeSwitch=custom(molvaId).querySelector('textarea[data-smm-date="'+d+'"]');click(f,'.navbtn[data-view="'+lipchankaId+'"]');before=f.state();revision=f.window.MagicPlannerPersistence.getRecord().revision;edit(f,beforeSwitch,'Запоздавший ввод другой страницы');assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.equal(f.state().notebookAdditions.projects.lipchanka?.calendar?.[d],undefined);
    click(f,'.navbtn[data-view="'+molvaId+'"]');const beforeDelete=custom(molvaId).querySelector('textarea[data-smm-date="'+d+'"]');f.run(`PlannerBuilder.mutate(config=>{config.sections=config.sections.filter(s=>s.id!=='${molvaId}');});`);assert.equal(get(f,molvaId),null);before=f.state();revision=f.window.MagicPlannerPersistence.getRecord().revision;edit(f,beforeDelete,'Ввод удалённой страницы');assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('urgent task dates and checkmarks stay editable while saved legacy focus notes remain intact in an archive',async()=>{
  const f=await createApp();try{
    const id='custom-qa-project-urgent',d=date(f,9);
    f.run(`const oldMarketing=MarketingTemplateCore.make(BuilderBlocksCore).marketing;
    oldMarketing.sections.find(s=>s.role==='focus-week').body='Сохранённая <заметка>';
    state.notebookAdditions={projects:{molva:{marketing:oldMarketing}}};
    PlannerBuilder.mutate(c=>c.sections.push({id:'${id}',title:'МОЛВÁ',builtin:false,hidden:false,blocks:[]}));`);
    click(f,'.navbtn[data-view="'+id+'"]');const host=get(f,id).querySelector('.smm-project-custom'),before=f.state();
    assert.equal(host.querySelectorAll('.smm-project-urgent [data-role="urgent"]').length,1);
    assert.equal(host.querySelector('.smm-grid [data-role="urgent"],.smm-grid [data-role^="focus-"]'),null);
    const archive=host.querySelector('.smm-focus-archive');assert.equal(archive.open,false);assert.equal(archive.querySelector('p').textContent,'Сохранённая <заметка>');archive.open=true;
    card(host,'urgent').querySelector('[data-smm-action="add-row"]').click();
    edit(f,card(host,'urgent').querySelector('[type="text"]'),'Срочная проверка');
    edit(f,card(host,'urgent').querySelector('[type="date"]'),d);
    const check=card(host,'urgent').querySelector('[type="checkbox"]');check.checked=true;change(f,check);
    const saved=f.state().notebookAdditions.projects.molva.marketing.sections;
    assert.deepEqual(saved.find(s=>s.role==='focus-week'),before.notebookAdditions.projects.molva.marketing.sections.find(s=>s.role==='focus-week'));
    assert.deepEqual(Object.values(saved.find(s=>s.role==='urgent').table.rows[0].cells),['Срочная проверка',d,true]);
    assert.equal(host.querySelector('.smm-focus-archive').open,true);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
