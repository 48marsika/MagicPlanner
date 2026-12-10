const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const source=fs.readFileSync(path.join(__dirname,'..','work-panels.js'),'utf8');
async function fixture(){const f=await createApp();if(!f.window.initPlannerWorkPanels)f.run(source);f.run('initPlannerWorkPanels()');return f;}
const blocks=f=>f.state().workspaceBuilder?.blocks||[];
const board=f=>blocks(f).find(block=>block.purpose==='readiness');
function createBoard(f){f.run('PlannerWorkPanels.open("board","work")');click(f,'#workReadinessCreate');return board(f);}
function firstRow(f){return board(f).table.rows[0];}
function addTask(f,title='Проверить задачу'){
  f.run('PlannerWorkPanels.open("board","work")');click(f,'#workReadinessAddTask');
  const b=board(f),row=b.table.rows.at(-1),input=f.document.querySelector(`#work [data-builder-row="${row.id}"][data-builder-cell="${b.readinessColumns.task}"]`);
  assert.ok(input);input.value=title;change(f,input);return board(f).table.rows.at(-1);
}
function validate(f){f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);}

test('work panel initialization and repeated open/render do not create or migrate any records',async()=>{
  const f=await fixture();try{
    const before=f.state();f.run('initPlannerWorkPanels();PlannerWorkPanels.renderNotes();PlannerWorkPanels.renderBoard();PlannerWorkPanels.renderTools();renderAll();PlannerWorkPanels.open("notes","work");PlannerWorkPanels.open("board","work");');
    assert.deepEqual(f.state(),before);assert.equal(blocks(f).length,0);
    assert.equal(f.document.querySelectorAll('#plannerSharedNotesSource').length,1);assert.equal(f.document.querySelectorAll('#plannerReadinessBoardSource').length,1);
    for(const toolbar of f.document.querySelectorAll('.builder-section-toolbar'))assert.equal(toolbar.querySelectorAll('[data-work-panel]').length,3);
    assert.equal(f.document.querySelectorAll('#overviewWindow-readinessBoard').length,1);validate(f);
  }finally{f.close();}
});

test('Notes previews every shared note and opens the existing editor without storing a cancelled draft',async()=>{
  const f=await fixture();try{
    f.run(`mutateBuilder(cfg=>{for(const [id,title,body,section]of [['note-one','Первая заметка','Текст первой','work'],['note-two','Вторая заметка','Текст второй','personal'],['note-free','Без размещения','Свободная заметка',null]]){cfg.blocks.push({id,type:'note',title,body});if(section)BuilderBlocksCore.attach(cfg,section,id);}});openPlannerView('personal');PlannerWorkPanels.open('notes','personal');`);
    assert.equal(f.document.querySelectorAll('[data-work-note]').length,3);
    assert.match(f.document.getElementById('plannerSharedNotesSource').textContent,/Свободная заметка/);
    const before=f.state();click(f,'#workNotesNew');assert.equal(f.document.getElementById('builderBlockEditor').open,true);
    const form=f.document.getElementById('builderBlockForm');form.elements.title.value='Несохранённая заметка';click(f,'#builderEditorCancel');assert.deepEqual(f.state(),before);
    click(f,'[data-work-note="note-two"] [data-builder-edit]');assert.equal(form.elements.title.value,'Вторая заметка');click(f,'#builderEditorCancel');
    click(f,'#workNotesNew');form.elements.title.value='Третья заметка';form.elements.body.value='Общий текст';submit(f,form);
    const created=blocks(f).find(block=>block.title==='Третья заметка');assert.ok(created);
    assert.ok(f.state().workspaceBuilder.sections.find(section=>section.id==='personal').blocks.includes(created.id));assert.equal(blocks(f).length,4);validate(f);
  }finally{f.close();}
});

test('Create board is one explicit shared table with four typed columns and no duplicate on stale creation',async()=>{
  const f=await fixture();try{
    f.run('PlannerWorkPanels.open("board","work")');const create=f.document.getElementById('workReadinessCreate'),before=f.state();
    create.click();const b=board(f);assert.ok(b);assert.equal(blocks(f).length,1);
    assert.deepEqual(b.table.columns.map(column=>[column.label,column.type]),[['Задача','text'],['Готово','checkbox'],['Срок','date'],['Заметка','text']]);assert.deepEqual(b.table.rows,[]);
    assert.ok(f.state().workspaceBuilder.sections.find(section=>section.id==='work').blocks.includes(b.id));
    assert.deepEqual(f.state().monthlyPlans,before.monthlyPlans);assert.deepEqual(f.state().body,before.body);
    create.click();assert.equal(blocks(f).length,1);assert.equal(board(f).id,b.id);
    f.run(`mutateBuilder(cfg=>{BuilderBlocksCore.find(cfg,'${b.id}').table.columns.find(c=>c.id==='${b.readinessColumns.done}').label='Сделано';});`);
    assert.equal(f.window.PlannerWorkPanels.roles(board(f)).done.id,b.readinessColumns.done);
    f.run(`mutateBuilder(cfg=>BuilderBlocksCore.removeColumn(cfg,'${b.id}','${b.readinessColumns.done}'));`);const missing=f.state();
    f.run('PlannerWorkPanels.renderBoard()');assert.deepEqual(f.state(),missing);assert.match(f.document.getElementById('plannerReadinessBoardSource').textContent,/столбец с отметкой/);validate(f);
  }finally{f.close();}
});

test('board status and move buttons edit only the shared checkbox and support scoped Undo',async()=>{
  const f=await fixture();try{
    const b=createBoard(f),row=addTask(f);f.run(`mutateBuilder(cfg=>BuilderBlocksCore.attach(cfg,'personal','${b.id}'));PlannerWorkPanels.open('board','work');`);
    const checkbox=f.document.querySelector(`[data-readiness-check="${row.id}"]`);checkbox.checked=true;change(f,checkbox);
    assert.equal(firstRow(f).cells[b.readinessColumns.done],true);assert.equal(blocks(f).length,1);
    assert.equal(f.document.querySelector(`#personal [data-builder-row="${row.id}"][data-builder-cell="${b.readinessColumns.done}"]`).checked,true);
    assert.equal(f.document.querySelector('[data-readiness-status="true"] [data-readiness-row]').dataset.readinessRow,row.id);
    click(f,`[data-readiness-move="${row.id}"]`);assert.equal(firstRow(f).cells[b.readinessColumns.done],false);
    click(f,'#undoDelete');assert.equal(firstRow(f).cells[b.readinessColumns.done],true);
    assert.equal(firstRow(f).cells[b.readinessColumns.task],'Проверить задачу');validate(f);
  }finally{f.close();}
});

test('row creation, field editing and Delete/Undo reuse the canonical table controls',async()=>{
  const f=await fixture();try{
    const b=createBoard(f);addTask(f,'Первая задача');const row=addTask(f,'Вторая задача');
    assert.equal(f.document.body.dataset.view,'work');assert.equal(f.window.PlannerSpaces.currentArea('work'),'materials');assert.equal(f.document.activeElement.dataset.builderRow,row.id);
    assert.equal(f.document.activeElement.closest('[data-builder-instance]').dataset.spaceAreaExcluded,'false','the canonical table is revealed before its new row receives focus');assert.equal(f.document.activeElement.closest('.builder-section-blocks').hidden,false);
    assert.equal(board(f).table.rows.length,2);
    const note=f.document.querySelector(`#work [data-builder-row="${row.id}"][data-builder-cell="${b.readinessColumns.note}"]`);note.value='Важная деталь';change(f,note);
    const remove=f.document.querySelector(`#work [data-builder-delete-row="${row.id}"]`);remove.click();assert.equal(board(f).table.rows.length,1);
    click(f,'#undoDelete');assert.equal(board(f).table.rows.length,2);assert.equal(board(f).table.rows.find(item=>item.id===row.id).cells[b.readinessColumns.note],'Важная деталь');
    f.run('PlannerWorkPanels.open("board","work")');assert.match(f.document.getElementById('plannerReadinessBoardSource').textContent,/Важная деталь/);validate(f);
  }finally{f.close();}
});

test('opening a readiness table reveals its assigned profile area without changing saved records or preferences',async()=>{
  const f=await fixture();try{
    const b=createBoard(f);
    f.run(`mutateBuilder(cfg=>{BuilderBlocksCore.find(cfg,'${b.id}').workspaceAreas={work:'load'};});PlannerSpaces.open('work','plannerScheduleHost');PlannerWorkPanels.open('board','work');`);
    const before=f.state(),record=f.window.MagicPlannerPersistence.getRecord().revision,table=f.document.querySelector(`#work [data-builder-instance="${b.id}"]`);
    assert.equal(f.window.PlannerSpaces.currentArea('work'),'schedule');assert.equal(table.dataset.spaceAreaExcluded,'true');assert.equal(table.closest('.builder-section-blocks').hidden,true);
    click(f,'#workReadinessOpenTable');
    assert.equal(f.document.body.dataset.view,'work');assert.equal(f.window.PlannerSpaces.currentArea('work'),'load');
    const revealed=f.document.querySelector(`#work [data-builder-instance="${b.id}"]`);assert.equal(f.document.querySelectorAll(`#work [data-builder-instance="${b.id}"]`).length,1);assert.equal(revealed.dataset.spaceAreaExcluded,'false');assert.equal(revealed.closest('.builder-section-blocks').hidden,false);assert.equal(revealed.closest('[hidden]'),null);
    assert.equal(f.window.OverviewFloatingWindows.isOpen('readinessBoard'),false);assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,record);validate(f);
  }finally{f.close();}
});

test('checkbox CAS refuses stale status and native drag changes the same cell without copying the row',async()=>{
  const f=await fixture();try{
    const b=createBoard(f),row=addTask(f);f.run('PlannerWorkPanels.open("board","work")');
    const stale=f.document.querySelector('[data-readiness-check]');
    f.run(`mutateBuilder(cfg=>BuilderBlocksCore.setCell(cfg,'${b.id}','${row.id}','${b.readinessColumns.done}',true,false));`);
    stale.checked=false;change(f,stale);assert.equal(firstRow(f).cells[b.readinessColumns.done],true);assert.match(f.document.getElementById('plannerReadinessMessage').textContent,/изменилась/);
    const card=f.document.querySelector('[data-readiness-row]'),start=new f.window.Event('dragstart',{bubbles:true,cancelable:true});Object.defineProperty(start,'dataTransfer',{value:{setData(){}}});card.dispatchEvent(start);
    f.document.querySelector('[data-readiness-status="false"]').dispatchEvent(new f.window.Event('drop',{bubbles:true,cancelable:true}));
    assert.equal(firstRow(f).cells[b.readinessColumns.done],false);assert.equal(board(f).table.rows.length,1);assert.equal(firstRow(f).id,row.id);validate(f);
  }finally{f.close();}
});

test('account replacement closes panels and late old controls cannot create or edit records in another account',async()=>{
  const f=await fixture();try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('qa-work-panel-a');
    const b=createBoard(f),row=addTask(f);f.run('PlannerWorkPanels.open("board","work")');const old=f.document.querySelector('[data-readiness-check]'),toolbar=f.document.querySelector('#work [data-work-panel="table"]');toolbar.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));
    await P.switchAccount('qa-work-panel-b');assert.equal(f.window.OverviewFloatingWindows.isOpen('readinessBoard'),false);assert.equal(f.document.getElementById('plannerReadinessBoardSource').hidden,true);
    old.checked=true;change(f,old);toolbar.click();assert.equal(f.document.getElementById('builderBlockEditor').open,false);assert.equal(blocks(f).length,0);
    await P.switchAccount('qa-work-panel-a');assert.equal(board(f).id,b.id);assert.equal(firstRow(f).id,row.id);assert.equal(firstRow(f).cells[b.readinessColumns.done],false);assert.equal(P.hasConflict(),false);validate(f);
  }finally{f.close();}
});
