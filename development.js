/* Magic Planner build: 28 */
/* Body and mind share the monthly plans used by the rest of the planner. */
const developmentAreas = {body:'Тело', mind:'Мозг', general:'Общее'};
let developmentPeriod = '';
let developmentDate = '';
let developmentEditing = null;
let developmentShowAllMeasurements = false;
let developmentContext = 'personal';
const developmentContexts = {work:'По работе',personal:'Личное'};
function developmentPlanContext(row) { return row?.context==='work'?'work':'personal'; }
function developmentScope() { return typeof window!=='undefined'&&window.MagicPlannerPersistence?.getScope?.()||'local'; }

function developmentValidPeriod(period) {
  return typeof period === 'string' && /^(?:19\d{2}|[2-9]\d{3})-(?:0[1-9]|1[0-2])$/.test(period) && period < '9999-01';
}
function developmentDays(period) {
  if (!developmentValidPeriod(period)) throw new Error('Некорректный месяц');
  const [year, month] = period.split('-').map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
function developmentPlanView(row, period) {
  const max = developmentDays(period);
  const goal = Number(row?.goal);
  return {
    id:String(row?.id || ''), name:String(row?.name || '').trim(),
    area:Object.hasOwn(developmentAreas, row?.area) ? row.area : 'general',
    context:developmentPlanContext(row),
    notes:typeof row?.notes === 'string' ? row.notes : '',
    goal:Number.isInteger(goal) && goal > 0 && goal <= max ? goal : null,
    days:[...new Set((Array.isArray(row?.days) ? row.days : []).filter(day => Number.isInteger(day) && day >= 1 && day <= max))].sort((a,b)=>a-b)
  };
}
function developmentStats(rows, period, context) {
  const plans = (Array.isArray(rows) ? rows : []).flatMap((row,index) => row && typeof row === 'object' ? [{...developmentPlanView(row,period),index}] : []).filter(row=>!Object.hasOwn(developmentContexts,context)||row.context===context);
  const summarize = items => {
    const target = items.reduce((sum,row)=>sum+(row.goal||0),0);
    const credited = items.reduce((sum,row)=>sum+(row.goal ? Math.min(row.days.length,row.goal) : 0),0);
    return {total:items.length, marked:items.reduce((sum,row)=>sum+row.days.length,0), target,
      credited, percent:target ? Math.round(credited/target*100) : 0,
      complete:items.filter(row=>row.goal && row.days.length>=row.goal).length};
  };
  return {period,...summarize(plans), body:summarize(plans.filter(row=>row.area==='body')),
    mind:summarize(plans.filter(row=>row.area==='mind')), general:summarize(plans.filter(row=>row.area==='general')), rows:plans};
}
function developmentMeasurementStats(body) {
  const fields = ['weight','chest','waist','belly','hips'];
  const records = Object.entries(body?.rows || {}).filter(([,row])=>row && fields.some(key=>String(row[key]??'').trim()!==''));
  const dateKey = label => /^\d{2}\.\d{2}\.\d{4}$/.test(label) ? label.split('.').reverse().join('-') : '';
  const latest = records.map(([label])=>({label,key:dateKey(label)})).filter(item=>item.key).sort((a,b)=>a.key.localeCompare(b.key)).at(-1);
  return {records:records.length,lastDate:latest?.label||'',fields:records.reduce((sum,[,row])=>sum+fields.filter(key=>String(row[key]??'').trim()!=='').length,0)};
}
function developmentRegisterBodyDates() {
  if (typeof bodyDates === 'undefined' || !Array.isArray(bodyDates)) return;
  const known=new Set(bodyDates.map(date=>date.label));
  for (const label of Object.keys(state.body?.rows||{})) {
    if (known.has(label) || !/^01\.(?:0[1-9]|1[0-2])\.(?:19\d{2}|[2-9]\d{3})$/.test(label)) continue;
    const [,month,year]=label.split('.');
    if (Number(year)>9998) continue;
    bodyDates.push({y:Number(year),m:Number(month)-1,label});known.add(label);
  }
  bodyDates.sort((a,b)=>a.y-b.y||a.m-b.m);
}
function developmentAddMeasurement() {
  const [year,month]=developmentPeriod.split('-');
  const label='01.'+month+'.'+year;
  state.body ||= {notes:'',rows:{}};
  state.body.rows ||= {};
  state.body.rows[label] ||= {weight:'',chest:'',waist:'',belly:'',hips:''};
  developmentRegisterBodyDates();
  save();
  if (typeof renderBody==='function') renderBody();
  renderDevelopment();
  [...document.querySelectorAll('#bodyRows tr')].find(row=>row.cells[0]?.textContent===label)?.querySelector('input')?.focus();
  developmentNotify();
}
function getDevelopmentSummary(period, context) {
  const key = developmentValidPeriod(period) ? period : localPlannerDate().slice(0,7);
  return {...developmentStats(state.monthlyPlans?.[key],key,context), measurements:developmentMeasurementStats(context==='work'?{}:state.body)};
}
function developmentRows(period=developmentPeriod) {
  if (!state.monthlyPlans || typeof state.monthlyPlans !== 'object' || Array.isArray(state.monthlyPlans)) state.monthlyPlans = {};
  if (!Array.isArray(state.monthlyPlans[period])) state.monthlyPlans[period] = [];
  return state.monthlyPlans[period];
}
function developmentNotify(period=developmentPeriod) {
  document.dispatchEvent(new CustomEvent('planner:development-change',{detail:{period}}));
}
function developmentRefresh() {
  if (typeof renderAll === 'function') renderAll();
  renderDevelopment();
  developmentNotify();
}
function developmentShiftMonth(period, offset) {
  const [year, month] = period.split('-').map(Number);
  const date = new Date(Date.UTC(year,month-1+offset,1));
  return String(date.getUTCFullYear()).padStart(4,'0')+'-'+String(date.getUTCMonth()+1).padStart(2,'0');
}
function developmentSetPeriod(period) {
  if (!developmentValidPeriod(period)) return;
  developmentPeriod=period;
  const today=localPlannerDate();
  developmentDate=period===today.slice(0,7)?today:period+'-01';
  renderDevelopment();
}
function developmentSetContext(context, focus=false) {
  if(!Object.hasOwn(developmentContexts,context))return;
  developmentContext=context;
  renderDevelopment();
  if(focus)document.getElementById(context==='work'?'developmentWorkTab':'developmentPersonalTab')?.focus();
}
function developmentDayTitle(period, day) {
  return String(day).padStart(2,'0')+'.'+period.slice(5)+'.'+period.slice(0,4);
}
function developmentToggle(index, day, checked) {
  const row=developmentRows()[index];
  if (!row || !Number.isInteger(day) || day<1 || day>developmentDays(developmentPeriod)) return;
  const marks=developmentPlanView(row,developmentPeriod).days;
  row.days=(checked ? [...new Set([...marks,day])] : marks.filter(mark=>mark!==day)).sort((a,b)=>a-b);
  save();
  developmentRefresh();
}
function developmentOpenEditor(index=null) {
  const row=index===null?null:developmentRows()[index];
  developmentEditing={period:developmentPeriod,index,row,owner:state,scope:developmentScope()};
  const dialog=document.getElementById('developmentPlanDialog');
  const form=document.getElementById('developmentPlanForm');
  form.reset();
  document.getElementById('developmentPlanTitle').textContent=row?'Изменить занятие':'Новое занятие';
  form.elements.name.value=row?.name||'';
  form.elements.area.value=Object.hasOwn(developmentAreas,row?.area)?row.area:'general';
  form.elements.context.value=row?developmentPlanContext(row):developmentContext;
  form.elements.goal.max=developmentDays(developmentPeriod);
  form.elements.goal.value=row?.goal||'';
  form.elements.notes.value=row?.notes||'';
  document.getElementById('developmentPlanPeriod').textContent=mandatoryMonthTitle(developmentPeriod);
  document.getElementById('developmentPlanError').textContent='';
  dialog.showModal();
  form.elements.name.focus();
}
function developmentSaveEditor(event) {
  event.preventDefault();
  const form=event.currentTarget, context=developmentEditing;
  if (!context) return;
  const error=document.getElementById('developmentPlanError');
  if(context.owner!==state||context.scope!==developmentScope()){error.textContent='Данные изменились. Закрой окно и открой занятие снова.';return;}
  const name=form.elements.name.value.trim();
  const goal=form.elements.goal.value.trim()===''?null:Number(form.elements.goal.value);
  if (!name || name.length>160) {error.textContent='Укажи название занятия до 160 символов.';form.elements.name.focus();return;}
  if (goal!==null && (!Number.isInteger(goal)||goal<1||goal>developmentDays(context.period))) {error.textContent='Цель — число занятий от 1 до количества дней в месяце.';form.elements.goal.focus();return;}
  const area=Object.hasOwn(developmentAreas,form.elements.area.value)?form.elements.area.value:'general';
  const rows=developmentRows(context.period);
  const existing=context.row;
  if (existing && !rows.includes(existing)) {error.textContent='Этот план изменился на другом устройстве. Закрой окно и открой его снова.';return;}
  const selectedContext=Object.hasOwn(developmentContexts,form.elements.context.value)?form.elements.context.value:developmentContext;
  const patch={name,goal,area,context:selectedContext,notes:form.elements.notes.value.trim().slice(0,500)};
  if (existing) Object.assign(existing,patch);
  else rows.push({id:crypto.randomUUID(),...patch,days:[]});
  save();
  document.getElementById('developmentPlanDialog').close();
  developmentRefresh();
  document.getElementById('developmentAdd').focus({preventScroll:true});
  toast(existing?'Занятие сохранено':'Занятие добавлено');
}
function developmentCopyPrevious() {
  const rows=developmentRows();
  const previous=state.monthlyPlans[developmentShiftMonth(developmentPeriod,-1)];
  if (rows.some(row=>developmentPlanContext(row)===developmentContext) || !Array.isArray(previous) || !previous.length) return;
  previous.filter(row=>row && typeof row==='object'&&developmentPlanContext(row)===developmentContext).forEach(row=>{
    const copy=clone(row);copy.id=crypto.randomUUID();copy.days=[];
    if (copy.goal!=null) copy.goal=Number.isInteger(Number(copy.goal))&&Number(copy.goal)>0?Math.min(Number(copy.goal),developmentDays(developmentPeriod)):null;
    rows.push(copy);
  });
  save();developmentRefresh();toast('Занятия перенесены без отметок');
}
function renderDevelopment() {
  const host=document.getElementById('development');
  if (!host?.dataset.developmentReady) return;
  if (!developmentValidPeriod(developmentPeriod)) developmentSetPeriod(localPlannerDate().slice(0,7));
  const summary=getDevelopmentSummary(developmentPeriod,developmentContext);
  host.dataset.developmentContext=developmentContext;
  for(const [context,id]of Object.entries({work:'developmentWorkTab',personal:'developmentPersonalTab'})){
    const tab=document.getElementById(id);tab.setAttribute('aria-selected',String(context===developmentContext));tab.tabIndex=context===developmentContext?0:-1;
  }
  document.getElementById('developmentContextPanel').setAttribute('aria-labelledby',developmentContext==='work'?'developmentWorkTab':'developmentPersonalTab');
  document.getElementById('developmentBodyHost').hidden=developmentContext!=='personal';
  const today=localPlannerDate();
  if (!developmentDate.startsWith(developmentPeriod+'-')) developmentDate=developmentPeriod===today.slice(0,7)?today:developmentPeriod+'-01';
  document.getElementById('developmentMonth').value=developmentPeriod;
  document.getElementById('developmentNow').disabled=developmentPeriod===today.slice(0,7);
  document.getElementById('developmentPrev').disabled=developmentPeriod==='1900-01';
  document.getElementById('developmentNext').disabled=developmentPeriod==='9998-12';
  const dateInput=document.getElementById('developmentDate');
  dateInput.min=developmentPeriod+'-01';dateInput.max=developmentPeriod+'-'+developmentDays(developmentPeriod);dateInput.value=developmentDate;
  document.getElementById('developmentSummary').innerHTML=['body','mind','general'].map(area=>{
    const item=summary[area];
    return `<article class="card development-stat"><span class="small">${developmentAreas[area]}</span><strong>${item.marked}<span> занятий</span></strong><p class="small">Планов: ${item.total}${item.target?' · '+item.percent+'% цели':''}</p>${item.target?`<progress value="${item.credited}" max="${item.target}" aria-label="${developmentAreas[area]}: ${item.percent}% цели"></progress>`:''}</article>`;
  }).join('');
  const selectedDay=Number(developmentDate.slice(-2));
  const dayCount=developmentDays(developmentPeriod);
  document.getElementById('developmentPlanList').innerHTML=summary.rows.map(row=>{
    const index=row.index;
    const count=row.days.length, percent=row.goal?Math.min(100,Math.round(count/row.goal*100)):0;
    return `<article class="development-plan" data-development-index="${index}"><div class="development-plan-heading"><div><span class="development-area" data-area="${row.area}">${developmentAreas[row.area]}</span><h3>${esc(row.name||'Занятие')}</h3></div><div class="development-actions"><button class="btn ghost" type="button" data-dev-edit="${index}" aria-label="Изменить занятие: ${esc(row.name)}">Изменить</button><button class="icon-btn" type="button" data-dev-delete="${index}" aria-label="Удалить занятие: ${esc(row.name)}">×</button></div></div>${row.notes?`<p class="development-step">${esc(row.notes)}</p>`:''}<div class="development-plan-progress"><span>${row.goal?`${count} из ${row.goal} занятий`:`${count} отметок · цель не задана`}</span>${row.goal?`<strong>${percent}%</strong>`:''}</div>${row.goal?`<progress value="${Math.min(count,row.goal)}" max="${row.goal}" aria-label="${esc(row.name)}: ${count} из ${row.goal}"></progress>`:''}<label class="development-check"><input type="checkbox" data-dev-check="${index}" ${row.days.includes(selectedDay)?'checked':''}><span>Выполнено ${developmentDayTitle(developmentPeriod,selectedDay).slice(0,5)}</span></label><details class="development-marks"><summary>Отметки месяца</summary><div class="development-days" role="group" aria-label="${esc(row.name)} — дни месяца">${Array.from({length:dayCount},(_,i)=>i+1).map(day=>`<button class="development-day${developmentPeriod+'-'+String(day).padStart(2,'0')===today?' is-today':''}" type="button" data-dev-day="${day}" data-dev-index="${index}" aria-pressed="${row.days.includes(day)}" aria-label="${esc(row.name+' · '+developmentDayTitle(developmentPeriod,day))}">${day}</button>`).join('')}</div></details></article>`;
  }).join('');
  document.getElementById('developmentEmpty').hidden=!!summary.total;
  document.getElementById('developmentPlanCount').textContent=mandatoryMonthTitle(developmentPeriod)+(summary.total?' · выполнено целей: '+summary.complete+' из '+summary.total:'');
  const previous=state.monthlyPlans?.[developmentShiftMonth(developmentPeriod,-1)];
  document.getElementById('developmentCopy').hidden=summary.total>0||!Array.isArray(previous)||!previous.some(row=>row&&typeof row==='object'&&developmentPlanContext(row)===developmentContext);
  document.getElementById('developmentMeasurementInfo').textContent=summary.measurements.records?`Заполнено контрольных точек: ${summary.measurements.records}. Последняя запись: ${summary.measurements.lastDate||'дата не указана'}.`:'Замеры можно вносить в удобном темпе. Здесь сохраняется твоя история.';
  const labels=['Дата','Вес, кг','Грудь, см','Талия, см','Бёдра, см'];
  const measurementLabel='01.'+developmentPeriod.slice(5)+'.'+developmentPeriod.slice(0,4);
  let hasCurrentMeasurement=false;
  document.querySelectorAll('#bodyRows tr').forEach(row=>{
    const date=row.cells[0]?.textContent||'';
    const selected=date===measurementLabel;
    if (selected)hasCurrentMeasurement=true;
    row.hidden=!developmentShowAllMeasurements&&!selected&&![...row.querySelectorAll('input')].some(input=>input.value.trim()!=='');
    [...row.cells].forEach((cell,index)=>{cell.dataset.label=labels[index];const input=cell.querySelector('input');if(input)input.setAttribute('aria-label',`${labels[index]} · ${date}`);});
  });
  document.getElementById('developmentAddMeasurement').hidden=hasCurrentMeasurement;
  const allMeasurements=document.getElementById('developmentMeasurementsAll');
  allMeasurements.textContent=developmentShowAllMeasurements?'Текущий месяц и заполненная история':'Показать все контрольные точки';
  allMeasurements.setAttribute('aria-pressed',String(developmentShowAllMeasurements));
}
function initDevelopment() {
  const host=document.getElementById('development');
  if (!host || host.dataset.developmentReady) return;
  host.dataset.developmentReady='true';
  host.setAttribute('aria-labelledby','developmentTitle');
  host.innerHTML=`<div class="dashboard-heading development-heading"><div><h1 id="developmentTitle">Моё развитие</h1><p class="small">Тело и мозг · маленькие шаги каждый день</p></div><div class="cabinet-period"><button id="developmentPrev" class="btn secondary" type="button" aria-label="Предыдущий месяц развития">‹</button><input id="developmentMonth" type="month" min="1900-01" max="9998-12" aria-label="Месяц развития"><button id="developmentNext" class="btn secondary" type="button" aria-label="Следующий месяц развития">›</button><button id="developmentNow" class="btn ghost" type="button">Сейчас</button></div></div><div id="developmentSummary" class="development-summary"></div><section class="card development-practice" aria-labelledby="developmentPracticeTitle"><div class="row-between"><div><h2 id="developmentPracticeTitle">Мои занятия</h2><p id="developmentPlanCount" class="small"></p></div><button id="developmentAdd" class="btn" type="button">+ Занятие</button></div><p class="small">Эти же занятия и отметки видны в планах на месяц. Сфера помогает разделить тело и мозг, сохраняя всё на одной странице.</p><div class="development-date-row"><label>Отметки за <input id="developmentDate" type="date" aria-label="Дата отметок развития"></label></div><div id="developmentPlanList" class="development-plan-list"></div><div id="developmentEmpty" class="development-empty"><p>Добавь занятие и свой небольшой шаг: например, «Чтение — 15 минут» или «Прогулка — 20 минут».</p><p class="small">Существующие планы без выбранной сферы появятся в группе «Общее».</p></div><button id="developmentCopy" class="btn secondary" type="button" hidden>Повторить занятия прошлого месяца</button></section><section id="developmentBodyHost" aria-label="Самочувствие и замеры"><p id="developmentMeasurementInfo" class="small"></p></section><dialog id="developmentPlanDialog" class="week-dialog"><form id="developmentPlanForm"><div class="row-between"><h2 id="developmentPlanTitle">Новое занятие</h2><button id="developmentPlanClose" class="btn ghost" type="button" aria-label="Закрыть занятие">×</button></div><p id="developmentPlanPeriod" class="small"></p><div class="development-form"><label>Занятие<input name="name" type="text" maxlength="160" placeholder="Например, Чтение" required></label><label>Сфера<select name="area"><option value="general">Общее</option><option value="body">Тело</option><option value="mind">Мозг</option></select></label><label>Цель на месяц, занятий<input name="goal" type="number" min="1" max="31" step="1" placeholder="Например, 12"></label><label>Маленький шаг<textarea name="notes" rows="2" maxlength="500" placeholder="Например, 15 минут чтения перед сном"></textarea></label></div><p id="developmentPlanError" class="small" role="status" aria-live="polite"></p><div class="week-transfer-actions"><button id="developmentPlanCancel" class="btn ghost" type="button">Отмена</button><button class="btn" type="submit">Сохранить занятие</button></div></form></dialog>`;
  const tabs=document.createElement('div');tabs.className='development-context-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Направление развития');
  tabs.innerHTML='<button id="developmentWorkTab" type="button" role="tab" data-dev-context="work" aria-controls="developmentContextPanel" aria-selected="false" tabindex="-1">По работе</button><button id="developmentPersonalTab" type="button" role="tab" data-dev-context="personal" aria-controls="developmentContextPanel" aria-selected="true" tabindex="0">Личное</button>';
  host.querySelector('.development-heading').after(tabs);
  const panel=document.createElement('div');panel.id='developmentContextPanel';panel.className='development-context-panel';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','developmentPersonalTab');
  tabs.after(panel);panel.append(document.getElementById('developmentSummary'),host.querySelector('.development-practice'),document.getElementById('developmentBodyHost'));
  const contextField=document.createElement('label');contextField.innerHTML='Направление<select name="context"><option value="work">По работе</option><option value="personal">Личное</option></select>';
  document.getElementById('developmentPlanForm').elements.area.closest('label').before(contextField);
  host.querySelector('.development-practice>p.small').textContent='Занятия и отметки общие с планами на месяц. Здесь можно отдельно смотреть развитие по работе и личные занятия.';
  document.querySelector('#developmentEmpty p:last-child').textContent='Старые занятия без выбранного направления показаны в «Личном». Направление можно изменить в занятии.';
  tabs.onclick=event=>{const tab=event.target.closest('[data-dev-context]');if(tab)developmentSetContext(tab.dataset.devContext);};
  tabs.onkeydown=event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();developmentSetContext(event.key==='Home'?'work':event.key==='End'?'personal':developmentContext==='work'?'personal':'work',true);
  };
  document.getElementById('developmentPlanDialog').addEventListener('close',()=>{developmentEditing=null;});
  document.addEventListener('planner:scope-change',()=>{developmentEditing=null;developmentShowAllMeasurements=false;developmentContext='personal';const dialog=document.getElementById('developmentPlanDialog');if(dialog.open)dialog.close();renderDevelopment();});
  const measurementTools=document.createElement('div');
  measurementTools.className='development-measurement-tools';
  measurementTools.innerHTML='<button id="developmentMeasurementsAll" class="btn ghost" type="button" aria-pressed="false">Показать все контрольные точки</button><button id="developmentAddMeasurement" class="btn secondary" type="button" hidden>Добавить замер за этот месяц</button>';
  document.getElementById('developmentBodyHost').append(measurementTools);
  document.getElementById('developmentMeasurementsAll').onclick=()=>{developmentShowAllMeasurements=!developmentShowAllMeasurements;renderDevelopment();};
  document.getElementById('developmentAddMeasurement').onclick=developmentAddMeasurement;
  developmentRegisterBodyDates();
  const body=document.getElementById('body');
  if (body) {
    body.hidden=false;
    document.getElementById('developmentBodyHost').append(body);
    const heading=body.querySelector('h2');if(heading)heading.textContent='Самочувствие и замеры';
    const notes=document.getElementById('bodyNotes');
    if (notes) {notes.setAttribute('aria-label','Заметки о самочувствии');const label=notes.previousElementSibling;if(label?.tagName==='LABEL')label.htmlFor='bodyNotes';}
  }
  document.getElementById('developmentPrev').onclick=()=>developmentSetPeriod(developmentShiftMonth(developmentPeriod,-1));
  document.getElementById('developmentNext').onclick=()=>developmentSetPeriod(developmentShiftMonth(developmentPeriod,1));
  document.getElementById('developmentMonth').onchange=event=>developmentSetPeriod(event.target.value);
  document.getElementById('developmentNow').onclick=()=>developmentSetPeriod(localPlannerDate().slice(0,7));
  document.getElementById('developmentDate').onchange=event=>{
    const value=event.target.value, day=Number(value.slice(-2));
    if (value.startsWith(developmentPeriod+'-') && Number.isInteger(day) && day>=1 && day<=developmentDays(developmentPeriod)) {developmentDate=value;renderDevelopment();}
  };
  document.getElementById('developmentAdd').onclick=()=>developmentOpenEditor();
  document.getElementById('developmentCopy').onclick=developmentCopyPrevious;
  document.getElementById('developmentPlanForm').onsubmit=developmentSaveEditor;
  for (const id of ['developmentPlanClose','developmentPlanCancel']) document.getElementById(id).onclick=()=>document.getElementById('developmentPlanDialog').close();
  document.getElementById('developmentPlanList').onclick=event=>{
    const edit=event.target.closest('[data-dev-edit]');if(edit){developmentOpenEditor(Number(edit.dataset.devEdit));return;}
    const deletion=event.target.closest('[data-dev-delete]');
    if(deletion){deleteWithUndo(developmentRows(),Number(deletion.dataset.devDelete),developmentRefresh,'Занятие удалено');return;}
    const mark=event.target.closest('[data-dev-day]');
    if(mark)developmentToggle(Number(mark.dataset.devIndex),Number(mark.dataset.devDay),mark.getAttribute('aria-pressed')!=='true');
  };
  document.getElementById('developmentPlanList').onchange=event=>{
    if(event.target.matches('[data-dev-check]'))developmentToggle(Number(event.target.dataset.devCheck),Number(developmentDate.slice(-2)),event.target.checked);
  };
  developmentSetPeriod(localPlannerDate().slice(0,7));
}

if (typeof module !== 'undefined' && module.exports) module.exports={developmentValidPeriod,developmentDays,developmentPlanView,developmentPlanContext,developmentStats,developmentMeasurementStats,developmentShiftMonth};
