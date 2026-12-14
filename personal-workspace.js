/* Magic Planner build: 58 */
/* Personal views reuse canonical tasks, events, trip preparations and shared materials. */
(function(root){
  'use strict';
  if(typeof document==='undefined')return;
  const get=id=>document.getElementById(id),copy=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const life=()=>root.PlannerLifeCore,refs=()=>root.PlannerRecordLinksCore,categories=()=>root.PersonalWishesCore.categories(state);
  const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local',owner=()=>({state,scope:scope()}),current=o=>o&&o.state===state&&o.scope===scope();
  const today=()=>root.PlannerFocusHabitsCore.dateInfo().date;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const button=(text,action,cls='btn secondary')=>{const n=el('button',text,cls);n.type='button';n.onclick=()=>attempt(action);return n;};
  const labelDate=date=>date?date.slice(8)+'.'+date.slice(5,7)+'.'+date.slice(0,4):'Без даты';
  const views=[['tasks','Дела'],['calendar','Календарь'],['wishes','Хочу'],['trips','Поездки'],['balance','Колесо баланса'],['maps','Карты'],['goals','Цели'],['care','Самочувствие']];
  const selfViews=new Set(['maps','goals','care']);
  let ready=false,rendering=false,query='',category='',ramView=null,draft=null,legacyOpening=false,nativeSpaceOpen=null,nativeViewOpen=null,selfRouting=false;
  const intents=new WeakMap();
  const fail=text=>{throw new Error(text);};
  function status(text=''){get('personalWorkspaceStatus').textContent=text;}
  function attempt(action){try{return action();}catch(e){status(e.message);return false;}}
  function requireOwner(o){if(!current(o))fail('Аккаунт или данные изменились. Повтори действие.');}
  function view(){const saved=state.settings.personalWorkspace?.view;return ramView||(views.some(([key])=>key===saved)?saved:'tasks');}
  function setView(value,persist=true){
    if(!views.some(([key])=>key===value))return;
    if(persist){const next={...(state.settings.personalWorkspace||{}),view:value};if(!same(next,state.settings.personalWorkspace)){state.settings.personalWorkspace=next;save();}ramView=null;}else ramView=value;
    if(selfViews.has(value))selectSelf(value);
    status();render();
  }
  function selfArea(target){
    if(['goals','monthlyGoalBox','goalLinksHost'].includes(target))return 'goals';
    if(['body','developmentBodyHost','spaceCareMonth'].includes(target))return 'care';
    const block=builderConfig().blocks.find(b=>b.id===target);if(block)return root.PlannerSpacesCore.areaFor('self',block);
    const pane=target&&get(target)?.closest('[data-space-section="self"]');
    return pane?.dataset.spaceArea||(selfViews.has(view())?view():root.PlannerSpaces.currentArea('self')||'maps');
  }
  function selectSelf(area,target,closeMaterials=true){
    if(!ready||!nativeSpaceOpen||!nativeViewOpen||selfRouting)return true;
    selfRouting=true;try{
      if(closeMaterials&&root.OverviewFloatingWindows.isOpen('personalSelfMaterials'))root.OverviewFloatingWindows.close('personalSelfMaterials');
      nativeSpaceOpen.call(root.PlannerSpaces,'self',target||'space-pane-self-'+area);
      nativeViewOpen.call(root,'personal');
      get('self').classList.add('active');root.PlannerSpaces.render();root.PlannerWorkspaceTools.render();return true;
    }finally{selfRouting=false;}
  }
  function openSelf(target,area=selfArea(target)){
    ramView=selfViews.has(area)?area:'maps';const result=selectSelf(ramView,target);render();return result;
  }
  function openSelfMaterials(){
    const selected=root.PlannerSpaces.currentArea('self')||'care';selectSelf(selected,undefined,false);
    const dialog=root.OverviewFloatingWindows.open('personalSelfMaterials');
    get('self').classList.add('active');get('personalSelfMaterialArea').value=selected;root.PlannerSpaces.render();root.PlannerWorkspaceTools.render();
    if(dialog&&!dialog.dataset.personalSelfClose){dialog.dataset.personalSelfClose='true';dialog.addEventListener('close',()=>{if(!selfRouting&&document.body.dataset.view==='personal'&&selfViews.has(view()))selectSelf(view());render();});}
    return dialog;
  }
  const rows=()=>life().taskRows(state).filter(row=>row.section==='personal');
  function capture(row){return {...owner(),row,raw:row.task,before:JSON.stringify(row.task),date:row.date};}
  function checked(c){
    requireOwner(c);const row=life().taskRows(state).find(row=>row.task===c.raw);
    if(!row||row.ambiguous||JSON.stringify(row.task)!==c.before||row.date!==c.date)fail('Задача изменилась. Открой её заново.');return row;
  }
  function installGuards(page){
    const control=e=>e.target.closest?.('button,input,select,textarea,summary');
    const mark=e=>{const n=control(e);if(n)intents.set(n,owner());};
    for(const type of ['pointerdown','keydown','focusin'])page.addEventListener(type,mark,true);
    for(const type of ['click','change','input'])page.addEventListener(type,e=>{const n=control(e),intent=n&&intents.get(n);if(intent&&!current(intent)){e.preventDefault();e.stopImmediatePropagation();status('Аккаунт изменился. Повтори действие.');render();return;}if(n&&type!=='input')intents.delete(n);},true);
  }
  function remember(label,observed,restore){
    undoStack.push({label,restore:()=>{try{requireOwner(observed);restore();renderAll();return {ok:true};}catch(e){return {ok:false,message:e.message};}}});
    if(undoStack.length>20)undoStack.shift();updateUndoBar();
  }
  function complete(c,value){
    const row=checked(c),before=!!row.task.done;row.task.done=value;save();
    remember(value?'Личное дело выполнено':'Личное дело возвращено',c,()=>{const found=life().taskRows(state).find(r=>r.task===c.raw);if(!found||!!found.task.done!==value)fail('Отметка задачи уже изменилась.');found.task.done=before;});renderAll();
  }
  function effectiveDate(row){
    const link=row.ref&&life().config(state).taskEvents.find(l=>refs().key(l.taskRef)===refs().key(row.ref));
    const event=link&&(state.scheduleEntries||[]).find(e=>e.id===link.eventId);return event?.date||row.date;
  }
  function matching(row){return (!category||row.task.personalCategoryId===category)&&(!query||[row.task.text,categories().find(c=>c.id===row.task.personalCategoryId)?.name].some(v=>String(v||'').toLocaleLowerCase().includes(query.toLocaleLowerCase().trim())));}
  function taskCard(row){
    const c=capture(row),card=el('article',null,'personal-task-card');card.dataset.personalTask=row.key;
    const check=el('input');check.type='checkbox';check.checked=!!row.task.done;check.setAttribute('aria-label','Выполнено: '+row.title);check.onchange=()=>attempt(()=>complete(c,check.checked));
    const title=button(row.task.text,()=>openTask(checked(c)),'personal-task-title');
    const meta=el('p',null,'personal-task-meta'),date=effectiveDate(row),cat=categories().find(cat=>cat.id===row.task.personalCategoryId);
    if(cat)card.dataset.personalColor=cat.color;
    meta.textContent=[date?labelDate(date):'Без даты',cat?.name||(row.task.personalCategoryId?'Категория в архиве':''),row.task.returnOn&&row.task.returnOn>today()?'Вернуться '+labelDate(row.task.returnOn):''].filter(Boolean).join(' · ');
    const actions=el('div',null,'personal-task-actions');actions.append(button('Изменить',()=>openTask(checked(c)),'btn ghost'),button('Назначить время',()=>root.PlannerLife.openTaskTime(checked(c),date||today()),'btn ghost'));
    const picker=root.PersonalCalendar?.slotPicker(row,date||today());if(picker)actions.append(picker);
    card.append(check,title,meta,actions);card.draggable=!row.task.done;
    card.ondragstart=e=>{try{checked(c);root.PersonalCalendar.dragTask(row);e.dataTransfer?.setData('text/x-planner-personal-task',row.key);}catch(error){e.preventDefault();status(error.message);}};
    card.ondragend=()=>root.PersonalCalendar.endTaskDrag();return card;
  }
  function drawTasks(){
    const host=get('personalTasksHost');host.replaceChildren();const groups={week:[],undated:[],waiting:[],overdue:[],future:[],done:[]};
    const monday=root.PersonalCalendarCore.monday(today()),sunday=life().addDays(monday,6),list=rows().filter(matching);
    for(const row of list){const date=effectiveDate(row);const key=row.task.done?'done':row.task.personalWaiting||row.task.returnOn&&row.task.returnOn>today()?'waiting':!date?'undated':date<monday?'overdue':date>sunday?'future':'week';groups[key].push(row);}
    const grid=el('div',null,'personal-task-groups');
    for(const [key,title]of [['week','На этой неделе'],['undated','Без даты'],['waiting','Ожидаю']]){const group=el('section');group.dataset.personalTaskGroup=key;group.append(el('h2',title+' · '+groups[key].length));for(const row of groups[key])group.append(taskCard(row));if(!groups[key].length)group.append(el('p','Пока нет дел','small'));grid.append(group);}host.append(grid);
    for(const [key,title]of [['overdue','Раньше этой недели'],['future','Позже'],['done','Выполнено']]){if(!groups[key].length)continue;const details=el('details',null,'personal-task-'+key);details.append(el('summary',title+' · '+groups[key].length));for(const row of groups[key])details.append(taskCard(row));host.append(details);}
    get('personalWorkspaceCount').textContent=list.length+' из '+rows().length+' дел';
  }
  function drawFilters(){
    const host=get('personalWorkspaceFilter');host.replaceChildren();const all=button('Все категории',()=>{category='';render();});all.dataset.personalCategory='';all.setAttribute('aria-pressed',String(!category));host.append(all);
    const assigned=new Set(rows().map(r=>r.task.personalCategoryId).filter(Boolean));for(const cat of categories().filter(c=>!c.archived||assigned.has(c.id))){const b=button(cat.name+(cat.archived?' · архив':''),()=>{category=cat.id;render();});b.dataset.personalCategory=cat.id;b.dataset.personalColor=cat.color;b.setAttribute('aria-pressed',String(category===cat.id));host.append(b);}
    const count=el('span',null,'small');count.id='personalWorkspaceCount';count.setAttribute('aria-live','polite');host.append(count);host.hidden=view()!=='tasks';
  }
  function openTask(row=null){
    const captured=row?capture(row):null;if(captured)checked(captured);draft={...owner(),captured};const form=get('personalTaskForm');form.reset();form.elements.text.value=row?.task.text||'';form.elements.date.value=row?.date||'';form.elements.returnOn.value=row?.task.returnOn||'';form.elements.waiting.checked=!!row?.task.personalWaiting;
    const select=form.elements.category;select.replaceChildren(new Option('Без категории',''));for(const c of categories().filter(c=>!c.archived||c.id===row?.task.personalCategoryId))select.append(new Option(c.name+(c.archived?' · архив':''),c.id));
    const old=row?.task.personalCategoryId;if(old&&![...select.options].some(o=>o.value===old))select.append(new Option('Сохранённая категория',old));select.value=old||'';
    const linked=row?.ref&&life().config(state).taskEvents.find(l=>refs().key(l.taskRef)===refs().key(row.ref));
    draft.linkedDate=!!linked&&(state.scheduleEntries||[]).some(e=>e.id===linked.eventId);
    form.elements.date.disabled=draft.linkedDate;if(draft.linkedDate)form.elements.date.value=effectiveDate(row)||'';
    get('personalTaskDateHint').hidden=!draft.linkedDate;
    get('personalTaskDelete').hidden=!row;get('personalTaskTitle').textContent=row?'Личное дело':'Новое дело';get('personalTaskError').textContent='';get('personalTaskDialog').showModal();form.elements.text.focus();
  }
  const wrapperMeta=row=>row?.locator.collection==='scheduledWeekTasks'?Object.fromEntries(Object.entries(state.scheduledWeekTasks[row.locator.index]).filter(([key])=>key!=='task')):null;
  const taskLinks=ref=>life().config(state).taskEvents.filter(l=>refs().key(l.taskRef)===refs().key(ref));
  function taskUsed(ref){const eq=value=>value&&refs().key(value)===refs().key(ref),config=life().config(state);return refs().whereUsed(state,ref).length||taskLinks(ref).length||Object.values(config.dailyPins).some(list=>list.some(eq))||config.trips.some(trip=>trip.tasks.some(t=>eq(t.ref)))||(state.personalLife?.wishes||[]).some(wish=>eq(wish.taskRef));}
  const fields=t=>({text:t.text,plannerSection:t.plannerSection,returnOn:t.returnOn,personalCategoryId:t.personalCategoryId,personalWaiting:t.personalWaiting});
  function putFields(t,f){for(const key of Object.keys(fields({})))if(f[key]===undefined)delete t[key];else t[key]=f[key];}
  function saveTask(e){
    e.preventDefault();try{
      const d=draft;requireOwner(d);const f=get('personalTaskForm'),text=f.elements.text.value.trim(),date=d.linkedDate?d.captured.date:f.elements.date.value||null,returnOn=f.elements.returnOn.value||null,cat=f.elements.category.value||null;
      if(!text||text.length>10000||date&&!life().validDate(date)||returnOn&&!life().validDate(returnOn)||cat&&!root.PersonalWishesCore.safeId(cat))fail('Проверь текст, категорию и даты.');
      const row=d.captured?checked(d.captured):null,task=row?.task||{id:'task-'+crypto.randomUUID(),text,done:false,plannerSection:'personal'};
      if(row&&!row.ref&&task.id!=null)fail('Существующий ID нельзя заменить.');
      const ref=row?.ref||{kind:'task',id:task.id||'task-'+crypto.randomUUID()},before=row?{fields:fields(task),date:row.date,wrapper:wrapperMeta(row),index:row.locator.index}:null;
      const afterFields={...fields(task),text,plannerSection:'personal',personalWaiting:f.elements.waiting.checked,personalCategoryId:cat,returnOn:returnOn||undefined};
      const candidate=copy(state);if(row){const item=refs().sourceAt(candidate,row.locator);item.id=ref.id;putFields(item,afterFields);}else candidate.inbox.push({...task,...afterFields});
      life().moveTask(candidate,ref,{date,section:'personal',returnOn});root.PlannerPersistenceCore.validateState(candidate,defaults);
      task.id=ref.id;if(!row)state.inbox.push(task);putFields(task,afterFields);life().moveTask(state,ref,{date,section:'personal',returnOn});
      const after=fields(task),created=copy(task);save();const savedRow=rows().find(r=>r.task===task),savedLocator=copy(savedRow.locator),savedWrapper=wrapperMeta(savedRow),savedLinks=copy(taskLinks(ref));
      remember(row?'Личное дело изменено':'Личное дело добавлено',d,()=>{const found=rows().find(r=>r.ref&&refs().key(r.ref)===refs().key(ref));if(!found)fail('Задача недоступна.');if(!same(wrapperMeta(found),savedWrapper)||!same(taskLinks(ref),savedLinks))fail('Размещение или время задачи уже изменились.');if(before){if(!same(fields(found.task),after)||found.date!==date)fail('Задача уже изменилась.');putFields(found.task,before.fields);life().moveTask(state,ref,{date:before.date});if(before.wrapper){const restored=rows().find(r=>r.task===task),list=state.scheduledWeekTasks;list.splice(restored.locator.index,1);list.splice(Math.min(before.index,list.length),0,{...before.wrapper,task});}}else{if(taskUsed(ref)||!same(found.task,created)||found.date!==date||!same(found.locator,savedLocator))fail('Задача уже изменилась.');const p=found.locator;if(p.collection==='week')state.week[p.day].splice(p.index,1);else state[p.collection].splice(p.index,1);}});
      get('personalTaskDialog').close();renderAll();
    }catch(error){get('personalTaskError').textContent=error.message;}
  }
  function deleteTask(){
    try{const row=checked(draft.captured),p=row.locator,linked=row.ref&&life().config(state).taskEvents.some(l=>refs().key(l.taskRef)===refs().key(row.ref));if(linked&&!confirm('Удалить дело? Событие останется в календаре, дело будет в корзине.'))return;
      const list=p.collection==='week'?state.week[p.day]:state[p.collection];if(root.PlannerTrash.removeRecord(list,p.index,{label:'Личное дело удалено'}))get('personalTaskDialog').close();
    }catch(e){get('personalTaskError').textContent=e.message;}
  }
  function tripCard(trip){
    const observed=owner(),raw=trip,before=JSON.stringify(trip),check=()=>{requireOwner(observed);const found=life().config(state).trips.filter(t=>t.id===trip.id);if(found.length!==1||found[0]!==raw||JSON.stringify(raw)!==before)fail('Поездка изменилась. Открой её заново.');};
    const card=el('article',null,'personal-trip-card');card.dataset.personalTrip=trip.id;card.append(el('h2',trip.title,'personal-trip-title'),el('p',labelDate(trip.startDate)+' — '+labelDate(trip.endDate),'personal-trip-meta'));
    if(trip.route)card.append(el('p',trip.route,'personal-trip-route'));
    const checklist=el('div',null,'personal-trip-checklist');for(const prep of trip.tasks){const located=refs().locate(state,prep.ref),taskRow=located&&life().taskRows(state).find(r=>r.task===located.item);const label=el('label'),box=el('input');box.type='checkbox';box.checked=!!taskRow?.task.done;box.disabled=!taskRow||taskRow.ambiguous;if(taskRow){const captured=capture(taskRow);box.onchange=()=>attempt(()=>{check();complete(captured,box.checked);});}label.append(box,document.createTextNode(taskRow?.task.text||'Связанная задача недоступна'));checklist.append(label);}card.append(checklist);
    const links=el('div',null,'personal-trip-links');for(const link of trip.links){if(!root.PersonalWishesCore.safeUrl(link.url))continue;const a=el('a',link.title||'Ссылка');a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';links.append(a);}card.append(links);
    const actions=el('div',null,'personal-trip-actions');actions.append(button('Открыть план',()=>{check();root.PlannerLife.openTrip(trip.id);}),button('В корзину',()=>{check();const list=state.lifePlan.trips;root.PlannerTrash.removeRecord(list,list.indexOf(raw),{label:'Поездка удалена'});},'btn ghost'));card.append(actions);return card;
  }
  function drawTrips(){
    const host=get('personalTripsHost');host.replaceChildren();const trips=life().config(state).trips.filter(t=>!query||[t.title,t.route].some(v=>v.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()))),grid=el('div',null,'personal-trip-grid');for(const trip of trips.filter(t=>t.endDate>=today()).sort((a,b)=>a.startDate.localeCompare(b.startDate)))grid.append(tripCard(trip));if(!grid.children.length)grid.append(el('p','Добавь поездку — маршрут и подготовка будут рядом.','small'));host.append(grid);
    const past=trips.filter(t=>t.endDate<today()).sort((a,b)=>b.startDate.localeCompare(a.startDate));if(past.length){const details=el('details',null,'personal-trip-past'),old=el('div',null,'personal-trip-grid');details.append(el('summary','Прошедшие поездки · '+past.length));for(const trip of past)old.append(tripCard(trip));details.append(old);host.append(details);}
  }
  function openLegacy(){
    if(selfViews.has(view()))return openSelfMaterials();
    if(legacyOpening)return;legacyOpening=true;try{const dialog=root.OverviewFloatingWindows.open('personalLegacy');root.PlannerSpaces.render();root.PlannerWorkspaceTools.render();return dialog;}finally{legacyOpening=false;}
  }
  function openMeeting(){root.openPlannerScheduleEntry(null,today(),600);const form=get('plannerScheduleForm');if(form?.elements.kind){form.elements.kind.value='personal';form.elements.kind.dispatchEvent(new Event('change',{bubbles:true}));}}
  function render(){
    if(!ready||rendering)return;rendering=true;try{
      if(document.body.dataset.view!=='personal'&&!root.OverviewFloatingWindows.isOpen('personalLegacy')&&!root.OverviewFloatingWindows.isOpen('personalSelfMaterials'))return;
      get('personalWorkspaceTitle').textContent=builderConfig().sections.find(s=>s.id==='personal')?.title||'Личное';
      if(document.activeElement!==get('personalWorkspaceSearch'))get('personalWorkspaceSearch').value=query;
      for(const b of get('personalWorkspaceTabs').children)b.setAttribute('aria-pressed',String(b.dataset.personalView===view()));
      for(const [key,id]of [['tasks','personalTasksHost'],['calendar','personalCalendarHost'],['wishes','personalWishesHost'],['trips','personalTripsHost'],['balance','personalBalanceHost']])get(id).hidden=view()!==key;
      get('personalSelfHost').hidden=!selfViews.has(view());
      get('self').classList.toggle('active',selfViews.has(view())||root.OverviewFloatingWindows.isOpen('personalSelfMaterials'));
      get('personalWorkspaceSearch').hidden=selfViews.has(view())||view()==='balance';get('personalWorkspaceCategories').hidden=get('personalWorkspaceSearch').hidden;
      drawFilters();drawTasks();drawTrips();root.PersonalWishes.render(query);root.PersonalCalendar.render();root.BalanceWheel?.render();
    }finally{rendering=false;}
  }
  function makeDialogs(){
    const wrapper=el('div');wrapper.innerHTML='<dialog id="personalAddDialog" class="week-dialog personal-workspace-dialog"><div class="row-between"><h2>Что добавить?</h2><button class="btn ghost" type="button" data-personal-close aria-label="Закрыть">×</button></div><div id="personalAddChoices" class="personal-add-choices"></div></dialog><dialog id="personalTaskDialog" class="week-dialog personal-workspace-dialog"><form id="personalTaskForm"><div class="row-between"><h2 id="personalTaskTitle">Личное дело</h2><button class="btn ghost" type="button" data-personal-close aria-label="Закрыть">×</button></div><label>Что нужно сделать?<textarea name="text" required maxlength="10000" rows="3"></textarea></label><div class="personal-task-fields"><label>Дата<input name="date" type="date" min="1900-01-01" max="9998-12-31"></label><label>Категория<select name="category"></select></label><label>Вернуться к делу<input name="returnOn" type="date" min="1900-01-01" max="9998-12-31"></label><label><input name="waiting" type="checkbox"> Ожидаю</label></div><p id="personalTaskDateHint" class="small" hidden>Дата связана с событием. Измени её кнопкой «Назначить время» в карточке дела.</p><p id="personalTaskError" class="small" role="alert"></p><div class="helper-edit-actions"><button class="btn" type="submit">Сохранить</button><button id="personalTaskDelete" class="btn ghost" type="button">В корзину</button><button class="btn secondary" type="button" data-personal-close>Отмена</button></div></form></dialog>';
    document.body.append(wrapper);for(const b of wrapper.querySelectorAll('[data-personal-close]'))b.onclick=()=>b.closest('dialog').close();get('personalTaskForm').onsubmit=saveTask;get('personalTaskDelete').onclick=deleteTask;
    for(const [id,title,action]of [['task','Дело',()=>openTask()],['meeting','Встречу',openMeeting],['wish','Желание',()=>root.PersonalWishes.open()],['trip','Поездку',()=>root.PlannerLife.openTrip()]]){const b=button(title,()=>{const observed=get('personalAddDialog')._owner;requireOwner(observed);get('personalAddDialog').close();action();});b.dataset.personalAdd=id;get('personalAddChoices').append(b);}
  }
  function init(){
    if(ready||!get('personal'))return;const page=get('personal'),workspace=el('section');workspace.id='personalWorkspaceRoot';const toolbar=el('div',null,'personal-workspace-toolbar'),heading=el('h1');heading.id='personalWorkspaceTitle';
    const search=el('input');search.id='personalWorkspaceSearch';search.type='search';search.maxLength=2000;search.placeholder='Найти в личном';search.setAttribute('aria-label','Поиск в личном');search.oninput=()=>{query=search.value.slice(0,2000);render();};
    const add=button('+ Добавить',()=>{get('personalAddDialog')._owner=owner();get('personalAddDialog').showModal();});add.id='personalWorkspaceAdd';add.setAttribute('aria-haspopup','dialog');
    const cats=button('Категории',()=>root.PersonalWishes.openCategories());cats.id='personalWorkspaceCategories';const notes=button('Материалы',openLegacy);notes.id='personalWorkspaceNotes';toolbar.append(heading,search,add,cats,notes);workspace.append(toolbar);
    const tabs=el('div');tabs.id='personalWorkspaceTabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Режим личного раздела');for(const [id,title]of views){const b=button(title,()=>setView(id));b.dataset.personalView=id;tabs.append(b);}workspace.append(tabs);
    const filter=el('div');filter.id='personalWorkspaceFilter';workspace.append(filter);for(const id of ['personalTasksHost','personalCalendarHost','personalWishesHost','personalTripsHost','personalBalanceHost','personalSelfHost']){const host=el('section');host.id=id;workspace.append(host);}const message=el('p',null,'small');message.id='personalWorkspaceStatus';message.setAttribute('role','status');message.setAttribute('aria-live','polite');workspace.append(message);
    const oldToolbar=page.querySelector(':scope>.builder-section-toolbar');if(oldToolbar)oldToolbar.hidden=true;const source=el('div');source.id='personalLegacySource';source.hidden=true;const actions=el('div',null,'helper-edit-actions');actions.append(button('+ Блок или таблица',()=>oldToolbar?.querySelector('[data-builder-add]')?.click()),button('Все блоки',()=>root.openBlockRegistry?.()));source.append(actions);
    for(const node of [...page.children])if(node!==oldToolbar)source.append(node);page.append(workspace,source);page.classList.add('personal-workspace-ready');installGuards(page);makeDialogs();
    const self=get('self');if(self){get('personalSelfHost').append(self);self.classList.add('personal-unified-self');
      const tools=el('div',null,'personal-self-material-tools');tools.id='personalSelfMaterialTools';const area=el('select');area.id='personalSelfMaterialArea';area.setAttribute('aria-label','Материалы прежнего раздела Я');for(const item of root.PlannerSpaces.areas('self'))area.append(new Option(item.label,item.id));area.onchange=()=>attempt(()=>{const observed=intents.get(area);if(observed)requireOwner(observed);selectSelf(area.value,undefined,false);render();});
      tools.append(area,button('+ Блок или таблица',()=>self.querySelector(':scope>.builder-section-toolbar [data-builder-add]')?.click()),button('Все блоки',()=>root.openBlockRegistry?.()));self.prepend(tools);
    }
    root.OverviewFloatingWindows.register('personalLegacy',{title:'Материалы и прежние планы',source:'personalLegacySource',parent:'personal',refresh:()=>{root.PlannerSpaces.render();root.PlannerWorkspaceTools.render();}});
    root.OverviewFloatingWindows.register('personalSelfMaterials',{title:'Материалы · Я и Личное',source:'self',parent:'personal',refresh:()=>{root.PlannerSpaces.render();root.PlannerWorkspaceTools.render();}});
    root.PersonalWishes.init(get('personalWishesHost'));root.PersonalCalendar.init(get('personalCalendarHost'),{tasks:()=>rows().filter(r=>!r.task.done),openTime:(row,date)=>root.PlannerLife.openTaskTime(row,date),query:()=>query});root.BalanceWheel?.init(get('personalBalanceHost'));ready=true;
    const oldRender=renderAll;renderAll=function(){const result=oldRender.apply(this,arguments);render();return result;};const oldOpen=openPlannerView;nativeViewOpen=oldOpen;openPlannerView=function(value){const aliases={self:['maps','plannerMindmapHost'],goals:['goals','goals'],mandatory:['goals','monthlyGoalBox'],body:['care','developmentBodyHost']};if(aliases[value])return openSelf(aliases[value][1],aliases[value][0]);const result=oldOpen.apply(this,arguments);if(['planning','week','month'].includes(value)){setView('calendar',false);root.PersonalCalendar.setMode(value==='month'?'month':'week');}if(value==='personal'){if(selfViews.has(view()))selectSelf(view());render();}return result;};
    const oldSpaces=root.PlannerSpaces.open;nativeSpaceOpen=oldSpaces;root.PlannerSpaces.open=function(section,target){if(section==='self'||target&&get(target)?.closest('#self'))return openSelf(target);const result=oldSpaces.apply(this,arguments);if(section==='personal'&&target){if(['planning','month','plannerPersonalCalendar'].includes(target)){setView('calendar',false);root.PersonalCalendar.setMode(target==='month'?'month':'week');}else if(target==='plannerSectionTasks-personal')setView('tasks',false);else if(['plannerTripsList','space-pane-personal-trips'].includes(target))setView('trips',false);else{const node=get(target),block=builderConfig().blocks.find(b=>b.id===target);if(block||node&&get('personalLegacySource').contains(node))openLegacy();}}return result;};
    const oldGoTo=workspaceGoTo;workspaceGoTo=function(id){if(get(id)?.closest('#self'))return openSelf(id);return oldGoTo.apply(this,arguments);};
    if(get('goalLinksOpen'))get('goalLinksOpen').onclick=()=>openSelf('goalLinksHost','goals');
    document.addEventListener('planner:scope-change',()=>{query='';category='';ramView=null;draft=null;get('personalWorkspaceSearch').value='';get('personalTaskDialog').close();get('personalAddDialog').close();render();});render();
  }
  root.PersonalWorkspace={render,setView,openTask,openLegacy,openSelf};root.initPersonalWorkspace=init;
})(typeof globalThis!=='undefined'?globalThis:this);
