/* Magic Planner build: 8 */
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
const cabinetShortMonth = new Intl.DateTimeFormat('ru-RU', {month:'short', timeZone:'UTC'});
const cabinetPercent = new Intl.NumberFormat('ru-RU', {maximumFractionDigits:1});

function cabinetSavings(period) {
  const {pots, history} = state.savings52;
  const unique = new Map([...history, ...pots].map(pot => [pot.id, pot]));
  const monthly = new Map();
  let undated = 0;
  let datedTotal = 0;
  for (const pot of unique.values()) {
    for (const cell of pot.cells) {
      if (!cell.done) continue;
      const key = String(cell.paidDate || '').slice(0, 7);
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(key)) {
        monthly.set(key, (monthly.get(key) || 0) + cell.amountCents);
        if (key <= period) datedTotal += cell.amountCents;
      } else {
        undated += cell.amountCents;
      }
    }
  }
  return {monthly, datedTotal, undated};
}

function renderCabinetMetrics(finance, savings) {
  const previous = financeMonthData(shiftMandatoryMonth(cabinetPeriod, -1));
  const balance = finance.income - finance.expense;
  const currentSavings = savings.monthly.get(cabinetPeriod) || 0;
  const includeUndated = cabinetPeriod === localPlannerDate().slice(0, 7);
  const totalSavings = savings.datedTotal + (includeUndated ? savings.undated : 0);
  const metrics = [
    {label:'Доходы', icon:'↓', value:finance.hasIncome ? finance.income : null,
      change:finance.hasIncome && previous.hasIncome ? finance.income - previous.income : null, target:'salary'},
    {label:'Расходы', icon:'↑', value:finance.expense,
      change:finance.hasExpenses && previous.hasExpenses ? finance.expense - previous.expense : null, target:'expenses'},
    {label:'Остаток', icon:'≋', value:finance.hasIncome || finance.hasExpenses ? balance : null,
      change:(finance.hasIncome || finance.hasExpenses) && (previous.hasIncome || previous.hasExpenses)
        ? balance - (previous.income - previous.expense) : null, target:'overview'},
    {label:'Накопления', icon:'◎', value:totalSavings, target:'savings52',
      note:currentSavings ? '+' + budgetMoney(currentSavings) + ' за месяц' : 'В копилках'}
  ];
  cabinetElement('cabinetMetrics').innerHTML = metrics.map(({label, icon, value, change, note, target}) => {
    const delta = change == null ? '' : (change > 0 ? '+' : change < 0 ? '−' : '') + budgetMoney(Math.abs(change)) + ' к прошлому месяцу';
    return `<button class="card cabinet-card cabinet-metric" type="button" data-cabinet-target="${target}">
      <span class="cabinet-metric-icon" aria-hidden="true">${icon}</span>
      <span class="cabinet-metric-label">${label}</span>
      <strong>${value == null ? '—' : budgetMoney(value)}</strong>
      <span class="small cabinet-delta">${note || delta || (value == null ? 'Заполнить в Казне' : 'За выбранный месяц')}</span>
    </button>`;
  }).join('');
}

function renderCabinetSavings(savings) {
  const host = cabinetElement('cabinetSavingsChart');
  if (!savings.datedTotal) {
    host.innerHTML = '<div class="cabinet-empty"><p>Здесь появится график после первого взноса с датой.</p><button class="cabinet-link" data-cabinet-target="savings52" type="button">Открыть копилки ›</button></div>';
    return;
  }
  const keys = Array.from({length:6}, (_, i) => shiftMandatoryMonth(cabinetPeriod, i - 5));
  let total = savings.datedTotal - keys.reduce((sum, key) => sum + (savings.monthly.get(key) || 0), 0);
  const points = keys.map((key, index) => {
    total += savings.monthly.get(key) || 0;
    return {key, amount:total, x:48 + index * 75, y:139 - 112 * total / savings.datedTotal};
  });
  const line = points.map(({x,y}) => `${x},${y}`).join(' ');
  host.innerHTML = `<svg class="cabinet-savings-plot" viewBox="0 0 456 178" role="img" aria-label="Накопления за последние шесть месяцев">
    <defs><linearGradient id="cabinetSavingsFade" x2="0" y2="100%"><stop stop-color="var(--accent)" stop-opacity=".24"/><stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
    ${[27, 55, 83, 111, 139].map(y => `<line x1="25" x2="440" y1="${y}" y2="${y}" stroke="var(--line)"/>`).join('')}
    <polygon points="48,139 ${line} 423,139" fill="url(#cabinetSavingsFade)"/>
    <polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>
    ${points.map(({key, amount, x, y}) => `<circle cx="${x}" cy="${y}" r="4" fill="var(--panel-strong)" stroke="var(--accent)" stroke-width="2"><title>${mandatoryMonthTitle(key)} · ${budgetMoney(amount)}</title></circle>
      <text x="${x}" y="161" text-anchor="middle">${cabinetShortMonth.format(new Date(key + '-01T12:00Z'))}</text>`).join('')}
    <text class="cabinet-plot-value" x="436" y="16" text-anchor="end">${budgetMoney(savings.datedTotal)}</text>
  </svg>`;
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
  renderMolvaBoard();
  const view = document.body.dataset.view;
  if (view !== 'cabinet' && view !== 'month') return;
  const monthLabel = mandatoryMonthTitle(cabinetPeriod);
  cabinetElement('cabinetMonthLabel').textContent = monthLabel;
  cabinetElement('monthViewLabel').textContent = monthLabel;
  cabinetElement('cabinetPeriod').value = cabinetPeriod;
  cabinetElement('cabinetCurrent').disabled = cabinetPeriod === localPlannerDate().slice(0, 7);
  cabinetElement('cabinetPrev').disabled = cabinetPeriod === '1900-01';
  cabinetElement('cabinetNext').disabled = cabinetPeriod === '9998-12';
  renderMonthPlans();
  if (view === 'cabinet') {
    const finance = financeMonthData(cabinetPeriod);
    const savings = cabinetSavings(cabinetPeriod);
    renderCabinetMetrics(finance, savings);
    renderCabinetSavings(savings);
    renderCabinetExpenses(finance);
    renderCabinetFocus();
  }
}

function showCabinetPeriod(view) {
  cabinetElement(view === 'month' ? 'monthViewPlansSlot' : 'cabinetPlansSlot').append(cabinetElement('monthPlansCard'));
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
  if (['helper','savings52','body','molva'].includes(target)) {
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
    molva:['molvaBoard','Доска «Молва»']
  };
  const [id, title] = sections[target];
  const dialog = cabinetElement('cabinetFloating');
  const section = cabinetElement(id);
  if (dialog.open || !section) return;
  const marker = document.createComment('cabinet floating section');
  const wasHidden = section.hidden;
  const wasOpen = section.open;
  const undo = cabinetElement('undoBar');
  const undoMarker = document.createComment('cabinet undo position');
  undo.before(undoMarker);
  dialog.append(undo);
  section.before(marker);
  cabinetElement('cabinetFloatingTitle').textContent = title;
  cabinetElement('cabinetFloatingContent').append(section);
  section.hidden = false;
  if (target === 'helper') section.open = true;
  if (target === 'molva') renderMolvaBoard();
  dialog.addEventListener('close', () => {
    marker.replaceWith(section);
    undoMarker.replaceWith(undo);
    section.hidden = wasHidden;
    if (target === 'helper') section.open = wasOpen;
    if (target === 'savings52') {
      const finance = financeMonthData(cabinetPeriod);
      const savings = cabinetSavings(cabinetPeriod);
      renderCabinetMetrics(finance, savings);
      renderCabinetSavings(savings);
    }
  }, {once:true});
  dialog.showModal();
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
  expenseBudgetCategories.forEach(item => category.add(new Option(item.name, item.id)));
  cabinetElement('cabinetQuickExpense').onclick = () => {
    form.reset();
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
  document.body.dataset.view = 'cabinet';
  cabinetElement('plannerNavSlot').append(document.querySelector('.tabbar'));
  initializeCabinetExpense();
  initializeMolvaBoard();
  cabinetElement('cabinetHome').onclick = () => openPlannerView('cabinet');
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
let editingMolvaId = null;
let draggedMolvaId = null;

function renderMolvaBoard() {
  const preview = cabinetElement('molvaCurrentTask');
  if (!preview) return;
  const active = state.molvaCards.find(card => card.stage === 'doing');
  preview.textContent = active ? 'В работе: ' + active.title : 'Пока нет задач в работе.';
  if (cabinetElement('molvaBoard').hidden) return;
  const host = cabinetElement('molvaColumns');
  host.innerHTML = molvaStages.map(([stage,label]) => {
    const cards = state.molvaCards.map((card,index) => ({card,index})).filter(({card}) => card.stage === stage);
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
function moveMolvaCard(id, stage) {
  const index = state.molvaCards.findIndex(card => card.id === id);
  if (index < 0 || !molvaStages.some(([key]) => key === stage)) return;
  const card = state.molvaCards[index];
  if (card.stage === stage) return;
  state.molvaCards.splice(index,1);
  card.stage = stage;
  state.molvaCards.unshift(card);
  save();
  renderMolvaBoard();
  cabinetElement('molvaColumns').querySelector('[data-molva-card="0"] select')?.focus({preventScroll:true});
}

function initializeMolvaBoard() {
  const host = cabinetElement('molvaColumns');
  const dialog = cabinetElement('molvaCardDialog');
  const form = cabinetElement('molvaCardForm');
  if (!form) return;
  const title = form.elements.namedItem('title');
  const note = form.elements.namedItem('note');
  const stage = form.elements.namedItem('stage');
  const remove = cabinetElement('molvaCardDelete');
  const edit = card => {
    editingMolvaId = card?.id ?? null;
    cabinetElement('molvaCardDialogTitle').textContent = card ? 'Карточка Молвы' : 'Новая карточка';
    title.value = card?.title || '';
    note.value = card?.note || '';
    stage.innerHTML = molvaStageOptions(card?.stage || 'next');
    remove.hidden = !card;
    dialog.showModal();
    title.focus();
  };
  const getCard = element => {
    const item = element.closest('[data-molva-card]');
    return item && state.molvaCards[Number(item.dataset.molvaCard)];
  };
  cabinetElement('molvaAdd').onclick = () => edit();
  cabinetElement('molvaCardClose').onclick = () => dialog.close();
  form.onsubmit = event => {
    event.preventDefault();
    const name = title.value.trim();
    if (!name) {
      title.value = '';
      title.reportValidity();
      return;
    }
    const index = state.molvaCards.findIndex(card => card.id === editingMolvaId);
    if (editingMolvaId && index < 0) {
      dialog.close();
      return;
    }
    const existing = state.molvaCards[index];
    const card = {id:existing?.id || crypto.randomUUID(), title:name, note:note.value.trim(), stage:stage.value};
    if (existing?.stage === card.stage) state.molvaCards[index] = card;
    else {
      if (existing) state.molvaCards.splice(index,1);
      state.molvaCards.unshift(card);
    }
    save();
    dialog.close();
    renderMolvaBoard();
    cabinetElement('molvaAdd').focus({preventScroll:true});
  };
  remove.onclick = () => {
    const index = state.molvaCards.findIndex(card => card.id === editingMolvaId);
    dialog.close();
    deleteWithUndo(state.molvaCards,index,renderMolvaBoard,'Карточка удалена');
    cabinetElement('molvaAdd').focus({preventScroll:true});
  };
  host.onclick = event => {
    if (event.target.closest('.molva-title')) edit(getCard(event.target));
  };
  host.onchange = event => {
    if (event.target.matches('select')) moveMolvaCard(getCard(event.target)?.id,event.target.value);
  };
  const highlightColumn = column => {
    host.querySelector('.molva-drop-target')?.classList.remove('molva-drop-target');
    column?.classList.add('molva-drop-target');
  };
  host.ondragstart = event => {
    const card = getCard(event.target);
    if (!card) return;
    draggedMolvaId = card.id;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain','Молва');
  };
  host.ondragover = event => {
    const column = event.target.closest('[data-molva-stage]');
    if (!draggedMolvaId || !column) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    highlightColumn(column);
  };
  host.ondragleave = event => {
    if (!host.contains(event.relatedTarget)) highlightColumn(null);
  };
  host.ondrop = event => {
    const column = event.target.closest('[data-molva-stage]');
    if (!draggedMolvaId || !column) return;
    event.preventDefault();
    moveMolvaCard(draggedMolvaId,column.dataset.molvaStage);
    draggedMolvaId = null;
    highlightColumn(null);
  };
  host.ondragend = () => {
    draggedMolvaId = null;
    highlightColumn(null);
  };
}
