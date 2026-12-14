/* Magic Planner build: 58 */
/* Search and filters read existing records; templates create one explicit shared block. */
(function(root){
  'use strict';
  const clone=value=>JSON.parse(JSON.stringify(value)),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
  const safeId=value=>typeof value==='string'&&value.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(value)&&!['__proto__','prototype','constructor'].includes(value);
  const fail=message=>{throw new Error(message);},uuid=()=>root.crypto?.randomUUID?.()||'view-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const types=['all','note','table','widget'],norm=value=>String(value??'').toLocaleLowerCase('ru-RU'),words=value=>norm(value).trim().split(/\s+/).filter(Boolean);
  const idKey=value=>(typeof value==='number'?'n:':'s:')+String(value);
  function validateViews(value){
    if(value===undefined)return value;
    if(!plain(value)||value.version!==1||!Array.isArray(value.views)||value.views.length>30)fail('Некорректный список сохранённых видов.');
    const ids=new Set();for(const view of value.views){if(!plain(view)||!safeId(view.id)||ids.has(view.id)||typeof view.name!=='string'||!view.name.trim()||view.name.length>80||!safeId(view.sectionId)||typeof view.query!=='string'||view.query.length>200||!types.includes(view.type))fail('Проверь название и фильтр сохранённого вида.');ids.add(view.id);}return value;
  }
  const views=snapshot=>{validateViews(snapshot.settings?.workspaceViews);return snapshot.settings?.workspaceViews?clone(snapshot.settings.workspaceViews):{version:1,views:[]};};
  function preferences(input={}){return {query:typeof input.query==='string'?input.query.slice(0,200):'',type:types.includes(input.type)?input.type:'all'};}
  function blockMatches(block,input={}){
    const filter=preferences(input);if(filter.type!=='all'&&block.type!==filter.type)return false;
    const header=norm([block.title,block.body,block.source,...(block.table?.columns||[]).map(column=>column.label)].filter(Boolean).join('\n'));
    return words(filter.query).every(word=>header.includes(word)||(block.table?.rows||[]).some(row=>Object.values(row.cells||{}).some(value=>norm(value).includes(word))));
  }
  function catalog(snapshot,context={}){
    const out=[],boards={molva:'molvaCards',lipchanka:'lipchankaCards',peresvet:'peresvetCards'};
    function add(kind,title,text,sectionId,targetId,locator,record){if(!String(title||'').trim())return;const entry={kind,title:String(title),text:String(text||''),sectionId,targetId,locator,key:kind+':'+JSON.stringify(locator),signature:JSON.stringify(record),snippet:String(text||'').replace(/\s+/g,' ').slice(0,180)};out.push(entry);return entry;}
    for(const [day,list]of Object.entries(snapshot.week||{}))if(Array.isArray(list))list.forEach((task,index)=>add('task',task.text,day,'personal','week',{collection:'week',day,index,id:task.id===undefined?null:idKey(task.id)},task));
    (snapshot.inbox||[]).forEach((task,index)=>add('task',task.text,'Входящие','other','inboxList',{collection:'inbox',index,id:task.id===undefined?null:idKey(task.id)},task));
    (snapshot.scheduledWeekTasks||[]).forEach((entry,index)=>add('task',entry.task?.text,entry.date,'personal','scheduledWeekPanel',{collection:'scheduledWeekTasks',index},entry));
    (snapshot.yearGoals||[]).forEach((goal,index)=>add('goal',goal.text,'Цель','self','goals',{collection:'yearGoals',index,id:idKey(goal.id)},goal));
    (snapshot.scheduleEntries||[]).forEach((event,index)=>add('event',event.title,[event.date,event.notes,event.studentName].filter(Boolean).join(' · '),'work','plannerScheduleHost',{collection:'scheduleEntries',index,id:idKey(event.id)},event));
    for(const [board,collection]of Object.entries(boards))(snapshot[collection]||[]).forEach((card,index)=>add('project',card.title,card.note||'','projects','molvaBoard',{collection,board,index,id:idKey(card.id)},card));
    for(const block of snapshot.workspaceBuilder?.blocks||[]){
      const placements=(snapshot.workspaceBuilder.sections||[]).filter(section=>(section.blocks||[]).includes(block.id));
      add(block.type,block.title,block.body||'',placements[0]?.id||null,block.id,{collection:'workspaceBuilder',id:block.id}, {id:block.id,type:block.type});
    }
    (snapshot.developmentItems||[]).forEach((item,index)=>add('development',item.title||item.name,item.notes||item.note||'','development','developmentTraining',{collection:'developmentItems',index,id:idKey(item.id)},item));
    for(const [period,list]of Object.entries(snapshot.monthlyPlans||{}))if(Array.isArray(list))list.forEach((item,index)=>add('plan',item.name,[period,item.notes].filter(Boolean).join(' · '),'development','developmentLegacyDetails',{collection:'monthlyPlans',period,index,id:idKey(item.id)},item));
    (snapshot.monthEvents||[]).forEach((item,index)=>add('event',item.title,[item.date,item.note].filter(Boolean).join(' · '),'personal','month',{collection:'monthEvents',index,id:idKey(item.id)},item));
    for(const [period,list]of Object.entries(snapshot.monthPriorities||{}))if(Array.isArray(list))list.forEach((item,index)=>add('priority',item.title,period,'overview','monthPriorities',{collection:'monthPriorities',period,index,id:idKey(item.id)}, {id:item.id,title:item.title}));
    (snapshot.habits||[]).forEach((habit,index)=>add('habit',habit.name,'Привычка','development','habits',{collection:'habits',index}, {name:habit.name}));
    for(const map of snapshot.mindmaps?.maps||[])for(const node of map.nodes||[])add('mindmap',node.text,map.title,'self','plannerMindmapHost',{collection:'mindmaps',mapId:map.id,id:node.id},{id:node.id,text:node.text});
    function finance(label,target,locator){if(typeof label!=='string'||!label.trim())return;const entry=add('finance',label,'Финансы','treasury',null,locator,{label,target,locator});entry.financeTarget=target;}
    (snapshot.treasury?.funds||[]).forEach((item,index)=>finance(item.name,'savings',{collection:'treasury.funds',index}));
    const potIds=new Set(),potLists=[snapshot.savings52?.pots||[],snapshot.savings52?.active&&typeof snapshot.savings52.active==='object'?[snapshot.savings52.active]:[],snapshot.savings52?.history||[]];for(let list=0;list<potLists.length;list++)potLists[list].forEach((item,index)=>{const key=item.id==null?'legacy:'+list+':'+index:idKey(item.id);if(potIds.has(key))return;potIds.add(key);finance(item.name,'savings',{collection:'savings52',list,index,id:key});});
    (snapshot.expenseCategories||[]).forEach((item,index)=>finance(item.name,'expenses',{collection:'expenseCategories',index}));
    for(const [period,month]of Object.entries(snapshot.salaryMonths||{}))(month.sources||[]).forEach((item,index)=>finance(item.name,'salary',{collection:'salaryMonths',period,index}));
    (snapshot.treasury?.payments||[]).forEach((item,index)=>finance(item.name,'payments',{collection:'treasury.payments',index}));
    for(const [id,item]of Object.entries(snapshot.salaryHelperWindowEdits||{}))if(!item.deleted)finance(item.name,'helper',{collection:'salaryHelperWindowEdits',id});
    for(const [group,list]of Object.entries(snapshot.salaryHelperCustom||{}))if(!snapshot.salaryHelperWindowEdits?.[group]?.deleted&&Array.isArray(list))list.forEach((item,index)=>{if(!snapshot.salaryHelperItemEdits?.[group+':'+item.id]?.deleted)finance(snapshot.salaryHelperItemEdits?.[group+':'+item.id]?.name||item.name,'helper',{collection:'salaryHelperCustom',group,index});});
    for(const [id,item]of Object.entries(snapshot.salaryHelperItemEdits||{}))if(!item.deleted)finance(item.name,'helper',{collection:'salaryHelperItemEdits',id});
    (snapshot.utilityObjects||[]).forEach((item,index)=>finance(item.name,'utilities',{collection:'utilityObjects',index}));
    for(const [year,value]of Object.entries(snapshot.ofzYears||{}))(value.holdings||[]).forEach((item,index)=>finance(item.name||item.code,'ofz',{collection:'ofzYears',year,index}));
    const studentIds=new Set();function student(item,source){if(!item||typeof item.name!=='string'||item.name.length>200||!['journal','planner'].includes(source))return;const key=source+':'+idKey(item.id);if(studentIds.has(key))return;studentIds.add(key);const ref={source,id:item.id,name:item.name},entry=add('student',item.name,'Ученик','treasury',null,{collection:'students',source,id:idKey(item.id)},ref);if(entry)entry.financeTarget='students';}
    (snapshot.scheduleStudents||[]).forEach(item=>student(item,'planner'));for(const item of context.students||[])if(item.source==='journal')student(item,'journal');
    return out;
  }
  function search(snapshot,query,kind='all',limit=60,context={}){
    const terms=words(String(query||'').slice(0,200));if(!terms.length)return [];
    const blocks=new Map((snapshot.workspaceBuilder?.blocks||[]).map(block=>[block.id,block]));
    return catalog(snapshot,context).filter(record=>(kind==='all'||record.kind===kind)&&
      (record.locator.collection==='workspaceBuilder'?blockMatches(blocks.get(record.locator.id)||{},{query}):terms.every(term=>norm(record.title+'\n'+record.text).includes(term)))).slice(0,Math.max(1,Math.min(200,limit)));
  }
  const templates=[
    {key:'smm-marketing',title:'SMM и маркетинг',type:'note',body:'12 пустых блоков: Срочно; фокус недели, месяца, квартала и года; аудитория; контент-стратегия; крупный контент-календарь; воронка; аналитика; банк идей; конкуренты. Названия, размеры и содержание можно менять.'},
    {key:'meeting-note',title:'Конспект',type:'note',body:'Тема\n\nКлючевые мысли\n\nСледующий шаг'},
    {key:'project-note',title:'Идея проекта',type:'note',body:'Цель\n\nИдея\n\nЧто проверить\n\nПервый шаг'},
    {key:'task-table',title:'План задач',type:'table',columns:[['Задача','text'],['Срок','date'],['Готово','checkbox']],rows:3},
    {key:'measurement-table',title:'Трекер показателей',type:'table',columns:[['Показатель','text'],['Значение','number'],['Дата','date']],rows:3},
    {key:'shopping-list',title:'Список покупок',type:'table',columns:[['Покупка','text'],['Количество','number'],['Куплено','checkbox']],rows:5},
    {key:'trip-note',title:'План поездки',type:'note',body:'Куда и когда\n\nМаршрут\n\nЧто взять\n\nВажные детали'},
    {key:'reflection-note',title:'Мои итоги',type:'note',body:'Что получилось\n\nЧто было сложно\n\nЧто я хочу изменить\n\nСледующий маленький шаг'}
  ];
  function recommendedTemplate(sectionId,areaId){return {shopping:'shopping-list',trips:'trip-note',care:'reflection-note',notes:'meeting-note',decisions:'project-note',reference:'measurement-table',materials:'task-table',routines:'task-table',plans:'task-table',ideas:'project-note'}[areaId]||'meeting-note';}
  function createTemplate(config,sectionId,key,title,B){
    const template=templates.find(item=>item.key===key);if(!template)fail('Выбери существующий шаблон.');
    if(key==='smm-marketing'){const M=root.MarketingTemplateCore||(typeof require==='function'?require('./marketing-template-core.js'):null);if(!M)fail('Шаблон SMM ещё не загружен.');const block=M.make(B);block.title=B.title(title||template.title);config.blocks.push(block);B.attach(config,sectionId,block.id);return block;}
    const block=B.make(template.type,{title:title||template.title,body:template.body});block.templateKey=template.key;
    config.blocks.push(block);
    if(template.columns){template.columns.forEach(([label,type],index)=>{if(index<block.table.columns.length)B.editColumn(config,block.id,block.table.columns[index].id,label,type);else B.addColumn(config,block.id,label,type);});for(let i=0;i<template.rows;i++)B.addRow(config,block.id);}
    B.attach(config,sectionId,block.id);return block;
  }
  function removeView(data,original){const index=data.views.findIndex(view=>view.id===original.id);if(index<0||!equal(data.views[index],original))fail('Вид уже изменился. Обнови список.');data.views.splice(index,1);}
  function restoreView(data,view,index){if(data.views.some(item=>item.id===view.id))fail('Вид уже существует; отмена не заменит его.');data.views.splice(Math.min(index,data.views.length),0,clone(view));validateViews(data);}
  const Core={validateViews,views,preferences,blockMatches,catalog,search,templates:clone(templates),recommendedTemplate,createTemplate,removeView,restoreView,clone,equal};root.PlannerWorkspaceToolsCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;
  const filters=new Map(),controls=new WeakMap(),interactions=new WeakMap(),panels=new WeakMap(),viewSnapshots=new WeakMap();let initialized=false,rendering=false,queued=false,searchContext=null,templateContext=null,viewContext=null;
  const get=id=>document.getElementById(id),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()}),current=value=>value&&value.state===state&&value.scope===scope();
  const filterKey=sectionId=>scope()+'\0'+sectionId,filterFor=sectionId=>preferences(filters.get(filterKey(sectionId)));
  function message(text=''){get('workspaceToolsStatus').textContent=text;}
  function queue(){if(queued||!initialized)return;queued=true;setTimeout(()=>{queued=false;renderPlannerWorkspaceTools();},0);}
  function requireOwner(context){if(!current(context))fail('Аккаунт или данные изменились. Открой окно заново.');}
  function remember(label,callback,observed){if(typeof undoStack==='undefined')return;undoStack.push({label,restore:()=>{try{if(scope()!==observed)fail('Аккаунт изменился.');callback();return {ok:true};}catch(error){return {ok:false,message:error.message};}}});if(undoStack.length>20)undoStack.shift();updateUndoBar();}
  function writeViews(callback,observed=scope()){
    if(scope()!==observed)fail('Аккаунт изменился.');const token=JSON.stringify(state.settings.workspaceViews??null),next=views(state);callback(next);validateViews(next);if(token!==JSON.stringify(state.settings.workspaceViews??null))fail('Виды изменились. Повтори действие.');state.settings.workspaceViews=next;save();renderAll();
  }
  function interaction(control){return interactions.get(control)||controls.get(control);}
  function watch(control){for(const event of ['pointerdown','focus','keydown'])control.addEventListener(event,()=>interactions.set(control,owner()));}
  function applyFilters(host,sectionId){
    const filter=filterFor(sectionId),blocks=new Map((root.PlannerBuilder?.config().blocks||[]).map(block=>[block.id,block]));let shown=0,total=0;
    for(const article of host.querySelectorAll('[data-builder-instance]')){const block=blocks.get(article.dataset.builderInstance);total++;const visible=!!block&&blockMatches(block,filter);if(visible&&article.dataset.spaceAreaExcluded!=='true')shown++;if(!visible&&article.contains(document.activeElement)){article.dataset.workspaceFilterPending='true';continue;}delete article.dataset.workspaceFilterPending;article.hidden=!visible;if(visible)delete article.dataset.workspaceFilterHidden;else article.dataset.workspaceFilterHidden='true';}
    const panel=panels.get(host);if(panel)panel.querySelector('[data-workspace-filter-count]').textContent=shown+' из '+total;
  }
  function setFilter(sectionId,value){filters.set(filterKey(sectionId),preferences(value));renderPlannerWorkspaceTools();}
  function makePanel(host,sectionId){
    const panel=document.createElement('div');panel.className='workspace-tools-filter';panel.dataset.workspaceSection=sectionId;panel.dataset.printIgnore='';
    panel.innerHTML='<label>Общие блоки<input type="search" maxlength="200" data-workspace-filter-query placeholder="Найти в блоках"></label><label>Тип<select data-workspace-filter-type><option value="all">Все типы</option><option value="note">Заметки</option><option value="table">Таблицы</option><option value="widget">Виджеты</option></select></label><button class="btn ghost" type="button" data-workspace-filter-reset>Сбросить</button><button class="btn secondary" type="button" data-workspace-templates>Шаблоны</button><details class="workspace-view-options"><summary>Виды</summary><div class="workspace-view-menu"><label>Сохранённый вид<select data-workspace-view-select><option value="">Выбрать вид</option></select></label><button class="btn ghost" type="button" data-workspace-view-save>Сохранить вид</button><button class="btn ghost" type="button" data-workspace-view-delete disabled>Убрать вид</button></div></details><span class="small" data-workspace-filter-count role="status"></span>';
    panels.set(host,panel);host.before(panel);for(const control of panel.querySelectorAll('input,select,button')){controls.set(control,owner());watch(control);}
    const query=panel.querySelector('[data-workspace-filter-query]'),type=panel.querySelector('[data-workspace-filter-type]'),select=panel.querySelector('[data-workspace-view-select]');
    function update(control){try{requireOwner(interaction(control));filters.set(filterKey(sectionId),preferences({query:query.value,type:type.value}));applyFilters(host,sectionId);}catch(error){message(error.message);renderPlannerWorkspaceTools();}finally{interactions.delete(control);}}
    query.addEventListener('input',()=>update(query));type.onchange=()=>update(type);
    panel.querySelector('[data-workspace-filter-reset]').onclick=()=>setFilter(sectionId,{});
    panel.querySelector('[data-workspace-templates]').onclick=()=>openTemplates(sectionId);
    panel.querySelector('[data-workspace-view-save]').onclick=()=>openSaveView(sectionId);
    select.onchange=()=>{try{requireOwner(interaction(select));const saved=views(state).views.find(view=>view.id===select.value&&view.sectionId===sectionId);if(saved)setFilter(sectionId,saved);}catch(error){message(error.message);renderPlannerWorkspaceTools();}finally{interactions.delete(select);}};
    panel.querySelector('[data-workspace-view-delete]').onclick=()=>{try{const control=panel.querySelector('[data-workspace-view-delete]');requireOwner(interaction(control));const original=viewSnapshots.get(control);if(!original)return;const observed=scope();let index;writeViews(data=>{index=data.views.findIndex(view=>view.id===original.id);removeView(data,original);},observed);remember('Вид убран',()=>writeViews(data=>restoreView(data,original,index),observed),observed);}catch(error){message(error.message);}};
    return panel;
  }
  function renderPlannerWorkspaceTools(){
    if(!initialized||rendering)return;rendering=true;
    try{
      if(searchContext&&!current(searchContext)){get('workspaceSearchDialog').close();clearSearch();}
      const config=root.PlannerBuilder?.config();if(!config)return;const available=views(state).views;
      for(const host of document.querySelectorAll('.builder-section-blocks[data-builder-section]')){
        const sectionId=host.dataset.builderSection,page=host.closest('.view');
        if(page?.id!==sectionId&&document.body.dataset.view!==sectionId){panels.get(host)?.remove();panels.delete(host);for(const article of host.querySelectorAll('[data-workspace-filter-hidden]')){article.hidden=false;delete article.dataset.workspaceFilterHidden;}continue;}
        if(!config.sections.some(section=>section.id===sectionId))continue;let panel=panels.get(host);if(!panel)panel=makePanel(host,sectionId);else if(panel.nextElementSibling!==host)host.before(panel);
        const filter=filterFor(sectionId),query=panel.querySelector('[data-workspace-filter-query]'),type=panel.querySelector('[data-workspace-filter-type]'),select=panel.querySelector('[data-workspace-view-select]');query.value=filter.query;type.value=filter.type;
        const saved=available.filter(view=>view.sectionId===sectionId),token=JSON.stringify(saved),previous=select.value;
        if(select.dataset.token!==token){select.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent='Выбрать вид';select.append(blank);for(const view of saved){const option=document.createElement('option');option.value=view.id;option.textContent=view.name;select.append(option);}select.value=previous;select.dataset.token=token;}
        const selectedView=saved.find(view=>view.id===select.value),deleteButton=panel.querySelector('[data-workspace-view-delete]');deleteButton.disabled=!selectedView;viewSnapshots.set(deleteButton,selectedView?clone(selectedView):null);for(const control of panel.querySelectorAll('input,select,button'))controls.set(control,owner());applyFilters(host,sectionId);
      }
    }catch(error){message(error.message);}finally{rendering=false;}
  }
  function clearSearch(){searchContext=null;get('workspaceSearchResults').replaceChildren();get('workspaceSearchQuery').value='';get('workspaceSearchCount').textContent='';}
  function openSearch(){searchContext=owner();get('workspaceSearchQuery').value='';get('workspaceSearchKind').value='all';get('workspaceSearchResults').replaceChildren();get('workspaceSearchCount').textContent='Введи слово или фразу';get('workspaceSearchDialog').showModal();get('workspaceSearchQuery').focus();}
  function searchContextData(){return {students:root.ScheduleLessonStudents?.catalog?.()||[]};}
  function navigate(record,context){
    try{
      requireOwner(context);const fresh=catalog(state,searchContextData()).find(item=>item.key===record.key&&item.signature===record.signature);if(!fresh)fail('Запись изменилась или удалена. Выполни поиск ещё раз.');get('workspaceSearchDialog').close();clearSearch();
      if(fresh.financeTarget==='savings'&&root.PlannerFinanceWorkspace?.openSavings){
        const {collection,index,list}=fresh.locator,source=state.savings52;
        const fund=collection==='treasury.funds'?state.treasury.funds[index]:[source?.pots,[source?.active],source?.history][list]?.[index];
        if(!fund)fail('Копилка изменилась. Повтори поиск.');
        const key=collection==='treasury.funds'?'treasury:'+(fund.id||'legacy-'+index):'savings52:'+(fund.id||'legacy-pot-'+(list===2?'history':'pots')+'-'+(list===1?source.pots?.length||0:index));
        root.PlannerFinanceWorkspace.openSavings(key);return;
      }
      if(fresh.financeTarget==='students'&&root.PlannerWorkCoach?.openBalance){
        const {source,id}=fresh.locator;
        root.PlannerWorkCoach.openBalance(source,id.startsWith('n:')?Number(id.slice(2)):id.slice(2));return;
      }
      if(fresh.financeTarget&&root.PlannerFinanceWorkspace?.open){root.PlannerFinanceWorkspace.open(fresh.financeTarget);return;}
      if(fresh.locator.board&&state[fresh.locator.collection]?.[fresh.locator.index]?.archived&&root.PlannerProjectArchive){root.PlannerProjectArchive.open(fresh.locator.board);return;}
      if(fresh.locator.collection==='workspaceBuilder'&&!fresh.sectionId){root.openBlockRegistry?.();return;}
      const sourceNode=fresh.targetId?get(fresh.targetId):null,destination=fresh.locator.collection==='workspaceBuilder'?fresh.sectionId:sourceNode?.closest('.view')?.id||fresh.sectionId;
      if(destination)setFilter(destination,{});
      if(root.PlannerSpaces?.open)root.PlannerSpaces.open(destination||'other',fresh.targetId||undefined);
      else if(fresh.targetId==='goals'&&root.OverviewFloatingWindows)root.OverviewFloatingWindows.open('goals');else if(fresh.targetId==='week'||fresh.targetId==='month')openPlannerView(fresh.targetId);else{openPlannerView(fresh.sectionId||'other');if(fresh.locator.board&&typeof activeProjectBoard!=='undefined'){activeProjectBoard=fresh.locator.board;renderMolvaBoard();}}
      if(fresh.locator.board&&typeof activeProjectBoard!=='undefined'){activeProjectBoard=fresh.locator.board;renderMolvaBoard();}
      if(fresh.locator.collection==='scheduleEntries'&&typeof scheduleNavigate==='function'){const event=state.scheduleEntries?.[fresh.locator.index];if(event)scheduleNavigate(event.date);}
      renderPlannerWorkspaceTools();
      let target=fresh.targetId?get(fresh.targetId):null;if(fresh.locator.collection==='workspaceBuilder')target=[...document.querySelectorAll('[data-builder-instance]')].find(node=>node.dataset.builderInstance===fresh.locator.id&&node.dataset.builderSectionId===fresh.sectionId)||target;
      if(target){target.scrollIntoView({block:'start',behavior:'smooth'});target.tabIndex=-1;target.focus({preventScroll:true});}
    }catch(error){get('workspaceSearchCount').textContent=error.message;}
  }
  function renderSearch(){
    if(!current(searchContext))return;const query=get('workspaceSearchQuery').value,kind=get('workspaceSearchKind').value,results=search(state,query,kind,60,searchContextData()),host=get('workspaceSearchResults');host.replaceChildren();get('workspaceSearchCount').textContent=query.trim()?'Найдено: '+results.length+(results.length===60?' · уточни запрос, чтобы увидеть остальные':''):'Введи слово или фразу';
    const labels={task:'Задача',goal:'Цель',event:'Событие',project:'Проект',note:'Заметка',table:'Таблица',widget:'Виджет',development:'Развитие',plan:'План',priority:'Приоритет',habit:'Привычка',mindmap:'Карта мыслей',finance:'Финансы',student:'Ученик'};
    for(const record of results){const button=document.createElement('button');button.type='button';button.className='workspace-search-result';const title=document.createElement('strong');title.textContent=record.title;const sub=document.createElement('span');sub.textContent=labels[record.kind]+' · '+record.snippet;button.append(title,sub);const context=searchContext;button.onclick=()=>navigate(record,context);host.append(button);}
  }
  function openSaveView(sectionId){viewContext={...owner(),sectionId,filter:filterFor(sectionId)};get('workspaceViewName').value='';get('workspaceViewError').textContent='';get('workspaceViewDialog').showModal();get('workspaceViewName').focus();}
  function saveView(event){
    event.preventDefault();const context=viewContext;try{requireOwner(context);const name=get('workspaceViewName').value.trim();if(!name||name.length>80)fail('Название — от 1 до 80 символов.');if(!root.PlannerBuilder.config().sections.some(section=>section.id===context.sectionId))fail('Раздел уже удалён.');const record={id:uuid(),name,sectionId:context.sectionId,...context.filter};writeViews(data=>{if(data.views.some(view=>view.sectionId===record.sectionId&&norm(view.name)===norm(name)))fail('В этом разделе уже есть вид с таким названием.');data.views.push(record);},context.scope);get('workspaceViewDialog').close();remember('Вид сохранён',()=>writeViews(data=>removeView(data,record),context.scope),context.scope);}catch(error){get('workspaceViewError').textContent=error.message;}
  }
  function renderTemplatePreview(){
    const template=templates.find(item=>item.key===get('workspaceTemplateSelect').value),host=get('workspaceTemplatePreview');host.replaceChildren();if(!template)return;get('workspaceTemplateTitle').value=template.title;
    if(template.type==='note'){const text=document.createElement('pre');text.textContent=template.body;host.append(text);}else{const table=document.createElement('table'),row=document.createElement('tr');for(const [label]of template.columns){const cell=document.createElement('th');cell.textContent=label;row.append(cell);}table.append(row);host.append(table);const hint=document.createElement('p');hint.textContent='Пустых строк: '+template.rows;host.append(hint);}
  }
  function openTemplates(sectionId,areaId){
    const section=root.PlannerBuilder.config().sections.find(section=>section.id===sectionId);if(!section){message('Раздел уже удалён.');return;}
    const areas=root.PlannerSpaces?.areas?.(sectionId)||[],selectedArea=areaId||root.PlannerSpaces?.currentArea?.(sectionId)||root.PlannerSpaces?.defaultArea?.(sectionId)||null;
    if(selectedArea&&(!safeId(selectedArea)||!areas.some(area=>area.id===selectedArea))){message('Секция уже недоступна. Открой шаблоны заново.');return;}
    templateContext={...owner(),sectionId,areaId:selectedArea};get('workspaceTemplateDestination').textContent=section.title+(selectedArea?' · '+areas.find(area=>area.id===selectedArea).label:'');get('workspaceTemplateError').textContent='';get('workspaceTemplateSelect').value=recommendedTemplate(sectionId,selectedArea);renderTemplatePreview();get('workspaceTemplateDialog').showModal();
  }
  function saveTemplate(event){
    event.preventDefault();const context=templateContext;try{
      requireOwner(context);const title=BuilderBlocksCore.title(get('workspaceTemplateTitle').value),key=get('workspaceTemplateSelect').value;let created;
      const mutate=callback=>key==='smm-marketing'&&root.MarketingWorkspace?.mutateBuilder?root.MarketingWorkspace.mutateBuilder(context,callback):root.PlannerBuilder.mutate(callback,{scope:context.scope});const result=mutate(data=>{requireOwner(context);const block=createTemplate(data,context.sectionId,key,title,BuilderBlocksCore);if(context.areaId){const areas=root.PlannerSpaces?.areas?.(context.sectionId)||[];if(!areas.some(area=>area.id===context.areaId))fail('Секция уже недоступна. Открой шаблоны заново.');block.workspaceAreas={[context.sectionId]:context.areaId};}created=clone(block);});if(result?.ok===false||!created)fail('Блок не сохранён. Открой шаблоны заново.');get('workspaceTemplateDialog').close();
      remember('Шаблон добавлен',()=>mutate(data=>{const currentBlock=BuilderBlocksCore.find(data,created.id),placements=data.sections.filter(section=>section.blocks.includes(created.id)).map(section=>section.id);if(!equal(currentBlock,created)||!equal(placements,[context.sectionId]))fail('Блок уже изменён или размещён ещё где-то. Отмена сохранит эти изменения.');BuilderBlocksCore.remove(data,created.id);}),context.scope);setFilter(context.sectionId,{});renderPlannerWorkspaceTools();
    }catch(error){get('workspaceTemplateError').textContent=error.message;}
  }
  function initPlannerWorkspaceTools(){
    if(initialized||!root.PlannerBuilder)return;initialized=true;const wrapper=document.createElement('div');wrapper.id='workspaceToolsDialogs';wrapper.dataset.printIgnore='';
    wrapper.innerHTML='<dialog id="workspaceSearchDialog" class="week-dialog workspace-tools-dialog"><div class="row-between"><h2>Поиск в планнере</h2><button class="btn ghost" type="button" data-workspace-close aria-label="Закрыть">×</button></div><div class="workspace-search-inputs"><label>Найти<input id="workspaceSearchQuery" type="search" maxlength="200" placeholder="Задача, событие, заметка…"></label><label>Тип<select id="workspaceSearchKind"><option value="all">Всё</option><option value="task">Задачи</option><option value="event">События</option><option value="project">Проекты</option><option value="note">Заметки</option><option value="table">Таблицы</option></select></label></div><p id="workspaceSearchCount" class="small" role="status"></p><div id="workspaceSearchResults"></div></dialog><dialog id="workspaceTemplateDialog" class="week-dialog workspace-tools-dialog"><form id="workspaceTemplateForm"><div class="row-between"><h2>Добавить по шаблону</h2><button class="btn ghost" type="button" data-workspace-close aria-label="Закрыть">×</button></div><label>Шаблон<select id="workspaceTemplateSelect"></select></label><label>Название<input id="workspaceTemplateTitle" maxlength="240" required></label><div id="workspaceTemplatePreview" class="workspace-template-preview"></div><p class="small">Создастся один общий блок в этом разделе. Затем его можно менять обычным редактором.</p><p id="workspaceTemplateError" class="small" role="status"></p><div class="row-between"><button class="btn ghost" type="button" data-workspace-close>Отмена</button><button class="btn" type="submit">Создать блок</button></div></form></dialog><dialog id="workspaceViewDialog" class="week-dialog workspace-tools-dialog"><form id="workspaceViewForm"><h2>Сохранить вид</h2><label>Название<input id="workspaceViewName" maxlength="80" required></label><p class="small">Сохранит фильтр общих блоков для этого раздела.</p><p id="workspaceViewError" class="small" role="status"></p><div class="row-between"><button class="btn ghost" type="button" data-workspace-close>Отмена</button><button class="btn" type="submit">Сохранить</button></div></form></dialog><p id="workspaceToolsStatus" class="workspace-tools-status small" role="status" aria-live="polite"></p>';
    document.body.append(wrapper);for(const [value,label]of [['finance','Финансы'],['student','Ученики']]){const option=document.createElement('option');option.value=value;option.textContent=label;get('workspaceSearchKind').append(option);}const destination=document.createElement('p');destination.id='workspaceTemplateDestination';destination.className='small';get('workspaceTemplateSelect').closest('label').before(destination);for(const button of wrapper.querySelectorAll('[data-workspace-close]'))button.onclick=()=>button.closest('dialog').close();for(const template of templates){const option=document.createElement('option');option.value=template.key;option.textContent=template.title;get('workspaceTemplateSelect').append(option);}get('workspaceTemplateSelect').onchange=renderTemplatePreview;get('workspaceTemplateForm').onsubmit=saveTemplate;get('workspaceViewForm').onsubmit=saveView;get('workspaceSearchQuery').oninput=renderSearch;get('workspaceSearchKind').onchange=renderSearch;
    get('workspaceSearchDialog').addEventListener('close',clearSearch);get('workspaceTemplateDialog').addEventListener('close',()=>{templateContext=null;});get('workspaceViewDialog').addEventListener('close',()=>{viewContext=null;});
    const button=document.createElement('button');button.id='workspaceSearchOpen';button.type='button';button.className='btn ghost';button.textContent='⌕';button.setAttribute('aria-label','Поиск в планнере');button.title='Поиск · Ctrl+K';button.onclick=openSearch;(document.querySelector('.planner-toolbar')||document.body).append(button);
    document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openSearch();}else if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)&&event.target.closest?.('button[data-space-area]'))renderPlannerWorkspaceTools();});
    document.addEventListener('click',event=>{if(event.target.closest?.('button[data-space-area]'))renderPlannerWorkspaceTools();});
    document.addEventListener('focusout',event=>{if(event.target.closest?.('[data-workspace-filter-pending]'))queue();});
    document.addEventListener('planner:scope-change',()=>{searchContext=null;templateContext=null;viewContext=null;for(const dialog of wrapper.querySelectorAll('dialog[open]'))dialog.close();clearSearch();message();queue();});
    const previousRender=renderAll,previousRefresh=refreshOpenCabinet,previousSave=save;renderAll=function(){const result=previousRender.apply(this,arguments);renderPlannerWorkspaceTools();return result;};refreshOpenCabinet=function(){const result=previousRefresh.apply(this,arguments);renderPlannerWorkspaceTools();return result;};save=function(){const result=previousSave.apply(this,arguments);queue();return result;};renderPlannerWorkspaceTools();
  }
  root.initPlannerWorkspaceTools=initPlannerWorkspaceTools;root.renderPlannerWorkspaceTools=renderPlannerWorkspaceTools;root.PlannerWorkspaceTools={openSearch,openTemplates,setFilter,render:renderPlannerWorkspaceTools};
})(typeof globalThis!=='undefined'?globalThis:this);
