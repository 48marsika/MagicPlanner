/* Magic Planner build: 49 */
/* Account-owned dashboard preferences; all task/event views use existing records. */
(function(root){
  'use strict';
  const copy=value=>JSON.parse(JSON.stringify(value));
  const schedule=()=>typeof PlannerScheduleCore!=='undefined'?PlannerScheduleCore:require('./schedule.js');
  function dateParts(now=new Date()){
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
    const get=key=>parts.find(part=>part.type===key).value;
    return {date:get('year')+'-'+get('month')+'-'+get('day'),minute:Number(get('hour'))*60+Number(get('minute'))};
  }
  const after=(entry,point)=>entry.status==='scheduled'&&(entry.date>point.date||entry.date===point.date&&entry.startMinute+entry.durationMinutes>point.minute);
  function nextEvent(snapshot,now=new Date()){
    const core=schedule(),point=dateParts(now),candidates=[];
    for(const entry of snapshot.scheduleEntries||[]){
      if(entry.recurrence!=='weekly'){if(after(entry,point))candidates.push(copy(entry));continue;}
      const exceptions=Object.entries(entry.exceptions||{});
      for(const [anchor,override]of exceptions)if(override&&!override.deleted){const item=core.occurrence(entry,anchor);if(item&&after(item,point))candidates.push(item);}
      const diff=Math.max(0,Math.floor((Date.parse(point.date+'T12:00:00Z')-Date.parse(entry.date+'T12:00:00Z'))/86400000));
      let anchor=core.addDays(entry.date,Math.ceil(diff/7)*7);
      for(let attempt=0;attempt<=exceptions.length+2;attempt++){
        const item=core.occurrence(entry,anchor);
        if(item&&after(item,point)){candidates.push(item);if(!entry.exceptions?.[anchor]?.date)break;}
        try{anchor=core.addDays(anchor,7);}catch(error){break;}
      }
    }
    return candidates.sort((a,b)=>a.date.localeCompare(b.date)||a.startMinute-b.startMinute||a.id.localeCompare(b.id))[0]||null;
  }
  function dayEvents(snapshot,date){return schedule().project(snapshot.scheduleEntries||[],[date]);}
  function countdown(date,today){if(!date)return null;return Math.round((Date.parse(date+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000);}
  const Core={dateParts,nextEvent,dayEvents,countdown};root.PlannerDashboardCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;
  const defaults={today:'Сегодня',moment:'Мой день',nextEvent:'Ближайшее событие',countdown:'Обратный отсчёт',monthlyGoals:'Цели на текущий месяц',priorities:'Приоритет месяца',yearGoals:'Обзор целей',development:'Моё развитие',savings:'Готовность копилок',habits:'Привычки',helper:'Помощник по выплатам'};
  let initialized=false,rendering=false,queued=false,settingsContext=null,quickContext=null,lastDay='',lastMinute='';
  const get=id=>document.getElementById(id),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()}),current=value=>value&&value.state===state&&value.scope===scope();
  const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const preferences=()=>state.settings.overviewWidgets||{};
  function report(message){if(typeof toast==='function')toast(message);}
  function queue(){if(queued||!initialized)return;queued=true;setTimeout(()=>{queued=false;renderPlannerDashboard();},0);}
  function card(key,body){
    const node=document.createElement('article');node.className='card cabinet-card dashboard-widget';node.dataset.cabinetBlock=key;
    node.innerHTML='<div class="cabinet-card-heading"><h2>'+escape(defaults[key])+'</h2></div>'+body;get('cabinetBlocks').append(node);return node;
  }
  function openEvent(id){
    const entry=scheduleCurrentEntry(id);if(!entry){report('Событие уже удалено.');return;}
    openPlannerView('work');plannerScheduleDate=entry.date;renderPlannerSchedule();openPlannerScheduleEntry(id);
  }
  function hideLegacyBanner(){
    const hero=get('plannerBanner')||document.querySelector('.hero');if(!hero)return;
    hero.id='plannerBanner';hero.hidden=true;hero.setAttribute('aria-hidden','true');
    hero.classList.remove('planner-compact-banner');hero.removeAttribute('data-cozy-banner');
  }
  function titles(){
    for(const [key,fallback]of Object.entries(defaults)){
      const title=preferences().titles?.[key]||fallback,heading=get('cabinetBlocks').querySelector('[data-cabinet-block="'+key+'"] h2');
      if(heading)heading.textContent=title;cabinetBlockLabels[key]=title;
    }
  }
  function renderClock(){
    if(!get('plannerClock'))return;const now=new Date(),point=dateParts(now);
    get('plannerClock').textContent=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(now);
    get('plannerCalendarDate').textContent=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now);
    const minute=point.date+':'+point.minute;
    if(lastDay&&lastDay!==point.date||lastMinute&&lastMinute!==minute){lastDay=point.date;lastMinute=minute;queue();}else{lastDay=point.date;lastMinute=minute;}
  }
  function renderNext(){
    const item=nextEvent(state),host=get('plannerNextEvent');host.replaceChildren();
    if(!item){host.innerHTML='<p class="small">Ближайших событий пока нет.</p><button class="cabinet-link" type="button" data-dashboard-work>Открыть расписание ›</button>';return;}
    const point=dateParts(),when=item.date===point.date?'Сегодня':new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(item.date+'T12:00:00Z'));
    host.innerHTML='<p class="dashboard-event-time">'+escape(when)+' · '+schedule().time(item.startMinute)+'–'+schedule().time(item.startMinute+item.durationMinutes)+'</p><strong class="dashboard-event-title">'+escape(item.title)+'</strong><p class="small">'+(item.kind==='work'?'Урок':'Личное событие')+'</p><button class="btn secondary" type="button" data-dashboard-event="'+escape(item.id)+'">Открыть событие</button>';
  }
  function renderCountdown(){
    const data=preferences().countdown,host=get('plannerCountdown'),days=data?countdown(data.date,dateParts().date):null;
    host.innerHTML=data?'<strong class="dashboard-countdown-number">'+(days===0?'Сегодня':days>0?days:'Дата прошла')+'</strong><p>'+escape(data.title)+'</p><p class="small">'+(days>0?'Дней до '+data.date:days<0?'Дней назад: '+Math.abs(days):data.date)+'</p><button class="cabinet-link" type="button" data-dashboard-settings>Изменить отсчёт ›</button>':'<p class="small">Выбери важную дату и название.</p><button class="btn secondary" type="button" data-dashboard-settings>Настроить отсчёт</button>';
  }
  function renderDay(){
    const today=dateParts().date,events=dayEvents(state,today),host=get('plannerDayEvents');
    host.innerHTML='<h3>События дня</h3>'+(events.length?'<ol class="dashboard-day-events">'+events.map(item=>'<li class="dashboard-day-event" data-status="'+escape(item.status)+'"><time>'+schedule().time(item.startMinute)+'</time><button type="button" class="cabinet-link" data-dashboard-event="'+escape(item.id)+'">'+escape(item.title)+'</button><span class="small">'+({scheduled:'В планах',done:'Готово',cancelled:'Отменено'}[item.status])+'</span></li>').join('')+'</ol>':'<p class="small">Сегодня свободно от событий.</p>');
    const pending=(state.scheduledWeekTasks||[]).filter(item=>item.date===today&&String(item.task?.text||'').trim());
    const extras=get('plannerDayPending');extras.replaceChildren();
    for(const item of pending){const label=document.createElement('label');label.className='dashboard-pending-task';const input=document.createElement('input');input.type='checkbox';input.checked=!!item.task.done;const context=owner(),before=JSON.stringify(item.task);input.onchange=()=>{if(!current(context)||!state.scheduledWeekTasks.includes(item)||JSON.stringify(item.task)!==before){queue();return;}item.task.done=input.checked;save();};label.append(input,document.createTextNode(item.task.text));extras.append(label);}
  }
  function renderHabits(){
    const host=get('plannerDashboardHabits'),today=dateParts().date,parts=today.split('-').map(Number),key=habitKey(parts[0],parts[1]-1,parts[2]);host.replaceChildren();
    for(const habit of state.habits||[]){
      const label=document.createElement('label');label.className='dashboard-habit';const input=document.createElement('input');input.type='checkbox';input.checked=!!habit.checks?.[key];input.disabled=!!root.PlannerFocusHabitsCore&&!root.PlannerFocusHabitsCore.planned(habit,key)&&!input.checked;input.setAttribute('aria-label','Выполнено сегодня: '+habit.name);const context=owner(),before=!!habit.checks?.[key];
      input.onchange=()=>{if(input.disabled||!current(context)||!state.habits.includes(habit)||!!habit.checks?.[key]!==before){queue();return;}habit.checks||={};habit.checks[key]=input.checked;if(input.checked&&habit.skips)delete habit.skips[key];save();renderHabits();};label.append(input,document.createTextNode(habit.name));host.append(label);
    }
    const button=document.createElement('button');button.type='button';button.className='cabinet-link';button.textContent='Изменить привычки ›';button.onclick=()=>openCabinetShortcut('habits');host.append(button);
  }
  function addQuickTask(event){
    event.preventDefault();const form=event.currentTarget;if(!current(quickContext)){form.reset();report('Аккаунт изменился. Введи задачу ещё раз.');quickContext=owner();return;}
    const text=form.elements.task.value.trim();if(!text||text.length>1000)return;
    const context=todayWeekContext(),task={id:crypto.randomUUID(),text,done:false};
    if(form.elements.destination.value==='inbox')addInboxTask(text);
    else if(context.isCurrent)appendMovedTask(context.day,task);
    else state.scheduledWeekTasks.push({id:crypto.randomUUID(),date:context.date,task});
    form.elements.task.value='';save();renderAll();form.elements.task.focus();report('Задача добавлена');
  }
  function showSettings(){
    const form=get('plannerDashboardSettingsForm'),prefs=preferences();settingsContext={...owner(),before:JSON.stringify(prefs)};
    for(const [key,label]of Object.entries(defaults))form.elements['title-'+key].value=prefs.titles?.[key]||label;
    form.elements.countdownTitle.value=prefs.countdown?.title||'';form.elements.countdownDate.value=prefs.countdown?.date||'';get('plannerDashboardSettingsError').textContent='';get('plannerDashboardSettings').showModal();
  }
  function saveSettings(event){
    event.preventDefault();const form=event.currentTarget;
    if(!current(settingsContext)||settingsContext.before!==JSON.stringify(preferences())){get('plannerDashboardSettingsError').textContent='Данные изменились. Закрой настройки и открой снова.';return;}
    const names={};for(const [key,label]of Object.entries(defaults)){const value=form.elements['title-'+key].value.trim();if(!value||value.length>120)return;if(value!==label)names[key]=value;}
    const date=form.elements.countdownDate.value,title=form.elements.countdownTitle.value.trim();
    if(date&&(!schedule().validDate(date)||!title||title.length>120)){get('plannerDashboardSettingsError').textContent='Укажи название и существующую дату отсчёта.';return;}
    const next={...preferences(),titles:names,countdown:date?{title,date}:null};state.settings.overviewWidgets=next;save();get('plannerDashboardSettings').close();renderPlannerDashboard();
  }
  function renderPlannerDashboard(){
    if(!initialized||rendering)return;rendering=true;
    try{hideLegacyBanner();titles();renderClock();renderNext();renderCountdown();renderDay();renderHabits();renderCabinetLayout();}
    finally{rendering=false;}
  }
  function initPlannerDashboard(){
    if(initialized)return;initialized=true;
    const host=get('plannerScheduleHost');if(host){delete host.dataset.cabinetBlock;host.hidden=false;get('work').append(host);}
    card('moment','<time id="plannerClock" class="dashboard-clock" aria-label="Время в Москве"></time><p id="plannerCalendarDate" class="dashboard-calendar-date"></p><p class="small">Москва · UTC+3</p>');
    card('nextEvent','<div id="plannerNextEvent"></div>');card('countdown','<div id="plannerCountdown"></div>');card('habits','<div id="plannerDashboardHabits"></div>');
    const today=get('cabinetBlocks').querySelector('[data-cabinet-block="today"]');
    const quick=document.createElement('form');quick.id='plannerQuickTask';quick.className='dashboard-quick-task';quick.innerHTML='<label class="sr-only" for="plannerQuickTaskInput">Новая задача</label><input id="plannerQuickTaskInput" name="task" maxlength="1000" required placeholder="Что нужно сделать?"><label class="sr-only" for="plannerQuickTaskDestination">Когда</label><select id="plannerQuickTaskDestination" name="destination"><option value="today">Сегодня</option><option value="inbox">Во входящие</option></select><button class="btn" type="submit" aria-label="Добавить задачу">+</button>';today.insertBefore(quick,today.querySelector('#cabinetToday'));
    const pending=document.createElement('div');pending.id='plannerDayPending';const events=document.createElement('div');events.id='plannerDayEvents';today.append(pending,events);
    quickContext=owner();quick.onsubmit=addQuickTask;quick.addEventListener('focusin',()=>{quickContext=owner();});
    const dialog=document.createElement('dialog');dialog.id='plannerDashboardSettings';dialog.className='week-dialog dashboard-settings-dialog';dialog.innerHTML='<form id="plannerDashboardSettingsForm"><div class="row-between"><h2>Виджеты Обзора</h2><button class="btn ghost" type="button" data-dashboard-close aria-label="Закрыть">×</button></div><p class="small">Порядок и видимость — в «Настроить Обзор». Здесь можно изменить названия и важную дату.</p><div class="dashboard-title-inputs">'+Object.entries(defaults).map(([key,label])=>'<label>'+escape(label)+'<input name="title-'+key+'" maxlength="120" required></label>').join('')+'</div><h3>Обратный отсчёт</h3><label>Название даты<input name="countdownTitle" maxlength="120" placeholder="Например, начало отпуска"></label><label>Дата<input name="countdownDate" type="date" min="1900-01-01" max="9998-12-31"></label><p class="small">Пустая дата отключает отсчёт.</p><p id="plannerDashboardSettingsError" class="small" role="status"></p><button class="btn" type="submit">Сохранить</button></form>';document.body.append(dialog);get('plannerDashboardSettingsForm').onsubmit=saveSettings;dialog.querySelector('[data-dashboard-close]').onclick=()=>dialog.close();
    const weekReport=document.createElement('button');weekReport.type='button';weekReport.className='btn ghost';weekReport.textContent='Итоги недели';weekReport.id='plannerOpenWeekReport';weekReport.onclick=()=>workspaceGoTo('plannerWorkloadHost');get('work').querySelector('.builder-section-toolbar').append(weekReport);
    const toolbar=get('overview').querySelector('.builder-section-toolbar'),button=document.createElement('button');button.type='button';button.className='btn ghost';button.textContent='Виджеты';button.dataset.dashboardSettings='';toolbar.append(button);
    document.addEventListener('click',event=>{const target=event.target.closest('button');if(!target)return;if(target.hasAttribute('data-dashboard-settings'))showSettings();if(target.hasAttribute('data-dashboard-work'))openPlannerView('work');if(target.hasAttribute('data-dashboard-event'))openEvent(target.dataset.dashboardEvent);});
    const previousRender=renderAll,previousRefresh=refreshOpenCabinet,previousSave=save,previousSettings=applySettings;
    renderAll=function(){const result=previousRender.apply(this,arguments);renderPlannerDashboard();return result;};refreshOpenCabinet=function(){const result=previousRefresh.apply(this,arguments);renderPlannerDashboard();return result;};
    save=function(){const result=previousSave.apply(this,arguments);queue();return result;};applySettings=function(){const result=previousSettings.apply(this,arguments);hideLegacyBanner();return result;};
    document.addEventListener('planner:scope-change',()=>{quick.reset();quickContext=null;if(dialog.open)dialog.close();settingsContext=null;queue();});
    root.addEventListener('focus',queue);setInterval(()=>{if(!document.hidden&&document.body.dataset.view==='overview')renderClock();},1000);renderPlannerDashboard();
  }
  root.initPlannerDashboard=initPlannerDashboard;root.renderPlannerDashboard=renderPlannerDashboard;
})(typeof globalThis!=='undefined'?globalThis:this);
