const test = require('node:test');
const assert = require('node:assert/strict');
const savings = require('../treasury-table.js');

const date = '2026-12-08';
const empty = () => ({treasury:{funds:[]},savings52:{pots:[],history:[],active:null,activeId:null}});
function legacyPot() {
  return {id:'pot-1',name:'Обучение',targetCents:10000,cells:[
    {number:1,amountCents:1500,done:true,paidDate:'2026-11-01'},
    {number:2,amountCents:2500,done:true,paidDate:'2026-12-01'},
    {number:3,amountCents:6000,done:false,paidDate:''}
  ],marks:[0,1],order:[2,1,0],cursor:1,pending:2};
}
test('money is parsed exactly in kopecks, with Russian separators and bounded precision', () => {
  assert.equal(savings.parseCents('1 234,56'),123456);
  assert.equal(savings.parseCents('0.01'),1);
  assert.equal(savings.parseCents('0,1'),10);
  assert.equal(savings.parseCents('-0,12',true),-12);
  for (const bad of ['', '-1','1e3','1.001','NaN','Infinity','1,000.00','10000000000000000000000']) assert.equal(savings.parseCents(bad),null,bad);
});
test('dates reject calendar rollovers and accept a leap day', () => {
  assert.equal(savings.validDate('2028-02-29'),true);
  for (const bad of ['2026-02-29','2026-02-31','2026-04-31','2026-13-01','2026-00-01','0001-01-01','2026-1-01']) assert.equal(savings.validDate(bad),false,bad);
});
test('new savings can start above their target without losing any money', () => {
  const model = empty();
  const result = savings.add(model,'Поездка','150,01','100',date);
  assert.equal(result.ok,true);
  const row = savings.getRows(model)[0];
  assert.equal(row.name,'Поездка');
  assert.equal(row.totalCents,15001);
  assert.equal(row.targetCents,10000);
  assert.equal(row.progress,100);
  assert.equal(row.entries.length,1);
});
test('decimal deposits do not accumulate floating point drift', () => {
  const model = empty();
  const {key} = savings.add(model,'Резерв','0','1',date);
  for (let count = 0;count < 100;count++) assert.equal(savings.update(model,key,'deposit','0,01',date).ok,true);
  assert.equal(savings.getRows(model)[0].totalCents,100);
  assert.equal(model.treasury.funds[0].current,1);
});
test('unified summary adopts old funds and active pots once, with archives retained', () => {
  const model = empty(), pot = legacyPot();
  model.treasury.funds.push({name:'Резерв',current:'5 000,10',target:10000});
  model.savings52.pots = [pot];
  model.savings52.active = JSON.parse(JSON.stringify(pot));
  model.savings52.history = [JSON.parse(JSON.stringify(pot)),{...legacyPot(),id:'archive-1'}];
  const summary = savings.getSummary(model);
  assert.equal(summary.rows.length,3);
  assert.equal(summary.total,508010);
  assert.equal(summary.rows.filter(row => row.archived).length,1);
});
test('depositing and correcting an old cell pot preserve every original cell and draw order', () => {
  const model = empty(), pot = legacyPot(), originalCells = JSON.stringify(pot.cells), originalOrder = JSON.stringify(pot.order);
  model.savings52.pots = [pot];
  assert.equal(savings.update(model,'savings52:pot-1','deposit','10,15',date).ok,true);
  assert.equal(savings.getRows(model)[0].totalCents,5015);
  assert.equal(savings.update(model,'savings52:pot-1','total','22,22',date).ok,true);
  assert.equal(savings.getRows(model)[0].totalCents,2222);
  assert.equal(JSON.stringify(pot.cells),originalCells);
  assert.equal(JSON.stringify(pot.order),originalOrder);
  assert.equal(pot.ledger[1].amountCents,-2793);
  assert.equal(pot.targetCents,10000);
});
test('changing a target or name never changes the balance', () => {
  const model = empty();
  const {key} = savings.add(model,'Резерв','100','200',date);
  assert.equal(savings.update(model,key,'target','50',date).ok,true);
  assert.equal(savings.update(model,key,'name','  Новая цель  ',date).ok,true);
  const row = savings.getRows(model)[0];
  assert.equal(row.totalCents,10000);
  assert.equal(row.name,'Новая цель');
  assert.equal(row.targetCents,5000);
  assert.equal(row.progress,100);
  const before = JSON.stringify(model);
  assert.equal(savings.update(model,key,'name',' ',date).ok,false);
  assert.equal(savings.update(model,key,'deposit','-1',date).ok,false);
  assert.equal(savings.update(model,key,'deposit','1','2026-02-31').ok,false);
  assert.equal(JSON.stringify(model),before);
});
test('editing and deleting a deposit adjusts the total and undo restores it exactly', () => {
  const model = empty();
  const {key} = savings.add(model,'Резерв','50','100',date);
  const entryId = model.treasury.funds[0].ledger[0].id;
  assert.equal(savings.changeEntry(model,key,entryId,{date:'2026-12-07',amount:'60,15'}).ok,true);
  assert.equal(savings.getRows(model)[0].totalCents,6015);
  const removed = savings.changeEntry(model,key,entryId,{},true);
  assert.equal(removed.ok,true);
  assert.equal(savings.getRows(model)[0].totalCents,0);
  removed.restore();
  assert.equal(savings.getRows(model)[0].totalCents,6015);
  assert.equal(model.treasury.funds[0].ledger[0].date,'2026-12-07');
});
test('deleting a historical deposit cannot turn the balance negative after a correction', () => {
  const model = empty();
  const {key} = savings.add(model,'Резерв','100','100',date);
  const entryId = model.treasury.funds[0].ledger[0].id;
  savings.update(model,key,'total','0',date);
  const before = JSON.stringify(model);
  assert.equal(savings.changeEntry(model,key,entryId,{},true).ok,false);
  assert.equal(JSON.stringify(model),before);
});
test('undo refuses a negative resulting balance after later edits and leaves both records and total intact', () => {
  const model = empty();
  const {key} = savings.add(model,'Резерв','100','100',date);
  savings.update(model,key,'total','50',date);
  const correctionId = model.treasury.funds[0].ledger[1].id;
  const removed = savings.changeEntry(model,key,correctionId,{},true);
  assert.equal(removed.ok,true);
  savings.update(model,key,'total','0',date);
  const before = JSON.stringify(model);
  assert.equal(removed.restore().ok,false);
  assert.equal(JSON.stringify(model),before);
  savings.update(model,key,'deposit','50',date);
  assert.equal(removed.restore().ok,true);
  assert.equal(savings.getRows(model)[0].totalCents,0);
});
test('deleting an active pot also removes stale duplicate aliases; undo restores progress', () => {
  const model = empty(), pot = legacyPot();
  model.savings52.pots = [pot];model.savings52.active = pot;model.savings52.activeId = pot.id;
  model.savings52.history = [JSON.parse(JSON.stringify(pot))];
  const action = savings.remove(model,'savings52:pot-1');
  assert.equal(action.ok,true);
  assert.equal(model.savings52.active,null);
  assert.equal(model.savings52.activeId,null);
  assert.equal(savings.getRows(model).length,0);
  action.restore();
  assert.equal(savings.getRows(model).length,1);
  assert.equal(model.savings52.activeId,'pot-1');
  assert.equal(savings.getRows(model)[0].totalCents,4000);
  assert.deepEqual(model.savings52.pots[0].marks,[0,1]);
});
test('undo of a row deletion preserves other rows and later edits', () => {
  const model = empty();
  const first = savings.add(model,'A','10','100',date);
  const second = savings.add(model,'B','20','100',date);
  const action = savings.remove(model,first.key);
  savings.update(model,second.key,'deposit','5',date);
  action.restore();
  assert.deepEqual(savings.getRows(model).map(row => [row.name,row.totalCents]),[['A',1000],['B',2500]]);
});
test('historical pot totals include only deposits up to the selected month', () => {
  const model = empty(), pot = legacyPot();
  model.savings52.pots = [pot];
  savings.update(model,'savings52:pot-1','deposit','10',date);
  assert.equal(savings.getSummary(model,'2026-11','2026-12').total,1500);
  assert.equal(savings.getSummary(model,'2026-12','2026-12').total,5000);
  assert.equal(savings.history(model,'savings52:pot-1').length,3);
});
test('latest saved deposit combines legacy cells and ledger, ignores balance corrections and respects dates', () => {
  const model = empty(), pot = legacyPot();
  model.savings52.pots = [pot];
  const key = 'savings52:pot-1';
  assert.deepEqual(savings.latestDeposit(model,key),{amountCents:2500,date:'2026-12-01'});
  savings.update(model,key,'deposit','10','2026-12-08');
  savings.update(model,key,'total','100','2026-12-09');
  savings.update(model,key,'deposit','99','2026-11-20');
  assert.deepEqual(savings.latestDeposit(model,key),{amountCents:1000,date:'2026-12-08'});
  assert.deepEqual(savings.getRows(model)[0].lastDeposit,{amountCents:1000,date:'2026-12-08'});
  assert.deepEqual(savings.latestDeposit(model,key,'2026-11','2026-12'),{amountCents:9900,date:'2026-11-20'});
  savings.update(model,key,'deposit','12','2026-12-08');
  assert.deepEqual(savings.latestDeposit(model,key),{amountCents:1200,date:'2026-12-08'},'last saved same-day deposit wins');
});
test('a balance without recorded deposits stays distinguishable from a deposit, while undated legacy marks retain their amount', () => {
  const model = empty();
  model.treasury.funds = [{id:'fund',name:'Резерв',current:100,target:200}];
  savings.update(model,'treasury:fund','total','120','2026-12-08');
  assert.equal(savings.latestDeposit(model,'treasury:fund'),null);
  model.savings52.pots = [{id:'old',name:'Прежняя',cells:[{number:1,amountCents:1000,done:true,paidDate:''}],targetCents:10000}];
  assert.deepEqual(savings.latestDeposit(model,'savings52:old'),{amountCents:1000,date:''});
});
