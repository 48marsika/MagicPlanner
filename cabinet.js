/* Magic Planner build: 67 */
/* Dashboard and the shared monthly plans table. */
let cabinetPeriod;
let cabinetDate;
let monthPlanEdit;
const cabinetElement = id => document.getElementById(id);
const monthPlanRows = period => state.monthlyPlans[period] || [];
const monthPlanDays = period => {
  const firstNextMonth = shiftMandatoryMonth(period, 1);
  return Number(shiftPlannerDate(firstNextMonth + '-01', -1).slice(-2));
};
const cabinetPercent = new Intl.NumberFormat('ru-RU', {maximumFractionDigits:1});

const cabinetSavingsLimit = 4;
const cabinetDatedDeposit = /^\d{4}-(0[1-9]|1[0-2])$/;
function cabinetSavings(period) {
  const {pots, history} = state.savings52;
  const activeIds = new Set(pots.map(pot => pot.id));
  const activeAndArchived = new Map([...pots, ...history.filter(pot => !activeIds.has(pot.id))].map(pot => [pot.id,pot]));
  const includeUndated = period === localPlannerDate().slice(0,7);
  const cellCharts = [...activeAndArchived.values()].map(pot => {
    let saved = 0;
    let currentContribution = 0;
    for (const cell of pot.cells) {
      if (!cell.done) continue;
      const key = String(cell.paidDate || '').slice(0,7);
      if (cabinetDatedDeposit.test(key)) {
        if (key <= period) saved += cell.amountCents;
        if (key === period) currentContribution += cell.amountCents;
      } else if (includeUndated) saved += cell.amountCents;
    }
    return {
      id:pot.id, name:pot.name || 'Копилка', target:pot.targetCents,
      archived:!activeIds.has(pot.id), saved, currentContribution
    };
  });
  const rublesToCents = amount => {
    const cents = Math.round(parseNum(amount) * 100);
    return Number.isSafeInteger(cents) ? Math.max(0,cents) : 0;
  };
  const treasuryCharts = state.treasury.funds.map(fund => ({
    id:'treasury:' + fund.id,
    name:fund.name || 'Копилка',
    saved:rublesToCents(fund.current),
    target:rublesToCents(fund.target),
    treasury:true
  }));
  const active = cellCharts.filter(chart => !chart.archived);
  const archives = cellCharts.filter(chart => chart.archived);
  const charts = [];
  for (let i=0;i<Math.max(active.length,treasuryCharts.length);i++) {
    if (active[i]) charts.push(active[i]);
    if (treasuryCharts[i]) charts.push(treasuryCharts[i]);
  }
  return {
    charts:[...charts,...archives],
    total:cellCharts.reduce((sum,chart) => sum + chart.saved,0),
    currentContribution:cellCharts.reduce((sum,chart) => sum + chart.currentContribution,0)
  };
}

function renderCabinetMetrics(finance, savings) {
  const previous = financeMonthData(shiftMandatoryMonth(cabinetPeriod, -1));
  const completed = cabinetPeriod < localPlannerDate().slice(0,7);
  const balance = finance.income - finance.expense;
  const metrics = [
    {label:'Доходы', icon:'↓', value:finance.hasIncome ? finance.income : null,
      change:completed && finance.hasIncome && previous.hasIncome ? finance.income - previous.income : null, target:'salary'},
    {label:'Расходы', icon:'↑', value:finance.expense,
      change:completed && finance.hasExpenses && previous.hasExpenses ? finance.expense - previous.expense : null, target:'expenses'},
    {label:'Результат месяца', icon:'≋', value:finance.hasIncome || finance.hasExpenses ? balance : null,
      change:completed && (finance.hasIncome || finance.hasExpenses) && (previous.hasIncome || previous.hasExpenses)
        ? balance - (previous.income - previous.expense) : null, target:'overview'},
    {label:'Накопления', icon:'◎', value:savings.total, target:'savings52',
      note:'Текущий баланс всех копилок'}
  ];
  cabinetElement('cabinetMetrics').innerHTML = metrics.map(({label, icon, value, change, note, target}) => {
    const delta = change == null ? '' : (change > 0 ? '+' : change < 0 ? '−' : '') + budgetMoney(Math.abs(change)) + ' к прошлому месяцу';
    return `<button class="card cabinet-card cabinet-metric" type="button" data-cabinet-target="${target}">
      <span class="cabinet-metric-icon" aria-hidden="true">${icon}</span>
      <span class="cabinet-metric-label">${label}</span>
      <strong>${value == null ? '—' : budgetMoney(value)}</strong>
      <span class="small cabinet-delta">${note || delta || (value == null ? 'Заполнить в Казне' : completed ? 'За выбранный месяц' : 'По внесённым данным · месяц не завершён')}</span>
    </button>`;
  }).join('');
}

function cabinetPotChart(chart) {
  const hasTarget = chart.target > 0;
  const percent = hasTarget ? Math.min(1,chart.saved / chart.target) * 100 : 0;
  const remaining = hasTarget ? Math.max(0,chart.target - chart.saved) : 0;
  const label = hasTarget ? Math.floor(percent) + '%' : '—';
  const source = chart.treasury ? 'Финансы · сейчас' : chart.archived ? 'Архив' : '';
  return `<section class="cabinet-pot-chart">
    <h3>${esc(chart.name)}${source ? ' <span>' + source + '</span>' : ''}</h3>
    <div class="cabinet-pot-breakdown">
      <div class="cabinet-donut cabinet-pot-donut" role="img" aria-label="${hasTarget ? label + ' цели' : 'Цель не задана'}" style="--pot-percent:${percent}%"><strong>${label}</strong></div>
      <ul class="cabinet-pot-legend">
        <li><i aria-hidden="true"></i><span>Собрано</span><strong>${budgetMoney(chart.saved)}</strong></li>
        ${hasTarget ? `<li><i aria-hidden="true"></i><span>Осталось</span><strong>${budgetMoney(remaining)}</strong></li>` : '<li class="small">Цель не задана</li>'}
      </ul>
    </div>
  </section>`;
}
function selectedCabinetSavings(charts) {
  const saved = state.settings.savingsChartPots;
  const selected = Array.isArray(saved) ? new Set(saved) : new Set(charts.slice(0,cabinetSavingsLimit).map(chart => chart.id));
  return charts.filter(chart => selected.has(chart.id)).slice(0,cabinetSavingsLimit);
}
function renderCabinetSavings({charts}) {
  const host = cabinetElement('cabinetSavingsChart');
  const picker = cabinetElement('cabinetSavingsPicker');
  const selected = selectedCabinetSavings(charts);
  const selectedIds = new Set(selected.map(chart => chart.id));
  picker.hidden = charts.length <= cabinetSavingsLimit && selected.length === charts.length;
  cabinetElement('cabinetSavingsChoices').querySelectorAll('label').forEach(label => label.remove());
  if (!picker.hidden) {
    const choices = cabinetElement('cabinetSavingsChoices');
    choices.insertAdjacentHTML('beforeend',charts.map((chart,index) => {
      const checked = selectedIds.has(chart.id);
      return `<label><input type="checkbox" data-savings-chart-index="${index}" ${checked ? 'checked' : selected.length === cabinetSavingsLimit ? 'disabled' : ''}><span>${esc(chart.name)}${chart.treasury ? ' · Финансы' : chart.archived ? ' · архив' : ''}</span></label>`;
    }).join(''));
  }
  if (!charts.length) {
    host.innerHTML = '<div class="cabinet-empty"><p>Добавь копилку, чтобы увидеть её диаграмму.</p><button class="cabinet-link" data-cabinet-target="savings52" type="button">Открыть копилки ›</button></div>';
  } else if (!selected.length) {
    host.innerHTML = '<p class="small">Выбери копилки для диаграмм.</p>';
  } else {
    host.innerHTML = `<div class="cabinet-pot-grid">${selected.map(cabinetPotChart).join('')}</div>`;
  }
}
function initializeCabinetSavings() {
  const choices = cabinetElement('cabinetSavingsChoices');
  if (!choices) return;
  choices.onchange = event => {
    const input = event.target;
    if (!input.matches('[data-savings-chart-index]')) return;
    const savings = cabinetSavings(cabinetPeriod);
    const chart = savings.charts[Number(input.dataset.savingsChartIndex)];
    if (!chart) return;
    const ids = new Set(selectedCabinetSavings(savings.charts).map(item => item.id));
    if (input.checked && ids.size < cabinetSavingsLimit) ids.add(chart.id);
    if (!input.checked) ids.delete(chart.id);
    state.settings.savingsChartPots = [...ids];
    save();
    renderCabinetSavings(savings);
    choices.querySelector('[data-savings-chart-index="' + input.dataset.savingsChartIndex + '"]')?.focus({preventScroll:true});
  };
}

function renderCabinetExpenses(finance) {
  const host = cabinetElement('cabinetExpensesChart');
  if (!finance.expense) {
    host.innerHTML = '<div class="cabinet-empty"><p>Диаграмма появится, когда внесёшь расходы за этот месяц.</p><button class="cabinet-link" data-cabinet-target="expenses" type="button">Внести расход ›</button></div>';
    return;
  }
  const sorted = finance.expenses.filter(row => row.amount > 0).sort((a,b) => b.amount - a.amount);
  const rows = sorted.slice(0, 5);
  if (sorted.length > 5) rows.push({name:'Остальные', amount:sorted.slice(5).reduce((sum, row) => sum + row.amount, 0)});
  const colors = [100, 84, 70, 56, 44, 32].map(weight => `color-mix(in srgb,var(--accent) ${weight}%,var(--panel-strong))`);
  let offset = 0;
  const sectors = rows.map(({amount}, i) => {
    const start = offset;
    offset += amount / finance.expense * 100;
    return `${colors[i]} ${start}% ${offset}%`;
  });
  host.innerHTML = `<div class="cabinet-expenses">
    <div class="cabinet-donut" aria-hidden="true" style="background:conic-gradient(${sectors.join(',')})"><strong>${budgetMoney(finance.expense)}</strong></div>
    <ul>${rows.map(({name, amount}, i) => `<li><i style="background:${colors[i]}"></i><span>${esc(name)}</span><strong title="${budgetMoney(amount)}">${cabinetPercent.format(amount / finance.expense * 100)}%</strong></li>`).join('')}</ul>
  </div>`;
}

function cabinetProgress(name, value, goal) {
  return `<div class="cabinet-progress"><div><span>${esc(name)}</span><strong>${value}${goal ? ' / ' + goal : ''}</strong></div>
    ${goal ? `<progress value="${Math.min(value, goal)}" max="${goal}" aria-label="${esc(name)}"></progress>` : ''}</div>`;
}

function cabinetGoalList(goals, period) {
  const ids = state.monthlyGoalChoices[period] || [];
  const selected = ids.filter(Boolean).map(id => goals.find(goal => goal.id === id)).filter(Boolean);
  if (!selected.length) return '<p class="small">Цели на месяц пока не выбраны.</p>';
  return `<ul class="cabinet-goal-list">${selected.map(goal => {
    const done = Number(goal.progress) >= 100;
    return `<li><span aria-hidden="true">${done ? '✓' : '○'}</span><span>${esc(goal.text)}</span>${done ? '<span class="cabinet-goal-done">Выполнено</span>' : ''}</li>`;
  }).join('')}</ul>`;
}

function renderCabinetFocus() {
  const goals = state.yearGoals.filter(goal => String(goal.text || '').trim());
  const current = monthlyFocusPeriod();
  cabinetElement('cabinetCurrentGoalPeriod').textContent = current.label;
  cabinetElement('cabinetCurrentGoals').innerHTML = cabinetGoalList(goals, current.key);
  cabinetElement('cabinetGoals').innerHTML = goals.length
    ? cabinetProgress('Годовые цели', goals.filter(goal => Number(goal.progress) >= 100).length, goals.length) +
      (cabinetPeriod === current.key ? '' : '<p class="small">' + mandatoryMonthTitle(cabinetPeriod) + '</p>' + cabinetGoalList(goals, cabinetPeriod))
    : '<p class="small">Добавь годовые цели и выбери из них фокус месяца.</p>';
  const rows = monthPlanRows(cabinetPeriod);
  cabinetElement('cabinetDevelopment').innerHTML = rows.length
    ? rows.map(row => cabinetProgress(row.name, row.days.length, row.goal)).join('')
    : '<p class="small">Добавь планы и отмечай дни. Здесь будет виден прогресс.</p>';

  const context = todayWeekContext();
  const todayTasks = (context.isCurrent ? state.week[context.day] : []).map((task, index) => ({task,index}))
    .filter(({task}) => String(task.text || '').trim());
  cabinetElement('cabinetToday').innerHTML = todayTasks.length
    ? `<div class="cabinet-today-list">${todayTasks.map(({task,index}) => `<div class="cabinet-today-row"><label class="cabinet-today-task"><input type="checkbox" data-cabinet-today="${index}" ${task.done ? 'checked' : ''}><span>${esc(task.text)}</span></label><button class="cabinet-link" type="button" data-cabinet-move="${index}" aria-label="${esc('Перенести задачу: ' + task.text)}">Перенести…</button></div>`).join('')}</div>`
    : '<p class="small">В планах на сегодня пока нет задач.</p>';
}

function updateMonthPlansMeta() {
  const rows = monthPlanRows(cabinetPeriod);
  const marks = rows.reduce((sum, row) => sum + row.days.length, 0);
  cabinetElement('monthPlansMeta').textContent = mandatoryMonthTitle(cabinetPeriod) + (rows.length ? ' · Отметок: ' + marks : '');
  cabinetElement('monthPlansEmpty').hidden = !!rows.length;
}

function renderMonthPlans() {
  const rows = monthPlanRows(cabinetPeriod);
  const today = localPlannerDate();
  const dayNumbers = Array.from({length:monthPlanDays(cabinetPeriod)}, (_, i) => i + 1);
  cabinetElement('monthPlansTable').style.setProperty('--calendar-days', dayNumbers.length);
  const isToday = day => cabinetPeriod + '-' + String(day).padStart(2, '0') === today ? ' class="plan-today"' : '';
  cabinetElement('monthPlansTable').innerHTML = `<thead><tr><th scope="col">План</th>${dayNumbers.map(day => `<th scope="col"${isToday(day)}>${day}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((row, i) => `<tr><th scope="row"><button class="plan-name" type="button" data-plan-edit="${i}" title="Изменить план">${esc(row.name)} <span aria-hidden="true">✎</span></button></th>
    ${dayNumbers.map(day => `<td${isToday(day)}><input type="checkbox" data-plan-index="${i}" value="${day}" ${row.days.includes(day) ? 'checked' : ''} aria-label="${esc(row.name + ' · ' + day + '.' + cabinetPeriod.slice(-2))}"></td>`).join('')}</tr>`).join('')}</tbody>`;
  cabinetElement('monthPlansCopy').hidden = !!rows.length || !monthPlanRows(shiftMandatoryMonth(cabinetPeriod, -1)).length;
  updateMonthPlansMeta();
}

function refreshOpenCabinet() {
  if (!cabinetElement('utilitiesPanel').hidden) renderUtilities();
  renderMolvaBoard();
  const view = document.body.dataset.view;
  if (view !== 'overview' && view !== 'cabinet' && view !== 'month') return;
  const monthLabel = mandatoryMonthTitle(cabinetPeriod);
  cabinetElement('cabinetMonthLabel').textContent = monthLabel;
  cabinetElement('monthViewLabel').textContent = monthLabel;
  cabinetElement('cabinetPeriod').value = cabinetPeriod;
  cabinetElement('cabinetCurrent').disabled = cabinetPeriod === localPlannerDate().slice(0, 7);
  cabinetElement('cabinetPrev').disabled = cabinetPeriod === '1900-01';
  cabinetElement('cabinetNext').disabled = cabinetPeriod === '9998-12';
  renderMonthPlans();
  if (view === 'overview' || view === 'cabinet') {
    renderCabinetLayout();
    renderDebtTracker();
    const finance = financeMonthData(cabinetPeriod);
    const savings = cabinetSavings(cabinetPeriod);
    renderCabinetMetrics(finance, savings);
    renderCabinetSavings(savings);
    renderCabinetExpenses(finance);
    renderCabinetFocus();
  }
}

function showCabinetPeriod(view) {
  cabinetElement('monthViewPlansSlot').append(cabinetElement('monthPlansCard'));
  const periodSlot = view === 'month' ? cabinetElement('monthPeriodSlot') : cabinetElement('cabinet').querySelector('.dashboard-heading');
  periodSlot.append(cabinetElement('cabinetPeriod').parentElement);
  refreshOpenCabinet();
}

function updateCabinetThemeButton() {
  const isBlue = state.settings.appearance === 'graphite';
  const button = cabinetElement('cabinetTheme');
  button.textContent = isBlue ? '☼' : '☾';
  button.setAttribute('aria-label', isBlue ? 'Включить изумрудную тему' : 'Включить синюю тему');
}

function openCabinetShortcut(target) {
  if (['salary','expenses','overview'].includes(target)) {
    openPlannerView('treasury');
    selectTreasuryPanel(target);
    if (target === 'expenses') renderExpenseBudget(cabinetPeriod);
    if (target === 'salary') {
      salaryPeriod = cabinetPeriod;
      renderSalaryMonth();
    }
    if (target === 'overview') {
      overviewPeriod = cabinetPeriod;
      renderTreasuryOverview();
    }
    return;
  }
  if (['helper','savings52','body','molva','lipchanka','peresvet','students','salary-window','utilities-window'].includes(target)) {
    openCabinetFloating(target);
    return;
  }
  if (target === 'goals' || target === 'month-goals') {
    openPlannerView('week');
    const goals = cabinetElement('goals');
    goals.open = true;
    cabinetElement('monthlyGoalBox').open = true;
    const destination = target === 'month-goals' ? cabinetElement('monthlyGoalBox') : goals;
    destination.scrollIntoView({block:'start'});
    destination.querySelector('summary').focus({preventScroll:true});
    return;
  }
  openPlannerView(target);
}

function openCabinetFloating(target) {
  const sections = {
    helper:['salaryPaymentHelper','Помощник по выплатам'],
    savings52:['savings52','Копилки и ОФЗ'],
    body:['body','Тело'],
    molva:['molvaBoard','Доска «Молва»'],
    lipchanka:['molvaBoard','Доска «Липчанка Онлайн»'],
    peresvet:['molvaBoard','Доска «' + projectBoardName('peresvet') + '»'],
    students:['studentBalancePanel','Баланс учеников'],
    'salary-window':['treasury-salary','ЗП'],
    'utilities-window':['utilitiesPanel','Коммуналка']
  };
  const [id, title] = sections[target];
  const dialog = cabinetElement('cabinetFloating');
  const section = cabinetElement(id);
  if (dialog.open || !section) return;
  const marker = document.createComment('cabinet floating section');
  const wasHidden = section.hidden;
  const wasOpen = section.open;
  const previousDisplay = section.style.display;
  const undo = cabinetElement('undoBar');
  const undoMarker = document.createComment('cabinet undo position');
  undo.before(undoMarker);
  dialog.append(undo);
  section.before(marker);
  cabinetElement('cabinetFloatingTitle').textContent = title;
  cabinetElement('cabinetFloatingContent').append(section);
  section.hidden = false;
  if (target === 'helper') section.open = true;
  if (Object.hasOwn(projectBoards,target)) {
    activeProjectBoard = target;
    draggedMolvaId = null;
    renderMolvaBoard();
  }
  if (target === 'utilities-window') { utilityPeriod = cabinetPeriod; renderUtilities(); }
  if (target === 'salary-window') {
    section.style.removeProperty('display');
    salaryPeriod = cabinetPeriod;
    renderSalaryMonth();
  }
  dialog.addEventListener('close', () => {
    marker.replaceWith(section);
    undoMarker.replaceWith(undo);
    section.hidden = wasHidden;
    if (target === 'salary-window') section.style.display = previousDisplay;
    if (target === 'helper') section.open = wasOpen;
    if (target === 'savings52' || target === 'salary-window') {
      const finance = financeMonthData(cabinetPeriod);
      const savings = cabinetSavings(cabinetPeriod);
      renderCabinetMetrics(finance, savings);
      if (target === 'savings52') renderCabinetSavings(savings);
    }
  }, {once:true});
  dialog.showModal();
  if (target === 'students') openStudentBalance();
}

function editMonthPlan(index) {
  monthPlanEdit = {period:cabinetPeriod, id:monthPlanRows(cabinetPeriod)[index]?.id};
  const row = monthPlanRows(cabinetPeriod)[index];
  cabinetElement('monthPlanDialogTitle').textContent = row ? 'Изменить план' : 'Новый план';
  cabinetElement('monthPlanDialogPeriod').textContent = mandatoryMonthTitle(cabinetPeriod);
  cabinetElement('monthPlanName').value = row?.name || '';
  cabinetElement('monthPlanGoal').value = row?.goal || '';
  cabinetElement('monthPlanGoal').max = monthPlanDays(cabinetPeriod);
  cabinetElement('monthPlanDelete').hidden = !row;
  cabinetElement('monthPlanDialog').showModal();
  cabinetElement('monthPlanName').focus();
}

function initializeCabinetExpense() {
  const dialog = cabinetElement('cabinetExpenseDialog');
  const form = cabinetElement('cabinetExpenseForm');
  const message = cabinetElement('cabinetExpenseMessage');
  const {amount, category, date, note} = form.elements;
  fillExpenseSelect(category);
  cabinetElement('cabinetQuickExpense').onclick = () => {
    form.reset();
    fillExpenseSelect(category);
    date.value = localPlannerDate();
    message.textContent = '';
    dialog.showModal();
  };
  cabinetElement('cabinetExpenseClose').onclick = () => dialog.close();
  form.onsubmit = event => {
    event.preventDefault();
    const period = date.value.slice(0, 7);
    const result = addBudgetExpense(period, {date:date.value, category:category.value, amount:amount.value, note:note.value});
    if (!result.ok) {
      message.textContent = result.message;
      return;
    }
    save();
    cabinetPeriod = period;
    dialog.close();
    refreshOpenCabinet();
    animateCabinetUpdate(cabinetElement('cabinetExpensesChart'));
    toast('Расход записан');
  };
}

function animateCabinetUpdate(element) {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    element.animate([{opacity:.55}, {opacity:1}], {duration:230, easing:'ease-out'});
  }
}

function initializeCabinet() {
  cabinetDate = localPlannerDate();
  cabinetPeriod = cabinetDate.slice(0, 7);
  document.body.dataset.view = 'overview';
  cabinetElement('plannerNavSlot').append(document.querySelector('.tabbar'));
  initializeCabinetExpense();
  initializeCabinetLayout();
  initializeDebtTracker();
  initializeUtilities();
  initializePlannerCalendar();
  initializeMolvaBoard();
  const renameDialog = cabinetElement('peresvetRenameDialog');
  const renameInput = cabinetElement('peresvetRenameInput');
  cabinetElement('peresvetRename').onclick = () => {
    renameInput.value = projectBoardName('peresvet');
    renameDialog.showModal();
    renameInput.focus();
  };
  cabinetElement('peresvetRenameClose').onclick = () => renameDialog.close();
  cabinetElement('peresvetRenameForm').onsubmit = event => {
    event.preventDefault();
    const name = renameInput.value.trim();
    if (!name) {
      renameInput.value = '';
      renameInput.reportValidity();
      return;
    }
    state.peresvetBoardName = name;
    save();
    renderMolvaBoard();
    renameDialog.close();
  };
  initializeStudentBalance();
  initializeCabinetSavings();
  cabinetElement('cabinetHome').onclick = () => openPlannerView('overview');
  cabinetElement('cabinetTheme').onclick = () => {
    state.settings.appearance = state.settings.appearance === 'graphite' ? 'emerald' : 'graphite';
    save();
    applySettings();
  };
  const changePeriod = period => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period) || period < '1900-01' || period > '9998-12') return;
    cabinetPeriod = period;
    cabinetElement('monthPlansScroll').scrollLeft = 0;
    refreshOpenCabinet();
  };
  cabinetElement('cabinetPrev').onclick = () => changePeriod(shiftMandatoryMonth(cabinetPeriod, -1));
  cabinetElement('cabinetNext').onclick = () => changePeriod(shiftMandatoryMonth(cabinetPeriod, 1));
  cabinetElement('cabinetCurrent').onclick = () => changePeriod(localPlannerDate().slice(0, 7));
  cabinetElement('cabinetPeriod').onchange = e => changePeriod(e.target.value);
  cabinetElement('monthPlanAdd').onclick = () => editMonthPlan();
  cabinetElement('monthPlansCopy').onclick = () => {
    if (monthPlanRows(cabinetPeriod).length) return;
    const max = monthPlanDays(cabinetPeriod);
    state.monthlyPlans[cabinetPeriod] = monthPlanRows(shiftMandatoryMonth(cabinetPeriod, -1))
      .map(row => ({...row, goal:row.goal == null ? null : Math.min(row.goal, max), days:[]}));
    save();
    refreshOpenCabinet();
  };
  cabinetElement('monthPlansTable').onclick = e => {
    const button = e.target.closest('[data-plan-edit]');
    if (button) editMonthPlan(Number(button.dataset.planEdit));
  };
  cabinetElement('monthPlansTable').onchange = e => {
    if (!e.target.matches('[data-plan-index]')) return;
    const row = monthPlanRows(cabinetPeriod)[Number(e.target.dataset.planIndex)];
    const day = Number(e.target.value);
    row.days = e.target.checked ? [...new Set([...row.days, day])].sort((a,b) => a - b) : row.days.filter(mark => mark !== day);
    save();
    updateMonthPlansMeta();
    if (document.body.dataset.view === 'cabinet') {
      renderCabinetFocus();
      const progress = cabinetElement('cabinetDevelopment').children[Number(e.target.dataset.planIndex)];
      if (progress) animateCabinetUpdate(progress);
    }
  };
  const dialog = cabinetElement('monthPlanDialog');
  cabinetElement('monthPlanClose').onclick = () => dialog.close();
  cabinetElement('monthPlanForm').onsubmit = e => {
    e.preventDefault();
    const nameInput = cabinetElement('monthPlanName');
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.value = '';
      nameInput.reportValidity();
      return;
    }
    const {period, id} = monthPlanEdit;
    const rows = state.monthlyPlans[period] ||= [];
    const goal = cabinetElement('monthPlanGoal').valueAsNumber || null;
    const row = rows.find(item => item.id === id);
    if (row) Object.assign(row, {name,goal});
    else if (!id) rows.push({id:crypto.randomUUID(), name, goal, days:[]});
    save();
    dialog.close();
    refreshOpenCabinet();
    cabinetElement('monthPlanAdd').focus({preventScroll:true});
  };
  cabinetElement('monthPlanDelete').onclick = () => {
    const {period, id} = monthPlanEdit;
    const rows = monthPlanRows(period);
    dialog.close();
    deleteWithUndo(rows, rows.findIndex(row => row.id === id), refreshOpenCabinet, 'План удалён');
    cabinetElement('monthPlanAdd').focus({preventScroll:true});
  };
  cabinetElement('cabinet').addEventListener('click', e => {
    const target = e.target.closest('[data-cabinet-target]')?.dataset.cabinetTarget;
    if (target) openCabinetShortcut(target);
  });
  cabinetElement('cabinetToday').onclick = e => {
    const button = e.target.closest('[data-cabinet-move]');
    if (!button) return;
    const context = todayWeekContext();
    if (context.isCurrent) openWeekMove(context.day, state.week[context.day][Number(button.dataset.cabinetMove)]);
  };
  cabinetElement('cabinetToday').onchange = e => {
    if (!e.target.matches('[data-cabinet-today]')) return;
    const context = todayWeekContext();
    const index = Number(e.target.dataset.cabinetToday);
    const task = context.isCurrent && state.week[context.day][index];
    if (!task) return renderCabinetFocus();
    task.done = e.target.checked;
    save();
    syncWeekTaskViews(context.day, index, task);
  };
  function refreshCabinetDate() {
    const today = localPlannerDate();
    if (today === cabinetDate || document.querySelector('dialog[open]') || document.activeElement === cabinetElement('cabinetPeriod')) return;
    if (cabinetPeriod === cabinetDate.slice(0, 7)) cabinetPeriod = today.slice(0, 7);
    cabinetDate = today;
    refreshOpenCabinet();
  }
  window.addEventListener('focus', refreshCabinetDate);
  setInterval(refreshCabinetDate, 60000);
}

const molvaStages = [['next','Дальше'], ['doing','В работе'], ['done','Готово']];
const projectBoards = {
  molva:{name:'Молва',cards:'molvaCards',preview:'molvaCurrentTask'},
  lipchanka:{name:'Липчанка Онлайн',cards:'lipchankaCards',preview:'lipchankaCurrentTask'},
  peresvet:{name:'Пересвет',cards:'peresvetCards',preview:'peresvetCurrentTask'}
};
function projectBoardName(key) {
  return key === 'peresvet' ? String(state.peresvetBoardName || '').trim() || projectBoards.peresvet.name : projectBoards[key].name;
}
let activeProjectBoard = 'molva';
const projectCards = () => state[projectBoards[activeProjectBoard].cards];
let editingMolvaId = null;
let draggedMolvaId = null;

function renderMolvaBoard() {
  const boardName = cabinetElement('peresvetBoardName');
  if (boardName) boardName.textContent = projectBoardName('peresvet');
  for (const board of Object.values(projectBoards)) {
    const preview = cabinetElement(board.preview);
    const active = state[board.cards].find(card => card.stage === 'doing' && !card.archived);
    if (preview) preview.textContent = active ? 'В работе: ' + active.title : 'Пока нет задач в работе.';
  }
  if (cabinetElement('molvaBoard').hidden) return;
  const host = cabinetElement('molvaColumns');
  host.innerHTML = molvaStages.map(([stage,label]) => {
    const cards = projectCards().map((card,index) => ({card,index})).filter(({card}) => card.stage === stage && !card.archived);
    return `<section class="molva-column" data-molva-stage="${stage}">
      <h3>${label} <span>${cards.length}</span></h3>
      ${cards.length ? cards.map(({card,index}) => `<article class="molva-card" draggable="true" data-molva-card="${index}">
        <button class="molva-title" type="button" title="Открыть карточку">${esc(card.title)}</button>
        ${card.note ? `<p>${esc(card.note)}</p>` : ''}
        <select class="text-input" aria-label="${esc('Этап: ' + card.title)}">${molvaStageOptions(stage)}</select>
      </article>`).join('') : '<p class="small molva-empty">Пока пусто</p>'}
    </section>`;
  }).join('');
}
function molvaStageOptions(current) {
  return molvaStages.map(([stage,label]) => `<option value="${stage}" ${stage === current ? 'selected' : ''}>${label}</option>`).join('');
}
function moveMolvaCard(id, stage, observedLease) {
  const safety = initializeMolvaBoard.safety;
  try {
    if (!safety) throw new Error('Открой проект заново.');
    if (!molvaStages.some(([key]) => key === stage)) throw new Error('Выбери корректный этап.');
    const lease = observedLease || safety.byId(id);
    const {list,card,index} = safety.resolve(lease);
    if (card.archived) throw new Error('Сначала верни карточку из архива.');
    if (card.stage === stage) return true;
    list.splice(index,1);
    card.stage = stage;
    list.unshift(card);
    save();
    renderMolvaBoard();
    cabinetElement('molvaColumns').querySelector('[data-molva-card="0"] select')?.focus({preventScroll:true});
    return true;
  } catch (error) {
    toast(error.message || 'Не удалось переместить карточку.');
    renderMolvaBoard();
    return false;
  }
}

function initializeMolvaBoard() {
  const host = cabinetElement('molvaColumns');
  const dialog = cabinetElement('molvaCardDialog');
  const form = cabinetElement('molvaCardForm');
  if (!form || initializeMolvaBoard.safety?.host === host) return;
  const title = form.elements.namedItem('title');
  const note = form.elements.namedItem('note');
  const stage = form.elements.namedItem('stage');
  const remove = cabinetElement('molvaCardDelete');
  let deadline = form.elements.namedItem('deadline');
  if (!deadline) {
    const label = document.createElement('label');label.textContent = 'Срок';
    deadline = document.createElement('input');deadline.name = 'deadline';deadline.type = 'date';deadline.className = 'text-input';deadline.min = '1900-01-01';deadline.max = '9998-12-31';label.append(deadline);
    form.lastElementChild.before(label);
  }
  const copy = value => JSON.parse(JSON.stringify(value));
  const same = (a,b) => window.PlannerPersistenceCore?.equal ? window.PlannerPersistenceCore.equal(a,b) : JSON.stringify(a) === JSON.stringify(b);
  const scope = () => window.MagicPlannerPersistence?.getScope?.() || 'local';
  const owner = () => ({state,scope:scope()});
  const current = observed => observed && observed.state === state && observed.scope === scope();
  const entityId = id => typeof id === 'string' && id.length > 0 && id.length <= 160 && /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(id) && !['__proto__','prototype','constructor'].includes(id) || Number.isSafeInteger(id) && id >= 0;
  const source = board => Object.hasOwn(projectBoards,board) && Array.isArray(state[projectBoards[board].cards]) ? state[projectBoards[board].cards] : null;
  const leases = new WeakMap();
  let context = null, dragLease = null, epoch = 0, lastOwner = owner(), lastBoard = activeProjectBoard;
  const invalidate = () => {
    context = null;dragLease = null;editingMolvaId = null;draggedMolvaId = null;
    form.reset();if (dialog.open) dialog.close();
  };
  const capture = (card,index) => {
    const list = source(activeProjectBoard);
    if (!list || !card || list[index] !== card) throw new Error('Карточка недоступна.');
    if (card.id != null && (!entityId(card.id) || list.filter(item => item.id === card.id).length !== 1)) throw new Error('ID карточки неоднозначен. Открой другую запись или восстанови копию.');
    return {...owner(),board:activeProjectBoard,list,card,index,snapshot:copy(card),epoch};
  };
  const resolve = lease => {
    if (!current(lease) || lease.epoch !== epoch || lease.board !== activeProjectBoard || source(lease.board) !== lease.list) throw new Error('Проект или аккаунт изменился. Открой карточку заново.');
    let index;
    if (lease.snapshot.id != null) {
      const matches = lease.list.map((card,index) => ({card,index})).filter(item => item.card.id === lease.snapshot.id);
      if (matches.length !== 1) throw new Error('Карточка удалена или её ID неоднозначен.');
      index = matches[0].index;
    } else {
      const matches = lease.list.map((card,index) => ({card,index})).filter(item => item.card === lease.card);
      if (matches.length !== 1) throw new Error('Карточка удалена или заменена.');
      index = matches[0].index;
    }
    const card = lease.list[index];
    if (!same(card,lease.snapshot)) throw new Error('Карточка изменилась в другом окне. Открой её заново.');
    return {list:lease.list,card,index};
  };
  const leaseFor = element => {
    const item = element?.closest?.('[data-molva-card]');
    const lease = item && leases.get(item);
    if (!lease) throw new Error('Карточка устарела. Открой проект заново.');
    resolve(lease);return lease;
  };
  const byId = id => {
    if (!entityId(id)) throw new Error('Для перемещения нужна однозначная карточка.');
    const list = source(activeProjectBoard),matches = (list || []).map((card,index) => ({card,index})).filter(item => item.card.id === id);
    if (matches.length !== 1) throw new Error('Карточка удалена или её ID неоднозначен.');
    return capture(matches[0].card,matches[0].index);
  };
  const bind = () => {
    if (!current(lastOwner) || lastBoard !== activeProjectBoard) {epoch++;invalidate();lastOwner = owner();lastBoard = activeProjectBoard;}
    if (cabinetElement('molvaBoard').hidden) return;
    const list = source(activeProjectBoard);
    for (const item of host.querySelectorAll('[data-molva-card]')) {
      const index = Number(item.dataset.molvaCard),card = list?.[index];
      try {leases.set(item,capture(card,index));} catch {leases.delete(item);}
    }
  };
  initializeMolvaBoard.safety = {host,resolve,byId,leaseFor};
  const previousRender = renderMolvaBoard;
  renderMolvaBoard = function() {const result = previousRender.apply(this,arguments);bind();return result;};
  const report = error => {toast(error.message || 'Не удалось изменить карточку.');renderMolvaBoard();};
  const validateContext = observed => {
    if (context !== observed || !current(observed) || observed.epoch !== epoch || observed.board !== activeProjectBoard || source(observed.board) !== observed.list) throw new Error('Проект или аккаунт изменился. Открой карточку заново.');
    return observed.lease ? resolve(observed.lease) : {list:observed.list,card:null,index:-1};
  };
  const edit = lease => {
    try {
      const found = lease ? resolve(lease) : {list:source(activeProjectBoard),card:null,index:-1};
      if (!found.list) throw new Error('Проект недоступен.');
      const card = found.card;
      context = {...owner(),board:activeProjectBoard,list:found.list,epoch,lease:lease || null};
      const observed = context;
      editingMolvaId = card?.id ?? null;
      cabinetElement('molvaCardDialogTitle').textContent = card ? 'Карточка · ' + projectBoardName(observed.board) : 'Новая карточка';
      title.value = card?.title || '';note.value = card?.note || '';
      stage.innerHTML = molvaStageOptions(card?.stage || 'next');
      deadline.value = card?.planning?.deadline || '';
      remove.hidden = !card;
      form.onsubmit = event => {
        event.preventDefault();
        try {
          const {list,card:existing,index} = validateContext(observed),name = title.value.trim(),notes = note.value.trim(),selected = stage.value;
          if (!name || name.length > 160 || notes.length > 1000 || !molvaStages.some(([key]) => key === selected)) throw new Error('Проверь задачу, заметку и этап карточки.');
          const core = window.ProjectPlanningCore;
          if (!core?.validateState || deadline.value && !core.validDate(deadline.value) || !deadline.checkValidity()) throw new Error('Проверь срок карточки.');
          const id = existing?.id ?? crypto.randomUUID();
          if (!entityId(id) || list.some((item,at) => at !== index && item.id === id)) throw new Error('ID карточки уже занят.');
          const updated = {...existing,id,title:name,note:notes,stage:selected};
          if (deadline.value !== (existing?.planning?.deadline || '')) updated.planning = {...existing?.planning,milestone:existing?.planning?.milestone === true,dependsOn:existing?.planning?.dependsOn || [],deadline:deadline.value || null};
          const nextList = list.slice();
          if (existing?.stage === selected) nextList[index] = updated;
          else {if (index >= 0) nextList.splice(index,1);nextList.unshift(updated);}
          core.validateState({...state,[projectBoards[observed.board].cards]:nextList});
          validateContext(observed);
          if (existing?.stage === selected) list[index] = updated;
          else {if (index >= 0) list.splice(index,1);list.unshift(updated);}
          save();dialog.close();renderMolvaBoard();cabinetElement('molvaAdd').focus({preventScroll:true});
        } catch (error) {report(error);}
      };
      remove.onclick = () => {
        try {
          const {list,card:existing,index} = validateContext(observed);
          if (!existing || index < 0) throw new Error('Карточка уже удалена.');
          const deleted = deleteWithUndo(list,index,renderMolvaBoard,'Карточка удалена');
          if (deleted === false) return;
          dialog.close();cabinetElement('molvaAdd').focus({preventScroll:true});
        } catch (error) {report(error);}
      };
      dialog.showModal();title.focus();
    } catch (error) {report(error);}
  };
  cabinetElement('molvaAdd').onclick = () => edit();
  cabinetElement('molvaCardClose').onclick = () => dialog.close();
  dialog.addEventListener('close',() => {context = null;editingMolvaId = null;});
  document.addEventListener('planner:scope-change',() => {epoch++;invalidate();lastOwner = owner();lastBoard = activeProjectBoard;bind();});
  host.onclick = event => {if (event.target.closest('.molva-title')) {try {edit(leaseFor(event.target));} catch (error) {report(error);}}};
  host.onchange = event => {if (event.target.matches('select')) {try {const lease = leaseFor(event.target);moveMolvaCard(lease.snapshot.id,event.target.value,lease);} catch (error) {report(error);}}};
  const highlightColumn = column => {host.querySelector('.molva-drop-target')?.classList.remove('molva-drop-target');column?.classList.add('molva-drop-target');};
  host.ondragstart = event => {
    try {dragLease = leaseFor(event.target);draggedMolvaId = dragLease.snapshot.id ?? null;if (event.dataTransfer) {event.dataTransfer.effectAllowed = 'move';event.dataTransfer.setData('text/plain',projectBoardName(dragLease.board));}}
    catch (error) {event.preventDefault();dragLease = null;draggedMolvaId = null;report(error);}
  };
  host.ondragover = event => {
    const column = event.target.closest('[data-molva-stage]');if (!dragLease || !column || !host.contains(column)) return;
    try {resolve(dragLease);event.preventDefault();if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';highlightColumn(column);} catch (error) {dragLease = null;draggedMolvaId = null;highlightColumn(null);report(error);}
  };
  host.ondragleave = event => {if (!host.contains(event.relatedTarget)) highlightColumn(null);};
  host.ondrop = event => {
    const column = event.target.closest('[data-molva-stage]');if (!dragLease || !column || !host.contains(column)) return;
    event.preventDefault();const lease = dragLease;dragLease = null;draggedMolvaId = null;
    moveMolvaCard(lease.snapshot.id,column.dataset.molvaStage,lease);highlightColumn(null);
  };
  host.ondragend = () => {dragLease = null;draggedMolvaId = null;highlightColumn(null);};
  bind();
}

/* The student journal publishes encrypted records. Each personal link provides
   access to one record. Connections sync in a separate field of the authenticated owner document, outside ordinary planner exports. */
const studentBalanceLinksKey = 'magic-planner:student-journal-links';
const studentJournal = new URL('https://48marsika.github.io/student-lessons/');
const studentBalanceNumber = new Intl.NumberFormat('ru-RU', {maximumFractionDigits:2});
let studentJournalAccount = '';
let studentBalanceBusy = false;
let studentBalanceRows = [];
let studentRefreshPending = false;

function journalLinkParts(value) {
  try {
    const url = new URL(value.trim());
    if (url.origin !== studentJournal.origin || url.pathname !== new URL('student.html',studentJournal).pathname || url.username || url.password) return null;
    const id = url.searchParams.get('u');
    const key = new URLSearchParams(url.hash.slice(1)).get('k');
    if (!/^[a-f0-9]{32}$/.test(id || '') || !/^[A-Za-z0-9_-]{86}$/.test(key || '')) return null;
    return {id,key};
  } catch {
    return null;
  }
}
function journalBytes(encoded) {
  if (!/^[A-Za-z0-9_-]+$/.test(encoded || '')) throw new Error('Invalid record');
  const standard = encoded.replace(/-/g,'+').replace(/_/g,'/');
  return Uint8Array.from(atob(standard + '='.repeat((4-standard.length%4)%4)), char=>char.charCodeAt(0));
}
async function loadJournalBundle() {
  const url = new URL('data/records.json',studentJournal);
  url.searchParams.set('t',Date.now());
  const response = await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error('Journal unavailable');
  const bundle = await response.json();
  if (bundle.schema !== 1 || !bundle.records) throw new Error('Unknown journal format');
  return bundle.records;
}
async function readJournalStudent(records,{id,key}) {
  const record = records[id];
  if (record?.v !== 1) throw new Error('Record unavailable');
  const secret = journalBytes(key);
  const iv = journalBytes(record.iv);
  const ciphertext = journalBytes(record.ct);
  const mac = journalBytes(record.mac);
  if (secret.length !== 64 || iv.length !== 16 || mac.length !== 32) throw new Error('Invalid record');
  const prefix = new TextEncoder().encode('lessons-v1:' + id);
  const signed = new Uint8Array(prefix.length + iv.length + ciphertext.length);
  signed.set(prefix);signed.set(iv,prefix.length);signed.set(ciphertext,prefix.length+iv.length);
  const macKey = await crypto.subtle.importKey('raw',secret.slice(32),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  if (!await crypto.subtle.verify('HMAC',macKey,mac,signed)) throw new Error('Invalid journal link');
  const aesKey = await crypto.subtle.importKey('raw',secret.slice(0,32),'AES-CBC',false,['decrypt']);
  const plain = await crypto.subtle.decrypt({name:'AES-CBC',iv},aesKey,ciphertext);
  const student = JSON.parse(new TextDecoder().decode(plain));
  if (!Array.isArray(student.months)) throw new Error('Invalid journal data');
  return student;
}
function journalLessonsRemaining(months,period) {
  const records = new Map();
  for (const month of months) {
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month.ym) && month.ym <= period && !records.has(month.ym)) records.set(month.ym,month);
  }
  let remaining = null;
  for (const {subscription,dates} of records.values()) {
    if (subscription !== null && subscription !== undefined && subscription !== '' && Number.isFinite(Number(subscription))) remaining = (remaining ?? 0) + Number(subscription);
    const completed = new Set(dates || []).size;
    if (completed) remaining = (remaining ?? 0) - completed;
  }
  return remaining;
}
function setStudentJournalAccount(uid) {
  if (studentJournalAccount === uid) return;
  const nameDialog = cabinetElement('studentNameDialog');
  if (nameDialog?.open) nameDialog.close();
  if (cabinetElement('cabinetFloatingContent')?.contains(cabinetElement('studentBalancePanel'))) cabinetElement('cabinetFloating').close();
  studentJournalAccount = uid;
  studentBalanceRows = [];
  studentRefreshPending=false;
  setStudentSyncStatus(uid?'Подключения загружаются из аккаунта…':'');
  if (cabinetElement('studentBalanceForm')) {
    renderStudentBalance([]);
    setStudentBalanceBusy(false);
  }
}
function studentBalanceStorageKey(uid=studentJournalAccount) {
  return studentBalanceLinksKey + ':' + uid;
}
function validStudentLink(link) {
  return link && /^[a-f0-9]{32}$/.test(link.id) && /^[A-Za-z0-9_-]{86}$/.test(link.key);
}
function sanitizeStudentLink(link) {
  return {id:link.id,key:link.key,alias:cleanJournalName(link.alias),journalName:cleanJournalName(link.journalName)};
}
function studentJournalSyncKey(uid) {
  return studentBalanceStorageKey(uid)+':sync-v1';
}
function readStudentJournalSyncState(uid=studentJournalAccount) {
  if (!uid) return {links:[],migrated:false,pending:{}};
  try {
    const saved=JSON.parse(localStorage.getItem(studentJournalSyncKey(uid))||'null');
    if (saved && Array.isArray(saved.links) && saved.pending && typeof saved.pending==='object') {
      return {links:saved.links.filter(validStudentLink),migrated:!!saved.migrated,pending:saved.pending};
    }
    const legacy=JSON.parse(localStorage.getItem(studentBalanceStorageKey(uid))||'[]');
    return {links:Array.isArray(legacy)?legacy.filter(validStudentLink):[],migrated:false,pending:{}};
  } catch {
    return {links:[],migrated:false,pending:{}};
  }
}
function persistStudentJournalSyncState(local,uid=studentJournalAccount) {
  if (!uid) return;
  localStorage.setItem(studentJournalSyncKey(uid),JSON.stringify(local));
}
function readStudentBalanceLinks() {
  return readStudentJournalSyncState().links;
}
function writeStudentBalanceLinks(next) {
  const local=readStudentJournalSyncState();
  const previous=new Map(local.links.map(link=>[link.id,link]));
  const normalized=next.filter(validStudentLink).map(sanitizeStudentLink);
  for (const link of normalized) {
    if (JSON.stringify(sanitizeStudentLink(previous.get(link.id)||link))!==JSON.stringify(link)||!previous.has(link.id)) {
      local.pending[link.id]={operation:crypto.randomUUID(),value:link};
    }
    previous.delete(link.id);
  }
  for (const id of previous.keys())local.pending[id]={operation:crypto.randomUUID(),value:null};
  local.links=normalized;
  persistStudentJournalSyncState(local);
  setStudentSyncStatus('Изменения сохранены на устройстве, синхронизирую…');
  window.MagicPlannerStudentCloud?.queueSync();
}
function mergeStudentJournalCloud(cloud,local) {
  const result={};
  for(const [id,link] of Object.entries(cloud||{})){
    if (/^[a-f0-9]{32}$/.test(id)&&(link===null||(validStudentLink(link)&&link.id===id)))result[id]=link===null?null:sanitizeStudentLink(link);
  }
  if (!local.migrated)for(const link of local.links){
    if(!Object.hasOwn(result,link.id))result[link.id]=sanitizeStudentLink(link);
  }
  for(const [id,change] of Object.entries(local.pending)){
    if (/^[a-f0-9]{32}$/.test(id)&&(change?.value===null||(validStudentLink(change?.value)&&change.value.id===id)))result[id]=change.value===null?null:sanitizeStudentLink(change.value);
  }
  return result;
}
function studentJournalNeedsSync(uid) {
  const local=readStudentJournalSyncState(uid);
  return !local.migrated||Object.keys(local.pending).length>0;
}
function setStudentSyncStatus(message) {
  const element=cabinetElement('studentSyncStatus');
  if(element)element.textContent=message;
}
function updateStudentJournalFromCloud(cloud,acknowledged) {
  if(!studentJournalAccount)return;
  const local=readStudentJournalSyncState();
  if(acknowledged){
    for(const [id,change] of Object.entries(acknowledged.pending)){
      if(local.pending[id]?.operation===change.operation)delete local.pending[id];
    }
    local.migrated=true;
  }
  if(!local.migrated)return;
  const result=mergeStudentJournalCloud(cloud,local);
  const oldLinks=local.links;
  const cached=new Map(oldLinks.map(link=>[link.id,link]));
  const next=Object.values(result).filter(validStudentLink).map(link=>{
    const old=cached.get(link.id);
    return !link.journalName&&old?.key===link.key&&old.journalName ? {...link,journalName:old.journalName} : link;
  });
  local.links=next;
  persistStudentJournalSyncState(local);
  const changed=JSON.stringify(oldLinks)!==JSON.stringify(next);
  if(changed && !cabinetElement('studentBalancePanel').hidden){
    if(studentBalanceBusy)studentRefreshPending=true;
    else void refreshStudentBalance();
  }
}
function commitStudentJournalSync(cloud,acknowledged) {
  updateStudentJournalFromCloud(cloud,acknowledged);
}
function receiveStudentJournalCloud(cloud) {
  updateStudentJournalFromCloud(cloud);
  if(!studentJournalNeedsSync(studentJournalAccount))setStudentSyncStatus('Подключения синхронизированы.');
}
function cleanJournalName(name) {
  return typeof name === 'string' ? name.trim() : '';
}
function journalDisplayName(link, student) {
  return cleanJournalName(link.alias) || cleanJournalName(student?.name) || cleanJournalName(link.journalName);
}
function rememberJournalNames(links, rows) {
  const names = new Map(rows.map(row=>[row.id,cleanJournalName(row.student?.name)]));
  let changed = false;
  const local=readStudentJournalSyncState();
  const next = local.links.map(link=>{
    const name = names.get(link.id);
    if (!name || name === link.journalName) return link;
    changed = true;
    return {...link,journalName:name};
  });
  if (changed) {
    try { local.links=next;persistStudentJournalSyncState(local); }
    catch { /* Names from the current refresh are still available in memory. */ }
  }
  return next;
}
function renderStudentBalance(links,period=monthlyFocusPeriod()) {
  cabinetElement('studentBalancePeriod').textContent = period.label;
  cabinetElement('studentBalanceTable').hidden = !links.length;
  const rows = new Map(studentBalanceRows.map(row=>[row.id,row]));
  cabinetElement('studentBalanceRows').innerHTML = links.map((link,index)=>{
    const row = rows.get(link.id);
    const student = row?.student;
    const name = journalDisplayName(link,student) || 'Ученик ' + (index + 1);
    const price = student?.price;
    const amount = price !== '' && price != null && Number.isFinite(Number(price)) ? studentBalanceNumber.format(Number(price))+' ₽' : '—';
    const remaining = student ? journalLessonsRemaining(student.months,period.key) : null;
    return `<tr><th scope="row">${esc(name)}${row?.failed ? '<small>Ссылка недоступна</small>' : ''}</th>
      <td>${amount}</td><td${remaining !== null && remaining <= 0 ? ' class="student-balance-low"' : ''}>${remaining === null ? '—' : studentBalanceNumber.format(remaining)}</td>
      <td><div class="student-row-actions"><button class="btn ghost" type="button" data-student-rename="${index}" aria-label="${esc('Изменить имя: '+name)}" title="Изменить имя">✎</button><button class="btn ghost" type="button" data-student-disconnect="${index}" aria-label="${esc('Отключить: '+name)}" title="Отключить">×</button></div></td></tr>`;
  }).join('');
}
function setStudentBalanceBusy(busy) {
  studentBalanceBusy = busy;
  cabinetElement('studentBalanceRefresh').disabled = busy || !readStudentBalanceLinks().length;
  cabinetElement('studentBalanceForm').querySelector('[type=submit]').disabled = busy || !studentJournalAccount;
  document.querySelectorAll('[data-student-disconnect],[data-student-rename]').forEach(button=>button.disabled=busy);
  if(!busy&&studentRefreshPending){studentRefreshPending=false;if(!cabinetElement('studentBalancePanel').hidden)queueMicrotask(refreshStudentBalance);}
}
async function refreshStudentBalance() {
  if (studentBalanceBusy) return;
  const status = cabinetElement('studentBalanceStatus');
  const account = studentJournalAccount;
  let links = readStudentBalanceLinks();
  renderStudentBalance(links);
  if (!links.length) {
    status.textContent = account ? 'Подключи первую личную ссылку, чтобы увидеть баланс.' : 'Войди в планнер, чтобы подключить журнал.';
    setStudentBalanceBusy(false);
    return;
  }
  setStudentBalanceBusy(true);
  status.textContent = 'Обновляю данные из журнала…';
  try {
    let archive;
    const source = link=>window.PlannerLessons?.source(link,account,()=>archive??=loadJournalBundle()) ?? (archive??=loadJournalBundle());
    const rows = await Promise.all(links.map(async link=>{
      try { return {id:link.id,student:await readJournalStudent(await source(link),link)}; }
      catch { return {id:link.id,failed:true}; }
    }));
    if (account !== studentJournalAccount) return;
    studentBalanceRows = rows;
    links = rememberJournalNames(links,rows);
    status.textContent = studentBalanceRows.some(row=>row.failed)
      ? 'Часть записей недоступна. При необходимости подключи актуальную ссылку.'
      : 'Данные из «Учёта оплаты» обновлены.';
  } catch {
    if (account !== studentJournalAccount) return;
    status.textContent = studentBalanceRows.length
      ? 'Журнал недоступен. Показаны данные последней загрузки.'
      : 'Журнал недоступен. Попробуй обновить ещё раз.';
  } finally {
    if (account === studentJournalAccount) {
      renderStudentBalance(readStudentBalanceLinks());
      setStudentBalanceBusy(false);
    }
  }
}
function openStudentBalance() {
  cabinetElement('studentBalanceSetup').open = !readStudentBalanceLinks().length;
  void refreshStudentBalance();
}
function initializeStudentBalance() {
  const form = cabinetElement('studentBalanceForm');
  if (!form) return;
  const input = form.elements.namedItem('link');
  const status = cabinetElement('studentBalanceFormStatus');
  const nameDialog = cabinetElement('studentNameDialog');
  const nameInput = cabinetElement('studentNameInput');
  const nameStatus = cabinetElement('studentNameStatus');
  let editingStudent = null;
  cabinetElement('studentNameClose').onclick = () => nameDialog.close();
  cabinetElement('studentNameForm').onsubmit = event=>{
    event.preventDefault();
    if (!editingStudent || editingStudent.account !== studentJournalAccount) return;
    const links = readStudentBalanceLinks();
    const link = links.find(item=>item.id===editingStudent.id);
    if (!link) {
      nameDialog.close();
      return;
    }
    const alias = cleanJournalName(nameInput.value);
    if (alias) link.alias = alias;
    else delete link.alias;
    try {
      writeStudentBalanceLinks(links);
    } catch {
      nameStatus.textContent = 'Браузер не смог сохранить имя.';
      return;
    }
    nameDialog.close();
    renderStudentBalance(links);
    cabinetElement('studentBalanceRows').querySelector('[data-student-rename="' + links.indexOf(link) + '"]')?.focus();
  };
  cabinetElement('treasuryStudentBalance').onclick = () => openCabinetFloating('students');
  cabinetElement('studentBalanceRefresh').onclick = refreshStudentBalance;
  cabinetElement('cabinetFloating').addEventListener('close',()=>{
    input.value = '';
    status.textContent = '';
  });
  form.onsubmit = async event=>{
    event.preventDefault();
    if (studentBalanceBusy || !studentJournalAccount) return;
    const account = studentJournalAccount;
    const link = journalLinkParts(input.value);
    if (!link) {
      status.textContent = 'Вставь полную личную ссылку ученика из «Учёта оплаты».';
      return;
    }
    const links = readStudentBalanceLinks();
    if (links.some(saved=>saved.id===link.id && saved.key===link.key)) {
      input.value = '';
      status.textContent = 'Эта ссылка уже подключена.';
      return;
    }
    setStudentBalanceBusy(true);
    status.textContent = 'Проверяю ссылку…';
    try {
      const records = await (window.PlannerLessons?.source(link,account,loadJournalBundle) ?? loadJournalBundle());
      const student = await readJournalStudent(records,link);
      if (account !== studentJournalAccount) return;
      const latest=readStudentBalanceLinks();
      const previous = latest.find(saved=>saved.id===link.id);
      const connected = {...previous,...link};
      const name = cleanJournalName(student.name);
      if (name) connected.journalName = name;
      const next = previous ? latest.map(saved=>saved===previous ? connected : saved) : [...latest,connected];
      writeStudentBalanceLinks(next);
      studentBalanceRows = [...studentBalanceRows.filter(row=>row.id!==link.id),{id:link.id,student}];
      input.value = '';
      status.textContent = 'Ученик подключён.';
      cabinetElement('studentBalanceStatus').textContent = '';
      renderStudentBalance(next);
    } catch {
      if (account === studentJournalAccount) status.textContent = 'Не удалось подключить. Проверь личную ссылку и доступ к журналу.';
    } finally {
      if (account === studentJournalAccount) setStudentBalanceBusy(false);
    }
  };
  cabinetElement('studentBalanceRows').onclick = event=>{
    const button = event.target.closest('[data-student-disconnect],[data-student-rename]');
    if (!button || studentBalanceBusy) return;
    const links = readStudentBalanceLinks();
    if (button.hasAttribute('data-student-rename')) {
      const link = links[Number(button.dataset.studentRename)];
      if (!link) return;
      const student = studentBalanceRows.find(row=>row.id===link.id)?.student;
      editingStudent = {id:link.id,account:studentJournalAccount};
      nameInput.value = cleanJournalName(link.alias);
      nameInput.placeholder = journalDisplayName({...link,alias:''},student) || 'Например, Анна';
      nameStatus.textContent = '';
      nameDialog.showModal();
      nameInput.focus();
      return;
    }
    const [removed] = links.splice(Number(button.dataset.studentDisconnect),1);
    if (!removed) return;
    writeStudentBalanceLinks(links);
    studentBalanceRows = studentBalanceRows.filter(row=>row.id!==removed.id);
    status.textContent = 'Ссылка отключена в твоём аккаунте.';
    renderStudentBalance(links);
    setStudentBalanceBusy(false);
    if (!links.length) cabinetElement('studentBalanceSetup').open = true;
  };
}

let utilityPeriod;
let utilityObjectId = "";
function utilityObjectMonths() {
  const object = state.utilityObjects.find(item=>item.id===utilityObjectId);
  if (!object) { utilityObjectId=""; return state.utilityMonths; }
  return object.months;
}
const defaultUtilities = ['Электричество','Холодная вода','Горячая вода','Отопление','Газ','Содержание жилья','Капремонт','Вывоз мусора'];
function utilityMonthRows(period,create=true) {
  const months = utilityObjectMonths();
  if (!months[period]) {
    const previous = Object.keys(months).filter(key=>key<period).sort().at(-1);
    const names = previous ? months[previous].map(row=>row.name) : defaultUtilities;
    const rows=names.map(name=>({name,amount:null,due:'',paidDate:''}));
    // A month preview is not a recorded bill. Materialize only on an explicit edit.
    if(!create)return rows;
    months[period]=rows;
  }
  return months[period];
}
function renderUtilityTotals(rows) {
  const amount = rows.reduce((sum,row)=>sum+(row.amount??0),0);
  const paid = rows.reduce((sum,row)=>sum+(row.paidDate ? row.amount??0 : 0),0);
  cabinetElement('utilityTotals').innerHTML = [['К оплате',amount],['Оплачено',paid],['Осталось',amount-paid]].map(([label,value])=>`<div class="budget-kpi"><span>${label}</span><strong>${budgetMoney(value)}</strong></div>`).join('');
}
function renderUtilities() {
  if (!utilityPeriod) return;
  const rows = utilityMonthRows(utilityPeriod,false);
  const select=cabinetElement('utilityObjectSelect');
  select.innerHTML='<option value="">Основной объект</option>'+state.utilityObjects.map(object=>'<option value="'+esc(object.id)+'">'+esc(object.name)+'</option>').join('');
  select.value=utilityObjectId;
  cabinetElement('utilityTitle').textContent = mandatoryMonthTitle(utilityPeriod);
  cabinetElement('utilityMonth').value = utilityPeriod;
  cabinetElement('utilityPrev').disabled = utilityPeriod <= '1900-01';
  cabinetElement('utilityNext').disabled = utilityPeriod >= '9998-12';
  cabinetElement('utilityRows').innerHTML = rows.map((row,index)=>`<tr data-utility-row="${index}">
    <td><input data-utility-field="name" aria-label="Услуга" maxlength="120" value="${esc(row.name)}"></td>
    <td><input data-utility-field="amount" aria-label="Сумма" inputmode="decimal" value="${row.amount==null?'':row.amount/100}" placeholder="—"></td>
    <td><input data-utility-field="due" aria-label="Срок оплаты" type="date" value="${esc(row.due||'')}"></td>
    <td><input data-utility-field="paid" aria-label="${esc('Оплачено: '+row.name)}" type="checkbox" ${row.paidDate?'checked':''}></td>
    <td><input data-utility-field="paidDate" aria-label="Дата оплаты" type="date" value="${esc(row.paidDate||'')}"></td>
    <td><button class="icon-btn" type="button" data-utility-delete aria-label="Удалить услугу">×</button></td>
  </tr>`).join('');
  renderUtilityTotals(rows);
}
function initializeUtilities() {
  utilityPeriod=cabinetPeriod||localPlannerDate().slice(0,7);
  const host = cabinetElement('utilityRows');
  const objectForm=cabinetElement('utilityObjectForm');
  const objectName=objectForm.elements.namedItem('name');
  cabinetElement('utilityObjectSelect').onchange=event=>{
    utilityObjectId=event.target.value;
    renderUtilities();
  };
  cabinetElement('utilityObjectAdd').onclick=()=>{
    objectForm.hidden=false;
    objectName.focus();
  };
  cabinetElement('utilityObjectCancel').onclick=()=>{
    objectForm.hidden=true;
    objectName.value='';
  };
  objectForm.onsubmit=event=>{
    event.preventDefault();
    const name=objectName.value.trim();
    if (!name) return;
    const object={id:crypto.randomUUID(),name,months:{}};
    state.utilityObjects.push(object);
    utilityObjectId=object.id;
    objectForm.hidden=true;
    objectName.value='';
    renderUtilities();
    save();
  };
  const changeMonth = period => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||period<'1900-01'||period>'9998-12') return;
    utilityPeriod=period;
    renderUtilities();
  };
  cabinetElement('utilityPrev').onclick=()=>changeMonth(shiftMandatoryMonth(utilityPeriod,-1));
  cabinetElement('utilityNext').onclick=()=>changeMonth(shiftMandatoryMonth(utilityPeriod,1));
  cabinetElement('utilityToday').onclick=()=>changeMonth(localPlannerDate().slice(0,7));
  cabinetElement('utilityMonth').onchange=e=>changeMonth(e.target.value);
  cabinetElement('utilityAddForm').onsubmit=event=>{
    event.preventDefault();
    const input=event.currentTarget.elements.namedItem('name');
    const name=input.value.trim();
    if (!name) return;
    utilityMonthRows(utilityPeriod).push({name,amount:null,due:'',paidDate:''});
    save();input.value='';renderUtilities();
  };
  host.onchange=event=>{
    const input=event.target;
    const field=input.dataset.utilityField;
    if (!field) return;
    const index=Number(input.closest('[data-utility-row]').dataset.utilityRow);
    const preview=utilityMonthRows(utilityPeriod,false)[index];
    if(!preview)return;
    const amount=field==='amount'&&input.value.trim()?budgetParseCents(input.value):null;
    if(field==='amount'&&input.value.trim()&&amount===null){
      input.value=preview.amount==null?'':preview.amount/100;
      toast('Проверь сумму');return;
    }
    const rows=utilityMonthRows(utilityPeriod),row=rows[index];
    if (field==='amount') {
      row.amount=amount;
    } else if (field==='paid') {
      row.paidDate=input.checked?(row.paidDate||localPlannerDate()):'';
    } else {
      row[field]=input.value.trim();
    }
    save();
    if (field==='paid'||field==='paidDate') renderUtilities();
    else renderUtilityTotals(rows);
  };
  host.onclick=event=>{
    const button=event.target.closest('[data-utility-delete]');
    if (!button) return;
    deleteWithUndo(utilityMonthRows(utilityPeriod),Number(button.closest('[data-utility-row]').dataset.utilityRow),renderUtilities,'Услуга удалена');
  };
  renderUtilities();
}

function initializePlannerCalendar() {
  const dialog = cabinetElement('plannerDateDialog');
  const grid = cabinetElement('plannerDateGrid');
  let source = null;
  let period = '';
  const monthLabel = new Intl.DateTimeFormat('ru-RU',{month:'long',timeZone:'UTC'});
  const monthSelect=cabinetElement('plannerDateMonthSelect');
  const yearInput=cabinetElement('plannerDateYear');
  monthSelect.innerHTML=Array.from({length:12},(_,i)=>'<option value=+(i+1)+>'+monthLabel.format(new Date(Date.UTC(2026,i,1)))+'</option>').join('');
  const shortLabel = new Intl.DateTimeFormat('ru-RU',{month:'short',timeZone:'UTC'});
  const keyFor = (year,month) => String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0');
  const inRange = value => (!source.min || value>=source.min) && (!source.max || value<=source.max);
  const monthMode = () => source.type==='month';
  const todayValue = () => monthMode()?localPlannerDate().slice(0,7):localPlannerDate();
  function choose(value) {
    if (!source || (value && !inRange(value))) return;
    const input=source;
    dialog.close();
    if (input.value===value) return;
    input.value=value;
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function cell(value,label,outside=false) {
    return `<button type="button" data-calendar-value="${value}" aria-pressed="${source.value===value}" class="${todayValue()===value?'calendar-current':''}${outside?' calendar-outside':''}" ${inRange(value)?'':'disabled'}>${esc(label)}</button>`;
  }
  function render() {
    const [year,month]=period.split('-').map(Number);
    grid.classList.toggle('month-mode',monthMode());
    cabinetElement('plannerDateTitle').textContent=monthMode()?'Выбрать месяц':'Выбрать дату';
    monthSelect.hidden=monthMode();
    monthSelect.value=String(month);
    yearInput.value=String(year);
    if (monthMode()) {
      grid.innerHTML=Array.from({length:12},(_,i)=>{
        const value=keyFor(year,i+1);
        return cell(value,shortLabel.format(new Date(value+'-01T12:00Z')));
      }).join('');
    } else {
      const first=new Date(period+'-01T12:00Z');
      const offset=(first.getUTCDay()+6)%7;
      grid.innerHTML=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(label=>'<span class="calendar-weekday">'+label+'</span>').join('')+
        Array.from({length:42},(_,i)=>{const value=shiftPlannerDate(period+'-01',i-offset);return cell(value,Number(value.slice(-2)),value.slice(0,7)!==period);}).join('');
    }
    cabinetElement('plannerDateToday').disabled=!inRange(todayValue());
    cabinetElement('plannerDateClear').hidden=source.required||monthMode();
  }
  function open(input) {
    if (dialog.open||input.disabled||input.readOnly) return;
    source=input;
    period=(input.value||localPlannerDate()).slice(0,7);
    render();
    dialog.showModal();
    grid.querySelector('[aria-pressed=true]:not(:disabled),button:not(:disabled)')?.focus();
  }
  const isDate = target => target instanceof HTMLInputElement && ['date','month'].includes(target.type) && !target.disabled && !target.readOnly;
  document.addEventListener('click',event=>{
    if (!isDate(event.target)) return;
    event.preventDefault();
    open(event.target);
  },true);
  document.addEventListener('keydown',event=>{
    if (!isDate(event.target)||!(event.key==='Enter'||event.key===' '||(event.altKey&&event.key==='ArrowDown'))) return;
    event.preventDefault();
    open(event.target);
  },true);
  function shift(delta) {
    const [year,month]=period.split('-').map(Number);
    const date=new Date(Date.UTC(year,month-1+(monthMode()?12*delta:delta),1));
    const next=keyFor(date.getUTCFullYear(),date.getUTCMonth()+1);
    if (next<'1900-01'||next>'9998-12') return;
    period=next;
    render();
  }
  monthSelect.onchange=()=>{period=keyFor(Number(period.slice(0,4)),Number(monthSelect.value));render();};
  yearInput.onchange=()=>{const year=Number(yearInput.value);if(Number.isInteger(year)&&year>=1900&&year<=9998)period=keyFor(year,Number(period.slice(5)));render();};
  cabinetElement('plannerDatePrev').onclick=()=>shift(-1);
  cabinetElement('plannerDateNext').onclick=()=>shift(1);
  cabinetElement('plannerDateClose').onclick=()=>dialog.close();
  cabinetElement('plannerDateToday').onclick=()=>choose(todayValue());
  cabinetElement('plannerDateClear').onclick=()=>choose('');
  grid.onclick=event=>{
    const button=event.target.closest('[data-calendar-value]');
    if (button&&!button.disabled) choose(button.dataset.calendarValue);
  };
}

const cabinetBlockLabels = {
  today:'Сегодня',monthlyGoals:'Фокус текущего месяца',priorities:'Приоритеты месяца',yearGoals:'Обзор целей',
  development:'Моё развитие',plans:'Планы на месяц',savings:'Готовность копилок',
  debt:'Кредит',money:'Финансовая сводка',expenses:'Структура расходов'
};
function normalizedCabinetLayout(layout=state.cabinetLayout) {
  const keys=Object.keys(cabinetBlockLabels);
  const stored=Array.isArray(layout?.order)?layout.order:[];
  const order=[...new Set([...stored.filter(key=>keys.includes(key)),...keys])];
  const hidden=(Array.isArray(layout?.hidden)?layout.hidden:[]).filter(key=>keys.includes(key));
  return {order,hidden:[...new Set(hidden)]};
}
function renderCabinetLayout() {
  const layout=normalizedCabinetLayout();
  const host=cabinetElement('cabinetBlocks');
  const children=new Map([...host.children].map(el=>[el.dataset.cabinetBlock,el]));
  layout.order.forEach((key,index)=>{
    const block=children.get(key);
    if(!block)return;
    if(host.children[index]!==block)host.insertBefore(block,host.children[index]||null);
    block.hidden=layout.hidden.includes(key);
  });
}
function initializeCabinetLayout() {
  const dialog=cabinetElement('cabinetLayoutDialog');
  const list=cabinetElement('cabinetLayoutList');
  let draft;
  let dragged='';
  function render() {
    list.innerHTML=draft.order.map((key,index)=>`<div class="cabinet-layout-row" data-layout-key="${key}">
      <span class="cabinet-layout-handle" title="Перетащить блок" draggable="true" aria-hidden="true">⋮⋮</span><label><input type="checkbox" data-layout-visible ${draft.hidden.includes(key)?'':'checked'}><span>${cabinetBlockLabels[key]}</span></label>
      <button class="btn ghost" type="button" data-layout-move="-1" aria-label="Выше: ${cabinetBlockLabels[key]}" ${index===0?'disabled':''}>↑</button>
      <button class="btn ghost" type="button" data-layout-move="1" aria-label="Ниже: ${cabinetBlockLabels[key]}" ${index===draft.order.length-1?'disabled':''}>↓</button>
    </div>`).join('');
  }
  function move(key,to) {
    const from=draft.order.indexOf(key);
    if(from<0||to<0||to>=draft.order.length||from===to)return;
    draft.order.splice(from,1);
    draft.order.splice(to,0,key);
    render();
  }
  cabinetElement('cabinetLayoutOpen').onclick=()=>{draft=normalizedCabinetLayout();render();dialog.showModal();};
  cabinetElement('cabinetLayoutClose').onclick=()=>dialog.close();
  cabinetElement('cabinetLayoutReset').onclick=()=>{draft=normalizedCabinetLayout({});render();};
  cabinetElement('cabinetLayoutSave').onclick=()=>{state.cabinetLayout=normalizedCabinetLayout(draft);state.cabinetLayout.version=30;save();renderCabinetLayout();dialog.close();};
  list.onchange=event=>{
    if(!event.target.matches('[data-layout-visible]'))return;
    const key=event.target.closest('[data-layout-key]').dataset.layoutKey;
    draft.hidden=event.target.checked?draft.hidden.filter(item=>item!==key):[...draft.hidden,key];
  };
  list.onclick=event=>{
    const button=event.target.closest('[data-layout-move]');
    if(!button)return;
    const key=button.closest('[data-layout-key]').dataset.layoutKey;
    move(key,draft.order.indexOf(key)+Number(button.dataset.layoutMove));
    list.querySelector('[data-layout-key="'+key+'"] button[data-layout-move="'+button.dataset.layoutMove+'"]:not(:disabled)')?.focus();
  };
  list.ondragstart=event=>{
    const row=event.target.closest('[data-layout-key]');
    if(!row)return;
    dragged=row.dataset.layoutKey;
    event.dataTransfer.effectAllowed='move';
    event.dataTransfer.setData('text/plain',dragged);
  };
  list.ondragover=event=>{
    const row=event.target.closest('[data-layout-key]');
    if(!dragged||!row)return;
    event.preventDefault();
    list.querySelector('.layout-drop-target')?.classList.remove('layout-drop-target');
    row.classList.add('layout-drop-target');
  };
  list.ondrop=event=>{
    const row=event.target.closest('[data-layout-key]');
    if(!dragged||!row)return;
    event.preventDefault();move(dragged,draft.order.indexOf(row.dataset.layoutKey));dragged='';
  };
  list.ondragend=()=>{dragged='';list.querySelector('.layout-drop-target')?.classList.remove('layout-drop-target');};
}
function debtTotals() {
  const credit=state.creditTracker;
  const initial=credit.initialCents??0;
  const paid=credit.payments.reduce((sum,payment)=>sum+payment.amountCents,0);
  const remaining=Math.max(0,initial-paid);
  const percent=initial>0?Math.min(100,paid/initial*100):0;
  return {initial,paid,remaining,percent};
}
function renderDebtTracker() {
  const {initial,paid,remaining,percent}=debtTotals();
  const strip=cabinetElement('cabinetDebtStrip');
  strip.hidden=normalizedCabinetLayout().hidden.includes('debt');
  strip.dataset.debtLevel=remaining>5000000?'high':'low';
  cabinetElement('cabinetDebtRemaining').textContent='Осталось '+budgetMoney(remaining);
  cabinetElement('cabinetDebtPaid').textContent='Погашено '+budgetMoney(paid)+' из '+budgetMoney(initial);
  cabinetElement('cabinetDebtFill').style.width=percent+'%';
  cabinetElement('cabinetDebtTrack').setAttribute('aria-valuenow',String(Math.round(percent)));
  cabinetElement('cabinetDebtTrack').setAttribute('aria-valuetext',budgetMoney(paid)+' из '+budgetMoney(initial));
  cabinetElement('cabinetDebtTotals').innerHTML=[['Кредит',initial],['Погашено',paid],['Осталось',remaining]].map(([label,value])=>`<div class="budget-kpi"><span>${label}</span><strong>${budgetMoney(value)}</strong></div>`).join('');
  const history=cabinetElement('cabinetDebtHistory');
  history.hidden=!state.creditTracker.payments.length;
  cabinetElement('cabinetDebtRows').innerHTML=state.creditTracker.payments.map(payment=>`<tr><td>${esc(payment.date.split('-').reverse().join('.'))}</td><td>${budgetMoney(payment.amountCents)}</td><td><button class="icon-btn" type="button" data-debt-delete="${esc(payment.id)}" aria-label="Удалить платёж">×</button></td></tr>`).join('');
  cabinetElement('cabinetDebtPaymentForm').querySelector('[type=submit]').disabled=remaining<=0;
}
function initializeDebtTracker() {
  const dialog=cabinetElement('cabinetDebtDialog');
  const initialInput=cabinetElement('cabinetDebtAmount');
  const form=cabinetElement('cabinetDebtPaymentForm');
  const message=cabinetElement('cabinetDebtMessage');
  const amount=form.elements.namedItem('amount');
  const date=form.elements.namedItem('date');
  const open=()=>{
    initialInput.value=state.creditTracker.initialCents==null?'':String(state.creditTracker.initialCents/100);
    amount.value='';date.value=localPlannerDate();message.textContent='';
    renderDebtTracker();dialog.showModal();
  };
  cabinetElement('cabinetDebtOpen').onclick=open;
  cabinetElement('cabinetDebtDetails').onclick=open;
  cabinetElement('cabinetDebtClose').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{if(document.body.dataset.view==='overview')renderBudgetDashboard()});
  cabinetElement('cabinetDebtAmountForm').onsubmit=event=>{
    event.preventDefault();
    const value=budgetParseCents(initialInput.value);
    if(value===null||value<debtTotals().paid){message.textContent='Укажи корректную сумму не меньше уже погашенной.';return;}
    state.creditTracker.initialCents=value;
    save();renderDebtTracker();message.textContent='Сумма сохранена.';
  };
  form.onsubmit=event=>{
    event.preventDefault();
    const value=budgetParseCents(amount.value);
    if(value===null||value<=0||value>debtTotals().remaining){message.textContent='Введи сумму больше нуля и не больше остатка.';return;}
    if(!date.value||!date.checkValidity())return;
    state.creditTracker.payments.push({id:crypto.randomUUID(),date:date.value,amountCents:value});
    save();amount.value='';renderDebtTracker();
    message.textContent=debtTotals().remaining===0?'Кредит погашен! Полоска скрыта.':'Платёж сохранён.';
  };
  cabinetElement('cabinetDebtRows').onclick=event=>{
    const button=event.target.closest('[data-debt-delete]');
    if(!button||!confirm('Удалить запись о платеже? Остаток кредита будет пересчитан.'))return;
    state.creditTracker.payments=state.creditTracker.payments.filter(payment=>payment.id!==button.dataset.debtDelete);
    save();renderDebtTracker();message.textContent='Платёж удалён.';
  };
}

/* Financial overview and category administration */
let dashboardPeriod;
function closePlannerSidebar(){
  document.body.classList.remove('sidebar-open');
  cabinetElement('sidebarToggle').setAttribute('aria-expanded','false');
  cabinetElement('sidebarBackdrop').hidden=true;
}
function initializeBudgetDashboard(){
  dashboardPeriod=monthlyFocusPeriod().key;
  const change=key=>{
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)||key<'1900-01'||key>'9998-12')return;
    dashboardPeriod=key;renderBudgetDashboard();
  };
  cabinetElement('dashMonth').onchange=e=>change(e.target.value);
  cabinetElement('dashPrev').onclick=()=>change(shiftMandatoryMonth(dashboardPeriod,-1));
  cabinetElement('dashNext').onclick=()=>change(shiftMandatoryMonth(dashboardPeriod,1));
  cabinetElement('dashNow').onclick=()=>change(monthlyFocusPeriod().key);
  cabinetElement('sidebarToggle').onclick=()=>{
    if(document.body.classList.contains('sidebar-open'))return closePlannerSidebar();
    document.body.classList.add('sidebar-open');
    cabinetElement('sidebarToggle').setAttribute('aria-expanded','true');
    cabinetElement('sidebarBackdrop').hidden=false;
  };
  cabinetElement('sidebarBackdrop').onclick=closePlannerSidebar;
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closePlannerSidebar()});
  const go=panel=>{openPlannerView('treasury');selectTreasuryPanel(panel)};
  cabinetElement('dashSalary').onclick=()=>{go('salary');salaryPeriod=dashboardPeriod;renderSalaryMonth()};
  cabinetElement('dashExpense').onclick=()=>{go('expenses');renderExpenseBudget(dashboardPeriod);cabinetElement('budgetExpenseAmount').focus()};
  cabinetElement('dashSavingsOpen').onclick=()=>openPlannerView('savings52');
  cabinetElement('dashDebtOpen').onclick=()=>cabinetElement('cabinetDebtOpen').click();
  const openCategories=()=>{renderExpenseCategoryEditor();cabinetElement('expenseCategoryDialog').showModal()};
  cabinetElement('dashCategories').onclick=openCategories;
  cabinetElement('budgetCategories').onclick=openCategories;
  cabinetElement('categoryClose').onclick=()=>cabinetElement('expenseCategoryDialog').close();
  cabinetElement('categoryAdd').onsubmit=e=>{
    e.preventDefault();const fields=e.target.elements, name=fields.name.value.trim(),plan=budgetParseCents(fields.plan.value);
    if(!name||plan===null){toast('Проверь название и сумму');return}
    if(!Array.isArray(state.expenseCategories))state.expenseCategories=clone(allExpenseCategories());
    const id=crypto.randomUUID();
    state.expenseCategories.push({id,name,group:fields.group.value.trim(),planCents:plan});
    const key=document.body.dataset.view==='overview'?dashboardPeriod:budgetPeriod;
    for(const [month,record] of Object.entries(state.expenseBudgets||{}))record.plans[id]=month>=key?plan:0;
    ensureExpenseBudget(key);state.expenseBudgets[key].plans[id]=plan;
    e.target.reset();fields.plan.value='0';commitExpenseCategories();
  };
}
function commitExpenseCategories(){
  save();renderExpenseBudget();renderBudgetDashboard();renderExpenseCategoryEditor();toast();
}
function renderExpenseCategoryEditor(){
  const target=cabinetElement('categoryList');target.replaceChildren();
  allExpenseCategories().forEach(category=>{
    const form=document.createElement('form');form.className='category-editor-row';
    form.innerHTML='<label>Название<input name="name" required maxlength="120"></label><label>Группа<input name="group" maxlength="120"></label><label>План, ₽<input name="plan" required inputmode="decimal"></label><div class="helper-edit-actions"><button class="btn secondary" type="submit">Сохранить</button><button class="btn ghost" type="button" data-archive></button></div>';
    const f=form.elements;f.name.value=category.name;f.group.value=category.group||'';f.plan.value=String(category.planCents/100);
    const archive=form.querySelector('[data-archive]');archive.textContent=category.archived?'Восстановить':'Удалить';form.classList.toggle('archived',!!category.archived);
    const get=()=>{if(!Array.isArray(state.expenseCategories))state.expenseCategories=clone(allExpenseCategories());return state.expenseCategories.find(c=>c.id===category.id)};
    form.onsubmit=e=>{
      e.preventDefault();const name=f.name.value.trim(),plan=budgetParseCents(f.plan.value);
      if(!name||plan===null){toast('Проверь название и сумму');return}
      const item=get(),oldPlan=item.planCents;
      Object.assign(item,{name,group:f.group.value.trim(),planCents:plan});
      const current=document.body.dataset.view==='overview'?dashboardPeriod:budgetPeriod;
      if(plan!==oldPlan){ensureExpenseBudget(current);state.expenseBudgets[current].plans[item.id]=plan}
      commitExpenseCategories();
    };
    archive.onclick=()=>{
      if(!category.archived&&!confirm('Удалить категорию из новых расходов? История сохранится.'))return;
      const item=get();item.archived=!item.archived;commitExpenseCategories();
    };
    target.append(form);
  });
}
function renderBudgetDashboard(){
  if(!dashboardPeriod)return;
  const key=dashboardPeriod, year=key.slice(0,4), finance=financeMonthData(key), summary=treasuryOverviewData(key);
  cabinetElement('dashMonth').value=key;cabinetElement('dashYear').textContent=year;
  cabinetElement('dashNow').disabled=key===monthlyFocusPeriod().key;
  const priorKey=Object.keys(state.expenseBudgets||{}).filter(k=>k<key).sort().at(-1);
  const prior=state.expenseBudgets?.[priorKey];
  const record=state.expenseBudgets?.[key]||{plans:Object.fromEntries(activeExpenseCategories().map(c=>[c.id,prior?.plans?.[c.id]??c.planCents])),expenses:[]};
  const totals=expenseBudgetTotals(record);
  const fmt=budgetMoney;
  cabinetElement('dashKpis').innerHTML=[['Доход',finance.hasIncome?fmt(finance.income):'—'],['План расходов',fmt(totals.plan)],['Потрачено',fmt(totals.actual)],['Результат месяца',finance.hasIncome?fmt(summary.balance):'—']].map(([label,value])=>'<div class="budget-kpi"><span>'+label+'</span><strong>'+value+'</strong></div>').join('');
  cabinetElement('dashIncome').innerHTML=financeTable(finance.incomes,'Источник',finance.income,'Доходы пока не внесены');
  cabinetElement('dashPie').innerHTML=financePie(finance.expenses,'Расходы за '+mandatoryMonthTitle(key)).replace('</svg>','<circle cx="110" cy="110" r="55" fill="var(--panel-strong)"/></svg>');
  if(!window.PlannerQuarterlyBudget?.renderTable?.(key)){
  const body=cabinetElement('dashRows');body.replaceChildren();
  totals.rows.forEach(row=>{
    const tr=document.createElement('tr');
    tr.innerHTML='<th scope="row">'+esc(row.name)+(row.archived?' · архив':'')+'</th><td>'+esc(row.group||'—')+'</td><td>'+cabinetPercent.format(totals.plan?row.plan/totals.plan*100:0)+'%</td><td><input inputmode="decimal" aria-label="План '+esc(row.name)+'" value="'+row.plan/100+'"></td><td>'+fmt(row.actual)+'</td><td class="'+(row.remaining<0?'budget-over-text':'')+'">'+fmt(row.remaining)+'</td>';
    const input=tr.querySelector('input');input.onchange=()=>{
      const cents=budgetParseCents(input.value);if(cents===null){input.value=row.plan/100;toast('Проверь сумму');return}
      ensureExpenseBudget(key);state.expenseBudgets[key].plans[row.id]=cents;save();renderBudgetDashboard();
    };body.append(tr);
  });
  }
  const savings=cabinetSavings(key).charts.filter(c=>!c.archived);
  cabinetElement('dashSavings').innerHTML=savings.length?savings.map(c=>'<div class="dash-progress"><div class="row-between"><strong>'+esc(c.name)+'</strong><span>'+fmt(c.saved)+' / '+fmt(c.target)+'</span></div><progress max="'+Math.max(1,c.target)+'" value="'+Math.min(c.saved,Math.max(1,c.target))+'"></progress></div>').join(''):'<p class="small">Нет активных копилок</p>';
  const debt=debtTotals();
  cabinetElement('dashDebt').innerHTML=debt.initial?'<p>Осталось <strong>'+fmt(debt.remaining)+'</strong></p><progress max="100" value="'+debt.percent+'"></progress><p class="small">Погашено '+fmt(debt.paid)+' · текущий остаток</p>':'<p class="small">Кредит не задан</p>';
  const annual=financeYearData(year);
  cabinetElement('dashAnnual').innerHTML='<div class="scrollbox"><table class="finance-table"><thead><tr><th>Месяц</th><th>Доходы</th><th>Расходы</th><th>Разница</th></tr></thead><tbody>'+annual.months.map(m=>'<tr><th>'+esc(mandatoryMonthTitle(m.key))+'</th><td>'+fmt(m.income)+'</td><td>'+fmt(m.expense)+'</td><td>'+fmt(m.income-m.expense)+'</td></tr>').join('')+'</tbody><tfoot><tr><th>Итого</th><td>'+fmt(annual.income)+'</td><td>'+fmt(annual.expense)+'</td><td>'+fmt(annual.income-annual.expense)+'</td></tr></tfoot></table></div>'+financePair(annual,year);
}
