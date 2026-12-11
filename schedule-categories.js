/* Magic Planner build: 54 */
const PlannerScheduleCategoriesCore = (() => {
  const colors = ['accent','blue','green','purple','orange','pink','red','teal','slate'];
  const clone = value => JSON.parse(JSON.stringify(value));
  const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const fail = message => {throw new Error(message);};
  const safeId = value => typeof value === 'string' && value.length <= 160 && /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(value) && !['__proto__','prototype','constructor','all','none'].includes(value);
  function values(input) {
    const name = String(input.name || '').trim(),color = input.color || 'accent';
    if (!name || name.length > 120) fail('Название категории — от 1 до 120 символов.');
    if (!colors.includes(color)) fail('Выбери цвет категории из палитры.');
    if (input.archived !== undefined && typeof input.archived !== 'boolean') fail('Проверь состояние категории.');
    return {name,color,archived:input.archived ?? false};
  }
  function fresh(records,original) {
    const record = records.find(item => item.id === original.id);
    if (!record || !equal(record,original)) fail('Категория уже изменилась. Открой список заново.');
    return record;
  }
  function create(records,input) {
    if (records.length >= 200) fail('Можно создать до 200 категорий расписания.');
    const record = {id:crypto.randomUUID(),...values(input),revision:0};records.push(record);
    return {kind:'create',after:clone(record)};
  }
  function update(records,original,input) {
    const current = fresh(records,original),revision = current.revision ?? 0;
    if (!safeId(current.id) || !Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER) fail('Проверь версию категории.');
    const after = {...current,...values({...current,...input}),revision:revision + 1};records[records.indexOf(current)] = after;
    return {kind:'update',before:clone(current),after:clone(after)};
  }
  function used(entries,id) {
    return entries.some(entry => entry.categoryId === id || Object.values(entry.exceptions || {}).some(exception => exception.categoryId === id));
  }
  function undo(records,change,entries = []) {
    const current = fresh(records,change.after);
    if (change.kind === 'create') {
      if (used(entries,current.id)) fail('Категория уже используется. Её можно перенести в архив.');
      records.splice(records.indexOf(current),1);return;
    }
    if (!Number.isSafeInteger((current.revision ?? 0) + 1)) fail('Проверь версию категории. Отмена не изменит её данные.');
    records[records.indexOf(current)] = {...clone(change.before),revision:(current.revision ?? 0) + 1};
  }
  function preferences(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) input = {};
    return {kind:['work','personal'].includes(input.kind) ? input.kind : 'all',category:input.category === 'none' || safeId(input.category) ? input.category : 'all'};
  }
  function filter(entries,input) {
    const prefs = preferences(input);
    return entries.filter(entry => (prefs.kind === 'all' || (entry.kind || 'personal') === prefs.kind) &&
      (prefs.category === 'all' || prefs.category === 'none' ? prefs.category === 'all' || !entry.categoryId : entry.categoryId === prefs.category));
  }
  return {colors,clone,equal,safeId,values,create,update,undo,used,preferences,filter};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PlannerScheduleCategoriesCore;

let plannerScheduleCategoriesReady = false;
let plannerScheduleCategoriesListToken = '';
const plannerScheduleCategoryEditorContexts = new WeakMap();
const plannerScheduleCategoryControlContexts = new WeakMap();
const plannerScheduleCategoryFilterInteractions = new WeakMap();
const scheduleCategoriesElement = id => document.getElementById(id);
function scheduleCategoriesRecords() {return Array.isArray(state.scheduleCategories) ? state.scheduleCategories : [];}
function scheduleCategoriesPreferences() {return PlannerScheduleCategoriesCore.preferences(state.settings?.scheduleCategoryFilter);}
function scheduleCategoriesRenderToken() {return JSON.stringify([scheduleCategoriesRecords(),scheduleCategoriesPreferences()]);}
function scheduleCategoryFilter(entries) {return PlannerScheduleCategoriesCore.filter(entries,scheduleCategoriesPreferences());}
function scheduleCategoriesRequire(context) {
  if (!context || context.scope !== scheduleScope() || context.owner !== state) throw new Error('Данные или аккаунт изменились. Открой категории заново.');
}
function scheduleCategoriesError(error) {scheduleCategoriesElement('plannerScheduleCategoryError').textContent = error.message || String(error);}
function scheduleCategoriesContext(original) {return {scope:scheduleScope(),owner:state,original:original ? PlannerScheduleCategoriesCore.clone(original) : null};}
function scheduleCategoriesPersist(change,scope) {
  if (typeof undoStack !== 'undefined') {
    undoStack.push({label:'Категории расписания изменены',restore:() => {
      try {
        scheduleRequireScope(scope);const records = PlannerScheduleCategoriesCore.clone(scheduleCategoriesRecords());
        PlannerScheduleCategoriesCore.undo(records,change,scheduleEntries());state.scheduleCategories = records;renderAll();return {ok:true};
      } catch(error) {return {ok:false,message:error.message};}
    }});
    if (undoStack.length > 20) undoStack.shift();
    if (typeof updateUndoBar === 'function') updateUndoBar();
  }
  save();renderAll();renderPlannerScheduleCategories();
}
function scheduleCategoriesCommit(context,input) {
  scheduleCategoriesRequire(context);
  const records = PlannerScheduleCategoriesCore.clone(scheduleCategoriesRecords()),change = context.original ?
    PlannerScheduleCategoriesCore.update(records,context.original,input) : PlannerScheduleCategoriesCore.create(records,input);
  scheduleCategoriesRequire(context);state.scheduleCategories = records;scheduleCategoriesPersist(change,context.scope);return change;
}
function scheduleCategoryOptions(selected = '',forFilter = false) {
  let html = forFilter ? '<option value="all">Все категории</option><option value="none">Без категории</option>' : '<option value="">Без категории</option>';
  const records = scheduleCategoriesRecords();
  for (const record of records) if (forFilter || !record.archived || record.id === selected) html += '<option value="' + scheduleEscape(record.id) + '">' + scheduleEscape(record.name) + (record.archived ? ' · архив' : '') + '</option>';
  if (selected && (!forFilter || !['all','none'].includes(selected)) && !records.some(record => record.id === selected)) html += '<option value="' + scheduleEscape(selected) + '">Категория недоступна</option>';
  return html;
}
function scheduleCategoryEditorInit(form) {
  if (!form || form.elements.categoryId) return;
  const label = document.createElement('label');label.className = 'schedule-category-editor-field';label.innerHTML = 'Моя категория<select name="categoryId"></select><button class="btn ghost" type="button" data-schedule-manage-categories>Настроить категории</button>';
  form.elements.kind.closest('label').after(label);
  form.addEventListener('click',event => {if (event.target.closest('[data-schedule-manage-categories]')) openPlannerScheduleCategories();});
  form.closest('dialog').addEventListener('close',() => plannerScheduleCategoryEditorContexts.delete(form));
}
function scheduleCategoryEditorWrite(form,entry = {}) {
  scheduleCategoryEditorInit(form);const selected = entry.categoryId || '';
  plannerScheduleCategoryEditorContexts.set(form,{...scheduleCategoriesContext(),initialId:selected});
  form.elements.categoryId.innerHTML = scheduleCategoryOptions(selected);form.elements.categoryId.value = selected;
}
function scheduleCategoryEditorRead(form,options = {}) {
  const context = plannerScheduleCategoryEditorContexts.get(form);scheduleCategoriesRequire(context);
  const id = form.elements.categoryId.value;if (!id) return {categoryId:null};
  if (!PlannerScheduleCategoriesCore.safeId(id) && id !== context.initialId) throw new Error('Проверь категорию события.');
  const category = scheduleCategoriesRecords().find(item => item.id === id);
  if (!options.draft && id !== context.initialId && (!category || category.archived)) throw new Error('Выбери действующую категорию или оставь событие без категории.');
  return {categoryId:id};
}
function scheduleCategoriesDecorate(host) {
  const catalog = scheduleCategoriesRecords();
  const badge = entry => {
    if (!entry?.categoryId) return null;
    const record = catalog.find(item => item.id === entry.categoryId),element = document.createElement('small');element.className = 'schedule-category-tag';
    element.dataset.categoryColor = record?.color || 'slate';element.textContent = record ? record.name + (record.archived ? ' · архив' : '') : 'Категория недоступна';return element;
  };
  host.querySelectorAll('.planner-schedule-event,.planner-schedule-agenda-entry,.planner-schedule-group-entry').forEach(element => {
    element.querySelectorAll('.schedule-category-tag').forEach(tag => tag.remove());
    const id = element.dataset.scheduleEntry || element.dataset.scheduleEdit || element.querySelector('[data-schedule-edit]')?.dataset.scheduleEdit;
    const entry = scheduleCurrentEntry(id),tag = badge(entry);
    if (tag) {
      const target = element.querySelector('.planner-schedule-event-copy') || element.querySelector('div') || element;target.append(tag);
      const button = element.querySelector('.planner-schedule-event-hit');
      if (button) {button.dataset.categoryBaseLabel ||= button.getAttribute('aria-label');button.setAttribute('aria-label',button.dataset.categoryBaseLabel + '. Категория: ' + tag.textContent);}
    }
  });
  host.querySelectorAll('.planner-schedule-day-heading.is-today button,.planner-schedule-day-strip button').forEach(button => {
    const isToday = button.closest('.is-today') || button.dataset.scheduleSelectDate === scheduleToday();
    if (isToday) button.setAttribute('aria-current','date');else button.removeAttribute('aria-current');
  });
}
function scheduleCategoriesRenderList(force = false) {
  const dialog = scheduleCategoriesElement('plannerScheduleCategoryDialog');if (!dialog?.open && !force) return;
  const host = scheduleCategoriesElement('plannerScheduleCategoryRows'),token = JSON.stringify([scheduleScope(),scheduleCategoriesRecords()]);
  if (!force && (token === plannerScheduleCategoriesListToken || host.contains(document.activeElement))) return;
  host.innerHTML = scheduleCategoriesRecords().map(record => '<form class="schedule-category-row" data-category-row="' + scheduleEscape(record.id) + '"><label>Название<input name="name" maxlength="120" required value="' + scheduleEscape(record.name) + '"></label><label>Цвет<select name="color">' + PlannerScheduleCategoriesCore.colors.map(color => '<option value="' + color + '"' + (record.color === color ? ' selected' : '') + '>' + plannerScheduleColorLabels[color] + '</option>').join('') + '</select></label><span class="small">' + (record.archived ? 'В архиве' : 'Действующая') + '</span><button class="btn secondary" type="submit">Сохранить</button><button class="btn ghost" type="button" data-category-archive>' + (record.archived ? 'Вернуть' : 'В архив') + '</button></form>').join('') || '<p class="small">Создай первую категорию, чтобы отмечать события и отбирать их в расписании.</p>';
  host.querySelectorAll('form').forEach(form => plannerScheduleCategoryControlContexts.set(form,scheduleCategoriesContext(scheduleCategoriesRecords().find(record => record.id === form.dataset.categoryRow))));
  plannerScheduleCategoriesListToken = token;
}
function renderPlannerScheduleCategories() {
  if (!plannerScheduleCategoriesReady) return;
  const filters = scheduleCategoriesElement('plannerScheduleCategoryFilters'),prefs = scheduleCategoriesPreferences();
  const kind = scheduleCategoriesElement('plannerScheduleKindFilter'),category = scheduleCategoriesElement('plannerScheduleCategoryFilter'),token = JSON.stringify([scheduleScope(),scheduleCategoriesRecords(),prefs]);
  if (filters.dataset.token !== token || plannerScheduleCategoryControlContexts.get(kind)?.owner !== state) {
    category.innerHTML = scheduleCategoryOptions(prefs.category,true);kind.value = prefs.kind;category.value = prefs.category;
    filters.dataset.token = token;[kind,category,scheduleCategoriesElement('plannerScheduleFilterReset')].forEach(element => plannerScheduleCategoryControlContexts.set(element,scheduleCategoriesContext()));
  }
  const entries = scheduleProjectedEntries(),shown = scheduleCategoryFilter(entries).length;
  scheduleCategoriesElement('plannerScheduleCategoryCount').textContent = shown === entries.length ? 'Событий: ' + shown : 'Показано ' + shown + ' из ' + entries.length;
  const form = scheduleCategoriesElement('plannerScheduleForm'),context = plannerScheduleCategoryEditorContexts.get(form);
  if (context && context.scope === scheduleScope() && context.owner === state) {
    const selected = form.elements.categoryId.value;form.elements.categoryId.innerHTML = scheduleCategoryOptions(selected);form.elements.categoryId.value = selected;
  }
  scheduleCategoriesRenderList();
}
function openPlannerScheduleCategories() {
  if (!plannerScheduleCategoriesReady) initPlannerScheduleCategories();
  const dialog = scheduleCategoriesElement('plannerScheduleCategoryDialog'),form = scheduleCategoriesElement('plannerScheduleCategoryForm');form.reset();
  plannerScheduleCategoryControlContexts.set(form,scheduleCategoriesContext());scheduleCategoriesElement('plannerScheduleCategoryError').textContent = '';
  scheduleCategoriesRenderList(true);if (!dialog.open) dialog.showModal();form.elements.name.focus();
}
function initPlannerScheduleCategories() {
  if (plannerScheduleCategoriesReady) {renderPlannerScheduleCategories();return;}
  const host = scheduleCategoriesElement('plannerScheduleHost');if (!host) return;
  const filters = document.createElement('div');filters.id = 'plannerScheduleCategoryFilters';filters.className = 'schedule-category-filters';filters.dataset.printIgnore = '';
  filters.innerHTML = '<label>Тип события<select id="plannerScheduleKindFilter"><option value="all">Все события</option><option value="work">Уроки</option><option value="personal">Личные события</option></select></label><label>Категория<select id="plannerScheduleCategoryFilter"></select></label><button class="btn ghost" type="button" id="plannerScheduleFilterReset">Показать всё</button><button class="btn secondary" type="button" data-schedule-manage-categories>Категории</button><span class="small" id="plannerScheduleCategoryCount" role="status"></span>';
  host.querySelector('.planner-schedule-toolbar').after(filters);
  const dialog = document.createElement('dialog');dialog.id = 'plannerScheduleCategoryDialog';dialog.className = 'week-dialog planner-schedule-dialog schedule-category-dialog';dialog.dataset.printIgnore = '';
  dialog.innerHTML = '<header class="row-between"><h2>Категории расписания</h2><button class="btn ghost" type="button" data-category-close aria-label="Закрыть категории">×</button></header><p class="small">Название и цвет метки меняются у всех событий. Архив сохраняет назначения; категорию можно вернуть. Цвет самой карточки события настраивается отдельно.</p><form id="plannerScheduleCategoryForm" class="schedule-category-create"><label>Новая категория<input name="name" maxlength="120" required placeholder="Например, спорт"></label><label>Цвет метки<select name="color">' + PlannerScheduleCategoriesCore.colors.map(color => '<option value="' + color + '">' + plannerScheduleColorLabels[color] + '</option>').join('') + '</select></label><button class="btn" type="submit">+ Категория</button></form><div id="plannerScheduleCategoryRows"></div><p class="small" id="plannerScheduleCategoryError" role="status" aria-live="polite"></p><button class="btn ghost" type="button" data-category-close>Готово</button>';
  document.body.append(dialog);scheduleCategoryEditorInit(scheduleCategoriesElement('plannerScheduleForm'));
  filters.addEventListener('click',event => {
    if (event.target.closest('[data-schedule-manage-categories]')) openPlannerScheduleCategories();
    if (event.target.closest('#plannerScheduleFilterReset')) writeFilter(event.target.closest('button'),{kind:'all',category:'all'});
  });
  function writeFilter(control,next) {
    try {scheduleCategoriesRequire(plannerScheduleCategoryFilterInteractions.get(control) || plannerScheduleCategoryControlContexts.get(control));state.settings ||= {};state.settings.scheduleCategoryFilter = PlannerScheduleCategoriesCore.preferences(next);save();renderAll();}
    catch(error) {scheduleMessage(error.message);filters.dataset.token = '';renderPlannerScheduleCategories();}
    finally {plannerScheduleCategoryFilterInteractions.delete(control);}
  }
  for (const type of ['pointerdown','keydown','focusin']) filters.addEventListener(type,event => {
    const control = event.target.closest('#plannerScheduleKindFilter,#plannerScheduleCategoryFilter,#plannerScheduleFilterReset');
    if (control) plannerScheduleCategoryFilterInteractions.set(control,plannerScheduleCategoryControlContexts.get(control));
  });
  filters.addEventListener('change',event => writeFilter(event.target,{kind:scheduleCategoriesElement('plannerScheduleKindFilter').value,category:scheduleCategoriesElement('plannerScheduleCategoryFilter').value}));
  dialog.addEventListener('submit',event => {
    event.preventDefault();const form = event.target,context = plannerScheduleCategoryControlContexts.get(form);
    try {scheduleCategoriesCommit(context,{name:form.elements.name.value,color:form.elements.color.value});scheduleCategoriesElement('plannerScheduleCategoryError').textContent = '';if (!context.original) {form.reset();plannerScheduleCategoryControlContexts.set(form,scheduleCategoriesContext());}scheduleCategoriesRenderList(true);}
    catch(error) {scheduleCategoriesError(error);}
  });
  dialog.addEventListener('click',event => {
    if (event.target.closest('[data-category-close]')) dialog.close();
    const archive = event.target.closest('[data-category-archive]');if (!archive) return;
    const form = archive.closest('form'),context = plannerScheduleCategoryControlContexts.get(form);
    try {scheduleCategoriesCommit(context,{name:form.elements.name.value,color:form.elements.color.value,archived:!context.original.archived});scheduleCategoriesRenderList(true);}
    catch(error) {scheduleCategoriesError(error);}
  });
  dialog.addEventListener('close',() => {scheduleCategoriesElement('plannerScheduleCategoryForm').reset();plannerScheduleCategoryControlContexts.delete(scheduleCategoriesElement('plannerScheduleCategoryForm'));});
  document.addEventListener('planner:scope-change',() => {
    if (dialog.open) dialog.close();plannerScheduleCategoriesListToken = '';plannerScheduleCategoryEditorContexts.delete(scheduleCategoriesElement('plannerScheduleForm'));
    scheduleCategoriesElement('plannerScheduleForm').elements.categoryId.innerHTML = '<option value="">Без категории</option>';
    scheduleCategoriesElement('plannerScheduleCategoryRows').replaceChildren();scheduleCategoriesElement('plannerScheduleCategoryError').textContent = '';
    renderPlannerScheduleCategories();
  });
  plannerScheduleCategoriesReady = true;renderPlannerScheduleCategories();renderPlannerSchedule();
}
