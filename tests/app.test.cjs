const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');

test('complete app starts offline and every sidebar opens without duplicate IDs or data changes',async()=>{
  const f=await createApp();
  try{
    const snapshot=f.state();
    const nav=[...f.document.querySelectorAll('.navbtn')].map(button=>button.dataset.view);
    assert.deepEqual(nav,['overview','work','development','self','treasury','projects','personal','misc','pets','other','settings']);
    for(const view of nav.filter(view=>view!=='self')){f.run(`openPlannerView('${view}')`);assert.equal(f.document.querySelector('.view.active').id,view);assert.equal(f.document.body.dataset.view,view);assert.equal(f.document.querySelectorAll('.navbtn[aria-current=page]').length,1);}
    assert.deepEqual(f.state().yearGoals,snapshot.yearGoals);
    assert.deepEqual(f.state().treasury.funds,snapshot.treasury.funds);
    assert.deepEqual(f.state().week,snapshot.week);
    const ids=[...f.document.querySelectorAll('[id]')].map(element=>element.id);
    assert.equal(new Set(ids).size,ids.length,'all DOM IDs unique after moving sections');
    assert.ok(f.document.getElementById('authOverlay').classList.contains('hidden'));
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('overview uses current unified savings and explains an old weekly plan without changing it',async()=>{
  const f=await createApp();
  try{
    f.run(`state.weekStart='2026-01-05';state.week[days[0]][0]={text:'Сохранить старую задачу',done:false};state.treasury.funds=[{id:'one',name:'Отпуск',current:1234.56,target:5000}];renderAll();`);
    assert.match(f.document.getElementById('cabinetToday').textContent,/Открыта неделя/);
    assert.match(f.document.getElementById('cabinetSavingsChart').textContent,/Отпуск/);
    assert.match(f.document.getElementById('cabinetMetrics').textContent,/1\s?234,56/);
    assert.equal(f.document.getElementById('monthPlansCard').closest('.view').id,'personal');
    assert.equal(f.document.getElementById('monthPlansCard').closest('.planner-space-pane').dataset.spaceArea,'events');
    assert.equal(f.state().weekStart,'2026-01-05');
    assert.equal(f.state().week['Понедельник'][0].text,'Сохранить старую задачу');
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('four monthly priorities retain their own month, text and image, and clearing can be undone',async()=>{
  const f=await createApp();
  try{
    f.run(`cabinetPeriod='2026-12';state.monthPriorities={'2026-12':[{id:'p',title:'Мой испанский',image:'data:image/jpeg;base64,YQ=='}]};openPlannerView('overview');`);
    assert.equal(f.document.querySelectorAll('.month-priority').length,4);
    assert.equal(f.document.querySelector('.month-priority img').alt,'Мой испанский');
    click(f,'[data-priority-edit="0"]');
    const form=f.document.getElementById('monthPriorityForm');form.elements.title.value='Каждый день читаю';submit(f,form);
    assert.equal(f.state().monthPriorities['2026-12'][0].title,'Каждый день читаю');
    assert.equal(f.state().monthPriorities['2026-12'][0].image,'data:image/jpeg;base64,YQ==');
    f.run(`cabinetPeriod='2027-01';refreshOpenCabinet();`);
    assert.doesNotMatch(f.document.getElementById('monthPriorityGrid').textContent,/Каждый день/);
    f.run(`cabinetPeriod='2026-12';refreshOpenCabinet();`);
    click(f,'[data-priority-edit="0"]');click(f,'[data-priority-clear]');
    assert.equal(f.state().monthPriorities['2026-12'][0].title,'');
    click(f,'#undoDelete');assert.equal(f.state().monthPriorities['2026-12'][0].title,'Каждый день читаю');
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('important month dates support editing and Undo without mutating weekly history',async()=>{
  const f=await createApp();
  try{
    f.run(`cabinetPeriod='2026-12';openPlannerView('month');`);
    click(f,'[data-month-event-add]');const form=f.document.getElementById('workspaceEventForm');
    form.elements.title.value='Закончить проект';form.elements.date.value='2026-12-15';form.elements.note.value='Проверить итог';submit(f,form);
    assert.equal(f.state().monthEvents.length,1);
    assert.match(f.document.getElementById('workspaceMonthEvents').textContent,/Закончить проект/);
    click(f,'[data-month-event-edit]');click(f,'[data-event-delete]');assert.equal(f.state().monthEvents.length,0);
    click(f,'#undoDelete');assert.equal(f.state().monthEvents[0].date,'2026-12-15');
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('all real sidebar views produce printable reports with live values and no edit controls',async()=>{
  const f=await createApp();
  try{
    for(const view of ['overview','planning','work','personal','other','treasury','development','projects','misc','settings']){
      f.run(`openPlannerView('${view}');preparePlannerPrint('${view}');`);
      const report=f.document.getElementById('plannerPrintRoot');assert.ok(report,view);
      assert.equal(report.querySelectorAll('input,textarea,select,dialog,form').length,0,view);
      assert.ok(report.textContent.trim().length>20,view);
      f.run('cleanupPlannerPrint()');
    }
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
