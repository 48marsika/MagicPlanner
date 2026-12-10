const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {createApp,click}=require('./app-fixture.cjs');
async function app(){const f=await createApp();if(f.run('typeof initScheduleStudents')==='undefined')f.run(fs.readFileSync(path.join(__dirname,'../schedule-students.js'),'utf8'));f.run('initScheduleStudents()');return f;}
function unique(f){const ids=[...f.document.querySelectorAll('[id]')].map(node=>node.id);assert.equal(ids.length,new Set(ids).size);}
test('student balance is next to the original event button and repeated initialization is idempotent',async()=>{
  const f=await app();try{
    const event=f.document.getElementById('plannerScheduleAdd'),balance=f.document.getElementById('plannerScheduleStudentBalance');assert.ok(balance);assert.equal(balance.previousElementSibling,event);assert.equal(balance.parentElement,event.parentElement);assert.equal(balance.textContent,'Баланс учеников');assert.equal(balance.getAttribute('aria-haspopup'),'dialog');assert.equal(balance.getAttribute('aria-controls'),'cabinetFloating');
    const state=f.state();f.run('initScheduleStudents();InitScheduleStudents();renderPlannerSchedule();initScheduleStudents()');assert.equal(f.document.querySelectorAll('#plannerScheduleStudentBalance').length,1);assert.equal(f.document.getElementById('plannerScheduleAdd'),event);assert.deepEqual(f.state(),state);unique(f);
    click(f,'#plannerScheduleAdd');assert.equal(f.document.getElementById('plannerScheduleEditorDialog').open,true);
  }finally{f.close()}
});
test('student balance reuses the Finance modal and exact original panel without changing planner data',async()=>{
  const f=await app();try{
    const panel=f.document.getElementById('studentBalancePanel'),parent=panel.parentElement,before=f.state();
    click(f,'#plannerScheduleStudentBalance');const dialog=f.document.getElementById('cabinetFloating');assert.equal(dialog.open,true);assert.equal(panel.closest('dialog'),dialog);assert.equal(f.document.getElementById('cabinetFloatingTitle').textContent,'Баланс учеников');unique(f);
    dialog.close();assert.equal(panel.parentElement,parent);assert.equal(f.document.getElementById('studentBalancePanel'),panel);assert.deepEqual(f.state(),before);
    click(f,'#treasuryStudentBalance');assert.equal(panel.closest('dialog'),dialog);dialog.close();assert.equal(panel.parentElement,parent);assert.deepEqual(f.state(),before);
  }finally{f.close()}
});
test('balance modal works above an existing floating Cabinet and on mobile without duplicating sources',async()=>{
  const f=await app();try{
    f.run(`openOverviewWindow('cabinet')`);const cabinet=f.document.getElementById('overviewWindow-cabinet'),before=f.state();
    click(f,'#plannerScheduleStudentBalance');assert.equal(cabinet.open,true);assert.equal(f.document.getElementById('cabinetFloating').open,true);f.document.getElementById('cabinetFloating').close();assert.equal(cabinet.open,true);
    f.run(`OverviewFloatingWindows.close('cabinet')`);f.document.body.dataset.device='phone';click(f,'#plannerScheduleStudentBalance');assert.equal(f.document.getElementById('cabinetFloating').open,true);f.document.getElementById('cabinetFloating').close();assert.deepEqual(f.state(),before);unique(f);assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});
