/* Magic Planner build: 48 */
/* Profile pages share their original editors and records; no migration on read. */
(function(root){
  'use strict';
  const definitions={
    work:{default:'schedule',blocks:'materials',areas:[['schedule','Расписание'],['materials','Задачи и материалы'],['load','Нагрузка']]},
    development:{default:'learning',blocks:'notes',areas:[['learning','Учебный план'],['practice','Занятия и привычки'],['notes','Материалы']]},
    self:{default:'maps',blocks:'care',areas:[['maps','Карты мыслей'],['goals','Мои цели'],['care','Самочувствие и дневник']]},
    personal:{default:'plans',blocks:'plans',areas:[['plans','Личные планы'],['events','События'],['trips','Поездки']]},
    projects:{default:'portfolio',blocks:'decisions',areas:[['portfolio','Активные проекты'],['tasks','Этапы и задачи'],['decisions','Материалы и решения']]},
    misc:{default:'routines',blocks:'routines',areas:[['routines','Домашние дела'],['shopping','Покупки'],['plants','Растения и уход']]},
    other:{default:'inbox',blocks:'ideas',areas:[['inbox','Входящие'],['ideas','Отложенные идеи'],['reference','Справки и таблицы']]},
    settings:{default:'appearance',blocks:'backup',areas:[['appearance','Оформление и меню'],['sync','Синхронизация'],['backup','Копии и восстановление']]}
  };
  const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
  const safe=v=>typeof v==='string'&&v.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
  function validateMap(value,max,label){if(value===undefined)return; if(!plain(value)||Object.keys(value).length>max||Object.entries(value).some(([k,v])=>!safe(k)||!safe(v)))throw new Error('Некорректные '+label+'.');}
  function areaFor(section,block){const area=block?.workspaceAreas?.[section],def=definitions[section];return def?.areas.some(([id])=>id===area)?area:def?.blocks||null;}
  const Core={definitions,areaFor,validateAreas:v=>validateMap(v,20,'секции блока'),validatePanels:v=>validateMap(v,100,'вкладки разделов')};
  root.PlannerSpacesCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;
  let ready=false,rendering=false,queued=false,baseOpen,baseGoTo;
  const selected=new Map(),pages=new Map(),get=id=>document.getElementById(id);
  const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()}),current=o=>o&&o.state===state&&o.scope===scope();
  const areas=section=>(definitions[section]?.areas||[]).map(([id,label])=>({id,label}));
  const defaultArea=section=>definitions[section]?.blocks||null;
  function currentArea(section){const def=definitions[section];if(!def)return null;const value=selected.get(section)||state.settings.workspacePanels?.[section];return def.areas.some(([id])=>id===value)?value:def.default;}
  function blocks(){return typeof builderConfig==='function'?builderConfig():{sections:[],blocks:[]};}
  function sharedHost(section){return [...get(section)?.querySelectorAll('.builder-section-blocks')||[]].find(n=>n.dataset.builderSection===section);}
  function choose(section,area,persist=false){
    if(!definitions[section]?.areas.some(([id])=>id===area))return false;
    selected.set(section,area);const page=pages.get(section);
    if(page){for(const [id,pane]of page.panes){pane.hidden=id!==area;page.nav.querySelector('[data-space-area="'+id+'"]').setAttribute('aria-selected',String(id===area));}}
    if(section==='personal'&&['plans','events'].includes(area)){
      plannerCabinetMode=area==='events'?'month':'week';renderPlannerCabinet();
      if(get('planning'))get('planning').hidden=false;
    }
    if(persist&&state.settings.workspacePanels?.[section]!==area){state.settings.workspacePanels={...(state.settings.workspacePanels||{}),[section]:area};save();}
    render();return true;
  }
  function closeLeaseFor(section){
    const key={personal:'cabinet',self:'goals',development:'development'}[section];if(key&&root.OverviewFloatingWindows?.isOpen(key))root.OverviewFloatingWindows.close(key);
  }
  function open(section,target){
    if(!get(section))return false;closeLeaseFor(section);
    const record=target?blocks().blocks.find(b=>b.id===target):null;
    if(record&&definitions[section])selected.set(section,areaFor(section,record));
    if(section==='misc'&&target==='plants')selected.set(section,'plants');
    const node=record?null:target?get(target):null;
    const pane=node?.closest('.planner-space-pane');if(pane)selected.set(section,pane.dataset.spaceArea);
    baseOpen(section);
    if(definitions[section])choose(section,currentArea(section));
    if(record){root.PlannerWorkspaceTools?.setFilter?.(section,{query:'',type:'all'});render();const item=[...get(section).querySelectorAll('[data-builder-instance]')].find(n=>n.dataset.builderInstance===target);if(item){item.scrollIntoView({block:'start'});item.tabIndex=-1;item.focus({preventScroll:true});}}
    else if(section==='misc'&&target==='plants')root.OverviewFloatingWindows.open('housePlants');
    else if(target&&get(target))baseGoTo(target);
    return true;
  }
  function makePage(section){
    const page=get(section),def=definitions[section];if(!page)return;
    const nav=document.createElement('div');nav.className='planner-space-tabs';nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Секции раздела');nav.dataset.printIgnore='';
    const host=document.createElement('div');host.className='planner-space-panels';
    const panes=new Map();
    for(const [id,label]of def.areas){
      const tab=document.createElement('button');tab.type='button';tab.className='btn secondary';tab.id='space-tab-'+section+'-'+id;tab.dataset.spaceArea=id;tab.setAttribute('role','tab');tab.setAttribute('aria-controls','space-pane-'+section+'-'+id);tab.textContent=label;
      const pane=document.createElement('section');pane.id='space-pane-'+section+'-'+id;pane.className='planner-space-pane';pane.dataset.spaceSection=section;pane.dataset.spaceArea=id;pane.setAttribute('role','tabpanel');pane.setAttribute('aria-labelledby',tab.id);pane.hidden=true;
      const empty=document.createElement('div');empty.className='planner-space-empty';empty.dataset.spaceEmpty='';empty.hidden=true;
      const text=document.createElement('p');text.textContent={shopping:'Составь список покупок.',trips:'Сохрани маршрут, даты и важные детали поездки.',routines:'Собери регулярные дела дома.',ideas:'Запиши идею — решение можно принять позже.',reference:'Сохрани нужную справку или таблицу.',care:'Добавь запись в дневник или заметку о себе.',notes:'Сохрани конспект, книгу или полезный материал.',decisions:'Запиши решение, ссылку или материал проекта.',materials:'Добавь рабочую задачу, заметку или таблицу.'}[id]||'Добавь свой блок в эту секцию.';
      const add=document.createElement('button');add.type='button';add.className='btn secondary';add.textContent='+ Добавить';add.onclick=()=>openTemplates(section,id);empty.append(text,add);pane.append(empty);
      panes.set(id,pane);nav.append(tab);host.append(pane);tab.onclick=()=>choose(section,id,true);
    }
    nav.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const ids=def.areas.map(x=>x[0]),at=ids.indexOf(currentArea(section)),next=e.key==='Home'?0:e.key==='End'?ids.length-1:(at+(e.key==='ArrowRight'?1:-1)+ids.length)%ids.length;choose(section,ids[next],true);nav.querySelector('[data-space-area="'+ids[next]+'"]').focus();};
    const heading=[...page.children].find(n=>n.matches('.dashboard-heading'))||page.querySelector(':scope > .card');
    if(heading)heading.after(nav,host);else page.append(nav,host);
    const shared=sharedHost(section);if(shared)page.append(shared);
    page.dataset.plannerSpace=section;pages.set(section,{page,nav,host,panes});
  }
  function put(section,area,node){if(node)pages.get(section)?.panes.get(area)?.append(node);}
  function move(section,area,id){put(section,area,get(id));}
  function openTemplates(section,area){
    if(root.PlannerWorkspaceTools?.openTemplates)return root.PlannerWorkspaceTools.openTemplates(section,area);
    if(typeof builderOpenEditor==='function')builderOpenEditor(null,'note',section);
  }
  function nativeSources(){
    move('work','schedule','plannerScheduleHost');move('work','load','plannerWorkloadHost');
    move('development','learning','developmentTraining');move('development','practice','developmentLegacyDetails');move('development','practice','habits');if(get('habits'))get('habits').hidden=false;
    const trainingFilter=document.createElement('label');trainingFilter.textContent='Направление';const context=document.createElement('select');context.id='spaceTrainingContext';context.setAttribute('aria-label','Направление учебного плана');for(const [value,label]of [['all','Все'],['work','По работе'],['personal','Личное']]){const option=document.createElement('option');option.value=value;option.textContent=label;context.append(option);}trainingFilter.append(context);get('developmentTraining').querySelector('.development-training-filters').prepend(trainingFilter);context.onchange=()=>developmentRenderTraining();
    move('self','maps','plannerMindmapHost');move('self','goals','goals');move('self','goals','monthlyGoalBox');move('self','goals','goalLinksHost');
    move('self','care','developmentBodyHost');
    const care=pages.get('self').panes.get('care'),month=document.createElement('label');month.className='planner-space-care-month';month.textContent='Месяц замеров ';const input=document.createElement('input');input.type='month';input.id='spaceCareMonth';input.min='1900-01';input.max='9998-12';input.onchange=()=>developmentSetPeriod(input.value);month.append(input);care.prepend(month);
    move('personal','plans','planning');move('personal','events','month');
    const planning=get('planning');if(planning){planning.hidden=false;planning.classList.remove('overview-cabinet-source');planning.querySelector('.dashboard-heading').hidden=true;planning.querySelector('.planning-tabs').hidden=true;}
    const inbox=get('inboxForm')?.closest('details');if(inbox){inbox.id='plannerInboxSource';inbox.hidden=false;put('other','inbox',inbox);}
    put('projects','portfolio',get('projects').querySelector('.project-board-row'));move('projects','tasks','molvaBoard');
    move('misc','plants','plants');
    root.OverviewFloatingWindows.register('housePlants',{title:'♧ Растения',source:'plants',refresh:()=>renderHouseplants()});get('plants').hidden=true;
    const plantsButton=document.createElement('button');plantsButton.id='spaceOpenPlants';plantsButton.type='button';plantsButton.className='btn secondary space-plant-button';plantsButton.textContent='♧ Растения';plantsButton.onclick=()=>open('misc','plants');pages.get('misc').panes.get('plants').prepend(plantsButton);
    if(get('plannerOpenWeekReport'))get('plannerOpenWeekReport').textContent='Нагрузка';
    const settings=get('settings'),old=settings.querySelector(':scope > .card');
    for(const item of [...settings.querySelectorAll('.setting')]){const area=item.querySelector('#exportBtn')?'backup':item.id==='plannerRecovery'?'sync':'appearance';put('settings',area,item);}
    if(old)old.hidden=true;
    const sync=pages.get('settings').panes.get('sync'),login=document.createElement('button');login.type='button';login.className='btn secondary';login.textContent='Аккаунт и синхронизация';login.onclick=()=>{const button=get('openPlannerLogin')||get('cloudStatus');button?.click();};sync.append(login);
    const menu=document.createElement('button');menu.type='button';menu.className='btn secondary';menu.textContent='Настроить меню';menu.onclick=()=>get('builderConfigureMenu')?.click();pages.get('settings').panes.get('appearance').prepend(menu);
    for(const id of ['workSummary','personalSummary'])get(id)?.closest('.card')?.remove();
  }
  function assignArea(section,id,area,observed,before){
    if(!current(observed))throw new Error('Аккаунт изменился. Открой запись заново.');
    const result=root.PlannerBuilder.mutate(config=>{const block=BuilderBlocksCore.find(config,id);if((block.workspaceAreas?.[section]??null)!==before)throw new Error('Секция уже изменена. Повтори действие.');block.workspaceAreas={...(block.workspaceAreas||{}),[section]:area};},{scope:observed.scope});
    if(result?.ok===false)throw new Error(result.message);
    if(typeof undoStack!=='undefined'){
      undoStack.push({label:'Секция блока изменена',restore:()=>{if(!current(observed))return {ok:false,message:'Открой нужный аккаунт.'};try{const result=root.PlannerBuilder.mutate(config=>{const block=BuilderBlocksCore.find(config,id);if(block.workspaceAreas?.[section]!==area)throw new Error('Секция уже изменена.');if(before===null)delete block.workspaceAreas[section];else block.workspaceAreas[section]=before;if(!Object.keys(block.workspaceAreas).length)delete block.workspaceAreas;},{scope:observed.scope});return result?.ok===false?result:{ok:true};}catch(e){return {ok:false,message:e.message};}}});if(undoStack.length>20)undoStack.shift();updateUndoBar();
    }
  }
  function decorateBlocks(section,config){
    const host=sharedHost(section),def=definitions[section];if(!host||!def)return;
    const placement=config.sections.find(s=>s.id===section),visibleIds=(placement?.blocks||[]).filter(id=>areaFor(section,config.blocks.find(b=>b.id===id))===currentArea(section));
    let activeCount=0;
    for(const article of host.querySelectorAll('[data-builder-instance]')){
      const block=config.blocks.find(x=>x.id===article.dataset.builderInstance);if(!block)continue;
      const area=areaFor(section,block),excluded=area!==currentArea(section);article.dataset.spaceAreaExcluded=String(excluded);if(!excluded)activeCount++;
      const header=article.querySelector('.builder-block-actions');if(!header)continue;
      for(const button of header.querySelectorAll('[data-builder-block-move]')){const at=visibleIds.indexOf(block.id),next=at+Number(button.dataset.builderBlockMove);button.disabled=at<0||next<0||next>=visibleIds.length;}
      const old=header.querySelector('[data-space-area-picker]');if(old&&old===document.activeElement)continue;old?.remove();
      const select=document.createElement('select');select.dataset.spaceAreaPicker='';select.setAttribute('aria-label','Секция: '+block.title);
      for(const [value,label]of def.areas){const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option);}select.value=area;
      const observed=owner(),before=block.workspaceAreas?.[section]??null;
      select.onchange=()=>{try{assignArea(section,block.id,select.value,observed,before);}catch(e){toast(e.message);render();}};header.append(select);
    }
    const page=pages.get(section),pane=page.panes.get(currentArea(section));
    for(const p of page.panes.values()){
      const native=[...p.children].filter(n=>!n.hasAttribute('data-space-empty')&&!n.hidden&&n.tagName!=='DIALOG');
      p.querySelector('[data-space-empty]').hidden=p!==pane||native.length>0||activeCount>0;
    }
    host.hidden=activeCount===0;
  }
  function render(){
    if(!ready||rendering)return;rendering=true;
    try{
      const config=blocks();
      for(const [section,page]of pages){
        const area=currentArea(section);page.page.dataset.spaceCurrent=area;
        for(const [id,pane]of page.panes){pane.hidden=id!==area;const tab=page.nav.querySelector('[data-space-area="'+id+'"]');tab.setAttribute('aria-selected',String(id===area));tab.tabIndex=id===area?0:-1;}
        decorateBlocks(section,config);
      }
      if(get('developmentBodyHost'))get('developmentBodyHost').hidden=false;
      if(get('plants')&&!root.OverviewFloatingWindows.isOpen('housePlants'))get('plants').hidden=true;
      if(get('spaceCareMonth'))get('spaceCareMonth').value=developmentPeriod;
      if(get('developmentMeasurementInfo')){const s=developmentMeasurementStats(state.body);get('developmentMeasurementInfo').textContent=s.records?'Заполнено контрольных точек: '+s.records+'. Последняя: '+(s.lastDate||'без даты')+'.':'Здесь сохраняются заметки о самочувствии и история замеров.';}
      if(document.body.dataset.view==='settings'&&get('plannerRecovery')&&!get('plannerRecovery').closest('.planner-space-pane'))put('settings','sync',get('plannerRecovery'));
    }finally{rendering=false;}
  }
  function queue(){if(queued)return;queued=true;setTimeout(()=>{queued=false;render();},0);}
  function init(){
    if(ready)return;baseOpen=openPlannerView;baseGoTo=workspaceGoTo;
    for(const section of Object.keys(definitions))makePage(section);nativeSources();ready=true;
    openPlannerView=function(view){const routes={planning:['personal','planning'],week:['personal','planning'],month:['personal','month'],habits:['development','habits'],goals:['self','goals'],mandatory:['self','monthlyGoalBox'],body:['self','developmentBodyHost'],plants:['misc','plants']};if(routes[view])return open(...routes[view]);const result=baseOpen(view);render();return result;};
    workspaceGoTo=function(id){const node=get(id),page=node?.closest('.view');if(page&&page.id!==document.body.dataset.view&&pages.has(page.id))return open(page.id,id);const pane=node?.closest('.planner-space-pane');if(pane)choose(pane.dataset.spaceSection,pane.dataset.spaceArea);return baseGoTo(id);};
    const previousRender=renderAll,previousRefresh=refreshOpenCabinet,previousSave=save,previousDevelopment=renderDevelopment,previousEditor=builderOpenEditor,previousTraining=developmentRenderTraining;
    renderAll=function(){const result=previousRender.apply(this,arguments);render();return result;};refreshOpenCabinet=function(){const result=previousRefresh.apply(this,arguments);render();return result;};save=function(){const result=previousSave.apply(this,arguments);queue();return result;};renderDevelopment=function(){const result=previousDevelopment.apply(this,arguments);render();return result;};
    builderOpenEditor=function(id,type,section,source){const result=previousEditor.apply(this,arguments);if(!id&&definitions[section]&&builderEditorContext?.draft)builderEditorContext.draft.workspaceAreas={...(builderEditorContext.draft.workspaceAreas||{}),[section]:currentArea(section)};return result;};
    developmentRenderTraining=function(){const result=previousTraining.apply(this,arguments),context=get('spaceTrainingContext').value,period=get('developmentTrainingMonthFilter').value,summary=developmentTrainingSummary(developmentTrainingItems(),developmentValidPeriod(period)?period:null,context==='all'?undefined:context),ids=new Set(summary.rows.map(r=>r.id));for(const row of get('developmentTrainingRows').querySelectorAll('[data-training-id]'))row.hidden=!ids.has(row.dataset.trainingId);get('developmentTrainingSummary').textContent='Готово: '+summary.done+' из '+summary.total+' · '+summary.percent+'%'+(summary.total?' · Стоимость: '+developmentTrainingMoney(summary.priceCents):'');get('developmentTrainingEmpty').hidden=summary.total>0;return result;};
    document.addEventListener('planner:scope-change',()=>{selected.clear();get('spaceTrainingContext').value='all';queue();});document.addEventListener('planner:builder-change',queue);
    document.addEventListener('click',e=>{const project=e.target.closest('[data-cabinet-target]');if(project&&get('projects').contains(project)&&Object.hasOwn(projectBoards,project.dataset.cabinetTarget))open('projects','molvaBoard');});
    document.addEventListener('click',e=>{const button=e.target.closest('[data-builder-block-move]'),article=button?.closest('[data-builder-instance]'),section=article?.dataset.builderSectionId;if(!button||!definitions[section])return;e.preventDefault();e.stopImmediatePropagation();try{const renderedScope=builderRenderScopes.get(button);if(renderedScope!==builderBlocksScope())throw new Error('Аккаунт изменился. Открой блок заново.');root.PlannerBuilder.mutate(config=>{const placement=config.sections.find(s=>s.id===section),id=article.dataset.builderInstance,area=areaFor(section,BuilderBlocksCore.find(config,id)),ids=placement.blocks.filter(key=>areaFor(section,BuilderBlocksCore.find(config,key))===area),at=ids.indexOf(id),next=at+Number(button.dataset.builderBlockMove);if(at<0||next<0||next>=ids.length)return;const left=placement.blocks.indexOf(id),right=placement.blocks.indexOf(ids[next]);[placement.blocks[left],placement.blocks[right]]=[placement.blocks[right],placement.blocks[left]];},{scope:renderedScope});}catch(error){toast(error.message);}},{capture:true});
    const settingsObserver=new MutationObserver(queue);settingsObserver.observe(get('settings'),{childList:true,subtree:false});
    render();
    initProjectArchive();
  }
  function initProjectArchive(){
    const toolbar=get('molvaAdd')?.parentElement;if(!toolbar)return;
    const button=document.createElement('button');button.id='plannerProjectArchiveOpen';button.type='button';button.className='btn secondary';button.textContent='Архив';toolbar.append(button);
    const dialog=document.createElement('dialog');dialog.id='plannerProjectArchive';dialog.className='week-dialog';dialog.innerHTML='<div class="row-between"><h2 id="plannerProjectArchiveTitle">Архив проекта</h2><button class="btn ghost" type="button" aria-label="Закрыть архив">×</button></div><div id="plannerProjectArchiveList"></div><p id="plannerProjectArchiveError" class="small" role="status"></p>';dialog.querySelector('button').onclick=()=>dialog.close();document.body.append(dialog);
    const clone=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    function source(board){return state[projectBoards[board].cards];}
    function locate(board,card,index){const list=source(board);if(card.id!=null){const matches=list.map((item,at)=>({item,at})).filter(row=>row.item.id===card.id);return matches.length===1?matches[0].at:-1;}return list[index]===card&&list.indexOf(card)===list.lastIndexOf(card)?index:-1;}
    function remember(label,restore,observed){undoStack.push({label,restore:()=>{if(!current(observed))return {ok:false,message:'Открой нужный аккаунт.'};try{restore();renderMolvaBoard();draw();return {ok:true};}catch(e){return {ok:false,message:e.message};}}});if(undoStack.length>20)undoStack.shift();updateUndoBar();}
    function action(board,card,index,type,observed,snapshot){
      try{
        if(!current(observed))throw new Error('Аккаунт изменился. Открой проект заново.');const list=source(board),at=locate(board,card,index);if(at<0||!same(list[at],snapshot))throw new Error('Карточка изменилась. Открой проект заново.');
        if(type==='delete'){
          if(root.PlannerTrash){root.PlannerTrash.removeRecord(list,at,{label:'Карточка удалена',render:()=>{renderMolvaBoard();draw();}});return;}
          list.splice(at,1);remember('Карточка удалена',()=>{if(snapshot.id!=null&&source(board).some(x=>x.id===snapshot.id))throw new Error('Карточка уже восстановлена.');source(board).splice(Math.min(at,source(board).length),0,clone(snapshot));},observed);
        }else{
          if(type==='archive'&&card.stage!=='done')throw new Error('В архив можно убрать готовую карточку.');
          if(type==='archive')card.archived=true;else delete card.archived;
          const after=clone(card);remember(type==='archive'?'Карточка в архиве':'Карточка возвращена',()=>{const n=locate(board,card,at);if(n<0||!same(source(board)[n],after))throw new Error('Карточка уже изменена.');if(Object.hasOwn(snapshot,'archived'))source(board)[n].archived=snapshot.archived;else delete source(board)[n].archived;},observed);
        }
        save();renderMolvaBoard();draw();
      }catch(e){get('plannerProjectArchiveError').textContent=e.message;toast(e.message);}
    }
    function draw(){
      const board=activeProjectBoard,list=source(board),archived=list.map((card,index)=>({card,index})).filter(x=>x.card.archived===true);button.textContent='Архив'+(archived.length?' ('+archived.length+')':'');
      if(!dialog.open)return;get('plannerProjectArchiveTitle').textContent='Архив · '+projectBoardName(board);const host=get('plannerProjectArchiveList');host.replaceChildren();if(!archived.length){const p=document.createElement('p');p.className='small';p.textContent='В архиве пока нет карточек.';host.append(p);}
      for(const {card,index}of archived){const observed=owner(),snapshot=clone(card),row=document.createElement('article');row.className='project-archive-row';const title=document.createElement('strong');title.textContent=card.title;const note=document.createElement('p');note.textContent=card.note||'';row.append(title,note);for(const [type,label]of [['restore','Вернуть'],['delete','Удалить']]){const b=document.createElement('button');b.type='button';b.className='btn secondary';b.textContent=label;b.dataset.projectArchiveAction=type;b.onclick=()=>action(board,card,index,type,observed,snapshot);row.append(b);}host.append(row);}
    }
    function decorate(){
      const board=activeProjectBoard,list=source(board);
      for(const node of get('molvaColumns').querySelectorAll('[data-molva-card]')){const index=Number(node.dataset.molvaCard),card=list[index];if(!card||card.stage!=='done'||card.archived)continue;const actions=document.createElement('div');actions.className='project-done-actions';const observed=owner(),snapshot=clone(card);for(const [type,label]of [['archive','В архив'],['delete','Удалить']]){const b=document.createElement('button');b.type='button';b.className='btn ghost';b.textContent=label;b.dataset.projectDoneAction=type;b.onclick=()=>action(board,card,index,type,observed,snapshot);actions.append(b);}node.append(actions);}
      draw();
    }
    const original=renderMolvaBoard;renderMolvaBoard=function(){const result=original.apply(this,arguments);decorate();return result;};
    button.onclick=()=>{get('plannerProjectArchiveError').textContent='';dialog.showModal();draw();};document.addEventListener('planner:scope-change',()=>dialog.close());
    root.PlannerProjectArchive={open:board=>{if(board&&Object.hasOwn(projectBoards,board))activeProjectBoard=board;open('projects','molvaBoard');button.click();},render:draw};decorate();
  }
  root.PlannerSpaces={open,areas,currentArea,defaultArea,render};root.initPlannerSpaces=init;
})(typeof globalThis!=='undefined'?globalThis:this);
