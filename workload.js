/* Magic Planner build: 60 */
(function(root) {
  'use strict';
  const schedule = () => typeof PlannerScheduleCore !== 'undefined' ? PlannerScheduleCore : require('./schedule.js');
  const clone = value => JSON.parse(JSON.stringify(value));
  const kinds = ['lesson','work','rest','ignore'];
  const days = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
  const fail = message => {throw new Error(message);};
  function hours(value) {
    const text = String(value).trim().replace(',','.');
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) fail('Лимит часов — число от 0 до 168, не более двух знаков после запятой.');
    const number = Number(text);
    if (!Number.isFinite(number) || number < 0 || number > 168) fail('Лимит часов — число от 0 до 168.');
    return number;
  }
  const monday = value => schedule().validDate(value) && schedule().monday(value) === value;
  function preferences(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) input = {};
    let regularHours = 45,summerHours = 20;
    try {if (input.regularHours !== undefined) regularHours = hours(input.regularHours);} catch {}
    try {if (input.summerHours !== undefined) summerHours = hours(input.summerHours);} catch {}
    const overrides = {};
    for (const [week,value] of Object.entries(input.overrides || {})) if (monday(week)) {try {overrides[week] = hours(value);} catch {}}
    return {regularHours,summerHours,overrides};
  }
  function configure(current,input,week) {
    if (!monday(week)) fail('Выбери понедельник недели.');
    const overrides = {...preferences(current).overrides};
    if (String(input.override ?? '').trim() === '') delete overrides[week];else overrides[week] = hours(input.override);
    return {...clone(current || {}),regularHours:hours(input.regularHours),summerHours:hours(input.summerHours),overrides};
  }
  function limit(snapshot,week) {
    const prefs = preferences(snapshot.settings?.workload),summer = Number(week.slice(5,7)) >= 6 && Number(week.slice(5,7)) <= 8;
    const overridden = Object.hasOwn(prefs.overrides,week),value = overridden ? prefs.overrides[week] : summer ? prefs.summerHours : prefs.regularHours;
    return {hours:value,source:overridden ? 'override' : summer ? 'summer' : 'regular',hundredths:Math.round(value * 100)};
  }
  function activity(entry) {return kinds.includes(entry.activityType) ? entry.activityType : entry.kind === 'work' ? 'lesson' : 'ignore';}
  function tasks(snapshot,week,dates) {
    const current = snapshot.weekStart === week,history = (snapshot.weekHistory || []).filter(item => item.start === week).at(-1);
    const plan = current ? snapshot.week : history?.tasks,rows = new Map(),transfers = new Map();
    for (const [day,index] of days.map((day,index) => [day,index])) for (const [position,task] of (plan?.[day] || []).entries()) {
      if (!String(task.text || '').trim()) continue;
      const key = task.id ? 'id:' + task.id : 'plan:' + day + ':' + position;
      if (!rows.has(key)) rows.set(key,{text:task.text,done:!!task.done,date:dates[index]});
    }
    for (const [index,item] of (snapshot.scheduledWeekTasks || []).entries()) {
      if (!dates.includes(item.date) || !String(item.task?.text || '').trim()) continue;
      const key = item.task.id ? 'id:' + item.task.id : 'scheduled:' + (item.id || index),record = {text:item.task.text,done:!!item.task.done,date:item.date};
      if (!rows.has(key)) rows.set(key,record);
      if (!transfers.has(key)) transfers.set(key,record);
    }
    return {source:current ? 'current' : history ? 'history' : transfers.size ? 'scheduled' : 'none',total:rows.size,done:[...rows.values()].filter(item => item.done).length,transfers:[...transfers.values()]};
  }
  function income(snapshot,dates) {
    const receipts = new Map();let undated = 0,duplicates = 0,ambiguous = false;
    for (const [year,record] of Object.entries(snapshot.ofzYears || {})) for (const [index,holding] of (record.holdings || []).entries()) {
      for (const [month,receipt] of Object.entries(holding.received || {})) {
        if (!receipt) continue;
        if (!receipt || typeof receipt !== 'object' || !schedule().validDate(receipt.date) || !Number.isSafeInteger(receipt.amountCents) || receipt.amountCents < 0) {undated++;continue;}
        if (!dates.includes(receipt.date)) continue;
        const key = (holding.id ? 'id:' + holding.id : 'legacy:' + year + ':' + index) + ':' + month + ':' + receipt.date;
        if (receipts.has(key)) {duplicates++;if (receipts.get(key).amountCents !== receipt.amountCents) ambiguous = true;continue;}
        receipts.set(key,{date:receipt.date,name:holding.code || 'ОФЗ',amountCents:receipt.amountCents});
      }
    }
    const rows = [...receipts.values()].sort((a,b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));let total = 0,overflow = false;
    for (const receipt of rows) {if (!Number.isSafeInteger(total + receipt.amountCents)) overflow = true;else total += receipt.amountCents;}
    return {rows,totalCents:rows.length && !overflow && !ambiguous ? total : null,undated,duplicates,ambiguous,overflow};
  }
  function movedEvents(entries,week,dates) {
    const moves = new Map();
    for (const series of entries) if (series.recurrence === 'weekly') for (const [anchor,exception] of Object.entries(series.exceptions || {})) {
      if (exception.deleted || !schedule().isAnchor(series,anchor)) continue;
      const actual = schedule().occurrence(series,anchor);if (!actual) continue;
      if (actual.date === anchor && actual.startMinute === series.startMinute || !dates.includes(anchor) && !dates.includes(actual.date)) continue;
      moves.set(series.id + '@' + anchor,{title:actual.title,from:anchor,to:actual.date,startMinute:actual.startMinute,out:dates.includes(anchor) && !dates.includes(actual.date)});
    }
    return [...moves.values()];
  }
  function goalRows(snapshot,links) {
    const source = Array.isArray(links?.goals) ? links.goals : (snapshot.yearGoals || []).filter(goal => String(goal.text || '').trim()).map(goal => ({id:goal.id,title:goal.text,manualPercent:goal.progress ?? (goal.done ? 100 : 0)}));
    return source.map(goal => ({id:goal.id,title:goal.title || goal.text || 'Цель',manualPercent:Math.max(0,Math.min(100,Number(goal.manualPercent) || 0)),linkedDone:Number.isSafeInteger(goal.done) ? goal.done : 0,linkedTotal:Number.isSafeInteger(goal.total) ? goal.total : 0,derivedPercent:Number.isFinite(goal.derivedPercent) ? Math.max(0,Math.min(100,goal.derivedPercent)) : null}));
  }
  function summary(snapshot,week,context = {}) {
    if (!monday(week)) fail('Выбери понедельник недели.');
    const dates = schedule().weekDates(week),events = schedule().project(snapshot.scheduleEntries || [],dates),groups = Object.fromEntries(kinds.map(kind => [kind,{planMinutes:0,explicitMinutes:0,estimatedMinutes:0,explicitCount:0,estimatedCount:0}]));
    for (const entry of events) {
      const group = groups[activity(entry)];
      if (entry.status !== 'cancelled') group.planMinutes += entry.durationMinutes;
      if (Number.isInteger(entry.actualMinutes) && entry.actualMinutes >= 0 && entry.actualMinutes <= 1440) {group.explicitMinutes += entry.actualMinutes;group.explicitCount++;}
      else if (entry.status === 'done') {group.estimatedMinutes += entry.durationMinutes;group.estimatedCount++;}
    }
    const bound = limit(snapshot,week),plannedWorkMinutes = groups.lesson.planMinutes + groups.work.planMinutes,explicitWorkMinutes = groups.lesson.explicitMinutes + groups.work.explicitMinutes,estimatedWorkMinutes = groups.lesson.estimatedMinutes + groups.work.estimatedMinutes;
    return {week,dates,limit:bound,groups,plannedWorkMinutes,explicitWorkMinutes,estimatedWorkMinutes,actualWorkMinutes:explicitWorkMinutes + estimatedWorkMinutes,overPlan:plannedWorkMinutes * 100 > bound.hundredths * 60,overActual:(explicitWorkMinutes + estimatedWorkMinutes) * 100 > bound.hundredths * 60,eventCount:events.length,eventDone:events.filter(entry => entry.status === 'done').length,eventCancelled:events.filter(entry => entry.status === 'cancelled').length,moves:movedEvents(snapshot.scheduleEntries || [],week,dates),tasks:tasks(snapshot,week,dates),income:income(snapshot,dates),goals:goalRows(snapshot,context.goalLinks)};
  }
  const Core = {kinds,hours,monday,preferences,configure,limit,activity,tasks,income,goalRows,summary};root.PlannerWorkloadCore = Core;
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  if (typeof document === 'undefined') return;
  let ready = false,rendering = false,lastToken = '',lastOwner = null,limitContext = null,needsFocus = false,weekInteraction = null;
  const editorContexts = new WeakMap(),get = id => document.getElementById(id);
  const labels = {lesson:'Уроки',work:'Другая работа',rest:'Явно запланированный отдых',ignore:'Не учитывать'};
  const scope = () => root.MagicPlannerPersistence?.getScope?.() || 'local',owner = () => ({scope:scope(),state}),valid = context => context && context.scope === scope() && context.state === state;
  const selectedWeek = () => typeof plannerScheduleWeek === 'string' && monday(plannerScheduleWeek) ? plannerScheduleWeek : schedule().monday(localPlannerDate());
  const escape = value => String(value ?? '').replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const time = minutes => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(minutes / 60) + ' ч';
  const date = value => value.split('-').reverse().join('.');
  function money(cents) {
    const whole = BigInt(cents) / 100n,fraction = String(BigInt(cents) % 100n).padStart(2,'0');
    return new Intl.NumberFormat('ru-RU').format(whole) + (fraction === '00' ? '' : ',' + fraction) + ' ₽';
  }
  function workloadEditorInit(form) {
    if (!form || form.elements.activityType) return;
    const fields = document.createElement('div');fields.className = 'workload-editor-fields';
    fields.innerHTML = '<label>Вид нагрузки<select name="activityType"><option value="">Автоматически по типу события</option><option value="lesson">Урок</option><option value="work">Другая работа</option><option value="rest">Отдых</option><option value="ignore">Не учитывать</option></select></label><label>Фактическое время, минут<input name="actualMinutes" type="number" min="0" max="1440" step="1" placeholder="Не записано"></label><p class="small" data-workload-actual-hint></p>';
    form.elements.notes?.closest('label')?.before(fields);if (!fields.parentElement) form.querySelector('.planner-schedule-form-grid').after(fields);
    form.closest('dialog').addEventListener('close',() => editorContexts.delete(form));
  }
  function workloadEditorWrite(form,entry = {}) {
    workloadEditorInit(form);editorContexts.set(form,{...owner(),originalActual:entry.actualMinutes ?? null});
    form.elements.activityType.value = kinds.includes(entry.activityType) ? entry.activityType : '';
    form.elements.actualMinutes.value = entry.actualMinutes ?? '';
  }
  function workloadEditorMode(form,mode,existing,copy) {
    workloadEditorInit(form);
    const series = mode === 'series' || mode === 'following' || !existing && form.elements.recurrence.value === 'weekly';
    form.elements.actualMinutes.disabled = series || copy;
    form.querySelector('[data-workload-actual-hint]').textContent = copy ? 'Новая копия начинается без фактического времени.' : series ? 'Факт записывается только для одного события. Для повтора открой «Только это событие».' : 'Пусто — факт не записан. Для выполненного события отчёт отдельно покажет оценку по его длительности. Явно введённое время учитывается и у отменённой записи.';
  }
  function workloadEditorRead(form,options = {}) {
    const context = editorContexts.get(form);if (!valid(context)) fail('Аккаунт или данные изменились. Открой событие заново.');
    const activityType = form.elements.activityType.value || null;
    if (activityType !== null && !kinds.includes(activityType)) fail('Выбери вид нагрузки.');
    let actualMinutes = null;
    if (form.elements.actualMinutes.disabled) {
      if (form.elements.editScope.value === 'series') actualMinutes = context.originalActual;
    } else if (form.elements.actualMinutes.value !== '') {
      const value = Number(form.elements.actualMinutes.value);
      if (!Number.isInteger(value) || value < 0 || value > 1440 || form.elements.actualMinutes.validity.badInput) {
        if (options.draft) return {activityType,actualMinutes:context.originalActual};
        fail('Фактическое время — целые минуты от 0 до 1440.');
      }
      actualMinutes = value;
    }
    return {activityType,actualMinutes};
  }
  function renderPlannerWorkload(force = false) {
    if (!ready || rendering) return;rendering = true;
    try {
      const week = selectedWeek(),links = root.GoalLinksCore?.summary ? root.GoalLinksCore.summary(state) : typeof root.getGoalLinksSummary === 'function' ? root.getGoalLinksSummary() : undefined;
      const token = JSON.stringify([scope(),week,state.settings?.workload,state.scheduleEntries,state.weekStart,state.week,state.weekHistory,state.scheduledWeekTasks,state.ofzYears,links || state.yearGoals]);
      if (!force && token === lastToken && lastOwner === state && get('plannerWorkloadRows').children.length) return;
      const result = summary(state,week,{goalLinks:links}),prefs = preferences(state.settings?.workload),form = get('plannerWorkloadLimits');
      get('plannerWorkloadWeek').value = week;get('plannerWorkloadPeriod').textContent = date(week) + ' — ' + date(result.dates[6]);
      get('plannerWorkloadLimit').textContent = 'Лимит: ' + time(result.limit.hours * 60) + ' · ' + ({override:'для выбранной недели',summer:'летний',regular:'обычный'}[result.limit.source]);
      const warning = get('plannerWorkloadWarning');warning.hidden = !result.overPlan && !result.overActual;
      warning.textContent = result.overPlan ? 'Плановая нагрузка выше лимита на ' + time(result.plannedWorkMinutes - result.limit.hours * 60) + '. Пересмотри записи расписания; автоматической отмены нет.' : result.overActual ? 'Записанный факт и оценка выполненных событий выше лимита. События остаются в расписании.' : '';
      const actualCount = result.groups.lesson.explicitCount + result.groups.work.explicitCount;
      get('plannerWorkloadPlan').textContent = time(result.plannedWorkMinutes);
      get('plannerWorkloadActual').textContent = actualCount ? time(result.explicitWorkMinutes) : 'Не записано';
      get('plannerWorkloadEstimate').textContent = time(result.estimatedWorkMinutes);
      const estimateRows=get('plannerWorkloadEstimates'),open=estimateRows.open,observed=owner();
      const items=schedule().project(state.scheduleEntries||[],result.dates).filter(e=>['lesson','work'].includes(activity(e))&&e.status==='done'&&e.actualMinutes==null);
      const heading=document.createElement('summary');heading.textContent='Уточнить время · '+items.length;
      estimateRows.replaceChildren(heading);estimateRows.hidden=!items.length;estimateRows.open=open&&!!items.length;
      for (const item of items) {
        const b=document.createElement('button');b.type='button';b.className='btn secondary';
        b.textContent=date(item.date)+' · '+schedule().time(item.startMinute)+' · '+item.title;
        b.onclick=()=>{if(!valid(observed)||!b.isConnected)return;
          if (item.kind==='work' && root.PlannerWorkCoach?.openReview(item.id)) return;
          openPlannerScheduleEntry(item.id,item.date,item.startMinute,'actualMinutes');
        };
        estimateRows.append(b);
      }
      get('plannerWorkloadActualNote').textContent = 'Введено: ' + time(result.explicitWorkMinutes) + ' · оценка: ' + time(result.estimatedWorkMinutes);
      get('plannerWorkloadRows').innerHTML = ['lesson','work','rest'].map(kind => {const row = result.groups[kind];return '<tr><th scope="row">' + labels[kind] + '</th><td>' + time(row.planMinutes) + '</td><td>' + (row.explicitCount ? time(row.explicitMinutes) : '—') + '</td><td>' + (row.estimatedCount ? time(row.estimatedMinutes) : '—') + '</td></tr>';}).join('');
      const taskHint = {current:'По открытому недельному плану.',history:'По сохранённому снимку недели.',scheduled:'Полного плана недели нет; показаны назначенные переносом задачи.',none:'Для этой недели нет сохранённого плана задач.'}[result.tasks.source];
      get('plannerWorkloadTasks').innerHTML = '<h3>Задачи и события</h3><p>' + (result.tasks.source === 'none' ? taskHint : 'Выполнено задач: <strong>' + result.tasks.done + ' из ' + result.tasks.total + '</strong>') + '</p>' + (result.tasks.source === 'none' ? '' : '<p class="small">' + taskHint + '</p>') + '<p>Задач в очереди переноса на эту неделю: <strong>' + result.tasks.transfers.length + '</strong></p><p class="small">Показаны только сохранённые записи о переносах; переносы без отдельной истории не восстанавливаются.</p><p>Событий выполнено: <strong>' + result.eventDone + ' из ' + result.eventCount + '</strong> · отменено: ' + result.eventCancelled + '</p><p>Переносы событий: <strong>' + result.moves.length + '</strong>' + (result.moves.some(item => item.out) ? ' · из них за пределы недели: ' + result.moves.filter(item => item.out).length : '') + '</p>';
      const receipts = result.income;
      get('plannerWorkloadIncome').innerHTML = '<h3>Купоны ОФЗ с датой</h3>' + (receipts.rows.length ? '<p><strong>' + (receipts.totalCents === null ? 'Проверь повторяющиеся или слишком большие записи' : money(receipts.totalCents)) + '</strong> · записей: ' + receipts.rows.length + '</p><ul>' + receipts.rows.map(item => '<li>' + date(item.date) + ' · ' + escape(item.name) + ': ' + money(item.amountCents) + '</li>').join('') + '</ul>' : '<p>Нет записей о поступлениях с датами.</p>') + '<p class="small">Это только зарегистрированные купоны ОФЗ, а не зарплата и не полный доход недели. Месячные суммы без дат, балансы учеников и отметки выплат сюда не включены.</p>' + (receipts.duplicates ? '<p class="small">Повторяющиеся записи одного купона учитываются один раз.</p>' : '');
      get('plannerWorkloadGoals').innerHTML = '<h3>Текущая готовность целей</h3><p class="small">Текущее состояние, не изменение за выбранную неделю.</p>' + (result.goals.length ? '<ul class="workload-goals">' + result.goals.map(goal => '<li><strong>' + escape(goal.title) + '</strong><span>Вручную: ' + goal.manualPercent + '%</span><progress max="100" value="' + goal.manualPercent + '"></progress>' + (goal.linkedTotal ? '<small>По связанным записям: ' + goal.linkedDone + ' из ' + goal.linkedTotal + (goal.derivedPercent === null ? '' : ' · ' + goal.derivedPercent + '%') + '</small>' : '') + '</li>').join('') + '</ul>' : '<p class="small">Цели пока не записаны.</p>');
      if (force || !form.contains(document.activeElement)) {
        form.elements.regularHours.value = String(prefs.regularHours);form.elements.summerHours.value = String(prefs.summerHours);form.elements.override.value = prefs.overrides[week] ?? '';
        get('plannerWorkloadOverrideWeek').textContent = 'Для недели с ' + date(week);limitContext = needsFocus ? null : {...owner(),week,before:JSON.stringify(state.settings?.workload ?? null)};
      }
      lastToken = token;lastOwner = state;
    } finally {rendering = false;}
  }
  function initPlannerWorkload() {
    if (ready) {renderPlannerWorkload();return;}
    const page = get('work');if (!page) return;
    const host = document.createElement('article');host.id = 'plannerWorkloadHost';host.className = 'card planner-workload';
    host.innerHTML = '<header class="row-between"><div><h2>Нагрузка и итоги недели</h2><p class="small" id="plannerWorkloadPeriod"></p></div><label>Неделя (понедельник)<input id="plannerWorkloadWeek" type="date" min="1900-01-01" max="9998-12-31"></label></header><div class="workload-kpis"><div><span>План работы</span><strong id="plannerWorkloadPlan"></strong></div><div><span>Факт работы и оценка</span><strong id="plannerWorkloadActual"></strong><small id="plannerWorkloadActualNote"></small></div><div><span id="plannerWorkloadLimit"></span><small>Сезон определяется по понедельнику: июнь–август — лето.</small></div></div><p id="plannerWorkloadWarning" class="workload-warning" role="status" hidden></p><div class="workload-scroll"><table><thead><tr><th>Вид</th><th>План</th><th>Введённый факт</th><th>Оценка выполненного</th></tr></thead><tbody id="plannerWorkloadRows"></tbody></table></div><p class="small">Учитываются все события недели, независимо от фильтров расписания. Оценка — по длительности выполненных событий без введённого факта. Введённое время учитывается и для отменённых записей. Суммируются длительности; пересекающиеся записи считаются отдельно. Отдых учитывается только при явном выборе «Отдых», свободные часы не вычисляются.</p><details class="workload-limit-settings"><summary>Настроить лимиты</summary><form id="plannerWorkloadLimits"><label>Обычная неделя, часов<input name="regularHours" inputmode="decimal" maxlength="10" required></label><label>Летняя неделя, часов<input name="summerHours" inputmode="decimal" maxlength="10" required></label><label><span id="plannerWorkloadOverrideWeek"></span><input name="override" inputmode="decimal" maxlength="10" placeholder="По сезону"></label><button class="btn" type="submit">Сохранить лимиты</button><button class="btn ghost" type="button" id="plannerWorkloadSeasonal">Убрать недельный лимит</button><p class="small">Пустое поле недели использует сезонный лимит. Изменения применяются после сохранения.</p><p id="plannerWorkloadError" class="small" role="status"></p></form></details><div class="workload-week-summary"><section id="plannerWorkloadTasks"></section><section id="plannerWorkloadIncome"></section><section id="plannerWorkloadGoals"></section></div>';
    page.append(host);workloadEditorInit(get('plannerScheduleForm'));
    const confirmed=get('plannerWorkloadActual').parentElement,estimate=document.createElement('div');
    confirmed.querySelector('span').textContent='Подтверждено';
    get('plannerWorkloadActualNote').hidden=true;
    estimate.innerHTML='<span>По длительности</span><strong id="plannerWorkloadEstimate"></strong><details id="plannerWorkloadEstimates"></details>';
    confirmed.after(estimate);
    const picker = get('plannerWorkloadWeek'),form = get('plannerWorkloadLimits');
    for (const type of ['pointerdown','keydown','focusin']) picker.addEventListener(type,() => {weekInteraction = owner();});
    picker.onchange = () => {
      if (weekInteraction && !valid(weekInteraction)) {get('plannerWorkloadError').textContent = 'Аккаунт изменился. Выбери неделю заново.';renderPlannerWorkload(true);weekInteraction = null;return;}
      try {const week = schedule().monday(picker.value);needsFocus = false;limitContext = null;scheduleNavigate(week);renderPlannerWorkload(true);get('plannerWorkloadError').textContent = '';}
      catch(error) {get('plannerWorkloadError').textContent = error.message;renderPlannerWorkload(true);}
      weekInteraction = null;
    };
    form.addEventListener('focusin',() => {if (needsFocus || !limitContext) {needsFocus = false;limitContext = {...owner(),week:selectedWeek(),before:JSON.stringify(state.settings?.workload ?? null)};}});
    form.onsubmit = event => {
      event.preventDefault();
      try {
        if (!valid(limitContext) || limitContext.week !== selectedWeek() || limitContext.before !== JSON.stringify(state.settings?.workload ?? null)) fail('Неделя, аккаунт или лимиты изменились. Открой настройки заново.');
        const next = configure(state.settings?.workload,{regularHours:form.elements.regularHours.value,summerHours:form.elements.summerHours.value,override:form.elements.override.value},limitContext.week);
        state.settings.workload = next;const stored = save();renderPlannerWorkload(true);get('plannerWorkloadError').textContent = stored === false ? 'Лимиты применены, но не сохранены на устройстве. Проверь статус сохранения в настройках.' : 'Лимиты сохранены.';
      } catch(error) {get('plannerWorkloadError').textContent = error.message;}
    };
    get('plannerWorkloadSeasonal').onclick = () => {form.elements.override.value = '';get('plannerWorkloadError').textContent = 'Недельный лимит будет убран после сохранения.';};
    host.querySelector('.workload-limit-settings').addEventListener('toggle',event => {if (event.currentTarget.open) {renderPlannerWorkload(true);get('plannerWorkloadError').textContent = '';}});
    const previousRender = renderPlannerSchedule,previousSave = save;
    renderPlannerSchedule = function() {const result = previousRender.apply(this,arguments);renderPlannerWorkload();return result;};
    save = function() {const result = previousSave.apply(this,arguments);renderPlannerWorkload();return result;};
    document.addEventListener('planner:scope-change',() => {limitContext = null;needsFocus = true;editorContexts.delete(get('plannerScheduleForm'));form.reset();lastToken = '';renderPlannerWorkload(true);get('plannerWorkloadError').textContent = '';});
    ready = true;renderPlannerWorkload();
  }
  root.scheduleWorkloadEditorInit = workloadEditorInit;root.scheduleWorkloadEditorWrite = workloadEditorWrite;root.scheduleWorkloadEditorRead = workloadEditorRead;root.scheduleWorkloadEditorMode = workloadEditorMode;
  root.initPlannerWorkload = initPlannerWorkload;root.renderPlannerWorkload = renderPlannerWorkload;
})(typeof globalThis !== 'undefined' ? globalThis : this);
