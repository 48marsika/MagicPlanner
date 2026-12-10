const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');

const money=value=>Number(String(value).replace(/[^\d,.-]/g,'').replace(',','.'));
function kpi(document,label) {
  return [...document.querySelectorAll('#dashKpis .budget-kpi')].find(card=>card.querySelector('span').textContent===label)?.querySelector('strong').textContent;
}
function input(f,element,value) {element.value=value;element.dispatchEvent(new f.window.Event('input',{bubbles:true}));}
test('one Finance dashboard retains the static budget and every original popup editor',async()=>{
  const f=await createApp();
  try{
    const snapshot=f.state();
    for(const [id,target]of [['unifiedSavingsHost','savings'],['financeDashboard','budget'],['treasury-salary','salary'],['treasury-expenses','expenses'],['treasury-payments','payments'],['utilitiesPanel','utilities'],['salaryPaymentHelper','helper'],['savingsOfzPanel','ofz']]) {
      const original=f.document.getElementById(id);
      f.window.PlannerFinanceWorkspace.open(target);
      assert.equal(f.window.PlannerFinanceWorkspace.active(),target,id+' selects its Finance action');assert.equal(f.document.body.dataset.view,'treasury');
      const element=f.document.getElementById(id);assert.ok(element,id);
      assert.equal(element,original,id+' reuses its canonical editor');
      if(target==='budget')assert.equal(element.closest('.view').id,'treasury');else assert.equal(element.closest('dialog')?.open,true,id+' is in its open editor window');
      assert.equal(element.hidden,false,id+' is not hidden');
      let ancestor=element;while(ancestor&&ancestor.id!=='treasury') {assert.notEqual(ancestor.style.display,'none',id+' has no display:none ancestor');assert.equal(ancestor.hidden,false,id+' has no hidden ancestor');ancestor=ancestor.parentElement;}
      const definition=f.window.PlannerFinanceWorkspaceCore.resolve(target);if(definition.window){f.window.OverviewFloatingWindows.close(definition.window);assert.equal(f.document.getElementById(definition.source).parentElement.id,'financeWorkspaceSources');assert.equal(f.document.getElementById(id),original);}
    }
    assert.equal(f.document.querySelectorAll('[data-finance-pane]').length,0,'Finance uses dashboards and popups rather than tabs');
    for(const id of ['salaryAddForm','budgetExpenseForm','utilityAddForm','ofzGoalForm']) assert.equal(f.document.getElementById(id).closest('.view').id,'treasury',id);
    assert.ok(f.document.getElementById('fundsGrid').closest('[hidden]'),'old individual cards stay out of visible UI');
    assert.equal(f.document.getElementById('savings52').hidden,true);
    assert.deepEqual(f.state(),snapshot,'opening Finance sources never changes stored records');
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('salary and expense edits refresh the budget dashboard immediately inside Treasury',async()=>{
  const f=await createApp();
  try{
    f.run(`dashboardPeriod='2026-12';salaryPeriod='2026-12';budgetPeriod='2026-12';cabinetPeriod='2026-12';openPlannerView('treasury');renderSalaryMonth();renderExpenseBudget();`);
    f.window.PlannerFinanceWorkspace.open('salary');
    const salary=f.document.querySelector('#salaryRows input[aria-label^="Доход от"]');assert.ok(salary);
    input(f,salary,'1234.56');
    assert.equal(money(kpi(f.document,'Доход')),1234.56,'visible dashboard follows edited income');
    f.window.PlannerFinanceWorkspace.open('expenses');
    f.document.getElementById('budgetExpenseDate').value='2026-12-08';
    f.document.getElementById('budgetExpenseAmount').value='100';
    submit(f,f.document.getElementById('budgetExpenseForm'));
    assert.equal(money(kpi(f.document,'Потрачено')),100,'visible dashboard follows added expense');
    assert.equal(money(kpi(f.document,'Результат месяца')),1134.56);
    const expenseRemove=f.document.querySelector('#budgetExpenseList button');assert.ok(expenseRemove);expenseRemove.click();
    assert.equal(money(kpi(f.document,'Потрачено')),0,'visible dashboard follows deletion');
    click(f,'#undoDelete');assert.equal(money(kpi(f.document,'Потрачено')),100,'Undo refreshes the same dashboard');
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('category plans opened from the budget dashboard use its month rather than a stale journal month',async()=>{
  const f=await createApp();
  try{
    f.run(`dashboardPeriod='2026-12';budgetPeriod='2026-11';cabinetPeriod='2026-12';ensureExpenseBudget('2026-11');ensureExpenseBudget('2026-12');openPlannerView('treasury');`);
    click(f,'#dashCategories');
    const form=f.document.getElementById('categoryAdd');
    form.elements.name.value='Проверка месяца';form.elements.group.value='Тест';form.elements.plan.value='123';submit(f,form);
    let snapshot=f.state(),category=snapshot.expenseCategories.find(item=>item.name==='Проверка месяца');assert.ok(category);
    assert.equal(snapshot.expenseBudgets['2026-12'].plans[category.id],12300);
    assert.equal(snapshot.expenseBudgets['2026-11'].plans[category.id],0,'the earlier journal month remains unchanged');
    const editor=[...f.document.querySelectorAll('#categoryList form')].find(row=>row.elements.name.value==='Проверка месяца');
    editor.elements.plan.value='250';submit(f,editor);
    snapshot=f.state();assert.equal(snapshot.expenseBudgets['2026-12'].plans[category.id],25000);
    assert.equal(snapshot.expenseBudgets['2026-11'].plans[category.id],0);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('credit card reflects initial amount and payments after closing its dialog in Treasury',async()=>{
  const f=await createApp();
  try{
    f.run(`openPlannerView('treasury')`);
    click(f,'#financeDashboard-credit');
    f.document.getElementById('cabinetDebtAmount').value='1000';submit(f,f.document.getElementById('cabinetDebtAmountForm'));
    click(f,'#cabinetDebtClose');
    assert.match(f.document.getElementById('financeDashboard-credit').textContent,/1\s?000/,'initial credit visible after close');
    click(f,'#financeDashboard-credit');
    const form=f.document.getElementById('cabinetDebtPaymentForm');form.elements.amount.value='100';form.elements.date.value='2026-12-08';submit(f,form);
    click(f,'#cabinetDebtClose');
    assert.match(f.document.getElementById('financeDashboard-credit').textContent,/900/,'remaining balance visible after payment');
    assert.equal(f.state().creditTracker.payments[0].amountCents,10000);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('OFZ creation, editing and delete Undo continue working from the moved Treasury panel',async()=>{
  const f=await createApp();
  try{
    f.run(`ofzYear=2026;openPlannerView('treasury');renderOfzYear()`);
    click(f,'#financeDashboard-ofz');
    assert.equal(f.document.getElementById('treasury-ofz').open,true);
    click(f,'#addOfz');
    const dialog=f.document.getElementById('ofzDialog');assert.equal(dialog.open,true);
    assert.equal(dialog.closest('[hidden]'),null,'OFZ dialog is not under the hidden old savings section');
    f.document.getElementById('ofzCode').value='262-test';f.document.getElementById('ofzQuantity').value='10';f.document.getElementById('ofzCoupon').value='25,12';
    f.document.querySelector('#ofzPaymentMonths input[value="5"]').checked=true;submit(f,f.document.getElementById('ofzForm'));
    let holdings=f.state().ofzYears['2026'].holdings;assert.equal(holdings.length,1);assert.equal(holdings[0].couponCents,2512);
    const edit=[...f.document.querySelectorAll('#ofzBody button')].find(button=>button.textContent==='Изменить');edit.click();
    f.document.getElementById('ofzQuantity').value='20';submit(f,f.document.getElementById('ofzForm'));assert.equal(f.state().ofzYears['2026'].holdings[0].quantity,20);
    f.document.querySelector('#ofzBody button[aria-label^="Удалить выпуск"]').click();assert.equal(f.state().ofzYears['2026'].holdings.length,0);
    click(f,'#undoDelete');assert.equal(f.state().ofzYears['2026'].holdings[0].quantity,20);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('unified savings summary and Overview count active records once and preserve archived progress',async()=>{
  const f=await createApp();
  try{
    f.run(`state.treasury.funds=[{id:'fund',name:'Резерв',current:100,target:200}];
      const pot={id:'pot',name:'Обучение',targetCents:10000,cells:[{number:1,amountCents:2500,done:true,paidDate:'2026-12-01'}],order:[0],marks:[0],cursor:1,pending:null};
      state.savings52={pots:[pot],active:clone(pot),activeId:'pot',history:[clone(pot),{...clone(pot),id:'old',name:'Архив'}]};
      cabinetPeriod='2026-12';openPlannerView('treasury');renderAll();`);
    f.window.PlannerFinanceWorkspace.open('savings');
    assert.equal(f.document.querySelectorAll('#unifiedSavingsRows tr').length,2);
    assert.equal(f.document.querySelectorAll('#unifiedSavingsArchiveRows tr').length,1);
    assert.equal(f.run('getUnifiedSavingsSummary().activeTotal'),12500);
    const deposit=f.document.querySelector('form[data-savings-deposit-form="savings52:pot"]');deposit.elements.amount.value='10';submit(f,deposit);
    f.run(`openPlannerView('overview')`);
    assert.match(f.document.getElementById('cabinetMetrics').textContent,/135/);
    assert.equal(f.document.querySelectorAll('#cabinetSavingsChart .workspace-savings-progress').length,2);
    assert.equal(f.state().savings52.pots[0].cells[0].amountCents,2500,'original cells preserved');
    assert.equal(f.state().savings52.history.length,2,'archived data preserved');
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('Finance prints its dashboard while the native savings print transform retains saved deposits without drafts',async()=>{
  const f=await createApp();
  try{
    f.run(`state.treasury.funds=[{id:'printed',name:'Резерв для печати',current:100,target:200,ledger:[{id:'deposit',type:'deposit',amountCents:5000,date:'2026-12-08'},{id:'correction',type:'adjustment',amountCents:5000,date:'2026-12-09'}]}];state.savings52={pots:[],history:[],active:null,activeId:null};openPlannerView('treasury');renderAll();`);
    f.window.PlannerFinanceWorkspace.open('savings');
    const draft=f.document.querySelector('[data-savings-deposit]');input(f,draft,'87654321');
    const page=f.window.preparePlannerPrint('treasury');assert.equal(page.querySelector('.unified-savings-table'),null,'Finance report does not include leased popup editors');f.window.cleanupPlannerPrint();
    const source=f.document.getElementById('unifiedSavingsHost'),report=f.window.plannerPrintTransform(source,source.cloneNode(true));
    const cell=report.querySelector('.unified-savings-table tbody td[data-label="Сумма внесения"]');
    assert.ok(cell);
    assert.match(cell.textContent,/Последний взнос: 50\s?₽ · 08\.12\.2026/);
    assert.doesNotMatch(cell.textContent,/87654321|09\.12\.2026/);
    assert.equal(cell.querySelector('form'),null);
    assert.equal(f.document.querySelector('[data-savings-deposit]').value,'87654321','printing leaves the live draft intact');
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
