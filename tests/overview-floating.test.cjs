const test=require('node:test');const assert=require('node:assert/strict');
const Core=require('../overview-floating.js');const {createApp,click,change}=require('./app-fixture.cjs');
const tick=()=>new Promise(resolve=>setTimeout(resolve,10));
function unique(f){const ids=[...f.document.querySelectorAll('[id]')].map(node=>node.id);assert.equal(ids.length,new Set(ids).size,'all source and window IDs remain unique');}
test('overview layout uses eleven configurable dashboard defaults without changing an older saved layout',()=>{
  const legacy={version:26,order:['money','expenses','savings'],hidden:['today','priorities']},before=JSON.stringify(legacy);
  assert.deepEqual(Core.layout(legacy),{order:['today','moment','nextEvent','countdown','monthlyGoals','priorities','yearGoals','development','savings','habits','helper'],hidden:[]});assert.equal(JSON.stringify(legacy),before);
  assert.deepEqual(Core.layout({version:30,order:['schedule','savings'],hidden:['helper','money']}).order.slice(0,2),['savings','today']);assert.deepEqual(Core.layout({version:30,hidden:['helper','money']}).hidden,['helper']);
});
test('overview contains the requested dashboard cards and the separate working calendar and preserves all removed source records',async()=>{
  const f=await createApp();try{
    f.run(`state.cabinetLayout={version:26,order:['expenses','money','debt','plans'],hidden:['today']};renderAll()`);
    const snapshot=f.state();f.run('renderAll();renderOverviewFloatingWindows()');
    const cards=[...f.document.getElementById('cabinetBlocks').children];assert.deepEqual(cards.map(node=>node.dataset.cabinetBlock),Core.keys);assert.equal(cards.some(node=>node.hidden),false);
    assert.ok(f.document.getElementById('cabinetMetrics').closest('#overviewLegacySources'));assert.ok(f.document.getElementById('treasury-credit'));assert.ok(f.document.getElementById('monthPlansCard').closest('#planning'));
    assert.equal(f.document.getElementById('plannerScheduleHost').closest('.view').id,'work');assert.deepEqual(f.state(),snapshot);unique(f);assert.deepEqual(f.errors,[]);
    assert.equal(f.document.querySelectorAll('#cabinetBlocks [data-overview-window="savings"]').length,1);assert.equal(f.document.getElementById('overviewSavingsLink').getAttribute('aria-haspopup'),'dialog');
  }finally{f.close()}
});
test('explicit layout save uses the new version and keeps the selected order and visibility',async()=>{
  const f=await createApp();try{
    click(f,'#cabinetLayoutOpen');let row=f.document.querySelector('[data-layout-key="helper"]');row.querySelector('[data-layout-move="-1"]').click();row=f.document.querySelector('[data-layout-key="helper"]');const input=row.querySelector('input');input.checked=false;change(f,input);click(f,'#cabinetLayoutSave');
    assert.equal(f.state().cabinetLayout.version,30);f.run('renderAll()');assert.equal(f.document.querySelector('#cabinetBlocks [data-cabinet-block="helper"]').hidden,true);assert.equal([...f.document.getElementById('cabinetBlocks').children][9].dataset.cabinetBlock,'helper');
  }finally{f.close()}
});
test('Cabinet and goals reuse their source DOM and may close in either order without copying data',async()=>{
  const f=await createApp();try{
    const week=f.document.getElementById('week'),goals=f.document.getElementById('goals'),snapshot=f.state();
    f.run(`openPlannerView('week');openOverviewWindow('goals')`);assert.equal(f.document.body.dataset.view,'overview');assert.equal(week.closest('dialog').id,'overviewWindow-cabinet');assert.equal(goals.closest('dialog').id,'overviewWindow-goals');unique(f);
    f.run(`OverviewFloatingWindows.close('cabinet')`);assert.equal(goals.closest('dialog').id,'overviewWindow-goals');f.run(`OverviewFloatingWindows.close('goals')`);assert.ok(week.contains(goals));assert.equal(f.document.getElementById('week'),week);assert.equal(f.document.getElementById('goals'),goals);
    f.run(`openOverviewWindow('goals');openPlannerView('week');OverviewFloatingWindows.close('goals');OverviewFloatingWindows.close('cabinet')`);assert.ok(week.contains(goals));assert.deepEqual(f.state(),snapshot);unique(f);assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});
test('all floating sources keep their existing controls and return to their original DOM parents',async()=>{
  const f=await createApp();try{
    const definitions=[['development','development'],['savings','unifiedSavingsHost'],['helper','salaryPaymentHelper']],snapshot=f.state();
    for(const [key,id]of definitions){const node=f.document.getElementById(id),parent=node.parentElement;f.run(`openOverviewWindow('${key}')`);assert.equal(node.closest('dialog').id,'overviewWindow-'+key);f.run(`OverviewFloatingWindows.close('${key}')`);assert.equal(node.parentElement,parent);assert.equal(f.document.getElementById(id),node);}
    f.run(`openOverviewWindow('goals')`);const count=f.state().yearGoals.length;click(f,'#addYearGoal');assert.equal(f.state().yearGoals.length,count+1);f.run(`OverviewFloatingWindows.close('goals')`);assert.ok(f.document.getElementById('yearGoals').children.length>=count+1);
    assert.deepEqual(f.state().treasury,snapshot.treasury);unique(f);assert.deepEqual(f.errors,[]);
  }finally{f.close()}
});
test('Cabinet month aliases keep the main view and return the shared period control on close',async()=>{
  const f=await createApp();try{
    const before=f.state(),picker=f.document.getElementById('cabinetPeriod').parentElement,original=picker.parentElement;
    f.run(`openPlannerView('month')`);assert.equal(f.document.body.dataset.view,'overview');assert.equal(f.document.getElementById('month').hidden,false);assert.equal(picker.parentElement.id,'monthPeriodSlot');
    f.run(`OverviewFloatingWindows.close('cabinet')`);assert.equal(picker.parentElement,original);assert.equal(f.document.getElementById('planning').hidden,true);
    f.run(`openPlannerView('week')`);assert.equal(f.document.getElementById('week').hidden,false);assert.equal(f.document.getElementById('month').hidden,true);f.run(`OverviewFloatingWindows.close('cabinet')`);assert.deepEqual(f.state(),before);
  }finally{f.close()}
});
test('helper updates its original payment records while preview and financial transactions stay consistent',async()=>{
  const f=await createApp();try{
    const transactions=f.state().treasury.transactions;f.run(`openOverviewWindow('helper')`);const checkbox=f.document.querySelector('#helperPaymentColumns input[type=checkbox]');assert.ok(checkbox);checkbox.checked=true;change(f,checkbox);await tick();
    const period=f.run('helperPaymentPeriod');assert.ok(Object.values(f.state().salaryPaymentHelper[period]).some(mark=>mark.checked));assert.match(f.document.getElementById('overviewPaymentHelperSummary').textContent,/1\s*\/\s*14/);assert.deepEqual(f.state().treasury.transactions,transactions);f.run(`OverviewFloatingWindows.close('helper')`);unique(f);
  }finally{f.close()}
});
test('windows support keyboard movement, minimize/maximize, Escape and mobile modal fallback',async()=>{
  const f=await createApp();try{
    f.run(`openOverviewWindow('cabinet')`);const dialog=f.document.getElementById('overviewWindow-cabinet'),bar=dialog.querySelector('.overview-window-bar');
    bar.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'ArrowRight',altKey:true,bubbles:true,cancelable:true}));assert.equal(dialog.style.left,'10px');
    dialog.querySelector('[data-window-minimize]').click();assert.ok(dialog.classList.contains('is-minimized'));dialog.querySelector('[data-window-maximize]').click();assert.ok(dialog.classList.contains('is-maximized'));assert.equal(dialog.classList.contains('is-minimized'),false);
    const nested=f.document.getElementById('newWeekDialog');nested.showModal();nested.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(dialog.open,true,'a nested native dialog keeps its own Escape');nested.close();
    bar.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(dialog.open,false);
    f.document.body.dataset.device='phone';f.run(`openOverviewWindow('helper')`);assert.equal(f.document.getElementById('overviewWindow-helper').getAttribute('aria-modal'),'true');f.run(`openOverviewWindow('cabinet')`);assert.equal(f.document.getElementById('overviewWindow-helper').open,false);assert.equal(dialog.open,true);
  }finally{f.close()}
});
