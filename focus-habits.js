/* Magic Planner build: 38 */
(function(root){
  'use strict';
  const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
  const defaults={minutes:25,sound:'bell',volume:50};
  function dateInfo(now=new Date()){
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
    const date=parts.year+'-'+parts.month+'-'+parts.day,month=date.slice(0,7),days=new Date(Date.UTC(+parts.year,+parts.month,0)).getUTCDate(),monday=new Date(date+'T12:00:00Z');monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
    return {date,month,days,week:monday.toISOString().slice(0,10)};
  }
  function validDate(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<'1900-01-01'||v>'9998-12-31')return false;const d=new Date(v+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
  function validateSettings(value){if(value===undefined)return; if(!plain(value)||!Number.isInteger(value.minutes)||value.minutes<1||value.minutes>240||!['bell','soft','chime','none'].includes(value.sound)||!Number.isInteger(value.volume)||value.volume<0||value.volume>100)throw new Error('Проверь длительность, звук и громкость таймера.');}
  function validateFocus(value){if(value===undefined)return;if(!plain(value)||Object.keys(value).length>1040)throw new Error('Некорректный фокус недели.');for(const [date,text]of Object.entries(value))if(!validDate(date)||new Date(date+'T12:00:00Z').getUTCDay()!==1||typeof text!=='string'||text.length>1000)throw new Error('Проверь неделю и её фокус.');}
  function remaining(timer,now){return Math.max(0,timer.running?timer.deadline-now:timer.remaining);}
  function clock(ms){const seconds=Math.ceil(Math.max(0,ms)/1000);return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
  function monthCount(habit,month,days){let n=0;for(let day=1;day<=days;day++)if(habit?.checks?.[month+'-'+String(day).padStart(2,'0')])n++;return n;}
  const Core={defaults,dateInfo,validDate,validateSettings,validateFocus,remaining,clock,monthCount};root.PlannerFocusHabitsCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;
  let ready=false,queued=false,rendering=false,habitsRendering=false,habitsToken='',habitsOwner=null,focusDraft=null,configDraft=null,monthMode='',lastDate='',audio=null,audioAllowed=false,runtime=null;
  const habitOwners=new WeakMap();
  const get=id=>document.getElementById(id),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local',owner=()=>({state,scope:scope()}),current=o=>o&&o.state===state&&o.scope===scope();
  const preferences=()=>({...defaults,...state.settings.focusTimer});
  const storageKey=()=> 'magic-planner:focus:v1:'+scope();
  function storeTimer(){try{sessionStorage.setItem(storageKey(),JSON.stringify(runtime));}catch(e){}}
  function restoreTimer(){
    const duration=preferences().minutes*60000;runtime={duration,remaining:duration,running:false,deadline:0,finished:false};
    try{const saved=JSON.parse(sessionStorage.getItem(storageKey())||'null');if(saved&&['duration','remaining','deadline'].every(k=>typeof saved[k]==='number'&&Number.isFinite(saved[k])&&saved[k]>=0)&&saved.duration>=60000&&saved.duration<=14400000&&saved.remaining<=saved.duration&&saved.deadline<=Date.now()+saved.duration+1000&&typeof saved.running==='boolean'){runtime=saved;if(runtime.running&&runtime.deadline<=Date.now()){runtime.running=false;runtime.remaining=0;runtime.finished=true;}}}catch(e){}
  }
  function prepareAudio(){
    try{const Audio=root.AudioContext||root.webkitAudioContext;if(!Audio)return false;audio||=new Audio();audioAllowed=true;audio.resume?.().catch(()=>{});return true;}catch(e){return false;}
  }
  function sound(config=preferences()){
    if(config.sound==='none'||config.volume===0)return true;if(!audioAllowed||!audio)return false;
    try{const tones=config.sound==='soft'?[440,554]:config.sound==='chime'?[523,659,784]:[880,660,880];tones.forEach((hz,index)=>{const start=audio.currentTime+index*.32,osc=audio.createOscillator(),gain=audio.createGain();osc.type=config.sound==='bell'?'sine':'triangle';osc.frequency.setValueAtTime(hz,start);gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(config.volume/100*.25,start+.025);gain.gain.exponentialRampToValueAtTime(.001,start+.28);osc.connect(gain);gain.connect(audio.destination);osc.start(start);osc.stop(start+.3);});return true;}catch(e){return false;}
  }
  function tick(now=Date.now()){
    if(!ready||!runtime)return;const value=remaining(runtime,now),formatted=clock(value);if(get('plannerFocusCountdown').textContent!==formatted)get('plannerFocusCountdown').textContent=formatted;get('plannerFocusProgress').value=runtime.duration?1-value/runtime.duration:0;
    if(runtime.running&&value===0){runtime.running=false;runtime.remaining=0;runtime.finished=true;storeTimer();get('plannerFocusStatus').textContent=sound()?'Время фокуса завершено. Можно отдохнуть.':'Время завершено. Нажми «Проверить звук», чтобы включить звучание.';get('plannerFocusTimer').dataset.finished='true';}
    get('plannerFocusStart').textContent=runtime.running?'Пауза':runtime.remaining===0?'Начать заново':'Старт';get('plannerFocusStart').setAttribute('aria-label',runtime.running?'Приостановить таймер':'Запустить таймер');
    const info=dateInfo();if(lastDate!==info.date){lastDate=info.date;renderHabitsMonth();renderWeekFocus();root.PlannerOverviewCompact?.renderCalendar?.();}
  }
  function startPause(){
    prepareAudio();if(runtime.running){runtime.remaining=remaining(runtime,Date.now());runtime.running=false;get('plannerFocusStatus').textContent='Таймер на паузе';}else{if(runtime.remaining<=0){runtime.duration=preferences().minutes*60000;runtime.remaining=runtime.duration;}runtime.deadline=Date.now()+runtime.remaining;runtime.running=true;runtime.finished=false;get('plannerFocusStatus').textContent='Фокус включён';delete get('plannerFocusTimer').dataset.finished;}storeTimer();tick();
  }
  function reset(){runtime={duration:preferences().minutes*60000,remaining:preferences().minutes*60000,running:false,deadline:0,finished:false};storeTimer();get('plannerFocusStatus').textContent='';delete get('plannerFocusTimer').dataset.finished;tick();}
  function readConfig(){const form=get('plannerFocusSettings');return {minutes:Number(form.elements.minutes.value),sound:form.elements.sound.value,volume:Number(form.elements.volume.value)};}
  function saveConfig(event){event.preventDefault();try{const next=readConfig();validateSettings(next);if(!current(configDraft)||JSON.stringify(state.settings.focusTimer??null)!==configDraft.before)throw new Error('Настройки изменились. Открой таймер заново.');state.settings.focusTimer=next;save();configDraft={...owner(),before:JSON.stringify(next)};if(!runtime.running)reset();get('plannerFocusStatus').textContent='Настройки сохранены';}catch(e){get('plannerFocusStatus').textContent=e.message;}}
  function configure(){const p=preferences(),form=get('plannerFocusSettings');if(form.contains(document.activeElement)&&current(configDraft))return;form.elements.minutes.value=p.minutes;form.elements.sound.value=p.sound;form.elements.volume.value=p.volume;configDraft={...owner(),before:JSON.stringify(state.settings.focusTimer??null)};}
  function renderWeekFocus(){
    const info=dateInfo(),form=get('plannerWeekFocusForm');get('plannerWeekFocusLabel').textContent='Неделя '+info.week.split('-').reverse().join('.');
    if(form.contains(document.activeElement)&&current(focusDraft))return;form.elements.focus.value=state.weeklyFocus?.[info.week]||'';focusDraft={...owner(),week:info.week,before:state.weeklyFocus?.[info.week]??null};
  }
  function saveFocus(event){event.preventDefault();try{const c=focusDraft,text=get('plannerWeekFocusForm').elements.focus.value.trim();if(!current(c)||c.week!==dateInfo().week||(state.weeklyFocus?.[c.week]??null)!==c.before)throw new Error('Неделя или запись изменилась. Открой фокус заново.');if(text.length>1000)throw new Error('Не более 1000 символов.');if((text||null)===c.before){get('plannerWeekFocusMessage').textContent='Без изменений';return;}state.weeklyFocus={...(state.weeklyFocus||{})};if(text)state.weeklyFocus[c.week]=text;else delete state.weeklyFocus[c.week];save();focusDraft={...owner(),week:c.week,before:text||null};get('plannerWeekFocusMessage').textContent='Сохранено';}catch(e){get('plannerWeekFocusMessage').textContent=e.message;}}
  function monthInfo(){const current=dateInfo(),month=monthMode||current.month;const [y,m]=month.split('-').map(Number);return {...current,month,days:new Date(Date.UTC(y,m,0)).getUTCDate()};}
  function habitChange(index,record,key,value,before,observed){
    if(!current(observed)||state.habits[index]!==record||(record.checks?.[key]??false)!==before)throw new Error('Привычка изменилась. Обнови таблицу.');
    record.checks={...(record.checks||{}),[key]:value};get('plannerHabitsMessage').textContent='';save();renderHabits();renderHabitsMonth();
  }
  function renderHabitsMonth(){
    if(habitsRendering)return;habitsRendering=true;try{return drawHabitsMonth();}finally{habitsRendering=false;}
  }
  function drawHabitsMonth(){
    const card=get('plannerHabitsMonth');if(!card)return;
    const info=monthInfo(),token=JSON.stringify({scope:scope(),habits:state.habits,month:info.month,date:info.date});if(token===habitsToken&&current(habitsOwner))return;
    const focused=document.activeElement;if(card.contains(focused)&&focused.matches('[data-month-habit-name]')&&focused.dataset.dirty==='true'&&current(habitOwners.get(focused)))return;
    const restoreFocus=focused?.hasAttribute('data-habit-date')?'[data-month-habit="'+focused.dataset.monthHabit+'"][data-habit-date="'+focused.dataset.habitDate+'"]':focused?.hasAttribute('data-month-habit-name')?'[data-month-habit-name="'+focused.dataset.monthHabitName+'"]':null;
    const header=get('plannerHabitsMonthHead'),rows=get('plannerHabitsMonthRows');get('plannerHabitsMonthPicker').value=info.month;get('plannerHabitsMonthTitle').textContent=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(info.month+'-01T12:00:00Z'));
    header.replaceChildren();const tr=document.createElement('tr'),name=document.createElement('th');name.scope='col';name.textContent='Название';tr.append(name);
    for(let d=1;d<=info.days;d++){const th=document.createElement('th');th.scope='col';th.textContent=String(d);if(info.date===info.month+'-'+String(d).padStart(2,'0'))th.className='is-today';tr.append(th);}const ready=document.createElement('th');ready.scope='col';ready.textContent='Готовность';tr.append(ready);header.append(tr);rows.replaceChildren();
    for(const [index,habit]of (state.habits||[]).entries()){
      const observed=owner(),row=document.createElement('tr'),title=document.createElement('th');title.scope='row';
      const input=document.createElement('input');input.type='text';input.value=habit.name||'';input.maxLength=200;input.dataset.monthHabitName=String(index);input.setAttribute('aria-label','Название привычки '+(index+1));const originalName=habit.name;
      habitOwners.set(input,observed);input.oninput=()=>{input.dataset.dirty='true';};input.onchange=()=>{try{if(!current(observed)||state.habits[index]!==habit||habit.name!==originalName)throw new Error('Привычка изменилась. Открой её заново.');const text=input.value.trim();if(!text)throw new Error('Напиши название привычки.');habit.name=text;delete input.dataset.dirty;get('plannerHabitsMessage').textContent='';save();renderHabits();renderHabitsMonth();}catch(e){get('plannerHabitsMessage').textContent=e.message;}};input.onblur=()=>{delete input.dataset.dirty;habitsToken='';renderHabitsMonth();};
      const remove=document.createElement('button');remove.type='button';remove.className='btn ghost';remove.textContent='×';remove.setAttribute('aria-label','Удалить привычку: '+(habit.name||'без названия'));remove.onclick=()=>{if(!current(observed)||state.habits[index]!==habit)return;deleteWithUndo(state.habits,index,()=>{renderHabits();renderHabitsMonth();},'Привычка удалена');};title.append(input,remove);row.append(title);
      for(let d=1;d<=info.days;d++){
        const key=info.month+'-'+String(d).padStart(2,'0'),td=document.createElement('td'),check=document.createElement('input');check.type='checkbox';check.checked=!!habit.checks?.[key];check.dataset.habitDate=key;check.dataset.monthHabit=String(index);check.setAttribute('aria-label',(habit.name||'Привычка')+' · '+key);if(info.date===key)td.className='is-today';const before=habit.checks?.[key]??false;check.onchange=()=>{try{habitChange(index,habit,key,check.checked,before,observed);}catch(e){get('plannerHabitsMessage').textContent=e.message;renderHabitsMonth();}};td.append(check);row.append(td);
      }
      const cell=document.createElement('td'),done=monthCount(habit,info.month,info.days);cell.className='month-habit-readiness';cell.textContent=Math.round(done/info.days*100)+'%';const detail=document.createElement('small');detail.textContent=done+' / '+info.days;cell.append(detail);row.append(cell);rows.append(row);
    }
    get('plannerHabitsEmpty').hidden=!!state.habits?.length;
    habitsToken=token;habitsOwner=owner();
    if(restoreFocus)get('plannerHabitsMonthRows').querySelector(restoreFocus)?.focus({preventScroll:true});
  }
  function render(){if(!ready||rendering)return;rendering=true;try{configure();renderWeekFocus();renderHabitsMonth();tick();}finally{rendering=false;}}
  function queue(){if(queued)return;queued=true;setTimeout(()=>{queued=false;render();},0);}
  function init(){
    if(ready)return;
    const host=get('overview');
    const timer=document.createElement('article');timer.id='plannerFocusTimer';timer.className='card focus-timer';timer.innerHTML='<div class="row-between"><h2>Фокус-время</h2><button id="plannerFocusReset" class="btn ghost" type="button">Сбросить</button></div><output id="plannerFocusCountdown" class="focus-countdown" aria-label="Оставшееся время">25:00</output><progress id="plannerFocusProgress" max="1" value="0" aria-label="Прогресс фокуса"></progress><div class="focus-timer-actions"><button id="plannerFocusStart" class="btn" type="button">Старт</button><button id="plannerFocusTestSound" class="btn secondary" type="button">Проверить звук</button></div><details><summary>Настроить таймер</summary><form id="plannerFocusSettings"><label>Минуты<input name="minutes" type="number" min="1" max="240" step="1" required></label><label>Звук<select name="sound"><option value="bell">Колокольчик</option><option value="soft">Мягкий</option><option value="chime">Мелодия</option><option value="none">Без звука</option></select></label><label>Громкость<input name="volume" type="range" min="0" max="100" step="1"></label><button class="btn secondary" type="submit">Сохранить настройки</button></form></details><p id="plannerFocusStatus" class="small" role="status" aria-live="polite"></p>';
    const focus=document.createElement('article');focus.id='plannerWeekFocus';focus.className='card week-focus';focus.innerHTML='<div class="row-between"><h2>Фокус недели</h2><span id="plannerWeekFocusLabel" class="small"></span></div><form id="plannerWeekFocusForm"><label class="sr-only" for="plannerWeekFocusText">Главное на этой неделе</label><textarea id="plannerWeekFocusText" name="focus" maxlength="1000" rows="2" placeholder="Что главное на этой неделе?"></textarea><button class="btn secondary" type="submit">Сохранить фокус</button><span id="plannerWeekFocusMessage" class="small" role="status"></span></form>';
    const habits=document.createElement('article');habits.id='plannerHabitsMonth';habits.className='card month-habits';habits.innerHTML='<div class="row-between"><div><h2>Привычки</h2><p id="plannerHabitsMonthTitle" class="small"></p></div><div class="month-habit-tools"><input id="plannerHabitsMonthPicker" type="month" min="1900-01" max="9998-12" aria-label="Месяц привычек"><button id="plannerHabitsMonthCurrent" class="btn ghost" type="button">Текущий месяц</button><button id="plannerHabitsMonthAdd" class="btn secondary" type="button">+ Привычка</button></div></div><div class="month-habits-scroll" tabindex="0" role="region" aria-label="Привычки по дням месяца"><table><thead id="plannerHabitsMonthHead"></thead><tbody id="plannerHabitsMonthRows"></tbody></table></div><p id="plannerHabitsEmpty" class="small">Добавь первую привычку и отмечай дни.</p><p id="plannerHabitsMessage" class="small" role="status"></p>';
    host.append(timer,focus,habits);
    get('plannerFocusSettings').onsubmit=saveConfig;get('plannerFocusSettings').addEventListener('focusin',()=>{if(!current(configDraft))configure();});get('plannerFocusStart').onclick=startPause;get('plannerFocusReset').onclick=reset;get('plannerFocusTestSound').onclick=()=>{try{const config=readConfig();validateSettings(config);prepareAudio();get('plannerFocusStatus').textContent=sound(config)?'Звук включён':'Этот браузер не смог включить звук';}catch(e){get('plannerFocusStatus').textContent=e.message;}};
    get('plannerWeekFocusForm').onsubmit=saveFocus;get('plannerWeekFocusText').onfocus=()=>{if(!current(focusDraft))renderWeekFocus();};
    get('plannerHabitsMonthPicker').onchange=e=>{if(validDate(e.target.value+'-01')){monthMode=e.target.value;renderHabitsMonth();}else e.target.value=monthInfo().month;};get('plannerHabitsMonthCurrent').onclick=()=>{monthMode='';renderHabitsMonth();};get('plannerHabitsMonthAdd').onclick=()=>{get('addHabitBtn').click();renderHabitsMonth();const inputs=get('plannerHabitsMonthRows').querySelectorAll('[data-month-habit-name]');inputs[inputs.length-1]?.focus();};
    const previousRender=renderAll,previousRefresh=refreshOpenCabinet,previousSave=save;renderAll=function(){const result=previousRender.apply(this,arguments);render();return result;};refreshOpenCabinet=function(){const result=previousRefresh.apply(this,arguments);render();return result;};save=function(){const result=previousSave.apply(this,arguments);queue();return result;};
    document.addEventListener('planner:scope-change',()=>{runtime=null;audioAllowed=false;if(audio){audio.close?.().catch(()=>{});audio=null;}focusDraft=null;configDraft=null;monthMode='';get('plannerWeekFocusForm').reset();get('plannerFocusSettings').reset();get('plannerFocusStatus').textContent='';get('plannerWeekFocusMessage').textContent='';get('plannerHabitsMessage').textContent='';restoreTimer();queue();});
    ready=true;restoreTimer();render();setInterval(()=>tick(),250);root.addEventListener('focus',()=>{render();tick();});
  }
  root.initPlannerFocusHabits=init;root.PlannerFocusHabits={render,renderHabitsMonth,renderWeekFocus,tick,remaining:()=>remaining(runtime,Date.now())};
})(typeof globalThis!=='undefined'?globalThis:this);
