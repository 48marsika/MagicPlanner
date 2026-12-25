/* Magic Planner build: 84 */
(function(root){
  'use strict';
  const C=root.PlannerRegimeCore;
  const $=(tag,text,klass)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(klass)e.className=klass;return e;};
  const button=(text,action,klass='secondary')=>{const e=$('button',text,'btn '+klass);e.type='button';e.dataset.regimeAction=action;return e;};
  const copy=v=>JSON.parse(JSON.stringify(v));
  const pretty=(date,opts={day:'numeric',month:'short'})=>new Intl.DateTimeFormat('ru-RU',{...opts,timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
  const range=(a,b)=>pretty(a)+' – '+pretty(b);
  const money=n=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(n);
  const ratio=(n,d)=>n+' / '+d;
  const pct=(n,d)=>C.percent(n,d)===null?'—':C.percent(n,d)+'%';
  const inRange=(s,a,b)=>s>=a&&s<=b;
  let page,view,editor,editorBody,notice,draft,draftToken,draftScope,preset=null,week=null,lastDate=null;
  let pane=null, selectedDay=null, effective='', actionSheet;
  const today=()=>localPlannerDate();
  const current=()=>state.regime;
  const scope=()=>root.MagicPlannerPersistence?.getScope()||'local';
  function card(label,value,detail){
    const e=$('div',null,'regime-stat');e.append($('span',label,'small'),$('strong',value),$('span',detail,'small'));return e;
  }
  function navigate(action){
    const c=current();if(!c)return;
    const currentWeek=week||C.weekFor(c,today());
    week=action==='today'?null:C.shift(currentWeek,action==='prev'?-7:7);render();
  }
  function renderCheck(entry,{daily=false}={}){
    const {row,origin,shown,checked,paused,moved}=entry;
    const label=$('label',null,'regime-check');
    const input=$('input');input.type='checkbox';input.checked=checked;input.disabled=shown>today()||paused;
    input.dataset.row=row.id;input.dataset.date=shown;input.dataset.origin=origin;
    input.setAttribute('aria-label',row.title+', '+pretty(shown)+(moved?' (перенос с '+pretty(origin)+')':''));
    label.append(input);
    if(daily){
      const text=$('span',row.title);
      const detail=[row.detail,row.amount?money(row.amount):'',moved?'с '+pretty(origin):''].filter(Boolean).join(' · ');
      if(detail)text.append($('small',detail,'small'));label.append(text);
    }
    return label;
  }
  function showDay(date){
    selectedDay=date||null;pane='day';render();
  }
  function showOccurrence(entry){
    const cfg=current(),token=JSON.stringify(cfg),observedScope=scope();
    const {row,origin,shown,checked,paused,moved}=entry;
    actionSheet.replaceChildren();
    const form=$('form',null,'regime-occurrence-form'),head=$('header',null,'regime-bar');
    const h=$('h2',row.title);h.id='regimeActionTitle';
    head.append(h,button('Назад','close-action','ghost'));form.append(head);
    form.append($('p','Запланировано на '+pretty(origin)+((moved?' · перенесено на '+pretty(shown):'')+(paused?' · на паузе':'')),'small'));
    const feedback=$('p',null,'small');feedback.setAttribute('role','alert');form.append(feedback);
    const apply=(kind,target)=>{
      try{
        if(observedScope!==scope()||JSON.stringify(current())!==token)throw new Error('План изменился. Открой этот пункт снова.');
        setRegime(C.setException(copy(current()),row.id,origin,kind,target));actionSheet.close();
      }catch(error){feedback.textContent=error.message;}
    };
    if(checked)form.append($('p','Сначала сними галочку, если нужно изменить эту отметку.','small'));
    else{
      const actions=$('div',null,'regime-controls');
      const pause=button('Пауза','','secondary');pause.onclick=()=>apply('pause');
      if(!paused)actions.append(pause);
      if(paused){
        const resume=button('Снять паузу','','secondary');resume.onclick=()=>apply('resume');actions.append(resume);
      }
      if(moved){
        const restore=button('Вернуть на исходную дату','','secondary');restore.onclick=()=>apply('reset');actions.append(restore);
      }
      form.append(actions);
      const next=C.shift(shown,1);
      const moveDate=input('date',next<=cfg.end?next:cfg.start,()=>{},{required:true,min:cfg.start,max:cfg.end});
      const move=$('button','Перенести','btn');move.type='submit';
      const fields=$('div',null,'regime-move-fields');fields.append(field('Новая дата',moveDate),move);form.append(fields);
      form.onsubmit=e=>{e.preventDefault();apply('move',moveDate.value);};
    }
    actionSheet.append(form);actionSheet.showModal();
  }
  function renderDay(board,c,calendar,t,{quick=false}={}){
    const d=selectedDay&&inRange(selectedDay,c.start,c.end)?selectedDay:t<c.start?c.start:t>c.end?c.end:t;
    const head=$('div',null,'regime-bar');const title=$('h2',(d===t?'Сегодня · ':'')+pretty(d,{weekday:'long',day:'numeric',month:'long'}));title.dataset.regimeDay=d;
    const controls=$('div',null,'regime-controls'),before=button('‹','','ghost'),after=button('›','','ghost');
    before.ariaLabel='Предыдущий день';after.ariaLabel='Следующий день';
    before.disabled=d<=c.start;after.disabled=d>=c.end;before.onclick=()=>showDay(C.shift(d,-1));after.onclick=()=>showDay(C.shift(d,1));
    controls.append(before,after);head.append(title);if(!quick)head.append(controls);board.append(head);
    if(t<c.start)board.append($('p','Пока это просмотр. Галочки откроются с '+pretty(c.start)+'.','small'));
    const entries=calendar.byShown.get(d)||[];
    const moving=calendar.out.filter(e=>e.moved&&e.origin===d);
    if(quick){const active=entries.filter(item=>!item.paused);if(active.length)board.append($('p','Отмечено '+ratio(active.filter(item=>item.checked).length,active.length),'small regime-quick-count'));}
    const list=$('div',null,'regime-day-list');
    for(const entry of [...entries.filter(e=>!e.row.optional),...entries.filter(e=>e.row.optional),...moving]){
      const {row,origin,shown,paused,moved}=entry;
      const isGhost=moved&&origin===d&&shown!==d;
      const line=$('div',null,'regime-day-row');if(row.optional)line.dataset.optional='';
      if(paused||isGhost){
        const label=$('span',row.title);label.append($('small',paused?'На паузе':'Перенесено на '+pretty(shown),'small'));line.append(label);
      }else line.append(renderCheck(entry,{daily:true}));
      if(row.optional)line.append($('span','по возможности','regime-tag'));
      const opts=button('⋯','','ghost');opts.ariaLabel='Действия: '+row.title;opts.onclick=()=>showOccurrence(entry);if(!quick)line.append(opts);
      list.append(line);
    }
    if(!list.children.length)list.append($('p','На этот день ничего не запланировано.','small'));
    board.append(list);
    if(quick)return;
    const actions=$('div',null,'regime-controls regime-day-actions');
    const canPause=entries.some(e=>!e.paused&&!e.checked);
    const canUnpause=entries.some(e=>c.exceptions?.[e.row.id]?.[e.origin]?.bulk===true);
    if(canPause)actions.append(button('Пауза на день','pause-day','ghost'));
    if(canUnpause)actions.append(button('Отменить паузу дня','unpause-day','ghost'));
    board.append(actions);
  }
  const quickHash='#regime-today';
  const baseTitle=document.title;
  function quickMode(){return location.hash===quickHash;}
  function syncTitle(active){document.title=active?'Режим · Сегодня':baseTitle;}
  function renderQuick(c,t){
    const board=$('section',null,'card regime-card regime-quick-card');
    const full=$('a','Весь режим ↗','regime-quick-link');full.href='#regime';
    if(c&&inRange(t,c.start,c.end)){
      selectedDay=null;
      renderDay(board,c,C.schedule(c),t,{quick:true});
    }else{
      const title=$('h2','Сегодня · '+pretty(t,{weekday:'long',day:'numeric',month:'long'}));
      title.dataset.regimeDay=t;
      board.append(title,$('p',!c?'Если режим уже настроен, войди в свой профиль Планнера через настройки.':t<c.start?'Режим начнётся '+pretty(c.start,{day:'numeric',month:'long'})+'. Галочки появятся в день старта.':'Этот период режима завершён. Итоги доступны в полном режиме.','small'));
    }
    board.append(full);view.append(board);
  }
  function render(){
    if(!view||document.body.dataset.view!=='regime')return;
    view.replaceChildren();
    const c=current(),t=today();lastDate=t;
    const quick=quickMode();page.toggleAttribute('data-regime-quick',quick);
    if(quick){renderQuick(c,t);return;}
    if(preset&&!c){
      const invitation=$('div',null,'card regime-card');
      invitation.append($('h2','Готовое расписание'),$('p',range(preset.start,preset.end)+' · итог '+pretty(preset.review)+'. Сохрани в открытом профиле Планнера.','small'));
      invitation.append(button('Сохранить мой режим','import',''),button('Настроить перед сохранением','edit-preset'));
      view.append(invitation);return;
    }
    if(!c){
      const empty=$('div',null,'card regime-card');empty.append($('h2','Настрой свой режим'),$('p','Выбери даты и пункты. Недели и итоги будут считаться автоматически.','small'),button('Настроить режим','edit',''));view.append(empty);return;
    }
    const calendar=C.schedule(c),s=C.summarize(c,t,calendar);
    const topline=$('section',null,'regime-stats');
    const timeLabel=t<c.start?'До старта':t<=c.end?'Осталось дней':t<c.review?'Отметки завершены':'Итог';
    const timeCount=t<c.start?String(C.difference(c.start,t)):t<=c.end?String(s.remaining):t<c.review?'0':pct(s.done,s.plan);
    const timeDetail=t<=c.end?range(c.start,c.end)+' · '+s.total+' дн.':'Дата итога: '+pretty(c.review);
    const time=card(timeLabel,timeCount,timeDetail);time.dataset.regimeCountdown=timeCount;
    const all=card(t>=c.review?'Итог режима':'Весь период',pct(s.done,s.plan),ratio(s.done,s.plan)+' обязательных отметок');all.dataset.regimeOverall=pct(s.done,s.plan);
    topline.append(time,all,card('По плану к сегодня',pct(s.doneDue,s.due),ratio(s.doneDue,s.due)+' обязательных на сегодня'));
    if(s.totalMoney.plan)topline.append(card('Отложено',money(s.totalMoney.done),'План: '+money(s.totalMoney.plan)));
    view.append(topline);
    const w=week&&inRange(week,C.monday(c.start),C.monday(c.end))?week:C.weekFor(c,t);
    if(week&&w!==week)week=null;
    const board=$('section',null,'card regime-card');
    const activePane=pane||(window.matchMedia('(max-width: 580px)').matches&&inRange(t,c.start,c.end)?'day':'week');
    const tabs=$('div',null,'regime-pane-tabs');
    for(const [id,title] of [['day','Сегодня'],['week','Неделя']]){
      const tab=button(title,id==='day'?'show-today':'show-week',activePane===id?'':'ghost');
      tab.setAttribute('aria-pressed',String(activePane===id&&(id!=='day'||selectedDay===null||selectedDay===t)));tabs.append(tab);
    }
    board.append(tabs);
    if(activePane==='day')renderDay(board,c,calendar,t);
    else {
    const toolbar=$('div',null,'regime-bar');
    const caption=$('h2',range(w,C.shift(w,6)));caption.dataset.regimeWeek=w;
    const prev=button('‹','prev'), next=button('›','next'),jump=button('Текущая неделя','today','ghost');
    prev.disabled=w<=C.monday(c.start);next.disabled=w>=C.monday(c.end);
    prev.setAttribute('aria-label','Предыдущая неделя');next.setAttribute('aria-label','Следующая неделя');
    const controls=$('div',null,'regime-controls');controls.append(prev,jump,next);
    toolbar.append(caption,controls);board.append(toolbar);
    board.append($('p','Отмечай сделанное. Будущие даты откроются в свой день.','small'));
    const table=$('table',null,'regime-table');table.setAttribute('aria-label','Недельная таблица режима');
    const header=$('tr');header.append($('th','Пункт'));
    const days=C.daysOfWeek(w);
    days.forEach((d,i)=>{const h=$('th');h.scope='col';const dateBtn=button(C.DAY_NAMES[i],'','ghost regime-date');dateBtn.append($('small',d.slice(-2)));dateBtn.disabled=!inRange(d,c.start,c.end);dateBtn.ariaLabel='Открыть '+pretty(d);dateBtn.onclick=()=>showDay(d);h.append(dateBtn);if(d===t)h.dataset.today='';header.append(h);});
    const head=$('thead');head.append(header);table.append(head);
    const body=$('tbody');
    for(const [id,r] of C.definitions(c)){
      const byDay=days.map(d=>{
        const there=(calendar.byShown.get(d)||[]).filter(e=>e.row.id===id);
        const left=calendar.byOrigin.get(id+'@'+d);
        if(left?.moved)there.push({...left,ghost:true});
        return there;
      });
      if(!byDay.some(es=>es.length))continue;
      const display=byDay.flat().find(e=>!e.ghost)?.row||r;
      const tr=$('tr'), lab=$('th',display.title);lab.scope='row';
      const detail=[display.detail,display.amount?money(display.amount):'',display.optional?'по возможности':''].filter(Boolean).join(' · ');
      if(detail)lab.append($('small',detail));tr.append(lab);
      days.forEach((d,i)=>{
        const cell=$('td');if(d===t)cell.dataset.today='';
        for(const entry of byDay[i]){
          if(entry.ghost||entry.paused){
            const tag=button(entry.paused?'Ⅱ':'→','','ghost regime-cell-mark');
            tag.ariaLabel=entry.paused?'На паузе: '+entry.row.title:'Перенесено на '+pretty(entry.shown)+': '+entry.row.title;
            tag.onclick=()=>showOccurrence(entry);cell.append(tag);
          }else cell.append(renderCheck(entry));
        }
        if(!byDay[i].length)cell.append($('span','·','regime-empty'));
        tr.append(cell);
      });
      body.append(tr);
    }
    if(!body.children.length){const tr=$('tr'),td=$('td','На эту неделю нет запланированных пунктов.','small');td.colSpan=8;tr.append(td);body.append(tr);}
    table.append(body);
    const scroller=$('div',null,'regime-scroll');scroller.append(table);board.append(scroller);
    }
    view.append(board);
    const report=$('section',null,'card regime-card');
    const reportBar=$('div',null,'regime-bar');reportBar.append($('h2',t>=c.review?'Итог по пунктам':'Готовность по пунктам'),$('span','Итог '+pretty(c.review),'small'));report.append(reportBar);
    if(s.moved||s.paused||s.missed)report.append($('p','Переносы: '+s.moved+' · На паузе: '+s.paused+' · Пропуски: '+s.missed,'small'));
    const grid=$('div',null,'regime-report');
    s.rows.forEach(r=>{
      const label=$('div',null,'regime-progress-label');label.append($('strong',r.title),$('span',r.plan?ratio(r.done,r.plan)+' · '+pct(r.done,r.plan)+(r.optionalDone?' · свободных: '+r.optionalDone:''): 'Отмечено: '+r.optionalDone+' · без нормы','small'));
      const box=$('div',null,'regime-progress');box.append(label);
      if(r.plan){const bar=$('progress');bar.max=r.plan;bar.value=r.done;bar.setAttribute('aria-label',r.title);box.append(bar);}
      grid.append(box);
    });
    if(!s.rows.length)grid.append($('span','Добавь пункты через настройки.','small'));
    report.append(grid);view.append(report);
  }
  function field(label,element){
    const l=$('label',null,'regime-field');l.append($('span',label),element);return l;
  }
  function input(type,value,onInput,props={}){
    const el=$('input');el.type=type;el.value=value;Object.assign(el,props);el.addEventListener('input',()=>onInput(el.value));return el;
  }
  function editDraw(){
    const body=editorBody;body.replaceChildren();
    const dates=$('div',null,'regime-editor-grid');
    [['start','Начало'],['end','Последний день с галочками'],['review','Дата итога']].forEach(([key,label])=>dates.append(field(label,input('date',draft[key],v=>draft[key]=v,{required:true}))));
    body.append(dates);
    if(current()){
      body.append(field('Применить изменения пунктов с',input('date',effective,v=>effective=v,{required:true})));
      body.append($('p','Расписание до этой даты останется прежним. Новые правила заменят последующие. Границы цикла и дата итога меняются для всего режима.','small'));
    }
    const hdr=$('div',null,'regime-bar');hdr.append($('h3','Пункты режима'),button('+ Пункт','add','ghost'));body.append(hdr);
    for(const r of draft.rows){
      const row=$('div',null,'regime-edit-row');
      const heading=$('div',null,'regime-bar');
      const title=$('strong',r.title||'Новый пункт');heading.append(title);
      const opts=$('div',null,'regime-controls');
      const i=draft.rows.indexOf(r);
      for(const [text,delta] of [['↑',-1],['↓',1]]){
        const move=button(text,'','ghost');move.disabled=i+delta<0||i+delta>=draft.rows.length;move.ariaLabel=delta<0?'Переместить выше':'Переместить ниже';
        move.onclick=()=>{[draft.rows[i],draft.rows[i+delta]]=[draft.rows[i+delta],draft.rows[i]];editDraw();};opts.append(move);
      }
      const archive=button(r.archived?'Вернуть':'Убрать','','ghost');archive.onclick=()=>{r.archived=!r.archived;editDraw();};opts.append(archive);
      heading.append(opts);row.append(heading);
      if(r.archived){row.append($('p','Снято с плана. Уже поставленные галочки сохранены.','small'));body.append(row);continue;}
      const grouping=$('div',null,'regime-editor-grid');
      grouping.append(field('Название',input('text',r.title,v=>{r.title=v;title.textContent=v||'Новый пункт';},{required:true,maxLength:80})),
        field('Короткая подпись',input('text',r.detail,v=>r.detail=v,{maxLength:90,placeholder:'Например, 40 мин'})),
        field('Сумма за отметку, ₽',input('number',r.amount||'',v=>r.amount=Number(v),{min:0,max:10000000,step:1,placeholder:'Необязательно'})));
      row.append(grouping);
      const pattern=$('select');[['weekly','По дням недели'],['interval','Раз в N дней'],['once','Один раз']].forEach(([id,label])=>{const option=$('option',label);option.value=id;pattern.append(option);});
      pattern.value=r.type;pattern.onchange=()=>{r.type=pattern.value;if(r.type==='weekly'&&!r.days.length)r.days=[0];editDraw();};
      const selectors=$('div',null,'regime-editor-grid');selectors.append(field('Повтор',pattern));
      if(r.type==='weekly'){
        const days=$('div',null,'regime-editor-days');
        C.DAY_NAMES.forEach((s,i)=>{const label=$('label',s);const toggle=$('input');toggle.type='checkbox';toggle.checked=r.days.includes(i);toggle.onchange=()=>{r.days=toggle.checked?[...r.days,i]:r.days.filter(d=>d!==i);};label.prepend(toggle);days.append(label);});
        selectors.append(field('Дни недели',days));
      }else{
        selectors.append(field(r.type==='interval'?'Первый платёж / первое занятие':'Дата',input('date',r.anchor,v=>r.anchor=v,{required:true})));
        if(r.type==='interval')selectors.append(field('Интервал, дней',input('number',r.every,v=>r.every=Number(v),{min:1,max:365,required:true,step:1})));
      }
      row.append(selectors);
      const label=$('label',' По возможности (не влияет на общий процент)','regime-optional');const check=$('input');check.type='checkbox';check.checked=r.optional;check.onchange=()=>r.optional=check.checked;label.prepend(check);row.append(label);
      body.append(row);
    }
  }
  function openEditor(fromPreset=false){
    draft=copy((fromPreset?preset:current())||C.blank(today()));draftScope=scope();draftToken=JSON.stringify(current()??null);
    effective=current()?(today()<draft.start?draft.start:today()>draft.end?draft.end:today()):draft.start;
    notice.textContent='';editDraw();editor.showModal();
  }
  function setRegime(config){
    C.validate(config);
    state.regime=config;
    if(save()===false)root.toast?.('Не удалось подтвердить сохранение. Проверь статус данных в Планнере.');
    if(preset)clearPreset();
    render();
  }
  function clearPreset(){
    preset=null;
    if(location.hash.startsWith('#regime-setup='))history.replaceState(null,'',location.pathname+location.search+'#regime');
  }
  function setupFromHash(){
    syncTitle(quickMode());
    if(quickMode()){pane=null;openPlannerView('regime');return;}
    if(location.hash.startsWith('#regime-setup=')){
      try{preset=C.decodePreset(location.hash.slice('#regime-setup='.length));}catch(error){root.toast?.('Ссылка на расписание не прочиталась.');}
      openPlannerView('regime');render();
    }else if(location.hash==='#regime'){pane=null;openPlannerView('regime');}
    else if(page?.hasAttribute('data-regime-quick'))render();
  }
  root.initPlannerRegime=function(){
    if(page)return;
    page=document.getElementById('regime');view=page.querySelector('[data-regime-content]');editor=page.querySelector('dialog');editorBody=editor.querySelector('[data-regime-editor-body]');notice=editor.querySelector('[data-regime-error]');
    actionSheet=$('dialog');actionSheet.className='regime-action-dialog';actionSheet.setAttribute('aria-labelledby','regimeActionTitle');page.append(actionSheet);
    const open=openPlannerView;openPlannerView=function(id){
      open(id);
      if(id==='regime'){syncTitle(quickMode());week=null;selectedDay=null;render();}
      else if(quickMode())syncTitle(false);
    };
    const workspace=renderWorkspace;renderWorkspace=function(){workspace();render();};
    page.addEventListener('click',e=>{
      const action=e.target.closest('[data-regime-action]')?.dataset.regimeAction;
      if(['prev','next','today'].includes(action))navigate(action);
      if(action==='show-today')showDay();
      if(action==='show-week'){pane='week';render();}
      if(action==='pause-day'||action==='unpause-day'){
        const d=view.querySelector('[data-regime-day]')?.dataset.regimeDay;
        if(d&&current())setRegime(C.dayPause(copy(current()),d,action==='unpause-day'));
      }
      if(action==='close-action')actionSheet.close();
      if(action==='edit')openEditor();
      if(action==='edit-preset'&&!current()&&preset)openEditor(true);
      if(action==='import'&&!current()&&preset)setRegime(copy(preset));
      if(action==='close')editor.close();
      if(action==='add'&&draft.rows.length<50){
        draft.rows.push({id:'item-'+crypto.randomUUID(),title:'',detail:'',optional:false,archived:false,amount:0,type:'weekly',days:[0],anchor:draft.start,every:14});editDraw();
        editorBody.querySelector('.regime-edit-row:last-child input[type=text]')?.focus();
      }
    });
    editor.querySelector('form').addEventListener('submit',e=>{
      e.preventDefault();
      try{
        if(draftScope!==scope()||draftToken!==JSON.stringify(current()??null))throw new Error('Профиль или данные изменились. Закрой настройки и открой их снова.');
        draft.rows=draft.rows.filter(r=>!r.archived||r.title.trim()).map(r=>({...r,title:r.title.trim(),detail:r.detail.trim()}));
        setRegime(current()?C.versionEdit(current(),copy(draft),effective):copy(draft));editor.close();
      }catch(error){notice.textContent=error.message;}
    });
    view.addEventListener('change',e=>{
      const input=e.target.closest('input[data-row][data-date]');if(!input||input.disabled)return;
      if(!current())return;
      const c=copy(current()),id=input.dataset.row,origin=input.dataset.origin,shown=input.dataset.date;
      if(quickMode()&&shown!==today()){render();return;}
      const entry=C.schedule(c).byOrigin.get(id+'@'+origin);
      if(!entry||entry.paused||entry.shown!==shown||shown>today())return;
      const checked=new Set(c.checks[id]||[]);if(input.checked)checked.add(origin);else checked.delete(origin);
      c.checks[id]=[...checked].sort();setRegime(c);
      view.querySelector('input[data-row="'+id+'"][data-origin="'+origin+'"]')?.focus({preventScroll:true});
    });
    root.addEventListener('hashchange',setupFromHash);
    document.addEventListener('planner:scope-change',()=>{if(editor.open)editor.close();if(actionSheet.open)actionSheet.close();week=null;selectedDay=null;render();});
    function tick(){if(today()!==lastDate&&document.body.dataset.view==='regime'){week=null;selectedDay=null;render();}}
    root.setInterval(tick,20000);root.addEventListener('focus',tick);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();});
    Promise.resolve(root.MagicPlannerPersistence?.ready).then(setupFromHash);
  };
  root.renderPlannerRegime=render;
})(window);
