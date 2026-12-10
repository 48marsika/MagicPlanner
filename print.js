/* Magic Planner build: 38 */
/* A report copy is prepared for the browser's native Print / Save as PDF. */
const plannerPrintViews = {overview:'Обзор',planning:'Кабинет',work:'Работа',personal:'Личное',other:'Прочее',week:'Неделя',month:'Месяц',treasury:'Финансы',development:'Моё развитие',projects:'Проект',misc:'Дом',settings:'Настройки'};
const plannerPrintAliases = {cabinet:'planning',savings52:'treasury',body:'development'};
let plannerPrintTitle = null;

function plannerPrintCanonical(view) { return plannerPrintAliases[view] || view; }
function plannerPrintMonth(value) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value||'')) return value||'';
  const [year,month]=value.split('-').map(Number);
  const name=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,month-1,1)));
  return name[0].toUpperCase()+name.slice(1).replace(/\s*г\.$/,'');
}
function plannerPrintDate(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value||'')) return value.split('-').reverse().join('.');
  return value||'';
}
function plannerPrintHidden(node, root) {
  let current=node;
  while (current && current!==root.parentElement) {
    if (current.hasAttribute?.('data-print-include')) return false;
    if (current.hidden || current.getAttribute?.('aria-hidden')==='true' || current.style?.display==='none' || current.style?.visibility==='hidden') return true;
    if (current===root) break;
    current=current.parentElement;
  }
  return false;
}
function plannerPrintPeriod(source, view) {
  const explicit=source.getAttribute('data-print-period');
  if (explicit) return /^\d{4}-\d{2}$/.test(explicit)?plannerPrintMonth(explicit):explicit;
  if(view==='week') {
    const range=source.querySelector('#weekPeriodLabel');if(range?.textContent.trim())return range.textContent.trim();
  }
  const month=[...source.querySelectorAll('input[type="month"]')].find(input=>input.value&&!plannerPrintHidden(input,source));
  if(month)return plannerPrintMonth(month.value);
  const label=source.querySelector('[data-print-period-label],#monthViewLabel,#cabinetMonthLabel,#developmentPlanCount');
  if(label?.textContent.trim())return label.textContent.trim();
  return '';
}
function plannerPrintInputText(input) {
  const tag=input.tagName.toLowerCase(), type=(input.type||'').toLowerCase();
  if(tag==='select')return [...input.selectedOptions].map(option=>option.textContent.trim()).filter(Boolean).join(', ')||'—';
  if(type==='checkbox'||type==='radio')return input.checked?'☑':'☐';
  if(type==='month')return plannerPrintMonth(input.value)||'—';
  if(type==='date')return plannerPrintDate(input.value)||'—';
  if(type==='range')return input.value+(String(input.max)==='100'?'%':'');
  return String(input.value??'').trim()||'—';
}
function plannerPrintReplaceElement(element, tag='div') {
  const replacement=document.createElement(tag);
  for(const attribute of [...element.attributes]) {
    if (!/^(?:on|type$|role$|tabindex$|draggable$|aria-(?:expanded|haspopup|controls|pressed)$)/i.test(attribute.name)) replacement.setAttribute(attribute.name,attribute.value);
  }
  replacement.append(...element.childNodes);
  element.replaceWith(replacement);
  return replacement;
}
function plannerPrintStripPrivateLinks(root) {
  root.querySelectorAll('[data-private],[data-sensitive],[data-student-link],[data-journal-link],#studentBalanceForm,#studentJournalLink,#studentBalanceLink').forEach(element=>element.remove());
  root.querySelectorAll('a').forEach(link=>{
    const text=link.textContent.trim(), href=link.getAttribute('href')||'';
    let sensitive=false;
    try {const url=new URL(href,document.baseURI);sensitive=/[?&#](?:key|token|secret|access|student|code)=/i.test(url.href)||/journal|student-lessons/i.test(url.href)&&!!url.hash;}catch{}
    if(sensitive && /^https?:\/\//i.test(text))link.textContent='Личная ссылка скрыта';
    link.removeAttribute('href');link.removeAttribute('target');link.removeAttribute('download');
  });
}
function plannerPrintTransform(source, copy) {
  // Pair live and copied controls before removing anything: current values are
  // properties and may not be reflected in the original HTML attributes.
  const originals=[source,...source.querySelectorAll('*')];
  const clones=[copy,...copy.querySelectorAll('*')];
  const pairs=originals.map((element,index)=>[element,clones[index]]);
  for(const [original,clone] of pairs) {
    if(!clone || !copy.contains(clone)&&clone!==copy)continue;
    if(original!==source && (original.matches('[data-print-ignore],details[data-print-when-open]:not([open]),dialog,script,style,noscript,template,nav,[role="navigation"],form') || plannerPrintHidden(original,source))) {clone.remove();continue;}
    if(original.matches('.card') && (original.querySelector('.card,.day-card,.development-plan') || original.getBoundingClientRect().height>500))clone.classList.add('print-allow-break');
    if(original.hasAttribute('data-print-include')) {clone.hidden=false;clone.removeAttribute('aria-hidden');clone.style.removeProperty('display');clone.style.removeProperty('visibility');}
    if(original.matches('.task-row,.goal-row') && [...original.querySelectorAll('input[type="text"],textarea')].length && ![...original.querySelectorAll('input[type="text"],textarea')].some(input=>input.value.trim())) {clone.remove();continue;}
    if(original.matches('input,textarea,select')) {
      const type=(original.type||'').toLowerCase();
      if(['password','email','url','file','hidden','button','submit','reset'].includes(type)) {clone.remove();continue;}
      const value=document.createElement(original.tagName==='TEXTAREA'?'div':'span');
      value.className='print-field-value'+(['checkbox','radio'].includes(type)?' print-check':'')+(original.tagName==='TEXTAREA'?' print-multiline':'');
      value.textContent=plannerPrintInputText(original);
      if(original.id)value.dataset.printControl=original.id;
      clone.replaceWith(value);continue;
    }
    if(original.matches('progress,meter')) {
      const value=document.createElement('div');value.className='print-progress';
      const max=Number(original.max)||1,amount=Number(original.value)||0;
      const percent=Math.round(Math.max(0,Math.min(1,amount/max))*100);
      const fill=document.createElement('span');fill.className='print-progress-fill';fill.style.width=percent+'%';
      value.append(fill);value.setAttribute('role','img');
      value.setAttribute('aria-label',(original.getAttribute('aria-label')||'Готовность')+': '+percent+'%');
      clone.replaceWith(value);continue;
    }
    if(original.tagName==='CANVAS') {
      try {const image=document.createElement('img');image.src=original.toDataURL();image.alt=original.getAttribute('aria-label')||'Диаграмма';clone.replaceWith(image);}catch{clone.remove();}
      continue;
    }
    if(original.tagName==='DETAILS')clone.open=true;
    if(original.tagName==='BUTTON') {
      if(original.matches('.workspace-calendar-day')) {plannerPrintReplaceElement(clone,'div');continue;}
      if(original.matches('.theme-chip.active,.device-btn.active')) {plannerPrintReplaceElement(clone,'span').classList.add('print-setting-choice');continue;}
      if(original.matches('[data-dev-day]')) {
        const day=plannerPrintReplaceElement(clone,'span');day.classList.add('print-day');
        day.textContent=original.textContent.trim()+(original.getAttribute('aria-pressed')==='true'?' ✓':'');
        continue;
      }
      const preserve=original.matches('[data-print-keep],.plan-name,.molva-title,.cabinet-metric,.project-board-tile') || original.classList.contains('card')&&!original.classList.contains('btn');
      if(preserve)plannerPrintReplaceElement(clone,original.matches('.plan-name,.molva-title')?'span':'div');
      else clone.remove();
    }
  }
  copy.classList.remove('view','active');copy.classList.add('planner-print-content');copy.hidden=false;copy.style.removeProperty('display');
  copy.querySelectorAll('[contenteditable]').forEach(element=>element.removeAttribute('contenteditable'));
  copy.querySelectorAll('[draggable],[tabindex],[autofocus]').forEach(element=>{element.removeAttribute('draggable');element.removeAttribute('tabindex');element.removeAttribute('autofocus');});
  // New identifiers keep labels/ARIA references local to the report copy.
  const idMap=new Map();
  [copy,...copy.querySelectorAll('[id]')].forEach(element=>{
    if(!element.id)return;const id=element.id;const next='planner-print-'+id;idMap.set(id,next);element.dataset.printSourceId=id;element.id=next;
  });
  copy.querySelectorAll('[for],[aria-labelledby],[aria-describedby]').forEach(element=>{
    for(const key of ['for','aria-labelledby','aria-describedby'])if(element.hasAttribute(key))element.setAttribute(key,element.getAttribute(key).split(/\s+/).map(id=>idMap.get(id)||id).join(' '));
  });
  // Control-only table columns are removed from every row together.
  copy.querySelectorAll('table').forEach(table=>{
    const rows=[...table.rows];
    const bodyRows=[...table.tBodies].flatMap(body=>[...body.rows]);
    const columnsIn=row=>[...row.cells].reduce((sum,cell)=>sum+(cell.colSpan||1),0);
    const cellAt=(row,index)=>{let position=0;for(const cell of row.cells){if(index>=position&&index<position+(cell.colSpan||1))return cell;position+=cell.colSpan||1;}return null;};
    const empty=cell=>!cell.textContent.trim()&&!cell.querySelector('img,svg,.print-progress');
    const max=Math.max(0,...rows.map(columnsIn));
    for(let index=max-1;index>=0;index--) {
      const column=rows.map(row=>cellAt(row,index)).filter(Boolean);
      const bodyColumn=bodyRows.map(row=>cellAt(row,index)).filter(Boolean);
      const dataEmpty=bodyColumn.length&&bodyColumn.every(cell=>cell.colSpan===1&&empty(cell));
      if(column.length&&(dataEmpty||column.every(empty)))for(const cell of new Set(column)){if(cell.colSpan>1)cell.colSpan--;else cell.remove();}
    }
    const columns=Math.max(0,...[...table.rows].map(row=>[...row.cells].reduce((sum,cell)=>sum+(cell.colSpan||1),0)));
    table.dataset.printColumns=String(columns);
    if(columns>7)table.classList.add('print-wide-table');
    if(columns>=20||table.dataset.printSourceId==='monthPlansTable')table.classList.add('print-track-table');
    if(table.rows.length>14)table.closest('.card')?.classList.add('print-allow-break');
  });
  plannerPrintStripPrivateLinks(copy);
  copy.querySelectorAll('img').forEach(image=>{
    image.removeAttribute('loading');image.removeAttribute('width');image.removeAttribute('height');
    if(!image.getAttribute('src')&&!image.getAttribute('srcset')){image.remove();return;}
    if(image.parentElement?.tagName==='FIGURE')return;
    const figure=document.createElement('figure');figure.className='print-figure';image.before(figure);figure.append(image);
    const caption=(image.getAttribute('alt')||image.getAttribute('title')||'').trim();
    if(caption&&!image.closest('.month-priority')){const text=document.createElement('figcaption');text.textContent=caption;figure.append(text);}
  });
  copy.querySelectorAll('.treasury-tabs,.misc-tabs-card,.development-date-row,.development-measurement-tools,.development-actions,.helper-edit-actions,.week-transfer-actions,.today-footer,.student-row-actions,.savings-row-actions,[data-print-empty]').forEach(element=>element.remove());
  copy.querySelectorAll('.setting').forEach(setting=>{
    setting.querySelectorAll('label').forEach(label=>{if(!label.querySelector('.print-field-value')&&(!label.nextElementSibling||label.nextElementSibling.matches('label,h1,h2,h3,h4')))label.remove();});
    const payload=setting.cloneNode(true);payload.querySelectorAll('h1,h2,h3,h4,label').forEach(element=>element.remove());
    if(!payload.textContent.trim()&&!payload.querySelector('img,svg,.print-progress'))setting.remove();
  });
  return copy;
}
function cleanupPlannerPrint() {
  document.getElementById('plannerPrintRoot')?.remove();
  if(plannerPrintTitle!==null){document.title=plannerPrintTitle;plannerPrintTitle=null;}
  document.body.removeAttribute('data-planner-printing');
}
function preparePlannerPrint(requestedView) {
  cleanupPlannerPrint();
  const active=document.querySelector('section.view.active');
  const view=plannerPrintCanonical(requestedView||document.body.dataset.view||active?.id);
  const source=document.getElementById(view);
  if((!Object.hasOwn(plannerPrintViews,view)&&!source?.classList.contains('builder-custom-view'))||!source?.matches('section.view,section#planning'))return null;
  const configured=typeof builderConfig==='function'?builderConfig().sections.find(section=>section.id===view):null;
  const sectionTitle=configured?.title||plannerPrintViews[view]||source.querySelector('h1')?.textContent||'Мой раздел';
  const root=document.createElement('article');root.id='plannerPrintRoot';root.className='planner-print-root';root.dataset.printView=view;
  const period=plannerPrintPeriod(source,view);
  const header=document.createElement('header');header.className='planner-print-header';
  const brand=document.createElement('p');brand.className='planner-print-brand';brand.textContent='Мой планнер';
  const title=document.createElement('h1');title.textContent=sectionTitle;header.append(brand,title);
  if(period){const subtitle=document.createElement('p');subtitle.className='planner-print-period';subtitle.textContent=period;header.append(subtitle);}
  const content=plannerPrintTransform(source,source.cloneNode(true));
  const firstHeading=content.querySelector('h1');
  if(firstHeading && (firstHeading.textContent.trim()===sectionTitle||view==='overview'&&firstHeading.id==='planner-print-cabinetTitle'))firstHeading.remove();
  if(period) {
    const normalize=value=>value.replace(/\s+/g,' ').replace(/\s*г\.$/,'').trim().toLowerCase();
    const pageHeading=[...content.querySelectorAll('.dashboard-heading')].find(heading=>!heading.closest('.finance-dashboard'));
    if(pageHeading&&normalize(pageHeading.textContent).includes(normalize(period)))pageHeading.remove();
    if(view==='overview')content.querySelectorAll('[data-print-source-id="cabinetCurrentGoalPeriod"],[data-print-source-id="monthPrioritiesPeriod"]').forEach(label=>{
      if(normalize(label.textContent)===normalize(period))label.remove();
    });
  }
  const wide=view==='month'||view==='treasury'||!!content.querySelector('.print-track-table');
  root.dataset.orientation=wide?'landscape':'portrait';root.style.page=wide?'planner-landscape':'planner-portrait';
  root.append(header,content);document.body.append(root);
  document.body.dataset.plannerPrinting='true';
  return root;
}
async function printPlannerSidebar() {
  const root=preparePlannerPrint();
  if(!root){if(typeof toast==='function')toast('Открой раздел для печати');return;}
  plannerPrintTitle=document.title;
  const title=root.querySelector('h1').textContent, period=root.querySelector('.planner-print-period')?.textContent;
  document.title='Мой планнер — '+title+(period?' — '+period:'');
  await Promise.all([...root.querySelectorAll('img')].map(image=>image.complete?Promise.resolve():new Promise(resolve=>{
    const timer=setTimeout(resolve,3000);const done=()=>{clearTimeout(timer);resolve();};image.addEventListener('load',done,{once:true});image.addEventListener('error',done,{once:true});
  })));
  try {window.print();}catch(error){cleanupPlannerPrint();throw error;}
}
function initPlannerPrint() {
  if(document.getElementById('plannerPrintButton'))return;
  const toolbar=document.querySelector('.planner-toolbar');
  if(toolbar){const button=document.createElement('button');button.id='plannerPrintButton';button.className='btn ghost';button.type='button';button.textContent='Печать / PDF';button.title='Распечатать открытый раздел или сохранить его в PDF';button.onclick=printPlannerSidebar;toolbar.prepend(button);}
  window.addEventListener('beforeprint',()=>{if(!document.getElementById('plannerPrintRoot'))preparePlannerPrint();});
  window.addEventListener('afterprint',cleanupPlannerPrint);
}

if(typeof module!=='undefined'&&module.exports)module.exports={plannerPrintCanonical,plannerPrintMonth,plannerPrintDate};
