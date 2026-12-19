/* Magic Planner build: 74 */
(function(root){
  'use strict';
  function validateState(snapshot){if(snapshot.settings?.uiDensity!==undefined&&!['compact','comfortable'].includes(snapshot.settings.uiDensity))throw new Error('Некорректная плотность интерфейса.');}
  const Core={validateState};root.PlannerUxCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;if(typeof document==='undefined')return;
  let ready=false,rendering=false,queued=false,observer=null,choiceOwner=null;
  const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  function attention(){const today=document.getElementById('cabinetToday');if(!today)return;let host=document.getElementById('plannerAttention');if(!host){host=document.createElement('div');host.id='plannerAttention';host.className='planner-attention';host.setAttribute('aria-label','Требует внимания');today.before(host);}host.replaceChildren();const finance=root.getFinancePlanningSummary?.(),home=root.getHomeRoutinesSummary?.(),observed={state,scope:scope()};for(const [count,label,open]of [[finance?.plannedCount,'Выплаты · 14 дней',()=>root.PlannerFinancePlanning?.open('forward')],[finance?.reviewCount,'Проверить расходы',()=>root.PlannerFinancePlanning?.open('review')],[home?.dueCount,'Домашние дела',()=>root.PlannerSpaces?.open('misc','homeRoutinesHost')],[home?.shoppingCount,'Покупки',()=>root.PlannerSpaces?.open('misc','homeShoppingHost')],[home?.plantChecksDueCount,'Проверить растения',()=>root.PlannerSpaces?.open('misc','plants')]])if(count>0){const button=document.createElement('button');button.type='button';button.className='btn ghost';button.textContent=label+': '+count;button.onclick=()=>{if(observed.state===state&&observed.scope===scope())open();};host.append(button);}host.hidden=!host.children.length;}
  function profile(){
    const phone=document.body.dataset.device==='phone'||root.innerWidth<=600;
    return {phone,key:'magic-planner:layout:v1:'+scope()+':'+(phone?'phone':root.innerWidth<=1100?'tablet':'desktop')};
  }
  function appearanceForDevice(){
    const {phone,key}=profile();
    let data={};
    try{data=JSON.parse(root.localStorage.getItem(key)||'{}')||{};}catch{}
    const layout=['day','month'].includes(data.layout)?data.layout:'auto',font=data.font==='large'?'large':'normal';
    document.body.dataset.overviewStart=layout==='auto'?(phone?'day':'month'):layout;
    document.body.dataset.readingSize=font;
    const label=document.getElementById('layoutProfile');if(!label)return;
    const device=phone?'телефон':root.innerWidth<=1100?'планшет':'ноутбук';
    label.textContent='На этом устройстве · '+device;
    for(const [id,value]of [['localLayout',layout],['localFont',font]]){
      const select=document.getElementById(id);
      if(select.dataset.profile!==key||document.activeElement!==select)select.value=value;
      select.dataset.profile=key;
    }
  }
  function installActions(card){
    const prefs=document.createElement('div');prefs.className='local-preferences';
    prefs.innerHTML='<h3 id="layoutProfile"></h3><label>Что показывать первым<select id="localLayout"><option value="auto">По размеру экрана</option><option value="day">Сегодня</option><option value="month">Приоритеты месяца</option></select></label><label>Текст<select id="localFont"><option value="normal">Обычный</option><option value="large">Крупнее</option></select></label><small role="status">Эти два параметра остаются в этом браузере.</small>';
    card.append(prefs);
    const layout=prefs.querySelector('#localLayout'),font=prefs.querySelector('#localFont');
    let editing;
    function remember(){editing=profile().key;}
    layout.onfocus=font.onfocus=layout.onpointerdown=font.onpointerdown=remember;
    layout.onchange=font.onchange=()=>{
      const key=profile().key;
      if(editing&&editing!==key){appearanceForDevice();return;}
      try{
        root.localStorage.setItem(key,JSON.stringify({layout:layout.value,font:font.value}));
        prefs.querySelector('small').textContent='Сохранено в этом браузере';
      }catch{prefs.querySelector('small').textContent='Браузер запретил сохранить оформление.';}
      appearanceForDevice();
    };
    root.addEventListener('resize',appearanceForDevice);
    const print=document.getElementById('plannerPrintButton'),gear=document.getElementById('openSettings');
    const capture=document.getElementById('plannerQuickCapture');
    if(!capture)return;
    const actions=document.createElement('details');actions.className='planner-more-actions planner-utility';
    actions.innerHTML='<summary title="Печать, запись и настройки" aria-label="Ещё действия">•••</summary><div class="planner-more-actions-menu"></div>';
    const list=actions.lastElementChild,extra=document.createElement('button');
    extra.type='button';extra.className='btn secondary';extra.textContent='Задача или заметка';
    extra.onclick=()=>root.PlannerLife.openCapture(document.body.dataset.view);
    list.append(extra);if(print)list.append(print);
    if(gear){gear.textContent='Настройки';list.append(gear);}
    capture.after(actions);
    capture.addEventListener('click',event=>{
      const view=document.body.dataset.view;
      if(view==='treasury'&&root.PlannerFinanceWorkspace?.openExpense){
        event.stopImmediatePropagation();root.PlannerFinanceWorkspace.openExpense();
      }else if(view==='work'&&typeof openPlannerScheduleEntry==='function'){
        event.stopImmediatePropagation();openPlannerScheduleEntry(null);
      }
    },true);
  }
  function render(){if(!ready||rendering)return;rendering=true;observer?.disconnect();try{document.body.dataset.density=state.settings.uiDensity||'compact';const capture=document.getElementById('plannerQuickCapture');if(capture){
      const label=({work:'Событие',treasury:'Расход'})[document.body.dataset.view]||'Записать';
      capture.textContent='＋ '+label;capture.title=label==='Записать'?'Записать задачу или заметку':'Добавить · '+label;
      capture.setAttribute('aria-label',capture.title);
    }
    appearanceForDevice();const select=document.getElementById('plannerDensity');if(select&&document.activeElement!==select)select.value=state.settings.uiDensity||'compact';for(const toolbar of document.querySelectorAll('.builder-section-toolbar')){let more=toolbar.querySelector(':scope > .planner-more-actions');if(!more){more=document.createElement('details');more.className='planner-more-actions';more.innerHTML='<summary>Вид</summary><div class="planner-more-actions-menu"></div>';toolbar.append(more);}const menu=more.querySelector('.planner-more-actions-menu');for(const child of [...toolbar.children])if(child!==more&&!child.matches('.builder-section-label,[data-molva-launch-open],[data-materials-open]')){if(child.matches('[data-builder-add]'))child.textContent='+ Добавить блок';menu.append(child);}more.hidden=!menu.children.length;}}
    finally{attention();rendering=false;observer?.observe(document.querySelector('.app')||document.body,{childList:true,subtree:true});}}
  function queue(){if(queued)return;queued=true;Promise.resolve().then(()=>{queued=false;render();});}
  function init(){if(ready)return;const pane=document.getElementById('space-pane-settings-appearance')||document.getElementById('settings'),card=document.createElement('section');card.className='setting';card.innerHTML='<h3>Удобство интерфейса</h3><label>Плотность<select id="plannerDensity"><option value="compact">Компактная</option><option value="comfortable">Свободная</option></select></label><p class="small">В меню «Вид» можно добавить блок, открыть таблицы и настроить рабочие окна.</p>';pane.prepend(card);installActions(card);const select=card.querySelector('select');select.onfocus=()=>{choiceOwner={state,scope:scope()};};select.onpointerdown=select.onfocus;select.onchange=()=>{if(choiceOwner&&(choiceOwner.state!==state||choiceOwner.scope!==scope())){toast('Аккаунт изменился. Открой настройки заново.');render();return;}state.settings.uiDensity=select.value;save();render();};document.addEventListener('click',event=>{for(const menu of document.querySelectorAll('.planner-more-actions[open]'))if(!menu.contains(event.target)||event.target.closest('button'))menu.open=false;});document.addEventListener('keydown',event=>{if(event.key==='Escape')for(const menu of document.querySelectorAll('.planner-more-actions[open]'))menu.open=false;});const oldRender=renderAll,oldOpen=openPlannerView;renderAll=function(){const result=oldRender.apply(this,arguments);render();return result;};openPlannerView=function(){const result=oldOpen.apply(this,arguments);for(const menu of document.querySelectorAll('.planner-more-actions[open]'))menu.open=false;render();return result;};document.addEventListener('planner:scope-change',()=>{choiceOwner=null;queue();});observer=new MutationObserver(records=>{if(records.some(r=>r.target instanceof Element&&(r.target.matches('.builder-section-toolbar')||[...r.addedNodes].some(n=>n instanceof Element&&n.matches('.builder-section-toolbar')))))queue();});ready=true;render();}
  root.initPlannerUx=init;root.PlannerUx={render};
})(typeof globalThis!=='undefined'?globalThis:this);
