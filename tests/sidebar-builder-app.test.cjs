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
    f.run(`mutateBuilder(config=>{const block=BuilderBlocksCore.make('table',{title:'Общая таблица'});config.blocks.push(block);BuilderBlocksCore.addRow(config,block.id);config.sections.find(section=>section.id==='work').blocks.push(block.id);config.sections.find(section=>section.id==='personal').blocks.push(block.id)});PlannerSpaces.open('work',builderConfig().blocks[0].id)`);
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
test('ten sidebar routes and canonical aliases preserve the same source DOM and complete data snapshot across renders',async()=>{
  const f=await app();try{
    const before=f.state(),ids=['overview','work','development','self','treasury','projects','personal','misc','other','settings'];
    const sources=new Map(['planning','week','month','goals','monthlyGoalBox','habits'].map(id=>[id,{node:f.document.getElementById(id),parent:f.document.getElementById(id).parentElement}]));
    for(const id of ids){f.run(`openPlannerView('${id}')`);assert.equal(f.document.querySelector('.view.active').id,id==='self'?'personal':id);}
    for(const [alias,section,area,target]of [['week','personal','plans','week'],['month','personal','events','month'],['goals','self','goals','goals'],['mandatory','self','goals','monthlyGoalBox'],['habits','development','practice','habits']]){
      f.run(`openPlannerView('${alias}')`);const source=sources.get(target);
      assert.equal(f.document.body.dataset.view,section==='self'?'personal':section);assert.equal(f.document.querySelector('.view.active').id,section==='self'?'personal':section);assert.equal(f.window.PlannerSpaces.currentArea(section),area);
      assert.equal(f.document.getElementById(target),source.node);assert.equal(source.node.parentElement,source.parent);assert.equal(source.node.closest('.view').id,section);assert.equal(source.node.closest('dialog'),null);
      assert.equal(f.window.OverviewFloatingWindows.isOpen('cabinet'),false);assert.equal(f.window.OverviewFloatingWindows.isOpen('goals'),false);
      if(alias==='week'||alias==='month'){assert.equal(source.node.hidden,false);assert.equal(f.document.getElementById(alias==='week'?'month':'week').hidden,true);}
    }
    f.run(`openPlannerView('cabinet')`);assert.equal(f.document.body.dataset.view,'development');assert.equal(f.window.OverviewFloatingWindows.isOpen('cabinet'),true);assert.equal(sources.get('planning').node.closest('dialog').id,'overviewWindow-cabinet');
    f.window.OverviewFloatingWindows.close('cabinet');
    for(const [id,source]of sources){assert.equal(f.document.getElementById(id),source.node);assert.equal(source.node.parentElement,source.parent);}
    f.run('renderAll();renderAll();openPlannerView("overview")');assert.deepEqual(f.state(),before);
    assert.equal(f.document.querySelectorAll('#overview #allSectionsSummary').length,0);const cards=[...f.document.querySelectorAll('#cabinetBlocks [data-cabinet-block]')];assert.equal(cards.length,11);assert.equal(new Set(cards.map(card=>card.dataset.cabinetBlock)).size,11);
    const allIds=[...f.document.querySelectorAll('[id]')].map(node=>node.id);assert.equal(new Set(allIds).size,allIds.length);assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});
