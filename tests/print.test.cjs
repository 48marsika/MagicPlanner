const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const {plannerPrintCanonical,plannerPrintMonth,plannerPrintDate}=require('../print.js');

const views=['overview','week','month','treasury','development','projects','misc','settings'];
function fixture() {
  const dom=new JSDOM(`<!doctype html><html><head><title>Мой исходный планнер</title></head><body data-view="overview"><div class="planner-toolbar"></div><aside>Sidebar</aside><main>${views.map(view=>`<section class="view${view==='overview'?' active':''}" id="${view}"><h1>${view}</h1><input type="month" value="2026-12"><article class="card"><h2>Содержимое ${view}</h2><p>Данные ${view}</p><input type="text" value="${view} сохранённое"><textarea>${view} заметки</textarea><select><option>Первое</option><option selected>Выбранное</option></select><input type="checkbox" checked><input type="checkbox"><button class="btn">Изменить</button></article><dialog open>Секрет диалога<input type="password" value="private"></dialog><form><input value="Новая незаписанная строка"><button type="submit">Добавить</button></form></section>`).join('')}</main></body></html>`,{url:'https://planner.test/',runScripts:'outside-only'});
  dom.window.eval(fs.readFileSync(path.join(__dirname,'../print.js'),'utf8'));
  return {dom,window:dom.window,document:dom.window.document};
}
test('calendar print helpers keep month/week aliases and readable periods',()=>{
  assert.equal(plannerPrintCanonical('cabinet'),'overview');
  assert.equal(plannerPrintCanonical('savings52'),'treasury');
  assert.equal(plannerPrintCanonical('body'),'development');
  assert.match(plannerPrintMonth('2026-12'),/Декабрь 2026/);
  assert.equal(plannerPrintDate('2026-12-08'),'08.12.2026');
});

test('all eight sidebar views produce a self-contained printable copy without mutating their source',()=>{
  const f=fixture();
  for(const view of views) {
    const source=f.document.getElementById(view);
    source.querySelector('input[type=text]').value=view+' актуальное';
    source.querySelector('textarea').value=view+' обновлённые заметки';
    const before=source.outerHTML;
    const report=f.window.preparePlannerPrint(view);
    assert.ok(report,view);
    assert.equal(report.dataset.printView,view);
    assert.match(report.textContent,new RegExp(view+' актуальное'));
    assert.match(report.textContent,new RegExp(view+' обновлённые заметки'));
    assert.match(report.textContent,/Выбранное/);
    assert.match(report.textContent,/☑/);assert.match(report.textContent,/☐/);
    assert.doesNotMatch(report.textContent,/Секрет диалога|Новая незаписанная строка|Изменить/);
    assert.equal(report.querySelectorAll('input,textarea,select,button,dialog,form').length,0);
    assert.equal(source.outerHTML,before);
    assert.equal(f.document.querySelectorAll('#plannerPrintRoot').length,1);
    assert.equal(report.dataset.orientation,view==='month'||view==='treasury'?'landscape':'portrait');
    f.window.cleanupPlannerPrint();
    assert.equal(f.document.getElementById('plannerPrintRoot'),null);
  }
  f.dom.window.close();
});

test('closed details open in the copy, hidden legacy stays out and explicit current panels can print',()=>{
  const f=fixture(),source=f.document.getElementById('treasury');
  source.insertAdjacentHTML('beforeend','<details><summary>Актуальная Казна</summary><details><summary>Вложенный раздел</summary><p>Доходы внутри</p></details></details><div hidden>Старая скрытая копилка</div><div style="display:none" data-print-include><h2>Текущая панель</h2><p>Нужные расходы</p><p hidden>Скрытый устаревший остаток</p></div>');
  const report=f.window.preparePlannerPrint('treasury');
  assert.ok([...report.querySelectorAll('details')].every(details=>details.open));
  assert.match(report.textContent,/Доходы внутри|Нужные расходы/);
  assert.doesNotMatch(report.textContent,/Старая скрытая копилка|Скрытый устаревший остаток/);
  assert.equal(source.querySelector('details').open,false);
  f.dom.window.close();
});

test('month tracking names, all day marks, dashboard cards and priority images survive control cleanup',()=>{
  const f=fixture(),source=f.document.getElementById('month');
  source.insertAdjacentHTML('beforeend',`<button class="card cabinet-metric"><span>Накопления</span><strong>5000 ₽</strong></button><table id="monthPlansTable"><thead><tr><th>План</th>${Array.from({length:31},(_,i)=>'<th>'+(i+1)+'</th>').join('')}<th></th></tr></thead><tbody><tr><th><button class="plan-name">Испанский</button></th>${Array.from({length:31},(_,i)=>'<td><input type="checkbox" '+(i===7?'checked':'')+'></td>').join('')}<td><button class="btn">Удалить</button></td></tr></tbody></table><div class="development-days"><button data-dev-day="8" aria-pressed="true">8</button><button data-dev-day="9" aria-pressed="false">9</button></div><article><img src="data:image/png;base64,abc" alt="Приоритет: чтение"></article>`);
  const report=f.window.preparePlannerPrint('month');
  assert.match(report.textContent,/Накопления|5000 ₽|Испанский|8 ✓|Приоритет: чтение/);
  const table=report.querySelector('table');
  assert.equal(table.rows[0].cells.length,32);
  assert.equal(table.rows[1].cells.length,32);
  assert.equal(table.querySelectorAll('.print-check').length,31);
  assert.ok(table.classList.contains('print-track-table'));
  assert.equal(report.querySelector('figcaption').textContent,'Приоритет: чтение');
  assert.equal(report.querySelectorAll('[id="monthPlansTable"]').length,0);
  assert.equal(f.document.querySelectorAll('#monthPlansTable').length,1);
  f.dom.window.close();
});

test('password, email and personal journal keys are omitted from settings print',()=>{
  const f=fixture(),source=f.document.getElementById('settings');
  source.insertAdjacentHTML('beforeend','<input type="password" value="password-secret"><input type="email" value="private@example.test"><input type="url" value="https://journal.test/?key=private-link"><a href="https://student-lessons.test/?key=token-secret">https://student-lessons.test/?key=token-secret</a><div data-private>never-print-secret</div>');
  const report=f.window.preparePlannerPrint('settings');
  assert.doesNotMatch(report.textContent,/password-secret|private@example|private-link|token-secret|never-print-secret/);
  assert.equal(report.querySelector('a').getAttribute('href'),null);
  f.dom.window.close();
});

test('native print preparation is idempotent and afterprint restores the title and removes report',async()=>{
  const f=fixture();let calls=0;
  f.window.print=()=>{calls++;f.window.dispatchEvent(new f.window.Event('beforeprint'));};
  f.window.initPlannerPrint();f.window.initPlannerPrint();
  assert.equal(f.document.querySelectorAll('#plannerPrintButton').length,1);
  await f.window.printPlannerSidebar();
  assert.equal(calls,1);
  assert.equal(f.document.querySelectorAll('#plannerPrintRoot').length,1);
  assert.match(f.document.title,/Обзор/);
  f.window.dispatchEvent(new f.window.Event('afterprint'));
  assert.equal(f.document.title,'Мой исходный планнер');
  assert.equal(f.document.getElementById('plannerPrintRoot'),null);
  assert.equal(f.document.body.hasAttribute('data-planner-printing'),false);
  f.dom.window.close();
});

test('calendar day buttons retain their dates and event text in print',()=>{
  const f=fixture(),source=f.document.getElementById('month');
  source.insertAdjacentHTML('beforeend','<div class="workspace-calendar"><span>Пн</span><button type="button" class="workspace-calendar-day is-today" data-calendar-date="2026-12-08"><strong>8</strong><span>Встреча</span><span class="small">1/2 задач</span></button></div>');
  const report=f.window.preparePlannerPrint('month');
  const day=report.querySelector('.workspace-calendar-day');
  assert.equal(day.tagName,'DIV');assert.match(day.textContent,/8Встреча1\/2 задач/);
  assert.equal(day.dataset.calendarDate,'2026-12-08');
  f.dom.window.close();
});

test('priority captions and progress numbers are not duplicated and period heading is compact',()=>{
  const f=fixture(),source=f.document.getElementById('overview');
  source.insertAdjacentHTML('afterbegin','<div class="dashboard-heading"><h1>Обзор</h1><p>Декабрь 2026</p><input type="month" value="2026-12"></div>');
  source.insertAdjacentHTML('beforeend','<section class="month-priorities"><article class="month-priority"><img src="data:image/png;base64,abc" alt="Читать каждый день"><p class="month-priority-text">Читать каждый день</p></article></section><div class="workspace-goal"><span>Испанский</span><strong>40%</strong><progress value="40" max="100"></progress></div>');
  const report=f.window.preparePlannerPrint('overview');
  assert.equal(report.querySelector('.dashboard-heading'),null);
  assert.equal(report.querySelector('.month-priority figcaption'),null);
  assert.equal(report.textContent.match(/Читать каждый день/g).length,1);
  assert.equal(report.textContent.match(/40%/g).length,1);
  assert.equal(report.querySelector('.print-progress-fill').style.width,'40%');
  f.dom.window.close();
});

test('nested section containers can split pages while individual cards remain intact',()=>{
  const f=fixture(),source=f.document.getElementById('development');
  source.insertAdjacentHTML('beforeend','<section class="card development-practice"><h2>Занятия</h2><article class="development-plan"><p>Первое</p></article><article class="development-plan"><p>Второе</p></article></section>');
  const report=f.window.preparePlannerPrint('development');
  assert.ok(report.querySelector('.development-practice').classList.contains('print-allow-break'));
  assert.equal(report.querySelector('.development-plan').classList.contains('print-allow-break'),false);
  f.dom.window.close();
});

test('empty table action columns and inactive appearance choices are omitted',()=>{
  const f=fixture(),source=f.document.getElementById('settings');
  source.insertAdjacentHTML('beforeend','<table><thead><tr><th>Название</th><th>Действия</th></tr></thead><tbody><tr><td>Копилка</td><td><button class="btn">Удалить</button></td></tr></tbody></table><div class="setting"><h3>Оформление</h3><label>Сезонная тема</label><div class="theme-chips"><button class="theme-chip">Зимняя</button><button class="theme-chip active">Изумрудная</button></div></div><div class="setting"><h3>Размер интерфейса</h3><div class="device-preview"><button class="device-btn active">Авто</button><button class="device-btn">Телефон</button></div></div><div class="setting"><h3>Данные</h3><button class="btn">Резервная копия</button><input type="file"></div>');
  const report=f.window.preparePlannerPrint('settings');
  assert.equal(report.querySelector('table').rows[0].cells.length,1);
  assert.equal(report.querySelector('table').rows[1].cells.length,1);
  assert.match(report.textContent,/Изумрудная|Авто/);
  assert.doesNotMatch(report.textContent,/Зимняя|Телефон|Резервная копия|Действия/);
  assert.equal([...report.querySelectorAll('.setting h3')].some(heading=>heading.textContent==='Данные'),false);
  f.dom.window.close();
});
