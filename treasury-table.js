/* Magic Planner build: 60 */
/* A single editable savings register, backed by the existing pots and funds. */
const TreasurySavingsCore = (() => {
  const limit = 100000000000000;
  const id = () => typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'saving-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const copy = value => JSON.parse(JSON.stringify(value));
  function parseCents(value, signed = false) {
    const text = String(value ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
    if (!(signed ? /^[+-]?\d+(?:\.\d{1,2})?$/ : /^\d+(?:\.\d{1,2})?$/).test(text)) return null;
    const negative = text.startsWith('-');
    const [whole, fraction = ''] = text.replace(/^[+-]/, '').split('.');
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    return Number.isSafeInteger(cents) && cents <= limit ? (negative ? -cents : cents) : null;
  }
  function validDate(value) {
    if (!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(String(value))) return false;
    const [year, month, day] = value.split('-').map(Number);
    if (year < 1900 || year > 9998) return false;
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }
  const int = value => Number.isSafeInteger(value) ? value : 0;
  const ledger = source => Array.isArray(source?.ledger) ? source.ledger.filter(entry => entry && typeof entry === 'object') : [];
  const rowsFrom = model => {
    const rows = [];
    const seen = new Set();
    for (const [index, fund] of (model.treasury?.funds || []).entries()) {
      if (!fund || typeof fund !== 'object') continue;
      const sourceId = fund.id || 'legacy-' + index;
      const key = 'treasury:' + sourceId;
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({key, sourceId, source:'treasury', item:fund, index, archived:false});
    }
    const savings = model.savings52 || {};
    const pots = Array.isArray(savings.pots) ? savings.pots : [];
    const active = savings.active && !pots.some(pot => pot && pot.id === savings.active.id) ? [savings.active] : [];
    for (const [source, list] of [['pots', [...pots, ...active]], ['history', savings.history || []]]) {
      for (const [index, pot] of list.entries()) {
        if (!pot || typeof pot !== 'object') continue;
        const sourceId = pot.id || 'legacy-pot-' + source + '-' + index;
        const key = 'savings52:' + sourceId;
        if (seen.has(key)) continue;
        seen.add(key);
        rows.push({key, sourceId, source:'savings52', item:pot, index, archived:source === 'history'});
      }
    }
    return rows;
  };
  function balance(row, period, currentPeriod) {
    if (row.source === 'treasury') return parseCents(row.item.current || 0) ?? 0;
    const before = date => !period || (validDate(date) ? date.slice(0,7) <= period : period === currentPeriod);
    const legacy = (row.item.cells || []).reduce((sum, cell) => sum + (cell?.done && before(cell.paidDate) ? Math.max(0,int(cell.amountCents)) : 0), 0);
    return legacy + ledger(row.item).reduce((sum, entry) => sum + (before(entry.date) ? int(entry.amountCents) : 0), 0) + int(row.item.balanceAdjustmentCents);
  }
  function latestDepositFor(row, period, currentPeriod) {
    const candidates = [];
    const cells = row.source === 'savings52' ? row.item.cells || [] : [];
    const marks = Array.isArray(row.item.marks) ? row.item.marks : [];
    cells.forEach((cell,index) => {
      if (!cell?.done || int(cell.amountCents) <= 0) return;
      candidates.push({amountCents:cell.amountCents,date:validDate(cell.paidDate) ? cell.paidDate : '',order:marks.lastIndexOf(index) >= 0 ? marks.lastIndexOf(index) : index});
    });
    ledger(row.item).forEach((entry,index) => {
      if (entry.type !== 'deposit' || int(entry.amountCents) <= 0) return;
      candidates.push({amountCents:entry.amountCents,date:validDate(entry.date) ? entry.date : '',order:Math.max(cells.length,marks.length) + index});
    });
    const latest = candidates.filter(entry => !period || (entry.date ? entry.date.slice(0,7) <= period : period === currentPeriod)).reduce((last,entry) => !last || entry.date > last.date || entry.date === last.date && entry.order > last.order ? entry : last,null);
    return latest ? {amountCents:latest.amountCents,date:latest.date} : null;
  }
  function latestDeposit(model,key,period,currentPeriod) {
    const row = find(model,key);
    return row ? latestDepositFor(row,period,currentPeriod) : null;
  }
  function getRows(model, period, currentPeriod) {
    return rowsFrom(model).map(row => {
      const totalCents = balance(row, period, currentPeriod);
      const targetCents = row.source === 'treasury' ? (parseCents(row.item.target || 0) ?? 0) : Math.max(0,int(row.item.targetCents));
      return {key:row.key, sourceId:row.sourceId, source:row.source, archived:row.archived,
        name:String(row.item.name || 'Копилка'), totalCents, targetCents,
        progress:targetCents > 0 ? Math.max(0, Math.min(100,totalCents / targetCents * 100)) : null,
        dateBasis:row.source === 'treasury' ? 'current' : 'period',
        entries:ledger(row.item).map(copy), legacyCount:(row.item.cells || []).filter(cell => cell?.done).length,
        lastDeposit:latestDepositFor(row,period,currentPeriod)};
    });
  }
  function getSummary(model, period, currentPeriod) {
    const rows = getRows(model, period, currentPeriod);
    const total = rows.reduce((sum,row) => sum + row.totalCents,0);
    const target = rows.reduce((sum,row) => sum + row.targetCents,0);
    const activeRows = rows.filter(row => !row.archived);
    const activeTotal = activeRows.reduce((sum,row) => sum + row.totalCents,0);
    const activeTarget = activeRows.reduce((sum,row) => sum + row.targetCents,0);
    // Balances stay intact. Only the funded part of each goal contributes to readiness.
    const funded = list => list.reduce((sum,row) => sum + (row.targetCents > 0 ? Math.max(0,Math.min(row.totalCents,row.targetCents)) : 0),0);
    return {rows, total, target, progress:target ? funded(rows) * 100 / target : null,
      activeRows,activeTotal,activeTarget,activeProgress:activeTarget ? funded(activeRows) * 100 / activeTarget : null};
  }
  function find(model, key) { return rowsFrom(model).find(row => row.key === key); }
  function addEntry(row, amountCents, date, type, note) {
    if (!Array.isArray(row.item.ledger)) row.item.ledger = [];
    const entry = {id:id(),date,amountCents,type};
    if (note) entry.note = note;
    row.item.ledger.push(entry);
    if (row.source === 'treasury') row.item.current = (balance(row) + amountCents) / 100;
    return entry;
  }
  function error(message) { return {ok:false,message}; }
  function update(model, key, field, value, date) {
    const row = find(model,key);
    if (!row) return error('Накопление уже удалено. Обнови таблицу.');
    if (field === 'name') {
      const name = String(value || '').trim().slice(0,100);
      if (!name) return error('Укажи название накопления.');
      row.item.name = name;
      return {ok:true};
    }
    const cents = parseCents(value);
    if (cents === null) return error('Введи неотрицательную сумму с точностью до копейки.');
    if (field === 'target') {
      if (row.source === 'treasury') row.item.target = cents / 100;
      else row.item.targetCents = cents;
      return {ok:true};
    }
    if (field !== 'total' && field !== 'deposit') return error('Неизвестное поле.');
    if (!validDate(date)) return error('Укажи существующую дату внесения.');
    const current = balance(row);
    const amount = field === 'total' ? cents - current : cents;
    if (field === 'deposit' && amount <= 0) return error('Сумма внесения должна быть больше нуля.');
    if (!Number.isSafeInteger(current + amount) || current + amount > limit || current + amount < 0) return error('Общая сумма выходит за допустимые пределы.');
    if (amount) addEntry(row,amount,date,field === 'total' ? 'adjustment' : 'deposit',field === 'total' ? 'Изменение общей суммы' : '');
    return {ok:true};
  }
  function add(model, name, deposit, target, date) {
    const title = String(name || '').trim().slice(0,100);
    const initial = parseCents(deposit || '0'), goal = parseCents(target || '0');
    if (!title) return error('Укажи название накопления.');
    if (initial === null || goal === null) return error('Проверь суммы: нужны неотрицательные числа с точностью до копейки.');
    if (!validDate(date)) return error('Укажи существующую дату внесения.');
    if (!model.treasury) model.treasury = {};
    if (!Array.isArray(model.treasury.funds)) model.treasury.funds = [];
    const fund = {id:id(),name:title,goal:'',current:0,target:goal / 100,image:'',ledger:[]};
    model.treasury.funds.push(fund);
    const key = 'treasury:' + fund.id;
    if (initial) addEntry(find(model,key),initial,date,'deposit','Первый взнос');
    return {ok:true,key};
  }
  function remove(model, key) {
    const row = find(model,key);
    if (!row) return error('Накопление уже удалено.');
    const removed = [];
    const match = item => item && (item === row.item || (item.id && item.id === row.sourceId));
    const lists = row.source === 'treasury' ? [['funds',model.treasury.funds]] : [['pots',model.savings52.pots || []],['history',model.savings52.history || []]];
    for (const [name,list] of lists) {
      for (let index = list.length - 1;index >= 0;index--) if (match(list[index])) removed.push({name,index,item:list.splice(index,1)[0]});
    }
    const oldActiveId = model.savings52?.activeId;
    if (row.source === 'savings52' && match(model.savings52.active)) {
      if (!removed.some(entry => entry.item === model.savings52.active)) removed.push({name:'pots',index:0,item:model.savings52.active});
      model.savings52.active = model.savings52.pots?.[0] || null;
      model.savings52.activeId = model.savings52.active?.id || null;
    }
    return {ok:true, restore() {
      for (const entry of [...removed].sort((a,b) => a.index - b.index)) {
        const owner = entry.name === 'funds' ? model.treasury : model.savings52;
        if (!Array.isArray(owner[entry.name])) owner[entry.name] = [];
        if (!owner[entry.name].some(item => match(item))) owner[entry.name].splice(Math.min(entry.index,owner[entry.name].length),0,entry.item);
      }
      if (row.source === 'savings52' && oldActiveId === row.sourceId) {model.savings52.activeId = row.sourceId;model.savings52.active = row.item;}
    }};
  }
  function changeEntry(model,key,entryId,values,removeEntry = false) {
    const row = find(model,key);
    const entries = row && ledger(row.item);
    const entry = entries?.find(item => item.id === entryId);
    if (!entry) return error('Взнос уже изменён или удалён. Обнови историю.');
    const amount = removeEntry ? 0 : parseCents(values.amount,entry.type === 'adjustment');
    if (amount === null || (!removeEntry && entry.type !== 'adjustment' && amount <= 0)) return error('Проверь сумму взноса.');
    if (!removeEntry && !validDate(values.date)) return error('Укажи существующую дату.');
    const delta = amount - int(entry.amountCents), total = balance(row) + delta;
    if (!Number.isSafeInteger(total) || total < 0 || total > limit) return error('После изменения общая сумма должна оставаться неотрицательной.');
    const original = copy(entry), index = row.item.ledger.indexOf(entry);
    if (row.source === 'treasury') row.item.current = total / 100;
    if (removeEntry) row.item.ledger.splice(index,1);
    else {entry.amountCents = amount;entry.date = values.date;}
    return {ok:true, restore() {
      const restoredTotal = balance(row) - delta;
      if (!Number.isSafeInteger(restoredTotal) || restoredTotal < 0 || restoredTotal > limit) return error('Баланс уже изменён. Отмена этой записи сделает его недопустимым. Сначала скорректируй общую сумму.');
      if (row.source === 'treasury') row.item.current = restoredTotal / 100;
      if (removeEntry) row.item.ledger.splice(Math.min(index,row.item.ledger.length),0,original);
      else Object.assign(entry,original);
      return {ok:true};
    }};
  }
  function history(model,key) {
    const row = find(model,key);
    if (!row) return [];
    const legacy = row.source === 'savings52' ? (row.item.cells || []).filter(cell => cell?.done).map(cell => ({id:'cell-' + cell.number,date:validDate(cell.paidDate) ? cell.paidDate : '',amountCents:int(cell.amountCents),type:'legacy',note:'Прежняя копилка · ячейка ' + cell.number})) : [];
    return [...legacy,...ledger(row.item).map(copy)].sort((a,b) => String(b.date).localeCompare(String(a.date)));
  }
  return {parseCents,validDate,getRows,getSummary,add,update,remove,changeEntry,history,latestDeposit,limit};
})();

if (typeof module !== 'undefined' && module.exports) module.exports = TreasurySavingsCore;

let treasuryTableReady = false;
let treasuryHistoryKey = null;
const treasuryDepositDrafts = new Map();
function treasuryTableDate() { return typeof localPlannerDate === 'function' ? localPlannerDate() : new Date().toISOString().slice(0,10); }
function treasuryInputMoney(cents) { return (cents / 100).toFixed(2).replace(/\.00$/, '').replace('.', ','); }
function getUnifiedSavingsSummary(period) { return TreasurySavingsCore.getSummary(state,period,treasuryTableDate().slice(0,7)); }
function treasuryTableMessage(text) {
  const message = document.getElementById('unifiedSavingsMessage');
  if (message) message.textContent = text;
}
function treasuryTableChanged(message,undoAction) {
  if (undoAction && typeof undoStack !== 'undefined') {
    undoStack.push({label:message,restore:() => {
      const result = undoAction();
      if (result?.ok === false) {treasuryTableMessage(result.message);return result;}
      renderAll();renderTreasuryTable();return result;
    }});
    if (undoStack.length > 20) undoStack.shift();
    updateUndoBar();
  }
  save();
  if (typeof renderAll === 'function') renderAll();
  renderTreasuryTable();
  if (typeof refreshOpenCabinet === 'function') refreshOpenCabinet();
  treasuryTableMessage(message);
  document.dispatchEvent(new CustomEvent('planner:savings-change'));
}
function initTreasuryTable() {
  if (treasuryTableReady) {renderTreasuryTable();return;}
  const treasury = document.getElementById('treasury');
  if (!treasury) return;
  if (typeof ensureTreasuryFundIds === 'function') ensureTreasuryFundIds();
  if (typeof ensureSavings52 === 'function') ensureSavings52();
  let host = document.getElementById('unifiedSavingsHost');
  if (!host) {host = document.createElement('article');host.id = 'unifiedSavingsHost';treasury.append(host);}
  host.classList.add('card','unified-savings');
  host.innerHTML = `<div class="row-between unified-savings-heading"><div><h2>Мои накопления</h2><p class="small">Все копилки в одной таблице. Взнос прибавляется к общей сумме; название, баланс и цель можно менять прямо здесь.</p></div><strong id="unifiedSavingsTotal"></strong></div>
    <div class="unified-savings-tools"><label>Дата внесения<input id="unifiedSavingsDate" type="date" min="1900-01-01" max="9998-12-31" required></label><span class="small">Суммы указаны в рублях. Корректировка общей суммы сохраняется в истории.</span></div>
    <p id="unifiedSavingsMessage" class="small unified-savings-message" role="status" aria-live="polite"></p>
    <div class="unified-savings-scroll" role="region" aria-label="Таблица накоплений" tabindex="0"><table class="unified-savings-table"><thead><tr><th scope="col">Название</th><th scope="col">Сумма внесения, ₽</th><th scope="col">Общая сумма, ₽</th><th scope="col">Цель, ₽</th><th scope="col">Готовность</th><th scope="col"><span class="sr-only">Действия</span></th></tr></thead><tbody id="unifiedSavingsRows"></tbody></table></div>
    <p id="unifiedSavingsEmpty" class="small" hidden>Добавь первое накопление: резерв, поездку, обучение или другую цель.</p>
    <details id="unifiedSavingsArchives" class="unified-savings-archives" hidden><summary>Архивные накопления <span id="unifiedSavingsArchiveCount"></span></summary><div id="unifiedSavingsArchiveTable"></div></details>
    <form id="unifiedSavingsAdd" class="unified-savings-add"><label>Новое накопление<input name="name" maxlength="100" placeholder="Название" required></label><label>Первый взнос, ₽<input name="deposit" inputmode="decimal" value="0" required></label><label>Цель, ₽<input name="target" inputmode="decimal" value="0" required></label><button class="btn" type="submit">+ Накопление</button></form>
    <dialog id="unifiedSavingsHistoryDialog" class="week-dialog unified-savings-history"><div class="row-between"><h2 id="unifiedSavingsHistoryTitle">История накопления</h2><button class="btn ghost" id="unifiedSavingsHistoryClose" type="button" aria-label="Закрыть историю">×</button></div><p id="unifiedSavingsHistoryMessage" role="status" aria-live="polite" class="small"></p><div id="unifiedSavingsHistoryContent"></div></dialog>`;
  const archiveTable = host.querySelector('.unified-savings-scroll').cloneNode(true);
  archiveTable.setAttribute('aria-label','Архивные накопления');
  archiveTable.querySelector('tbody').id = 'unifiedSavingsArchiveRows';
  document.getElementById('unifiedSavingsArchiveTable').append(archiveTable);
  document.getElementById('unifiedSavingsDate').value = treasuryTableDate();
  host.addEventListener('change',event => {
    const input = event.target.closest('[data-savings-field]');
    if (!input) return;
    const result = TreasurySavingsCore.update(state,input.dataset.savingsKey,input.dataset.savingsField,input.value,document.getElementById('unifiedSavingsDate').value);
    if (!result.ok) {renderTreasuryTable();treasuryTableMessage(result.message);return;}
    treasuryTableChanged('Накопление сохранено');
  });
  host.addEventListener('input',event => {
    if (event.target.matches('[data-savings-deposit]')) treasuryDepositDrafts.set(event.target.dataset.savingsDeposit,event.target.value);
  });
  host.addEventListener('submit',event => {
    const form = event.target;
    if (form.id === 'unifiedSavingsAdd') {
      event.preventDefault();
      const result = TreasurySavingsCore.add(state,form.elements.name.value,form.elements.deposit.value,form.elements.target.value,document.getElementById('unifiedSavingsDate').value);
      if (!result.ok) return treasuryTableMessage(result.message);
      form.reset();
      treasuryTableChanged('Накопление добавлено');
    } else if (form.dataset.savingsDepositForm) {
      event.preventDefault();
      const key = form.dataset.savingsDepositForm;
      const result = TreasurySavingsCore.update(state,key,'deposit',form.elements.amount.value,document.getElementById('unifiedSavingsDate').value);
      if (!result.ok) return treasuryTableMessage(result.message);
      form.elements.amount.value = '';
      treasuryDepositDrafts.delete(key);
      treasuryTableChanged('Взнос внесён');
    } else if (form.dataset.savingsEntry) {
      event.preventDefault();
      const result = TreasurySavingsCore.changeEntry(state,treasuryHistoryKey,form.dataset.savingsEntry,{date:form.elements.date.value,amount:form.elements.amount.value});
      if (!result.ok) return document.getElementById('unifiedSavingsHistoryMessage').textContent = result.message;
      treasuryTableChanged('Запись истории сохранена');renderTreasurySavingsHistory();
    }
  });
  host.addEventListener('click',event => {
    const remove = event.target.closest('[data-savings-remove]');
    if (remove) {
      const result = TreasurySavingsCore.remove(state,remove.dataset.savingsRemove);
      if (result.ok) treasuryTableChanged('Накопление удалено',result.restore);
      return;
    }
    const history = event.target.closest('[data-savings-history]');
    if (history) {treasuryHistoryKey = history.dataset.savingsHistory;renderTreasurySavingsHistory();document.getElementById('unifiedSavingsHistoryDialog').showModal();return;}
    const entryRemove = event.target.closest('[data-savings-entry-remove]');
    if (entryRemove) {
      const result = TreasurySavingsCore.changeEntry(state,treasuryHistoryKey,entryRemove.dataset.savingsEntryRemove,{},true);
      if (!result.ok) return document.getElementById('unifiedSavingsHistoryMessage').textContent = result.message;
      treasuryTableChanged('Запись истории удалена',result.restore);renderTreasurySavingsHistory();
    }
  });
  document.getElementById('unifiedSavingsHistoryClose').onclick = () => document.getElementById('unifiedSavingsHistoryDialog').close();
  document.addEventListener('planner:scope-change',() => {
    treasuryDepositDrafts.clear();
    treasuryHistoryKey = null;
    // The next render normally captures in-progress DOM values. Clear those
    // first so an identical record ID in another account cannot inherit them.
    host.querySelectorAll('[data-savings-deposit]').forEach(input => {input.value = '';});
    document.getElementById('unifiedSavingsAdd').reset();
    document.getElementById('unifiedSavingsDate').value = treasuryTableDate();
    const historyDialog = document.getElementById('unifiedSavingsHistoryDialog');
    if (historyDialog.open) historyDialog.close();
    document.getElementById('unifiedSavingsHistoryContent').replaceChildren();
    document.getElementById('unifiedSavingsHistoryTitle').textContent = 'История накопления';
    document.getElementById('unifiedSavingsHistoryMessage').textContent = '';
    treasuryTableMessage('');
    if (treasuryTableReady) renderTreasuryTable();
  });
  treasuryTableReady = true;
  renderTreasuryTable();
}
function renderTreasuryTable() {
  const body = document.getElementById('unifiedSavingsRows');
  if (!body) return;
  const host = document.getElementById('unifiedSavingsHost');
  const active = document.activeElement;
  const focusKey = active?.dataset.savingsKey || active?.dataset.savingsDeposit;
  const focusField = active?.dataset.savingsField || (active?.hasAttribute('data-savings-deposit') ? 'deposit' : '');
  host.querySelectorAll('[data-savings-deposit]').forEach(input => treasuryDepositDrafts.set(input.dataset.savingsDeposit,input.value));
  const summary = getUnifiedSavingsSummary();
  document.getElementById('unifiedSavingsTotal').textContent = budgetMoney(summary.activeTotal) + ' накоплено';
  document.getElementById('unifiedSavingsEmpty').hidden = !!summary.activeRows.length;
  const archived = summary.rows.filter(row => row.archived);
  document.getElementById('unifiedSavingsArchives').hidden = !archived.length;
  document.getElementById('unifiedSavingsArchiveCount').textContent = '(' + archived.length + ')';
  const markup = rows => rows.map(row => `<tr data-savings-row="${esc(row.key)}"><td data-label="Название"><input data-savings-key="${esc(row.key)}" data-savings-field="name" value="${esc(row.name)}" maxlength="100" aria-label="Название: ${esc(row.name)}">${row.archived ? '<span class="small savings-archive-label">Прежний архив</span>' : ''}</td>
    <td data-label="Сумма внесения"><form data-savings-deposit-form="${esc(row.key)}" class="unified-savings-deposit"><input name="amount" data-savings-deposit="${esc(row.key)}" inputmode="decimal" value="${esc(treasuryDepositDrafts.get(row.key) || '')}" placeholder="0" aria-label="Сумма внесения: ${esc(row.name)}" required><button class="btn secondary" type="submit">Внести</button></form><p class="small savings-latest-deposit" data-print-keep>${row.lastDeposit ? 'Последний взнос: ' + budgetMoney(row.lastDeposit.amountCents) + (row.lastDeposit.date ? ' · ' + row.lastDeposit.date.split('-').reverse().join('.') : ' · дата не указана') : 'Пока без взносов'}</p></td>
    <td data-label="Общая сумма"><input data-savings-key="${esc(row.key)}" data-savings-field="total" inputmode="decimal" value="${treasuryInputMoney(row.totalCents)}" aria-label="Общая сумма: ${esc(row.name)}"></td>
    <td data-label="Цель"><input data-savings-key="${esc(row.key)}" data-savings-field="target" inputmode="decimal" value="${treasuryInputMoney(row.targetCents)}" aria-label="Цель: ${esc(row.name)}"></td>
    <td data-label="Готовность"><div class="unified-savings-progress">${row.progress === null ? '<span class="small">Цель не задана</span>' : `<progress max="100" value="${row.progress}" aria-label="Готовность: ${esc(row.name)}"></progress><span>${Math.floor(row.progress)}%</span>`}</div></td>
    <td class="unified-savings-actions"><button class="btn ghost" type="button" data-savings-history="${esc(row.key)}" aria-label="История: ${esc(row.name)}">История</button><button class="btn ghost savings-delete" type="button" data-savings-remove="${esc(row.key)}" aria-label="Удалить: ${esc(row.name)}">Удалить</button></td></tr>`).join('');
  body.innerHTML = markup(summary.activeRows);
  document.getElementById('unifiedSavingsArchiveRows').innerHTML = markup(archived);
  if (focusKey && focusField) {
    const field = [...host.querySelectorAll('input')].find(input => focusField === 'deposit' ? input.dataset.savingsDeposit === focusKey : input.dataset.savingsKey === focusKey && input.dataset.savingsField === focusField);
    field?.focus({preventScroll:true});
  }
}
function renderTreasurySavingsHistory() {
  const row = getUnifiedSavingsSummary().rows.find(row => row.key === treasuryHistoryKey);
  const title = document.getElementById('unifiedSavingsHistoryTitle');
  const content = document.getElementById('unifiedSavingsHistoryContent');
  if (!content) return;
  title.textContent = row ? row.name + ' · история' : 'Накопление удалено';
  document.getElementById('unifiedSavingsHistoryMessage').textContent = '';
  if (!row) {content.innerHTML = '<p class="small">Воспользуйся отменой удаления, чтобы вернуть накопление.</p>';return;}
  const entries = TreasurySavingsCore.history(state,treasuryHistoryKey);
  const ledgerTotal = row.entries.reduce((sum,entry) => sum + (Number.isSafeInteger(entry.amountCents) ? entry.amountCents : 0),0);
  const opening = row.source === 'treasury' ? row.totalCents - ledgerTotal : 0;
  content.innerHTML = (opening ? '<p class="small">Баланс до начала истории: ' + budgetMoney(opening) + '.</p>' : '') + (entries.length ? entries.map(entry => entry.type === 'legacy' ? `<div class="unified-savings-history-legacy"><span>${esc(entry.date || 'Дата не указана')} · ${esc(entry.note)}</span><strong>${budgetMoney(entry.amountCents)}</strong></div>` : `<form class="unified-savings-history-entry" data-savings-entry="${esc(entry.id)}"><label>Дата<input name="date" type="date" min="1900-01-01" max="9998-12-31" value="${esc(entry.date)}" required></label><label>${entry.type === 'adjustment' ? 'Корректировка, ₽' : 'Взнос, ₽'}<input name="amount" inputmode="decimal" value="${treasuryInputMoney(entry.amountCents)}" required></label><button class="btn secondary" type="submit">Сохранить</button><button class="btn ghost savings-delete" data-savings-entry-remove="${esc(entry.id)}" type="button">Удалить</button></form>`).join('') : '<p class="small">Новые взносы и изменения общей суммы появятся здесь.</p>') + (row.legacyCount ? '<p class="small">Отметки из прежней копилки сохранены. Для изменения её общего баланса используй столбец «Общая сумма».</p>' : '');
}
