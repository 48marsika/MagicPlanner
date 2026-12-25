/* Magic Planner build: 83 */
/* One SMM blueprint; native project calendars remain in their original records. */
(function(root){
 'use strict';if(typeof document==='undefined')return;
 const core=()=>root.MarketingTemplateCore,B=()=>typeof BuilderBlocksCore!=='undefined'?BuilderBlocksCore:null,copy=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const get=id=>document.getElementById(id),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local',owner=()=>({state,scope:scope()}),current=o=>o&&o.state===state&&o.scope===scope();
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;},fail=m=>{throw new Error(m);};
 let ready=false,rendering=false,editor=null,resize=null;const periods=new Map(),tokens=new WeakMap();
 const today=()=>root.PlannerFocusHabitsCore.dateInfo().date,month=()=>today().slice(0,7);
 function message(text=''){get('smmStatus').textContent=text;}
 function customBoard(section){if(!section||section.builtin)return null;for(const board of ['molva','lipchanka'])if(state.notebookAdditions?.projects?.[board]?.marketing?.sidebarSectionId===section.id)return board;const name=section.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[\s·._-]+/g,'');return ['молва','молвa','molva'].includes(name)?'molva':['липчанкаонлаин','lipchankaonline'].includes(name)?'lipchanka':null;}
 function requireOwner(c){if(!current(c))fail('Аккаунт или данные изменились. Открой блок заново.');if(c.kind==='project'){if(c.sectionId){const section=root.PlannerBuilder.config().sections.find(s=>s.id===c.sectionId);if(customBoard(section)!==c.id||document.body.dataset.view!==c.sectionId)fail('Раздел проекта изменился. Открой блок заново.');}else if(activeProjectBoard!==c.id)fail('Проект изменился. Открой блок заново.');}}
 function linkSidebar(c,marketing){if(c.kind==='project'&&c.sectionId&&!marketing.sidebarSectionId)marketing.sidebarSectionId=c.sectionId;}
 function run(c,fn){try{requireOwner(c);return fn();}catch(e){if(get('overviewWindow-smmEditor')?.open)get('smmEditorError').textContent=e.message;else{message(e.message);if(typeof toast==='function')toast(e.message);}return false;}}
 function button(text,action,c,kind,cls='btn ghost'){const b=el('button',text,cls);b.type='button';if(kind)b.dataset.smmAction=kind;b.onclick=()=>run(c,action);return b;}
 function defaultsFor(board){let n=0;return core().make(B(),()=>`project-smm-${board}-${++n}`).marketing;}
 function origin(c,snapshot=state){
   if(c.kind==='project')return {id:'project-smm-'+c.id,type:'note',title:'SMM и маркетинг',body:'',marketing:snapshot.notebookAdditions?.projects?.[c.id]?.marketing||defaultsFor(c.id)};
   const block=snapshot.workspaceBuilder?.blocks.find(b=>b.id===c.id);if(!block?.marketing)fail('Шаблон удалён. Восстанови его из корзины.');return block;
 }
 function section(c,id){return core().find(origin(c),id);}
 function requireSection(c,original){requireOwner(c);const live=section(c,original.id);if(!same(live,original))fail('Блок уже изменился. Повтори действие.');return live;}
 function remember(label,c,restore){undoStack.push({label,restore:()=>{try{requireOwner(c);restore();renderAll();return {ok:true};}catch(e){return {ok:false,message:e.message};}}});if(undoStack.length>20)undoStack.shift();updateUndoBar();}
 function observeSave(action,rollback){const previousSave=save;let failed=false;save=function(){const result=previousSave.apply(this,arguments);if(result===false)failed=true;return result;};let result;try{result=action();}finally{save=previousSave;}if(failed){rollback();renderAll();fail('Не удалось сохранить изменение. Данные не изменены.');}return result;}
 function builderMutate(c,callback){requireOwner(c);const previous=state.workspaceBuilder,had=Object.hasOwn(state,'workspaceBuilder');return observeSave(()=>root.PlannerBuilder.mutate(callback,{scope:c.scope}),()=>{if(had)state.workspaceBuilder=previous;else delete state.workspaceBuilder;});}
 function trashRecord(c,list,index,label){const before=copy(list),bin=copy(state.recoveryBin??null),had=Object.hasOwn(state,'recoveryBin'),undo=undoStack.slice();return observeSave(()=>root.PlannerTrash.removeRecord(list,index,{label,render}),()=>{list.splice(0,list.length,...before);if(had)state.recoveryBin=bin;else delete state.recoveryBin;undoStack.splice(0,undoStack.length,...undo);updateUndoBar();});}
 function write(c,edit){
   requireOwner(c);const before=origin(c),token=JSON.stringify(before.marketing),draft=copy(before);edit(draft);linkSidebar(c,draft.marketing);core().validateMarketing(draft.marketing);
   if(c.kind==='block'){
     const result=builderMutate(c,config=>{const live=B().find(config,c.id);if(JSON.stringify(live.marketing)!==token)fail('Шаблон изменился. Повтори действие.');live.marketing=draft.marketing;});if(result?.ok===false)fail(result.message);return;
   }
   const previous=state.notebookAdditions,next=copy(previous||{});next.projects||={};next.projects[c.id]||={};next.projects[c.id].marketing=draft.marketing;
   root.PlannerPersistenceCore.validateState({...state,notebookAdditions:next},defaults);state.notebookAdditions=next;if(save()===false){state.notebookAdditions=previous;fail('Не удалось сохранить шаблон.');}renderAll();
 }
 function patch(c,id,values,original,label='Блок SMM изменён'){
   let after,before;write(c,block=>{before=copy(core().find(block,id));if(original&&!same(before,original))fail('Блок изменился. Открой редактор заново.');core().editSection(block,id,values,before);after=copy(core().find(block,id));});
   remember(label,c,()=>write(c,block=>{const live=core().find(block,id);for(const key of Object.keys(values))if(!same(live[key],after[key]))fail('Это поле уже изменилось.');const restore=Object.fromEntries(Object.keys(values).map(k=>[k,before[k]]));core().editSection(block,id,restore,copy(live));}));render();
 }
 function calendarValue(c,id,date){return c.kind==='project'?state.notebookAdditions?.projects?.[c.id]?.calendar?.[date]||'':section(c,id).days?.[date]||'';}
 function calendarWrite(c,id,date,value,expected){
   requireOwner(c);if(section(c,id).type!=='calendar')fail('Календарь удалён или изменился.');if(calendarValue(c,id,date)!==expected)fail('Этот день уже изменился. Сохрани свой текст и открой календарь заново.');if(typeof value!=='string'||value.length>20000||!B().validDate(date))fail('Проверь дату и текст дня.');
   if(c.kind==='block'){write(c,block=>core().setDay(block,id,date,value,expected));return;}
   const previous=state.notebookAdditions,next=copy(previous||{});next.projects||={};next.projects[c.id]||={};const p=next.projects[c.id];if(c.sectionId){p.marketing||=defaultsFor(c.id);linkSidebar(c,p.marketing);}p.calendar||={};if(value)p.calendar[date]=value;else delete p.calendar[date];root.PlannerPersistenceCore.validateState({...state,notebookAdditions:next},defaults);state.notebookAdditions=next;if(save()===false){state.notebookAdditions=previous;fail('Не удалось сохранить день.');}renderAll();
 }
 function setDay(c,id,date,value,before){calendarWrite(c,id,date,value,before);remember('День контент-календаря изменён',c,()=>calendarWrite(c,id,date,before,value));}
 function tableCell(c,id,rowId,column,value,before){
   let after;write(c,block=>{const s=core().find(block,id),col=s.table.columns.find(x=>x.id===column.id),row=s.table.rows.find(x=>x.id===rowId);if(!same(col,column)||!row||!same(row.cells[column.id],before))fail('Ячейка или столбец изменились.');after=B().cell(col.type,value);B().setCell({blocks:[s]},id,rowId,column.id,after);});
   remember('Ячейка SMM изменена',c,()=>write(c,block=>{const s=core().find(block,id),col=s.table.columns.find(x=>x.id===column.id),row=s.table.rows.find(x=>x.id===rowId);if(!same(col,column)||!row||!same(row.cells[column.id],after))fail('Ячейка уже изменена.');B().setCell({blocks:[s]},id,rowId,column.id,before);}));
 }
 function move(c,original,delta,order){let after;write(c,block=>{requireSection(c,original);const sections=block.marketing.sections;if(!same(sections.map(s=>s.id),order))fail('Порядок блоков уже изменился.');if(c.kind==='project'){const sorted=sections.filter(s=>s.role!=='urgent'&&!replacedFocusRoles.has(s.role)),idx=sorted.findIndex(s=>s.id===original.id),neighbor=idx<0?null:sorted[idx+delta];if(neighbor){const from=sections.findIndex(s=>s.id===original.id),to=sections.indexOf(neighbor);[sections[from],sections[to]]=[sections[to],sections[from]];}}else core().moveSection(block,original.id,delta,order);after=sections.map(s=>s.id);});remember('Блок SMM перемещён',c,()=>write(c,block=>{if(!same(block.marketing.sections.map(s=>s.id),after))fail('Порядок уже изменился.');const by=new Map(block.marketing.sections.map(s=>[s.id,s]));block.marketing.sections=order.map(id=>by.get(id));}));}
 function duplicate(c,original){let added;write(c,block=>{if(!same(core().find(block,original.id),original))fail('Блок уже изменился.');added=copy(core().duplicateSection(block,original.id,B()));});remember('Блок SMM дублирован',c,()=>write(c,block=>{const live=core().find(block,added.id);if(!same(live,added))fail('Копия уже изменена.');block.marketing.sections=block.marketing.sections.filter(s=>s.id!==added.id);}));}
 function deleteSection(c,original){requireSection(c,original);if(c.kind==='project'&&!state.notebookAdditions?.projects?.[c.id]?.marketing)write(c,()=>{});const raw=c.kind==='block'?state.workspaceBuilder.blocks.find(b=>b.id===c.id).marketing:state.notebookAdditions.projects[c.id].marketing;const index=raw.sections.findIndex(s=>s.id===original.id);trashRecord(c,raw.sections,index,'SMM: '+original.title);}
 function addSection(c,role){let added;write(c,block=>{added=core().makeSection(role,B());block.marketing.sections.push(added);});remember('Блок SMM добавлен',c,()=>write(c,block=>{if(!same(core().find(block,added.id),added))fail('Новый блок уже изменён.');block.marketing.sections=block.marketing.sections.filter(s=>s.id!==added.id);}));}
 function duplicateTemplate(c){
   const original=copy(origin(c)),destination=c.sectionId||'projects';let created;
   const result=builderMutate(c,config=>{created=core().duplicateBlock(original,B());created.title=(original.title.slice(0,230)+' · копия').slice(0,240);if(root.PlannerSpaces?.defaultArea(destination))created.workspaceAreas={[destination]:root.PlannerSpaces.defaultArea(destination)};config.blocks.push(created);B().attach(config,destination,created.id);});if(result?.ok===false)fail(result.message);
   const snapshot=copy(created);remember('Шаблон SMM дублирован',c,()=>{const r=builderMutate(c,config=>{const live=B().find(config,snapshot.id);if(!same(live,snapshot)||config.sections.filter(s=>s.blocks.includes(snapshot.id)).length!==1)fail('Копия уже изменена.');B().remove(config,snapshot.id);});if(r?.ok===false)fail(r.message);});
   if(c.kind==='project'&&!c.sectionId)root.PlannerProjectWorkspace?.openMaterials();
 }
 function field(tag,value,c,commit,attrs={}){const n=el(tag);for(const [k,v]of Object.entries(attrs))if(k==='type')n.type=v;else n.setAttribute(k,v);if(n.type==='checkbox')n.checked=!!value;else n.value=value??'';const before=value;n.onchange=()=>run(c,()=>{commit(n.type==='checkbox'?n.checked:n.value,before);});n.addEventListener('blur',()=>setTimeout(render,0));return n;}
 const selectedDays=new Map(),calendarKey=(c,id)=>c.kind+':'+c.id+':'+id;
 function selectDate(c,id,date){
   requireOwner(c);
   if(!B().validDate(date)||date<'1900-01-01'||date>'9998-12-31')fail('Проверь дату.');
   const key=calendarKey(c,id);periods.set(key,date.slice(0,7));selectedDays.set(key,date);
 }
 function weekStrip(c,s,key,period){
   const selected=selectedDays.get(key)||(period===month()?today():period+'-01'),date=new Date(selected+'T12:00:00Z');
   const start=date.getTime()-(date.getUTCDay()+6)%7*86400000;
   const box=el('div',null,'smm-mobile-week'),controls=el('div',null,'smm-week-controls'),days=el('div',null,'smm-week-days');
   const short=value=>new Date(value+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'});
   function jump(value){
    if(!box.isConnected)fail('Календарь уже изменился.');
    const mount=box.closest('.smm-dashboard');selectDate(c,s.id,value);dashboard(mount,c,true);
    const target=[...mount.querySelectorAll('[data-smm-section]')].find(card=>card.dataset.smmSection===s.id);
    target?.querySelector('[data-smm-day][aria-pressed=true]')?.focus({preventScroll:true});
   }
   for(const direction of [-1,1]){
    const target=new Date(date.getTime()+direction*7*86400000).toISOString().slice(0,10);
    const arrow=button(direction<0?'‹':'›',()=>jump(target),c,direction<0?'week-back':'week-next');
    arrow.setAttribute('aria-label',direction<0?'Предыдущая неделя':'Следующая неделя');
    arrow.disabled=target<'1900-01-01'||target>'9998-12-31';
    controls.append(arrow);
    if(direction<0)controls.append(el('strong',short(selected)+' '+selected.slice(0,4)));
   }
   for(const [i,label] of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].entries()){
    const value=new Date(start+i*86400000).toISOString().slice(0,10);
    const dot=!!calendarValue(c,s.id,value);
    const b=button('',()=>jump(value),c,'choose-day','smm-week-day');
    b.dataset.smmDay=value;b.dataset.filled=String(dot);b.setAttribute('aria-pressed',String(value===selected));
    if(value===today())b.setAttribute('aria-current','date');
    b.setAttribute('aria-label',label+', '+short(value)+(dot?', есть запись':''));b.disabled=value<'1900-01-01'||value>'9998-12-31';
    b.append(el('span',label),el('b',String(Number(value.slice(-2)))));days.append(b);
   }
   controls.append(button('Сегодня',()=>jump(today()),c,'today','btn secondary'));box.append(controls,days);return {box,selected};
 }
 function planIdea(c,sectionId,rowId){
   const source=get('smmIdeaSource'),calendars=origin(c).marketing.sections.filter(part=>part.type==='calendar');
   if(!calendars.length)fail('Добавь контент-календарь в этот шаблон.');
   function text(){
    const bank=section(c,sectionId),row=bank.table.rows.find(r=>r.id===rowId);
    if(!row)fail('Идея удалена или перемещена.');
    const col=bank.table.columns.find(x=>x.type==='text'&&x.label==='Идея')||bank.table.columns.find(x=>x.type==='text');
    const value=col&&String(row.cells[col.id]||'').trim();
    if(!value)fail('Сначала запиши идею в текстовую колонку.');
    return value;
   }
   const idea=text(),date=el('input'),choice=el('select'),dateLabel=el('label','Дата публикации'),calendarLabel=el('label','Календарь'),hint=el('p',null,'small'),preview=el('p',null,'smm-idea-preview'),alert=el('p',null,'small');
   for(const [i,calendar] of calendars.entries())choice.add(new Option(calendar.title+(calendars.length>1?' · '+(i+1):''),calendar.id));
   choice.dataset.smmIdeaCalendar='';calendarLabel.append(choice);calendarLabel.hidden=calendars.length===1||c.kind==='project';
   date.type='date';date.min='1900-01-01';date.max='9998-12-31';date.value=selectedDays.get(calendarKey(c,choice.value))||today();date.dataset.smmIdeaDate='';dateLabel.append(date);
   alert.setAttribute('role','alert');let snapshot;
   const cancel=button('Отмена',()=>root.OverviewFloatingWindows.close('smmIdea'),c,'cancel-idea');
   const commit=button('Добавить в план',()=>{
    try{
      if(!commit.isConnected||!root.OverviewFloatingWindows.isOpen('smmIdea')||!snapshot||choice.value!==snapshot.id||date.value!==snapshot.day||text()!==idea)fail('Данные изменились. Открой идею заново.');
      const {id,day,after,before}=snapshot;
      setDay(c,id,day,after,before);selectDate(c,id,day);
      root.OverviewFloatingWindows.close('smmIdea');render(true);
      if(typeof toast==='function')toast('Идея добавлена на '+day.split('-').reverse().join('.'));
    }catch(error){alert.textContent=error.message;}
   },c,'confirm-idea','btn');
   function update(){
    snapshot=null;commit.disabled=true;preview.textContent='';hint.textContent='';alert.textContent='';
    if(!date.isConnected||!current(c))return;
    if(!B().validDate(date.value)||date.value<date.min||date.value>date.max){alert.textContent='Выбери дату.';return;}
    const day=date.value,id=choice.value,before=calendarValue(c,id,day),after=before?before+'\n'+idea:idea;
    preview.textContent=after;
    if(before.split('\n').some(line=>line.trim()===idea)){preview.textContent=before;alert.textContent='Идея уже есть в этом дне.';return;}
    if(after.length>20000){alert.textContent='Сократи текст дня или выбери другую дату.';return;}
    hint.textContent=before?'Добавим идею после текущего текста.':'План на выбранный день';
    snapshot={id,day,before,after};commit.disabled=false;
   }
   choice.onchange=update;date.onchange=update;
   const actions=el('div',null,'smm-editor-actions');actions.append(cancel,commit);
   source.replaceChildren(calendarLabel,dateLabel,hint,preview,alert,actions);update();root.OverviewFloatingWindows.open('smmIdea');
 }
 function calendar(c,s){
   const box=el('div',null,'smm-calendar'),key=c.kind+':'+c.id+':'+s.id,period=periods.get(key)||month();const toolbar=el('div',null,'smm-calendar-toolbar'),input=el('input');input.type='month';input.value=period;input.min='1900-01';input.max='9998-12';input.setAttribute('aria-label','Месяц контент-календаря');
   const choose=value=>{if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)||value<'1900-01'||value>'9998-12')fail('Проверь месяц.');periods.set(key,value);selectedDays.delete(key);render(true);};const shift=delta=>{const d=new Date(period+'-15T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+delta);choose(d.toISOString().slice(0,7));};input.onchange=()=>run(c,()=>choose(input.value));toolbar.append(button('‹',()=>shift(-1),c,'previous-month'),input,button('›',()=>shift(1),c,'next-month'),button('Этот месяц',()=>choose(month()),c,'current-month'));const strip=weekStrip(c,s,key,period);box.append(toolbar,strip.box);
   const scroll=el('div',null,'smm-calendar-scroll'),grid=el('div',null,'smm-calendar-grid');scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label','Месячный контент-календарь');for(const name of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])grid.append(el('strong',name));
   const first=new Date(period+'-01T12:00:00Z'),start=(first.getUTCDay()+6)%7,count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();for(let i=0;i<start;i++)grid.append(el('div',null,'smm-calendar-empty'));
   for(let day=1;day<=count;day++){const date=period+'-'+String(day).padStart(2,'0'),cell=el('div',null,'smm-calendar-day');cell.dataset.today=String(date===today());cell.dataset.selected=String(date===strip.selected);cell.append(el('strong',String(day)));const text=field('textarea',calendarValue(c,s.id,date),c,(value,before)=>setDay(c,s.id,date,value,before),{'aria-label':'Контент '+date,maxlength:20000,placeholder:'Тема / план'});text.dataset.smmDate=date;text.dataset.smmField='';cell.append(text);grid.append(cell);}scroll.append(grid);box.append(scroll);return box;
 }
 function table(c,s){
   const wrap=el('div'),scroll=el('div',null,'smm-table-scroll'),t=el('table'),head=el('tr');for(const col of s.table.columns)head.append(el('th',col.label));head.append(el('th',''));const thead=el('thead');thead.append(head);t.append(thead);const body=el('tbody');
   for(const row of s.table.rows){const tr=el('tr');for(const col of s.table.columns){const td=el('td');td.dataset.label=col.label;const n=field('input',row.cells[col.id],c,(value,before)=>tableCell(c,s.id,row.id,copy(col),value,before),{type:col.type==='checkbox'?'checkbox':col.type==='date'?'date':'text','aria-label':s.title+' · '+col.label,...(col.type==='number'?{inputmode:'decimal'}:{maxlength:20000})});n.dataset.smmRow=row.id;n.dataset.smmColumn=col.id;n.dataset.smmField='';td.append(n);tr.append(td);}const td=el('td');if(s.role==='ideas')td.append(button('На дату',()=>{if(!td.isConnected)fail('Таблица обновилась. Повтори действие.');planIdea(c,s.id,row.id);},c,'plan-idea','btn secondary'));td.append(button('×',()=>{requireSection(c,s);const originBlock=c.kind==='block'?state.workspaceBuilder.blocks.find(b=>b.id===c.id):null;const raw=c.kind==='project'?state.notebookAdditions?.projects?.[c.id]?.marketing:originBlock.marketing;if(!raw)fail('Таблица ещё не сохранена.');const target=raw.sections.find(x=>x.id===s.id);trashRecord(c,target.table.rows,target.table.rows.findIndex(x=>x.id===row.id),'Строка SMM удалена');},c,'delete-row'));tr.append(td);body.append(tr);}t.append(body);scroll.append(t);wrap.append(scroll);
   wrap.append(button('+ Строка',()=>{let added;write(c,block=>{const live=core().find(block,s.id);if(!same(live.table.columns,s.table.columns))fail('Столбцы уже изменились.');added=copy(B().addRow({blocks:[live]},live.id));});remember('Строка SMM добавлена',c,()=>write(c,block=>{const live=core().find(block,s.id),row=live.table.rows.find(r=>r.id===added.id);if(!same(row,added))fail('Строка уже изменена.');live.table.rows=live.table.rows.filter(r=>r.id!==added.id);}));},c,'add-row','btn secondary'));return wrap;
 }
 const replacedFocusRoles=new Set(['focus-week','focus-month','focus-quarter','focus-year']);
 function dashboard(mount,c,force=false){
   if(!force&&mount.contains(document.activeElement)&&document.activeElement?.matches('input,textarea,select')){mount.dataset.smmPending='';return;}const block=origin(c),token=JSON.stringify([block.marketing,c.kind==='project'?state.notebookAdditions?.projects?.[c.id]?.calendar:null]),prior=tokens.get(mount);if(!force&&prior?.token===token&&current(prior))return;const archiveOpen=current(prior)&&!!mount.querySelector('.smm-focus-archive')?.open;
   tokens.set(mount,{...owner(),token});mount.replaceChildren();delete mount.dataset.smmPending;
   const project=c.kind==='project';
   const legacyNotes=project?block.marketing.sections.filter(s=>replacedFocusRoles.has(s.role)&&s.body?.trim()):[];
   const visible=project?block.marketing.sections.filter(s=>!replacedFocusRoles.has(s.role)):block.marketing.sections;
   const urgentParts=project?visible.filter(s=>s.role==='urgent'):[];
   const urgent=el('div',null,'smm-project-urgent');
   if(urgentParts.length)mount.append(urgent);
   const toolbar=el('div',null,'smm-dashboard-toolbar'),add=el('select');add.setAttribute('aria-label','Новый блок SMM');for(const d of core().definitions)if(!project||(!replacedFocusRoles.has(d.role)&&!(d.role==='urgent'&&urgentParts.length)))add.append(new Option(d.title,d.role));toolbar.append(add,button('+ Блок',()=>addSection(c,add.value),c,'add-section','btn secondary'),button('Дублировать шаблон',()=>duplicateTemplate(c),c,'duplicate-template'),button('Корзина',()=>root.PlannerTrash.open(),c,'trash'));
   if(c.kind==='project')toolbar.append(button('Прежняя структура',()=>{beforeProject();root.NotebookProjectRefresh?.(c.id);const dialog=root.OverviewFloatingWindows.open('smmLegacy');if(dialog&&!dialog._smmRefresh){dialog._smmRefresh=true;dialog.addEventListener('close',()=>render(true));}},c,'legacy'));
   mount.append(toolbar);const grid=el('div',null,'smm-grid'),order=block.marketing.sections.map(s=>s.id);for(const s of visible){const pinned=project&&s.role==='urgent';const original=copy(s),card=el('section',null,'smm-card');card.dataset.smmSection=s.id;card.dataset.role=s.role;card.dataset.width=s.width;card.style.setProperty('--smm-card-height',s.height+'px');const header=el('header',null,'smm-card-header');header.append(button(s.title,()=>{requireSection(c,original);openEditor(c,original);},c,'edit','smm-card-title'),button(s.collapsed?'▸':'▾',()=>patch(c,s.id,{collapsed:!s.collapsed},original,'Блок SMM свёрнут'),c,'collapse'));
     const menu=el('details',null,'smm-card-menu');menu.append(el('summary','⋯'));const actions=el('div');if(!pinned)actions.append(button('Выше',()=>move(c,original,-1,order),c,'move-up'),button('Ниже',()=>move(c,original,1,order),c,'move-down'));actions.append(button('Название и размер',()=>{requireSection(c,original);openEditor(c,original);},c,'edit'));if(!pinned)actions.append(button('Дублировать',()=>duplicate(c,original),c,'duplicate'));actions.append(button('Удалить',()=>deleteSection(c,original),c,'delete'));menu.append(actions);header.append(menu);card.append(header);const content=el('div',null,'smm-card-body');content.hidden=!!s.collapsed;
     if(!s.collapsed){content.append(el('p',s.hint,'smm-card-hint'));if(s.type==='calendar')content.append(calendar(c,s));else if(s.type==='table')content.append(table(c,s));else{const text=field('textarea',s.body,c,(value,before)=>{const live=section(c,s.id);if(live.body!==before)fail('Текст изменился. Сохрани черновик и открой блок заново.');patch(c,s.id,{body:value},copy(live));},{maxlength:20000,'aria-label':s.title,placeholder:s.hint});text.dataset.smmNote=s.id;text.dataset.smmField='';text.className='smm-note-input';content.append(text);}}
     card.append(content);card.onpointerdown=e=>{const r=card.getBoundingClientRect();if(e.button===0&&!e.target.closest('button,input,textarea,select,summary')&&e.clientX>=r.right-22&&e.clientY>=r.bottom-22)resize={c,original,element:card,height:r.height};};(pinned?urgent:grid).append(card);}mount.append(grid);
   if(legacyNotes.length){
     const archive=el('details',null,'smm-focus-archive');archive.open=archiveOpen;
     archive.append(el('summary','Старые заметки фокусов'));
     for(const note of legacyNotes)archive.append(el('strong',note.title),el('p',note.body));
     mount.append(archive);
   }
 }
 function bindCustom(page,force=false){const section=root.PlannerBuilder.config().sections.find(s=>s.id===page.id),board=customBoard(section);let mount=[...page.children].find(e=>e.classList.contains('smm-project-custom'));if(!board){root.PlannerProjectFocus?.unmount(page);mount?.remove();return;}if(!mount){mount=el('div',null,'smm-mount smm-dashboard smm-project-custom');const blocks=[...page.children].find(e=>e.classList.contains('builder-section-blocks'));if(blocks)blocks.before(mount);else page.append(mount);}mount.dataset.smmProject=board;mount.dataset.smmSidebar=section.id;root.PlannerProjectFocus?.mount(page,board,mount,()=>document.body.dataset.view===section.id&&customBoard(root.PlannerBuilder.config().sections.find(s=>s.id===section.id))===board);dashboard(mount,{...owner(),kind:'project',id:board,sectionId:section.id},force);}
 function bind(host=document,force=false){if(!ready||!core())return;if(host.matches?.('.builder-section-blocks')&&host.parentElement.matches('.builder-custom-view'))bindCustom(host.parentElement,force);for(const page of host.querySelectorAll('.builder-custom-view'))bindCustom(page,force);for(const mount of host.querySelectorAll('.smm-mount[data-smm-block]')){const c={...owner(),kind:'block',id:mount.dataset.smmBlock,sectionId:mount.closest('[data-builder-section-id]')?.dataset.builderSectionId};try{dashboard(mount,c,force);}catch(e){message(e.message);}}}
 function render(force=false){if(!ready||rendering)return;rendering=true;try{bind(document,force);const mount=get('smmProjectMount');if(mount){const c={...owner(),kind:'project',id:mount.dataset.smmProject};root.PlannerProjectFocus?.mount(mount.parentElement,c.id,mount,()=>activeProjectBoard===c.id&&!mount.parentElement.hidden&&(!mount.closest("dialog")||mount.closest("dialog").open));dashboard(mount,c,force);}}finally{rendering=false;}}
 function beforeProject(){if(root.OverviewFloatingWindows?.isOpen('smmLegacy'))root.OverviewFloatingWindows.close('smmLegacy');}
 function mountProject(host,board){const legacy=el('div');legacy.id='smmLegacySource';legacy.hidden=true;for(const child of [...host.children])legacy.append(child);const mount=el('div',null,'smm-mount smm-dashboard');mount.id='smmProjectMount';mount.dataset.smmProject=board;host.append(mount,legacy);root.PlannerProjectFocus?.mount(host,board,mount,()=>activeProjectBoard===board&&!host.hidden&&(!host.closest("dialog")||host.closest("dialog").open));if(ready)dashboard(mount,{...owner(),kind:'project',id:board});}
 function openEditor(c,original){editor={c,original:copy(original),draft:copy(original)};const f=get('smmEditorForm');f.elements.title.value=original.title;f.elements.width.value=original.width;f.elements.height.value=original.height;f.elements.body.value=original.body||'';f.elements.hint.value=original.hint;f.elements.body.closest('label').hidden=original.type!=='note';drawColumns();get('smmEditorError').textContent='';root.OverviewFloatingWindows.open('smmEditor');}
 function drawColumns(){const d=editor;const requireDraft=()=>{requireOwner(d.c);if(editor!==d)fail('Редактор уже закрыт или заменён.');};const host=get('smmEditorColumns');host.replaceChildren();if(d?.draft.type!=='table')return;for(const col of d.draft.table.columns){const row=el('div',null,'smm-editor-column'),name=el('input');name.value=col.label;name.maxLength=120;name.setAttribute('aria-label','Название столбца');name.onchange=()=>run(d.c,()=>{requireDraft();col.label=name.value;});const type=el('select');for(const [id,title]of [['text','Текст'],['number','Число'],['date','Дата'],['checkbox','Галочка']])type.append(new Option(title,id));type.value=col.type;type.onchange=()=>run(d.c,()=>{requireDraft();B().editColumn({blocks:[d.draft]},d.draft.id,col.id,name.value,type.value);});row.append(name,type,button('Убрать',()=>{requireDraft();B().removeColumn({blocks:[d.draft]},d.draft.id,col.id);drawColumns();},d.c));host.append(row);}host.append(button('+ Столбец',()=>{requireDraft();B().addColumn({blocks:[d.draft]},d.draft.id,'Новый столбец','text');drawColumns();},d.c));}
 function init(){if(ready)return;const source=el('div');source.id='smmEditorSource';source.hidden=true;source.innerHTML='<form id="smmEditorForm" class="smm-editor-form"><div class="smm-editor-fields"><label>Название<input name="title" maxlength="240" required></label><label>Ширина<select name="width"><option value="full">Вся строка</option><option value="half">Половина</option><option value="third">Треть</option><option value="quarter">Четверть</option></select></label><label>Высота, px<input name="height" type="number" min="160" max="1200" required></label><label>Подсказка<input name="hint" maxlength="1000"></label></div><label>Текст<textarea name="body" maxlength="20000" rows="6"></textarea></label><div id="smmEditorColumns"></div><p id="smmEditorError" role="alert"></p><div class="smm-editor-actions"><button class="btn" type="submit">Сохранить</button><button id="smmEditorCancel" class="btn secondary" type="button">Отмена</button></div></form>';
   const ideaSource=el('div',null,'smm-idea-source');ideaSource.id='smmIdeaSource';ideaSource.hidden=true;document.body.append(source,ideaSource);
   root.OverviewFloatingWindows.register('smmIdea',{title:'Назначить публикацию',source:ideaSource.id});const status=el('p',null,'smm-status');status.id='smmStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');document.body.append(status);root.OverviewFloatingWindows.register('smmEditor',{title:'Редактор блока SMM',source:source.id});root.OverviewFloatingWindows.register('smmLegacy',{title:'Прежняя структура проекта',source:'smmLegacySource'});
   get('smmEditorCancel').onclick=()=>root.OverviewFloatingWindows.close('smmEditor');get('smmEditorForm').onsubmit=e=>{e.preventDefault();const d=editor;if(!d)return;run(d.c,()=>{const f=e.target,values={title:f.elements.title.value,width:f.elements.width.value,height:Number(f.elements.height.value),hint:f.elements.hint.value};if(d.original.type==='note')values.body=f.elements.body.value;if(d.original.type==='table')values.table=d.draft.table;patch(d.c,d.original.id,values,d.original);root.OverviewFloatingWindows.close('smmEditor');});};
   document.addEventListener('pointerup',()=>{const d=resize;resize=null;if(!d)return;const height=Math.max(160,Math.min(1200,Math.round(d.element.getBoundingClientRect().height)));if(Math.abs(height-d.height)>=6)run(d.c,()=>patch(d.c,d.original.id,{height},d.original,'Размер блока SMM изменён'));});
   const oldOpen=openPlannerView;openPlannerView=function(){const result=oldOpen.apply(this,arguments);render();return result;};
   const oldRender=renderAll;renderAll=function(){const result=oldRender.apply(this,arguments);render();return result;};document.addEventListener('planner:scope-change',()=>{editor=null;resize=null;periods.clear();selectedDays.clear();root.OverviewFloatingWindows.close('smmIdea');get('smmIdeaSource').replaceChildren();tokens.clear?.();root.OverviewFloatingWindows.close('smmEditor');beforeProject();render();});ready=true;render();root.addEventListener("focus",()=>render());root.setInterval(()=>{if(!document.hidden)render();},60000);
 }
 root.MarketingWorkspace={init,render,bind,mountProject,beforeProject,mutateBuilder:builderMutate,placeholder:(block)=>'<div class="smm-mount smm-dashboard" data-smm-block="'+block.id+'"></div>'};root.initMarketingWorkspace=init;
})(typeof globalThis!=='undefined'?globalThis:this);
