const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');

const colors={background:'#172635',accent:'#F2CB75'};
const pause=milliseconds=>new Promise(resolve=>setTimeout(resolve,milliseconds));
function setColors(f,value=colors){
  for(const [part,color]of Object.entries(value)){
    const input=f.document.querySelector(`[data-appearance-hex="${part}"]`);
    assert.ok(input);input.focus();input.value=color||'';change(f,input);
  }
}
function tableDraft(f,title='Проверочная таблица',rows=2){
  f.run(`openPlannerView('work')`);
  click(f,'#work [data-builder-add]');click(f,'#builderBlockPicker [data-builder-new-type="table"]');
  const form=f.document.getElementById('builderBlockForm');
  form.elements.title.value=title;form.elements.initialRows.value=String(rows);
  const columns=[...f.document.querySelectorAll('#builderColumnRows [data-builder-column]')];
  columns[0].querySelector('[data-column-label]').value='Задача';
  columns[1].querySelector('[data-column-label]').value='Сумма';
  return form;
}
function createTable(f,title,rows){
  const form=tableDraft(f,title,rows);submit(f,form);
  const block=f.state().workspaceBuilder?.blocks.find(block=>block.title===title);
  assert.ok(block,f.document.getElementById('builderBlockError').textContent);return block;
}
function assertPalette(f,value=colors){
  assert.deepEqual(f.state().settings.customColors,value);
  for(const [key,expected]of Object.entries(value))if(expected)assert.equal(f.document.body.style.getPropertyValue(key==='accent'?'--accent-dark':'--theme-background').toLowerCase(),expected.toLowerCase());
}
function validate(f){f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);}

test('one table save commits its whole draft while appearance and shared cells survive pure renders',async()=>{
  const f=await createApp();try{
    setColors(f);
    const form=tableDraft(f,'Таблица с оформлением',3),before=f.state();
    f.run('renderAll();applyMonthlyTheme();syncThemeChrome();');
    assert.deepEqual(f.state(),before);assert.equal((f.state().workspaceBuilder?.blocks||[]).length,0);
    assert.equal(form.elements.title.value,'Таблица с оформлением');
    submit(f,form);
    const block=f.state().workspaceBuilder.blocks[0];
    assert.equal(block.title,'Таблица с оформлением');assert.equal(block.table.rows.length,3);
    assert.deepEqual(block.table.columns.map(column=>column.label),['Задача','Сумма']);
    f.run(`mutateBuilder(config=>BuilderBlocksCore.attach(config,'personal','${block.id}'))`);
    const column=block.table.columns[0],input=f.document.querySelector(`#work [data-builder-cell="${column.id}"]`);
    input.focus();input.value='Общая запись';change(f,input);
    assert.equal(f.document.querySelector(`#work [data-builder-cell="${column.id}"]`),input);
    assert.equal(f.document.querySelector(`#personal [data-builder-cell="${column.id}"]`).value,'Общая запись');
    assertPalette(f);const saved=f.state();
    f.run('renderAll();renderAll();applyMonthlyTheme();syncThemeChrome();');
    f.window.dispatchEvent(new f.window.Event('focus'));
    assert.deepEqual(f.state(),saved);assertPalette(f);validate(f);
  }finally{f.close();}
});

test('appearance and shared tables roundtrip together through the real import and account stores',async()=>{
  const f=await createApp();try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('qa-palette-a');
    setColors(f);const block=createTable(f,'Таблица из копии',1);
    f.run(`mutateBuilder(config=>BuilderBlocksCore.attach(config,'personal','${block.id}'))`);
    const cell=f.document.querySelector('#work [data-builder-cell]');cell.value='Сохранённое значение';change(f,cell);
    const snapshot=f.state(),backup=JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:snapshot});
    await P.switchAccount('qa-palette-b');
    assert.equal(f.state().settings.customColors,undefined);assert.equal((f.state().workspaceBuilder?.blocks||[]).length,0);
    assert.equal(await P.importText(backup),true);assertPalette(f);
    assert.deepEqual(f.state().workspaceBuilder,snapshot.workspaceBuilder);
    assert.deepEqual(JSON.parse(JSON.stringify(P.getRecord().state.settings.customColors)),colors);
    const imported=f.state();f.run('renderAll();applySettings();');assert.deepEqual(f.state(),imported);
    await P.switchAccount('qa-palette-a');assertPalette(f);assert.deepEqual(f.state().workspaceBuilder,snapshot.workspaceBuilder);
    const altered={background:'#FAF2E1',accent:'#116677'};setColors(f,altered);
    await P.switchAccount('qa-palette-b');assertPalette(f);assert.deepEqual(f.state().workspaceBuilder,snapshot.workspaceBuilder);
    validate(f);
  }finally{f.close();}
});

test('account replacement cancels an unsaved table and queued cell write without carrying appearance',async()=>{
  const f=await createApp();try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('qa-draft-a');
    setColors(f);const block=createTable(f,'Сохранённая таблица',1);
    const cell=f.document.querySelector('#work [data-builder-cell]');cell.value='Поздний ввод';
    cell.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    await P.switchAccount('qa-draft-b');await pause(180);
    assert.equal(f.state().settings.customColors,undefined);assert.equal((f.state().workspaceBuilder?.blocks||[]).length,0);
    await P.switchAccount('qa-draft-a');
    assert.equal(f.state().workspaceBuilder.blocks.find(item=>item.id===block.id).table.rows[0].cells[block.table.columns[0].id],'');
    const form=tableDraft(f,'Чужой черновик',4);
    await P.switchAccount('qa-draft-b');assert.equal(f.document.getElementById('builderBlockEditor').open,false);
    submit(f,form);assert.equal((f.state().workspaceBuilder?.blocks||[]).length,0);
    assert.equal(f.document.body.style.getPropertyValue('--accent'),'');
    await P.switchAccount('qa-draft-a');assertPalette(f);assert.equal(f.state().workspaceBuilder.blocks.length,1);
    validate(f);
  }finally{f.close();}
});

test('shared table delete and Undo preserve later palette changes and both placements',async()=>{
  const f=await createApp();try{
    setColors(f);const block=createTable(f,'Удаляемая таблица',1);
    f.run(`mutateBuilder(config=>BuilderBlocksCore.attach(config,'personal','${block.id}'))`);
    click(f,`#work [data-builder-edit="${block.id}"]`);click(f,'#builderEditorDeleteTable');
    assert.equal(f.state().workspaceBuilder.blocks.length,0);
    const changed={background:'#E7EDF5',accent:'#354E9E'};setColors(f,changed);
    click(f,'#undoDelete');assertPalette(f,changed);
    assert.deepEqual(f.state().workspaceBuilder.blocks,[block]);
    for(const id of ['work','personal'])assert.ok(f.state().workspaceBuilder.sections.find(section=>section.id===id).blocks.includes(block.id));
    validate(f);
  }finally{f.close();}
});

test('reset colors restores the selected image or monthly theme without editing their source settings',async()=>{
  const f=await createApp();try{
    f.run(`state.settings.appearance='';state.settings.monthlyTheme=false;state.settings.theme='christmas';state.settings.customBg='data:image/png;base64,AAAA';save();applySettings();`);
    const imageSettings=f.state().settings,image=f.document.body.style.backgroundImage;
    assert.match(image,/data:image\/png/);setColors(f);assert.equal(f.document.body.dataset.customBackground,'true');
    click(f,'#plannerAppearanceReset');
    assert.deepEqual(f.state().settings,{...imageSettings,customColors:{background:null,accent:null}});
    assert.equal(f.document.body.style.backgroundImage,image);assert.equal(f.document.body.dataset.customColors,undefined);
    for(const property of ['--accent','--accent-dark','--on-accent','--theme-background','--panel','--text','color-scheme'])assert.equal(f.document.body.style.getPropertyValue(property),'');
    click(f,'[data-theme-choice="monthly"]');setColors(f);
    const monthly=f.document.body.dataset.monthArt;assert.ok(monthly);
    click(f,'#plannerAppearanceReset');f.window.dispatchEvent(new f.window.Event('focus'));
    assert.equal(f.document.body.dataset.monthArt,monthly);assert.equal(f.state().settings.monthlyTheme,true);
    assert.equal(f.document.body.dataset.customBackground,undefined);validate(f);
  }finally{f.close();}
});

test('an old native picker result cannot recolor another account while its table draft is also cancelled',async()=>{
  const f=await createApp();try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('qa-picker-a');
    setColors(f);tableDraft(f,'Не сохранять в другом аккаунте',2);
    const picker=f.document.querySelector('[data-appearance-picker="accent"]');
    picker.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));
    await P.switchAccount('qa-picker-b');
    picker.value='#ff0033';change(f,picker);
    assert.equal(f.state().settings.customColors,undefined);assert.equal((f.state().workspaceBuilder?.blocks||[]).length,0);
    assert.equal(f.document.body.dataset.customColors,undefined);
    await P.switchAccount('qa-picker-a');assertPalette(f);assert.equal((f.state().workspaceBuilder?.blocks||[]).length,0);
    validate(f);
  }finally{f.close();}
});
