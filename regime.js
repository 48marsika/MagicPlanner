/* Magic Planner build: 75 */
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
  function render(){
    if(!view||document.body.dataset.view!=='regime')return;
    view.replaceChildren();
    const c=current(),t=today();lastDate=t;
    if(preset&&!c){
      const invitation=$('div',null,'card regime-card');
      invitation.append($('h2','Готовое расписание'),$('p',range(preset.start,preset.end)+' · итог '+pretty(preset.review)+'. Сохрани в открытом профиле Планнера.','small'));
      invitation.append(button('Сохранить мой режим','import',''),button('Настроить перед сохранением','edit-preset'));
      view.append(invitation);return;
    }
    if(!c){
      const empty=$('div',null,'card regime-card');empty.append($('h2','Настрой свой режим'),$('p','Выбери даты и пункты. Недели и итоги будут считаться автоматически.','small'),button('Настроить режим','edit',''));view.append(empty);return;
    }
    const s=C.summarize(c,t);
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
    days.forEach((d,i)=>{const h=$('th',C.DAY_NAMES[i]);h.scope='col';h.append($('small',d.slice(-2)));if(d===t)h.dataset.today='';header.append(h);});
    const head=$('thead');head.append(header);table.append(head);
    const body=$('tbody');
    for(const r of c.rows){
      const checked=new Set(c.checks[r.id]||[]);
      if(!days.some(d=>C.occurrence(c,r,d,checked)))continue;
      const tr=$('tr'), lab=$('th',r.title);lab.scope='row';
      const detail=[r.detail,r.amount?money(r.amount):'',r.optional?'по возможности':''].filter(Boolean).join(' · ');
      if(detail)lab.append($('small',detail));tr.append(lab);
      days.forEach((d,i)=>{
        const cell=$('td');if(d===t)cell.dataset.today='';
        if(C.occurrence(c,r,d,checked)){
          const label=$('label',null,'regime-check');
          const input=$('input');input.type='checkbox';input.checked=checked.has(d);input.disabled=d>t;input.dataset.row=r.id;input.dataset.date=d;
          input.setAttribute('aria-label',r.title+', '+C.DAY_NAMES[i]+' '+pretty(d));label.append(input);cell.append(label);
        }else cell.append($('span','·','regime-empty'));
        tr.append(cell);
      });
      body.append(tr);
    }
    if(!body.children.length){const tr=$('tr'),td=$('td','На эту неделю нет запланированных пунктов.','small');td.colSpan=8;tr.append(td);body.append(tr);}
    table.append(body);
    const scroller=$('div',null,'regime-scroll');scroller.append(table);board.append(scroller);view.append(board);
    const report=$('section',null,'card regime-card');
    const reportBar=$('div',null,'regime-bar');reportBar.append($('h2',t>=c.review?'Итог по пунктам':'Готовность по пунктам'),$('span','Итог '+pretty(c.review),'small'));report.append(reportBar);
    const grid=$('div',null,'regime-report');
    s.rows.forEach(r=>{
      const label=$('div',null,'regime-progress-label');label.append($('strong',r.title),$('span',r.optional?'Отмечено: '+r.done+' · без нормы':ratio(r.done,r.plan)+' · '+pct(r.done,r.plan),'small'));
      const box=$('div',null,'regime-progress');box.append(label);
      if(!r.optional&&r.plan){const bar=$('progress');bar.max=r.plan;bar.value=r.done;bar.setAttribute('aria-label',r.title);box.append(bar);}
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
    if(location.hash.startsWith('#regime-setup=')){
      try{preset=C.decodePreset(location.hash.slice('#regime-setup='.length));}catch(error){root.toast?.('Ссылка на расписание не прочиталась.');}
      openPlannerView('regime');render();
    }else if(location.hash==='#regime')openPlannerView('regime');
  }
  root.initPlannerRegime=function(){
    if(page)return;
    page=document.getElementById('regime');view=page.querySelector('[data-regime-content]');editor=page.querySelector('dialog');editorBody=editor.querySelector('[data-regime-editor-body]');notice=editor.querySelector('[data-regime-error]');
    const open=openPlannerView;openPlannerView=function(id){open(id);if(id==='regime'){week=null;render();}};
    const workspace=renderWorkspace;renderWorkspace=function(){workspace();render();};
    page.addEventListener('click',e=>{
      const action=e.target.closest('[data-regime-action]')?.dataset.regimeAction;
      if(['prev','next','today'].includes(action))navigate(action);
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
        setRegime(copy(draft));editor.close();
      }catch(error){notice.textContent=error.message;}
    });
    view.addEventListener('change',e=>{
      const input=e.target.closest('input[data-row][data-date]');if(!input||input.disabled)return;
      const c=copy(current()),r=c.rows.find(r=>r.id===input.dataset.row),d=input.dataset.date;
      if(!r||d>today()||!C.occurrence(c,r,d))return;
      const checked=new Set(c.checks[r.id]||[]);if(input.checked)checked.add(d);else checked.delete(d);
      c.checks[r.id]=[...checked].sort();setRegime(c);
      view.querySelector('input[data-row="'+r.id+'"][data-date="'+d+'"]')?.focus({preventScroll:true});
    });
    root.addEventListener('hashchange',setupFromHash);
    document.addEventListener('planner:scope-change',()=>{if(editor.open)editor.close();week=null;render();});
    function tick(){if(today()!==lastDate&&document.body.dataset.view==='regime'){week=null;render();}}
    root.setInterval(tick,20000);root.addEventListener('focus',tick);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();});
    Promise.resolve(root.MagicPlannerPersistence?.ready).then(setupFromHash);
  };
  root.renderPlannerRegime=render;
})(window);
