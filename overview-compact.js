/* Magic Planner build: 60 */
/* Compact overview decorates source previews without changing records or preferences. */
(function(root){
  'use strict';
  let ready=false,rendering=false,queued=false,observer=null,calendarToken='',repacks=0,layoutOwner=null,layoutSnapshot=null,batchDepth=0,batchFocus=null;
  const nativeCards=new Map();
  const nativeRegions={priorities:'plannerOverviewPriorities',moment:'plannerOverviewTime',today:'plannerOverviewToday',yearGoals:'plannerOverviewGoals',savings:'plannerOverviewSavings',helper:'plannerOverviewHelper'};
  const get=id=>document.getElementById(id),contexts=new WeakMap(),gestures=new WeakMap();
  const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()});
  const current=context=>!context||context.state===state&&context.scope===scope();
  function navigate(section,target){
    if(root.PlannerSpaces?.open)return root.PlannerSpaces.open(section,target);
    openPlannerView(section);if(target)get(target)?.scrollIntoView?.({behavior:'smooth',block:'start'});
  }
  function finance(target){
    if(root.PlannerFinanceWorkspace?.open)return root.PlannerFinanceWorkspace.open(target);
    return navigate('treasury',({budget:'treasury-budget',salary:'treasury-income',savings:'unifiedSavingsHost',credit:'treasury-credit',ofz:'treasury-ofz',helper:'salaryPaymentHelper'})[target]);
  }
  function actionFor(button){
    if(button.id==='cabinetDebtOpen')return {finance:'credit'};
    if(button.dataset.dashboardEvent)return {section:'work',target:'plannerScheduleHost',event:button.dataset.dashboardEvent};
    if(button.hasAttribute('data-dashboard-work'))return {section:'work',target:'plannerScheduleHost'};
    const window=button.dataset.overviewWindow,source=button.dataset.cabinetTarget;
    if((window==='helper'||source==='helper')&&(button.closest('#overview')||button.closest('#overviewLegacySources')))return {floating:'helper'};
    if(window==='goals'||source==='goals')return {section:'self',target:'goals'};
    if(source==='month-goals')return {section:'self',target:'monthlyGoalBox'};
    if(window==='development'||source==='body')return {section:'development'};
    if(source==='habits'||button.dataset.compactNavigate==='habits')return {section:'development',target:'habits'};
    if(window==='cabinet'||['week','month','cabinet'].includes(source)||button.hasAttribute('data-cabinet-move')||button.hasAttribute('data-workspace-today')||button.hasAttribute('data-workspace-rollover'))return {section:'personal',target:'planning'};
    const financial=({savings:'savings',helper:'helper'})[window]||({savings52:'savings',funds:'savings',salary:'salary',expenses:'budget',overview:'budget',credit:'credit',ofz:'ofz',helper:'helper','salary-window':'salary','utilities-window':'budget'})[source];
    if(financial)return {finance:financial};
    return null;
  }
  function route(button){
    const action=actionFor(button);if(!action)return false;
    const context=gestures.get(button)||contexts.get(button);gestures.delete(button);
    if(!current(context)){if(typeof toast==='function')toast('Аккаунт изменился. Открой раздел заново.');return true;}
    if(action.floating){button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','overviewWindow-'+action.floating);root.OverviewFloatingWindows?.open(action.floating);}
    else if(action.finance)finance(action.finance);
    else {
      navigate(action.section,action.target);
      if(action.event&&typeof scheduleCurrentEntry==='function'&&typeof scheduleNavigate==='function'){
        const entry=scheduleCurrentEntry(action.event);if(entry)scheduleNavigate(entry.date);
      }
    }
    return true;
  }
  function readonlyChecks(host){
    host.querySelectorAll('input[type="checkbox"]').forEach(input=>{
      if(input.closest('#petCareToday'))return;
      const status=document.createElement('span');status.className='overview-readonly-check';status.textContent=input.checked?'✓':'○';status.setAttribute('role','img');status.setAttribute('aria-label',input.checked?'Выполнено':'Не выполнено');status.title=input.checked?'Выполнено':'Не выполнено';input.onchange=null;input.onclick=null;input.disabled=true;input.replaceWith(status);
    });
  }
  function calendarData(now=new Date()){
    const instant=new Date(now);if(!Number.isFinite(instant.getTime()))throw new Error('Некорректная дата календаря.');
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(instant),part=name=>parts.find(item=>item.type===name).value;
    const year=Number(part('year')),month=Number(part('month')),day=Number(part('day')),first=new Date(Date.UTC(year,month-1,1)),offset=(first.getUTCDay()+6)%7,total=new Date(Date.UTC(year,month,0)).getUTCDate();
    const heading=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(first);
    return {year,month,day,date:part('year')+'-'+part('month')+'-'+part('day'),heading,offset,total,cells:Array.from({length:Math.ceil((offset+total)/7)*7},(_,i)=>i>=offset&&i<offset+total?i-offset+1:null)};
  }
  function renderCalendar(now=new Date()){
    const card=get('plannerOverviewCalendar');if(!card)return;
    const data=calendarData(now);if(calendarToken===data.date&&card.childElementCount)return;calendarToken=data.date;
    card.replaceChildren();const heading=document.createElement('h2');heading.id='plannerOverviewCalendarTitle';heading.textContent=data.heading;card.append(heading);card.dataset.calendarDate=data.date;
    const table=document.createElement('table');table.className='overview-month-calendar';table.setAttribute('aria-labelledby',heading.id);
    const head=document.createElement('thead'),header=document.createElement('tr');for(const day of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']){const th=document.createElement('th');th.scope='col';th.textContent=day;header.append(th);}head.append(header);table.append(head);
    const body=document.createElement('tbody');for(let i=0;i<data.cells.length;i+=7){const row=document.createElement('tr');for(const day of data.cells.slice(i,i+7)){const cell=document.createElement('td');if(day===null)cell.setAttribute('aria-hidden','true');else {const time=document.createElement('time'),date=String(data.year).padStart(4,'0')+'-'+String(data.month).padStart(2,'0')+'-'+String(day).padStart(2,'0');time.dateTime=date;time.textContent=String(day);cell.dataset.calendarDay=date;if(day===data.day){cell.classList.add('is-today');time.setAttribute('aria-current','date');}const open=document.createElement('button');open.type='button';open.className='overview-calendar-day';
        open.setAttribute('aria-label','Расписание на '+date.split('-').reverse().join('.'));
        open.title='Открыть этот день в расписании';
        open.append(time);cell.append(open);
        open.onclick=()=>{navigate('work','plannerScheduleHost');scheduleNavigate(date);};}row.append(cell);}body.append(row);}table.append(body);card.append(table);
  }
  function scaffold(host){
    let layout=get('plannerOverviewGrid');if(layout)return layout;
    layout=document.createElement('div');layout.id='plannerOverviewGrid';layout.className='overview-exact-grid';
    const region=(id,className='')=>{const node=document.createElement('div');node.id=id;node.className='overview-region '+className;return node;};
    const main=region('plannerOverviewMain','overview-exact-stack'),workspace=region('plannerOverviewWorkspace'),focus=region('plannerOverviewFocusPair','overview-exact-stack');
    focus.append(region('plannerOverviewWeekFocus'),region('plannerOverviewTimer'));workspace.append(region('plannerOverviewToday'),focus);main.append(region('plannerOverviewPriorities'),workspace);
    const side=region('plannerOverviewSide','overview-exact-stack'),sideBody=region('plannerOverviewSideBody','overview-exact-stack'),tools=region('plannerOverviewTools');tools.append(region('plannerOverviewHelper'),region('plannerOverviewTime'));
    sideBody.append(tools,region('plannerOverviewGoals'),region('plannerOverviewSavings'));side.append(region('plannerOverviewCalendarSlot'),sideBody);
    layout.append(main,side,region('plannerOverviewHabits'));host.append(layout);
    const secondary=document.createElement('div');secondary.id='plannerOverviewSecondarySources';secondary.hidden=true;host.append(secondary);
    const calendar=document.createElement('article');calendar.id='plannerOverviewCalendar';calendar.className='card overview-calendar-card';get('plannerOverviewCalendarSlot').append(calendar);
    return layout;
  }
  function discover(host){
    const extensions=new Set(['plannerFocusTimer','plannerWeekFocus','plannerHabitsMonth'].map(sourceCard).filter(Boolean));
    for(const card of host.querySelectorAll('[data-cabinet-block]'))if(!extensions.has(card)&&!nativeCards.has(card.dataset.cabinetBlock))nativeCards.set(card.dataset.cabinetBlock,card);
  }
  function move(node,id){const target=get(id);if(node&&target&&node.parentElement!==target)target.append(node);}
  function sourceCard(id){const node=get(id);return node?.classList.contains('card')?node:node?.closest('.card')||node;}
  function pack(host){
    scaffold(host);discover(host);
    const hidden=new Set(Array.isArray(state.cabinetLayout?.hidden)?state.cabinetLayout.hidden:[]);
    for(const [key,card]of nativeCards){
      card.style.removeProperty('--overview-card-basis');card.hidden=hidden.has(key)||key==='nextEvent'||key==='habits';
      card.classList.toggle('overview-compact-main',key==='today');card.classList.toggle('overview-compact-clock',key==='moment');card.classList.toggle('overview-compact-priorities',key==='priorities');
      move(card,nativeRegions[key]||'plannerOverviewSecondarySources');readonlyChecks(card);
    }
    for(const [id,target]of [['plannerFocusTimer','plannerOverviewTimer'],['plannerWeekFocus','plannerOverviewWeekFocus'],['plannerHabitsMonth','plannerOverviewHabits']]){const card=sourceCard(id);if(card){card.hidden=false;move(card,target);}}
    for(const id of Object.values(nativeRegions)){const region=get(id);region.hidden=![...region.children].some(child=>!child.hidden);}
    get('plannerOverviewTools').hidden=![...get('plannerOverviewTools').children].some(child=>!child.hidden);
    get('plannerOverviewSideBody').hidden=![...get('plannerOverviewSideBody').children].some(child=>!child.hidden);
    renderCalendar();
  }
  function readonlyPreview(input){return !input.closest('#petCareToday')&&[...nativeCards.values()].some(card=>card.contains(input));}
  function beginBatch(){
    batchDepth++;if(batchDepth!==1)return;observer?.disconnect();
    const node=document.activeElement;batchFocus={node,owner:owner(),selection:node?.selectionStart!==undefined?{start:node.selectionStart,end:node.selectionEnd}:null};
    const host=get('cabinetBlocks');if(host){discover(host);for(const card of nativeCards.values())if(card.parentElement!==host)host.append(card);}
  }
  function endBatch(){
    batchDepth--;if(batchDepth!==0)return;const focused=batchFocus;batchFocus=null;
    try {render();if(focused&&current(focused.owner)&&focused.node?.isConnected&&document.activeElement!==focused.node){focused.node.focus?.({preventScroll:true});if(focused.selection&&typeof focused.node.setSelectionRange==='function')try{focused.node.setSelectionRange(focused.selection.start,focused.selection.end);}catch(error){}}}
    finally{observe();}
  }
  function batch(previous,args,receiver){
    beginBatch();try{return previous.apply(receiver,args);}finally{endBatch();}
  }
  function customizeVisibility(){
    const editable=new Set(Object.keys(nativeRegions)),opener=get('cabinetLayoutOpen'),save=get('cabinetLayoutSave'),dialog=get('cabinetLayoutDialog');if(!opener||!save||!dialog)return;
    document.body.dataset.overviewPresentation='exact';opener.title='Видимость блоков Обзора';opener.setAttribute('aria-label',opener.title);get('cabinetLayoutTitle').textContent='Блоки Обзора';
    const hint=dialog.querySelector(':scope > p.small');if(hint)hint.textContent='Выбери видимые блоки. Расположение Обзора закреплено.';
    get('cabinetLayoutReset').textContent='Показать все';
    opener.addEventListener('click',()=>{layoutOwner=owner();const hidden=new Set(state.cabinetLayout?.hidden||[]);for(const row of get('cabinetLayoutList').children){const key=row.dataset.layoutKey,input=row.querySelector('input');if(editable.has(key)&&input&&input.checked===hidden.has(key)){input.checked=!hidden.has(key);input.dispatchEvent(new Event('change',{bubbles:true}));}}});
    const previousNormalize=normalizedCabinetLayout;normalizedCabinetLayout=function(){const result=previousNormalize.apply(this,arguments);if(!layoutSnapshot||!arguments.length)return result;return {...layoutSnapshot,...result,order:Array.isArray(layoutSnapshot.order)?layoutSnapshot.order.slice():result.order,hidden:[...(layoutSnapshot.hidden||[]).filter(key=>!editable.has(key)),...result.hidden.filter(key=>editable.has(key))]};};
    const previousSave=save.onclick;save.onclick=function(event){if(!dialog.open||!current(layoutOwner)||!layoutOwner){if(typeof toast==='function')toast('Аккаунт изменился. Открой настройки Обзора заново.');return;}layoutSnapshot=JSON.parse(JSON.stringify(state.cabinetLayout||{}));try{return previousSave.call(this,event);}finally{layoutSnapshot=null;}};
  }
  function render(){
    if(!ready||rendering||batchDepth)return;rendering=true;observer?.disconnect();
    try{
      const overview=get('overview'),host=get('cabinetBlocks');if(!overview||!host)return;overview.classList.add('overview-compact');
      repacks++;pack(host);
      for(const button of overview.querySelectorAll('button')){
        if(button.closest('#plannerDashboardHabits')){button.dataset.compactNavigate='habits';if(button.textContent!=='Все привычки ›')button.textContent='Все привычки ›';}
        if(button.hasAttribute('data-cabinet-move')){if(button.textContent!=='К задачам ›')button.textContent='К задачам ›';button.setAttribute('aria-label','Открыть задачи');}
        if(button.hasAttribute('data-workspace-today')){if(button.textContent!=='Все задачи ›')button.textContent='Все задачи ›';}
        if(button.hasAttribute('data-workspace-rollover')){if(button.textContent!=='Открыть планы ›')button.textContent='Открыть планы ›';}
        const action=actionFor(button);if(action){contexts.set(button,owner());if(action.floating){button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','overviewWindow-'+action.floating);}else button.removeAttribute('aria-haspopup');}
      }
      const priority=get('monthPriorityGrid');if(priority)for(const card of priority.children){
        const edit=card.querySelector('[data-priority-edit]');if(!edit)continue;
        const empty=card.classList.contains('is-empty'),text=empty?'+ Добавить':'Изменить';if(edit.textContent!==text)edit.textContent=text;
        edit.setAttribute('aria-label',(empty?'Добавить':'Изменить')+' приоритет '+(Number(edit.dataset.priorityEdit)+1));
      }
    }finally{rendering=false;observe();}
  }
  function queue(){if(queued||!ready)return;queued=true;Promise.resolve().then(()=>{queued=false;render();});}
  function observe(){const host=get('cabinetBlocks');if(observer&&host&&!batchDepth&&!rendering)observer.observe(host,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});}
  function init(){
    if(ready||!get('overview')||!get('cabinetBlocks'))return;ready=true;
    const overview=get('overview');
    overview.addEventListener('pointerdown',event=>{const button=event.target.closest('button');if(button&&actionFor(button))gestures.set(button,contexts.get(button)||owner());},true);
    overview.addEventListener('keydown',event=>{if(!['Enter',' '].includes(event.key))return;const button=event.target.closest('button');if(button&&actionFor(button))gestures.set(button,contexts.get(button)||owner());},true);
    overview.addEventListener('click',event=>{const button=event.target.closest('button');if(!button||!actionFor(button))return;event.preventDefault();event.stopImmediatePropagation();route(button);},true);
    overview.addEventListener('change',event=>{if(event.target.matches('input[type="checkbox"]')&&readonlyPreview(event.target)){event.preventDefault();event.stopImmediatePropagation();render();}},true);
    const legacy=get('overviewLegacySources');
    if(legacy){
      const helperAlias=target=>target.closest('button[data-cabinet-target="helper"]');
      const bindLegacyHelpers=()=>{for(const button of legacy.querySelectorAll('button[data-cabinet-target="helper"]')){contexts.set(button,owner());button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','overviewWindow-helper');}};
      legacy.addEventListener('pointerdown',event=>{const button=helperAlias(event.target);if(button)gestures.set(button,contexts.get(button)||owner());},true);
      legacy.addEventListener('keydown',event=>{if(!['Enter',' '].includes(event.key))return;const button=helperAlias(event.target);if(button)gestures.set(button,contexts.get(button)||owner());},true);
      legacy.addEventListener('click',event=>{const button=helperAlias(event.target);if(!button)return;event.preventDefault();event.stopImmediatePropagation();if(!contexts.has(button))contexts.set(button,owner());route(button);},true);
      bindLegacyHelpers();document.addEventListener('planner:scope-change',bindLegacyHelpers);
    }
    observer=new MutationObserver(records=>{
      const independent='#plannerFocusTimer,#plannerWeekFocus,#plannerHabitsMonth,#plannerOverviewCalendar,#plannerClock,#plannerCalendarDate,#plannerTodaySchedule,#plannerAttention,#petCareToday';
      if(records.length&&records.every(record=>(record.target.nodeType===1?record.target:record.target.parentElement)?.closest(independent)))return;
      queue();
    });
    const previousLayout=renderCabinetLayout;renderCabinetLayout=function(){return batch(previousLayout,arguments,this);};
    for(const name of ['renderAll','refreshOpenCabinet','renderMonthPriorities','renderPlannerDashboard','renderOverviewFloatingWindows','renderWorkspace']){
      const previous=root[name];if(typeof previous!=='function')continue;root[name]=function(){return batch(previous,arguments,this);};
    }
    document.addEventListener('planner:scope-change',()=>{layoutOwner=null;render();});
    root.addEventListener('focus',()=>renderCalendar());document.addEventListener('visibilitychange',()=>{if(!document.hidden)renderCalendar();});
    customizeVisibility();
    render();
  }
  root.PlannerOverviewCompact={render,route,navigate,renderCalendar,calendarData,get repackCount(){return repacks;}};root.initPlannerOverviewCompact=init;
})(window);
