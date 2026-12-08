/* Magic Planner build: 29 */
let plannerCabinetMode='week';
const plannerSectionNames={overview:'Обзор',planning:'Кабинет',work:'Работа',development:'Моё развитие',treasury:'Финансы',projects:'Проект',personal:'Личное',misc:'Дом',other:'Прочее',settings:'Настройки'};
function plannerSectionElement(id){return document.getElementById(id);}
function plannerSectionConfig(){
  return typeof builderConfig==='function'?builderConfig().sections:Object.entries(plannerSectionNames).map(([id,title])=>({id,title,builtin:true,blocks:[]}));
}
function plannerSectionSummary(section){
  const period=localPlannerDate().slice(0,7),plans=state.monthlyPlans?.[period]||[],blocks=section.blocks?.length||0;
  const tasks=Object.values(state.week||{}).flat().filter(task=>String(task.text||'').trim());
  const work=plans.filter(plan=>plan.context==='work');
  const personal=plans.filter(plan=>plan.context!=='work');
  const custom=blocks?'Блоков: '+blocks:'Можно добавить заметку или таблицу';
  if(section.id==='planning')return 'Задач недели: '+tasks.length+' · планов месяца: '+plans.length;
  if(section.id==='work')return 'Планов развития по работе: '+work.length+(blocks?' · блоков: '+blocks:'');
  if(section.id==='development'){const summary=getDevelopmentSummary(period);return 'Занятий: '+summary.marked+' · планов: '+summary.total;}
  if(section.id==='treasury'){const savings=getUnifiedSavingsSummary(period);return 'Накоплено '+budgetMoney(savings.activeTotal)+' · копилок: '+savings.activeRows.length;}
  if(section.id==='projects'){const cards=[...state.molvaCards,...state.lipchankaCards,...state.peresvetCards];return 'В работе: '+cards.filter(card=>card.stage==='doing').length+' · завершено: '+cards.filter(card=>card.stage==='done').length;}
  if(section.id==='personal')return 'Личных планов развития: '+personal.length+(blocks?' · блоков: '+blocks:'');
  if(section.id==='misc')return 'Растений: '+(Array.isArray(state.houseplants)?state.houseplants.length:0);
  if(section.id==='settings')return 'Оформление, данные и история версий';
  return custom;
}
function renderPlannerSectionSummaries(){
  const host=plannerSectionElement('allSectionsSummary');if(!host)return;
  const sections=plannerSectionConfig().filter(section=>section.id!=='overview'&&!section.hidden);
  host.replaceChildren();
  sections.forEach(section=>{
    const button=document.createElement('button');button.className='planner-section-summary';button.type='button';button.dataset.sectionSummary=section.id;button.dataset.printKeep='';
    const title=document.createElement('strong');title.textContent=section.title;
    const value=document.createElement('span');value.className='small';value.textContent=plannerSectionSummary(section);
    button.append(title,value);button.onclick=()=>openPlannerView(section.id);host.append(button);
  });
}
function renderPlannerCabinet(){
  const page=plannerSectionElement('planning');if(!page)return;
  plannerSectionElement('week').hidden=plannerCabinetMode!=='week';plannerSectionElement('month').hidden=plannerCabinetMode!=='month';
  page.querySelectorAll('[data-planning-mode]').forEach(button=>{const selected=button.dataset.planningMode===plannerCabinetMode;button.setAttribute('aria-selected',String(selected));button.classList.toggle('active',selected);});
  if(plannerCabinetMode==='week')renderTodayPanel();
  else {
    plannerSectionElement('monthPeriodSlot').append(plannerSectionElement('cabinetPeriod').parentElement);
    const label=mandatoryMonthTitle(cabinetPeriod);
    plannerSectionElement('monthViewLabel').textContent=label;
    plannerSectionElement('cabinetPeriod').value=cabinetPeriod;
    plannerSectionElement('cabinetCurrent').disabled=cabinetPeriod===localPlannerDate().slice(0,7);
    plannerSectionElement('cabinetPrev').disabled=cabinetPeriod==='1900-01';plannerSectionElement('cabinetNext').disabled=cabinetPeriod==='9998-12';
    renderMonthPlans();renderWorkspaceMonth();
  }
  page.dataset.printPeriod=plannerCabinetMode==='week'?weekRangeLabel(state.weekStart):cabinetPeriod;
}
function renderPlannerSections(){
  if(document.body.dataset.view==='planning')renderPlannerCabinet();
  renderPlannerSectionSummaries();
  const work=plannerSectionElement('workSummary'),personal=plannerSectionElement('personalSummary');
  const plans=state.monthlyPlans?.[localPlannerDate().slice(0,7)]||[];
  for(const [host,context]of [[work,'work'],[personal,'personal']]){
    if(!host)continue;const selected=plans.filter(plan=>(plan.context||'personal')===context);
    host.innerHTML=selected.length?selected.map(plan=>cabinetProgress(plan.name,plan.days.length,plan.goal)).join(''):'<p class="small">Добавь свои блоки и таблицы кнопкой «Добавить». Занятия можно вести в «Моём развитии».</p>';
  }
  const savingsLink=plannerSectionElement('overviewSavingsLink');if(savingsLink)savingsLink.textContent='Все накопления ›';
}
function initPlannerSections(){
  const app=document.querySelector('.app');
  const planning=document.createElement('section');planning.id='planning';planning.className='view';planning.setAttribute('aria-labelledby','planningTitle');
  planning.innerHTML='<div class="dashboard-heading"><div><h1 id="planningTitle">Кабинет</h1><p class="small">Ежедневные дела и планы на месяц</p></div></div><div class="planning-tabs" role="tablist" aria-label="Период планирования"><button class="btn secondary active" type="button" role="tab" aria-selected="true" data-planning-mode="week">Неделя</button><button class="btn secondary" type="button" role="tab" aria-selected="false" data-planning-mode="month">Месяц</button></div><div id="planningPanels"></div>';
  const slot=planning.querySelector('#planningPanels');
  for(const id of ['week','month']){const panel=plannerSectionElement(id);panel.classList.remove('view','active');panel.classList.add('planning-panel');panel.setAttribute('role','tabpanel');slot.append(panel);}
  app.append(planning);
  for(const [id,title,subtitle]of [['work','Работа','Рабочие задачи, материалы и планы'],['personal','Личное','Личные планы, заметки и идеи'],['other','Прочее','Свободное место для всего, что хочется сохранить']]){
    const page=document.createElement('section');page.id=id;page.className='view';
    page.append(workspaceHeading(title,subtitle));
    if(id!=='other'){const card=document.createElement('article');card.className='card';card.innerHTML='<h2>'+(id==='work'?'По работе':'Личные занятия')+'</h2><div id="'+(id==='work'?'workSummary':'personalSummary')+'"></div>';page.append(card);}
    app.append(page);
  }
  plannerSectionElement('treasury').querySelector('.workspace-heading h1').textContent='Финансы';
  plannerSectionElement('projects').querySelector('h1').textContent='Проект';
  const summary=document.createElement('article');summary.className='card cabinet-card';summary.dataset.cabinetBlock='sections';summary.innerHTML='<h2>Все разделы</h2><div id="allSectionsSummary" class="planner-section-summaries"></div>';
  plannerSectionElement('cabinetBlocks').append(summary);
  cabinetBlockLabels.sections='Сводка всех разделов';
  const previousOpen=openPlannerView;
  openPlannerView=function(view){
    let target=view;
    if(['week','month','goals','mandatory','habits','cabinet'].includes(view)){plannerCabinetMode=['month','habits'].includes(view)?'month':'week';target='planning';}
    previousOpen(target);if(target==='planning')renderPlannerCabinet();
  };
  const previousRender=renderWorkspace;
  renderWorkspace=function(){previousRender();renderPlannerSections();};
  planning.querySelector('.planning-tabs').onclick=event=>{const button=event.target.closest('[data-planning-mode]');if(!button)return;plannerCabinetMode=button.dataset.planningMode;renderPlannerCabinet();};
  document.addEventListener('planner:builder-change',renderPlannerSectionSummaries);
  renderPlannerCabinet();renderPlannerSections();
}
