const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
async function app(){const f=await createApp();if(!f.window.GoalLinksCore)f.run(fs.readFileSync(path.join(__dirname,'..','goal-links.js'),'utf8'));f.run(`state.yearGoals=[{id:'qa-goal',text:'Цель QA',progress:40},{id:'qa-other-goal',text:'Другая цель QA',progress:70}];state.week[days[0]]=[{text:'Задача QA',done:false,goalId:'qa-goal'}];state.molvaCards=[{id:'qa-card',title:'Карточка QA',stage:'doing'}];save();initPlannerGoalLinks();renderAll()`);return f;}
const withoutLinks=f=>{const state=f.state();delete state.goalLinks;return state;};
function saveLink(f,goal='qa-goal',project='molva',task=''){click(f,'#goalLinksAdd');const form=f.document.getElementById('goalLinksForm');form.elements.goal.value=(typeof goal==='number'?'n:':'s:')+goal;form.elements.project.value=project;form.elements.task.value=task;submit(f,form);assert.equal(f.document.getElementById('goalLinksError').textContent,'');}

test('init and render never assign legacy task IDs, copy records or rewrite manual progress',async()=>{
  const f=await app();try{const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;f.run('initPlannerGoalLinks();renderPlannerGoalLinks();renderAll();getGoalLinksSummary()');assert.deepEqual(f.state(),before);assert.equal(f.state().week.Понедельник[0].id,undefined);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.equal(f.document.querySelectorAll('#goalLinksHost').length,1);assert.deepEqual(f.errors,[]);}finally{f.close();}
});
test('one explicit task link save assigns only its stable ID and deduplicates inherited progress',async()=>{
  const f=await app();try{
    const before=withoutLinks(f);saveLink(f,'qa-goal','molva','0');const after=withoutLinks(f),id=after.week.Понедельник[0].id;assert.ok(id);delete after.week.Понедельник[0].id;assert.deepEqual(after,before);
    assert.equal(f.state().goalLinks.links.length,1);assert.equal(f.state().goalLinks.links[0].task.id,id);const summary=JSON.parse(f.run('JSON.stringify(getGoalLinksSummary())'));assert.equal(summary.goals[0].total,1);assert.equal(summary.goals[0].manualPercent,40);
    f.run('state.week[days[0]][0].done=true;save();renderAll()');assert.match(f.document.getElementById('goalLinksSummary').textContent,/1 из 1/);assert.equal(f.state().yearGoals[0].progress,40);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('unlink and targeted Undo retain a later different join, source IDs, records and manual progress',async()=>{
  const f=await app();try{
    saveLink(f,'qa-goal','molva','0');const first=f.state().goalLinks.links[0],source=withoutLinks(f);click(f,`[data-goal-link-remove="${first.id}"]`);assert.equal(f.state().goalLinks.links.length,0);
    f.run(`state.goalLinks.links.push({id:'qa-later',goalId:'qa-other-goal',projectId:'lipchanka',task:null});save();renderAll()`);click(f,'#undoDelete');assert.equal(f.state().goalLinks.links.length,2);assert.ok(f.state().goalLinks.links.some(link=>link.id==='qa-later'));assert.deepEqual(withoutLinks(f),source);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('stale task and account drafts cannot assign IDs or create joins',async()=>{
  const f=await app();try{
    click(f,'#goalLinksAdd');const form=f.document.getElementById('goalLinksForm');form.elements.goal.value='s:qa-goal';form.elements.project.value='molva';form.elements.task.value='0';f.run(`state.week[days[0]][0].text='Более новая задача';save()`);const before=f.state();submit(f,form);assert.match(f.document.getElementById('goalLinksError').textContent,/уже изменилась/);assert.deepEqual(f.state(),before);
    f.document.getElementById('goalLinksEditor').close();click(f,'#goalLinksAdd');form.elements.project.value='molva';form.elements.task.value='0';await f.window.MagicPlannerPersistence.switchAccount('qa-goal-new-account');const other=f.state();submit(f,form);assert.deepEqual(f.state(),other);assert.equal(f.document.getElementById('goalLinksEditor').open,false);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('deleted task references remain reversible and project/source changes update derived counts without affecting history',async()=>{
  const f=await app();try{
    saveLink(f,'qa-goal','molva','0');const links=f.state().goalLinks,history=f.state().weekHistory;
    f.run(`state.week[days[0]]=[];save();renderAll()`);assert.deepEqual(f.state().goalLinks,links);assert.match(f.document.getElementById('goalLinksRows').textContent,/Задача недоступна/);assert.equal(f.run('getGoalLinksSummary().goals[0].missing'),1);
    saveLink(f,'qa-goal','molva','');f.run(`state.molvaCards[0].stage='done';save();renderAll()`);assert.equal(f.run('getGoalLinksSummary().goals[0].done'),1);assert.equal(f.run('getGoalLinksSummary().goals[0].manualPercent'),40);assert.deepEqual(f.state().weekHistory,history);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('joins and the explicitly assigned source ID roundtrip through backup and separate account stores',async()=>{
  const f=await app();try{
    saveLink(f,'qa-goal','molva','0');const saved=f.state(),backup=JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved}),P=f.window.MagicPlannerPersistence;
    await P.switchAccount('qa-links-a');assert.equal(await P.importText(backup),true);assert.deepEqual(f.state().goalLinks,saved.goalLinks);assert.equal(f.state().week.Понедельник[0].id,saved.week.Понедельник[0].id);
    await P.switchAccount('qa-links-b');assert.equal(f.state().goalLinks,undefined);assert.equal(await P.importText(backup),true);click(f,'[data-goal-link-remove]');assert.equal(f.state().goalLinks.links.length,0);assert.equal(f.state().week.Понедельник[0].id,saved.week.Понедельник[0].id);
    await P.switchAccount('qa-links-a');assert.deepEqual(f.state().goalLinks,saved.goalLinks);assert.equal(f.state().yearGoals[0].progress,40);assert.deepEqual(f.state().treasury,saved.treasury);assert.deepEqual(f.state().weekHistory,saved.weekHistory);
    f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('typed selectors preserve numeric goal, task and card IDs during save, unlink and backup import',async()=>{
  const f=await app();try{
    f.run(`state.yearGoals=[{id:123,text:'Числовая цель QA',progress:20},{id:'123',text:'Строковая цель QA',progress:80}];state.week[days[0]]=[{id:456,text:'Числовая задача QA',done:true,goalId:123},{id:'456',text:'Строковая задача QA',done:false,goalId:'123'}];state.molvaCards=[{id:789,title:'Числовая карточка QA',stage:'done'},{id:'789',title:'Строковая карточка QA',stage:'doing'}];save();renderAll()`);
    const sources=withoutLinks(f);click(f,'#goalLinksAdd');const values=[...f.document.getElementById('goalLinksForm').elements.goal.options].map(option=>option.value);assert.deepEqual(values,['n:123','s:123']);f.document.getElementById('goalLinksEditor').close();
    saveLink(f,123,'molva','0');saveLink(f,'123','molva','1');saveLink(f,123,'molva','2');saveLink(f,'123','molva','3');assert.deepEqual(withoutLinks(f),sources);
    const summary=JSON.parse(f.run('JSON.stringify(getGoalLinksSummary())'));assert.deepEqual(summary.goals.map(goal=>[goal.id,goal.done,goal.total]),[[123,2,2],['123',0,2]]);
    const saved=f.state();assert.equal(await f.window.MagicPlannerPersistence.importText(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved})),true);assert.deepEqual(f.state().goalLinks,saved.goalLinks);assert.deepEqual(withoutLinks(f),sources);
    click(f,'[data-goal-link-remove]');assert.deepEqual(withoutLinks(f),sources);assert.equal(f.state().week.Понедельник[0].id,456);assert.equal(f.state().week.Понедельник[1].id,'456');assert.equal(f.state().molvaCards[0].id,789);assert.equal(f.state().molvaCards[1].id,'789');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('zero goal and native task goal IDs survive render, link/unlink and a conflicting goal selection',async()=>{
  const f=await app();try{
    f.run(`state.yearGoals=[{id:0,text:'Нулевая цель QA',progress:30},{id:1,text:'Другая числовая цель QA',progress:60}];state.week[days[0]]=[{id:0,text:'Нулевая задача QA',done:true,goalId:0}];save();renderAll();renderAll()`);
    const before=withoutLinks(f);assert.equal(before.yearGoals[0].id,0);assert.equal(before.week.Понедельник[0].id,0);assert.equal(before.week.Понедельник[0].goalId,0);
    let summary=JSON.parse(f.run('JSON.stringify(getGoalLinksSummary())'));assert.deepEqual(summary.goals.map(goal=>[goal.id,goal.done,goal.total,goal.manualPercent]),[[0,1,1,30],[1,0,0,60]]);
    saveLink(f,0,'molva','0');assert.equal(f.state().goalLinks.links[0].goalId,0);assert.equal(f.state().goalLinks.links[0].task.id,0);assert.deepEqual(withoutLinks(f),before);
    click(f,'#goalLinksAdd');const form=f.document.getElementById('goalLinksForm');form.elements.goal.value='n:1';form.elements.project.value='molva';form.elements.task.value='0';const saved=f.state();submit(f,form);
    assert.match(f.document.getElementById('goalLinksError').textContent,/уже выбрана другая цель/);assert.deepEqual(f.state(),saved);f.document.getElementById('goalLinksEditor').close();
    click(f,'[data-goal-link-remove]');f.run('renderAll()');assert.equal(f.state().goalLinks.links.length,0);assert.deepEqual(withoutLinks(f),before);
    summary=JSON.parse(f.run('JSON.stringify(getGoalLinksSummary())'));assert.deepEqual(summary.goals.map(goal=>[goal.id,goal.done,goal.total]),[[0,1,1],[1,0,0]]);
    f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
