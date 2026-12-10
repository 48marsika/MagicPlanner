const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createApp,change}=require('./app-fixture.cjs');
async function app(){
  const f=await createApp();
  for(const [name,entry]of [['planner-sections.js','initPlannerSections'],['builder-blocks.js','initBuilderBlocks'],['sidebar-builder.js','initSidebarBuilder']]){
    if(f.run(`typeof ${entry}`)==='undefined')f.run(fs.readFileSync(path.join(__dirname,'..',name),'utf8'));
  }
  if(!f.document.getElementById('planning'))f.run('initPlannerSections()');
  if(!f.document.getElementById('builderBlockPicker'))f.run('initBuilderBlocks()');
  if(!f.document.getElementById('builderSidebarFooter'))f.run('initSidebarBuilder()');
  f.run('renderAll();openPlannerView("overview")');
  return f;
}
test('real shared table edits update every placement without replacing the focused cell',async()=>{
  const f=await app();try{
    f.run(`mutateBuilder(config=>{const block=BuilderBlocksCore.make('table',{title:'Общая таблица'});config.blocks.push(block);BuilderBlocksCore.addRow(config,block.id);config.sections.find(section=>section.id==='work').blocks.push(block.id);config.sections.find(section=>section.id==='personal').blocks.push(block.id)});openPlannerView('work')`);
    const input=f.document.querySelector('#work [data-builder-cell]');assert.ok(input);input.focus();input.value='Одна запись во всех разделах';change(f,input);
    const block=f.state().workspaceBuilder.blocks[0];assert.equal(block.table.rows[0].cells[block.table.columns[0].id],'Одна запись во всех разделах');
    assert.equal(f.document.querySelector('#work [data-builder-cell]'),input);assert.equal(f.document.activeElement,input);
    assert.equal(f.document.querySelector('#personal [data-builder-cell]').value,'Одна запись во всех разделах');
    f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});
test('real account switching restores local custom sections and keeps another account free of their blocks',async()=>{
  const f=await app();try{
    f.run(`mutateBuilder(config=>{config.blocks.push({id:'local-note',type:'note',title:'Личная заметка',body:'Только локальная копия'});config.sections.push({id:'custom-local',title:'Мой раздел',builtin:false,hidden:false,blocks:['local-note']})});openPlannerView('custom-local')`);
    assert.match(f.document.getElementById('custom-local').textContent,/Только локальная копия/);
    await f.window.MagicPlannerPersistence.switchAccount('other-account');
    assert.equal(f.document.getElementById('custom-local'),null);assert.equal(f.window.PlannerBuilder.config().blocks.length,0);assert.notEqual(f.document.body.dataset.view,'custom-local');
    await f.window.MagicPlannerPersistence.switchAccount(null);assert.ok(f.document.getElementById('custom-local'));assert.equal(f.window.PlannerBuilder.config().blocks.length,1);
    const ids=[...f.document.querySelectorAll('[id]')].map(element=>element.id);assert.equal(new Set(ids).size,ids.length,'duplicate IDs: '+[...new Set(ids.filter((id,index)=>ids.indexOf(id)!==index))].join(', '));assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});
test('ten sidebar routes and floating Cabinet aliases preserve the complete data snapshot across renders',async()=>{
  const f=await app();try{
    const before=f.state(),ids=['overview','work','development','self','treasury','projects','personal','misc','other','settings'];
    for(const id of ids){f.run(`openPlannerView('${id}')`);assert.equal(f.document.querySelector('.view.active').id,id);}
    for(const [alias,mode]of [['week','week'],['month','month'],['goals','week'],['mandatory','week'],['habits','month'],['cabinet','week']]){
      f.run(`openPlannerView('${alias}')`);assert.equal(f.document.body.dataset.view,'settings');assert.ok(f.window.OverviewFloatingWindows.isOpen(alias==='goals'?'goals':'cabinet'));assert.equal(f.document.getElementById(mode).hidden,false);assert.equal(f.document.getElementById(mode==='week'?'month':'week').hidden,true);
    }
    f.run('renderAll();renderAll();openPlannerView("overview")');assert.deepEqual(f.state(),before);
    assert.equal(f.document.querySelectorAll('#overview #allSectionsSummary').length,0);assert.equal(f.document.querySelectorAll('#cabinetBlocks>[data-cabinet-block]').length,11);assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});
