const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Core=require('../finance-workspace.js');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const source=fs.readFileSync(path.join(__dirname,'..','finance-workspace.js'),'utf8');
const sourceIds=['treasury-budget','treasury-income','treasury-journal','treasury-analysis','unifiedSavingsHost','treasury-credit','treasury-ofz','treasury-obligations','treasury-utilities','salaryPaymentHelper'];
async function fixture(){const f=await createApp();f.before=f.state();f.revision=f.window.MagicPlannerPersistence.getRecord().revision;f.sources=new Map(sourceIds.map(id=>[id,f.document.getElementById(id)]));if(!f.window.initPlannerFinanceWorkspace)f.run(source);f.run('initPlannerFinanceWorkspace()');return f;}
function unique(f){const ids=[...f.document.querySelectorAll('[id]')].map(node=>node.id);assert.equal(ids.length,new Set(ids).size,'native forms and editors have no copied IDs');}
function floating(f,target,id){const definition=Core.resolve(target),dialog=f.document.getElementById(definition.native==='credit'?'cabinetDebtDialog':definition.native==='students'?'cabinetFloating':'overviewWindow-'+definition.window);assert.ok(dialog?.open,target+' editor is open');if(id){const node=f.document.getElementById(id);assert.ok(dialog.contains(node),id+' is the canonical editor');assert.equal(node.closest('[hidden]'),null,id+' has no hidden source ancestor');}return dialog;}
function validate(f){f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);}

test('finance targets choose the native budget or one canonical editor without interpreting unrelated IDs',()=>{
  assert.equal(Core.resolve('budget').source,'treasury-budget');assert.equal(Core.resolve('budget').window,undefined);
  for(const target of ['salary','expenses','savings','helper','payments','utilities','ofz','analysis'])assert.ok(Core.resolve(target).window);
  assert.equal(Core.resolve('credit').native,'credit');assert.equal(Core.resolve('students').native,'students');assert.equal(Core.resolve('work'),null);assert.equal(Core.resolve('__proto__'),null);
});

test('dashboards keep the native budget static, put Credit directly below Savings and hide editor homes without saves',async()=>{
  const f=await fixture();try{
    const budget=f.document.getElementById('treasury-budget'),budgetHTML=budget.innerHTML,budgetForm=f.document.getElementById('financeDashboard');
    assert.equal(budget.parentElement.id,'treasury');assert.equal(budget.tagName,'DETAILS');assert.equal(budget.hidden,false);assert.equal(budget.open,true);
    assert.deepEqual([...f.document.querySelector('.finance-dashboard-stack').children].map(node=>node.dataset.financeOpen),['savings','credit']);
    assert.equal(f.document.querySelectorAll('[data-finance-open]').length,10);assert.equal(f.document.querySelectorAll('#financeWorkspaceTabs').length,0);
    for(const id of sourceIds.filter(id=>id!=='treasury-budget'))assert.equal(f.document.getElementById(id).closest('[hidden]')?.id,'financeWorkspaceSources',id+' has one hidden canonical home');
    f.run('initPlannerFinanceWorkspace();renderPlannerFinanceWorkspace();renderPlannerFinanceWorkspace();PlannerFinanceWorkspace.open("budget")');
    assert.equal(f.document.getElementById('treasury-budget'),budget);assert.equal(budget.innerHTML,budgetHTML);assert.equal(f.document.getElementById('financeDashboard'),budgetForm);
    assert.deepEqual(f.state(),f.before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,f.revision);unique(f);validate(f);
  }finally{f.close();}
});

test('every dashboard opens its existing editor and returns the same DOM to the canonical hidden home',async()=>{
  const f=await fixture();try{
    const targets={salary:'salaryAddForm',expenses:'budgetExpenseForm',savings:'unifiedSavingsAdd',helper:'helperPaymentColumns',ofz:'savingsOfzPanel',payments:'treasury-payments',utilities:'utilityAddForm',analysis:'treasury-overview',students:'studentBalanceForm',credit:'cabinetDebtAmountForm'};
    for(const [target,id]of Object.entries(targets)){
      click(f,'#financeDashboard-'+target);assert.equal(f.document.body.dataset.view,'treasury');const dialog=floating(f,target,id);dialog.close();
      const definition=Core.resolve(target);if(definition.window)assert.equal(f.document.getElementById(definition.source).parentElement.id,'financeWorkspaceSources',target+' returns by the original lease marker');
    }
    for(const [id,node]of f.sources)assert.equal(f.document.getElementById(id),node,id+' keeps the same original source');
    assert.ok(f.document.getElementById('unifiedSavingsHost').contains(f.document.getElementById('unifiedSavingsHistoryDialog')),'delegated savings history remains inside its native source');
    assert.deepEqual(f.state(),f.before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,f.revision);
    const roundtrip=JSON.parse(f.run('JSON.stringify(PlannerPersistenceCore.parseBackup(JSON.stringify({format:"magic-planner-backup",schemaVersion:5,state}),defaults))'));assert.deepEqual(roundtrip,f.before);unique(f);validate(f);
  }finally{f.close();}
});

test('independent financial windows preserve drafts, source identity and native month selectors',async()=>{
  const f=await fixture();try{
    f.window.PlannerFinanceWorkspace.open('salary');const salary=f.document.getElementById('treasury-income'),month=f.document.getElementById('salaryMonthPicker').value,draft=f.document.getElementById('salaryNewName');draft.value='Несохранённый источник QA';
    f.window.PlannerFinanceWorkspace.open('expenses');floating(f,'salary','salaryAddForm');floating(f,'expenses','budgetExpenseForm');
    f.window.PlannerFinanceWorkspace.open('salary');assert.equal(f.document.getElementById('salaryNewName'),draft);assert.equal(draft.value,'Несохранённый источник QA');assert.equal(f.document.getElementById('treasury-income'),salary);assert.equal(f.document.getElementById('salaryMonthPicker').value,month);
    f.window.OverviewFloatingWindows.close('financeIncome');assert.equal(salary.parentElement.id,'financeWorkspaceSources');assert.equal(draft.value,'Несохранённый источник QA');
    assert.deepEqual(f.state(),f.before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,f.revision);unique(f);validate(f);
  }finally{f.close();}
});

test('Finance cooperates with PlannerSpaces and legacy shortcuts while leaving unrelated pages alone',async()=>{
  const f=await fixture();try{
    const calls=[];f.window.PlannerSpaces={open(section,target){calls.push([section,target]);f.window.openPlannerView(section);if(target)f.window.workspaceGoTo(target);}};
    f.window.PlannerFinanceWorkspace.open('helper');assert.deepEqual(calls,[['treasury',undefined]]);floating(f,'helper','salaryPaymentHelper');
    f.run('openPlannerView("savings52")');floating(f,'savings','unifiedSavingsHost');
    f.run('selectTreasuryPanel("expenses")');floating(f,'expenses','budgetExpenseForm');
    const legacyOfz=[...f.document.querySelectorAll('#treasury > .workspace-section-links button')].find(button=>button.textContent==='ОФЗ');legacyOfz.click();floating(f,'ofz','savingsOfzPanel');
    f.run('openPlannerView("work");workspaceGoTo("overview")');assert.equal(f.document.body.dataset.view,'work','generic Overview ID is not a Finance alias');
    f.run('workspaceGoTo("salaryAddForm")');assert.equal(f.document.body.dataset.view,'treasury');floating(f,'salary','salaryAddForm');
    unique(f);validate(f);
  }finally{f.close();}
});

test('native income, expense, utility and helper controls write only their original financial records',async()=>{
  const f=await fixture();try{
    f.run('cabinetPeriod="2026-12";salaryPeriod="2026-12";budgetPeriod="2026-12";dashboardPeriod="2026-12";utilityPeriod="2026-12";helperPaymentPeriod="2026-12";renderSalaryMonth();renderExpenseBudget();renderUtilities();renderSalaryPaymentHelper()');
    f.window.PlannerFinanceWorkspace.open('salary');f.document.getElementById('salaryNewName').value='Синтетический доход QA';submit(f,f.document.getElementById('salaryAddForm'));
    const row=[...f.document.querySelectorAll('#salaryRows tr')].find(row=>row.querySelector('input[aria-label="Название источника дохода"]').value==='Синтетический доход QA');assert.ok(row);const amount=row.querySelector('input[aria-label^="Доход от"]');amount.value='123,45';amount.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    assert.equal(f.state().salaryMonths['2026-12'].sources.find(item=>item.name==='Синтетический доход QA').amountCents,12345);
    f.window.PlannerFinanceWorkspace.open('expenses');f.document.getElementById('budgetExpenseDate').value='2026-12-08';f.document.getElementById('budgetExpenseAmount').value='10,25';submit(f,f.document.getElementById('budgetExpenseForm'));assert.equal(f.state().expenseBudgets['2026-12'].expenses.at(-1).amountCents,1025);
    f.window.PlannerFinanceWorkspace.open('utilities');const utility=f.document.getElementById('utilityAddForm');utility.elements.name.value='Проверочная услуга QA';submit(f,utility);const utilityRow=[...f.document.querySelectorAll('#utilityRows tr')].find(row=>row.querySelector('[data-utility-field="name"]').value==='Проверочная услуга QA');const utilityAmount=utilityRow.querySelector('[data-utility-field="amount"]');utilityAmount.value='22,50';change(f,utilityAmount);assert.equal(f.state().utilityMonths['2026-12'].at(-1).amount,2250);
    const transactions=f.state().treasury.transactions;f.window.PlannerFinanceWorkspace.open('helper');const paid=f.document.querySelector('#helperPaymentColumns input[type=checkbox]');paid.checked=true;change(f,paid);assert.ok(Object.values(f.state().salaryPaymentHelper['2026-12']).some(item=>item.checked));assert.deepEqual(f.state().treasury.transactions,transactions,'helper does not create financial transactions');unique(f);validate(f);
  }finally{f.close();}
});

test('utility navigation previews services without creating records; the first valid edit persists the native month',async()=>{
  const f=await fixture();try{
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;f.window.PlannerFinanceWorkspace.open('utilities');assert.ok(f.document.getElementById('utilityMonth').value);assert.equal(f.document.querySelectorAll('#utilityRows tr').length,8);
    click(f,'#utilityNext');click(f,'#utilityPrev');f.run('renderUtilities();renderAll()');assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
    const amount=f.document.querySelector('#utilityRows [data-utility-field="amount"]');amount.value='ошибка';change(f,amount);assert.deepEqual(f.state(),before,'invalid first input does not materialize a month');amount.value='123,45';change(f,amount);const period=f.document.getElementById('utilityMonth').value;assert.equal(f.state().utilityMonths[period][0].amount,12345);assert.equal(f.state().utilityMonths[period].length,8);
    click(f,'#utilityObjectAdd');const object=f.document.getElementById('utilityObjectForm');object.elements.name.value='Проверочный объект QA';submit(f,object);const id=f.state().utilityObjects.at(-1).id;assert.equal(f.document.getElementById('utilityObjectSelect').value,id);assert.deepEqual(f.state().utilityObjects.at(-1).months,{});
    const select=f.document.getElementById('utilityObjectSelect');select.value='';change(f,select);assert.equal(f.document.querySelector('#utilityRows [data-utility-field="amount"]').value,'123.45');validate(f);
  }finally{f.close();}
});

test('savings history, credit and OFZ edit and Undo use their original editors and update readonly cards',async()=>{
  const f=await fixture();try{
    f.window.PlannerFinanceWorkspace.open('savings');const add=f.document.getElementById('unifiedSavingsAdd');add.elements.name.value='Синтетический резерв QA';add.elements.deposit.value='50';submit(f,add);
    const row=[...f.document.querySelectorAll('#unifiedSavingsRows tr')].find(row=>row.querySelector('[data-savings-field="name"]').value==='Синтетический резерв QA');row.querySelector('[data-savings-history]').click();const history=f.document.getElementById('unifiedSavingsHistoryDialog');assert.equal(history.open,true);const entry=history.querySelector('[data-savings-entry]');entry.elements.amount.value='60';submit(f,entry);assert.equal(f.window.getUnifiedSavingsSummary().rows.find(row=>row.name==='Синтетический резерв QA').totalCents,6000);assert.match(f.document.getElementById('financeDashboard-savings').textContent,/Синтетический резерв QA/);click(f,'#unifiedSavingsHistoryClose');
    f.window.PlannerFinanceWorkspace.open('credit');floating(f,'credit','cabinetDebtAmountForm');f.document.getElementById('cabinetDebtAmount').value='1000';submit(f,f.document.getElementById('cabinetDebtAmountForm'));click(f,'#cabinetDebtClose');assert.equal(f.state().creditTracker.initialCents,100000);assert.match(f.document.getElementById('financeDashboard-credit').textContent,/1\s?000/);
    f.window.PlannerFinanceWorkspace.open('ofz');f.run('ofzYear=2026;renderOfzYear()');click(f,'#addOfz');f.document.getElementById('ofzCode').value='QA-262';f.document.getElementById('ofzQuantity').value='2';f.document.getElementById('ofzCoupon').value='20,25';f.document.querySelector('#ofzPaymentMonths input[value="5"]').checked=true;submit(f,f.document.getElementById('ofzForm'));assert.equal(f.state().ofzYears['2026'].holdings.at(-1).couponCents,2025);f.document.querySelector('#ofzBody button[aria-label^="Удалить выпуск"]').click();click(f,'#undoDelete');assert.equal(f.state().ofzYears['2026'].holdings.length,1);unique(f);validate(f);
  }finally{f.close();}
});

test('mobile financial editors use the shared modal fallback with a unique source and restore it on close',async()=>{
  const f=await fixture();try{
    f.window.PlannerFinanceWorkspace.open('salary');f.document.body.dataset.device='phone';f.window.PlannerFinanceWorkspace.open('ofz');const dialog=floating(f,'ofz','savingsOfzPanel');assert.equal(dialog.getAttribute('aria-modal'),'true');assert.equal(f.document.getElementById('overviewWindow-financeIncome').open,false);dialog.close();assert.equal(f.document.getElementById('treasury-ofz').parentElement.id,'financeWorkspaceSources');assert.deepEqual(f.state(),f.before);unique(f);validate(f);
  }finally{f.close();}
});

test('account changes close leases and native drafts without copying financial records across scopes',async()=>{
  const f=await fixture();try{
    const persistence=f.window.MagicPlannerPersistence;await persistence.switchAccount('finance-qa-a');f.window.PlannerFinanceWorkspace.open('savings');const add=f.document.getElementById('unifiedSavingsAdd');add.elements.name.value='Только аккаунт A QA';add.elements.deposit.value='12,50';submit(f,add);add.elements.name.value='Черновик аккаунта A';f.window.PlannerFinanceWorkspace.open('salary');f.document.getElementById('salaryNewName').value='Черновик источника A';
    await persistence.switchAccount('finance-qa-b');assert.equal(f.window.PlannerFinanceWorkspace.active(),'budget');assert.equal(add.elements.name.value,'');assert.equal(f.document.getElementById('salaryNewName').value,'');
    for(const target of ['savings','salary']){const d=Core.resolve(target);assert.equal(f.document.getElementById('overviewWindow-'+d.window).open,false);assert.equal(f.document.getElementById(d.source).parentElement.id,'financeWorkspaceSources');}
    assert.equal(f.window.getUnifiedSavingsSummary().rows.some(row=>row.name==='Только аккаунт A QA'),false);const before=f.state(),revision=persistence.getRecord().revision;f.window.PlannerFinanceWorkspace.open('savings');assert.deepEqual(f.state(),before);assert.equal(persistence.getRecord().revision,revision);
    await persistence.switchAccount('finance-qa-a');assert.equal(f.window.getUnifiedSavingsSummary().rows.find(row=>row.name==='Только аккаунт A QA').totalCents,1250);for(const [id,node]of f.sources)assert.equal(f.document.getElementById(id),node);unique(f);validate(f);
  }finally{f.close();}
});
