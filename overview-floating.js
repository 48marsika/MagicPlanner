/* Magic Planner build: 55 */
/* Dashboard previews and movable windows share the existing source DOM and state. */
(function(root){
  'use strict';
  const keys=['today','moment','nextEvent','countdown','monthlyGoals','priorities','yearGoals','development','savings','habits','helper'];
  const labels={moment:'Мой день',nextEvent:'Ближайшее событие',countdown:'Обратный отсчёт',habits:'Привычки',today:'Сегодня',monthlyGoals:'Цели на текущий месяц',priorities:'Приоритет месяца',yearGoals:'Обзор целей',development:'Моё развитие',savings:'Готовность копилок',helper:'Помощник по выплатам',schedule:'Расписание'};
  function layout(value,useSaved=true){
    const source=useSaved&&value?.version===30?value:{};
    return {order:[...new Set([...(Array.isArray(source.order)?source.order:[]).filter(key=>keys.includes(key)),...keys])],hidden:[...new Set((Array.isArray(source.hidden)?source.hidden:[]).filter(key=>keys.includes(key)))]};
  }
  function clampPosition(rect,width,height){return {left:Math.max(0,Math.min(rect.left,Math.max(0,width-Math.min(rect.width||320,width)))),top:Math.max(0,Math.min(rect.top,Math.max(0,height-50)))}}
  const Core={keys:keys.slice(),labels:{...labels},layout,clampPosition};
  root.OverviewFloatingCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;
  const definitions={cabinet:{title:'Кабинет',source:'planning'},goals:{title:'Обзор целей',source:'goals'},development:{title:'Моё развитие',source:'development'},savings:{title:'Готовность копилок',source:'unifiedSavingsHost'},helper:{title:'Помощник по выплатам',source:'salaryPaymentHelper'}};
  const windows=new Map();let initialized=false,rendering=false,queued=false,z=70;
  const get=id=>document.getElementById(id);
  const mobile=()=>document.body.dataset.device==='phone'||(root.matchMedia?.('(max-width:760px)').matches??root.innerWidth<760);
  const editable=element=>element?.matches?.('input,textarea,select,[contenteditable="true"]');
  function front(entry){entry.dialog.style.zIndex=String(++z);}
  function position(entry,left,top){const rect=entry.dialog.getBoundingClientRect(),next=clampPosition({left,top,width:rect.width||620},root.innerWidth,root.innerHeight);entry.dialog.style.left=next.left+'px';entry.dialog.style.top=next.top+'px';entry.dialog.style.margin='0';}
  function returnSource(entry){
    const lease=entry.lease;if(!lease)return;entry.lease=null;
    const {source,marker,wasHidden,wasOpen}=lease;
    if(marker.parentNode)marker.replaceWith(source);source.classList.remove('overview-floating-source');source.hidden=wasHidden;
    if(source.tagName==='DETAILS')source.open=wasOpen;
    if(entry.key==='cabinet'&&get('cabinetPeriod')){
      const heading=get('cabinet')?.querySelector('.dashboard-heading');if(heading)heading.append(get('cabinetPeriod').parentElement);
    }
  }
  function close(entry,restoreFocus=true){
    if(!entry)return;
    returnSource(entry);entry.dialog.classList.remove('is-minimized','is-maximized');entry.dialog.setAttribute('aria-modal','false');
    if(entry.dialog.open)entry.dialog.close();
    if(restoreFocus&&entry.opener?.isConnected)entry.opener.focus({preventScroll:true});
    renderOverviewFloatingWindows();
  }
  function refreshSource(entry){
    if(!entry.lease||editable(document.activeElement)&&entry.lease.source.contains(document.activeElement))return;
    if(entry.key==='cabinet')renderPlannerCabinet();
    if(entry.key==='goals')renderGoals();
    if(entry.key==='development')renderDevelopment();
    if(entry.key==='savings')renderTreasuryTable();
    if(entry.key==='helper')renderSalaryPaymentHelper();
    definitions[entry.key]?.refresh?.();
  }
  function makeWindow(key){
    const definition=definitions[key],dialog=document.createElement('dialog');dialog.id='overviewWindow-'+key;dialog.className='overview-floating-window';dialog.dataset.floatingKey=key;dialog.setAttribute('aria-labelledby','overviewWindowTitle-'+key);
    const bar=document.createElement('header');bar.className='overview-window-bar';bar.tabIndex=0;bar.setAttribute('aria-label',definition.title+'. Alt и стрелки — переместить окно.');
    const title=document.createElement('h2');title.id='overviewWindowTitle-'+key;title.textContent=definition.title;
    const controls=document.createElement('div');controls.className='overview-window-controls';
    const minimize=document.createElement('button');minimize.type='button';minimize.className='btn ghost';minimize.textContent='−';minimize.title='Свернуть';minimize.setAttribute('aria-label','Свернуть окно');minimize.dataset.windowMinimize='';
    const maximize=document.createElement('button');maximize.type='button';maximize.className='btn ghost';maximize.textContent='□';maximize.title='Развернуть';maximize.setAttribute('aria-label','Развернуть окно');maximize.dataset.windowMaximize='';
    const exit=document.createElement('button');exit.type='button';exit.className='btn ghost';exit.textContent='×';exit.title='Закрыть';exit.setAttribute('aria-label','Закрыть окно');exit.dataset.windowClose='';
    controls.append(minimize,maximize,exit);bar.append(title,controls);const content=document.createElement('div');content.className='overview-window-content';dialog.append(bar,content);(get(definition.parent)||document.body).append(dialog);
    const entry={key,dialog,bar,content,lease:null,opener:null};windows.set(key,entry);
    exit.onclick=()=>close(entry);
    minimize.onclick=()=>{const minimized=dialog.classList.toggle('is-minimized');minimize.setAttribute('aria-label',minimized?'Восстановить окно':'Свернуть окно');minimize.title=minimized?'Восстановить':'Свернуть';front(entry);};
    maximize.onclick=()=>{const maximized=dialog.classList.toggle('is-maximized');dialog.classList.remove('is-minimized');maximize.setAttribute('aria-label',maximized?'Вернуть размер':'Развернуть окно');front(entry);};
    dialog.addEventListener('pointerdown',()=>front(entry));dialog.addEventListener('focusin',()=>front(entry));
    dialog.addEventListener('cancel',event=>{event.preventDefault();close(entry);});
    dialog.addEventListener('close',()=>{returnSource(entry);dialog.classList.remove('is-minimized','is-maximized');});
    dialog.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&event.target.closest('dialog')===dialog){event.preventDefault();event.stopPropagation();close(entry);}
    });
    bar.addEventListener('keydown',event=>{
      if(!event.altKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)||mobile())return;
      event.preventDefault();dialog.classList.remove('is-maximized');const rect=dialog.getBoundingClientRect(),step=event.shiftKey?50:10;
      position(entry,rect.left+(event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0),rect.top+(event.key==='ArrowDown'?step:event.key==='ArrowUp'?-step:0));remember(entry,windowOwner());
    });
    let drag=null;
    bar.addEventListener('pointerdown',event=>{
      if(mobile()||event.button!==0||event.target.closest('button,input,textarea,select'))return;
      const rect=dialog.getBoundingClientRect();dialog.classList.remove('is-maximized');drag={x:event.clientX,y:event.clientY,left:rect.left,top:rect.top,pointer:event.pointerId,owner:windowOwner()};bar.setPointerCapture?.(event.pointerId);event.preventDefault();front(entry);
    });
    bar.addEventListener('pointermove',event=>{if(drag&&event.pointerId===drag.pointer)position(entry,drag.left+event.clientX-drag.x,drag.top+event.clientY-drag.y);});
    const end=()=>{if(drag)remember(entry,drag.owner);drag=null};bar.addEventListener('pointerup',end);bar.addEventListener('pointercancel',()=>{drag=null});
    let resizing=null;
    dialog.addEventListener('pointerdown',event=>{const r=dialog.getBoundingClientRect();if(!mobile()&&event.clientX>=r.right-22&&event.clientY>=r.bottom-22)resizing=windowOwner();});
    dialog.addEventListener('pointerup',()=>{if(resizing)remember(entry,resizing);resizing=null;});
    dialog.addEventListener('pointercancel',()=>{resizing=null;});
    return entry;
  }
  function windowOwner(){return {state,scope:root.MagicPlannerPersistence?.getScope?.()||'local'};}
  function remember(entry,owner){
    if(!owner||owner.state!==state||owner.scope!==(root.MagicPlannerPersistence?.getScope?.()||'local')||mobile()||!entry.dialog.open||entry.dialog.classList.contains('is-maximized'))return;
    const r=entry.dialog.getBoundingClientRect(),left=parseFloat(entry.dialog.style.left)||r.left,top=parseFloat(entry.dialog.style.top)||r.top;
    const next={left:Math.max(0,Math.round(left)),top:Math.max(0,Math.round(top)),width:Math.max(280,Math.round(r.width||620)),height:Math.max(180,Math.round(r.height||500))};
    if(JSON.stringify(state.settings.floatingWindows?.[entry.key])===JSON.stringify(next))return;
    state.settings.floatingWindows={...(state.settings.floatingWindows||{}),[entry.key]:next};save();
  }
  function restoreGeometry(entry){
    for(const key of ['left','top','width','height','margin'])entry.dialog.style.removeProperty(key);
    const r=state.settings.floatingWindows?.[entry.key];if(!r||mobile())return;
    const width=Math.min(r.width,Math.max(280,root.innerWidth-24)),height=Math.min(r.height,Math.max(180,root.innerHeight-24));
    entry.dialog.style.width=width+'px';entry.dialog.style.height=height+'px';
    position(entry,Math.max(0,Math.min(r.left,root.innerWidth-width)),Math.max(0,Math.min(r.top,root.innerHeight-50)));
  }
  function register(key,definition){
    if(typeof key!=='string'||!/^[a-z][a-zA-Z0-9-]{0,40}$/.test(key)||!definition||typeof definition.title!=='string'||typeof definition.source!=='string'||definitions[key])return false;
    definitions[key]=definition;return true;
  }
  function setTitle(key,title){if(!definitions[key]||typeof title!=='string'||!title.trim()||title.length>240)return;definitions[key].title=title;const entry=windows.get(key);if(entry){get('overviewWindowTitle-'+key).textContent=title;entry.bar.setAttribute('aria-label',title+'. Alt и стрелки — переместить окно.');}}
  function openOverviewWindow(key){
    if(!initialized||!definitions[key])return null;
    const entry=windows.get(key)||makeWindow(key);entry.opener=document.activeElement;
    if(entry.dialog.open){entry.dialog.classList.remove('is-minimized');front(entry);entry.bar.focus();return entry.dialog;}
    const source=get(definitions[key].source);if(!source)return null;
    const existing=[...windows.values()].find(other=>other!==entry&&other.lease?.source===source);if(existing)close(existing,false);
    if(mobile())for(const other of windows.values())if(other!==entry&&other.dialog.open)close(other,false);
    const marker=document.createComment('floating '+key+' source');source.before(marker);
    entry.lease={source,marker,wasHidden:source.hidden,wasOpen:source.open};entry.content.append(source);source.hidden=false;source.classList.add('overview-floating-source');if(source.tagName==='DETAILS')source.open=true;
    if(key==='helper')helperPaymentPeriod=cabinetPeriod;
    entry.dialog.dataset.mobile=String(mobile());entry.dialog.setAttribute('aria-modal',String(mobile()));
    if(mobile())entry.dialog.showModal();else if(typeof entry.dialog.show==='function')entry.dialog.show();else entry.dialog.setAttribute('open','');
    restoreGeometry(entry);front(entry);refreshSource(entry);entry.bar.focus({preventScroll:true});return entry.dialog;
  }
  function queue(){if(queued||!initialized)return;queued=true;setTimeout(()=>{queued=false;renderOverviewFloatingWindows();},0);}
  function makeOverview(){
    const host=get('cabinetBlocks'),legacy=document.createElement('div');legacy.id='overviewLegacySources';legacy.hidden=true;legacy.dataset.printIgnore='';document.body.append(legacy);
    for(const child of [...host.children])if(!keys.includes(child.dataset.cabinetBlock))legacy.append(child);
    const helper=document.createElement('article');helper.className='card cabinet-card';helper.dataset.cabinetBlock='helper';helper.innerHTML='<div class="cabinet-card-heading"><h2>Помощник по выплатам</h2><button class="cabinet-link" type="button" data-overview-window="helper">Открыть окно ›</button></div><div id="overviewPaymentHelperSummary"></div>';host.append(helper);
    const schedule=document.createElement('article');schedule.id='plannerScheduleHost';schedule.className='card cabinet-card';schedule.dataset.cabinetBlock='schedule';host.append(schedule);
    for(const key of keys){const card=[...host.children].find(child=>child.dataset.cabinetBlock===key);if(!card)continue;const heading=card.querySelector('h2');if(heading)heading.textContent=labels[key];host.append(card);}
    for(const [key,windowKey]of [['yearGoals','goals'],['development','development']]){
      const card=host.querySelector('[data-cabinet-block="'+key+'"]');let button=card.querySelector('.cabinet-card-heading .cabinet-link');
      if(!button){button=document.createElement('button');button.type='button';button.className='cabinet-link';card.append(button);}
      button.removeAttribute('data-cabinet-target');button.dataset.overviewWindow=windowKey;button.textContent='Открыть окно ›';button.setAttribute('aria-haspopup','dialog');
    }
    const savingsCard=host.querySelector('[data-cabinet-block="savings"]');
    let savingsLink=get('overviewSavingsLink');
    if(!savingsLink){savingsLink=document.createElement('button');savingsLink.id='overviewSavingsLink';savingsLink.type='button';savingsLink.className='cabinet-link';savingsCard.append(savingsLink);}
    savingsLink.removeAttribute('data-cabinet-target');savingsLink.dataset.overviewWindow='savings';savingsLink.setAttribute('aria-haspopup','dialog');savingsLink.textContent='Открыть окно накоплений ›';
    const controls=get('cabinetLayoutOpen').parentElement,helperButton=document.createElement('button');helperButton.id='overviewHelperOpen';helperButton.type='button';helperButton.className='btn ghost';helperButton.textContent='▤';helperButton.title='Помощник по выплатам';helperButton.setAttribute('aria-label','Открыть помощник по выплатам');helperButton.dataset.overviewWindow='helper';
    const cabinetButton=document.createElement('button');cabinetButton.id='overviewCabinetOpen';cabinetButton.type='button';cabinetButton.className='btn secondary';cabinetButton.textContent='Кабинет';cabinetButton.dataset.overviewWindow='cabinet';cabinetButton.setAttribute('aria-haspopup','dialog');controls.append(helperButton,cabinetButton);get('cabinetDebtOpen').hidden=true;
    Object.keys(cabinetBlockLabels).forEach(key=>delete cabinetBlockLabels[key]);Object.assign(cabinetBlockLabels,labels);
    normalizedCabinetLayout=function(value=state.cabinetLayout){
      if(arguments.length)return layout({...value,version:30});
      return layout(value);
    };
    renderCabinetLayout();
  }
  function renderOverviewFloatingWindows(){
    if(!initialized||rendering)return;rendering=true;
    try{
      const helper=get('overviewPaymentHelperSummary'),period=cabinetPeriod,record=state.salaryPaymentHelper?.[period]||{};
      let total=0,done=0,planned=0,paid=0;
      for(const group of salaryHelperGroups){if(state.salaryHelperWindowEdits?.[group.id]?.deleted)continue;for(const item of helperGroupItems(group)){total++;planned+=Math.round((item.amount||0)*100);if(record[helperPaymentKey(group.id,item.id)]?.checked){done++;paid+=Math.round((item.amount||0)*100);}}}
      helper.innerHTML=cabinetProgress('Отмечено пунктов',done,total)+'<p class="small">'+budgetMoney(paid)+' из '+budgetMoney(planned)+' · '+esc(mandatoryMonthTitle(period))+'</p>';
      const development=get('cabinetDevelopment'),summary=typeof getDevelopmentSummary==='function'?getDevelopmentSummary(period):null;
      if(summary?.training)development.innerHTML=cabinetProgress('Готовность материалов',summary.training.done,summary.training.total)+'<p class="small">Готово '+summary.training.done+' из '+summary.training.total+'</p>';
      const link=get('overviewSavingsLink');if(link){link.removeAttribute('data-cabinet-target');link.dataset.overviewWindow='savings';link.textContent='Открыть окно накоплений ›';}
      renderCabinetLayout();for(const entry of windows.values())if(entry.dialog.open)refreshSource(entry);
    }finally{rendering=false;}
  }
  function initOverviewFloatingWindows(){
    if(initialized)return;initialized=true;makeOverview();
    const previousOpen=openPlannerView,previousShortcut=openCabinetShortcut,previousFloating=openCabinetFloating,previousRender=renderAll,previousRefresh=refreshOpenCabinet,previousSave=save;
    openPlannerView=function(view){
      if(view==='development')close(windows.get('development'),false);
      if(view==='treasury'){close(windows.get('savings'),false);close(windows.get('helper'),false);}
      return previousOpen(view);
    };
    openCabinetShortcut=function(target){if(target==='goals')return openOverviewWindow('goals');return previousShortcut(target);};
    openCabinetFloating=function(target){const alias={helper:'helper',savings52:'savings',body:'development'};return alias[target]?openOverviewWindow(alias[target]):previousFloating(target);};
    renderAll=function(...args){const result=previousRender(...args);renderOverviewFloatingWindows();return result;};
    refreshOpenCabinet=function(...args){const result=previousRefresh(...args);renderOverviewFloatingWindows();return result;};
    save=function(...args){const result=previousSave(...args);queue();return result;};
    document.addEventListener('click',event=>{const button=event.target.closest('[data-overview-window]');if(button){event.preventDefault();openOverviewWindow(button.dataset.overviewWindow);}});
    document.addEventListener('planner:scope-change',()=>{for(const entry of windows.values())close(entry,false);queue();});
    root.addEventListener('resize',()=>{for(const entry of windows.values())if(entry.dialog.open&&!mobile()){const rect=entry.dialog.getBoundingClientRect();position(entry,rect.left,rect.top);}});
    renderOverviewFloatingWindows();
  }
  root.openOverviewWindow=openOverviewWindow;root.renderOverviewFloatingWindows=renderOverviewFloatingWindows;root.initOverviewFloatingWindows=initOverviewFloatingWindows;
  root.OverviewFloatingWindows={register,setTitle,open:openOverviewWindow,close:key=>close(windows.get(key)),isOpen:key=>!!windows.get(key)?.dialog.open,isReady:()=>initialized};
})(typeof globalThis!=='undefined'?globalThis:this);
