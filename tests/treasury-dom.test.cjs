const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const source = fs.readFileSync(path.join(__dirname,'../treasury-table.js'),'utf8');
function app(model = {treasury:{funds:[]},savings52:{pots:[],history:[]}}) {
  const dom = new JSDOM('<section id="treasury"><article id="unifiedSavingsHost"></article></section>',{runScripts:'outside-only',url:'https://planner.test'});
  const {window} = dom;
  window.HTMLDialogElement.prototype.showModal = function() {this.open = true;};
  window.HTMLDialogElement.prototype.close = function() {this.open = false;};
  window.eval(`var state=${JSON.stringify(model)};var saves=0,renders=0,undoStack=[];
    function save(){saves++}function renderAll(){renders++;renderTreasuryTable()}
    function updateUndoBar(){}function refreshOpenCabinet(){}
    function localPlannerDate(){return '2026-12-08'}
    function budgetMoney(cents){return (cents/100).toFixed(2)+' ₽'}
    function esc(value=''){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  `);
  window.eval(source);
  window.initTreasuryTable();
  return {dom,window,document:window.document,submit:form=>form.dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})),change:input=>input.dispatchEvent(new window.Event('change',{bubbles:true}))};
}
test('table adds a saving, makes exact deposits, clears the submitted draft and updates the overview hook', () => {
  const {dom,window,document,submit} = app();
  const add = document.getElementById('unifiedSavingsAdd');
  add.elements.namedItem('name').value = 'Поездка';
  add.elements.namedItem('deposit').value = '0,10';
  add.elements.namedItem('target').value = '100';
  submit(add);
  assert.equal(document.querySelectorAll('#unifiedSavingsRows tr').length,1);
  const form = document.querySelector('[data-savings-deposit-form]');
  form.elements.namedItem('amount').value = '0,20';
  form.elements.namedItem('amount').dispatchEvent(new window.Event('input',{bubbles:true}));
  submit(form);
  assert.equal(window.getUnifiedSavingsSummary().total,30);
  assert.equal(document.querySelector('[data-savings-deposit]').value,'');
  assert.equal(document.querySelector('[data-savings-field="total"]').value,'0,30');
  assert.match(document.querySelector('.savings-latest-deposit').textContent,/Последний взнос: 0\.20 ₽ · 08\.12\.2026/);
  const draft=document.querySelector('[data-savings-deposit]');draft.value='999';draft.dispatchEvent(new window.Event('input',{bubbles:true}));
  assert.doesNotMatch(document.querySelector('.savings-latest-deposit').textContent,/999/,'unsaved input never becomes a recorded deposit');
  assert.equal(window.saves,2);
  assert.ok(window.renders >= 2);
  dom.window.close();
});
test('inline names and totals are editable; invalid values leave existing data intact and explain the error', () => {
  const {dom,window,document,submit,change} = app();
  const form = document.getElementById('unifiedSavingsAdd');
  form.elements.namedItem('name').value = 'Резерв';form.elements.namedItem('deposit').value = '50';submit(form);
  let total = document.querySelector('[data-savings-field="total"]');
  total.value = '60,12';change(total);
  assert.equal(window.getUnifiedSavingsSummary().total,6012);
  let name = document.querySelector('[data-savings-field="name"]');name.value = 'Подушка';change(name);
  assert.equal(window.getUnifiedSavingsSummary().rows[0].name,'Подушка');
  total = document.querySelector('[data-savings-field="total"]');total.value = '-1';change(total);
  assert.equal(window.getUnifiedSavingsSummary().total,6012);
  assert.match(document.getElementById('unifiedSavingsMessage').textContent,/неотрицательную/);
  assert.equal(document.querySelector('[data-savings-field="total"]').value,'60,12');
  dom.window.close();
});
test('archives use the same editable table under a separate disclosure and do not inflate active progress', () => {
  const archived = {id:'old',name:'Прошлая цель',targetCents:10000,cells:[{number:1,amountCents:10000,done:true,paidDate:'2026-11-01'}]};
  const {dom,window,document} = app({treasury:{funds:[{id:'current',name:'Резерв',current:25,target:100}]},savings52:{pots:[],history:[archived]}});
  assert.equal(document.querySelectorAll('#unifiedSavingsRows tr').length,1);
  assert.equal(document.querySelectorAll('#unifiedSavingsArchiveRows tr').length,1);
  assert.equal(document.getElementById('unifiedSavingsArchives').hidden,false);
  assert.equal(window.getUnifiedSavingsSummary().activeTotal,2500);
  assert.equal(window.getUnifiedSavingsSummary().activeProgress,25);
  assert.match(document.getElementById('unifiedSavingsTotal').textContent,/25\.00/);
  dom.window.close();
});
test('history edits update the balance, removal supports the app undo mechanism and rows can be deleted', () => {
  const {dom,window,document,submit} = app();
  const add = document.getElementById('unifiedSavingsAdd');add.elements.namedItem('name').value = 'Резерв';add.elements.namedItem('deposit').value = '50';submit(add);
  document.querySelector('[data-savings-history]').click();
  assert.equal(document.getElementById('unifiedSavingsHistoryDialog').open,true);
  let entry = document.querySelector('[data-savings-entry]');entry.elements.namedItem('amount').value = '60';submit(entry);
  assert.equal(window.getUnifiedSavingsSummary().total,6000);
  document.querySelector('[data-savings-entry-remove]').click();
  assert.equal(window.getUnifiedSavingsSummary().total,0);
  window.undoStack.pop().restore();
  assert.equal(window.getUnifiedSavingsSummary().total,6000);
  document.getElementById('unifiedSavingsHistoryClose').click();
  document.querySelector('[data-savings-remove]').click();
  assert.equal(window.getUnifiedSavingsSummary().rows.length,0);
  window.undoStack.pop().restore();
  assert.equal(window.getUnifiedSavingsSummary().total,6000);
  dom.window.close();
});
test('switching accounts discards contribution drafts and history edits even when both accounts use the same record key', () => {
  const first = {treasury:{funds:[{id:'same',name:'Аккаунт A',current:50,target:100,ledger:[{id:'entry-A',date:'2026-12-08',amountCents:5000,type:'deposit'}]}]},savings52:{pots:[],history:[]}};
  const {dom,window,document} = app(first);
  let deposit=document.querySelector('[data-savings-deposit]');deposit.value='333';deposit.dispatchEvent(new window.Event('input',{bubbles:true}));
  window.renderTreasuryTable();
  document.querySelector('[data-savings-history]').click();
  document.querySelector('[data-savings-entry] input[name="amount"]').value='999';
  document.getElementById('unifiedSavingsAdd').elements.namedItem('name').value='Незаконченная запись A';
  document.getElementById('unifiedSavingsDate').value='2026-01-01';
  window.state={treasury:{funds:[{id:'same',name:'Аккаунт B',current:25,target:200,ledger:[{id:'entry-B',date:'2026-12-07',amountCents:2500,type:'deposit'}]}]},savings52:{pots:[],history:[]}};
  // Account state replacement can render once before the scope-change event.
  window.renderTreasuryTable();
  document.dispatchEvent(new window.CustomEvent('planner:scope-change',{bubbles:true,detail:{previousScope:'user:A',scope:'user:B'}}));
  assert.equal(document.querySelector('[data-savings-deposit]').value,'');
  assert.equal(document.getElementById('unifiedSavingsAdd').elements.namedItem('name').value,'');
  assert.equal(document.getElementById('unifiedSavingsDate').value,'2026-12-08');
  assert.equal(document.getElementById('unifiedSavingsHistoryDialog').open,false);
  assert.equal(document.getElementById('unifiedSavingsHistoryContent').children.length,0);
  assert.equal(window.getUnifiedSavingsSummary().activeTotal,2500);
  assert.equal(window.saves,0,'scope cleanup does not write or transfer planner data');
  window.renderTreasuryTable();
  assert.equal(document.querySelector('[data-savings-deposit]').value,'','draft cache remains empty on subsequent renders');
  document.querySelector('[data-savings-history]').click();
  assert.match(document.getElementById('unifiedSavingsHistoryTitle').textContent,/Аккаунт B/);
  assert.equal(document.querySelector('[data-savings-entry] input[name="amount"]').value,'25');
  assert.doesNotMatch(document.getElementById('unifiedSavingsHistoryContent').textContent,/Аккаунт A|999/);
  dom.window.close();
});
