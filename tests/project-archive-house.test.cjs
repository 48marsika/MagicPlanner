const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {createApp,click}=require('./app-fixture.cjs');
test('done cards archive, restore, delete and undo using the same project entities and preserving metadata',async()=>{
 const f=await createApp();try{
  f.run(`state.molvaCards=[{id:'archive-proof',title:'Finished proof',note:'Keep note',stage:'done',extension:{keep:true}},{id:'active-proof',title:'Active proof',note:'',stage:'doing'}];activeProjectBoard='molva';renderAll();`);
  f.window.PlannerSpaces.open('projects','molvaBoard');const before=f.state();click(f,'[data-molva-card="0"] [data-project-done-action="archive"]');
  assert.equal(f.state().molvaCards[0].archived,true);assert.equal(f.state().molvaCards.length,2);assert.equal(f.document.querySelector('[data-molva-card="0"]'),null);
  click(f,'#plannerProjectArchiveOpen');click(f,'[data-project-archive-action="restore"]');assert.equal(f.state().molvaCards[0].archived,undefined);assert.deepEqual(f.state().molvaCards,before.molvaCards);
  f.document.getElementById('plannerProjectArchive').close();click(f,'[data-molva-card="0"] [data-project-done-action="archive"]');
  f.window.PlannerWorkspaceTools.openSearch();const query=f.document.getElementById('workspaceSearchQuery');query.value='Finished proof';query.dispatchEvent(new f.window.Event('input',{bubbles:true}));click(f,'.workspace-search-result');assert.equal(f.document.getElementById('plannerProjectArchive').open,true);click(f,'[data-project-archive-action="restore"]');assert.deepEqual(f.state().molvaCards,before.molvaCards);
  f.document.getElementById('plannerProjectArchive').close();click(f,'[data-molva-card="0"] [data-project-done-action="delete"]');assert.equal(f.state().molvaCards.length,1);click(f,'#undoDelete');assert.deepEqual(f.state().molvaCards,before.molvaCards);
  assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});
test('plant button borrows the same existing plant source and returns it hidden, while account changes close it',async()=>{
 const f=await createApp();try{
  const source=f.document.getElementById('plants');f.window.PlannerSpaces.open('misc');assert.equal(source.hidden,true);click(f,'#space-tab-misc-plants');const before=f.state();click(f,'#spaceOpenPlants');assert.equal(f.document.getElementById('overviewWindow-housePlants').open,true);assert.equal(f.document.querySelector('#overviewWindow-housePlants #plants'),source);assert.deepEqual(f.state(),before);
  click(f,'#overviewWindow-housePlants [data-window-close]');assert.equal(source.hidden,true);assert.equal(source.closest('.view').id,'misc');
  click(f,'#spaceOpenPlants');await f.window.MagicPlannerPersistence.switchAccount('plants-next');assert.equal(f.document.getElementById('overviewWindow-housePlants').open,false);assert.equal(source.hidden,true);
 }finally{f.close();}
});
test('workload settings and everything below remain outside the visible Work layout',()=>{
 const css=fs.readFileSync(path.resolve(__dirname,'../planner-spaces.css'),'utf8');assert.match(css,/#plannerWorkloadHost>details[^}]+details~\*[^}]+display:none!important/);
});
