/* Magic Planner build: 56 */
/* Registry records are shared; a section stores only their stable IDs. */
const BuilderBlocksCore = (() => {
  const fieldTypes = ['text','number','date','checkbox'];
  const widgetSources = ['today','goals','monthPlans','savings','credit','development','finance','priorities'];
  const clone = value => JSON.parse(JSON.stringify(value));
  const uuid = () => crypto.randomUUID();
  const fail = message => { throw new Error(message); };
  const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  function title(value, fallback) {
    const text = String(value ?? '').trim();
    if (!text && fallback) return fallback;
    if (!text || text.length > 240) fail('Название должно содержать от 1 до 240 символов.');
    return text;
  }
  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(value) || value < '1900-01-01' || value > '9998-12-31') return false;
    const date = new Date(value + 'T12:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
  }
  function cell(type, value) {
    if (!fieldTypes.includes(type)) fail('Неизвестный тип столбца.');
    if (type === 'checkbox') {
      if (value === '' || value === null || value === undefined) return false;
      if (typeof value !== 'boolean') fail('Для отметки нужно значение «да» или «нет».');
      return value;
    }
    if (value === '' || value === null || value === undefined) return '';
    if (type === 'text') {
      const text = String(value);
      if (text.length > 20000) fail('Текст в ячейке не должен превышать 20 000 символов.');
      return text;
    }
    if (type === 'date') {
      if (!validDate(String(value))) fail('Укажи существующую дату в формате день, месяц, год.');
      return String(value);
    }
    const text = String(value).replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
    if (!/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(text)) fail('Введи число; дробную часть можно отделить запятой.');
    const significant = text.split(/e/i)[0].replace(/[+.-]/g,'').replace(/^0+/,'').replace(/0+$/,'');
    const number = Number(text);
    if (significant.length > 15 || !Number.isFinite(number) || Math.abs(number) > Number.MAX_SAFE_INTEGER || number === 0 && significant.length > 0) fail('Число слишком большое, слишком малое или содержит больше 15 значащих цифр.');
    return number;
  }
  function safeImage(image,limit = 150000) {
    return !image || typeof image === 'string' && image.length <= limit && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/.test(image);
  }
  function find(config,id) {
    return (config.blocks || []).find(block => block.id === id) || fail('Блок уже удалён. Открой список заново.');
  }
  function section(config,id) {
    return (config.sections || []).find(item => item.id === id) || fail('Раздел уже удалён. Выбери другой раздел.');
  }
  function make(type, values = {}) {
    if (!['note','table','widget'].includes(type)) fail('Неизвестный вид блока.');
    const block = {id:uuid(),type,title:title(values.title,{note:'Заметка',table:'Моя таблица',widget:'Виджет'}[type])};
    if (type === 'note') {
      block.body = String(values.body || '');
      if (block.body.length > 100000) fail('Заметка не должна превышать 100 000 символов.');
      if (!safeImage(values.image)) fail('Картинка слишком большая или имеет неподдерживаемый формат.');
      if (values.image) block.image = values.image;
    }
    if (type === 'widget') {
      if (!widgetSources.includes(values.source)) fail('Выбери готовый виджет.');
      block.source = values.source;
    }
    if (type === 'table') block.table = {columns:[{id:uuid(),label:'Название',type:'text'},{id:uuid(),label:'Значение',type:'number'}],rows:[]};
    return block;
  }
  function attach(config,sectionId,blockId,index) {
    find(config,blockId);
    const destination = section(config,sectionId);
    destination.blocks ||= [];
    if (!destination.blocks.includes(blockId)) destination.blocks.splice(Number.isInteger(index) ? Math.min(Math.max(0,index),destination.blocks.length) : destination.blocks.length,0,blockId);
  }
  function detach(config,sectionId,blockId) {
    const destination = section(config,sectionId);
    const index = destination.blocks.indexOf(blockId);
    if (index < 0) fail('Блок уже убран из этого раздела.');
    destination.blocks.splice(index,1);
    return {sectionId,blockId,index};
  }
  function move(config,sectionId,blockId,direction) {
    const destination = section(config,sectionId);
    const index = destination.blocks.indexOf(blockId),next = index + direction;
    if (index < 0 || ![-1,1].includes(direction)) fail('Блок уже перемещён или удалён.');
    if (next < 0 || next >= destination.blocks.length) return;
    [destination.blocks[index],destination.blocks[next]] = [destination.blocks[next],destination.blocks[index]];
  }
  function remove(config,id) {
    const block = clone(find(config,id));
    const index = config.blocks.findIndex(item => item.id === id);
    const placements = [];
    config.sections.forEach(item => {
      const place = item.blocks.indexOf(id);
      if (place >= 0) {placements.push({sectionId:item.id,index:place});item.blocks = item.blocks.filter(value => value !== id);}
    });
    config.blocks.splice(index,1);
    return {block,index,placements};
  }
  function restore(config,snapshot) {
    if (config.blocks.some(block => block.id === snapshot.block.id)) fail('Блок с таким ID уже существует; отмена не заменит его данные.');
    config.blocks.splice(Math.min(snapshot.index,config.blocks.length),0,clone(snapshot.block));
    snapshot.placements.forEach(place => {if (config.sections.some(item => item.id === place.sectionId)) attach(config,place.sectionId,snapshot.block.id,place.index);});
  }
  function table(config,id) {
    const block = find(config,id);
    if (block.type !== 'table' || !block.table) fail('Этот блок не является таблицей.');
    return block.table;
  }
  const blank = type => type === 'checkbox' ? false : '';
  function setCell(config,id,rowId,columnId,value,expected) {
    const data = table(config,id),column = data.columns.find(item => item.id === columnId),row = data.rows.find(item => item.id === rowId);
    if (!column || !row) fail('Строка или столбец уже удалены.');
    const current = row.cells?.[columnId] ?? blank(column.type);
    if (expected !== undefined && !equal(current,expected)) fail('Ячейка изменилась в другом окне. Обнови блок и проверь новое значение.');
    const parsed = cell(column.type,value);
    row.cells ||= {}; row.cells[columnId] = parsed;
    return parsed;
  }
  function addRow(config,id) {
    const data = table(config,id);
    if (data.rows.length >= 10000) fail('В одной таблице можно хранить до 10 000 строк.');
    const row = {id:uuid(),cells:Object.fromEntries(data.columns.map(column => [column.id,blank(column.type)]))};
    data.rows.push(row);return row;
  }
  function removeRow(config,id,rowId) {
    const data = table(config,id),index = data.rows.findIndex(row => row.id === rowId);
    if (index < 0) fail('Строка уже удалена.');
    return {row:clone(data.rows.splice(index,1)[0]),index};
  }
  function restoreRow(config,id,snapshot) {
    const data = table(config,id);
    if (data.rows.some(row => row.id === snapshot.row.id)) fail('Строка уже восстановлена.');
    const row = {...clone(snapshot.row),cells:Object.fromEntries(data.columns.map(column => [column.id,cell(column.type,snapshot.row.cells?.[column.id] ?? blank(column.type))]))};
    data.rows.splice(Math.min(snapshot.index,data.rows.length),0,row);
  }
  function addColumn(config,id,label,type) {
    const data = table(config,id);
    if (data.columns.length >= 50) fail('В одной таблице можно создать до 50 столбцов.');
    if (!fieldTypes.includes(type)) fail('Выбери тип столбца.');
    const column = {id:uuid(),label:title(label),type};
    data.columns.push(column);data.rows.forEach(row => {row.cells ||= {};row.cells[column.id] = blank(type);});
    return column;
  }
  function editColumn(config,id,columnId,label,type) {
    const data = table(config,id),column = data.columns.find(item => item.id === columnId);
    if (!column) fail('Столбец уже удалён.');
    if (!fieldTypes.includes(type)) fail('Выбери тип столбца.');
    const name = title(label);
    const converted = data.rows.map((row,index) => {
      try {return cell(type,row.cells?.[columnId]);}
      catch(error) {fail('Строка ' + (index + 1) + ': ' + error.message + ' Тип столбца не изменён.');}
    });
    Object.assign(column,{label:name,type});
    data.rows.forEach((row,index) => {row.cells ||= {};row.cells[columnId] = converted[index];});
  }
  function removeColumn(config,id,columnId) {
    const data = table(config,id),index = data.columns.findIndex(column => column.id === columnId);
    if (index < 0) fail('Столбец уже удалён.');
    if (data.columns.length <= 1) fail('В таблице должен остаться хотя бы один столбец.');
    const column = clone(data.columns.splice(index,1)[0]),values = {};
    data.rows.forEach(row => {values[row.id] = row.cells?.[columnId] ?? blank(column.type);if (row.cells) delete row.cells[columnId];});
    return {column,index,values};
  }
  function restoreColumn(config,id,snapshot) {
    const data = table(config,id);
    if (data.columns.some(column => column.id === snapshot.column.id)) fail('Столбец уже восстановлен.');
    data.columns.splice(Math.min(snapshot.index,data.columns.length),0,clone(snapshot.column));
    data.rows.forEach(row => {row.cells ||= {};row.cells[snapshot.column.id] = clone(snapshot.values[row.id] ?? blank(snapshot.column.type));});
  }
  function summary(snapshot,source,context = {}) {
    const date = context.date || new Date().toISOString().slice(0,10),period = context.period || date.slice(0,7);
    const result = {stats:[],rows:[],empty:'Пока нет записей.'};
    if (source === 'goals') {
      result.rows = (snapshot.yearGoals || []).filter(goal => String(goal.text || '').trim()).map(goal => ({label:goal.text,value:Math.max(0,Math.min(100,Number(goal.progress) || (goal.done ? 100 : 0))) + '%',percent:Math.max(0,Math.min(100,Number(goal.progress) || (goal.done ? 100 : 0)))}));
      result.stats = [['Завершено',result.rows.filter(row => row.percent >= 100).length + ' из ' + result.rows.length]];
    } else if (source === 'monthPlans') {
      result.rows = (snapshot.monthlyPlans?.[period] || []).map(plan => ({label:plan.name || 'План',value:(plan.days || []).length + (plan.goal ? ' из ' + plan.goal : ' отметок'),percent:plan.goal ? Math.min(100,(plan.days || []).length / plan.goal * 100) : null}));
    } else if (source === 'savings') {
      const savings = context.savings || {rows:[]};
      result.rows = savings.rows.filter(row => !row.archived).map(row => ({label:row.name,value:row.totalCents,goal:row.targetCents,percent:row.progress,money:true}));
    } else if (source === 'credit') {
      const credit = snapshot.creditTracker || {},initial = credit.initialCents || 0,paid = (credit.payments || []).reduce((sum,item) => sum + (item.amountCents || 0),0);
      result.rows = initial ? [{label:'Осталось',value:Math.max(0,initial - paid),money:true},{label:'Погашено',value:paid,money:true,percent:Math.min(100,paid / initial * 100)}] : [];
      result.empty = 'Кредит пока не задан.';
    } else if (source === 'development') {
      const development = context.development || {};
      if(development.training){
        result.stats=[['Готово',development.training.done+' из '+development.training.total]];
        result.rows=(development.training.rows||[]).map(item=>({label:item.name,value:item.done?'Готово':'В планах',percent:item.done?100:0}));
        result.empty='В этом месяце пока нет записей развития.';
      }else result.rows = ['body','mind','general'].flatMap((area,index) => development[area]?.total ? [{label:['Тело','Мозг','Общее'][index],value:development[area].marked + ' отметок',percent:development[area].target ? development[area].percent : null}] : []);
    } else if (source === 'finance') {
      const finance = context.finance || {};
      result.rows = [{label:'Доходы',value:finance.hasIncome ? finance.income : null,money:true},{label:'Расходы',value:finance.expense ?? null,money:true},{label:'Результат месяца',value:finance.hasIncome ? finance.income - (finance.expense || 0) : null,money:true}];
    } else if (source === 'priorities') {
      result.rows = (snapshot.monthPriorities?.[period] || []).filter(item => item.title || item.image).map(item => ({label:item.title || 'Приоритет',image:safeImage(item.image,1400000) ? item.image : ''}));
    } else if (source === 'today') {
      const days = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
      const stamp = new Date(date + 'T12:00:00Z'),offset = (stamp.getUTCDay() + 6) % 7;
      const monday = new Date(stamp);monday.setUTCDate(monday.getUTCDate() - offset);
      if (snapshot.weekStart && snapshot.weekStart !== monday.toISOString().slice(0,10)) result.empty = 'Открыт план другой недели. Перейди к недельному плану, чтобы выбрать перенос задач.';
      else result.rows = (snapshot.week?.[days[offset]] || []).filter(task => String(task.text || '').trim()).map(task => ({label:task.text,value:task.done ? 'Выполнено' : 'В планах'}));
      result.stats = result.rows.length ? [['Выполнено',result.rows.filter(row => row.value === 'Выполнено').length + ' из ' + result.rows.length]] : [];
    }
    return result;
  }
  return {fieldTypes,widgetSources,clone,equal,title,cell,validDate,safeImage,find,make,attach,detach,move,remove,restore,setCell,addRow,removeRow,restoreRow,addColumn,editColumn,removeColumn,restoreColumn,summary};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = BuilderBlocksCore;

const builderWidgetLabels = {today:'Сегодня',goals:'Обзор целей',monthPlans:'Планы на месяц',savings:'Готовность накоплений',credit:'Кредит',development:'Моё развитие',finance:'Финансовая сводка',priorities:'Приоритеты месяца'};
const builderFieldLabels = {text:'Текст',number:'Число',date:'Дата',checkbox:'Отметка'};
let builderBlocksReady = false;
let builderPickerContext = null;
let builderEditorContext = null;
let builderEditorImage = '';
let builderImagePending = false;
let builderImageGeneration = 0;
const builderTablePages = new Map();
const builderRowVersions = new WeakMap();
const builderRenderScopes = new WeakMap();
const builderRegistryVersions = new WeakMap();
const builderCellTimers = new Map();
const builderElement = id => document.getElementById(id);
function builderEscape(value) {return String(value ?? '').replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
function builderBlocksAPI() {
  if (!window.PlannerBuilder) throw new Error('Настройки разделов ещё загружаются.');
  return window.PlannerBuilder;
}
function builderBlocksScope() {return builderBlocksAPI().scope();}
function builderBlocksMutate(callback,scope = builderBlocksScope()) {
  const result = builderBlocksAPI().mutate(callback,{scope});
  if (result?.ok === false) throw new Error(result.message || 'Раздел изменился. Открой его заново.');
  return result;
}
function builderBlocksError(error,target = 'builderBlockError') {
  const element = typeof target === 'string' ? builderElement(target) : target;
  if (element) {element.textContent = error.message || String(error);element.setAttribute('role','status');}
}
function builderBlocksRefresh() {
  builderBlocksAPI().render();
  if (builderElement('builderBlockRegistry')?.open) renderBuilderBlockRegistry();
  if (builderElement('builderBlockPicker')?.open) renderBuilderBlockPicker();
}
function builderBlocksUndo(label,restore,scope = builderBlocksScope()) {
  if (typeof undoStack === 'undefined') return;
  undoStack.push({label,restore:() => {
    try {builderBlocksMutate(restore,scope);builderBlocksRefresh();return {ok:true};}
    catch(error) {return {ok:false,message:error.message};}
  }});
  if (undoStack.length > 20) undoStack.shift();
  if (typeof updateUndoBar === 'function') updateUndoBar();
}
function builderShowDialog(dialog) {
  ['builderBlockPicker','builderBlockEditor','builderBlockRegistry'].forEach(id => {const other = builderElement(id);if (other !== dialog && other?.open) other.close();});
  if (!dialog.open) dialog.showModal();
}
function builderWidgetContext() {
  const date = typeof localPlannerDate === 'function' ? localPlannerDate() : new Date().toISOString().slice(0,10);
  const period = typeof cabinetPeriod !== 'undefined' && cabinetPeriod ? cabinetPeriod : date.slice(0,7);
  return {date,period,savings:typeof getUnifiedSavingsSummary === 'function' ? getUnifiedSavingsSummary() : null,
    development:typeof getDevelopmentSummary === 'function' ? getDevelopmentSummary(period) : null,
    finance:typeof financeMonthData === 'function' ? financeMonthData(period) : null};
}
function builderWidgetHTML(block) {
  const data = BuilderBlocksCore.summary(state,block.source,builderWidgetContext());
  const money = value => value === null || value === undefined ? '—' : typeof budgetMoney === 'function' ? budgetMoney(value) : (value / 100).toLocaleString('ru-RU') + ' ₽';
  return (data.stats.length ? '<div class="builder-widget-stats">' + data.stats.map(row => '<span>' + builderEscape(row[0]) + ' <strong>' + builderEscape(row[1]) + '</strong></span>').join('') + '</div>' : '') +
    (data.rows.length ? '<ul class="builder-widget-list">' + data.rows.slice(0,12).map(row => '<li>' + (row.image ? '<img class="builder-widget-picture" src="' + builderEscape(row.image) + '" alt="">' : '') + '<div><div class="row-between"><span>' + builderEscape(row.label) + '</span>' + (row.value !== undefined ? '<strong>' + builderEscape(row.money ? money(row.value) + (row.goal ? ' / ' + money(row.goal) : '') : row.value) + '</strong>' : '') + '</div>' + (row.percent !== undefined && row.percent !== null ? '<progress max="100" value="' + Math.max(0,Math.min(100,row.percent)) + '" aria-label="' + builderEscape(row.label) + '"></progress>' : '') + '</div></li>').join('') + '</ul>' + (data.rows.length > 12 ? '<p class="small">Показаны первые 12 записей. Остальные доступны в источнике.</p>' : '') : '<p class="small">' + builderEscape(data.empty) + '</p>') +
    '<button class="cabinet-link" type="button" data-builder-source="' + builderEscape(block.source) + '">Открыть источник ›</button>';
}
function builderOpenSource(source) {
  const routes = {today:['week'],goals:['week','goals'],monthPlans:['month'],savings:['treasury','unifiedSavingsHost'],credit:['treasury','treasury-credit'],development:['development'],finance:['treasury','treasury-budget'],priorities:['overview','monthPriorities']};
  const route = routes[source];
  if (!route || typeof openPlannerView !== 'function') return;
  openPlannerView(route[0]);
  if (route[1]) {
    if (source === 'goals' && typeof openCabinetShortcut === 'function') openCabinetShortcut('goals');
    else if (typeof workspaceGoTo === 'function') workspaceGoTo(route[1]);
  }
}
function builderCellHTML(block,row,column) {
  const value = row.cells?.[column.id] ?? (column.type === 'checkbox' ? false : '');
  const attributes = ' data-builder-cell="' + builderEscape(column.id) + '" data-builder-block="' + builderEscape(block.id) + '" data-builder-row="' + builderEscape(row.id) + '" data-builder-original="' + builderEscape(JSON.stringify(value)) + '" aria-label="' + builderEscape(block.title + ' · ' + column.label) + '"';
  if (column.type === 'checkbox') return '<input type="checkbox"' + attributes + (value === true ? ' checked' : '') + '>';
  if (column.type === 'date') return '<input type="date" min="1900-01-01" max="9998-12-31"' + attributes + ' value="' + builderEscape(value) + '">';
  return '<input type="text"' + (column.type === 'number' ? ' inputmode="decimal"' : ' maxlength="20000"') + attributes + ' value="' + builderEscape(value) + '">';
}
function renderSectionBlocks(section,host) {
  if (!host) return;
  const config = builderBlocksAPI().config();
  const destination = typeof section === 'string' ? config.sections.find(item => item.id === section) : config.sections.find(item => item.id === section.id);
  if (!destination) {host.replaceChildren();return;}
  host.classList.add('builder-section-blocks');host.dataset.builderSection = destination.id;
  const blocks = new Map(config.blocks.map(block => [block.id,block]));
  host.innerHTML = destination.blocks.filter(id => blocks.has(id)).map((id,index) => {
    const block = blocks.get(id);
    let content = '';
    if (block.type === 'widget') content = builderWidgetHTML(block);
    else if (block.marketing && globalThis.MarketingWorkspace) content = globalThis.MarketingWorkspace.placeholder(block);
    else if (block.type === 'note') content = (block.image && BuilderBlocksCore.safeImage(block.image,1400000) ? '<img class="builder-note-image" src="' + builderEscape(block.image) + '" alt="' + builderEscape(block.title) + '">' : '') + '<div class="builder-note-body">' + builderEscape(block.body || 'Пока пусто. Нажми «Изменить», чтобы добавить запись.') + '</div>';
    else if (block.type === 'table') {
      const data = block.table || {columns:[],rows:[]};
      const key = destination.id + ':' + id,page = Math.min(builderTablePages.get(key) || 0,Math.max(0,Math.ceil(data.rows.length / 50) - 1));
      builderTablePages.set(key,page);
      content = '<div class="builder-table-scroll" role="region" aria-label="' + builderEscape(block.title) + '" tabindex="0"><table class="builder-data-table" data-builder-table="' + builderEscape(id) + '" data-builder-row-total="' + data.rows.length + '"><thead><tr>' + data.columns.map(column => '<th scope="col">' + builderEscape(column.label) + '</th>').join('') + '<th scope="col" data-print-empty><span class="sr-only">Действия</span></th></tr></thead><tbody>' + data.rows.slice(page * 50,page * 50 + 50).map(row => '<tr>' + data.columns.map(column => '<td data-label="' + builderEscape(column.label) + '">' + builderCellHTML(block,row,column) + '</td>').join('') + '<td class="builder-row-actions" data-print-empty><button class="btn ghost" type="button" data-builder-delete-row="' + builderEscape(row.id) + '" aria-label="Удалить строку из ' + builderEscape(block.title) + '">Удалить</button></td></tr>').join('') + '</tbody></table></div>' +
        (data.rows.length ? '' : '<p class="small">В таблице пока нет строк.</p>') + '<div class="builder-table-tools"><button class="btn secondary" type="button" data-builder-add-row="' + builderEscape(id) + '">+ Строка</button><button class="btn ghost" type="button" data-builder-edit="' + builderEscape(id) + '">Столбцы и название</button>' +
        (data.rows.length > 50 ? '<span class="builder-table-pagination" data-print-ignore><button class="btn ghost" type="button" data-builder-page="-1" aria-label="Предыдущие строки"' + (page === 0 ? ' disabled' : '') + '>‹</button><span>Строки ' + (page * 50 + 1) + '–' + Math.min(page * 50 + 50,data.rows.length) + ' из ' + data.rows.length + '</span><button class="btn ghost" type="button" data-builder-page="1" aria-label="Следующие строки"' + ((page + 1) * 50 >= data.rows.length ? ' disabled' : '') + '>›</button></span>' : '') + '</div>';
    }
    return '<article class="card builder-block" data-builder-instance="' + builderEscape(id) + '" data-builder-section-id="' + builderEscape(destination.id) + '"><header class="builder-block-heading"><h2>' + builderEscape(block.title) + '</h2><div class="builder-block-actions" data-print-ignore><button class="btn ghost" type="button" data-builder-block-move="-1" aria-label="Выше: ' + builderEscape(block.title) + '"' + (index === 0 ? ' disabled' : '') + '>↑</button><button class="btn ghost" type="button" data-builder-block-move="1" aria-label="Ниже: ' + builderEscape(block.title) + '"' + (index === destination.blocks.length - 1 ? ' disabled' : '') + '>↓</button><button class="btn ghost" type="button" data-builder-edit="' + builderEscape(id) + '">Изменить</button><button class="btn ghost" type="button" data-builder-detach="' + builderEscape(id) + '">Убрать отсюда</button></div></header>' + content + '<p class="small builder-block-message" role="status" aria-live="polite"></p></article>';
  }).join('');
  host.querySelectorAll('[data-builder-delete-row]').forEach(button => {
    const block = blocks.get(button.closest('[data-builder-instance]').dataset.builderInstance);
    const row = block.table.rows.find(item => item.id === button.dataset.builderDeleteRow);
    builderRowVersions.set(button,BuilderBlocksCore.clone(row));
  });
  host.querySelectorAll('input,button').forEach(element => builderRenderScopes.set(element,builderBlocksScope()));
  globalThis.MarketingWorkspace?.bind(host);
}
function builderTablePrintSnapshot(id) {
  const block = builderBlocksAPI().config().blocks.find(block => block.id === id);
  return block?.type === 'table' ? BuilderBlocksCore.clone(block.table) : null;
}
function builderFieldOptions(selected = 'text') {
  return BuilderBlocksCore.fieldTypes.map(type => '<option value="' + type + '"' + (type === selected ? ' selected' : '') + '>' + builderFieldLabels[type] + '</option>').join('');
}
function openBlockPicker(sectionId) {
  const config = builderBlocksAPI().config(),destination = config.sections.find(item => item.id === sectionId);
  if (!destination) return;
  builderPickerContext = {sectionId,scope:builderBlocksScope(),owner:state};
  renderBuilderBlockPicker();builderShowDialog(builderElement('builderBlockPicker'));
}
function renderBuilderBlockPicker() {
  const context = builderPickerContext;
  if (!context) return;
  const config = builderBlocksAPI().config(),destination = config.sections.find(item => item.id === context.sectionId);
  if (!destination) {builderElement('builderBlockPicker').close();return;}
  builderElement('builderPickerTitle').textContent = 'Добавить в «' + destination.title + '»';
  builderElement('builderPickerError').textContent = '';
  builderElement('builderReadyWidgets').innerHTML = BuilderBlocksCore.widgetSources.map(source => '<button class="btn secondary" type="button" data-builder-new-widget="' + source + '">' + builderWidgetLabels[source] + '</button>').join('');
  builderElement('builderExistingBlocks').innerHTML = config.blocks.length ? config.blocks.map(block => '<div class="builder-existing-row"><span><strong>' + builderEscape(block.title) + '</strong><small>' + builderEscape({note:'Заметка',table:'Таблица',widget:builderWidgetLabels[block.source] || 'Виджет'}[block.type]) + '</small></span><button class="btn secondary" type="button" data-builder-attach="' + builderEscape(block.id) + '"' + (destination.blocks.includes(block.id) ? ' disabled' : '') + '>' + (destination.blocks.includes(block.id) ? 'Уже здесь' : 'Добавить общий блок') + '</button></div>').join('') : '<p class="small">Созданные блоки появятся здесь. Один блок можно разместить в нескольких разделах.</p>';
}
function openBlockRegistry() {
  builderPickerContext = null;
  renderBuilderBlockRegistry();builderShowDialog(builderElement('builderBlockRegistry'));
}
function renderBuilderBlockRegistry() {
  const config = builderBlocksAPI().config(),host = builderElement('builderRegistryRows');
  if (!host) return;
  host.innerHTML = config.blocks.map(block => {
    const used = config.sections.filter(section => section.blocks.includes(block.id));
    return '<tr><th scope="row">' + builderEscape(block.title) + '</th><td>' + builderEscape({note:'Заметка',table:'Таблица',widget:'Виджет: ' + (builderWidgetLabels[block.source] || block.source)}[block.type]) + '</td><td>' + (used.length ? used.map(section => builderEscape(section.title)).join(', ') : '<span class="small">Не размещён</span>') + '</td><td><button class="btn secondary" type="button" data-builder-edit="' + builderEscape(block.id) + '">Изменить</button><button class="btn ghost builder-danger" type="button" data-builder-delete-block="' + builderEscape(block.id) + '">Удалить везде</button></td></tr>';
  }).join('');
  builderElement('builderRegistryEmpty').hidden = !!config.blocks.length;
  builderElement('builderRegistryError').textContent = '';
  builderElement('builderRegistryUndo').disabled = typeof undoStack === 'undefined' || !undoStack.length;
  host.querySelectorAll('button').forEach(button => {
    builderRenderScopes.set(button,builderBlocksScope());
    if (button.dataset.builderDeleteBlock) builderRegistryVersions.set(button,BuilderBlocksCore.clone(BuilderBlocksCore.find(config,button.dataset.builderDeleteBlock)));
  });
}
function builderOpenEditor(id,type = 'note',sectionId = null,source) {
  const config = builderBlocksAPI().config(),block = id ? BuilderBlocksCore.find(config,id) : BuilderBlocksCore.make(type,{source,title:source ? builderWidgetLabels[source] : undefined});
  builderEditorContext = {id:id || null,type:block.type,sectionId,scope:builderBlocksScope(),original:BuilderBlocksCore.clone(block),draft:BuilderBlocksCore.clone(block),localUndo:[]};
  builderEditorImage = block.image || '';builderImagePending = false;builderImageGeneration++;
  const form = builderElement('builderBlockForm');form.reset();
  form.querySelector('[type=submit]').disabled = false;
  form.elements.title.value = block.title;form.elements.body.value = block.body || '';form.elements.source.value = block.source || 'today';
  builderElement('builderEditorTitle').textContent = block.type === 'table' ? id ? 'Изменить таблицу' : 'Новая таблица' : id ? 'Изменить общий блок' : 'Новый блок';
  builderElement('builderNoteFields').hidden = block.type !== 'note';
  builderElement('builderWidgetFields').hidden = block.type !== 'widget';
  builderElement('builderTableFields').hidden = block.type !== 'table';
  builderElement('builderBlockError').textContent = '';
  builderElement('builderEditorSharedInfo').textContent = block.type === 'table' ? id ? 'Это одна общая таблица. Изменения видны во всех её размещениях. «Убрать отсюда» скрывает только текущее размещение; «Удалить таблицу везде» удаляет данные.' : 'Задай название и столбцы. Таблица появится только после создания; отмена не сохранит черновик.' : id ? 'Изменения появятся во всех разделах, где размещён этот блок.' : sectionId ? 'Блок будет добавлен в раздел и общую таблицу.' : 'Блок сохранится в общей таблице. Его можно разместить позже.';
  builderElement('builderInitialRowsField').hidden = block.type !== 'table' || !!id;
  builderElement('builderEditorDeleteTable').hidden = block.type !== 'table' || !id;
  builderElement('builderEditorDeleteTable').dataset.builderDeleteBlock = id || '';
  builderElement('builderEditorCancel').textContent = id ? 'Закрыть' : 'Отмена';
  form.querySelector('[type=submit]').textContent = block.type === 'table' ? id ? 'Сохранить таблицу' : 'Создать таблицу' : 'Сохранить блок';
  builderRenderImage();renderBuilderEditorColumns();builderShowDialog(builderElement('builderBlockEditor'));form.elements.title.focus();
}
function builderRenderImage() {
  const image = builderElement('builderBlockImagePreview');image.hidden = !builderEditorImage;
  if (builderEditorImage) image.src = builderEditorImage;else image.removeAttribute('src');
  builderElement('builderRemoveImage').hidden = !builderEditorImage;
}
async function builderReadImage(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 15 * 1024 * 1024) throw new Error('Выбери JPG, PNG или WebP размером до 15 МБ.');
  if (typeof workspacePriorityImage === 'function') return workspacePriorityImage(file);
  const url = URL.createObjectURL(file),image = new Image();
  try {
    await new Promise((resolve,reject) => {image.onload = resolve;image.onerror = () => reject(new Error('Не удалось открыть картинку.'));image.src = url;});
    const canvas = document.createElement('canvas'),ctx = canvas.getContext('2d');
    let scale = Math.min(1,900 / image.naturalWidth,900 / image.naturalHeight);
    for (let attempt = 0;attempt < 8;attempt++) {
      canvas.width = Math.max(1,Math.round(image.naturalWidth * scale));canvas.height = Math.max(1,Math.round(image.naturalHeight * scale));
      ctx.fillStyle = '#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const result = canvas.toDataURL('image/jpeg',Math.max(.4,.8 - attempt * .06));
      if (BuilderBlocksCore.safeImage(result)) return result;
      scale *= .8;
    }
    throw new Error('Не удалось уменьшить картинку. Попробуй изображение поменьше.');
  } finally {URL.revokeObjectURL(url);}
}
function builderEditorCheck(block) {
  const edit = builderEditorContext;
  if (!edit || builderBlocksScope() !== edit.scope) throw new Error('Аккаунт сменился. Открой блок заново.');
  if (edit.id && !BuilderBlocksCore.equal(block,edit.original)) throw new Error('Блок изменился в другом окне. Закрой редактор и открой его заново.');
}
function builderColumnInputs() {
  return new Map([...builderElement('builderColumnRows').querySelectorAll('[data-builder-column]')].map(line => [line.dataset.builderColumn,{label:line.querySelector('[data-column-label]').value,type:line.querySelector('[data-column-type]').value}]));
}
function builderApplyColumnInputs(block,inputs) {
  const config = {blocks:[block],sections:[]};
  for (const column of block.table.columns) {
    const input = inputs.get(column.id);
    if (input) BuilderBlocksCore.editColumn(config,block.id,column.id,input.label,input.type);
  }
}
function renderBuilderEditorColumns(retainedInputs) {
  const edit = builderEditorContext,host = builderElement('builderColumnRows');
  if (!host || !edit || edit.type !== 'table') return;
  const block = edit.id ? builderBlocksAPI().config().blocks.find(block => block.id === edit.id) : edit.draft;
  if (!block) {builderBlocksError(new Error('Таблица уже удалена.'));return;}
  host.innerHTML = block.table.columns.map(column => '<div class="builder-column-editor' + (edit.id ? '' : ' builder-column-draft') + '" data-builder-column="' + builderEscape(column.id) + '"><label>Название столбца<input data-column-label maxlength="240" value="' + builderEscape(column.label) + '"></label><label>Тип<select data-column-type>' + builderFieldOptions(column.type) + '</select></label>' + (edit.id ? '<button class="btn secondary" type="button" data-builder-save-column="' + builderEscape(column.id) + '">Применить</button>' : '') + '<button class="btn ghost builder-danger" type="button" data-builder-delete-column="' + builderEscape(column.id) + '"' + (block.table.columns.length <= 1 ? ' disabled' : '') + '>Удалить</button></div>').join('');
  if (retainedInputs) host.querySelectorAll('[data-builder-column]').forEach(line => {
    const input = retainedInputs.get(line.dataset.builderColumn);
    if (input) {line.querySelector('[data-column-label]').value = input.label;line.querySelector('[data-column-type]').value = input.type;}
  });
  builderElement('builderColumnSaveInfo').textContent = edit.id ? '«Применить» сохраняет столбец сразу. «Сохранить таблицу» применит все введённые названия и типы. Удаление можно отменить.' : 'Настрой столбцы и нажми «Создать таблицу». Промежуточное сохранение не нужно. Строки можно добавить сейчас или после создания.';
  builderElement('builderLocalColumnUndo').hidden = !!edit.id || !edit.localUndo.length;
  builderElement('builderEditorUndo').hidden = !edit.id || typeof undoStack === 'undefined' || !undoStack.length;
}
function builderEditorTableMutation(callback,undoFactory) {
  const edit = builderEditorContext;
  let undoData;
  if (!edit) return;
  const retainedInputs = builderColumnInputs();
  if (edit.id) {
    builderBlocksMutate(config => {
      builderEditorCheck(BuilderBlocksCore.find(config,edit.id));
      undoData = callback(config,edit.id);
    },edit.scope);
    edit.original.table = BuilderBlocksCore.clone(BuilderBlocksCore.find(builderBlocksAPI().config(),edit.id).table);
    if (undoFactory) builderBlocksUndo('Столбец удалён',config => {
      undoFactory(config,edit.id,undoData);
      if (builderEditorContext === edit) edit.original.table = BuilderBlocksCore.clone(BuilderBlocksCore.find(config,edit.id).table);
    },edit.scope);
  } else {
    builderEditorCheck(edit.draft);
    for (const column of edit.draft.table.columns) if (retainedInputs.has(column.id)) Object.assign(column,retainedInputs.get(column.id));
    undoData = callback({blocks:[edit.draft],sections:[]},edit.draft.id);
    if (undoFactory) edit.localUndo.push(() => undoFactory({blocks:[edit.draft],sections:[]},edit.draft.id,undoData));
  }
  renderBuilderEditorColumns(retainedInputs);builderBlocksRefresh();
}
function builderSaveEditor(event) {
  event.preventDefault();
  const edit = builderEditorContext,form = event.target;
  if (!edit || builderImagePending) return;
  try {
    const title = BuilderBlocksCore.title(form.elements.title.value);
    const body = form.elements.body.value;
    if (body.length > 100000) throw new Error('Заметка не должна превышать 100 000 символов.');
    if (!BuilderBlocksCore.safeImage(builderEditorImage,builderEditorImage === edit.original.image ? 1400000 : 150000)) throw new Error('Картинка слишком большая или имеет неподдерживаемый формат.');
    if (edit.type === 'widget' && !BuilderBlocksCore.widgetSources.includes(form.elements.source.value)) throw new Error('Выбери готовый виджет.');
    let preparedTable;
    if (edit.type === 'table') {
      preparedTable = BuilderBlocksCore.clone(edit.id ? edit.original : edit.draft);
      builderApplyColumnInputs(preparedTable,builderColumnInputs());
      const config = {blocks:[preparedTable],sections:[]},label = builderElement('builderNewColumnLabel').value.trim();
      if (label) BuilderBlocksCore.addColumn(config,preparedTable.id,label,builderElement('builderNewColumnType').value);
      if (!edit.id) {
        const count = Number(form.elements.initialRows.value);
        if (!/^\d+$/.test(form.elements.initialRows.value) || !Number.isSafeInteger(count) || count > 10000) throw new Error('Число начальных строк — целое от 0 до 10 000.');
        for (let index = 0;index < count;index++) BuilderBlocksCore.addRow(config,preparedTable.id);
      }
    }
    builderBlocksMutate(config => {
      if (edit.id) {
        const block = BuilderBlocksCore.find(config,edit.id);builderEditorCheck(block);block.title = title;
        if (preparedTable) block.table = BuilderBlocksCore.clone(preparedTable.table);
        if (block.type === 'note') {block.body = body;if (builderEditorImage) block.image = builderEditorImage;else delete block.image;}
        if (block.type === 'widget') block.source = form.elements.source.value;
      } else {
        builderEditorCheck(edit.draft);
        const block = BuilderBlocksCore.clone(edit.draft);block.title = title;
        if (preparedTable) block.table = BuilderBlocksCore.clone(preparedTable.table);
        if (block.type === 'note') {block.body = body;if (builderEditorImage) block.image = builderEditorImage;else delete block.image;}
        if (block.type === 'widget') block.source = form.elements.source.value;
        config.blocks.push(block);if (edit.sectionId) BuilderBlocksCore.attach(config,edit.sectionId,block.id);
      }
    },edit.scope);
    builderElement('builderBlockEditor').close();builderEditorContext = null;builderEditorImage = '';builderBlocksRefresh();
  } catch(error) {builderBlocksError(error);}
}
function initBuilderBlocks() {
  if (builderBlocksReady) return;
  const wrapper = document.createElement('div');wrapper.id = 'builderBlockDialogs';wrapper.dataset.printIgnore = '';
  wrapper.innerHTML = '<dialog id="builderBlockPicker" class="week-dialog builder-dialog"><div class="row-between"><h2 id="builderPickerTitle">Добавить блок</h2><button class="btn ghost" type="button" data-builder-close aria-label="Закрыть">×</button></div><p class="small">Создай блок или добавь существующий. Изменения общего блока видны во всех его размещениях.</p><div class="builder-new-types"><button class="btn" type="button" data-builder-new-type="table">+ Таблица</button><button class="btn secondary" type="button" data-builder-new-type="note">+ Заметка</button><button class="btn secondary" type="button" data-builder-open-templates>Шаблоны</button></div><p class="small builder-table-picker-hint">Таблица: своё название и столбцы, затем строки и ячейки. Её можно разместить сразу в нескольких разделах.</p><h3>Готовые виджеты</h3><div id="builderReadyWidgets" class="builder-widget-picker"></div><h3>Из общей таблицы</h3><div id="builderExistingBlocks"></div><p id="builderPickerError" class="small" role="status"></p><button class="cabinet-link" type="button" data-builder-open-registry>Общая таблица блоков ›</button></dialog>' +
    '<dialog id="builderBlockRegistry" class="week-dialog builder-dialog builder-registry"><div class="row-between"><h2>Общая таблица блоков</h2><button class="btn ghost" type="button" data-builder-close aria-label="Закрыть">×</button></div><p class="small">Здесь хранятся все блоки, включая ещё не размещённые. Удаление убирает блок из всех разделов; его можно отменить.</p><div class="builder-new-types"><button class="btn secondary" type="button" data-builder-registry-create="note">+ Заметка</button><button class="btn secondary" type="button" data-builder-registry-create="table">+ Таблица</button><button class="btn ghost" id="builderRegistryUndo" type="button" data-builder-undo>Отменить удаление</button></div><div class="builder-table-scroll"><table class="builder-registry-table"><thead><tr><th>Название</th><th>Тип</th><th>Разделы</th><th>Действия</th></tr></thead><tbody id="builderRegistryRows"></tbody></table></div><p id="builderRegistryEmpty" class="small">Пока нет блоков. Создай первый блок здесь или в нужном разделе.</p><p id="builderRegistryError" class="small" role="status"></p></dialog>' +
    '<dialog id="builderBlockEditor" class="week-dialog builder-dialog"><form id="builderBlockForm"><div class="row-between"><h2 id="builderEditorTitle">Блок</h2><button class="btn ghost" type="button" data-builder-close aria-label="Закрыть">×</button></div><p class="small" id="builderEditorSharedInfo"></p><label>Название<input name="title" maxlength="240" required></label><div id="builderNoteFields"><label>Текст<textarea name="body" rows="8" maxlength="100000"></textarea></label><label>Картинка (необязательно)<input name="picture" type="file" accept="image/jpeg,image/png,image/webp"></label><img id="builderBlockImagePreview" class="builder-image-preview" alt="Картинка заметки" hidden><button class="btn ghost" id="builderRemoveImage" type="button">Убрать картинку</button></div><div id="builderWidgetFields"><label>Источник<select name="source">' + BuilderBlocksCore.widgetSources.map(source => '<option value="' + source + '">' + builderWidgetLabels[source] + '</option>').join('') + '</select></label><p class="small">Виджет показывает актуальные исходные записи. Для редактирования используй «Открыть источник».</p></div><div id="builderTableFields"><label id="builderInitialRowsField" class="builder-initial-rows">Строк при создании<input name="initialRows" type="number" min="0" max="10000" step="1" value="0"><small>Можно оставить 0 и добавлять строки по мере заполнения.</small></label><h3>Столбцы</h3><p class="small" id="builderColumnSaveInfo"></p><div id="builderColumnRows"></div><div class="builder-column-add"><label>Новый столбец<input id="builderNewColumnLabel" maxlength="240" placeholder="Название"></label><label>Тип<select id="builderNewColumnType">' + builderFieldOptions() + '</select></label><button class="btn secondary" type="button" data-builder-add-column>+ Столбец</button><button class="btn ghost" id="builderLocalColumnUndo" type="button" hidden>Отменить удаление столбца</button><button class="btn ghost" id="builderEditorUndo" type="button" data-builder-undo hidden>Отменить удаление</button></div></div><p id="builderBlockError" class="small" role="status" aria-live="polite"></p><div class="builder-editor-footer"><button class="btn ghost builder-danger" type="button" id="builderEditorDeleteTable" data-builder-delete-block hidden>Удалить таблицу везде</button><button class="btn ghost" type="button" id="builderEditorCancel" data-builder-close>Закрыть</button><button class="btn" type="submit">Сохранить блок</button></div></form></dialog>';
  document.body.append(wrapper);
  builderElement('builderBlockForm').onsubmit = builderSaveEditor;
  builderElement('builderBlockEditor').addEventListener('close',() => {builderEditorContext = null;builderEditorImage = '';builderImagePending = false;builderImageGeneration++;});
  builderElement('builderBlockPicker').addEventListener('close',() => {builderPickerContext = null;});
  builderElement('builderRemoveImage').onclick = () => {builderImageGeneration++;builderImagePending = false;builderEditorImage = '';builderElement('builderBlockForm').elements.picture.value = '';builderElement('builderBlockForm').querySelector('[type=submit]').disabled = false;builderElement('builderBlockError').textContent = '';builderRenderImage();};
  builderElement('builderBlockForm').elements.picture.onchange = async event => {
    const file = event.target.files?.[0],edit = builderEditorContext;if (!file || !edit) return;
    const generation = ++builderImageGeneration;
    builderImagePending = true;builderBlocksError(new Error('Готовлю картинку…'));
    builderElement('builderBlockForm').querySelector('[type=submit]').disabled = true;
    try {const image = await builderReadImage(file);if (builderEditorContext === edit && builderImageGeneration === generation && builderBlocksScope() === edit.scope && builderElement('builderBlockEditor').open) {builderEditorImage = image;builderRenderImage();builderElement('builderBlockError').textContent = '';}}
    catch(error) {if (builderEditorContext === edit && builderImageGeneration === generation) builderBlocksError(error);}
    finally {if (builderEditorContext === edit && builderImageGeneration === generation) {builderImagePending = false;builderElement('builderBlockForm').querySelector('[type=submit]').disabled = false;}}
  };
  builderElement('builderLocalColumnUndo').onclick = () => {
    const edit = builderEditorContext,inputs = builderColumnInputs();
    if (edit?.type === 'table' && !edit.id) for (const column of edit.draft.table.columns) if (inputs.has(column.id)) Object.assign(column,inputs.get(column.id));
    edit?.localUndo.pop()?.();renderBuilderEditorColumns(inputs);
  };
  document.addEventListener('change',builderBlockCellChanged);
  document.addEventListener('input',event => {
    const input = event.target.closest?.('[data-builder-cell]');if (!input || input.type === 'checkbox') return;
    clearTimeout(builderCellTimers.get(input));
    builderCellTimers.set(input,setTimeout(() => {builderCellTimers.delete(input);builderCommitCell(input,true);},150));
  });
  document.addEventListener('focusout',event => {
    const input = event.target.closest?.('[data-builder-cell]');if (!input) return;
    clearTimeout(builderCellTimers.get(input));
    // Let the browser finish moving focus before a shared-data render runs.
    builderCellTimers.set(input,setTimeout(() => {builderCellTimers.delete(input);builderCommitCell(input);},0));
  });
  document.addEventListener('keydown',event => {
    const input = event.target.closest?.('[data-builder-cell]');if (input && (event.key === 'Tab' || event.key === 'Enter')) builderFlushCell(input);
  });
  window.addEventListener('pagehide',() => {
    for (const input of [...builderCellTimers.keys()]) builderFlushCell(input,true);
  });
  document.addEventListener('click',builderBlockClicked);
  document.addEventListener('planner:scope-change',() => {
    builderPickerContext = null;builderEditorContext = null;builderEditorImage = '';builderImagePending = false;builderImageGeneration++;builderTablePages.clear();
    builderCellTimers.forEach(timer => clearTimeout(timer));builderCellTimers.clear();
    ['builderBlockPicker','builderBlockEditor','builderBlockRegistry'].forEach(id => {const dialog = builderElement(id);if (dialog.open) dialog.close();});
    builderElement('builderBlockForm').reset();builderElement('builderBlockForm').querySelector('[type=submit]').disabled = false;
    ['builderColumnRows','builderExistingBlocks','builderRegistryRows'].forEach(id => builderElement(id).replaceChildren());
    builderRenderImage();builderElement('builderBlockError').textContent = '';
    document.querySelectorAll('.builder-section-blocks').forEach(host => {if (host.contains(document.activeElement)) document.activeElement.blur();});
  });
  builderBlocksReady = true;
}
function builderBlockCellChanged(event) {
  const input = event.target.closest?.('[data-builder-cell]');if (input) builderFlushCell(input);
}
function builderFlushCell(input,quiet = false) {
  clearTimeout(builderCellTimers.get(input));builderCellTimers.delete(input);builderCommitCell(input,quiet);
}
function builderRefreshRowVersions(blockId,rowId,before,after,scope) {
  if (scope !== builderBlocksScope()) return;
  const config = builderBlocksAPI().config(),current = config.blocks.find(block => block.id === blockId)?.table?.rows.find(row => row.id === rowId);
  if (!BuilderBlocksCore.equal(current,after)) return;
  document.querySelectorAll('[data-builder-delete-row]').forEach(button => {
    const article = button.closest('[data-builder-instance]');
    if (button.dataset.builderDeleteRow !== rowId || article?.dataset.builderInstance !== blockId || builderRenderScopes.get(button) !== scope) return;
    if (!config.sections.some(section => section.id === article.dataset.builderSectionId && section.blocks.includes(blockId))) return;
    // Rebase only a snapshot that was current immediately before our own cell
    // write. An unseen edit to another cell must still fail whole-row CAS.
    if (BuilderBlocksCore.equal(builderRowVersions.get(button),before)) builderRowVersions.set(button,BuilderBlocksCore.clone(after));
  });
}
function builderCommitCell(input,quiet = false) {
  const article = input.closest('[data-builder-instance]');if (!article) return;
  const message = article.querySelector('.builder-block-message');
  try {
    let value,beforeRow,afterRow;
    if (input.validity?.badInput) {if (quiet) return;throw new Error('Проверь значение ячейки.');}
    if (quiet && builderRenderScopes.get(input) !== builderBlocksScope()) return;
    const block = builderBlocksAPI().config().blocks.find(block => block.id === input.dataset.builderBlock);
    const column = block?.table?.columns.find(column => column.id === input.dataset.builderCell);
    if (!column) {if (quiet) return;throw new Error('Строка или столбец уже удалены.');}
    let parsed;
    try {parsed = BuilderBlocksCore.cell(column.type,input.type === 'checkbox' ? input.checked : input.value);}
    catch(error) {if (quiet) return;throw error;}
    if (BuilderBlocksCore.equal(parsed,JSON.parse(input.dataset.builderOriginal))) {input.removeAttribute('aria-invalid');message.textContent = '';return;}
    const scope = builderRenderScopes.get(input);
    builderBlocksMutate(config => {
      const row = BuilderBlocksCore.find(config,input.dataset.builderBlock).table.rows.find(row => row.id === input.dataset.builderRow);
      if (row) beforeRow = BuilderBlocksCore.clone(row);
      value = BuilderBlocksCore.setCell(config,input.dataset.builderBlock,input.dataset.builderRow,input.dataset.builderCell,input.type === 'checkbox' ? input.checked : input.value,JSON.parse(input.dataset.builderOriginal));
      afterRow = BuilderBlocksCore.clone(row);
    },scope);
    input.dataset.builderOriginal = JSON.stringify(value);input.removeAttribute('aria-invalid');message.textContent = '';
    builderRefreshRowVersions(input.dataset.builderBlock,input.dataset.builderRow,beforeRow,afterRow,scope);
    builderBlocksRefresh();
  } catch(error) {input.setAttribute('aria-invalid','true');builderBlocksError(error,message);}
}
function builderBlockClicked(event) {
  const button = event.target.closest?.('button');if (!button) return;
  const article = button.closest('[data-builder-instance]'),message = article?.querySelector('.builder-block-message');
  try {
    if (builderRenderScopes.has(button) && builderRenderScopes.get(button) !== builderBlocksScope()) throw new Error('Аккаунт сменился. Открой блок заново.');
    if (button.hasAttribute('data-builder-close')) {button.closest('dialog').close();return;}
    if (button.hasAttribute('data-builder-open-templates')) {
      const context = builderPickerContext,picker = builderElement('builderBlockPicker');
      if (!context || !picker?.open) return;
      if (context.owner !== state || context.scope !== builderBlocksScope()) throw new Error('Аккаунт или данные изменились. Открой окно заново.');
      if (!builderBlocksAPI().config().sections.some(section => section.id === context.sectionId)) throw new Error('Раздел уже удалён. Открой нужный раздел заново.');
      if (typeof window.PlannerWorkspaceTools?.openTemplates !== 'function') throw new Error('Шаблоны ещё загружаются. Попробуй снова.');
      picker.close();window.PlannerWorkspaceTools.openTemplates(context.sectionId);return;
    }
    if (button.hasAttribute('data-builder-open-registry')) {openBlockRegistry();return;}
    if (button.hasAttribute('data-builder-edit')) {builderOpenEditor(button.dataset.builderEdit);return;}
    if (button.hasAttribute('data-builder-source')) {builderOpenSource(button.dataset.builderSource);return;}
    if (button.hasAttribute('data-builder-new-type')) {builderOpenEditor(null,button.dataset.builderNewType,builderPickerContext?.sectionId);return;}
    if (button.hasAttribute('data-builder-registry-create')) {builderOpenEditor(null,button.dataset.builderRegistryCreate);return;}
    if (button.hasAttribute('data-builder-new-widget')) {
      const context = builderPickerContext;if (!context) return;
      const block = BuilderBlocksCore.make('widget',{source:button.dataset.builderNewWidget,title:builderWidgetLabels[button.dataset.builderNewWidget]});
      builderBlocksMutate(config => {config.blocks.push(block);BuilderBlocksCore.attach(config,context.sectionId,block.id);},context.scope);
      builderElement('builderBlockPicker').close();builderBlocksRefresh();return;
    }
    if (button.hasAttribute('data-builder-attach')) {
      const context = builderPickerContext;if (!context) return;
      builderBlocksMutate(config => BuilderBlocksCore.attach(config,context.sectionId,button.dataset.builderAttach),context.scope);
      renderBuilderBlockPicker();builderBlocksRefresh();return;
    }
    if (button.hasAttribute('data-builder-detach')) {
      let snapshot;const scope = builderRenderScopes.get(button) || builderBlocksScope(),blockId = button.dataset.builderDetach;
      builderBlocksMutate(config => {snapshot = BuilderBlocksCore.detach(config,article.dataset.builderSectionId,blockId);},scope);
      builderBlocksUndo('Блок убран из раздела',config => BuilderBlocksCore.attach(config,snapshot.sectionId,blockId,snapshot.index),scope);builderBlocksRefresh();return;
    }
    if (button.hasAttribute('data-builder-delete-block')) {
      if (button.closest('#builderBlockEditor') && !builderEditorContext?.id) throw new Error('Открой таблицу заново перед удалением.');
      const id = button.dataset.builderDeleteBlock,config = builderBlocksAPI().config(),block = BuilderBlocksCore.find(config,id);
      const edit = button.closest('#builderBlockEditor') ? builderEditorContext : null,expected = edit?.original || builderRegistryVersions.get(button) || block;
      if (edit) builderEditorCheck(block);
      if (!BuilderBlocksCore.equal(block,expected)) throw new Error('Блок изменился. Открой список заново.');
      if (!confirm(block.type === 'table' ? 'Удалить таблицу «' + block.title + '» вместе со всеми строками из общей таблицы блоков и всех разделов? Действие можно отменить.' : 'Удалить «' + block.title + '» из общей таблицы и всех разделов? Удаление можно отменить.')) return;
      let snapshot;const scope = edit?.scope || builderRenderScopes.get(button) || builderBlocksScope();
      if(window.PlannerTrash?.removeSharedBlock){window.PlannerTrash.removeSharedBlock(id,{scope,expected:block});if(edit)builderElement('builderBlockEditor').close();builderBlocksRefresh();return;}
      builderBlocksMutate(current => {if (!BuilderBlocksCore.equal(BuilderBlocksCore.find(current,id),block)) throw new Error('Блок изменился. Открой список заново.');snapshot = BuilderBlocksCore.remove(current,id);},scope);
      builderBlocksUndo(block.type === 'table' ? 'Таблица удалена из всех разделов' : 'Общий блок удалён',current => BuilderBlocksCore.restore(current,snapshot),scope);
      if (edit) builderElement('builderBlockEditor').close();
      builderBlocksRefresh();return;
    }
    if (button.hasAttribute('data-builder-block-move')) {
      builderBlocksMutate(config => BuilderBlocksCore.move(config,article.dataset.builderSectionId,article.dataset.builderInstance,Number(button.dataset.builderBlockMove)),builderRenderScopes.get(button));builderBlocksRefresh();return;
    }
    if (button.hasAttribute('data-builder-add-row')) {
      const id = button.dataset.builderAddRow,key = article.dataset.builderSectionId + ':' + id,rows = BuilderBlocksCore.find(builderBlocksAPI().config(),id).table.rows;
      builderTablePages.set(key,Math.floor(rows.length / 50));builderBlocksMutate(config => BuilderBlocksCore.addRow(config,id),builderRenderScopes.get(button));builderBlocksRefresh();return;
    }
    if (button.hasAttribute('data-builder-delete-row')) {
      const id = article.dataset.builderInstance,rowId = button.dataset.builderDeleteRow,original = builderRowVersions.get(button),scope = builderRenderScopes.get(button) || builderBlocksScope();let snapshot;
      builderBlocksMutate(config => {const row = BuilderBlocksCore.find(config,id).table.rows.find(item => item.id === rowId);if (!BuilderBlocksCore.equal(row,original)) throw new Error('Строка изменилась в другом окне. Обнови блок перед удалением.');snapshot = BuilderBlocksCore.removeRow(config,id,rowId);},scope);
      builderBlocksUndo('Строка таблицы удалена',config => BuilderBlocksCore.restoreRow(config,id,snapshot),scope);builderBlocksRefresh();return;
    }
    if (button.hasAttribute('data-builder-page')) {
      const key = article.dataset.builderSectionId + ':' + article.dataset.builderInstance;builderTablePages.set(key,Math.max(0,(builderTablePages.get(key) || 0) + Number(button.dataset.builderPage)));builderBlocksRefresh();return;
    }
    if (button.hasAttribute('data-builder-add-column')) {
      const label = builderElement('builderNewColumnLabel').value,type = builderElement('builderNewColumnType').value;
      builderEditorTableMutation((config,id) => BuilderBlocksCore.addColumn(config,id,label,type));builderElement('builderNewColumnLabel').value = '';return;
    }
    if (button.hasAttribute('data-builder-save-column')) {
      const line = button.closest('[data-builder-column]');
      builderEditorTableMutation((config,id) => BuilderBlocksCore.editColumn(config,id,button.dataset.builderSaveColumn,line.querySelector('[data-column-label]').value,line.querySelector('[data-column-type]').value));return;
    }
    if (button.hasAttribute('data-builder-delete-column')) {
      builderEditorTableMutation((config,id) => BuilderBlocksCore.removeColumn(config,id,button.dataset.builderDeleteColumn),(config,id,snapshot) => BuilderBlocksCore.restoreColumn(config,id,snapshot));return;
    }
    if (button.hasAttribute('data-builder-undo')) {
      const inputs = builderEditorContext?.type === 'table' ? builderColumnInputs() : null;
      builderElement('undoDelete')?.click();builderBlocksRefresh();if (builderEditorContext?.type === 'table') renderBuilderEditorColumns(inputs);
    }
  } catch(error) {builderBlocksError(error,message || (button.closest('#builderBlockPicker') ? 'builderPickerError' : button.closest('#builderBlockRegistry') ? 'builderRegistryError' : 'builderBlockError'));}
}
