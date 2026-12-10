const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const persistence=require('../persistence.js');

test('one custom table is editable from multiple real sections and row Undo restores the shared record',async()=>{
  const f=await createApp();
  try{
    f.run(`openPlannerView('work')`);
    click(f,'#work [data-builder-add]');click(f,'[data-builder-new-type="table"]');
    const form=f.document.getElementById('builderBlockForm');form.elements.title.value='Общая таблица';submit(f,form);
    const block=f.state().workspaceBuilder.blocks.find(block=>block.type==='table');assert.ok(block);
    click(f,`#work [data-builder-add-row="${block.id}"]`);
    const [textColumn,numberColumn]=block.table.columns;
    let input=f.document.querySelector(`#work [data-builder-cell="${textColumn.id}"]`);input.value='Первое занятие';change(f,input);
    input=f.document.querySelector(`#work [data-builder-cell="${numberColumn.id}"]`);input.value='1 234,50';change(f,input);
    f.run(`openPlannerView('personal')`);click(f,'#personal [data-builder-add]');click(f,`[data-builder-attach="${block.id}"]`);
    assert.equal(f.state().workspaceBuilder.blocks.length,1);
    assert.equal(f.document.querySelector(`#personal [data-builder-cell="${numberColumn.id}"]`).value,'1234.5');
    input=f.document.querySelector(`#personal [data-builder-cell="${textColumn.id}"]`);input.value='Изменено в личном';change(f,input);
    f.run(`openPlannerView('work')`);
    assert.equal(f.document.querySelector(`#work [data-builder-cell="${textColumn.id}"]`).value,'Изменено в личном');
    click(f,'#work [data-builder-delete-row]');assert.equal(f.state().workspaceBuilder.blocks[0].table.rows.length,0);
    click(f,'#undoDelete');assert.equal(f.state().workspaceBuilder.blocks[0].table.rows.length,1);
    assert.equal(f.state().workspaceBuilder.blocks[0].table.rows[0].cells[textColumn.id],'Изменено в личном');
    const snapshot=f.state();assert.deepEqual(persistence.validateState(snapshot,snapshot),snapshot);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('linked widgets refresh existing sources across placements without cloning the underlying goals',async()=>{
  const f=await createApp();
  try{
    f.run(`state.yearGoals=[{id:'qa-goal',text:'Исходная цель',progress:25}];mutateBuilder(config=>{config.blocks.push({id:'qa-widget',type:'widget',title:'Мои цели',source:'goals'});config.sections.find(section=>section.id==='work').blocks.push('qa-widget');config.sections.find(section=>section.id==='personal').blocks.push('qa-widget')});`);
    for(const id of ['work','personal'])assert.match(f.document.querySelector('#'+id+' [data-builder-instance="qa-widget"]').textContent,/25%/);
    f.run(`state.yearGoals[0].progress=75;save();renderAll();`);
    for(const id of ['work','personal'])assert.match(f.document.querySelector('#'+id+' [data-builder-instance="qa-widget"]').textContent,/75%/);
    const current=f.state();assert.equal(current.yearGoals.length,1);assert.equal(current.workspaceBuilder.blocks.length,1);
    assert.equal('yearGoals' in current.workspaceBuilder.blocks[0],false);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('legacy development direction retains one monthly source and Personal planning reuses the same panels',async()=>{
  const f=await createApp();
  try{
    f.run(`developmentSetPeriod('2026-12');state.monthlyPlans['2026-12']=[{id:'qa-legacy',name:'Личное чтение',area:'mind',goal:8,days:[]},{id:'qa-work',name:'Профессиональный навык',context:'work',area:'mind',goal:4,days:[]}];openPlannerView('development');renderDevelopment();`);
    assert.match(f.document.getElementById('developmentPlanList').textContent,/Личное чтение/);
    assert.doesNotMatch(f.document.getElementById('developmentPlanList').textContent,/Профессиональный навык/);
    click(f,'#developmentWorkTab');const check=f.document.querySelector('[data-dev-check="1"]');check.checked=true;change(f,check);
    assert.equal(f.state().monthlyPlans['2026-12'][0].context,undefined);
    assert.equal(f.state().monthlyPlans['2026-12'][1].days.length,1);
    assert.equal(f.run(`getDevelopmentSummary('2026-12').total`),2);
    const week=f.document.getElementById('week'),month=f.document.getElementById('month'),plans=f.state().monthlyPlans;
    f.run(`cabinetPeriod='2026-12';openPlannerView('month')`);assert.equal(f.document.body.dataset.view,'personal');assert.equal(f.window.PlannerSpaces.currentArea('personal'),'events');assert.equal(f.window.OverviewFloatingWindows.isOpen('cabinet'),false);
    assert.equal(f.document.getElementById('month'),month);assert.equal(month.hidden,false);
    assert.equal(month.closest('.view').id,'personal');assert.equal(month.closest('.planner-space-pane').dataset.spaceArea,'events');
    assert.match(f.document.getElementById('monthPlansTable').textContent,/Личное чтение|Профессиональный навык/);
    f.run(`openPlannerView('week')`);assert.equal(f.document.body.dataset.view,'personal');assert.equal(f.window.PlannerSpaces.currentArea('personal'),'plans');assert.equal(f.document.getElementById('week'),week);assert.equal(week.hidden,false);
    assert.equal(week.closest('.view').id,'personal');assert.equal(week.closest('.planner-space-pane').dataset.spaceArea,'plans');assert.equal(month.hidden,true);assert.deepEqual(f.state().monthlyPlans,plans,'navigation preserves the one shared monthly source');
    const ids=[...f.document.querySelectorAll('[id]')].map(element=>element.id);assert.equal(new Set(ids).size,ids.length);
    assert.equal(f.document.querySelector('.navbtn[data-view="week"]'),null);assert.equal(f.document.querySelector('.navbtn[data-view="month"]'),null);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('changing account clears new section, note and development drafts without crossing account caches',async()=>{
  const f=await createApp();
  try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('alice');
    f.run(`openPlannerView('work')`);click(f,'#work [data-builder-add]');click(f,'[data-builder-new-type="note"]');
    const noteForm=f.document.getElementById('builderBlockForm');noteForm.elements.title.value='Личная заметка Алисы';noteForm.elements.body.value='Черновик Алисы';
    await P.switchAccount('bob');assert.equal(f.document.getElementById('builderBlockEditor').open,false);submit(f,noteForm);
    assert.equal((f.state().workspaceBuilder?.blocks||[]).length,0);
    click(f,'#builderAddSection');const sectionForm=f.document.getElementById('builderSectionForm');sectionForm.elements.title.value='Раздел Боба';
    await P.switchAccount('alice');submit(f,sectionForm);
    assert.equal((f.state().workspaceBuilder?.sections||[]).some(section=>section.title==='Раздел Боба'),false);
    f.run(`openPlannerView('development')`);click(f,'#developmentAdd');const developmentForm=f.document.getElementById('developmentPlanForm');developmentForm.elements.name.value='План Алисы';
    await P.switchAccount('bob');submit(f,developmentForm);
    assert.equal(Object.values(f.state().monthlyPlans).flat().some(plan=>plan.name==='План Алисы'),false);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
