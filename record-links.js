/* Magic Planner build: 45 */
(function(root){
  'use strict';
  const boards={molva:'molvaCards',lipchanka:'lipchankaCards',peresvet:'peresvetCards'},names={molva:'Молва',lipchanka:'Липчанка Онлайн',peresvet:'Пересвет'};
  const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
  const safe=v=>typeof v==='string'&&v.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(v)&&!['__proto__','prototype','constructor'].includes(v);
  const entity=v=>safe(v)||Number.isSafeInteger(v)&&v>=0;
  const kinds=['block','goal','course','task','project','card','expense'];
  const kindLabels={block:'Блок',goal:'Цель',course:'Курс',task:'Задача',project:'Проект',card:'Карточка проекта',expense:'Расход'};
  const kindLabel=kind=>Object.hasOwn(kindLabels,kind)?kindLabels[kind]:'Запись';
  const clone=v=>JSON.parse(JSON.stringify(v));
  function localDate(){if(root.PlannerFocusHabitsCore?.dateInfo)return root.PlannerFocusHabitsCore.dateInfo().date;const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));return parts.year+'-'+parts.month+'-'+parts.day;}
  function taskTarget(task,locator,today=localDate()){if(task.returnOn&&task.returnOn>today)return {sectionId:'other',targetId:'plannerDeferredTasks'};const sectionId=['work','personal','misc','other'].includes(task.plannerSection)?task.plannerSection:locator.collection==='inbox'?'other':'personal';return {sectionId,targetId:'plannerSectionTasks-'+sectionId};}
  function validateRef(ref){
    if(!plain(ref)||!kinds.includes(ref.kind)||!entity(ref.id)||Object.keys(ref).some(k=>!['kind','id','board','period'].includes(k)))throw new Error('Некорректная ссылка на запись.');
    if(ref.kind==='card'?!Object.hasOwn(boards,ref.board):ref.board!==undefined)throw new Error('Некорректная доска ссылки.');
    if(ref.kind==='expense'?!/^\d{4}-(0[1-9]|1[0-2])$/.test(ref.period||''):ref.period!==undefined)throw new Error('Некорректный месяц ссылки.');
    if(ref.kind==='project'&&!Object.hasOwn(boards,ref.id))throw new Error('Проект ссылки не найден.');
    return ref;
  }
  const key=ref=>{validateRef(ref);return JSON.stringify([ref.kind,ref.board||'',ref.period||'',typeof ref.id,ref.id]);};
  function sourceAt(snapshot,locator){
    if(locator.collection==='week')return snapshot.week?.[locator.day]?.[locator.index];
    if(locator.collection==='scheduledWeekTasks')return snapshot.scheduledWeekTasks?.[locator.index]?.task;
    if(locator.collection==='workspaceBuilder')return snapshot.workspaceBuilder?.blocks?.[locator.index];
    if(locator.collection==='expense')return snapshot.expenseBudgets?.[locator.period]?.expenses?.[locator.index];
    if(locator.collection==='project')return Object.hasOwn(boards,locator.board)?{id:locator.board,title:locator.board==='peresvet'?snapshot.peresvetBoardName||names.peresvet:names[locator.board]}:undefined;
    return snapshot[locator.collection]?.[locator.index];
  }
  const titleOf=(item,kind)=>String(kind==='expense'?item.note||item.description||'Расход':item.title||item.name||item.text||'Без названия').slice(0,240);
  const textOf=(item,kind)=>String(kind==='block'?item.body||'':kind==='course'?item.url||'':kind==='expense'?item.date||'':item.note||item.text||'').slice(0,2000);
  function signature(item,kind){return JSON.stringify({id:item?.id??null,title:titleOf(item||{},kind),text:textOf(item||{},kind),done:!!item?.done,stage:item?.stage||'',type:item?.type||''});}
  function catalog(snapshot,requested=kinds){
    const wanted=new Set(requested),rows=[];
    function add(kind,item,locator,extra={}){if(!item||!wanted.has(kind))return;if(kind==='task'&&!String(item.text||'').trim())return;const ref=entity(item.id)?{kind,id:item.id,...(kind==='card'?{board:extra.board}:{}),...(kind==='expense'?{period:locator.period}:{})}:null;rows.push({key:ref?key(ref):'legacy:'+kind+':'+JSON.stringify(locator),kind,title:titleOf(item,kind),ref,locator,signature:signature(item,kind)});}
    (snapshot.workspaceBuilder?.blocks||[]).forEach((item,index)=>add('block',item,{collection:'workspaceBuilder',index}));
    (snapshot.yearGoals||[]).forEach((item,index)=>add('goal',item,{collection:'yearGoals',index}));
    (snapshot.developmentItems||[]).forEach((item,index)=>add('course',item,{collection:'developmentItems',index}));
    for(const [day,list]of Object.entries(snapshot.week||{}))list.forEach((item,index)=>add('task',item,{collection:'week',day,index}));
    (snapshot.inbox||[]).forEach((item,index)=>add('task',item,{collection:'inbox',index}));
    (snapshot.scheduledWeekTasks||[]).forEach((item,index)=>add('task',item.task,{collection:'scheduledWeekTasks',index}));
    for(const [board,collection]of Object.entries(boards)){add('project',sourceAt(snapshot,{collection:'project',board}),{collection:'project',board});(snapshot[collection]||[]).forEach((item,index)=>add('card',item,{collection,index},{board}));}
    if(wanted.has('expense'))for(const [period,budget]of Object.entries(snapshot.expenseBudgets||{}))(budget.expenses||[]).forEach((item,index)=>add('expense',item,{collection:'expense',period,index}));
    const counts=new Map();for(const row of rows)if(row.ref)counts.set(row.key,(counts.get(row.key)||0)+1);for(const row of rows)row.ambiguous=!!row.ref&&counts.get(row.key)>1;
    return rows;
  }
  function resolve(snapshot,ref,today=localDate()){validateRef(ref);const rows=catalog(snapshot,[ref.kind]).filter(item=>item.ref&&key(item.ref)===key(ref));if(rows.length!==1)return null;const row=rows[0],item=sourceAt(snapshot,row.locator);let sectionId=({goal:'self',course:'development',task:'personal',project:'projects',card:'projects',expense:'treasury'})[ref.kind]||'other',targetId=({goal:'goals',course:'developmentTraining',task:'planning',project:'molvaBoard',card:'molvaBoard',expense:'treasury-expenses'})[ref.kind];if(ref.kind==='task')({sectionId,targetId}=taskTarget(item,row.locator,today));if(ref.kind==='block'){sectionId=snapshot.workspaceBuilder?.sections?.find(section=>section.blocks?.includes(ref.id)&&!section.hidden)?.id||'other';targetId=ref.id;}
    return {ref:clone(ref),title:row.title,text:textOf(item,ref.kind),sectionId,targetId,done:ref.kind==='card'?item.stage==='done':!!item.done,url:ref.kind==='course'?item.url||'':undefined};
  }
  function locate(snapshot,ref){validateRef(ref);const rows=catalog(snapshot,[ref.kind]).filter(item=>item.ref&&key(item.ref)===key(ref));return rows.length===1?{item:sourceAt(snapshot,rows[0].locator),locator:rows[0].locator}:null;}
  function whereUsed(snapshot,ref){const wanted=key(ref),out=[];for(const board of snapshot.personalCanvases?.boards||[])if(board.nodes.some(n=>n.type==='ref'&&n.ref&&key(n.ref)===wanted))out.push({kind:'canvas',title:board.title,sectionId:'self',boardId:board.id});for(const item of snapshot.learningWorkspace?.courses||[])if([item.courseRef,item.practiceRef,item.paymentRef,...item.noteRefs||[]].some(r=>r&&key(r)===wanted))out.push({kind:'course',title:resolve(snapshot,item.courseRef)?.title||'Учебная карточка',sectionId:'development',ref:item.courseRef});for(const item of snapshot.learningWorkspace?.reviews||[])if(item.sourceRef&&key(item.sourceRef)===wanted)out.push({kind:'review',title:String(item.question||'Вопрос для повторения').slice(0,240),sectionId:'development',reviewId:item.id,ref:clone(item.sourceRef)});return out;}
  const Core={validateRef,key,catalog,resolve,locate,sourceAt,signature,whereUsed,taskTarget,kinds,kindLabel,plain,safe,entity};root.PlannerRecordLinksCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;if(typeof document==='undefined')return;
  const contexts=new WeakMap(),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  function runtimeCatalog(requested){return catalog(state,requested).map(row=>{contexts.set(row,{state,scope:scope(),item:sourceAt(state,row.locator)});return row;});}
  function ensure(row){const owner=contexts.get(row);if(!owner||owner.state!==state||owner.scope!==scope())throw new Error('Аккаунт изменился. Выбери запись заново.');const item=sourceAt(state,row.locator);if(!item||(row.kind!=='project'&&owner.item!==item)||signature(item,row.kind)!==row.signature)throw new Error('Запись изменилась. Выбери её заново.');if(row.ambiguous)throw new Error('У записей совпадают ID. Выбери другую запись.');if(row.ref)return clone(row.ref);if(item.id!=null)throw new Error('Существующий ID нельзя заменить.');item.id='record-'+crypto.randomUUID();const ref={kind:row.kind,id:item.id,...(row.kind==='card'?{board:Object.keys(boards).find(k=>boards[k]===row.locator.collection)}:{}),...(row.kind==='expense'?{period:row.locator.period}:{})};validateRef(ref);save();return ref;}
  function open(ref){const record=resolve(state,ref);if(!record){toast('Исходная запись удалена или недоступна.');return false;}if(ref.kind==='expense'){if(root.PlannerFinancePlanning?.openExpense)return root.PlannerFinancePlanning.openExpense(ref.period,ref.id);return root.PlannerFinanceWorkspace.open('expenses');}if(['project','card'].includes(ref.kind)){activeProjectBoard=ref.kind==='project'?ref.id:ref.board;renderMolvaBoard();if(ref.kind==='card'&&locate(state,ref)?.item.archived===true&&root.PlannerProjectArchive?.open){root.PlannerProjectArchive.open(ref.board);return true;}}root.PlannerSpaces?.open(record.sectionId,record.targetId);return true;}
  function showWhereUsed(ref){validateRef(ref);let dialog=document.getElementById('recordUsesDialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='recordUsesDialog';dialog.className='week-dialog';dialog.innerHTML='<div class="row-between"><h2>Где используется</h2><button class="btn ghost" type="button" aria-label="Закрыть">×</button></div><div id="recordUsesList"></div>';dialog.querySelector('button').onclick=()=>dialog.close();document.body.append(dialog);}const owner={state,scope:scope()},host=dialog.querySelector('#recordUsesList');host.replaceChildren();const usages=whereUsed(state,ref);if(!usages.length)host.textContent='Пока нет связанных досок, учебных карточек и вопросов.';for(const usage of usages){const button=document.createElement('button');button.type='button';button.className='btn secondary';button.textContent=usage.title;button.onclick=()=>{if(owner.state!==state||owner.scope!==scope())return;dialog.close();if(usage.kind==='canvas')root.PlannerPersonalCanvas?.open(usage.boardId);else if(usage.kind==='review'){const review=state.learningWorkspace?.reviews.find(item=>item.id===usage.reviewId);if(!review||!review.sourceRef||key(review.sourceRef)!==key(usage.ref)){toast('Связь с вопросом изменилась. Открой список заново.');return;}root.PlannerLearningWorkspace?.openReview(review,review.sourceRef);}else if(root.PlannerLearningWorkspace?.openCourseRef)root.PlannerLearningWorkspace.openCourseRef(usage.ref);else open(usage.ref);};host.append(button);}dialog.showModal();}
  function init(){document.addEventListener('planner:scope-change',()=>document.getElementById('recordUsesDialog')?.close());}
  root.PlannerRecordLinks={catalog:runtimeCatalog,ensure,resolve:ref=>resolve(state,ref),locate:ref=>locate(state,ref),open,whereUsed:ref=>whereUsed(state,ref),showWhereUsed};root.initPlannerRecordLinks=init;
})(typeof globalThis!=='undefined'?globalThis:this);
