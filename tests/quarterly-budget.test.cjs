/* Magic Planner build: 40 */
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../quarterly-budget.js'),copy=C.copy;
const cats=[{id:'food',name:'Еда',group:'Быт',planCents:10000,extension:'keep'},{id:'travel',name:'Поездки',group:'Жизнь',planCents:20000},{id:'old',name:'Архив',group:'История',planCents:0,archived:true}];
function model(){return {expenseCategories:copy(cats),expenseBudgets:{'2026-10':{plans:{food:10000,travel:20000,old:300},expenses:[{id:'saved-expense',date:'2026-10-10',category:'food',amountCents:2500,note:'До изменений',extension:{keep:true}}],extension:'keep'}}};}

test('calendar quarters, bounds and missing-month previews are pure and never import defaults on read',()=>{
  assert.deepEqual(C.quarter('2026-12'),['2026-10','2026-11','2026-12']);assert.deepEqual(C.quarter('2027-01'),['2027-01','2027-02','2027-03']);assert.equal(C.shiftQuarter('2026-12',1),'2027-01');assert.equal(C.shiftQuarter('1900-01',-1),null);assert.equal(C.shiftQuarter('9998-12',1),null);
  const s=model(),before=copy(s),d=C.begin(s,'2026-12');assert.equal(d.records['2026-11'].plans.food,10000);assert.equal(d.records['2026-11'].expenses.length,0);assert.deepEqual(s,before);const legacy={expenseCategories:null,expenseBudgets:{}};C.begin(legacy,'2026-12',cats);assert.equal(legacy.expenseCategories,null);assert.deepEqual(legacy.expenseBudgets,{});
});

test('reconciliation schema is optional strict and bounded and rejects prototypes and malformed dates',()=>{
  C.validateState(model());for(const meta of [{version:2,adjustments:{}},{version:1,adjustments:{food:0},extra:true},{version:1,adjustments:{food:1.5}},{version:1,adjustments:{food:'1'}},{version:1,adjustments:{food:C.LIMIT+1}},{version:1,adjustments:JSON.parse('{"__proto__":1}')}]){const s=model();s.expenseBudgets['2026-10'].quarterlyBudget=meta;assert.throws(()=>C.validateState(s));}
  const s=model();s.expenseBudgets['2026-10'].quarterlyBudget={version:1,adjustments:{food:-2500}};C.validateState(s);s.expenseBudgets['2026-99']=s.expenseBudgets['2026-10'];assert.throws(()=>C.validateState(s));
});

test('money parsing never uses float cents and rejects negative expenses, overprecision and unsafe amounts',()=>{
  assert.equal(C.parseMoney('1 234,56'),123456);assert.equal(C.parseMoney('0.01'),1);assert.equal(C.parseMoney('-1,25',true),-125);for(const n of ['-1','1.001','1e3','NaN','',String(C.LIMIT)])assert.equal(C.parseMoney(n),null);
});

test('share redistribution preserves a fixed monthly total down to the last kopeck',()=>{
  const s=model(),d=C.begin(s,'2026-10'),total=C.totals(d,'2026-10').plan;C.setField(d,'2026-10','food','share','33,33');assert.equal(C.totals(d,'2026-10').plan,total);assert.equal(d.records['2026-10'].plans.food,10099);assert.equal(d.records['2026-10'].plans.travel+d.records['2026-10'].plans.old,20201);assert.deepEqual(s,model());
  const zero=C.begin({expenseCategories:cats.map(c=>({...c,planCents:0})),expenseBudgets:{}},'2026-12');assert.throws(()=>C.setField(zero,'2026-12','food','share','50'),/Сначала/);
});

test('plan, actual reconciliation and remaining edits follow one reversible model without rewriting expenses',()=>{
  const s=model(),d=C.begin(s,'2026-10'),ledger=copy(d.records['2026-10'].expenses);C.setField(d,'2026-10','food','actual','10');assert.equal(C.adjustment(d.records['2026-10'],'food'),-1500);C.setField(d,'2026-10','food','remaining','-5');assert.equal(d.records['2026-10'].plans.food,500);C.setField(d,'2026-10','food','plan','35,12');const row=C.totals(d,'2026-10').rows.find(r=>r.id==='food');assert.equal(row.actual,1000);assert.equal(row.remaining,2512);assert.deepEqual(d.records['2026-10'].expenses,ledger);const before=copy(d);assert.throws(()=>C.setField(d,'2026-10','food','remaining','-11'));assert.deepEqual(copy(d),before);
});

test('all-category save is atomic across three months and preserves canonical ledger array identity',()=>{
  const s=model(),d=C.begin(s,'2026-10'),expenses=s.expenseBudgets['2026-10'].expenses;d.categories[0].name='Продукты';d.categories[0].group='Дом';C.moveCategory(d,'travel',0);C.addCategory(d,'new','Новая','Группа');d.categories.find(c=>c.id==='old').archived=false;C.setField(d,'2026-10','food','actual','30');C.setField(d,'2026-11','food','plan','50');const action=C.commit(s,d);assert.equal(s.expenseBudgets['2026-10'].expenses,expenses);assert.equal(s.expenseBudgets['2026-10'].extension,'keep');assert.equal(s.expenseBudgets['2026-12'],undefined);assert.equal(s.expenseCategories[0].id,'travel');assert.equal(s.expenseCategories.find(c=>c.id==='food').extension,'keep');C.undo(s,action);assert.equal(s.expenseBudgets['2026-11'],undefined);assert.deepEqual(s,model());
});

test('stale ledger or category changes reject the entire Save without overwriting newer records',()=>{
  for(const later of [s=>s.expenseBudgets['2026-10'].expenses[0].amountCents=999,s=>s.expenseCategories[0].name='Из другого окна']){const s=model(),d=C.begin(s,'2026-10');C.setField(d,'2026-11','food','plan','99');later(s);const before=copy(s);assert.throws(()=>C.commit(s,d),/другом окне/);assert.deepEqual(s,before);}
});

test('Undo restores only changed plans and reconciliation and keeps later recorded expenses',()=>{
  const s=model(),d=C.begin(s,'2026-10');C.setField(d,'2026-10','food','actual','10');C.setField(d,'2026-11','food','plan','50');const action=C.commit(s,d),newExpense=C.addExpense(s,'2026-10',{date:'2026-10-20',category:'food',amount:'7',note:'Позже'},'later');C.addExpense(s,'2026-11',{date:'2026-11-02',category:'travel',amount:'4',note:''},'later-month');C.undo(s,action);assert.ok(s.expenseBudgets['2026-10'].expenses.some(e=>e.id===newExpense.id));assert.equal(C.adjustment(s.expenseBudgets['2026-10'],'food'),0);assert.equal(s.expenseBudgets['2026-11'].expenses.length,1);assert.equal(s.expenseBudgets['2026-11'].plans.food,10000);
});

test('Undo refuses changed fields and new-category history without partially restoring other fields',()=>{
  const s=model(),d=C.begin(s,'2026-10');C.setField(d,'2026-10','food','plan','80');C.setField(d,'2026-11','food','plan','90');const action=C.commit(s,d);s.expenseBudgets['2026-11'].plans.food=123;const before=copy(s);assert.throws(()=>C.undo(s,action),/уже изменился/);assert.deepEqual(s,before);
  const v=model(),edit=C.begin(v,'2026-10');C.addCategory(edit,'new','Новая');const added=C.commit(v,edit);C.addExpense(v,'2026-10',{date:'2026-10-10',category:'new',amount:'1',note:''},'uses-new');const snapshot=copy(v);assert.throws(()=>C.undo(v,added),/уже есть расходы/);assert.deepEqual(v,snapshot);
});

test('first explicit category save and its Undo preserve null legacy defaults without misclassifying old expenses as new',()=>{
  const s=model();s.expenseCategories=null;const before=copy(s),d=C.begin(s,'2026-10',cats);d.categories[0].name='Новое название';const action=C.commit(s,d,cats);C.undo(s,action);assert.deepEqual(s,before);
});

test('archiving retains the category ID, monthly plans and historical expenses and blocks only new expenses',()=>{
  const s=model(),d=C.begin(s,'2026-10');d.categories[0].archived=true;const original=copy(s.expenseBudgets);C.commit(s,d);assert.deepEqual(s.expenseBudgets,original);assert.equal(C.totals(C.begin(s,'2026-10'),'2026-10').rows.find(r=>r.id==='food').actual,2500);assert.throws(()=>C.addExpense(s,'2026-10',{date:'2026-10-20',category:'food',amount:'1',note:''},'blocked'));
});

test('inline positive expense enters exactly one canonical monthly ledger and Undo keeps other later expenses',()=>{
  const s=model(),before=copy(s.expenseBudgets['2026-10'].expenses),e=C.addExpense(s,'2026-10',{date:'2026-10-15',category:'food',amount:'0,01',note:'  Тест  '},'one');assert.equal(s.expenseBudgets['2026-10'].expenses.length,2);assert.deepEqual(s.expenseBudgets['2026-10'].expenses[0],before[0]);assert.equal(e.amountCents,1);assert.equal(e.note,'Тест');assert.throws(()=>C.addExpense(s,'2026-10',{date:'2026-02-30',category:'food',amount:'1',note:''},'bad'));C.addExpense(s,'2026-10',{date:'2026-10-16',category:'food',amount:'2',note:''},'two');C.undoExpense(s,'2026-10',e);assert.deepEqual(s.expenseBudgets['2026-10'].expenses.map(e=>e.id),['saved-expense','two']);
});

test('a later deletion of old expenses retains a signed reconciliation truthfully and can be reset explicitly',()=>{
  const s=model(),d=C.begin(s,'2026-10');C.setField(d,'2026-10','food','actual','10');C.commit(s,d);s.expenseBudgets['2026-10'].expenses=[];assert.equal(C.rowValues(s.expenseBudgets['2026-10'],s.expenseCategories[0]).actual,-1500);const reset=C.begin(s,'2026-10');C.setField(reset,'2026-10','food','actual','0');C.commit(s,reset);assert.equal(C.adjustment(s.expenseBudgets['2026-10'],'food'),0);assert.equal(s.expenseBudgets['2026-10'].expenses.length,0);
});

test('Undo never removes a new category used by a later plan or reconciliation in another month',()=>{
  for(const later of [s=>s.expenseBudgets['2027-01']={plans:{new:123},expenses:[]},s=>s.expenseBudgets['2027-01']={plans:{},expenses:[],quarterlyBudget:{version:1,adjustments:{new:123}}}]){const s=model(),d=C.begin(s,'2026-12');C.addCategory(d,'new','Новая');const action=C.commit(s,d);later(s);const before=copy(s);assert.throws(()=>C.undo(s,action),/другой план или сверка/);assert.deepEqual(s,before);}
});

test('sequential Undo restores reset reconciliation after a plan Undo has removed its empty metadata',()=>{
  const s=model();s.expenseBudgets['2026-10'].quarterlyBudget={version:1,adjustments:{food:500}};const before=copy(s),expenses=s.expenseBudgets['2026-10'].expenses;
  const reset=C.begin(s,'2026-10');C.setField(reset,'2026-10','food','actual','25');const resetAction=C.commit(s,reset);
  const plan=C.begin(s,'2026-10');C.setField(plan,'2026-10','food','plan','200');const planAction=C.commit(s,plan);
  C.undo(s,planAction);assert.equal(s.expenseBudgets['2026-10'].quarterlyBudget,undefined);C.undo(s,resetAction);
  assert.deepEqual(s,before);assert.equal(s.expenseBudgets['2026-10'].expenses,expenses);C.validateState(s);
});

test('one-month drafts ignore neighboring months and materialize only the selected month on an explicit edit',()=>{
  const s=model(),before=copy(s),d=C.beginMonth(s,'2026-12');assert.deepEqual(d.months,['2026-12']);assert.deepEqual(Object.keys(d.expected.records),['2026-12']);assert.deepEqual(s,before);C.setField(d,'2026-12','food','plan','42');s.expenseBudgets['2026-10'].expenses[0].note='Поздняя правка другого месяца';const old=copy(s.expenseBudgets['2026-10']);C.commit(s,d);assert.equal(s.expenseBudgets['2026-12'].plans.food,4200);assert.equal(s.expenseBudgets['2026-11'],undefined);assert.deepEqual(s.expenseBudgets['2026-10'],old);
});

test('month navigation is monthly and the automatic month uses the Moscow calendar at year boundaries',()=>{
  assert.equal(C.shiftMonth('2026-12',1),'2027-01');assert.equal(C.shiftMonth('2027-01',-1),'2026-12');assert.equal(C.shiftMonth('1900-01',-1),null);assert.equal(C.shiftMonth('9998-12',1),null);assert.equal(C.moscowMonth('2026-12-31T20:59:00Z'),'2026-12');assert.equal(C.moscowMonth('2026-12-31T21:00:00Z'),'2027-01');assert.throws(()=>C.beginMonth(model(),'2026-99'));
});
