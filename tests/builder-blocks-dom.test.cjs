const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const clone=value=>JSON.parse(JSON.stringify(value));
const builder=f=>f.state().workspaceBuilder;
const host=(f,id)=>f.document.querySelector('.builder-section-blocks[data-builder-section="'+id+'"]');
function addNote(f,section='work',title='Общий блок',body='Общая запись'){
  f.window.openBlockPicker(section);click(f,'#builderBlockPicker [data-builder-new-type="note"]');
  const form=f.document.getElementById('builderBlockForm');form.elements.title.value=title;form.elements.body.value=body;submit(f,form);
  return builder(f).blocks.find(block=>block.title===title);
}
function attach(f,section,id){f.window.openBlockPicker(section);click(f,'#builderBlockPicker [data-builder-attach="'+id+'"]');click(f,'#builderBlockPicker [data-builder-close]');}
function seedTable(f,count=1){
  f.run('mutateBuilder(config=>{const block={id:"shared-table",type:"table",title:"Общая таблица",table:{columns:[{id:"name",label:"Название",type:"text"},{id:"sum",label:"Сумма",type:"number"},{id:"date",label:"Дата",type:"date"},{id:"check",label:"Готово",type:"checkbox"}],rows:Array.from({length:'+count+'},(_,i)=>({id:"row-"+i,cells:{name:"Строка "+i,sum:"",date:"",check:false}}))}};config.blocks.push(block);BuilderBlocksCore.attach(config,"work",block.id);BuilderBlocksCore.attach(config,"personal",block.id);})');
  return builder(f).blocks.find(block=>block.id==='shared-table');
}
test('picker creates one note, shares it in two sections and all edits update both placements',async()=>{
  const f=await createApp();try{
    const note=addNote(f);assert.ok(note);attach(f,'personal',note.id);
    assert.equal(builder(f).blocks.length,1);assert.equal(f.document.querySelectorAll('[data-builder-instance="'+note.id+'"]').length,2);
    host(f,'work').querySelector('[data-builder-edit]').click();
    const form=f.document.getElementById('builderBlockForm');form.elements.body.value='<script>Обычный текст</script>';form.elements.title.value='Обновлено';submit(f,form);
    const views=[...f.document.querySelectorAll('[data-builder-instance="'+note.id+'"]')];assert.ok(views.every(article=>article.textContent.includes('<script>Обычный текст</script>')));assert.ok(views.every(article=>article.querySelector('h2').textContent==='Обновлено'));
    assert.equal(f.document.querySelectorAll('.builder-note-body script').length,0);
    const ids=[...f.document.querySelectorAll('[id]')].map(node=>node.id);assert.equal(new Set(ids).size,ids.length);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('detach preserves the shared registry; global deletion and Undo restore every section reference',async()=>{
  const f=await createApp();try{
    const note=addNote(f);attach(f,'personal',note.id);
    host(f,'work').querySelector('[data-builder-detach]').click();
    assert.equal(builder(f).blocks.length,1);assert.equal(host(f,'work').querySelector('[data-builder-instance]'),null);assert.ok(host(f,'personal').querySelector('[data-builder-instance]'));
    click(f,'#undoDelete');assert.ok(host(f,'work').querySelector('[data-builder-instance]'));
    f.window.openBlockRegistry();click(f,'#builderBlockRegistry [data-builder-delete-block="'+note.id+'"]');
    assert.equal(builder(f).blocks.length,0);assert.ok(builder(f).sections.every(section=>!section.blocks.includes(note.id)));
    click(f,'#builderRegistryUndo');assert.equal(builder(f).blocks.length,1);assert.equal(builder(f).sections.filter(section=>section.blocks.includes(note.id)).length,2);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('shared table typed edits update both placements, preserve an active draft and reject stale/invalid input',async()=>{
  const f=await createApp();try{
    seedTable(f);f.run('PlannerSpaces.open("work","shared-table")');
    let input=host(f,'work').querySelector('[data-builder-cell="sum"]');input.focus();input.value='12,50';change(f,input);
    assert.equal(builder(f).blocks[0].table.rows[0].cells.sum,12.5);
    assert.equal(host(f,'personal').querySelector('[data-builder-cell="sum"]').value,'12.5');
    assert.equal(f.document.activeElement,input);assert.equal(input.value,'12,50');
    input.value='черновик';f.run('renderAll()');assert.equal(host(f,'work').querySelector('[data-builder-cell="sum"]'),input);assert.equal(input.value,'черновик');
    change(f,input);assert.equal(input.getAttribute('aria-invalid'),'true');assert.equal(builder(f).blocks[0].table.rows[0].cells.sum,12.5);
    input.value='20';change(f,input);assert.equal(builder(f).blocks[0].table.rows[0].cells.sum,20);
    f.run('mutateBuilder(config=>{config.blocks[0].table.rows[0].cells.sum=30})');input.value='999';change(f,input);
    assert.equal(builder(f).blocks[0].table.rows[0].cells.sum,30);assert.match(host(f,'work').querySelector('.builder-block-message').textContent,/изменилась/);
    input.blur();f.run('renderSidebarBuilder()');
    const date=host(f,'work').querySelector('[data-builder-cell="date"]');date.value='2026-12-08';change(f,date);
    const check=host(f,'work').querySelector('[data-builder-cell="check"]');check.checked=true;change(f,check);
    assert.equal(builder(f).blocks[0].table.rows[0].cells.date,'2026-12-08');assert.equal(builder(f).blocks[0].table.rows[0].cells.check,true);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('new custom tables configure columns before creation and saved columns/rows support Undo without duplicating data',async()=>{
  const f=await createApp();try{
    f.window.openBlockPicker('work');click(f,'#builderBlockPicker [data-builder-new-type="table"]');
    const form=f.document.getElementById('builderBlockForm');form.elements.title.value='Мои данные';
    f.document.getElementById('builderNewColumnLabel').value='Дата';f.document.getElementById('builderNewColumnType').value='date';click(f,'[data-builder-add-column]');
    assert.equal(f.document.querySelectorAll('#builderColumnRows [data-builder-column]').length,3);submit(f,form);
    let table=builder(f).blocks.find(block=>block.title==='Мои данные');assert.equal(table.table.columns.length,3);
    host(f,'work').querySelector('[data-builder-add-row]').click();table=builder(f).blocks.find(block=>block.id===table.id);assert.equal(table.table.rows.length,1);
    host(f,'work').querySelector('[data-builder-edit]').click();
    const col=table.table.columns[0].id;click(f,'[data-builder-delete-column="'+col+'"]');assert.equal(builder(f).blocks[0].table.columns.length,2);
    click(f,'#builderEditorUndo');assert.equal(builder(f).blocks[0].table.columns.length,3);
    click(f,'#builderBlockEditor [data-builder-close]');host(f,'work').querySelector('[data-builder-delete-row]').click();assert.equal(builder(f).blocks[0].table.rows.length,0);
    click(f,'#undoDelete');assert.equal(builder(f).blocks[0].table.rows.length,1);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('ready widgets follow live master data and open canonical pages without copying source DOM IDs',async()=>{
  const f=await createApp();try{
    f.run('state.treasury.funds=[{id:"master",name:"Резерв",current:10,target:100}];renderAll()');
    f.window.openBlockPicker('work');click(f,'[data-builder-new-widget="savings"]');
    const block=builder(f).blocks[0];assert.equal(block.source,'savings');assert.equal(Object.hasOwn(block,'rows'),false);
    assert.match(host(f,'work').textContent,/Резерв/);f.run('state.treasury.funds[0].current=25;save();renderAll()');assert.match(host(f,'work').textContent,/25/);
    host(f,'work').querySelector('[data-builder-source]').click();assert.equal(f.document.body.dataset.view,'treasury');
    assert.equal(f.document.querySelectorAll('#unifiedSavingsHost').length,1);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('large custom tables page all saved rows and expose a complete read-only print snapshot',async()=>{
  const f=await createApp();try{
    seedTable(f,101);assert.equal(host(f,'work').querySelectorAll('tbody tr').length,50);
    host(f,'work').querySelector('[data-builder-page="1"]').click();assert.match(host(f,'work').querySelector('.builder-table-pagination').textContent,/51–100/);
    host(f,'work').querySelector('[data-builder-page="1"]').click();assert.equal(host(f,'work').querySelectorAll('tbody tr').length,1);assert.match(host(f,'work').textContent,/101–101/);
    const snapshot=f.window.builderTablePrintSnapshot('shared-table');assert.equal(snapshot.rows.length,101);snapshot.rows[0].cells.name='Другая запись';assert.equal(builder(f).blocks[0].table.rows[0].cells.name,'Строка 0');
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('image upload generations prevent older completions and Remove image from restoring an obsolete picture',async()=>{
  const f=await createApp();try{
    const pending=[];f.window.workspacePriorityImage=file=>new Promise(resolve=>pending.push({name:file.name,resolve}));
    f.window.openBlockPicker('work');click(f,'[data-builder-new-type="note"]');
    const form=f.document.getElementById('builderBlockForm'),picture=form.elements.picture,save=form.querySelector('[type=submit]');
    const choose=name=>{Object.defineProperty(picture,'files',{value:[new f.window.File(['x'],name,{type:'image/png'})],configurable:true});return picture.onchange({target:picture});};
    const first=choose('old.png'),second=choose('new.png');
    pending[0].resolve('data:image/jpeg;base64,QQ==');await first;assert.equal(save.disabled,true,'old finally cannot unlock a later upload');
    pending[1].resolve('data:image/jpeg;base64,Qg==');await second;assert.equal(save.disabled,false);assert.equal(f.document.getElementById('builderBlockImagePreview').src,'data:image/jpeg;base64,Qg==');
    form.elements.title.value='С картинкой';submit(f,form);const block=builder(f).blocks[0];assert.equal(block.image,'data:image/jpeg;base64,Qg==');
    host(f,'work').querySelector('[data-builder-edit]').click();const late=choose('late.png');click(f,'#builderRemoveImage');pending[2].resolve('data:image/jpeg;base64,Qw==');await late;
    assert.equal(f.document.getElementById('builderBlockImagePreview').hidden,true);submit(f,form);assert.equal(Object.hasOwn(builder(f).blocks[0],'image'),false);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('switching accounts discards builder dialogs/pages and rejects a queued old-scope cell edit with identical IDs',async()=>{
  const f=await createApp();try{
    await f.window.MagicPlannerPersistence.switchAccount('builder-account-a');
    seedTable(f,101);f.run('openPlannerView("work")');
    host(f,'work').querySelector('[data-builder-page="1"]').click();
    const oldInput=host(f,'work').querySelector('[data-builder-cell="sum"]');oldInput.value='777';oldInput.focus();
    f.window.openBlockPicker('work');click(f,'[data-builder-new-type="note"]');
    const form=f.document.getElementById('builderBlockForm');form.elements.title.value='Личный черновик A';form.elements.body.value='Не переносить';
    await f.window.MagicPlannerPersistence.switchAccount('builder-account-b');
    assert.equal(f.document.getElementById('builderBlockEditor').open,false);
    assert.equal(form.elements.title.value,'');assert.equal(form.elements.body.value,'');
    seedTable(f,101);f.run('openPlannerView("work")');
    assert.match(host(f,'work').querySelector('.builder-table-pagination').textContent,/1–50/,'page cache does not cross account boundaries');
    // Reattach a queued old control to model an event delivered after replacement.
    const cell=host(f,'work').querySelector('[data-builder-cell="sum"]').parentElement;cell.append(oldInput);
    change(f,oldInput);
    assert.equal(builder(f).blocks[0].table.rows[50].cells.sum,'');
    assert.equal(builder(f).blocks[0].table.rows[0].cells.sum,'');
    assert.match(host(f,'work').querySelector('.builder-block-message').textContent,/Аккаунт/);
    assert.equal(builder(f).blocks.length,1);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('input plus Tab/focusout commits valid cells even without native change, while debounce preserves focus and incomplete numeric drafts',async()=>{
  const f=await createApp();try{
    seedTable(f);f.run('PlannerSpaces.open("work","shared-table")');
    let text=host(f,'work').querySelector('[data-builder-cell="name"]');text.focus();text.value='Сохранено по Tab';text.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    text.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'Tab',bubbles:true}));
    assert.equal(builder(f).blocks[0].table.rows[0].cells.name,'Сохранено по Tab');assert.equal(f.document.activeElement,text);
    let number=host(f,'work').querySelector('[data-builder-cell="sum"]');number.focus();number.value='12,50';number.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    await new Promise(resolve=>setTimeout(resolve,200));
    assert.equal(builder(f).blocks[0].table.rows[0].cells.sum,12.5);assert.equal(f.document.activeElement,number);assert.equal(host(f,'work').querySelector('[data-builder-cell="sum"]'),number);
    number.value='-';number.dispatchEvent(new f.window.Event('input',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,200));
    assert.equal(builder(f).blocks[0].table.rows[0].cells.sum,12.5);assert.equal(number.value,'-');assert.equal(number.hasAttribute('aria-invalid'),false);
    number.value='25';number.dispatchEvent(new f.window.Event('input',{bubbles:true}));number.dispatchEvent(new f.window.FocusEvent('focusout',{bubbles:true}));
    await new Promise(resolve=>setTimeout(resolve,10));
    assert.equal(builder(f).blocks[0].table.rows[0].cells.sum,25);assert.equal(host(f,'personal').querySelector('[data-builder-cell="sum"]').value,'25');
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
