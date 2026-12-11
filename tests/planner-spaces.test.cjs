const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../planner-spaces.js');
const {createApp,click,change,submit}=require('./app-fixture.cjs');

test('area preferences are optional bounded plain safe-ID maps and old blocks keep their default area',()=>{
  Core.validateAreas(undefined);Core.validatePanels(undefined);Core.validateAreas({personal:'trips',work:'materials'});
  for(const value of [[],null,{personal:2},{constructor:'trips'},JSON.parse('{"__proto__":"maps"}'),Object.fromEntries(Array.from({length:21},(_,i)=>['s'+i,'care']))])assert.throws(()=>Core.validateAreas(value));
  assert.equal(Core.areaFor('work',{id:'old'}),'materials');assert.equal(Core.areaFor('personal',{workspaceAreas:{personal:'trips'}}),'trips');assert.equal(Core.areaFor('personal',{workspaceAreas:{personal:'removed-area'}}),'plans');
});

test('profile sections move original editors once and navigation preserves all stored records',async()=>{
  const f=await createApp();try{
    const nodes=Object.fromEntries(['plannerScheduleHost','plannerWorkloadHost','planning','month','goals','monthlyGoalBox','body','habits','plannerMindmapHost','inboxForm'].map(id=>[id,f.document.getElementById(id)]));
    const before=f.state();
    for(const [section,target]of [['work','plannerScheduleHost'],['work','plannerWorkloadHost'],['personal','planning'],['personal','month'],['self','goals'],['self','developmentBodyHost'],['development','habits'],['other','plannerInboxSource'],['misc','plants'],['projects','molvaBoard'],['settings','exportBtn']]){
      assert.equal(f.window.PlannerSpaces.open(section,target),true);assert.equal(f.document.body.dataset.view,section==='self'?'personal':section);
      const node=f.document.getElementById(target),pane=node.closest('.planner-space-pane');if(target==='plants')assert.equal(f.document.getElementById('overviewWindow-housePlants').open,true);else if(target==='molvaBoard'){assert.equal(node.closest('#projectWorkspaceRoot')!==null,true);assert.equal(node.hidden,false);}else assert.equal(pane.hidden,false,target+' is in the selected pane');
    }
    assert.deepEqual(f.state(),before,'reading and routing never creates records or writes preferences');
    for(const [id,node]of Object.entries(nodes)){assert.equal(f.document.getElementById(id),node);assert.equal(f.document.querySelectorAll('#'+id).length,1);}
    assert.equal(f.document.getElementById('workSummary'),null);assert.equal(f.document.getElementById('personalSummary'),null);
    f.window.OverviewFloatingWindows.close('housePlants');assert.equal(f.document.querySelector('#self #body')!==null,true);assert.equal(f.document.querySelector('#misc #plants')!==null,true);assert.equal(f.document.querySelector('#other #inboxForm')!==null,true);
    f.run('renderAll();renderAll();');assert.equal(f.document.querySelectorAll('#personal [data-builder-section="personal"]').length,1);assert.equal(f.document.querySelectorAll('#planning [data-builder-section="planning"]').length,1);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('legacy routes open profile sections and return borrowed floating sources before navigating',async()=>{
  const f=await createApp();try{
    f.run('openOverviewWindow("cabinet")');assert.equal(f.document.getElementById('overviewWindow-cabinet').open,true);
    f.run('openPlannerView("week")');assert.equal(f.document.body.dataset.view,'personal');assert.equal(f.document.getElementById('overviewWindow-cabinet').open,false);
    assert.equal(f.document.getElementById('planning').closest('.view').id,'personal');
    f.run('openPlannerView("month")');assert.equal(f.window.PlannerSpaces.currentArea('personal'),'events');
    f.run('openPlannerView("goals")');assert.equal(f.document.body.dataset.view,'personal');assert.equal(f.window.PlannerSpaces.currentArea('self'),'goals');
    f.run('openPlannerView("habits")');assert.equal(f.document.body.dataset.view,'development');
    f.run('openPlannerView("body")');assert.equal(f.document.body.dataset.view,'personal');assert.equal(f.document.getElementById('developmentBodyHost').hidden,false);
    f.run('developmentSetContext("work");renderAll()');assert.equal(f.document.getElementById('developmentBodyHost').hidden,false,'personal measurements remain visible in their own section');
  }finally{f.close();}
});

test('explicit pane choice persists without creating domain records and resets on account switch',async()=>{
  const f=await createApp();try{
    await f.window.MagicPlannerPersistence.switchAccount('spaces-a');
    const before=f.state();click(f,'#space-tab-misc-shopping');assert.equal(f.state().settings.workspacePanels.misc,'shopping');
    const after=f.state();delete after.settings.workspacePanels;assert.deepEqual(after,before);
    await f.window.MagicPlannerPersistence.switchAccount('spaces-b');assert.equal(f.window.PlannerSpaces.currentArea('misc'),'routines');
    await f.window.MagicPlannerPersistence.switchAccount('spaces-a');assert.equal(f.window.PlannerSpaces.currentArea('misc'),'shopping');
  }finally{f.close();}
});

test('shared block area is local to its placement, reversible, and source body changes survive undo',async()=>{
  const f=await createApp();try{
    f.run(`PlannerBuilder.mutate(c=>{const b=BuilderBlocksCore.make('note',{title:'Shared proof',body:'Original'});b.id='spaces-shared';c.blocks.push(b);BuilderBlocksCore.attach(c,'personal',b.id);BuilderBlocksCore.attach(c,'work',b.id);});`);
    f.window.PlannerSpaces.open('personal');let select=f.document.querySelector('#personal [data-builder-instance="spaces-shared"] [data-space-area-picker]');select.value='trips';change(f,select);
    let b=f.state().workspaceBuilder.blocks.find(b=>b.id==='spaces-shared');assert.equal(b.workspaceAreas.personal,'trips');assert.equal(b.workspaceAreas.work,undefined);
    f.window.PlannerSpaces.open('personal','spaces-shared');assert.equal(f.window.PlannerSpaces.currentArea('personal'),'trips');
    f.run(`PlannerBuilder.mutate(c=>{BuilderBlocksCore.find(c,'spaces-shared').body='Later content';});`);click(f,'#undoDelete');
    b=f.state().workspaceBuilder.blocks.find(b=>b.id==='spaces-shared');assert.equal(b.body,'Later content');assert.equal(b.workspaceAreas,undefined);
    f.window.PlannerSpaces.open('personal');select=f.document.querySelector('#personal [data-builder-instance="spaces-shared"] [data-space-area-picker]');
    await f.window.MagicPlannerPersistence.switchAccount('spaces-c');select.value='trips';change(f,select);assert.equal(f.state().workspaceBuilder?.blocks?.some(b=>b.id==='spaces-shared')||false,false);
  }finally{f.close();}
});

test('new ordinary block drafts remember their current area without saving until submitted',async()=>{
  const f=await createApp();try{
    f.window.PlannerSpaces.open('misc');click(f,'#space-tab-misc-shopping');const before=f.state();
    f.run('builderOpenEditor(null,"note","misc")');assert.deepEqual(f.state(),before);click(f,'#builderEditorCancel');assert.deepEqual(f.state(),before);
    f.run('builderOpenEditor(null,"note","misc")');const form=f.document.getElementById('builderBlockForm');form.elements.title.value='Shopping proof';submit(f,form);
    const block=f.state().workspaceBuilder.blocks.find(b=>b.title==='Shopping proof');assert.equal(block.workspaceAreas.misc,'shopping');
    f.run('renderAll();');assert.equal(f.document.querySelectorAll('#misc .builder-section-blocks').length,1);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('learning direction filters existing rows and totals without changing records',async()=>{
  const f=await createApp();try{
    f.run(`state.developmentItems=[{id:'learn-work',name:'Work course',url:'',month:'2026-12',priceCents:10000,context:'work',done:true},{id:'learn-personal',name:'Personal course',url:'',month:'2026-12',priceCents:20000,context:'personal',done:false}];renderAll();`);
    const before=f.state(),filter=f.document.getElementById('spaceTrainingContext');filter.value='work';change(f,filter);
    assert.equal(f.document.querySelector('[data-training-id="learn-work"]').hidden,false);assert.equal(f.document.querySelector('[data-training-id="learn-personal"]').hidden,true);assert.match(f.document.getElementById('developmentTrainingSummary').textContent,/1 из 1/);
    filter.value='personal';change(f,filter);assert.match(f.document.getElementById('developmentTrainingSummary').textContent,/0 из 1/);assert.deepEqual(f.state(),before);
  }finally{f.close();}
});

test('one move step reorders visible blocks inside their area without moving hidden-area placements',async()=>{
  const f=await createApp();try{
    f.run(`PlannerBuilder.mutate(c=>{for(const [id,area]of [['move-a','plans'],['move-trip','trips'],['move-b','plans']]){const b=BuilderBlocksCore.make('note',{title:id});b.id=id;b.workspaceAreas={personal:area};c.blocks.push(b);BuilderBlocksCore.attach(c,'personal',id);}});`);
    f.window.PlannerSpaces.open('personal');click(f,'#personal [data-builder-instance="move-b"] [data-builder-block-move="-1"]');
    assert.deepEqual(f.state().workspaceBuilder.sections.find(s=>s.id==='personal').blocks,['move-b','move-trip','move-a']);
    assert.equal(f.document.querySelector('#personal [data-builder-instance="move-b"] [data-builder-block-move="-1"]').disabled,true);
  }finally{f.close();}
});

test('a reconnected old-account move button is refused while the current account button still reorders its own blocks',async()=>{
  const f=await createApp();try{
    const persistence=f.window.MagicPlannerPersistence;
    const seed=`PlannerBuilder.mutate(c=>{for(const id of ['move-alpha','move-beta']){const b=BuilderBlocksCore.make('note',{title:id});b.id=id;b.workspaceAreas={personal:'plans'};c.blocks.push(b);BuilderBlocksCore.attach(c,'personal',id);}});PlannerSpaces.open('personal','move-beta')`;
    await persistence.switchAccount('move-guard-a');f.run(seed);
    const old=f.document.querySelector('#personal [data-builder-instance="move-beta"] [data-builder-block-move="-1"]');assert.ok(old);
    await persistence.switchAccount('move-guard-b');f.run(seed);
    const article=f.document.querySelector('#personal [data-builder-instance="move-beta"]'),current=article.querySelector('[data-builder-block-move="-1"]');
    const before=f.state(),revision=persistence.getRecord().revision;
    article.querySelector('.builder-block-actions').append(old);old.click();
    assert.deepEqual(f.state(),before,'old account controls cannot mutate the new account even with matching block IDs');assert.equal(persistence.getRecord().revision,revision,'rejected stale clicks do not save');
    current.click();assert.deepEqual(f.state().workspaceBuilder.sections.find(section=>section.id==='personal').blocks,['move-beta','move-alpha']);
    assert.ok(persistence.getRecord().revision>revision);f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('backup validation retains optional sections, placements and saved views, rejecting malformed metadata before restore',async()=>{
  const f=await createApp();try{
    f.run(`state.settings.workspacePanels={misc:'shopping'};state.settings.workspaceViews={version:1,views:[{id:'spaces-view',name:'My notes',sectionId:'personal',query:'test',type:'note'}]};PlannerBuilder.mutate(c=>{const b=BuilderBlocksCore.make('note',{title:'Backup proof'});b.workspaceAreas={personal:'trips',work:'materials'};b.templateKey='trip-note';c.blocks.push(b);BuilderBlocksCore.attach(c,'personal',b.id);});PlannerPersistenceCore.validateState(state,defaults);`);
    const before=f.state(),result=f.run('JSON.stringify(PlannerPersistenceCore.parseBackup(JSON.stringify(state),defaults))');assert.deepEqual(JSON.parse(result),before);
    for(const bad of [`v.settings.workspacePanels={self:3}`,`v.settings.workspaceViews.views[0].query='x'.repeat(201)`,`v.workspaceBuilder.blocks[0].workspaceAreas={constructor:'care'}`])assert.throws(()=>f.run(`{const v=JSON.parse(JSON.stringify(state));${bad};PlannerPersistenceCore.validateState(v,defaults);}`));
    assert.deepEqual(f.state(),before);
  }finally{f.close();}
});
