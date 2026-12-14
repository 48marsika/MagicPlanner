/* Magic Planner build: 59 */
/* One home dashboard, shared records and dedicated working pages. */
var PlannerWorkspaceCore = {
  percent(value, target) { return target > 0 ? Math.max(0, Math.min(100, value / target * 100)) : 0; },
  monthTasks(snapshot, period) {
    const weekdays=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
    const weeks = new Map((snapshot.weekHistory || []).map(week => [week.start, week]));
    if (snapshot.weekStart) weeks.set(snapshot.weekStart, {start:snapshot.weekStart,tasks:snapshot.week,current:true});
    const entries = [];
    for (const week of weeks.values()) {
      const start = new Date(week.start + 'T12:00:00Z');
      if (!Number.isFinite(start.getTime())) continue;
      weekdays.forEach((day, dayIndex) => {
        const tasks=week.tasks?.[day]||[];
        const date = new Date(start); date.setUTCDate(date.getUTCDate() + dayIndex);
        const key = date.toISOString().slice(0,10);
        if (!key.startsWith(period + '-')) return;
        for (const task of tasks || []) if (String(task.text || '').trim()) entries.push({date:key,title:task.text,done:!!task.done,current:!!week.current});
      });
    }
    for (const scheduled of snapshot.scheduledWeekTasks || []) {
      if(scheduled.date?.startsWith(period+'-')&&String(scheduled.task?.text||'').trim())entries.push({date:scheduled.date,title:scheduled.task.text,done:!!scheduled.task.done,current:false,scheduled:true});
    }
    return entries.sort((a,b) => a.date.localeCompare(b.date));
  },
  eventInput(values) {
    const title = String(values.title || '').trim().slice(0,160);
    const date = String(values.date || '');
    const stamp = new Date(date + 'T12:00:00Z');
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(stamp.getTime()) || stamp.toISOString().slice(0,10) !== date || date < '1900-01-01' || date > '9998-12-31') return null;
    return {title,date,note:String(values.note || '').trim().slice(0,1000)};
  }
};
if (typeof module !== 'undefined' && module.exports) module.exports = PlannerWorkspaceCore;

let workspaceReady = false;
let workspaceMonthScrolled = '';
const workspaceElement = id => document.getElementById(id);
function workspaceDetails(id, title, child, open = false) {
  const details = document.createElement('details');
  details.id = id; details.className = 'card workspace-section'; details.open = open;
  const summary = document.createElement('summary'); summary.textContent = title;
  const content = document.createElement('div'); content.className = 'workspace-section-body';
  if (child) content.append(child);
  details.append(summary,content); return details;
}
function workspaceHeading(title, subtitle) {
  const heading = document.createElement('div'); heading.className = 'dashboard-heading workspace-heading';
  heading.innerHTML = '<div><h1>' + esc(title) + '</h1><p class="small">' + esc(subtitle) + '</p></div>';
  return heading;
}
function workspaceGoTo(id) {
  const element = workspaceElement(id); if (!element) return;
  let parent = element.closest('details');
  while (parent) { parent.open = true; parent = parent.parentElement?.closest('details'); }
  element.scrollIntoView({block:'start',behavior:'instant'});
  if (!element.hasAttribute('tabindex')) element.setAttribute('tabindex','-1');
  element.focus({preventScroll:true});
}
function setupTreasuryWorkspace() {
  const page = workspaceElement('treasury');
  const oldCard = page.firstElementChild;
  const studentButton = workspaceElement('treasuryStudentBalance');
  const heading = workspaceHeading('Финансы','Накопления, бюджет и платежи в одном месте');
  heading.append(studentButton);
  const links = document.createElement('nav'); links.className = 'workspace-section-links'; links.setAttribute('aria-label','Разделы финансов');
  const destinations = [['unifiedSavingsHost','Накопления'],['treasury-budget','Бюджет'],['treasury-income','Доходы'],['treasury-journal','Расходы'],['treasury-obligations','Платежи'],['treasury-credit','Кредит'],['treasury-ofz','ОФЗ']];
  destinations.forEach(([id,label]) => {
    const button = document.createElement('button'); button.className = 'btn secondary'; button.textContent = label;
    button.onclick = () => workspaceGoTo(id); links.append(button);
  });
  const savings = document.createElement('div'); savings.id = 'unifiedSavingsHost';
  page.prepend(heading,links,savings);
  const finance = workspaceElement('financeDashboard'); finance.hidden = false;
  finance.querySelector('#budgetDashboardTitle').textContent = 'Бюджет месяца';
  finance.querySelector('.dashboard-heading .small').textContent = 'План, факт и результат по внесённым данным';
  const duplicate = workspaceElement('dashSavings').closest('.budget-dashboard-grid'); duplicate.hidden = true;
  const annualCard = workspaceElement('dashAnnual').closest('.card');
  const annual = workspaceDetails('treasury-annual','Годовой бюджет',annualCard,false);
  annual.dataset.printWhenOpen='';
  finance.append(annual);
  const budget = workspaceDetails('treasury-budget','Бюджет месяца',finance,true);
  const salary = workspaceElement('treasury-salary'); salary.style.removeProperty('display');
  const expenses = workspaceElement('treasury-expenses'); expenses.style.removeProperty('display');
  const payments = workspaceElement('treasury-payments'); payments.style.removeProperty('display');
  // This table repeats the budget above; keep the recording form and journal here.
  expenses.querySelector('.scrollbox').hidden = true;
  workspaceElement('budgetKpis').hidden = true;
  workspaceElement('budgetCategories').hidden = true;
  const incomeDetails = workspaceDetails('treasury-income','Доходы и источники',salary,false);
  const journalDetails = workspaceDetails('treasury-journal','Запись и история расходов',expenses,false);
  const paymentDetails = workspaceDetails('treasury-obligations','Обязательные платежи',payments,false);
  const utility = workspaceElement('utilitiesPanel'); utility.hidden = false;
  const utilities = workspaceDetails('treasury-utilities','Коммунальные платежи',utility,false);
  const helper = workspaceElement('salaryPaymentHelper'); helper.open = false;
  const ofz = workspaceElement('savingsOfzPanel'); ofz.hidden = false;
  document.body.append(workspaceElement('ofzDialog'));
  const ofzDetails = workspaceDetails('treasury-ofz','Мои ОФЗ и купоны',ofz,false);
  [incomeDetails,journalDetails,paymentDetails,utilities,helper,ofzDetails].forEach(section=>{section.dataset.printWhenOpen='';});
  const printHint=document.createElement('p');printHint.className='small';printHint.dataset.printIgnore='';printHint.textContent='Для PDF раскрой дополнительные разделы, которые хочешь включить в отчёт.';savings.before(printHint);
  const credit = document.createElement('div'); credit.id = 'treasury-credit'; credit.className = 'card';
  const oldAnalysis = workspaceElement('treasury-overview');
  const analysis = workspaceDetails('treasury-analysis','Подробная аналитика по месяцам',oldAnalysis,false);
  analysis.dataset.printWhenOpen='';
  page.append(budget,incomeDetails,journalDetails,paymentDetails,utilities,helper,credit,ofzDetails,analysis);
  oldAnalysis.style.removeProperty('display');
  oldCard.hidden = true; oldCard.dataset.printIgnore = '';
  workspaceElement('savings52').dataset.printIgnore = '';
  workspaceElement('savings52').hidden = true;
  selectTreasuryPanel = function(tab) {
    if (tab === 'salary') { salaryPeriod = cabinetPeriod; renderSalaryMonth(); }
    if (tab === 'expenses') renderExpenseBudget(cabinetPeriod);
    if (tab === 'payments') renderPayments();
    const map = {overview:'treasury-budget',salary:'treasury-income',expenses:'treasury-journal',payments:'treasury-obligations',funds:'unifiedSavingsHost'};
    workspaceGoTo(map[tab] || 'unifiedSavingsHost');
  };
  openTreasuryOverview = () => { renderBudgetDashboard(); renderTreasuryTable(); };
  workspaceElement('cabinetQuickExpense').closest('.cabinet-money-actions').hidden = true;
}
function setupProjectWorkspace() {
  const page = workspaceElement('projects');
  page.append(workspaceHeading('Проект','Ближайшие шаги и задачи по каждому проекту'));
  const tiles = document.querySelector('[data-cabinet-block="projects"]');
  tiles.removeAttribute('data-cabinet-block'); page.append(tiles);
  const board = workspaceElement('molvaBoard'); board.hidden = false; page.append(board);
  tiles.querySelectorAll('[data-cabinet-target]').forEach(button => button.onclick = () => {
    activeProjectBoard = button.dataset.cabinetTarget; draggedMolvaId = null; renderWorkspaceProjects();
  });
}
function renderWorkspaceProjects() {
  renderMolvaBoard();
  const page = workspaceElement('projects');
  page.querySelectorAll('[data-cabinet-target]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.cabinetTarget === activeProjectBoard)));
  let heading = workspaceElement('workspaceProjectTitle');
  if (!heading) { heading = document.createElement('h2'); heading.id = 'workspaceProjectTitle'; workspaceElement('molvaBoard').prepend(heading); }
  heading.textContent = projectBoardName(activeProjectBoard);
}
function setupOverviewWorkspace() {
  workspaceElement('cabinetTitle').textContent = 'Обзор';
  workspaceElement('cabinetLayoutTitle').textContent = 'Настроить Обзор';
  workspaceElement('cabinetLayoutOpen').setAttribute('aria-label','Настроить расположение дашбордов');
  workspaceElement('cabinetLayoutOpen').title = 'Настроить Обзор';
  workspaceElement('cabinetPeriod').setAttribute('aria-label','Месяц Обзора');
  document.querySelector('[data-cabinet-block="savings"] h2').textContent = 'Готовность копилок';
  document.querySelector('[data-cabinet-block="savings"] p').textContent = 'Текущие накопленные суммы и готовность к целям';
  const shortcuts = document.querySelector('[data-cabinet-block="shortcuts"]'); shortcuts.hidden = true; shortcuts.dataset.printIgnore = '';
  workspaceElement('monthViewPlansSlot').append(workspaceElement('monthPlansCard'));
  const plans = workspaceElement('cabinetPlansSlot'); plans.className = 'card cabinet-card';
  plans.innerHTML = '<div class="cabinet-card-heading"><h2>Планы на месяц</h2><button class="cabinet-link" data-cabinet-target="month">Открыть месяц ›</button></div><div id="overviewMonthSummary"></div>';
  const developmentLink = document.querySelector('[data-cabinet-block="development"] [data-cabinet-target]');
  developmentLink.dataset.cabinetTarget = 'development'; developmentLink.textContent = 'Моё развитие ›';
  document.querySelector('[data-cabinet-block="money"] h2').textContent = 'Финансовая сводка';
  workspaceElement('cabinetHome').onclick = () => openPlannerView('overview');
  // Retain a custom layout only after it has been saved for this dashboard structure.
  const originalLayout = normalizedCabinetLayout;
  normalizedCabinetLayout = function(layout=state.cabinetLayout) {
    return originalLayout(arguments.length ? layout : layout?.version === 26 ? layout : {});
  };
  const originalSavings = cabinetSavings;
  cabinetSavings = function(period) {
    if (typeof getUnifiedSavingsSummary !== 'function') return originalSavings(period);
    const summary = getUnifiedSavingsSummary(period);
    const active = summary.rows.filter(row => !row.archived);
    return {charts:active.map(row => ({id:row.key,name:row.name,saved:row.totalCents,target:row.targetCents,treasury:true})),
      total:active.reduce((sum,row) => sum + row.totalCents,0),currentContribution:0};
  };
  const originalShortcut = openCabinetShortcut;
  openCabinetShortcut = function(target) {
    if (target === 'savings52') { openPlannerView('treasury'); workspaceGoTo('unifiedSavingsHost'); return; }
    if (target === 'body') { openPlannerView('development'); return; }
    if (Object.hasOwn(projectBoards,target)) { activeProjectBoard=target; openPlannerView('projects'); return; }
    return originalShortcut(target);
  };
}
function renderOverviewWorkspace() {
  if (!workspaceReady) return;
  renderCabinetFocus();
  const context = todayWeekContext();
  const expensesBlock=document.querySelector('[data-cabinet-block="expenses"]');
  if(financeMonthData(cabinetPeriod).expense>0)expensesBlock.removeAttribute('data-print-ignore');else expensesBlock.dataset.printIgnore='';
  const todayHost = workspaceElement('cabinetToday');
  const addButton = '<button class="btn secondary" type="button" data-workspace-today>+ Задача на сегодня</button>';
  if (!context.isCurrent) {
    todayHost.innerHTML = '<div class="workspace-notice"><strong>' + (context.isPast ? 'Пора начать текущую неделю' : 'Открыт план другой недели') + '</strong><p class="small">Открыта неделя ' + esc(weekRangeLabel(state.weekStart)) + '. Её задачи сохранены.</p><button class="btn secondary" type="button" data-workspace-rollover>' + (context.isPast ? 'Выбрать перенос задач' : 'Открыть недельный план') + '</button></div>';
  } else {
    const rows = [...todayHost.querySelectorAll('.cabinet-today-row')];
    rows.slice(5).forEach(row => row.remove());
    const tasks = state.week[context.day].filter(task => String(task.text || '').trim());
    todayHost.insertAdjacentHTML('beforeend','<div class="workspace-today-footer"><span class="small">' + tasks.filter(task=>task.done).length + ' из ' + tasks.length + ' выполнено' + (tasks.length>5?' · показаны первые 5':'') + '</span>' + addButton + '</div>');
  }
  const goals = state.yearGoals.filter(goal => String(goal.text || '').trim());
  const selectedIds = state.monthlyGoalChoices[cabinetPeriod] || [];
  const selected = goals.filter(goal => selectedIds.includes(goal.id));
  const monthlyHost = workspaceElement('cabinetCurrentGoals');
  workspaceElement('cabinetCurrentGoalPeriod').textContent = mandatoryMonthTitle(cabinetPeriod);
  monthlyHost.innerHTML = selected.length ? selected.map(goal => '<div class="workspace-goal"><span>' + esc(goal.text) + '</span><strong>' + Math.max(0,Math.min(100,Number(goal.progress)||0)) + '%</strong><progress max="100" value="' + Math.max(0,Math.min(100,Number(goal.progress)||0)) + '" aria-label="' + esc(goal.text) + '"></progress></div>').join('') : '<p class="small">Выбери до трёх целей, на которых хочешь сосредоточиться в этом месяце.</p>';
  workspaceElement('cabinetGoals').innerHTML = goals.length ? cabinetProgress('Завершено целей',goals.filter(goal=>Number(goal.progress)>=100).length,goals.length) + '<ul class="workspace-goal-list">' + goals.slice(0,5).map(goal=>'<li><span>'+esc(goal.text)+'</span><strong>'+Math.max(0,Math.min(100,Number(goal.progress)||0))+'%</strong></li>').join('') + '</ul>' + (goals.length>5?'<p class="small">Всего целей: '+goals.length+'</p>':'') : '<p class="small">Добавь первую цель в недельном плане.</p>';
  const plans = monthPlanRows(cabinetPeriod);
  workspaceElement('overviewMonthSummary').innerHTML = plans.length ? plans.map(row => cabinetProgress(row.name,row.days.length,row.goal) + (row.goal ? '' : '<p class="small">Отметок за месяц · цель по занятиям не задана</p>')).join('') : '<p class="small">Добавь занятия и привычки в месячном плане или в «Моём развитии».</p>';
  if (typeof getDevelopmentSummary === 'function') {
    const summary = getDevelopmentSummary(cabinetPeriod);
    workspaceElement('cabinetDevelopment').innerHTML = ['body','mind','general'].map((area,index)=>{
      const item=summary[area],name=['Тело','Мозг','Общие планы'][index];
      return item.total ? cabinetProgress(name,item.credited,item.target || null) : '';
    }).join('') || '<p class="small">Запланируй занятия для тела и мозга в «Моём развитии».</p>';
    if(summary.measurements.records) workspaceElement('cabinetDevelopment').insertAdjacentHTML('beforeend','<p class="small">Записано контрольных точек: '+summary.measurements.records+'</p>');
  }
  const savings=getUnifiedSavingsSummary(cabinetPeriod).rows.filter(row=>!row.archived);
  workspaceElement('cabinetSavingsPicker').hidden=true;
  workspaceElement('cabinetSavingsChart').innerHTML=savings.length?savings.map(row=>'<div class="workspace-savings-progress"><div class="row-between"><strong>'+esc(row.name)+'</strong><span>'+(row.targetCents?Math.floor(row.progress)+'%':'Без цели')+'</span></div>'+(row.targetCents?'<progress max="100" value="'+row.progress+'" aria-label="'+esc(row.name)+'"></progress>':'')+'<p class="small">'+budgetMoney(row.totalCents)+(row.targetCents?' из '+budgetMoney(row.targetCents):' · цель не задана')+'</p></div>').join(''):'<p class="small">Добавь первую копилку в Казне.</p>';
  if(!workspaceElement('overviewSavingsLink'))workspaceElement('cabinetSavingsChart').insertAdjacentHTML('afterend','<button id="overviewSavingsLink" class="cabinet-link" type="button" data-cabinet-target="savings52">Все накопления в Казне ›</button>');
  const debt=debtTotals();
  if(!debt.initial) { workspaceElement('cabinetDebtRemaining').textContent='Кредит не задан'; workspaceElement('cabinetDebtPaid').textContent='Открой учёт, чтобы добавить сумму и платежи'; }
  renderMonthPriorities();
}
function renderWorkspaceCredit() {
  const debt = debtTotals();
  workspaceElement('treasury-credit').innerHTML = '<div class="row-between"><h2>Кредит</h2><button class="btn secondary" type="button" data-workspace-credit>Учёт платежей</button></div>' + (debt.initial ? '<p>Осталось <strong>'+budgetMoney(debt.remaining)+'</strong> из '+budgetMoney(debt.initial)+'</p><progress max="100" value="'+debt.percent+'" aria-label="Кредит погашен"></progress><p class="small">Погашено '+budgetMoney(debt.paid)+'</p>' : '<p class="small">Добавь начальную сумму кредита и отмечай платежи.</p>');
}
function renderWorkspace() {
  if (!workspaceReady) return;
  renderWorkspaceCredit();
  if(document.body.dataset.view === 'overview') renderOverviewWorkspace();
  if(document.body.dataset.view === 'month') renderWorkspaceMonth();
  if(document.body.dataset.view === 'development') renderDevelopment();
  if(document.body.dataset.view === 'projects') renderWorkspaceProjects();
  if(document.body.dataset.view === 'treasury') { renderTreasuryTable(); renderBudgetDashboard(); }
}
function setupWorkspaceMonth() {
  const page=workspaceElement('month');
  const top=document.createElement('div'); top.id='workspaceMonthTop';
  top.innerHTML='<article class="card"><div class="row-between"><h2>Календарь месяца</h2><button class="btn secondary" type="button" data-month-event-add>+ Важная дата</button></div><p class="small">Важные даты и задачи из недельного плана</p><div id="workspaceCalendar" class="workspace-calendar"></div><div id="workspaceMonthEvents"></div></article>';
  workspaceElement('monthViewPlansSlot').before(top);
  const dialog=document.createElement('dialog'); dialog.id='workspaceEventDialog'; dialog.className='week-dialog';
  dialog.innerHTML='<form id="workspaceEventForm" class="month-plan-form"><div class="row-between"><h2 id="workspaceEventTitle">Важная дата</h2><button class="btn ghost" type="button" data-event-close aria-label="Закрыть">×</button></div><label>Название<input name="title" maxlength="160" required></label><label>Дата<input name="date" type="date" min="1900-01-01" max="9998-12-31" required></label><label>Заметка<textarea name="note" rows="3" maxlength="1000"></textarea></label><p class="small" id="workspaceEventError" role="status"></p><div class="row-between"><button class="btn ghost" type="button" data-event-delete>Удалить дату</button><button class="btn" type="submit">Сохранить</button></div></form>';
  document.body.append(dialog);
  let editingId=null, original='',editingScope='';
  const form=workspaceElement('workspaceEventForm');
  function editEvent(id,date) {
    const record=(state.monthEvents||[]).find(item=>item.id===id);
    editingId=record?.id||null; original=record?JSON.stringify(record):'';editingScope=window.MagicPlannerPersistence.getScope();
    form.elements.title.value=record?.title||''; form.elements.date.value=record?.date||date||localPlannerDate(); form.elements.note.value=record?.note||'';
    workspaceElement('workspaceEventError').textContent=''; dialog.querySelector('[data-event-delete]').hidden=!record;
    dialog.showModal(); form.elements.title.focus();
  }
  page.addEventListener('click',event=>{
    if(event.target.closest('[data-month-event-add]'))editEvent(null,cabinetPeriod===localPlannerDate().slice(0,7)?localPlannerDate():cabinetPeriod+'-01');
    const day=event.target.closest('[data-calendar-date]'); if(day)editEvent(null,day.dataset.calendarDate);
    const edit=event.target.closest('[data-month-event-edit]'); if(edit)editEvent(edit.dataset.monthEventEdit);
  });
  dialog.querySelector('[data-event-close]').onclick=()=>dialog.close();
  function isFresh() {
    if(editingScope!==window.MagicPlannerPersistence.getScope()){workspaceElement('workspaceEventError').textContent='Аккаунт изменился. Открой запись заново.';return false;}
    const current=(state.monthEvents||[]).find(item=>item.id===editingId);
    if(editingId&&JSON.stringify(current)!==original){workspaceElement('workspaceEventError').textContent='Эта дата изменилась на другом устройстве. Закрой окно и открой запись снова.';return false;}
    return true;
  }
  form.onsubmit=event=>{
    event.preventDefault(); const values=PlannerWorkspaceCore.eventInput({title:form.elements.title.value,date:form.elements.date.value,note:form.elements.note.value});
    if(!values){workspaceElement('workspaceEventError').textContent='Проверь название и дату.';return;}
    if(!isFresh())return;
    const list=state.monthEvents ||= [];
    if(editingId)Object.assign(list.find(item=>item.id===editingId),values); else list.push({id:crypto.randomUUID(),...values});
    save(); dialog.close(); renderWorkspaceMonth(); toast('Дата сохранена');
  };
  dialog.querySelector('[data-event-delete]').onclick=()=>{
    if(!isFresh())return; const list=state.monthEvents||[],index=list.findIndex(item=>item.id===editingId);
    dialog.close(); if(index>=0)deleteWithUndo(list,index,renderWorkspaceMonth,'Важная дата удалена');
  };
}
function renderWorkspaceMonth() {
  const period=cabinetPeriod;
  const [year,month]=period.split('-').map(Number);
  const first=new Date(period+'-01T12:00:00Z');
  const offset=(first.getUTCDay()+6)%7, count=monthPlanDays(period);
  const events=(state.monthEvents||[]).filter(item=>item.date?.startsWith(period+'-')).sort((a,b)=>a.date.localeCompare(b.date));
  const tasks=PlannerWorkspaceCore.monthTasks(state,period),today=localPlannerDate();
  let html=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(day=>'<div class="workspace-calendar-weekday">'+day+'</div>').join('');
  html+='<div class="workspace-calendar-empty" style="grid-column:span '+Math.max(1,offset)+'"'+(offset?'':' hidden')+'></div>';
  for(let day=1;day<=count;day++) {
    const date=period+'-'+String(day).padStart(2,'0'),dated=events.filter(item=>item.date===date),work=tasks.filter(item=>item.date===date);
    html+='<button type="button" class="workspace-calendar-day '+(date===today?'is-today':'')+'" data-calendar-date="'+date+'" aria-label="'+date+(dated.length?' · важных дат: '+dated.length:'')+(work.length?' · задач: '+work.length:'')+'"><strong>'+day+'</strong>'+(dated.length?'<span class="workspace-calendar-event">'+esc(dated[0].title)+'</span>':'')+(work.length?'<span class="small">'+work.filter(task=>task.done).length+'/'+work.length+' задач</span>':'')+'</button>';
  }
  workspaceElement('workspaceCalendar').innerHTML=html;
  workspaceElement('workspaceMonthEvents').innerHTML='<h3>Важные даты</h3>'+(events.length?'<ul class="workspace-event-list">'+events.map(item=>'<li><time datetime="'+item.date+'">'+item.date.slice(8)+'.'+item.date.slice(5,7)+'</time><div><strong>'+esc(item.title)+'</strong>'+(item.note?'<p class="small">'+esc(item.note)+'</p>':'')+'</div><button class="cabinet-link" type="button" data-month-event-edit="'+esc(item.id)+'">Изменить</button></li>').join('')+'</ul>':'<p class="small">Добавь срок проекта, встречу или другую важную дату.</p>')+(tasks.length?'<details class="workspace-month-task-list"><summary>Задачи из недельных планов · '+tasks.length+'</summary><ul>'+tasks.map(task=>'<li>'+task.date.slice(8)+'.'+task.date.slice(5,7)+' · '+(task.done?'✓ ':'○ ')+esc(task.title)+'</li>').join('')+'</ul></details>':'');
  if(workspaceMonthScrolled!==period) {
    workspaceMonthScrolled=period;
    requestAnimationFrame(()=>{
      const scroll=workspaceElement('monthPlansScroll'),cell=workspaceElement('monthPlansTable').querySelector('.plan-today');
      scroll.scrollLeft=cell?Math.max(0,cell.offsetLeft-160):0;
    });
  }
}
async function workspacePriorityImage(file) {
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Выбери картинку JPG, PNG или WebP.');
  if(file.size>15*1024*1024)throw new Error('Выбери картинку меньше 15 МБ.');
  const url=URL.createObjectURL(file), image=new Image();
  try {
    await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Не удалось открыть картинку.'));image.src=url;});
    const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
    let scale=Math.min(1,480/image.naturalWidth,480/image.naturalHeight),result='';
    for(let attempt=0;attempt<7;attempt++) {
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale)); canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
      result=canvas.toDataURL('image/jpeg',Math.max(.4,.82-attempt*.07));
      if(result.length<=48000)return result;
      scale*=.82;
    }
    throw new Error('Не удалось подготовить картинку. Попробуй изображение поменьше.');
  } finally { URL.revokeObjectURL(url); }
}
function setupMonthPriorities() {
  const card=document.createElement('section'); card.id='monthPriorities'; card.className='month-priorities'; card.dataset.cabinetBlock='priorities';card.setAttribute('aria-labelledby','monthPrioritiesTitle');
  card.innerHTML='<div class="row-between"><h2 id="monthPrioritiesTitle">Приоритет месяца</h2><p class="small" id="monthPrioritiesPeriod"></p></div><div id="monthPriorityGrid" class="month-priority-grid"></div>';
  workspaceElement('cabinetBlocks').append(card);
  const dialog=document.createElement('dialog'); dialog.id='monthPriorityDialog'; dialog.className='week-dialog';
  dialog.innerHTML='<form id="monthPriorityForm" class="month-plan-form"><div class="row-between"><h2 id="monthPriorityDialogTitle">Приоритет месяца</h2><button class="btn ghost" type="button" data-priority-close aria-label="Закрыть">×</button></div><label>Моя надпись<textarea name="title" rows="3" maxlength="240" placeholder="Что для меня важно в этом месяце"></textarea></label><label>Картинка<input name="picture" type="file" accept="image/jpeg,image/png,image/webp"></label><img id="monthPriorityPreview" alt="Предпросмотр картинки приоритета" hidden><button class="btn ghost" type="button" data-priority-remove-image>Убрать картинку</button><p class="small" id="monthPriorityError" role="status"></p><div class="row-between"><button class="btn ghost" type="button" data-priority-clear>Очистить карточку</button><button class="btn" type="submit">Сохранить</button></div></form>';
  document.body.append(dialog);
  const form=workspaceElement('monthPriorityForm'),preview=workspaceElement('monthPriorityPreview'),error=workspaceElement('monthPriorityError');
  let edit=null,draftImage='',imagePending=false,imageJob=0;
  function updateImage() { preview.hidden=!draftImage;if(draftImage)preview.src=draftImage;else preview.removeAttribute('src'); dialog.querySelector('[data-priority-remove-image]').hidden=!draftImage; }
  workspaceElement('monthPriorityGrid').onclick=event=>{
    const button=event.target.closest('.month-priority')?.querySelector('[data-priority-edit]');if(!button)return;
    const slot=Number(button.dataset.priorityEdit),record=state.monthPriorities?.[cabinetPeriod]?.[slot];
    edit={period:cabinetPeriod,slot,original:JSON.stringify(record||null),scope:window.MagicPlannerPersistence.getScope()};draftImage=record?.image||'';imageJob++;imagePending=false;form.querySelector('[type=submit]').disabled=false;
    form.reset(); form.elements.title.value=record?.title||''; error.textContent='';updateImage();
    workspaceElement('monthPriorityDialogTitle').textContent='Приоритет '+(slot+1)+' · '+mandatoryMonthTitle(cabinetPeriod);
    dialog.showModal();form.elements.title.focus();
  };
  dialog.querySelector('[data-priority-close]').onclick=()=>{imageJob++;dialog.close();};
  dialog.querySelector('[data-priority-remove-image]').onclick=()=>{imageJob++;imagePending=false;form.querySelector('[type=submit]').disabled=false;draftImage='';form.elements.picture.value='';updateImage();};
  form.elements.picture.onchange=async()=>{
    const file=form.elements.picture.files[0]; if(!file)return;
    imagePending=true;error.textContent='Готовлю картинку…';form.querySelector('[type=submit]').disabled=true;
    const currentEdit=edit,job=++imageJob;
    try {const result=await workspacePriorityImage(file);if(edit===currentEdit&&dialog.open&&job===imageJob){draftImage=result;updateImage();error.textContent='';}}
    catch(problem){if(job===imageJob)error.textContent=problem.message;}
    finally{if(job===imageJob){imagePending=false;form.querySelector('[type=submit]').disabled=false;}}
  };
  dialog.addEventListener('close',()=>{imageJob++;imagePending=false;});
  function fresh(){if(!edit||edit.scope!==window.MagicPlannerPersistence.getScope()){error.textContent='Аккаунт изменился. Открой карточку заново.';return false;}if(JSON.stringify(state.monthPriorities?.[edit.period]?.[edit.slot]||null)!==edit.original){error.textContent='Карточка изменилась на другом устройстве. Закрой окно и открой её снова.';return false;}return true;}
  function storePriority(title,image){
    const months=state.monthPriorities ||= {},rows=months[edit.period] ||= [];
    while(rows.length<4)rows.push({id:crypto.randomUUID(),title:'',image:''});
    rows[edit.slot]={...rows[edit.slot],title,image};save();dialog.close();renderMonthPriorities();
  }
  form.onsubmit=event=>{event.preventDefault();if(imagePending||!fresh())return;storePriority(form.elements.title.value.trim(),draftImage);toast('Приоритет сохранён');};
  dialog.querySelector('[data-priority-clear]').onclick=()=>{
    if(!fresh())return; const {period,slot}=edit,old=clone(state.monthPriorities?.[period]?.[slot]||null);
    if(!old){dialog.close();return;}
    storePriority('','');undoStack.push({label:'Приоритет очищен',restore:()=>{state.monthPriorities[period][slot]=old;renderMonthPriorities();}});if(undoStack.length>20)undoStack.shift();updateUndoBar();
  };
}
function priorityLandscape(i){
 const shapes=[
 '<circle fill="#fff5c9" cx="139" cy="27" r="20"/><path fill="#94bbc2" d="M0 74L45 22 82 62 100 44 131 68 180 33V110H0Z"/><path fill="#f3f5e8" d="M19 52L45 22 67 46 45 38 38 44 34 41Z"/><path fill="#39767b" d="M0 52Q64 103 180 60V110H0Z"/><path fill="#245861" d="M0 104Q123 70 180 77V110H0Z"/><path stroke="#fff4d4" fill="none" stroke-width="2" d="M118 85h34m-39 6h26m-48 5h29"/>',
 '<circle cx="87" cy="70" r="57" fill="#edb98e"/><path fill="#fff6d8" d="M30 43q37-9 60 14 29-20 62-14l-2 44q-27-4-60 12Q61 85 32 87Z"/><path fill="#fefaf0" d="M40 36q31-3 50 21v36Q67 70 40 77Z"/><path fill="#d77e59" d="M13 86q48-8 77 13 32-19 76-13v5q-49-2-76 14-35-16-77-14Z"/><path stroke="#bb6c42" stroke-width="2" fill="none" d="M90 57v39M122 59q-4 0-17 7m31-2q-14 1-31 9m-45-21 17 9"/><path fill="#ac4934" d="M130 42l9-1v32l-5-7-4 7Z"/>',
 '<circle fill="#fdf5db" cx="128" cy="30" r="19"/><path fill="#ac9bc3" d="M10 105V60a31 31 0 0 1 62 0v45Z"/><path fill="#69558b" d="M27 105V60a14 14 0 0 1 28 0v45Z"/><path d="M35 105V90h21V77h21V64h21V51h21V38h21v67Z" fill="#8572a0"/><path fill="#594b70" d="M140 38l20 12v55h-20Z"/><path fill="#f9f1ff" d="M89 14l3 10 9 2-9 3-3 9-3-9-9-3 9-2Z"/>',
 '<circle fill="#fff7ca" cx="55" cy="37" r="22"/><path fill="#a5bb85" d="M0 77Q93 16 180 64V110H0Z"/><path fill="#7ca186" d="M0 56Q99 61 180 91V110H0Z"/><path fill="#ffeac1" d="M107 53q-39 10-19 15 61 16 8 38H50q91-21 34-35-23-8 23-18Z"/><path fill="#406a59" d="M142 78l14-51 13 51ZM118 57l10-39 12 39ZM6 92l15-60 17 60Z"/><path stroke="#3b584e" stroke-width="3" d="M156 69v19M129 56v9M21 83v17"/>'
 ]
 return '<svg viewBox="0 0 180 105" preserveAspectRatio="none" aria-hidden="true">'+shapes[i]+'</svg>'
}

function renderMonthPriorities() {
  const period=cabinetPeriod,rows=state.monthPriorities?.[period]||[];
  workspaceElement('monthPrioritiesPeriod').textContent=mandatoryMonthTitle(period);
  workspaceElement('monthPriorityGrid').innerHTML=Array.from({length:4},(_,slot)=>{
    const row=rows[slot]||{},empty=!row.title&&!row.image;
    return '<article class="month-priority '+(empty?'is-empty':'')+'"><div class="month-priority-top"><span class="small">Приоритет '+(slot+1)+'</span><button class="cabinet-link" type="button" data-priority-edit="'+slot+'" aria-label="Изменить приоритет '+(slot+1)+'">'+(empty?'Добавить':'Изменить')+'</button></div>'+(row.image?'<img class="month-priority-image" src="'+esc(row.image)+'" alt="'+esc(row.title||'Картинка приоритета '+(slot+1))+'">':'<div class="priority-landscape" aria-hidden="true">'+priorityLandscape(slot)+'</div>')+'<p class="month-priority-text">'+esc(row.title||'Место для важного')+'</p></article>';
  }).join('');
}
function initializeWorkspace() {
  setupTreasuryWorkspace(); setupProjectWorkspace(); setupOverviewWorkspace(); setupWorkspaceMonth(); setupMonthPriorities();
  const misc = workspaceElement('misc'); misc.querySelector('.misc-tabs-card').hidden = true;
  misc.prepend(workspaceHeading('Дом','Растения и заметки по уходу'));
  workspaceElement('plants').hidden = false;
  workspaceElement('week').querySelector('#goals').closest('.card')?.classList.add('workspace-week-goals');
  openPlannerView = function(view) {
    const aliases = {cabinet:'overview',body:'development',plants:'misc',savings52:'treasury',goals:'week',mandatory:'week',habits:'month'};
    const target = aliases[view] || view;
    if(!workspaceElement(target)?.classList.contains('view')) return;
    closePlannerSidebar();
    document.querySelectorAll('.navbtn').forEach(button => {
      const active=button.dataset.view===target; button.classList.toggle('active',active);
      if(active)button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current');
    });
    document.querySelectorAll('.view').forEach(panel=>panel.classList.toggle('active',panel.id===target));
    document.body.dataset.view=target;
    if(target==='overview'||target==='month') showCabinetPeriod(target);
    if(target==='week') renderTodayPanel();
    if(target==='misc') { workspaceElement('plants').hidden=false; renderHouseplants(); }
    renderWorkspace(); window.scrollTo({top:0,behavior:'instant'});
    if(view==='savings52') workspaceGoTo('unifiedSavingsHost');
  };
  const oldRender=renderAll, oldRefresh=refreshOpenCabinet;
  renderAll = function() { oldRender(); if(workspaceReady){renderTreasuryTable();renderDevelopment();renderWorkspace();} };
  refreshOpenCabinet = function() { oldRefresh(); renderWorkspace(); };
  const oldFinanceOverview=renderTreasuryOverview;
  renderTreasuryOverview=function(){oldFinanceOverview();if(workspaceReady&&document.body.dataset.view==='treasury')renderBudgetDashboard();};
  const categoryOpen=workspaceElement('dashCategories').onclick;
  workspaceElement('dashCategories').onclick=()=>{budgetPeriod=dashboardPeriod;categoryOpen();};
  workspaceElement('cabinetDebtDialog').addEventListener('close',()=>{renderWorkspaceCredit();if(document.body.dataset.view==='overview')refreshOpenCabinet();if(document.body.dataset.view==='treasury')renderBudgetDashboard();});
  const originalMove=moveWeekTask;
  moveWeekTask=function(...args){const result=originalMove(...args);if(result&&document.body.dataset.view==='overview')refreshOpenCabinet();return result;};
  document.addEventListener('change',event=>{if(event.target.matches('[data-cabinet-today]')&&document.body.dataset.view==='overview')renderOverviewWorkspace();});
  document.addEventListener('click',event=>{
    if(event.target.closest('[data-workspace-today]')) { openPlannerView('week'); workspaceElement('addTodayTask').click(); }
    if(event.target.closest('[data-workspace-rollover]')) { openPlannerView('week'); if(todayWeekContext().isPast)workspaceElement('todayNewWeek').click(); }
    if(event.target.closest('[data-workspace-credit]')) workspaceElement('cabinetDebtOpen').click();
  });
  document.addEventListener('planner:development-change',()=>{if(document.body.dataset.view==='overview')refreshOpenCabinet()});
  workspaceReady=true;
}
