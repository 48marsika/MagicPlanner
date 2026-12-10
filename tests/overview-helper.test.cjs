const test=require('node:test');const assert=require('node:assert/strict');const {createApp,click,submit}=require('./app-fixture.cjs');
const get=(f,id)=>f.document.getElementById(id);
function unique(f){const ids=[...f.document.querySelectorAll('[id]')].map(n=>n.id);assert.equal(ids.length,new Set(ids).size,'floating helper keeps every canonical DOM ID unique');}
const triggers=['#overviewHelperOpen','[data-cabinet-block="helper"] [data-overview-window="helper"]','#overviewLegacySources [data-cabinet-target="helper"]'];
test('Overview toolbar, summary and hidden legacy helper aliases open one floating source while preserving the Overview and all records',async()=>{
 const f=await createApp();try{
  f.run(`cabinetPeriod='2026-12';helperPaymentPeriod='2026-12';renderAll();openPlannerView('overview')`);
  const source=get(f,'salaryPaymentHelper'),home=source.parentElement,before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision,wasHidden=source.hidden,wasOpen=source.open;
  assert.equal(home.id,'financeWorkspaceSources');
  for(const selector of triggers){const button=f.document.querySelector(selector);assert.ok(button,selector);if(selector==='#overviewHelperOpen')button.focus();button.click();
   assert.equal(f.document.body.dataset.view,'overview',selector);assert.equal(f.document.querySelector('.view.active').id,'overview');assert.equal(f.window.OverviewFloatingWindows.isOpen('helper'),true);assert.equal(source.closest('dialog').id,'overviewWindow-helper');assert.equal(get(f,'salaryPaymentHelper'),source);assert.ok(source.querySelector('#helperPaymentColumns .helper-payment-row'));assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
   f.window.OverviewFloatingWindows.close('helper');assert.equal(source.parentElement,home);assert.equal(source.hidden,wasHidden);assert.equal(source.open,wasOpen);assert.equal(f.document.body.dataset.view,'overview');if(selector==='#overviewHelperOpen')assert.equal(f.document.activeElement,button);unique(f);
  }
  assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});
test('Overview helper edits and Finance helper read the same native amount record, while other financial routes keep their navigation',async()=>{
 const f=await createApp();try{
  f.run(`cabinetPeriod='2026-12';helperPaymentPeriod='2026-12';renderAll();openPlannerView('overview')`);const before=f.state(),source=get(f,'salaryPaymentHelper');click(f,'#overviewHelperOpen');assert.equal(f.document.body.dataset.view,'overview');
  const row=source.querySelector('#helperPaymentColumns .helper-payment-row'),editor=row.querySelector('details.helper-edit form'),name=editor.querySelector('input[aria-label="Название"]').value;editor.querySelector('input[aria-label="Сумма, ₽"]').value='321,09';submit(f,editor);
  assert.ok(Object.values(f.state().salaryHelperItemEdits||{}).some(item=>item.name===name&&item.amount===321.09));assert.equal(f.document.body.dataset.view,'overview');assert.deepEqual(f.state().treasury,before.treasury,'helper editing does not create financial transactions');assert.deepEqual(f.state().savings52,before.savings52);assert.deepEqual(f.state().yearGoals,before.yearGoals);f.window.OverviewFloatingWindows.close('helper');
  f.run(`openPlannerView('work')`);f.window.PlannerFinanceWorkspace.open('helper');assert.equal(f.document.body.dataset.view,'treasury','explicit Finance navigation retains its existing contract');assert.equal(get(f,'salaryPaymentHelper'),source);const matching=[...source.querySelectorAll('details.helper-edit form')].find(form=>form.querySelector('input[aria-label="Название"]')?.value===name&&form.querySelector('input[aria-label="Сумма, ₽"]'));assert.equal(matching.querySelector('input[aria-label="Сумма, ₽"]').value,'321,09');f.window.OverviewFloatingWindows.close('helper');assert.equal(source.parentElement.id,'financeWorkspaceSources');
  f.run(`openPlannerView('overview')`);click(f,'#overviewSavingsLink');assert.equal(f.document.body.dataset.view,'treasury','savings navigation is unchanged');unique(f);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});
test('an old account pointer or keyboard gesture cannot open the helper for a new owner; a new gesture can',async()=>{
 const f=await createApp();try{
  const P=f.window.MagicPlannerPersistence;await P.switchAccount('helper-a');f.run(`openPlannerView('overview');renderAll()`);const toolbar=get(f,'overviewHelperOpen'),legacy=f.document.querySelector('#overviewLegacySources [data-cabinet-target="helper"]');toolbar.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));legacy.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
  await P.switchAccount('helper-b');f.run(`openPlannerView('overview')`);const before=f.state(),revision=P.getRecord().revision;toolbar.click();legacy.click();assert.equal(f.window.OverviewFloatingWindows.isOpen('helper'),false);assert.equal(f.document.body.dataset.view,'overview');assert.deepEqual(f.state(),before);assert.equal(P.getRecord().revision,revision);
  toolbar.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));toolbar.click();assert.equal(f.window.OverviewFloatingWindows.isOpen('helper'),true);assert.equal(f.document.body.dataset.view,'overview');f.window.OverviewFloatingWindows.close('helper');legacy.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));legacy.click();assert.equal(f.window.OverviewFloatingWindows.isOpen('helper'),true);assert.equal(f.document.body.dataset.view,'overview');assert.deepEqual(f.state(),before);assert.equal(P.getRecord().revision,revision);f.window.OverviewFloatingWindows.close('helper');assert.equal(get(f,'salaryPaymentHelper').parentElement.id,'financeWorkspaceSources');unique(f);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});
