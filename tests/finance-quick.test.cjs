const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,submit}=require('./app-fixture.cjs');
const savings=require('../treasury-table.js');

test('balances without a goal and overfunded goals do not complete other goals',()=>{
  const model={treasury:{funds:[{id:'one',current:2000,target:10000},{id:'two',current:8000,target:0}]}};
  const before=JSON.stringify(model),data=savings.getSummary(model);
  assert.equal(data.total,1000000);
  assert.equal(data.activeTotal,1000000);
  assert.equal(data.progress,20);
  assert.equal(data.activeProgress,20);
  assert.equal(JSON.stringify(model),before);
  model.treasury.funds[0].target=0;
  assert.equal(savings.getSummary(model).activeProgress,null);
  model.treasury.funds=[{id:'one',current:20000,target:10000},{id:'two',current:0,target:10000}];
  model.savings52={history:[{id:'old',targetCents:500000,balanceAdjustmentCents:500000}]};
  const next=savings.getSummary(model);
  assert.equal(next.progress,60);assert.equal(next.activeProgress,50);assert.equal(next.activeTotal,2000000);
});

test('finance table precedes summary tiles, direct search and reads preserve records',async()=>{
  const f=await createApp();
  try{
    const w=f.window,d=f.document;
    f.run("state.treasury.funds=[{id:'qa',name:'Synthetic',current:20,target:100}];save();renderAll();PlannerFinanceWorkspace.open('budget')");
    const before=f.state(),revision=w.MagicPlannerPersistence.getRecord().revision;
    const budget=d.getElementById('treasury-budget'),host=d.getElementById('financeWorkspaceRoot');
    assert.equal(budget.nextElementSibling,host);
    assert.equal(d.getElementById('dashKpis').nextElementSibling.contains(d.getElementById('dashPlanTable')),true);
    const summaries=host.querySelectorAll('.finance-dashboard-summary');
    assert.equal(summaries.length,12);assert.ok([...summaries].every(e=>e.textContent.trim()));
    assert.ok(w.PlannerFinanceWorkspace.openSavings(w.getUnifiedSavingsSummary().activeRows[0].key));
    assert.equal(d.activeElement.tagName,'TR');
    assert.equal(w.PlannerFinanceWorkspace.openSavings('missing'),false);
    assert.equal(w.MagicPlannerPersistence.getRecord().revision,revision);assert.deepEqual(f.state(),before);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('Fact defaults to a new transaction, previews additions and corrections, supports cancel and undo',async()=>{
  const f=await createApp();
  try{
    f.run("state.expenseCategories=[{id:'other',name:'Other',planCents:0},{id:'food',name:'Food',planCents:30000}];state.expenseBudgets={'2026-12':{plans:{food:30000},expenses:[{id:'first',category:'food',amountCents:2000,date:'2026-12-01',note:'keep'}]}};save();renderAll();PlannerFinanceWorkspace.open('budget');PlannerQuarterlyBudget.selectMonth('2026-12')");
    const open=()=>{click(f,'[data-qb-category=food] [data-qb-cell=actual]');return f.document.getElementById('quarterBudgetExpenseForm');};
    const record=()=>f.state().expenseBudgets['2026-12'],initial=record();
    const type=(form,v)=>{form.elements.amount.value=v;form.elements.amount.dispatchEvent(new f.window.Event('input',{bubbles:true}));};
    let form=open();assert.equal(form.elements.category.value,'food');assert.equal(form.elements.amount.value,'');
    type(form,'5,45');assert.match(form.querySelector('output').textContent,/25,45/);
    form.elements.category.value='other';form.elements.category.dispatchEvent(new f.window.Event('change'));
    assert.equal(form.elements.amount.value,'5,45');
    form.elements.category.value='food';form.elements.category.dispatchEvent(new f.window.Event('change'));
    submit(f,form);
    assert.equal(record().expenses.length,2);assert.equal(record().expenses[1].amountCents,545);assert.equal(record().expenses[1].category,'food');
    assert.deepEqual(record().expenses[0],initial.expenses[0]);
    click(f,'#undoDelete');assert.deepEqual(record(),initial);
    form=open();click(f,'#quarterExpenseCorrect');type(form,'7,20');submit(f,form);
    assert.equal(record().quarterlyBudget.adjustments.food,-1280);assert.deepEqual(record().expenses,initial.expenses);
    click(f,'#undoDelete');assert.deepEqual(record(),initial);
    form=open();type(form,'400');click(f,'#quarterBudgetExpenseForm .qb-actions .ghost');
    assert.equal(f.document.getElementById('quarterBudgetExpenseArea').open,false);
    assert.deepEqual(record(),initial);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
