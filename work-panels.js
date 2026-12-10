/* Magic Planner build: 42 */
/* Notes and readiness are views of shared blocks, never separate records. */
(function(root){
  'use strict';
  const keys={notes:'sharedNotes',board:'readinessBoard'},contexts=new WeakMap(),gestures=new WeakMap(),watched=new WeakSet();
  let initialized=false,selectedBoard=null,drag=null,notesSection='work';
  const get=id=>document.getElementById(id);
  const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()});
  const config=()=>root.PlannerBuilder.config();
  const current=context=>!!context&&context.state===state&&context.scope===scope();
  const boards=value=>value.blocks.filter(block=>block.type==='table'&&block.purpose==='readiness'&&block.table);
  function message(text){const node=get('plannerReadinessMessage');if(node)node.textContent=text;if(typeof toast==='function')toast(text);}
  function guarded(context,callback){
    if(!current(context)){renderBoard();message('Аккаунт или данные изменились. Открой окно заново.');return false;}
    try{return callback();}catch(error){renderBoard();message(error.message||'Не удалось применить изменение.');return false;}
  }
  function bind(button,callback){
    const observed=owner();contexts.set(button,observed);
    if(!watched.has(button)){watched.add(button);button.addEventListener('pointerdown',()=>gestures.set(button,contexts.get(button)));button.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key))gestures.set(button,contexts.get(button));});}
    button.onclick=event=>{const context=gestures.get(button)||observed;gestures.delete(button);return guarded(context,()=>callback(event,context));};return button;
  }
  function button(text,className='btn ghost'){const node=document.createElement('button');node.type='button';node.className=className;node.textContent=text;return node;}
  function paragraph(text,className='small'){const node=document.createElement('p');node.className=className;node.textContent=text;return node;}
  function activeSection(value=config()){
    const active=document.body.dataset.view;return value.sections.some(section=>section.id===active)?active:value.sections.some(section=>section.id===notesSection)?notesSection:'work';
  }
  function markExistingAction(node){
    contexts.set(node,owner());
    if(typeof builderRenderScopes!=='undefined')builderRenderScopes.set(node,scope());
  }
  function renderNotes(){
    const host=get('plannerSharedNotesSource');if(!host)return;host.replaceChildren();
    const value=config(),notes=value.blocks.filter(block=>block.type==='note'),header=document.createElement('div');header.className='work-panel-actions';
    header.append(paragraph('Общие заметки · '+notes.length));
    const add=button('+ Заметка','btn secondary');add.id='workNotesNew';bind(add,()=>builderOpenEditor(null,'note',activeSection()));header.append(add);host.append(header);
    if(!notes.length)host.append(paragraph('Здесь появятся твои общие заметки. Новую можно сначала написать и сохранить.','work-panel-empty'));
    const list=document.createElement('div');list.className='work-notes-grid';
    for(const note of notes){
      const card=document.createElement('article');card.className='work-note-preview';card.dataset.workNote=note.id;
      const heading=document.createElement('div');heading.className='work-note-heading';const title=document.createElement('h3');title.textContent=note.title;
      const edit=button('Изменить');edit.dataset.builderEdit=note.id;markExistingAction(edit);heading.append(title,edit);card.append(heading);
      if(note.image&&BuilderBlocksCore.safeImage(note.image,1400000)){const image=document.createElement('img');image.src=note.image;image.alt='Иллюстрация к заметке';image.loading='lazy';card.append(image);}
      const text=String(note.body||'');card.append(paragraph(text?text.slice(0,600)+(text.length>600?'…':''):'Пока без текста.','work-note-body'));
      const used=value.sections.filter(section=>section.blocks.includes(note.id)).map(section=>section.title);if(used.length)card.append(paragraph(used.join(' · '),'small work-note-placements'));
      list.append(card);
    }
    host.append(list);
  }
  function roles(block){
    const columns=block.table.columns||[],saved=block.readinessColumns||{},choose=(role,type,exclude=[])=>columns.find(column=>column.id===saved[role]&&column.type===type&&!exclude.includes(column.id))||columns.find(column=>column.type===type&&!exclude.includes(column.id));
    const task=choose('task','text'),done=choose('done','checkbox'),due=choose('due','date'),note=choose('note','text',task?[task.id]:[]);return {task,done,due,note};
  }
  function selected(value=config()){const list=boards(value);return list.find(block=>block.id===selectedBoard)||list[0]||null;}
  function createBoard(context){
    const expected=JSON.stringify(config());let id;
    guarded(context,()=>{
      root.PlannerBuilder.mutate(draft=>{
        if(boards(draft).length)throw new Error('Доска уже появилась. Обнови окно.');
        const block=BuilderBlocksCore.make('table',{title:'Доска готовности'}),columns=[['Задача','text'],['Готово','checkbox'],['Срок','date'],['Заметка','text']].map(([label,type])=>({id:crypto.randomUUID(),label,type}));
        block.purpose='readiness';block.readinessColumns={task:columns[0].id,done:columns[1].id,due:columns[2].id,note:columns[3].id};block.table={columns,rows:[]};id=block.id;
        draft.blocks.push(block);BuilderBlocksCore.attach(draft,'work',block.id);
      },{scope:context.scope,expectedConfig:expected});
      selectedBoard=id;renderBoard();
    });
  }
  function setStatus(record,next){
    return guarded(record.owner,()=>{
      let changed=false;
      root.PlannerBuilder.mutate(draft=>{
        const block=BuilderBlocksCore.find(draft,record.blockId);if(block.purpose!=='readiness')throw new Error('Назначение таблицы изменилось. Открой доску заново.');
        if(roles(block).done?.id!==record.columnId)throw new Error('Столбцы изменились. Обнови доску.');
        BuilderBlocksCore.setCell(draft,record.blockId,record.rowId,record.columnId,next,record.expected);changed=next!==record.expected;
      },{scope:record.owner.scope});
      if(changed&&typeof builderBlocksUndo==='function')builderBlocksUndo('Готовность задачи изменена',draft=>BuilderBlocksCore.setCell(draft,record.blockId,record.rowId,record.columnId,record.expected,next),record.owner.scope);
      renderBoard();return true;
    });
  }
  function openTable(id,addRow=false,rowId=null){
    const value=config(),destination=value.sections.find(section=>section.id==='work'&&section.blocks.includes(id))||value.sections.find(section=>section.blocks.includes(id)&&get(section.id)?.classList.contains('view'));
    if(!destination){if(typeof openBlockRegistry==='function')openBlockRegistry();message('Размести таблицу в разделе, чтобы редактировать её строки.');return;}
    const rowIndex=value.blocks.find(block=>block.id===id)?.table?.rows.findIndex(row=>row.id===rowId);
    if(rowId&&rowIndex>=0&&typeof builderTablePages!=='undefined')builderTablePages.set(destination.id+':'+id,Math.floor(rowIndex/50));
    root.OverviewFloatingWindows.close(keys.board);if(root.PlannerSpaces?.open)root.PlannerSpaces.open(destination.id,id);else openPlannerView(destination.id);
    const find=()=>[...get(destination.id).querySelectorAll('[data-builder-instance]')].find(node=>node.dataset.builderInstance===id);
    let article=find();if(!article)return;
    if(addRow){const add=article.querySelector('[data-builder-add-row]');add?.focus({preventScroll:true});add?.click();article=find();}
    article?.scrollIntoView?.({behavior:'smooth',block:'center'});
    const inputs=[...(article?.querySelectorAll('[data-builder-cell]')||[])];
    const targetRow=addRow?config().blocks.find(block=>block.id===id)?.table?.rows.at(-1)?.id:rowId;
    const input=targetRow?inputs.find(node=>node.dataset.builderRow===targetRow&&node.type!=='checkbox'):inputs[0];
    input?.focus({preventScroll:true});
  }
  function renderBoard(){
    const host=get('plannerReadinessBoardSource');if(!host)return;
    const focused=document.activeElement,focusRow=host.contains(focused)?focused.dataset.readinessCheck||focused.dataset.readinessMove:null;
    host.replaceChildren();const value=config(),list=boards(value),block=selected(value);
    const header=document.createElement('div');header.className='work-panel-actions';
    if(!block){header.append(paragraph('Одна доска и одна общая таблица задач.'));const create=button('Создать доску','btn secondary');create.id='workReadinessCreate';bind(create,(_,observed)=>createBoard(observed));header.append(create);host.append(header,paragraph('Добавь задачи, сроки и заметки в таблицу. На доске их можно отмечать и переносить между «В работе» и «Готово».','work-panel-empty'));return;}
    selectedBoard=block.id;
    if(list.length>1){const label=document.createElement('label');label.className='work-readiness-picker';label.textContent='Доска';const select=document.createElement('select');select.setAttribute('aria-label','Выбрать доску готовности');for(const candidate of list){const option=document.createElement('option');option.value=candidate.id;option.textContent=candidate.title;select.append(option);}select.value=block.id;const observed=owner();select.onchange=()=>guarded(observed,()=>{selectedBoard=select.value;renderBoard();});label.append(select);header.append(label);}else header.append(paragraph(block.title));
    const add=button('+ Задача','btn secondary');add.id='workReadinessAddTask';bind(add,()=>openTable(block.id,true));const table=button('Открыть таблицу');table.id='workReadinessOpenTable';bind(table,()=>openTable(block.id));header.append(add,table);host.append(header);
    const status=document.createElement('p');status.id='plannerReadinessMessage';status.className='small work-panel-message';status.setAttribute('role','status');status.setAttribute('aria-live','polite');host.append(status);
    const map=roles(block);if(!map.done){host.append(paragraph('Для доски нужен столбец с отметкой готовности. Добавь его в таблице.','work-panel-empty'));const edit=button('Изменить столбцы');edit.dataset.builderEdit=block.id;markExistingAction(edit);host.append(edit);return;}
    const board=document.createElement('div');board.className='work-readiness-board';
    for(const done of [false,true]){
      const column=document.createElement('section');column.className='work-readiness-column';column.dataset.readinessStatus=String(done);column.setAttribute('aria-label',done?'Готово':'В работе');
      const rows=block.table.rows.filter(row=>(row.cells?.[map.done.id]===true)===done),heading=document.createElement('h3');heading.textContent=(done?'Готово':'В работе')+' · '+rows.length;column.append(heading);
      column.ondragover=event=>{if(drag&&current(drag.owner)){event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='move';}};
      column.ondrop=event=>{event.preventDefault();const record=drag;drag=null;if(record)setStatus(record,done);};
      if(!rows.length)column.append(paragraph(done?'Пока нет готовых задач.':'Задач в работе пока нет.','work-readiness-empty'));
      for(const row of rows){
        const card=document.createElement('article');card.className='work-readiness-card';card.dataset.readinessRow=row.id;card.draggable=true;
        const observed=owner(),record={owner:observed,blockId:block.id,rowId:row.id,columnId:map.done.id,expected:row.cells?.[map.done.id]??false};
        card.ondragstart=event=>{if(event.target.closest('button,input,select,textarea')||!current(observed)){event.preventDefault();return;}drag=record;if(event.dataTransfer){event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain','readiness-row');}};card.ondragend=()=>{drag=null;};
        const title=document.createElement('div');title.className='work-readiness-card-title';const check=document.createElement('input');check.type='checkbox';check.checked=done;check.dataset.readinessCheck=row.id;check.setAttribute('aria-label','Готовность: '+String(row.cells?.[map.task?.id]||'Задача без названия').slice(0,200));check.onchange=()=>setStatus(record,check.checked);const name=document.createElement('strong');name.textContent=String(row.cells?.[map.task?.id]||'Без названия').slice(0,500);title.append(check,name);card.append(title);
        const due=row.cells?.[map.due?.id];if(due)card.append(paragraph('Срок: '+String(due),'small work-readiness-due'));
        const note=row.cells?.[map.note?.id];if(note)card.append(paragraph(String(note).slice(0,400),'work-readiness-note'));
        const actions=document.createElement('div');actions.className='work-readiness-card-actions';const move=button(done?'← В работу':'В готово →');move.dataset.readinessMove=row.id;bind(move,()=>setStatus(record,!done));const edit=button('Изменить');bind(edit,()=>openTable(block.id,false,row.id));actions.append(edit,move);card.append(actions);column.append(card);
      }
      board.append(column);
    }
    host.append(board);
    if(focusRow)[...host.querySelectorAll('[data-readiness-check]')].find(node=>node.dataset.readinessCheck===focusRow)?.focus({preventScroll:true});
  }
  function openPanel(kind,sectionId){
    notesSection=sectionId||activeSection();if(kind==='notes')renderNotes();else renderBoard();return root.OverviewFloatingWindows.open(keys[kind]);
  }
  function renderTools(){
    const sectionIds=new Set(config().sections.map(section=>section.id));
    for(const toolbar of document.querySelectorAll('.builder-section-toolbar')){
      const sectionId=sectionIds.has(toolbar.parentElement?.id)?toolbar.parentElement.id:toolbar.closest('.view')?.id;if(!sectionId)continue;
      for(const [kind,label]of [['table','+ Таблица'],['board','Доска готовности'],['notes','Заметки']]){
        let control=toolbar.querySelector('[data-work-panel="'+kind+'"]');if(!control){control=button(label,kind==='table'?'btn secondary':'btn ghost');control.dataset.workPanel=kind;if(kind!=='table')control.setAttribute('aria-haspopup','dialog');toolbar.append(control);}
        bind(control,()=>kind==='table'?builderOpenEditor(null,'table',sectionId):openPanel(kind,sectionId));
      }
    }
  }
  function init(){
    if(initialized||!root.OverviewFloatingWindows?.register||!root.PlannerBuilder)return;initialized=true;
    for(const [id,className]of [['plannerSharedNotesSource','work-shared-notes-source'],['plannerReadinessBoardSource','work-readiness-source']]){const source=document.createElement('div');source.id=id;source.className=className;source.hidden=true;source.dataset.printIgnore='';document.body.append(source);source.addEventListener('click',event=>{const action=event.target.closest('[data-builder-edit]');if(action&&!current(contexts.get(action))){event.preventDefault();event.stopPropagation();message('Аккаунт или данные изменились. Открой окно заново.');}},true);}
    root.OverviewFloatingWindows.register(keys.notes,{title:'Заметки',source:'plannerSharedNotesSource',refresh:renderNotes});
    root.OverviewFloatingWindows.register(keys.board,{title:'Доска готовности',source:'plannerReadinessBoardSource',refresh:renderBoard});
    const previous=renderSidebarBuilder;renderSidebarBuilder=function(){const result=previous.apply(this,arguments);renderTools();return result;};
    document.addEventListener('planner:scope-change',()=>{selectedBoard=null;drag=null;notesSection='work';renderNotes();renderBoard();renderTools();});
    renderTools();renderNotes();renderBoard();
  }
  root.PlannerWorkPanels={open:openPanel,renderNotes,renderBoard,renderTools,roles};root.initPlannerWorkPanels=init;
})(window);
