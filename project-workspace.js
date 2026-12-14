/* Magic Planner build: 60 */
/* A compact board and a week are views of the same project cards. */
(function(root){
  'use strict';
  if(typeof document==='undefined')return;
  const stages=[['next','Дальше'],['doing','В работе'],['done','Готово']];
  const dayNames=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const get=id=>document.getElementById(id);
  const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()});
  const current=value=>value&&value.state===state&&value.scope===scope();
  const core=()=>root.ProjectWeekCore;
  const active=()=>activeProjectBoard;
  const boardName=board=>projectBoardName(board);
  const today=()=>root.PlannerFocusHabitsCore.dateInfo().date;
  const rows=board=>state[projectBoards[board].cards]||[];
  const matches=(card,query)=>!query||[card.title,card.note].some(value=>String(value||'').toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()));
  const el=(tag,text,className)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;if(className)node.className=className;return node;};
  const button=(text,action,className='btn secondary')=>{const node=el('button',text,className);node.type='button';node.onclick=action;return node;};
  const dateLabel=value=>value?value.slice(8)+'.'+value.slice(5,7)+'.'+value.slice(0,4):'Без срока';
  const taskCount=count=>count+' '+(count%100>=11&&count%100<=14?'задач':count%10===1?'задача':count%10>=2&&count%10<=4?'задачи':'задач');
  let allProjects=false,ready=false,rendering=false,query='',dayIndex=0,drag=null,observedBoard=null;
  const intents=new WeakMap();
  function installIntentGuards(page){
    const control=event=>event.target.closest?.('button,input,select,textarea,summary');
    const mark=event=>{const node=control(event);if(node)intents.set(node,{...owner(),board:active()});};
    for(const type of ['pointerdown','keydown','focusin'])page.addEventListener(type,mark,true);
    for(const type of ['click','change','input'])page.addEventListener(type,event=>{
      const node=control(event),intent=node&&intents.get(node);
      if(intent&&(!current(intent)||intent.board!==active())){
        event.preventDefault();event.stopImmediatePropagation();status('Проект или аккаунт изменился. Повтори действие.');render();return;
      }
      if(node&&type!=='input')intents.delete(node);
    },true);
  }

  function preferences(){
    const raw=state.settings.projectWorkspace||{};
    let week;
    try{week=core().weekStart(core().validDate(raw.week)?raw.week:today());core().addDays(week,6);}catch(error){week=core().weekStart(today());}
    return {version:1,view:raw.view==='week'?'week':'stages',stage:stages.some(([id])=>id===raw.stage)?raw.stage:'doing',showDone:raw.showDone!==false,week};
  }
  function status(text=''){get('projectWorkspaceStatus').textContent=text;}
  function guarded(observed,board,action){
    try{
      if(!current(observed)||board!==active())throw new Error('Проект или аккаунт изменился. Открой карточку заново.');
      return action();
    }catch(error){status(error.message);return false;}
  }
  function persistPreferences(patch){
    const next={...preferences(),...patch};
    if(JSON.stringify(state.settings.projectWorkspace)===JSON.stringify(next))return;
    state.settings.projectWorkspace=next;save();
  }
  function phone(){return document.body.dataset.device==='phone'||root.innerWidth<=650;}
  function setView(view){persistPreferences({view});drag=null;status();if(view==='stages'){get('molvaBoard').hidden=false;renderMolvaBoard();}else render();}
  function setWeek(value){
    try{
      const start=core().weekStart(value);core().addDays(start,6);
      persistPreferences({week:start});dayIndex=start<=today()&&core().addDays(start,6)>=today()?dayNames.findIndex((_,i)=>core().addDays(start,i)===today()):0;
      status();render();
    }catch(error){status(error.message);}
  }
  function nativeCard(board,index){
    const observed=owner();return guarded(observed,board,()=>{
      get('molvaBoard').hidden=false;
      renderMolvaBoard();
      const control=get('molvaColumns').querySelector('[data-molva-card="'+index+'"] .molva-title');
      if(!control)throw new Error('Карточка недоступна. Обнови доску.');
      control.click();
    });
  }
  function newTask(date){
    get('molvaAdd').click();
    if(date&&get('molvaCardForm').elements.deadline)get('molvaCardForm').elements.deadline.value=date;
  }
  function openFloating(key){
    return root.OverviewFloatingWindows.open(key);
  }
  function openPassport(){
    root.OverviewFloatingWindows.setTitle('projectPassport','Паспорт · '+boardName(active()));
    return openFloating('projectPassport');
  }
  function openMaterials(){
    root.PlannerSpaces.open('projects','space-pane-projects-decisions');
    const dialog=openFloating('projectMaterials');
    root.PlannerSpaces.render();
    root.PlannerWorkspaceTools.render();
    return dialog;
  }
  function summaryTile(label,value,detail,action){
    const tile=button('',action,'project-summary-tile');
    tile.append(el('span',label,'project-summary-label'),el('strong',value),el('span',detail,'project-summary-detail'));
    tile.title=value+' · '+detail;return tile;
  }
  function drawSummary(){
    const board=active(),observed=owner(),value=state.projectPlanning?.passports?.[board]||{},summary=core().summary(state,board);
    const edit=()=>guarded(observed,board,()=>root.PlannerProjectPlanning.openPassport(board));
    const host=get('projectWorkspaceSummary');host.replaceChildren(
      summaryTile('Результат',value.result||'Что хотим получить?','Ожидаемый результат проекта',edit),
      summaryTile('Ближайший шаг',value.nextAction||'Выбрать следующий шаг',summary.blocked?'Ожидают других задач: '+summary.blocked:'Можно двигаться дальше',edit),
      summaryTile('Срок',dateLabel(value.deadline),value.deadline?'Срок проекта · нажми, чтобы изменить':'Задать срок проекта',edit),
      summaryTile('Готовность',summary.percent+'%',summary.done+' из '+summary.total+' задач · '+(root.ProjectPlanningCore.healths[value.health]||'По плану'),edit)
    );
    const progress=el('progress');progress.max=Math.max(summary.total,1);progress.value=summary.done;progress.setAttribute('aria-label','Готовность задач проекта');host.lastElementChild.append(progress);
  }
  function drawStages(pref){
    let visible=0;
    for(const column of get('molvaColumns').querySelectorAll('[data-molva-stage]')){
      const stage=column.dataset.molvaStage;column.hidden=phone()&&stage!==pref.stage;
      let found=0;
      for(const node of column.querySelectorAll('[data-molva-card]')){
        const card=rows(active())[Number(node.dataset.molvaCard)],show=!!card&&matches(card,query);
        if(show)found++;
        node.hidden=!show||(stage==='done'&&!pref.showDone);
        node.title=card?.note||'';
        const tools=node.querySelector('.project-planning-card-tools');
        for(const hint of tools?.querySelectorAll('p')||[])hint.title=hint.textContent;
      }
      visible+=found;
      const count=column.querySelector('h3 span');if(count)count.textContent=found;
      const originalEmpty=column.querySelector('.molva-empty');if(originalEmpty)originalEmpty.hidden=true;
      column.querySelector('.project-stage-empty')?.remove();
      if(!found)column.append(el('p',query?'Ничего не найдено':'Пока нет задач','small project-stage-empty'));
      else if(stage==='done'&&!pref.showDone){const show=button('Показать готовые: '+found,()=>{persistPreferences({showDone:true});render();},'btn ghost project-stage-empty');column.append(show);}
    }
    get('projectWorkspaceFilterCount').textContent=query?'Найдено: '+visible:'';
  }
  function capture(row){return {...owner(),board:row.board||active(),observedBoard:active(),index:row.index,original:row.card,signature:JSON.stringify(row.card)};}
  function capturedIndex(lease){
    const list=rows(lease.board),index=list.indexOf(lease.original);
    if(index<0||index!==list.lastIndexOf(lease.original)||lease.signature!==JSON.stringify(lease.original)||lease.original.archived)throw new Error('Карточка изменилась. Открой её заново.');
    if(root.ProjectPlanningCore.entityId(lease.original.id)&&list.filter(card=>card.id===lease.original.id).length!==1)throw new Error('ID карточки неоднозначен. Открой проект заново.');
    return index;
  }
  function moveDeadline(lease,date){
    return guarded(lease,lease.observedBoard||lease.board,()=>{
      if(lease.board!==active()&&!allProjects)throw new Error('Включи «Все проекты» и повтори перенос.');
      const index=capturedIndex(lease);
      const change=core().prepareDeadline(state,lease.board,index,lease.original,date);
      if(!change.changed)return false;
      core().applyDeadline(state,change);
      const observed=owner();
      undoStack.push({label:'Срок задачи изменён',restore:()=>{
        try{
          if(!current(observed))throw new Error('Открой нужный аккаунт.');
          core().applyDeadline(state,change,true);renderMolvaBoard();status('Перенос отменён');return {ok:true};
        }catch(error){return {ok:false,message:error.message};}
      }});if(undoStack.length>20)undoStack.shift();updateUndoBar();
      save();renderMolvaBoard();status(date?'Срок изменён: '+dateLabel(date):'Срок убран');return true;
    });
  }
  function reveal(lease){
    const index=capturedIndex(lease);
    if(active()!==lease.board){
      if(get('molvaCardDialog').open)throw new Error('Сначала закрой открытую задачу.');
      activeProjectBoard=lease.board;draggedMolvaId=null;drag=null;query='';renderWorkspaceProjects();
    }
    nativeCard(lease.board,index);
  }
  function blockers(pending){
    const container=el('div',null,'project-blocker-list'),context=owner(),initial=active();
    for(const dep of pending){
      if(dep.missing||dep.archived){container.append(el('span',dep.title+(dep.archived?' · архив':''),'small'));continue;}
      const index=rows(dep.board).findIndex(card=>card.id===dep.id);if(index<0)continue;
      const lease=capture({index,board:dep.board,card:rows(dep.board)[index]});
      const jump=button('Ждёт → '+dep.title,()=>guarded(context,initial,()=>{
        if(!jump.isConnected||document.body.dataset.view!=='projects')throw new Error('Заново открой список зависимостей.');
        reveal(lease);
      }),'project-blocker-link');
      jump.dataset.projectBlocker=dep.board;jump.title=boardName(dep.board)+' · '+dep.title;container.append(jump);
    }
    return container;
  }
  function weekCard(row){
    const card=row.card,node=el('article',null,'project-week-card'),lease=capture(row);
    node.dataset.projectWeekIndex=row.index;node.dataset.stage=card.stage;node.draggable=true;
    node.dataset.weekBoard=lease.board;
    if(allProjects)node.append(el('span',boardName(lease.board),'project-source-badge'));
    const title=button(card.title,()=>guarded(lease,lease.observedBoard,()=>{
      if(!node.isConnected)throw new Error('Список обновился. Выбери задачу заново.');
      reveal(lease);
    }),'project-week-card-title');title.title='Открыть задачу: '+card.title;node.append(title);
    if(card.note){const note=el('p',card.note,'project-week-card-detail');note.title=card.note;node.append(note);}
    const badges=el('div',null,'project-week-badges');badges.append(el('span',stages.find(([id])=>id===card.stage)?.[1]||card.stage));
    if(row.status.milestone)badges.append(el('span','◆ Контрольная точка'));
    if(row.status.blocked)badges.append(blockers(row.status.pending));
    node.append(badges);
    node.ondragstart=event=>{drag=lease;event.dataTransfer?.setData('text/plain',card.title);if(event.dataTransfer)event.dataTransfer.effectAllowed='move';};
    node.ondragend=()=>{drag=null;get('projectWorkspaceWeek').querySelectorAll('.project-week-drop-target').forEach(n=>n.classList.remove('project-week-drop-target'));};
    return node;
  }
  function dropTarget(node,date){
    node.ondragover=event=>{if(!drag)return;event.preventDefault();node.classList.add('project-week-drop-target');if(event.dataTransfer)event.dataTransfer.dropEffect='move';};
    node.ondragleave=event=>{if(!node.contains(event.relatedTarget))node.classList.remove('project-week-drop-target');};
    node.ondrop=event=>{if(!drag)return;event.preventDefault();const lease=drag;drag=null;node.classList.remove('project-week-drop-target');moveDeadline(lease,date);};
  }
  function drawWeek(pref){
    const data=core().week(state,allProjects?'all':active(),pref.week,query),grid=get('projectWorkspaceWeekGrid'),daySelect=get('projectWorkspaceDay');
    get('projectWorkspaceWeekDate').value=data.start;
    get('projectWorkspaceAll').setAttribute('aria-pressed',String(allProjects));
    if(pref.view==='week'&&query)get('projectWorkspaceFilterCount').textContent='Найдено: '+data.days.reduce((n,d)=>n+d.rows.length,data.undated.length+data.before.length+data.after.length);
    get('projectWorkspaceWeekTitle').textContent=dateLabel(data.start)+' — '+dateLabel(data.end);
    grid.replaceChildren();daySelect.replaceChildren();
    data.days.forEach((day,index)=>{
      daySelect.append(new Option(dayNames[index]+' '+dateLabel(day.date),String(index)));
      const column=el('section',null,'project-week-day');column.dataset.date=day.date;column.dataset.today=String(day.date===today());column.hidden=phone()&&dayIndex!==index;
      const header=el('header');header.append(el('h3',dayNames[index]+' '+day.date.slice(8)+'.'+day.date.slice(5,7)),el('span',day.date===today()?'Сегодня':taskCount(day.rows.length),'small'));column.append(header);
      for(const row of day.rows)column.append(weekCard(row));
      if(!day.rows.length)column.append(el('p','Нет задач','small project-week-empty'));
      const add=button(allProjects?'+ '+boardName(active()):'+ Задача',()=>newTask(day.date),'btn ghost');add.setAttribute('aria-label','Добавить задачу на '+dateLabel(day.date));column.append(add);dropTarget(column,day.date);grid.append(column);
    });
    daySelect.value=String(dayIndex);
    const unscheduled=get('projectWorkspaceUnscheduled');unscheduled.replaceChildren();
    for(const [label,list,date]of [['Без срока',data.undated,null],['Раньше этой недели',data.before],['Позже этой недели',data.after]]){
      const details=el('details',null,'project-week-unscheduled');details.append(el('summary',label+' · '+list.length));
      const content=el('div');for(const row of list)content.append(weekCard(row));
      if(!list.length)content.append(el('p','Пока нет задач','small'));details.append(content);unscheduled.append(details);
      if(date===null)dropTarget(details,null);
    }
  }
  function render(){
    if(!ready||rendering)return;rendering=true;
    try{
      if(document.body.dataset.view!=='projects'&&!root.OverviewFloatingWindows.isOpen('projectPassport')&&!root.OverviewFloatingWindows.isOpen('projectMaterials'))return;
      if(observedBoard!==active()){observedBoard=active();query='';drag=null;status();}
      const pref=preferences();
      get('projectWorkspaceSelect').value=active();
      if(document.activeElement!==get('projectWorkspaceSearch'))get('projectWorkspaceSearch').value=query;
      get('projectWorkspaceTitle').textContent=(typeof builderConfig==='function'?builderConfig().sections.find(s=>s.id==='projects')?.title:null)||'Проект';
      if(get('workspaceProjectTitle'))get('workspaceProjectTitle').hidden=true;
      for(const option of get('projectWorkspaceSelect').options)option.textContent=boardName(option.value);
      root.OverviewFloatingWindows.setTitle('projectPassport','Паспорт · '+boardName(active()));
      get('projectWorkspaceStage').value=pref.stage;
      get('projectWorkspaceDoneToggle').textContent=pref.showDone?'Свернуть готовые':'Показать готовые';
      get('projectWorkspaceDoneToggle').setAttribute('aria-expanded',String(pref.showDone));
      for(const node of get('projectWorkspaceRoot').querySelectorAll('[data-project-view]'))node.setAttribute('aria-pressed',String(node.dataset.projectView===pref.view));
      get('molvaBoard').hidden=pref.view!=='stages';get('projectWorkspaceWeek').hidden=pref.view!=='week';
      get('projectWorkspaceStage').parentElement.hidden=pref.view!=='stages';get('projectWorkspaceDoneToggle').hidden=pref.view!=='stages';
      drawSummary();drawStages(pref);drawWeek(pref);
    }finally{rendering=false;}
  }
  function shiftWeek(delta){try{setWeek(core().addDays(preferences().week,delta));}catch(error){status(error.message);}}
  function init(){
    if(ready||!get('projects')||!core())return;
    const page=get('projects'),workspace=el('section');workspace.id='projectWorkspaceRoot';
    const toolbar=el('div',null,'project-workspace-toolbar'),heading=el('h1',null,'project-workspace-title');heading.id='projectWorkspaceTitle';
    const project=el('select');project.id='projectWorkspaceSelect';project.setAttribute('aria-label','Выбрать проект');for(const board of Object.keys(projectBoards))project.append(new Option(boardName(board),board));
    project.onchange=()=>{if(!Object.hasOwn(projectBoards,project.value))return;allProjects=false;activeProjectBoard=project.value;draggedMolvaId=null;query='';drag=null;renderWorkspaceProjects();render();};
    const search=el('input');search.id='projectWorkspaceSearch';search.type='search';search.maxLength=2000;search.placeholder='Найти задачу';search.setAttribute('aria-label','Поиск задач проекта');search.oninput=()=>{query=search.value.slice(0,2000);render();};
    const passport=button('Паспорт',openPassport);passport.id='projectWorkspacePassport';passport.setAttribute('aria-haspopup','dialog');
    const materials=button('Материалы',openMaterials);materials.id='projectWorkspaceMaterials';materials.setAttribute('aria-haspopup','dialog');
    const add=get('molvaAdd');add.textContent='+ Задача';add.addEventListener('click',()=>{if(preferences().view==='week'&&get('molvaCardForm').elements.deadline)get('molvaCardForm').elements.deadline.value=core().addDays(preferences().week,dayIndex);});
    toolbar.append(heading,project,search,add,passport,materials,get('plannerProjectArchiveOpen'));workspace.append(toolbar);
    const summary=el('div');summary.id='projectWorkspaceSummary';workspace.append(summary);
    const viewbar=el('div',null,'project-workspace-viewbar');viewbar.id='projectWorkspaceViewbar';
    for(const [id,label]of [['stages','Этапы'],['week','Неделя']]){const b=button(label,()=>setView(id));b.dataset.projectView=id;viewbar.append(b);}
    const stageLabel=el('label','Этап '),stage=el('select');stage.id='projectWorkspaceStage';stage.setAttribute('aria-label','Показать этап');for(const [id,label]of stages)stage.append(new Option(label,id));stage.onchange=()=>{persistPreferences({stage:stage.value});render();};stageLabel.append(stage);viewbar.append(stageLabel);
    const done=button('',()=>{persistPreferences({showDone:!preferences().showDone});render();});done.id='projectWorkspaceDoneToggle';viewbar.append(done);
    const count=el('span',null,'small');count.id='projectWorkspaceFilterCount';count.setAttribute('aria-live','polite');viewbar.append(count);workspace.append(viewbar);
    const board=get('molvaBoard');board.classList.add('project-workspace-board');board.querySelector('.row-between')?.setAttribute('hidden','');get('workspaceProjectTitle')?.setAttribute('hidden','');workspace.append(board);
    const week=el('section');week.id='projectWorkspaceWeek';const weekToolbar=el('div',null,'project-week-toolbar');
    weekToolbar.append(button('‹',()=>shiftWeek(-7)),button('Текущая неделя',()=>setWeek(today())),button('›',()=>shiftWeek(7)));
    weekToolbar.firstElementChild.setAttribute('aria-label','Предыдущая неделя');weekToolbar.children[2].setAttribute('aria-label','Следующая неделя');
    const date=el('input');date.id='projectWorkspaceWeekDate';date.type='date';date.min='1900-01-01';date.max='9998-12-25';date.setAttribute('aria-label','Неделя проектов');date.onchange=()=>setWeek(date.value);weekToolbar.append(date);
    const all=button('Все проекты',()=>{allProjects=!allProjects;drag=null;render();});all.id='projectWorkspaceAll';all.setAttribute('aria-controls','projectWorkspaceWeekGrid projectWorkspaceUnscheduled');weekToolbar.append(all);
    const weekTitle=el('span',null,'small');weekTitle.id='projectWorkspaceWeekTitle';weekToolbar.append(weekTitle);
    const dayLabel=el('label','День '),day=el('select');day.id='projectWorkspaceDay';day.setAttribute('aria-label','Показать день недели');day.onchange=()=>{dayIndex=Number(day.value);render();};dayLabel.append(day);weekToolbar.append(dayLabel);week.append(weekToolbar);
    const grid=el('div',null,'project-week-grid');grid.id='projectWorkspaceWeekGrid';grid.tabIndex=0;grid.setAttribute('role','region');grid.setAttribute('aria-label','Задачи по дням недели');const unscheduled=el('div');unscheduled.id='projectWorkspaceUnscheduled';week.append(grid,unscheduled);workspace.append(week);
    const message=el('p',null,'small');message.id='projectWorkspaceStatus';message.setAttribute('role','status');message.setAttribute('aria-live','polite');workspace.append(message);
    const oldToolbar=page.querySelector(':scope>.builder-section-toolbar');if(oldToolbar)oldToolbar.hidden=true;
    page.prepend(workspace);
    const source=el('div');source.id='projectMaterialsSource';source.hidden=true;source.append(el('p','Заметки, таблицы, ссылки и решения для твоих проектов.','small project-materials-note'));
    const materialActions=el('div',null,'helper-edit-actions');materialActions.append(button('+ Добавить блок',()=>oldToolbar?.querySelector('[data-builder-add]')?.click()),button('Все блоки и таблицы',()=>root.openBlockRegistry?.()));source.append(materialActions);
    const oldTiles=page.querySelector('.project-board-row');if(oldTiles)oldTiles.hidden=true;
    const passportSource=get('projectPassportHost');passportSource.hidden=true;page.append(passportSource);
    for(const node of [...page.children])if(node.matches('.planner-space-tabs,.planner-space-panels,.builder-section-blocks,.workspace-tools-filter'))source.append(node);
    page.append(source);page.classList.add('project-workspace-ready');installIntentGuards(page);
    // Keep the leased builder inside its section, including on mobile modal windows.
    root.OverviewFloatingWindows.register('projectPassport',{title:'Паспорт проекта',source:'projectPassportHost',parent:'projects',refresh:()=>root.PlannerProjectPlanning.render()});
    root.OverviewFloatingWindows.register('projectMaterials',{title:'Материалы раздела «Проект»',source:'projectMaterialsSource',parent:'projects',refresh:()=>{root.PlannerSpaces.render();root.PlannerWorkspaceTools.render();}});
    ready=true;const start=preferences().week;dayIndex=start<=today()&&core().addDays(start,6)>=today()?dayNames.findIndex((_,i)=>core().addDays(start,i)===today()):0;
    const previousBoard=renderMolvaBoard;renderMolvaBoard=function(){const result=previousBoard.apply(this,arguments);render();return result;};
    const previousRender=renderAll;renderAll=function(){const result=previousRender.apply(this,arguments);render();return result;};
    const previousOpen=openPlannerView;openPlannerView=function(view){const result=previousOpen.apply(this,arguments);if(view==='projects')render();return result;};
    const previousSpaceOpen=root.PlannerSpaces.open;
    root.PlannerSpaces.open=function(section,target){
      if(section==='projects'&&target==='molvaBoard'){
        root.OverviewFloatingWindows.close('projectPassport');root.OverviewFloatingWindows.close('projectMaterials');
        if(preferences().view!=='stages')setView('stages');else{get('molvaBoard').hidden=false;renderMolvaBoard();}
      }
      const result=previousSpaceOpen.apply(this,arguments);
      if(section==='projects'&&target&&target!=='space-pane-projects-decisions'){
        const block=typeof builderConfig==='function'&&builderConfig().blocks.find(item=>item.id===target);
        const node=block?null:get(target);
        if(block||node&&get('projectMaterialsSource').contains(node)){
          openFloating('projectMaterials');root.PlannerSpaces.render();root.PlannerWorkspaceTools.render();
          if(block){const item=[...get('projectMaterialsSource').querySelectorAll('[data-builder-instance]')].find(item=>item.dataset.builderInstance===target);item?.scrollIntoView({block:'nearest'});item?.focus({preventScroll:true});}
        }
      }
      return result;
    };
    document.addEventListener('planner:scope-change',()=>{allProjects=false;query='';get('projectWorkspaceSearch').value='';drag=null;observedBoard=null;dayIndex=0;render();});
    root.addEventListener('resize',render);render();
  }
  root.PlannerProjectWorkspace={render,blockers,openPassport,openMaterials,setView,setWeek,moveDeadline};
  root.initPlannerProjectWorkspace=init;
})(typeof globalThis!=='undefined'?globalThis:this);
