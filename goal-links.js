/* Magic Planner build: 39 */
/* Optional joins reference existing goals, project boards and task records. */
(function(root){
  'use strict';
  const boards={molva:'molvaCards',lipchanka:'lipchankaCards',peresvet:'peresvetCards'},names={molva:'Молва',lipchanka:'Липчанка Онлайн',peresvet:'Пересвет'};
  const clone=value=>JSON.parse(JSON.stringify(value)),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
  const safeId=value=>typeof value==='string'&&value.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(value)&&!['__proto__','prototype','constructor'].includes(value);
  const entityId=value=>safeId(value)||typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
  const entityKey=value=>(typeof value==='number'?'n:':'s:')+value;
  const hasGoal=entry=>entry.goalId!==null&&entry.goalId!=='';
  const fail=message=>{throw new Error(message);},uuid=()=>root.crypto?.randomUUID?.()||'link-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const taskKey=ref=>ref?ref.kind==='card'?'card:'+ref.board+':'+entityKey(ref.id):'task:'+entityKey(ref.id):'';
  const linkKey=link=>entityKey(link.goalId)+'|'+(link.projectId||'')+'|'+taskKey(link.task);
  function validate(value){
    if(value===undefined)return value;
    if(!plain(value)||value.version!==1||!Array.isArray(value.links)||value.links.length>10000)fail('Некорректный список связей целей.');
    const ids=new Set(),keys=new Set();
    for(const link of value.links){
      if(!plain(link)||!safeId(link.id)||ids.has(link.id)||!entityId(link.goalId)||(link.projectId!==null&&!Object.hasOwn(boards,link.projectId))||(link.task===null&&link.projectId===null))fail('Некорректная связь цели.');
      const task=link.task;
      if(task!==null&&(!plain(task)||!entityId(task.id)||!['task','card'].includes(task.kind)||task.kind==='card'&&(!Object.hasOwn(boards,task.board)||link.projectId!==null&&link.projectId!==task.board)))fail('Некорректная ссылка на задачу или карточку.');
      const key=linkKey(link);if(keys.has(key))fail('Такая связь уже существует.');ids.add(link.id);keys.add(key);
    }
    return value;
  }
  const config=snapshot=>{validate(snapshot.goalLinks);return snapshot.goalLinks?clone(snapshot.goalLinks):{version:1,links:[]};};
  function projectName(snapshot,id){return id==='peresvet'?String(snapshot.peresvetBoardName||'').trim()||names[id]:names[id];}
  function sourceAt(snapshot,locator){
    if(locator.collection==='week')return snapshot.week?.[locator.day]?.[locator.index];
    if(locator.collection==='inbox')return snapshot.inbox?.[locator.index];
    if(locator.collection==='scheduledWeekTasks')return snapshot.scheduledWeekTasks?.[locator.index]?.task;
    if(Object.hasOwn(boards,locator.collection))return snapshot[boards[locator.collection]]?.[locator.index];
    return undefined;
  }
  function catalog(snapshot){
    const entries=[];
    function task(item,locator,source){if(item&&String(item.text||'').trim())entries.push({kind:'task',id:entityId(item.id)?item.id:null,invalidId:item.id!=null&&!entityId(item.id),title:item.text,done:!!item.done,goalId:item.goalId??null,locator,source});}
    for(const [day,items]of Object.entries(snapshot.week||{}))if(Array.isArray(items))items.forEach((item,index)=>task(item,{collection:'week',day,index},'Неделя · '+day));
    (snapshot.inbox||[]).forEach((item,index)=>task(item,{collection:'inbox',index},'Входящие'));
    (snapshot.scheduledWeekTasks||[]).forEach((item,index)=>task(item.task,{collection:'scheduledWeekTasks',index},'На дату · '+item.date));
    for(const [board,collection]of Object.entries(boards))(snapshot[collection]||[]).forEach((item,index)=>{if(String(item.title||'').trim())entries.push({kind:'card',board,id:entityId(item.id)?item.id:null,invalidId:item.id!=null&&!entityId(item.id),title:item.title,done:item.stage==='done',locator:{collection:board,index},source:projectName(snapshot,board)});});
    const counts=new Map();for(const entry of entries)if(entry.id!==null){const key=taskKey(entry);counts.set(key,(counts.get(key)||0)+1);}
    for(const entry of entries){entry.ambiguous=entry.id!==null&&counts.get(taskKey(entry))>1;entry.key=entry.id!==null&&!entry.ambiguous?taskKey(entry):'legacy:'+JSON.stringify(entry.locator);}
    return entries;
  }
  function resolve(entries,ref){if(!ref)return null;const matches=entries.filter(item=>item.id===ref.id&&item.kind===ref.kind&&(ref.kind!=='card'||item.board===ref.board));return matches.length===1?matches[0]:null;}
  function prepare(snapshot,values,locator,id=uuid()){
    const goal=(snapshot.yearGoals||[]).find(item=>item.id===values.goalId&&entityId(item.id)&&String(item.text||'').trim());if(!goal)fail('Цель уже удалена или переименована. Выбери её заново.');
    const next=config(snapshot);let projectId=values.projectId||null,task=null,assignment=null;
    if(locator){
      const entry=catalog(snapshot).find(item=>equal(item.locator,locator));if(!entry)fail('Задача уже удалена. Выбери другую.');
      if(entry.invalidId)fail('У записи неподдерживаемый существующий ID. Он не будет заменён при создании связи.');
      if(entry.ambiguous)fail('У нескольких записей одинаковый ID. Связь не сохранена, чтобы не выбрать чужую задачу.');
      if(entry.kind==='task'&&hasGoal(entry)&&entry.goalId!==goal.id)fail('У задачи уже выбрана другая цель. Измени её в исходной задаче, затем свяжи записи.');
      const stable=entry.id===null?uuid():entry.id;task=entry.kind==='card'?{kind:'card',board:entry.board,id:stable}:{kind:'task',id:stable};
      if(entry.kind==='card'){if(projectId&&projectId!==entry.board)fail('Карточка относится к другому проекту. Выбери её проект.');projectId=entry.board;}
      if(entry.id===null)assignment={locator:clone(locator),id:stable};
    }
    const link={id,goalId:goal.id,projectId,task};next.links.push(link);validate(next);return {config:next,link,assignment};
  }
  function remove(data,original){const index=data.links.findIndex(link=>link.id===original.id);if(index<0||!equal(data.links[index],original))fail('Связь уже изменилась. Обнови список.');data.links.splice(index,1);}
  function restore(data,link,index){if(data.links.some(item=>item.id===link.id||linkKey(item)===linkKey(link)))fail('Связь уже существует; отмена не заменит новые данные.');data.links.splice(Math.min(index,data.links.length),0,clone(link));validate(data);}
  function summary(snapshot){
    const entries=catalog(snapshot),links=config(snapshot).links,goals=[];
    for(const goal of snapshot.yearGoals||[]){
      if(!entityId(goal.id)||!String(goal.text||'').trim())continue;const items=new Map(),projects=new Map();let missing=0;
      const add=(entry,projectId)=>{items.set(entry.key,entry);if(projectId){if(!projects.has(projectId))projects.set(projectId,new Map());projects.get(projectId).set(entry.key,entry);}};
      for(const entry of entries)if(entry.kind==='task'&&entry.goalId===goal.id)add(entry,null);
      for(const link of links.filter(link=>link.goalId===goal.id)){
        if(link.projectId&&!projects.has(link.projectId))projects.set(link.projectId,new Map());
        if(link.task){const entry=resolve(entries,link.task);if(entry&&!(entry.kind==='task'&&hasGoal(entry)&&entry.goalId!==goal.id))add(entry,link.projectId);else missing++;}
        else for(const entry of entries)if(entry.kind==='card'&&entry.board===link.projectId)add(entry,link.projectId);
      }
      const list=[...items.values()],done=list.filter(item=>item.done).length,total=list.length;
      goals.push({id:goal.id,title:goal.text,manualPercent:Math.max(0,Math.min(100,Number(goal.progress)||0)),done,total,derivedPercent:total?Math.round(done/total*100):null,missing,projects:[...projects].map(([id,rows])=>({id,title:projectName(snapshot,id),done:[...rows.values()].filter(item=>item.done).length,total:rows.size}))});
    }
    return {goals,total:goals.reduce((sum,goal)=>sum+goal.total,0),done:goals.reduce((sum,goal)=>sum+goal.done,0),missing:links.filter(link=>!goals.some(goal=>goal.id===link.goalId)).length+goals.reduce((sum,goal)=>sum+goal.missing,0)};
  }
  const Core={validate,config,catalog,resolve,prepare,sourceAt,summary,taskKey,linkKey,remove,restore,clone,equal,projectName,entityId,entityKey};root.GoalLinksCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;
  let initialized=false,rendering=false,queued=false,edit=null;const get=id=>document.getElementById(id),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()}),current=value=>value&&value.state===state&&value.scope===scope();
  function message(text=''){get('goalLinksMessage').textContent=text;}
  function queue(){if(queued||!initialized)return;queued=true;setTimeout(()=>{queued=false;renderPlannerGoalLinks();},0);}
  function write(callback,observed=scope()){
    if(observed!==scope())fail('Аккаунт изменился. Открой связи заново.');const token=JSON.stringify(state.goalLinks??null),next=config(state);callback(next);validate(next);if(token!==JSON.stringify(state.goalLinks??null))fail('Связи изменились. Повтори действие.');state.goalLinks=next;save();renderAll();
  }
  function remember(label,callback,observed){
    if(typeof undoStack==='undefined')return;undoStack.push({label,restore:()=>{try{write(callback,observed);return {ok:true};}catch(error){return {ok:false,message:error.message};}}});if(undoStack.length>20)undoStack.shift();updateUndoBar();
  }
  function openEditor(){
    const entries=catalog(state),form=get('goalLinksForm');edit={...owner(),goals:new Map(),entries:entries.map(entry=>({...entry,original:clone(sourceAt(state,entry.locator))}))};form.reset();get('goalLinksError').textContent='';
    form.elements.goal.replaceChildren();for(const goal of state.yearGoals||[])if(entityId(goal.id)&&String(goal.text||'').trim()){const option=document.createElement('option');option.value=entityKey(goal.id);option.textContent=goal.text;edit.goals.set(option.value,goal.id);form.elements.goal.append(option);}
    form.elements.project.replaceChildren();const noProject=document.createElement('option');noProject.value='';noProject.textContent='Без проекта';form.elements.project.append(noProject);for(const id of Object.keys(boards)){const option=document.createElement('option');option.value=id;option.textContent=projectName(state,id);form.elements.project.append(option);}
    form.elements.task.replaceChildren();const noTask=document.createElement('option');noTask.value='';noTask.textContent='Весь проект · без отдельной задачи';form.elements.task.append(noTask);entries.forEach((entry,index)=>{const option=document.createElement('option');option.value=String(index);option.textContent=entry.source+' · '+entry.title+(entry.done?' ✓':'');form.elements.task.append(option);});
    get('goalLinksEditor').showModal();form.elements.goal.focus();
  }
  function saveEditor(event){
    event.preventDefault();const form=event.currentTarget,context=edit;
    try{
      if(!current(context))fail('Аккаунт или данные изменились. Открой связи заново.');
      const entry=form.elements.task.value===''?null:context.entries[Number(form.elements.task.value)];
      if(entry&&!equal(sourceAt(state,entry.locator),entry.original))fail('Задача уже изменилась. Открой список заново.');
      if(!context.goals.has(form.elements.goal.value))fail('Выбери существующую цель.');
      const prepared=prepare(state,{goalId:context.goals.get(form.elements.goal.value),projectId:form.elements.project.value},entry?.locator);
      if(!current(context))fail('Аккаунт изменился.');
      if(prepared.assignment)sourceAt(state,prepared.assignment.locator).id=prepared.assignment.id;
      state.goalLinks=prepared.config;save();get('goalLinksEditor').close();renderAll();remember('Связь добавлена',next=>remove(next,prepared.link),context.scope);message('Связь сохранена');
    }catch(error){get('goalLinksError').textContent=error.message;}
  }
  function renderPlannerGoalLinks(){
    if(!initialized||rendering)return;rendering=true;
    try{
      const snapshot=state,entries=catalog(snapshot),data=summary(snapshot),host=get('goalLinksSummary');host.replaceChildren();
      for(const goal of data.goals){const row=document.createElement('article');row.className='goal-link-goal';const title=document.createElement('h3');title.textContent=goal.title;const manual=document.createElement('p');manual.className='small';manual.textContent='Ручная отметка цели: '+goal.manualPercent+'%';const progress=document.createElement('p');progress.textContent=goal.total?'По связанным записям: '+goal.done+' из '+goal.total+' · '+goal.derivedPercent+'%':'Пока нет доступных связанных задач';row.append(title,manual,progress);if(goal.total){const bar=document.createElement('progress');bar.max=goal.total;bar.value=goal.done;bar.setAttribute('aria-label','Выполнено связанных записей: '+goal.title);row.append(bar);}for(const project of goal.projects){const label=document.createElement('p');label.className='small';label.textContent=project.title+': '+project.done+' из '+project.total;row.append(label);}if(goal.missing){const note=document.createElement('p');note.className='small';note.textContent='Недоступных ссылок: '+goal.missing;row.append(note);}host.append(row);}
      if(!data.goals.length)host.textContent='Добавь цель в существующем списке годовых целей, затем свяжи её с проектом или задачей.';
      get('goalLinksAdd').disabled=!data.goals.length;const list=get('goalLinksRows');list.replaceChildren();
      for(const link of config(snapshot).links){
        const row=document.createElement('div');row.className='goal-link-row';
        const goal=snapshot.yearGoals.find(goal=>goal.id===link.goalId),entry=resolve(entries,link.task),label=document.createElement('span');
        label.textContent=(goal?.text||'Цель недоступна')+' → '+(link.projectId?projectName(snapshot,link.projectId):'Без проекта')+(link.task?' → '+(entry?.title||'Задача недоступна'):' · все карточки проекта');
        if(entry?.kind==='task'&&hasGoal(entry)&&entry.goalId!==link.goalId)label.textContent+=' · в исходной задаче выбрана другая цель';
        const removeButton=document.createElement('button');removeButton.type='button';removeButton.className='btn ghost';removeButton.textContent='Убрать связь';removeButton.dataset.goalLinkRemove=link.id;
        const context=owner(),original=clone(link);removeButton.onclick=()=>{try{if(!current(context))fail('Аккаунт или данные изменились. Обнови список.');let index;write(next=>{index=next.links.findIndex(item=>item.id===original.id);remove(next,original);},context.scope);remember('Связь убрана',next=>restore(next,original,index),context.scope);message('Связь убрана');}catch(error){message(error.message);}};
        row.append(label,removeButton);list.append(row);
      }
    }catch(error){message(error.message);}finally{rendering=false;}
  }
  function openPanel(){openPlannerView('self');get('goalLinksHost').scrollIntoView({block:'start',behavior:'smooth'});get('goalLinksAdd').focus();}
  function initPlannerGoalLinks(){
    if(initialized||!get('self'))return;initialized=true;const host=document.createElement('section');host.id='goalLinksHost';host.className='card goal-links-panel';host.innerHTML='<div class="row-between"><h2>Связи целей</h2><button class="btn" id="goalLinksAdd" type="button">+ Связать</button></div><p class="small">Выбирай уже существующие записи. Связь с целым проектом считает его карточки; с отдельной задачей — только её. Ручная отметка цели сохраняется отдельно.</p><div id="goalLinksSummary" class="goal-links-summary"></div><details><summary>Добавленные связи</summary><div id="goalLinksRows"></div></details><p class="small">Связи с целями, выбранные в самих задачах, также учитываются автоматически. Их можно изменить в задаче. В прогресс входят доступные задачи и карточки текущих проектов.</p><p id="goalLinksMessage" class="small" role="status" aria-live="polite"></p>';get('self').append(host);get('goalLinksAdd').onclick=openEditor;
    const dialog=document.createElement('dialog');dialog.id='goalLinksEditor';dialog.className='week-dialog goal-links-dialog';dialog.innerHTML='<form id="goalLinksForm"><div class="row-between"><h2>Связать существующие записи</h2><button class="btn ghost" type="button" data-goal-links-close aria-label="Закрыть">×</button></div><label>Цель<select name="goal" required></select></label><label>Проект<select name="project"></select></label><label>Задача или карточка<select name="task"></select></label><p class="small">Выбери проект, отдельную задачу или оба пункта. Тексты и статусы остаются в исходных записях.</p><p id="goalLinksError" class="small" role="status" aria-live="polite"></p><div class="row-between"><button class="btn ghost" type="button" data-goal-links-close>Отмена</button><button class="btn" type="submit">Сохранить связь</button></div></form>';document.body.append(dialog);get('goalLinksForm').onsubmit=saveEditor;dialog.querySelectorAll('[data-goal-links-close]').forEach(button=>button.onclick=()=>dialog.close());dialog.addEventListener('close',()=>{edit=null;});
    get('goalLinksForm').elements.task.onchange=event=>{const entry=edit?.entries[Number(event.target.value)];if(event.target.value!==''&&entry?.kind==='card')get('goalLinksForm').elements.project.value=entry.board;};
    const source=get('yearGoalCount');if(source){const button=document.createElement('button');button.id='goalLinksOpen';button.type='button';button.className='cabinet-link';button.textContent='Связи целей и проектов ›';button.onclick=openPanel;source.after(button);}
    const previousRender=renderAll,previousRefresh=refreshOpenCabinet,previousSave=save;renderAll=function(){const result=previousRender.apply(this,arguments);renderPlannerGoalLinks();return result;};refreshOpenCabinet=function(){const result=previousRefresh.apply(this,arguments);renderPlannerGoalLinks();return result;};save=function(){const result=previousSave.apply(this,arguments);queue();return result;};
    document.addEventListener('planner:scope-change',()=>{edit=null;dialog.close();message();queue();});renderPlannerGoalLinks();
  }
  root.initPlannerGoalLinks=initPlannerGoalLinks;root.renderPlannerGoalLinks=renderPlannerGoalLinks;root.getGoalLinksSummary=snapshot=>summary(snapshot||state);
})(typeof globalThis!=='undefined'?globalThis:this);
