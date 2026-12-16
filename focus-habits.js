/* Magic Planner build: 65 */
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
  const focusLimit=50000;
  const validWeek=date=>validDate(date)&&new Date(date+'T12:00:00Z').getUTCDay()===1;
  function validateFocus(value,checks){
    for(const map of [value,checks]){
      if(map!==undefined&&(!plain(map)||Object.keys(map).length>1040||!Object.keys(map).every(validWeek)))throw new Error('Проверь неделю и её фокус.');
    }
    for(const text of Object.values(value||{})){
      if(typeof text!=='string'||text.length>focusLimit)throw new Error('Фокус недели может содержать до 50 000 символов.');
    }
    for(const entry of Object.values(checks||{})){
      if(!plain(entry)||typeof entry.stamp!=='string'||!/^\d{1,5}:[0-9a-f]{16}$/.test(entry.stamp)||
        !Array.isArray(entry.done)||entry.done.length>focusLimit||entry.done.some((i,n)=>!Number.isInteger(i)||i<0||i>=focusLimit||n>0&&i<=entry.done[n-1]))
        throw new Error('Проверь отметки фокуса недели.');
    }
  }
  // An older client can change weeklyFocus without updating the row indices.
  // Never apply them to a different text, even when the line count is the same.
  function focusStamp(text){
    let a=2166136261,b=5381;
    for(let i=0;i<text.length;i++){
      const code=text.charCodeAt(i);
      a=Math.imul(a^code,16777619);
      b=(Math.imul(b,33)^code);
    }
    const hex=n=>(n>>>0).toString(16).padStart(8,'0');
    return text.length+':'+hex(a)+hex(b);
  }
  function remaining(timer,now){return Math.max(0,timer.running?timer.deadline-now:timer.remaining);}
  function clock(ms){const seconds=Math.ceil(Math.max(0,ms)/1000);return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
  function monthCount(habit,month,days){let n=0;for(let day=1;day<=days;day++)if(habit?.checks?.[month+'-'+String(day).padStart(2,'0')])n++;return n;}
  function validateFrequency(value){
    if(value===undefined)return;
    if(!plain(value)||Object.keys(value).some(k=>!['mode','weekdays','times'].includes(k))||!['daily','weekdays','weekly'].includes(value.mode))throw new Error('Проверь периодичность привычки.');
    if(value.mode==='weekdays'){if(!Array.isArray(value.weekdays)||!value.weekdays.length||value.weekdays.length>7||new Set(value.weekdays).size!==value.weekdays.length||value.weekdays.some(d=>!Number.isInteger(d)||d<1||d>7)||value.times!==undefined)throw new Error('Выбери дни недели для привычки.');}
    else if(value.weekdays!==undefined||value.mode==='weekly'&&(!Number.isInteger(value.times)||value.times<1||value.times>7)||value.mode==='daily'&&value.times!==undefined)throw new Error('Проверь число выполнений за неделю.');
  }
  function validateState(snapshot){
    for(const habit of snapshot.habits||[]){validateFrequency(habit.frequency);if(habit.skips!==undefined&&(!plain(habit.skips)||Object.keys(habit.skips).length>40000||Object.entries(habit.skips).some(([date,value])=>!validDate(date)||value!==true)))throw new Error('Некорректные пропуски привычки.');}
  }
  const frequency=habit=>habit?.frequency||{mode:'daily'};
  const addDays=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
  const monday=date=>{const d=new Date(date+'T12:00:00Z');return addDays(date,-((d.getUTCDay()+6)%7));};
  function planned(habit,date){const f=frequency(habit);return f.mode!=='weekdays'||f.weekdays.includes((new Date(date+'T12:00:00Z').getUTCDay()+6)%7+1);}
  function weeklyCount(habit,start){let count=0;for(let d=0;d<7;d++)if(habit.checks?.[addDays(start,d)]===true)count++;return count;}
  function habitStatus(habit,date,today=dateInfo().date){if(habit.checks?.[date]===true)return planned(habit,date)?'done':'extra';if(habit.skips?.[date])return 'skipped';if(!planned(habit,date))return 'notplanned';if(date>today)return 'future';if(frequency(habit).mode==='weekly')return 'quota';return date<today?'missed':'planned';}
  function readiness(habit,month,today=dateInfo().date){
    const days=new Date(Date.UTC(+month.slice(0,4),+month.slice(5,7),0)).getUTCDate(),f=frequency(habit),result={done:0,planned:0,plannedMonth:0,missed:0,extra:0,percent:0,weeks:[]};
    if(f.mode==='weekly'){
      for(let d=1;d<=days;d++){const date=month+'-'+String(d).padStart(2,'0');if(monday(date)!==date)continue;result.plannedMonth+=f.times;if(date>today)continue;const done=Math.min(f.times,weeklyCount(habit,date)),closed=addDays(date,6)<today;result.done+=done;result.planned+=f.times;if(closed)result.missed+=Math.max(0,f.times-done);result.weeks.push({start:date,done,total:f.times,closed});}
    }else for(let d=1;d<=days;d++){const date=month+'-'+String(d).padStart(2,'0');if(!planned(habit,date)){if(habit.checks?.[date])result.extra++;continue;}result.plannedMonth++;if(date>today)continue;result.planned++;if(habit.checks?.[date]===true)result.done++;else if(date<today)result.missed++;}
    result.percent=result.planned?Math.round(result.done/result.planned*100):0;return result;
  }
  function frequencyLabel(habit){const f=frequency(habit);return f.mode==='daily'?'Ежедневно':f.mode==='weekly'?f.times+' раза за неделю':f.weekdays.map(d=>['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][d-1]).join(', ');}
  const Core={defaults,dateInfo,validDate,validateSettings,validateFocus,validateFrequency,validateState,remaining,clock,monthCount,frequency,planned,habitStatus,readiness,weeklyCount,monday,frequencyLabel};root.PlannerFocusHabitsCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;
  let ready=false,queued=false,rendering=false,habitsRendering=false,habitsToken='',habitsOwner=null,focusDraft=null,configDraft=null,monthMode='',lastDate='',audio=null,audioAllowed=false,runtime=null;
  const habitOwners=new WeakMap();let frequencyDraft=null;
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
    for(const [i,b]of Array.from(get('plannerFocusTimer').querySelectorAll('.focus-presets button')).entries()){
      b.disabled=runtime.running;b.setAttribute('aria-pressed',String(runtime.duration===[15,25,45][i]*60000));
    }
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
  // Keep the separator with its row: textarea.value normalizes CRLF and CR.
  function focusLines(text){
    const parts=text.split(/(\r\n|\r|\n)/),lines=[];
    for(let i=0;i<parts.length;i+=2)lines.push({text:parts[i],end:parts[i+1]||''});
    return lines;
  }
  const focusMessage=text=>{get('plannerWeekFocusMessage').textContent=text;};
  const storedChecks=week=>JSON.stringify(state.weeklyFocusChecks?.[week]??null);
  const usesFieldSizing=root.CSS?.supports?.('field-sizing','content');
  function fitLine(field){
    if(usesFieldSizing||!field.clientWidth)return;
    field.style.height='auto';
    field.style.height=field.scrollHeight+'px';
  }
  function updateLines(){
    let total=0,done=0;
    focusDraft.rows.forEach(({field,box,edit,remove},index)=>{
      const label='Строка '+(index+1);
      if(index===0){
        field.id='plannerWeekFocusText';field.name='focus';
        field.placeholder='Что главное на этой неделе?';
      }else if(field.id){
        field.removeAttribute('id');field.removeAttribute('name');field.removeAttribute('placeholder');
      }
      edit.setAttribute('aria-label','Изменить строку '+(index+1));
      remove.setAttribute('aria-label','Удалить строку '+(index+1));
      field.setAttribute('aria-label',label);
      box.setAttribute('aria-label','Выполнено · '+label);
      box.disabled=!field.value.trim();
      if(!box.disabled){total++;if(box.checked)done++;}
    });
    get('plannerWeekFocusCount').textContent=total?done+' из '+total:'';
  }
  const focusIcon=path=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" '+
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+
    '<path d="'+path+'"/></svg>';
  const pencilIcon=focusIcon('M3 21l4.8-1.2L20 7.6a2.1 2.1 0 0 0 0-3L19.4 4a2.1 2.1 0 0 0-3 0L4.2 16.2 3 21ZM14 6.4l3.6 3.6');
  const binIcon=focusIcon('M3.5 6h17M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5.5 6l.9 13a2 2 0 0 0 2 2h7.2a2 2 0 0 0 2-2l.9-13M10 10v7m4-7v7');
  function makeLine(draft,line,index,checked=false){
    const node=document.createElement('div');
    node.className='week-focus-line';
    node.innerHTML='<label><input type="checkbox"></label><textarea rows="1"></textarea>'+
      '<div class="week-focus-tools"><button type="button" data-focus-edit title="Изменить">'+pencilIcon+'</button>'+
      '<button type="button" data-focus-delete title="Удалить">'+binIcon+'</button></div>';
    const field=node.querySelector('textarea'),box=node.querySelector('input');
    const actions=node.querySelector('.week-focus-tools');
    const edit=actions.querySelector('[data-focus-edit]'),remove=actions.querySelector('[data-focus-delete]');
    field.value=line.text;box.checked=checked;
    const row={node,field,box,actions,edit,remove,end:line.end};
    draft.rows.splice(index,0,row);
    const list=get('plannerWeekFocusRows');
    list.insertBefore(node,list.children[index]||null);
    const live=()=>draft===focusDraft&&node.parentNode===list&&node.isConnected;
    edit.onclick=()=>{
      if(!live())return;
      cancelRemoval(draft);placeCursor(row,field.value.length);
    };
    remove.onclick=()=>{if(live())askRemoval(draft,row);};
    field.onfocus=()=>{if(live())cancelRemoval(draft);};
    box.onchange=()=>{
      if(!live()||box.disabled)return;
      cancelRemoval(draft);
      if(!saveFocus())box.checked=!box.checked;
      if(live())updateLines();
    };
    field.oninput=()=>{
      if(!live())return;
      if(field.value.includes('\n'))return splitLine(draft,row,field.value,field.selectionStart);
      if(!field.value.trim())box.checked=false;
      fitLine(field);updateLines();focusMessage('');
    };
    field.onbeforeinput=event=>{
      if(!live()||!event.cancelable||event.isComposing||event.inputType!=='insertLineBreak')return;
      event.preventDefault();insertText(draft,row,'\n');
    };
    field.onpaste=event=>{
      const text=event.clipboardData?.getData('text/plain');
      if(!live()||!text||!/[\r\n]/.test(text))return;
      event.preventDefault();insertText(draft,row,text);
    };
    field.onkeydown=event=>{
      if(!live()||event.isComposing)return;
      if(event.key==='Enter'){
        event.preventDefault();
        if(event.ctrlKey||event.metaKey)saveFocus();
        else insertText(draft,row,'\n');
      }else if(!field.value&&draft.rows.length>1&&(event.key==='Backspace'||event.key==='Delete')){
        event.preventDefault();askRemoval(draft,row);
      }
    };
    return row;
  }
  function placeCursor(row,offset){
    updateLines();fitLine(row.field);
    row.field.focus();row.field.setSelectionRange(offset,offset);
    focusMessage('');
  }
  function insertText(draft,row,text){
    const {value,selectionStart:start,selectionEnd:end}=row.field;
    splitLine(draft,row,value.slice(0,start)+text+value.slice(end),start+text.length,
      row.box.checked&&start===end?(start===0?'last':start===value.length?'first':null):null);
  }
  function splitLine(draft,row,text,caret,original=null){
    if(text.length>focusLimit){focusMessage('До 50 000 символов на неделю.');return;}
    const lines=focusLines(text),at=draft.rows.indexOf(row);
    const before=focusLines(text.slice(0,caret));
    const last=lines[lines.length-1],untouched=row.field.value;
    last.end=row.end;
    row.field.value=lines[0].text;row.end=lines[0].end;
    // Only a whole, untouched task can carry its check across a split.
    row.box.checked=original==='first'&&lines[0].text===untouched;
    for(let n=1;n<lines.length;n++){
      const moveCheck=original==='last'&&n===lines.length-1&&last.text===untouched;
      makeLine(draft,lines[n],at+n,moveCheck);
    }
    draft.rows.slice(at,at+lines.length).forEach(item=>fitLine(item.field));
    placeCursor(draft.rows[at+before.length-1],before[before.length-1].text.length);
  }
  function cancelRemoval(draft,refocus=false){
    const row=draft.pending;
    if(!row)return;
    draft.pending=null;
    row.node.querySelector('.week-focus-confirm')?.remove();
    row.actions.hidden=false;
    if(refocus)row.remove.focus();
  }
  function askRemoval(draft,row){
    cancelRemoval(draft);
    draft.pending=row;
    row.actions.hidden=true;
    const prompt=document.createElement('div');
    prompt.className='week-focus-confirm';
    prompt.setAttribute('role','group');
    const question='Удалить строку '+(draft.rows.indexOf(row)+1)+'?';
    prompt.setAttribute('aria-label',question);
    // A second tap in the same place should cancel, never confirm.
    prompt.innerHTML='<span></span><div><button type="button" data-focus-confirm>Удалить</button>'+
      '<button type="button" data-focus-cancel>Отмена</button></div>';
    prompt.firstChild.textContent=question;
    const stillOpen=()=>draft===focusDraft&&draft.pending===row&&prompt.isConnected;
    const cancel=prompt.querySelector('[data-focus-cancel]');
    cancel.onclick=()=>{if(stillOpen())cancelRemoval(draft,true);};
    prompt.onkeydown=event=>{
      if(event.key==='Escape'&&stillOpen()){
        event.preventDefault();event.stopPropagation();cancelRemoval(draft,true);
      }
    };
    prompt.querySelector('[data-focus-confirm]').onclick=()=>{
      if(stillOpen())deleteLine(draft,row);
    };
    row.node.append(prompt);
    cancel.focus();
  }
  function deleteLine(draft,row){
    const index=draft.rows.indexOf(row);
    if(index<0)return;
    const prev=draft.rows[index-1],next=draft.rows[index+1],previousEnd=prev?.end;
    const keep=draft.rows.filter(item=>item!==row);
    // Validate the candidate before detaching anything from the current editor.
    if(!saveFocus(keep))return;
    cancelRemoval(draft);
    row.node.remove();draft.rows=keep;
    if(!next&&prev)prev.end='';
    const placeholder=keep.length?null:makeLine(draft,{text:'',end:''},0);
    updateLines();
    const undo=document.createElement('button');
    undo.type='button';undo.id='plannerWeekFocusUndo';undo.className='btn secondary';
    undo.textContent='Отменить удаление';
    get('plannerWeekFocusRecovery').replaceChildren(undo);
    if(!draft.retry)focusMessage('Строка '+(index+1)+' удалена');
    undo.onclick=()=>{
      if(!undo.isConnected||draft!==focusDraft)return;
      cancelRemoval(draft);
      // Restore just this row. Later edits and checks on its neighbours stay put.
      const empty=placeholder&&draft.rows.length===1&&!placeholder.field.value;
      const rows=empty?[]:draft.rows.slice();
      const at=next?rows.indexOf(next):prev?rows.indexOf(prev)+1:0;
      const savedEnd=prev?.end;
      if(prev&&!next)prev.end=previousEnd;
      const oldEnd=row.end;
      if(at<rows.length&&!row.end)row.end=savedEnd||'\n';
      rows.splice(at,0,row);
      if(!saveFocus(rows)){
        if(prev)prev.end=savedEnd;
        row.end=oldEnd;
        return;
      }
      if(empty)placeholder.node.remove();
      draft.rows=rows;
      const list=get('plannerWeekFocusRows');
      list.insertBefore(row.node,rows[at+1]?.node||null);
      undo.remove();updateLines();fitLine(row.field);
      row.edit.focus();
      if(!draft.retry)focusMessage('Строка восстановлена');
    };
    undo.focus({preventScroll:true});
  }
  function serializeLines(rows){
    return rows.map(({field,end},i)=>{
      if(i===rows.length-1)return field.value;
      // Removing a row between CR and LF must not turn two breaks into one.
      const next=rows[i+1];
      if(end==='\r'&&!next.field.value&&next.end==='\n')return field.value+'\r\n';
      return field.value+(end||'\n');
    }).join('');
  }
  function renderWeekFocus(){
    const {week}=dateInfo(),before=state.weeklyFocus?.[week]??null,checks=storedChecks(week);
    const draft=focusDraft;
    if(current(draft)&&draft.week===week&&draft.before===before&&draft.checks===checks)return;
    const raw=before??'',entry=state.weeklyFocusChecks?.[week];
    const done=new Set(entry?.stamp===focusStamp(raw)?entry.done:[]);
    get('plannerWeekFocusLabel').textContent='Неделя '+week.split('-').reverse().join('.');
    get('plannerWeekFocusRecovery').replaceChildren();
    get('plannerWeekFocusRows').replaceChildren();
    focusDraft={...owner(),week,before,checks,rows:[]};
    focusLines(raw).forEach((line,i)=>makeLine(focusDraft,line,i,done.has(i)));
    updateLines();focusMessage('');
    focusDraft.rows.forEach(row=>fitLine(row.field));
  }
  function saveFocus(rows=focusDraft?.rows){
    try{
      const c=focusDraft;
      if(!current(c)||c.week!==dateInfo().week||(state.weeklyFocus?.[c.week]??null)!==c.before||storedChecks(c.week)!==c.checks)
        throw new Error('Неделя или запись изменилась. Открой фокус заново.');
      const text=serializeLines(rows);
      const done=[];
      rows.forEach((r,i)=>{if(r.box.checked&&r.field.value.trim())done.push(i);});
      const entry=done.length?{stamp:focusStamp(text),done}:null;
      const editText=text!==(c.before??'')||(!rows.length&&c.before!==null),editChecks=JSON.stringify(entry)!==c.checks;
      if(!editText&&!editChecks&&!c.retry){focusMessage('Без изменений');return true;}
      const next={...state.weeklyFocus},marks={...state.weeklyFocusChecks};
      if(editText){if(rows.length)next[c.week]=text;else delete next[c.week];}
      if(entry)marks[c.week]=entry;else delete marks[c.week];
      validateFocus(next,marks);
      if(editText)state.weeklyFocus=next;
      if(editChecks){
        if(Object.keys(marks).length)state.weeklyFocusChecks=marks;
        else delete state.weeklyFocusChecks;
      }
      c.before=state.weeklyFocus?.[c.week]??null;c.checks=storedChecks(c.week);
      c.retry=true;
      c.retry=save()===false;
      focusMessage(c.retry?'Не удалось сохранить. Попробуй ещё раз.':'Сохранено');
      return true;
    }catch(error){focusMessage(error.message);return false;}
  }
  function initWeekFocus(){
    get('plannerWeekFocusForm').onsubmit=event=>{event.preventDefault();if(focusDraft)cancelRemoval(focusDraft);saveFocus();};
    get('plannerWeekFocusAdd').onclick=()=>{
      const c=focusDraft;
      if(!current(c)||c.week!==dateInfo().week)return renderWeekFocus();
      cancelRemoval(c);
      c.rows[c.rows.length-1].end='\n';
      placeCursor(makeLine(c,{text:'',end:''},c.rows.length),0);
    };
    if(!usesFieldSizing&&root.ResizeObserver){
      let width=0;
      new ResizeObserver(([entry])=>{
        if(width===entry.contentRect.width)return;
        width=entry.contentRect.width;
        focusDraft?.rows.forEach(row=>fitLine(row.field));
      }).observe(get('plannerWeekFocusRows'));
    }
  }
  function monthInfo(){const current=dateInfo(),month=monthMode||current.month;const [y,m]=month.split('-').map(Number);return {...current,month,days:new Date(Date.UTC(y,m,0)).getUTCDate()};}
  function habitChange(index,record,key,value,before,observed){
    if(!current(observed)||state.habits[index]!==record||(record.checks?.[key]??false)!==before)throw new Error('Привычка изменилась. Обнови таблицу.');
    record.checks={...(record.checks||{}),[key]:value};if(value&&record.skips?.[key]){record.skips={...record.skips};delete record.skips[key];}get('plannerHabitsMessage').textContent='';save();renderHabits();renderHabitsMonth();
  }
  function rememberHabit(label,observed,restore){if(typeof undoStack==='undefined')return;undoStack.push({label,restore:()=>{if(!current(observed))return {ok:false,message:'Открой нужный аккаунт.'};try{restore();save();habitsToken='';renderHabits();renderHabitsMonth();return {ok:true};}catch(e){return {ok:false,message:e.message};}}});if(undoStack.length>20)undoStack.shift();updateUndoBar();}
  function openFrequency(index){const habit=state.habits[index];if(!habit)return;frequencyDraft={...owner(),habit,index,before:JSON.stringify(habit.frequency??null)};const f=frequency(habit),form=get('plannerHabitFrequencyForm');form.reset();form.elements.mode.value=f.mode;form.elements.times.value=f.times||3;form.querySelectorAll('[name="weekday"]').forEach(input=>input.checked=f.weekdays?.includes(+input.value)||false);get('plannerHabitFrequencyTitle').textContent='Расписание: '+(habit.name||'Привычка');get('plannerHabitFrequencyError').textContent='';frequencyFields();get('plannerHabitFrequencyDialog').showModal();}
  function frequencyFields(){const mode=get('plannerHabitFrequencyForm').elements.mode.value;get('plannerHabitWeekdays').hidden=mode!=='weekdays';get('plannerHabitTimes').hidden=mode!=='weekly';}
  function saveFrequency(event){event.preventDefault();try{const draft=frequencyDraft,form=event.currentTarget;if(!current(draft)||state.habits[draft.index]!==draft.habit||JSON.stringify(draft.habit.frequency??null)!==draft.before)throw new Error('Привычка или аккаунт изменились. Открой расписание заново.');const next={mode:form.elements.mode.value};if(next.mode==='weekdays')next.weekdays=[...form.querySelectorAll('[name="weekday"]:checked')].map(n=>+n.value);if(next.mode==='weekly')next.times=Number(form.elements.times.value);validateFrequency(next);const previous=draft.habit.frequency===undefined?undefined:JSON.parse(JSON.stringify(draft.habit.frequency));draft.habit.frequency=next;rememberHabit('Расписание привычки',draft,()=>{if(state.habits[draft.index]!==draft.habit||JSON.stringify(draft.habit.frequency)!==JSON.stringify(next))throw new Error('Расписание уже изменилось.');if(previous===undefined)delete draft.habit.frequency;else draft.habit.frequency=previous;});save();get('plannerHabitFrequencyDialog').close();habitsToken='';renderHabits();renderHabitsMonth();}catch(e){get('plannerHabitFrequencyError').textContent=e.message;}}
  function skipHabit(index,habit,key,observed,before){try{if(!current(observed)||state.habits[index]!==habit||JSON.stringify([habit.checks?.[key]??false,habit.skips?.[key]??false])!==before)throw new Error('Отметка уже изменилась. Обнови таблицу.');const prior=habit.skips?.[key]===true,hadSkips=habit.skips!==undefined,next=!prior;habit.skips={...(habit.skips||{})};if(next)habit.skips[key]=true;else delete habit.skips[key];rememberHabit('Пропуск привычки',observed,()=>{if(state.habits[index]!==habit||(habit.skips?.[key]===true)!==next||habit.checks?.[key]===true)throw new Error('Отметка уже изменилась.');if(prior)habit.skips[key]=true;else delete habit.skips[key];if(!hadSkips&&!Object.keys(habit.skips).length)delete habit.skips;});save();renderHabits();renderHabitsMonth();}catch(e){get('plannerHabitsMessage').textContent=e.message;}}
  let shortWeek=null;
  function showHabitRange(){
    const card=get('plannerHabitsMonth'),button=get('habitRange');if(!card||!button)return;
    const info=monthInfo(),current=info.date.slice(0,7)===info.month;
    const week=(shortWeek??(root.innerWidth<=600))&&current;
    const day=Number(info.date.slice(-2)),start=Math.min(info.days-6,Math.max(1,day-((new Date(info.date+'T12:00Z').getUTCDay()+6)%7)));
    for(const row of card.querySelectorAll('tr'))for(const [index,cell]of Array.from(row.cells).entries()){
      cell.hidden=week&&index>0&&index<=info.days&&(index<start||index>=start+7);
    }
    button.hidden=!current;button.textContent=week?'Весь месяц':'7 дней';button.setAttribute('aria-pressed',String(week));
    card.classList.toggle('habit-short-week',week);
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
      const remove=document.createElement('button');remove.type='button';remove.className='btn ghost';remove.textContent='×';remove.setAttribute('aria-label','Удалить привычку: '+(habit.name||'без названия'));remove.onclick=()=>{if(!current(observed)||state.habits[index]!==habit)return;deleteWithUndo(state.habits,index,()=>{renderHabits();renderHabitsMonth();},'Привычка удалена');};const schedule=document.createElement('button');schedule.type='button';schedule.className='month-habit-frequency';schedule.dataset.habitFrequency=String(index);schedule.textContent=frequencyLabel(habit);schedule.onclick=()=>{if(current(observed)&&state.habits[index]===habit)openFrequency(index);};title.append(input,remove,schedule);row.append(title);
      for(let d=1;d<=info.days;d++){
        const key=info.month+'-'+String(d).padStart(2,'0'),td=document.createElement('td'),check=document.createElement('input'),status=habitStatus(habit,key,info.date),statusText={done:'Выполнено',extra:'Выполнено вне плана',skipped:'Пропущено',notplanned:'Не планировалось',future:'Впереди',missed:'Не выполнено по плану',planned:'Запланировано',quota:'Недельная цель'}[status];td.dataset.habitStatus=status;td.title=key+' · '+statusText;check.type='checkbox';check.checked=!!habit.checks?.[key];check.disabled=!check.checked&&['notplanned','future'].includes(status);check.dataset.habitDate=key;check.dataset.monthHabit=String(index);check.setAttribute('aria-label',(habit.name||'Привычка')+' · '+key+' · '+statusText);if(info.date===key)td.className='is-today';const before=habit.checks?.[key]??false,freqBefore=JSON.stringify(habit.frequency??null);check.onchange=()=>{try{if(freqBefore!==JSON.stringify(habit.frequency??null))throw new Error('Расписание изменилось. Обнови таблицу.');habitChange(index,habit,key,check.checked,before,observed);}catch(e){get('plannerHabitsMessage').textContent=e.message;renderHabitsMonth();}};td.append(check);if(!check.checked&&!['notplanned','future'].includes(status)){const skip=document.createElement('button');skip.type='button';skip.className='month-habit-skip';skip.dataset.habitSkip=key;skip.textContent=status==='skipped'?'↶':'−';skip.setAttribute('aria-label',(status==='skipped'?'Вернуть в план: ':'Пропустить: ')+(habit.name||'Привычка')+' · '+key);const original=JSON.stringify([habit.checks?.[key]??false,habit.skips?.[key]??false]);skip.onclick=()=>skipHabit(index,habit,key,observed,original);td.append(skip);}row.append(td);
      }
      const cell=document.createElement('td'),stats=readiness(habit,info.month,info.date);cell.className='month-habit-readiness';cell.textContent=stats.percent+'%';const detail=document.createElement('small');detail.textContent=stats.done+' / '+stats.planned+' по сегодня';const plan=document.createElement('small');plan.textContent='План месяца: '+stats.plannedMonth+(frequency(habit).mode==='weekly'?' · квоты недель с Пн в месяце':'');cell.append(detail,plan);if(stats.extra){const extra=document.createElement('small');extra.textContent='Вне плана: '+stats.extra;cell.append(extra);}row.append(cell);rows.append(row);
    }
    get('plannerHabitsEmpty').hidden=!!state.habits?.length;
    habitsToken=token;habitsOwner=owner();showHabitRange();
    if(restoreFocus)get('plannerHabitsMonthRows').querySelector(restoreFocus)?.focus({preventScroll:true});
  }
  function render(){if(!ready||rendering)return;rendering=true;try{configure();renderWeekFocus();renderHabitsMonth();tick();}finally{rendering=false;}}
  function drawTodayHabits(){
    const body=get('habitsBody'),progress=get('habitProgress');if(!body||!progress)return;const info=dateInfo();get('habitTodayDate').textContent='Сегодня, '+info.date.split('-').reverse().join('.');body.replaceChildren();progress.replaceChildren();
    for(const [index,habit]of (state.habits||[]).entries()){
      const observed=owner(),stats=readiness(habit,info.month,info.date),card=document.createElement('div');card.className='habit-summary-card';const title=document.createElement('strong');title.className='habit-summary-name';title.textContent=habit.name||'Привычка';const schedule=document.createElement('p');schedule.className='small';schedule.textContent=frequencyLabel(habit);card.append(title,schedule);const year={done:0,planned:0};for(let m=1;m<=12;m++){const result=readiness(habit,info.date.slice(0,4)+'-'+String(m).padStart(2,'0'),info.date);year.done+=result.done;year.planned+=result.planned;}year.percent=year.planned?Math.round(year.done/year.planned*100):0;for(const [label,result]of [[new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(new Date(info.month+'-01T12:00:00Z')),stats],[info.date.slice(0,4)+' год',year]]){const metric=document.createElement('div');metric.className='habit-metric';const heading=document.createElement('div');heading.className='habit-metric-row';const caption=document.createElement('span');caption.className='habit-metric-label';caption.textContent=label;const percent=document.createElement('span');percent.className='habit-metric-percent';percent.textContent=result.percent+'%';heading.append(caption,percent);const track=document.createElement('div');track.className='habit-metric-track';const fill=document.createElement('span');fill.style.width=result.percent+'%';track.append(fill);const detail=document.createElement('p');detail.className='habit-metric-note';detail.textContent=result.done+' из '+result.planned+' по плану на сегодня';metric.append(heading,track,detail);card.append(metric);}progress.append(card);
      const row=document.createElement('tr'),nameCell=document.createElement('td'),name=document.createElement('input');name.className='habit-name';name.value=habit.name||'';name.maxLength=200;name.setAttribute('aria-label','Название привычки');let original=habit.name;name.oninput=()=>{if(!current(observed)||state.habits[index]!==habit||habit.name!==original)return;habit.name=name.value.slice(0,200);original=habit.name;title.textContent=habit.name||'Привычка';save();};nameCell.append(name);row.append(nameCell);
      const checkCell=document.createElement('td'),check=document.createElement('input'),status=habitStatus(habit,info.date,info.date);check.type='checkbox';check.className='check';check.checked=habit.checks?.[info.date]===true;check.disabled=status==='notplanned';check.setAttribute('aria-label','Выполнено сегодня: '+(habit.name||'Привычка'));const before=habit.checks?.[info.date]??false;check.onchange=()=>{try{habitChange(index,habit,info.date,check.checked,before,observed);}catch(e){get('plannerHabitsMessage').textContent=e.message;}};checkCell.append(check);if(status==='notplanned')checkCell.append(document.createTextNode('Не планировалось'));if(status==='quota')checkCell.append(document.createTextNode(weeklyCount(habit,monday(info.date))+' / '+frequency(habit).times+' за неделю'));row.append(checkCell);
      const actions=document.createElement('td'),edit=document.createElement('button');edit.type='button';edit.className='btn ghost';edit.textContent='Расписание';edit.onclick=()=>{if(current(observed))openFrequency(index);};const remove=document.createElement('button');remove.type='button';remove.className='icon-btn del';remove.textContent='×';remove.setAttribute('aria-label','Удалить привычку');remove.onclick=()=>{if(current(observed)&&state.habits[index]===habit)deleteWithUndo(state.habits,index,()=>{drawTodayHabits();renderHabitsMonth();},'Привычка удалена');};actions.append(edit,remove);row.append(actions);body.append(row);
    }
  }
  function queue(){if(queued)return;queued=true;setTimeout(()=>{queued=false;render();},0);}
  function init(){
    if(ready)return;
    const host=get('overview');
    const timer=document.createElement('article');timer.id='plannerFocusTimer';timer.className='card focus-timer';timer.innerHTML='<div class="row-between"><h2>Фокус-время</h2><button id="plannerFocusReset" class="btn ghost" type="button">Сбросить</button></div><output id="plannerFocusCountdown" class="focus-countdown" aria-label="Оставшееся время">25:00</output><progress id="plannerFocusProgress" max="1" value="0" aria-label="Прогресс фокуса"></progress><div class="focus-timer-actions"><button id="plannerFocusStart" class="btn" type="button">Старт</button><button id="plannerFocusTestSound" class="btn secondary" type="button">Проверить звук</button></div><details><summary>Настроить таймер</summary><form id="plannerFocusSettings"><label>Минуты<input name="minutes" type="number" min="1" max="240" step="1" required></label><label>Звук<select name="sound"><option value="bell">Колокольчик</option><option value="soft">Мягкий</option><option value="chime">Мелодия</option><option value="none">Без звука</option></select></label><label>Громкость<input name="volume" type="range" min="0" max="100" step="1"></label><button class="btn secondary" type="submit">Сохранить настройки</button></form></details><p id="plannerFocusStatus" class="small" role="status" aria-live="polite"></p>';
    const focus=document.createElement('article');focus.id='plannerWeekFocus';focus.className='card week-focus';
    focus.innerHTML='<div class="row-between"><h2>Фокус недели</h2><span id="plannerWeekFocusCount" class="small"></span><span id="plannerWeekFocusLabel" class="small"></span></div>'+
      '<form id="plannerWeekFocusForm"><div id="plannerWeekFocusRows"></div>'+
      '<div class="week-focus-actions"><button type="button" class="btn secondary" id="plannerWeekFocusAdd">+ Строка</button><button class="btn" type="submit">Сохранить</button></div>'+
      '<span id="plannerWeekFocusMessage" class="small" role="status"></span><div id="plannerWeekFocusRecovery"></div></form>';
    const habits=document.createElement('article');habits.id='plannerHabitsMonth';habits.className='card month-habits';habits.innerHTML='<div class="row-between"><div><h2>Привычки</h2><p id="plannerHabitsMonthTitle" class="small"></p></div><div class="month-habit-tools"><input id="plannerHabitsMonthPicker" type="month" min="1900-01" max="9998-12" aria-label="Месяц привычек"><button id="plannerHabitsMonthCurrent" class="btn ghost" type="button">Текущий месяц</button><button id="plannerHabitsMonthAdd" class="btn secondary" type="button">+ Привычка</button></div></div><div class="month-habits-scroll" tabindex="0" role="region" aria-label="Привычки по дням месяца"><table><thead id="plannerHabitsMonthHead"></thead><tbody id="plannerHabitsMonthRows"></tbody></table></div><p id="plannerHabitsEmpty" class="small">Добавь первую привычку и отмечай дни.</p><p id="plannerHabitsMessage" class="small" role="status"></p>';
    host.append(timer,focus,habits);
    const scheduleDialog=document.createElement('dialog');scheduleDialog.id='plannerHabitFrequencyDialog';scheduleDialog.className='week-dialog habit-frequency-dialog';scheduleDialog.innerHTML='<form id="plannerHabitFrequencyForm"><div class="row-between"><h2 id="plannerHabitFrequencyTitle">Расписание привычки</h2><button class="btn ghost" type="button" data-habit-frequency-close aria-label="Закрыть">×</button></div><label>Периодичность<select name="mode"><option value="daily">Ежедневно</option><option value="weekdays">По дням недели</option><option value="weekly">Несколько раз за неделю</option></select></label><fieldset id="plannerHabitWeekdays"><legend>Дни недели</legend>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((day,i)=>'<label><input type="checkbox" name="weekday" value="'+(i+1)+'">'+day+'</label>').join('')+'</fieldset><label id="plannerHabitTimes">Сколько раз за неделю<input name="times" type="number" min="1" max="7" step="1" value="3"></label><p class="small">Отметки сохраняются. Расписание меняет расчёт готовности во всех месяцах. Готовность учитывает плановые дни по сегодня; недельная цель считается за неделю целиком. Внеплановые выполненные дни видны отдельно.</p><p id="plannerHabitFrequencyError" class="small" role="status"></p><div class="row-between"><button class="btn ghost" type="button" data-habit-frequency-close>Отмена</button><button class="btn" type="submit">Сохранить расписание</button></div></form>';document.body.append(scheduleDialog);scheduleDialog.querySelectorAll('[data-habit-frequency-close]').forEach(button=>button.onclick=()=>scheduleDialog.close());scheduleDialog.addEventListener('close',()=>{frequencyDraft=null;});get('plannerHabitFrequencyForm').onsubmit=saveFrequency;get('plannerHabitFrequencyForm').elements.mode.onchange=frequencyFields;
    renderHabits=drawTodayHabits;drawTodayHabits();
    const practice=get('space-pane-development-practice');if(practice&&root.OverviewFloatingWindows?.register){root.OverviewFloatingWindows.register('habitSchedule',{title:'Привычки по месяцам',source:'plannerHabitsMonth',refresh:renderHabitsMonth});const open=document.createElement('button');open.id='plannerDevelopmentHabits';open.type='button';open.className='btn secondary';open.textContent='Привычки по месяцам';open.onclick=()=>root.OverviewFloatingWindows.open('habitSchedule');practice.prepend(open);}
    const range=document.createElement('button');range.id='habitRange';range.type='button';range.className='btn ghost';
    get('plannerHabitsMonthCurrent').after(range);
    range.onclick=()=>{shortWeek=!get('plannerHabitsMonth').classList.contains('habit-short-week');showHabitRange();};
    root.matchMedia?.('(max-width: 600px)').addEventListener?.('change',()=>{shortWeek=null;showHabitRange();});
    const presets=document.createElement('div');presets.className='focus-presets';
    for(const value of [15,25,45]){
      const b=document.createElement('button');b.type='button';b.textContent=value+' мин';
      b.onclick=()=>{
        if(!runtime||runtime.running)return;
        runtime.duration=runtime.remaining=value*60000;runtime.finished=false;runtime.deadline=0;
        delete timer.dataset.finished;get('plannerFocusStatus').textContent='';storeTimer();tick();
      };presets.append(b);
    }
    get('plannerFocusProgress').after(presets);
    timer.querySelector('details').append(get('plannerFocusTestSound'));
    get('plannerFocusSettings').onsubmit=saveConfig;get('plannerFocusSettings').addEventListener('focusin',()=>{if(!current(configDraft))configure();});get('plannerFocusStart').onclick=startPause;get('plannerFocusReset').onclick=reset;get('plannerFocusTestSound').onclick=()=>{try{const config=readConfig();validateSettings(config);prepareAudio();get('plannerFocusStatus').textContent=sound(config)?'Звук включён':'Этот браузер не смог включить звук';}catch(e){get('plannerFocusStatus').textContent=e.message;}};
    initWeekFocus();
    get('plannerHabitsMonthPicker').onchange=e=>{if(validDate(e.target.value+'-01')){monthMode=e.target.value;renderHabitsMonth();}else e.target.value=monthInfo().month;};get('plannerHabitsMonthCurrent').onclick=()=>{monthMode='';renderHabitsMonth();};get('plannerHabitsMonthAdd').onclick=()=>{get('addHabitBtn').click();renderHabitsMonth();const inputs=get('plannerHabitsMonthRows').querySelectorAll('[data-month-habit-name]');inputs[inputs.length-1]?.focus();};
    const previousRender=renderAll,previousRefresh=refreshOpenCabinet,previousSave=save;renderAll=function(){const result=previousRender.apply(this,arguments);render();return result;};refreshOpenCabinet=function(){const result=previousRefresh.apply(this,arguments);render();return result;};save=function(){const result=previousSave.apply(this,arguments);queue();return result;};
    document.addEventListener('planner:scope-change',()=>{shortWeek=null;runtime=null;audioAllowed=false;if(audio){audio.close?.().catch(()=>{});audio=null;}frequencyDraft=null;scheduleDialog.close();focusDraft=null;configDraft=null;monthMode='';get('plannerWeekFocusRecovery').replaceChildren();get('plannerWeekFocusRows').replaceChildren();get('plannerWeekFocusCount').textContent='';get('plannerWeekFocusLabel').textContent='';get('plannerFocusSettings').reset();get('plannerFocusStatus').textContent='';get('plannerWeekFocusMessage').textContent='';get('plannerHabitsMessage').textContent='';restoreTimer();drawTodayHabits();queue();});
    ready=true;restoreTimer();render();setInterval(()=>tick(),250);root.addEventListener('focus',()=>{render();tick();});
  }
  root.initPlannerFocusHabits=init;root.PlannerFocusHabits={render,renderHabitsMonth,renderWeekFocus,tick,remaining:()=>remaining(runtime,Date.now())};
})(typeof globalThis!=='undefined'?globalThis:this);
