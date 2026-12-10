const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const clone=value=>JSON.parse(JSON.stringify(value));
const builder=f=>JSON.parse(f.run('JSON.stringify(builderConfig())'));
const host=(f,id='work')=>f.document.querySelector('.builder-section-blocks[data-builder-section="'+id+'"]');
const form=f=>f.document.getElementById('builderBlockForm');
const columns=f=>[...f.document.querySelectorAll('#builderColumnRows [data-builder-column]')];
function start(f){
  f.run('openPlannerView("work")');click(f,'#work [data-builder-add]');const button=f.document.querySelector('[data-builder-new-type="table"]');assert.equal(button.textContent,'+ Таблица');button.click();return form(f);
}
function setColumn(line,label,type){line.querySelector('[data-column-label]').value=label;line.querySelector('[data-column-type]').value=type;}
function createTable(f,title='Мои данные'){
  const editor=start(f);editor.elements.title.value=title;editor.elements.initialRows.value='1';submit(f,editor);return builder(f).blocks.find(block=>block.title===title);
}
function attach(f,id,section='personal'){f.window.openBlockPicker(section);click(f,'[data-builder-attach="'+id+'"]');f.document.getElementById('builderBlockPicker').close();}

test('real Add menu creates a table with all typed columns and initial rows in one save',async()=>{
  const f=await createApp();try{
    const editor=start(f);assert.equal(f.document.getElementById('builderEditorTitle').textContent,'Новая таблица');assert.equal(editor.elements.initialRows.value,'0');assert.equal(builder(f).blocks.length,0);assert.equal(f.document.querySelectorAll('#builderColumnRows [data-builder-save-column]').length,0);
    editor.elements.title.value='Мои покупки';editor.elements.initialRows.value='2';setColumn(columns(f)[0],'Покупка','text');setColumn(columns(f)[1],'Когда','date');
    f.document.getElementById('builderNewColumnLabel').value='Куплено';f.document.getElementById('builderNewColumnType').value='checkbox';submit(f,editor);
    const block=builder(f).blocks[0];assert.equal(block.type,'table');assert.equal(block.title,'Мои покупки');assert.deepEqual(block.table.columns.map(column=>[column.label,column.type]),[['Покупка','text'],['Когда','date'],['Куплено','checkbox']]);assert.equal(block.table.rows.length,2);
    const [text,date,check]=block.table.columns;assert.deepEqual(block.table.rows.map(row=>[row.cells[text.id],row.cells[date.id],row.cells[check.id]]),[['','',false],['','',false]]);
    assert.equal(builder(f).sections.find(section=>section.id==='work').blocks.filter(id=>id===block.id).length,1);assert.equal(host(f).querySelectorAll('tbody tr').length,2);assert.equal(f.document.getElementById('builderBlockEditor').open,false);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('cancel discards a fully configured draft, and reopening starts with zero rows and two default columns',async()=>{
  const f=await createApp();try{
    const initial=clone(builder(f)),saved=f.state().workspaceBuilder,editor=start(f);editor.elements.title.value='Отменённая таблица';editor.elements.initialRows.value='20';setColumn(columns(f)[0],'Черновик','date');f.document.getElementById('builderNewColumnLabel').value='Сумма';click(f,'[data-builder-add-column]');click(f,'#builderEditorCancel');assert.deepEqual(builder(f),initial);assert.deepEqual(f.state().workspaceBuilder,saved);
    const next=start(f);assert.equal(next.elements.initialRows.value,'0');assert.equal(columns(f).length,2);assert.deepEqual(columns(f).map(line=>line.querySelector('[data-column-label]').value),['Название','Значение']);assert.equal(f.document.getElementById('builderNewColumnLabel').value,'');f.document.getElementById('builderBlockEditor').close();assert.deepEqual(builder(f),initial);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('new table column drafts survive add, delete and local Undo, while invalid structure and row counts save nothing',async()=>{
  const f=await createApp();try{
    const editor=start(f);editor.elements.title.value='Настроенная таблица';setColumn(columns(f)[0],'Список','text');f.document.getElementById('builderNewColumnLabel').value='Готово';f.document.getElementById('builderNewColumnType').value='checkbox';click(f,'[data-builder-add-column]');assert.equal(columns(f)[0].querySelector('[data-column-label]').value,'Список');
    const removed=columns(f)[1].dataset.builderColumn;click(f,'[data-builder-delete-column="'+removed+'"]');setColumn(columns(f)[0],'Переименовано','text');click(f,'#builderLocalColumnUndo');assert.equal(columns(f)[0].querySelector('[data-column-label]').value,'Переименовано');assert.equal(columns(f).length,3);assert.equal(builder(f).blocks.length,0);
    columns(f)[0].querySelector('[data-column-label]').value='';submit(f,editor);assert.equal(builder(f).blocks.length,0);assert.match(f.document.getElementById('builderBlockError').textContent,/Название/);columns(f)[0].querySelector('[data-column-label]').value='Список';
    editor.elements.initialRows.value='-1';submit(f,editor);assert.equal(builder(f).blocks.length,0);assert.match(f.document.getElementById('builderBlockError').textContent,/начальных строк/);editor.elements.initialRows.value='10001';submit(f,editor);assert.equal(builder(f).blocks.length,0);
    editor.elements.initialRows.value='0';submit(f,editor);assert.equal(builder(f).blocks.length,1);assert.equal(builder(f).blocks[0].table.rows.length,0);assert.equal(builder(f).blocks[0].table.columns.length,3);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('saved table Save applies title and all column inputs atomically and updates shared placements',async()=>{
  const f=await createApp();try{
    const block=createTable(f);attach(f,block.id);const text=host(f).querySelector('[data-builder-cell="'+block.table.columns[0].id+'"]');text.value='Книга';change(f,text);
    host(f).querySelector('[data-builder-edit]').click();const editor=form(f);assert.equal(f.document.getElementById('builderInitialRowsField').hidden,true);editor.elements.title.value='Общий список';setColumn(columns(f)[0],'Сумма','number');setColumn(columns(f)[1],'Количество','number');const before=clone(builder(f));submit(f,editor);assert.deepEqual(builder(f),before);assert.match(f.document.getElementById('builderBlockError').textContent,/Строка 1/);
    setColumn(columns(f)[0],'Предмет','text');f.document.getElementById('builderNewColumnLabel').value='Готово';f.document.getElementById('builderNewColumnType').value='checkbox';submit(f,editor);
    const updated=builder(f).blocks[0];assert.equal(updated.title,'Общий список');assert.deepEqual(updated.table.columns.map(column=>column.label),['Предмет','Количество','Готово']);assert.equal(updated.table.rows[0].cells[block.table.columns[0].id],'Книга');assert.equal(builder(f).blocks.length,1);
    for(const section of ['work','personal']){assert.equal(host(f,section).querySelector('h2').textContent,'Общий список');assert.equal(host(f,section).querySelector('[data-builder-cell="'+block.table.columns[0].id+'"]').value,'Книга');assert.match(host(f,section).textContent,/Количество/);}
    host(f).querySelector('[data-builder-add-row]').click();assert.equal(builder(f).blocks[0].table.rows.length,2);host(f).querySelector('[data-builder-delete-row]').click();assert.equal(builder(f).blocks[0].table.rows.length,1);click(f,'#undoDelete');assert.equal(builder(f).blocks[0].table.rows.length,2);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('remove here preserves the registry and direct Delete everywhere confirms and restores all data with Undo',async()=>{
  const f=await createApp();try{
    const block=createTable(f);attach(f,block.id);host(f).querySelector('[data-builder-detach]').click();assert.equal(builder(f).blocks.length,1);assert.equal(host(f).querySelector('[data-builder-instance]'),null);assert.ok(host(f,'personal').querySelector('[data-builder-instance]'));click(f,'#undoDelete');
    host(f).querySelector('[data-builder-edit]').click();assert.equal(f.document.getElementById('builderEditorDeleteTable').hidden,false);const before=clone(builder(f));let confirmation='';f.window.confirm=text=>{confirmation=text;return false;};click(f,'#builderEditorDeleteTable');assert.match(confirmation,/всеми строками/);assert.match(confirmation,/всех разделов/);assert.deepEqual(builder(f),before);
    f.window.confirm=()=>true;click(f,'#builderEditorDeleteTable');assert.equal(builder(f).blocks.length,0);assert.ok(builder(f).sections.every(section=>!section.blocks.includes(block.id)));assert.equal(f.document.getElementById('builderBlockEditor').open,false);click(f,'#undoDelete');assert.deepEqual(builder(f),before);assert.equal(host(f,'work').querySelectorAll('tbody tr').length,1);assert.equal(host(f,'personal').querySelectorAll('tbody tr').length,1);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('stale saved-table edits and deletion are rejected, while an account switch discards new table structure drafts',async()=>{
  const f=await createApp();try{
    const block=createTable(f);host(f).querySelector('[data-builder-edit]').click();const editor=form(f);editor.elements.title.value='Устаревшее';
    f.run('mutateBuilder(config=>{config.blocks.find(block=>block.id==='+JSON.stringify(block.id)+').title="Актуальная таблица"})');submit(f,editor);assert.equal(builder(f).blocks[0].title,'Актуальная таблица');assert.match(f.document.getElementById('builderBlockError').textContent,/изменился/);let confirms=0;f.window.confirm=()=>{confirms++;return true;};click(f,'#builderEditorDeleteTable');assert.equal(confirms,0);assert.equal(builder(f).blocks.length,1);
    click(f,'#builderEditorCancel');start(f);editor.elements.title.value='Черновик аккаунта';editor.elements.initialRows.value='3';setColumn(columns(f)[0],'Личные данные','date');await f.window.MagicPlannerPersistence.switchAccount('table-other');assert.equal(f.document.getElementById('builderBlockEditor').open,false);submit(f,editor);assert.equal(builder(f).blocks.length,0);assert.equal(editor.elements.title.value,'');assert.equal(editor.elements.initialRows.value,'0');
    f.run('mutateBuilder(config=>{config.blocks.push('+JSON.stringify(block)+');config.sections.find(section=>section.id==="work").blocks.push('+JSON.stringify(block.id)+')})');const afterSwitch=clone(builder(f));click(f,'#builderEditorDeleteTable');assert.deepEqual(builder(f),afterSwitch);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
