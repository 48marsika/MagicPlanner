/* Magic Planner build: 75 */
(function(root){
  'use strict';
  const builtins=[
    ['overview','Обзор','◈'],['regime','Режим','◴'],['myYear','Мой 2027','✦'],['planning','Кабинет','▦'],['work','Работа','◫'],['development','Моё развитие','✧'],
    ['self','Я','◉'],['treasury','Финансы','₽'],['projects','Проект','▤'],['personal','Личное','♡'],['misc','Дом','♧'],['pets','Питомцы','🐾'],['other','Прочее','▧'],['settings','Настройки','⚙']
  ];
  const builtinIds=new Set(builtins.map(item=>item[0]));
  // Cabinet keeps its shared block references, but opens from Overview as a window.
  const floatingOnly=id=>id==='planning';
  const copy=value=>JSON.parse(JSON.stringify(value));
  const object=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
  const safeId=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/.test(value);
  const sectionId=value=>safeId(value)&&(builtinIds.has(value)||['week','month','cabinet'].includes(value)||/^custom-[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(value));
  const title=value=>typeof value==='string'?value.trim().slice(0,240):'';
  function normalize(value){
    const raw=object(value)?value:{},seenBlocks=new Set(),blocks=[];
    for(const block of Array.isArray(raw.blocks)?raw.blocks:[]){
      if(!object(block)||!safeId(block.id)||seenBlocks.has(block.id)||!['note','table','widget'].includes(block.type))continue;
      seenBlocks.add(block.id);blocks.push(copy(block));
    }
    const seen=new Set(),sections=[];
    for(const section of Array.isArray(raw.sections)?raw.sections:[]){
      if(!object(section)||!sectionId(section.id))continue;
      const alias=['week','month','cabinet'].includes(section.id),id=alias?'planning':section.id;
      if(seen.has(id)){
        if(id==='planning'){
          const existing=sections.find(item=>item.id===id),refs=[...new Set([...existing.blocks,...(Array.isArray(section.blocks)?section.blocks:[]).filter(key=>seenBlocks.has(key))])];
          if(!alias)Object.assign(existing,copy(section),{id,title:title(section.title)||'Кабинет',builtin:true,hidden:section.hidden===true});
          existing.blocks=refs;
        }
        continue;
      }
      seen.add(id);
      const base=builtins.find(item=>item[0]===id);
      sections.push({...copy(section),id,title:alias?'Кабинет':title(section.title)||(base?base[1]:'Мой раздел'),builtin:!!base,
        hidden:section.hidden===true,blocks:[...new Set((Array.isArray(section.blocks)?section.blocks:[]).filter(id=>typeof id==='string'&&seenBlocks.has(id)))]});
    }
    for(const [id,label]of builtins)if(!seen.has(id))sections.push({id,title:label,builtin:true,hidden:false,blocks:[]});
    const home=sections.find(section=>section.id==='overview');
    const sorted=home?[home,...sections.filter(section=>section!==home)]:sections;
    // Place the new page second only for first use. Honour later custom reordering.
    if(!seen.has('myYear'))sorted.splice(1,0,sorted.splice(sorted.findIndex(x=>x.id==='myYear'),1)[0]);
    if(!seen.has('regime'))sorted.splice(1,0,sorted.splice(sorted.findIndex(x=>x.id==='regime'),1)[0]);
    return {...copy(raw),version:1,sections:sorted,blocks};
  }
  function assertConfig(value){
    if(!object(value)||!Array.isArray(value.sections)||!Array.isArray(value.blocks))throw new Error('Не удалось прочитать структуру разделов.');
    const sections=new Set(),blocks=new Set();
    for(const block of value.blocks){if(!object(block)||!safeId(block.id)||blocks.has(block.id)||!['note','table','widget'].includes(block.type))throw new Error('У блока некорректный или повторяющийся идентификатор.');if(block.workspaceAreas!==undefined&&(!object(block.workspaceAreas)||Object.getPrototypeOf(block.workspaceAreas)!==Object.prototype||Object.keys(block.workspaceAreas).length>20||Object.entries(block.workspaceAreas).some(([k,v])=>!safeId(k)||!safeId(v)||['__proto__','prototype','constructor'].includes(k)||['__proto__','prototype','constructor'].includes(v))))throw new Error('Некорректная секция блока.');blocks.add(block.id);}
    for(const section of value.sections){
      if(!object(section)||!sectionId(section.id)||sections.has(section.id)||!title(section.title)||!Array.isArray(section.blocks)||section.blocks.some(id=>!blocks.has(id)))throw new Error('Проверь название раздела и его блоки.');
      sections.add(section.id);
    }
  }
  function moveSection(config,id,delta){
    if(id==='overview')return false;
    const menu=config.sections.filter(section=>!floatingOnly(section.id)&&!['overview','self'].includes(section.id));
    const index=menu.findIndex(section=>section.id===id),target=menu[index+delta];
    if(index<0||!target)return false;
    const at=config.sections.findIndex(section=>section.id===id),to=config.sections.findIndex(section=>section.id===target.id);
    const [section]=config.sections.splice(at,1);config.sections.splice(to,0,section);return true;
  }
  function restoreSection(config,section,{before,after,index}={}){
    if(config.sections.some(item=>item.id===section.id))return false;
    const blocks=new Set(config.blocks.map(block=>block.id));
    const restored={...copy(section),blocks:section.blocks.filter(id=>blocks.has(id))};
    let at=before?config.sections.findIndex(item=>item.id===before):-1;
    if(at<0&&after){const previous=config.sections.findIndex(item=>item.id===after);if(previous>=0)at=previous+1;}
    if(at<0)at=Math.min(Number.isInteger(index)?index:config.sections.length,config.sections.length);
    config.sections.splice(at,0,restored);return true;
  }
  const Core={builtins:copy(builtins),normalize,assertConfig,moveSection,restoreSection,safeId,sectionId};
  root.SidebarBuilderCore=Core;
  if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;

  let initialized=false,rendering=false,renderPending=false,menuContext=null,lastStateToken=null;
  const nativeButtons=new Map();
  const scope=()=>root.MagicPlannerPersistence?.getScope()||'local';
  const currentConfig=()=>typeof state==='object'?state.workspaceBuilder:undefined;
  function builderConfig(){return normalize(currentConfig());}
  function scheduleRender(){
    if(!initialized||renderPending)return;renderPending=true;
    setTimeout(()=>{renderPending=false;renderSidebarBuilder();},0);
  }
  function mutateBuilder(callback,labelOrOptions={}){
    const options=typeof labelOrOptions==='string'?{label:labelOrOptions}:labelOrOptions||{};
    const observed=scope(),before=JSON.stringify(currentConfig()??null),latest=builderConfig(),draft=copy(latest);
    if(options.scope&&options.scope!==observed)throw new Error('Аккаунт изменился. Открой окно заново.');
    if(options.expectedConfig&&options.expectedConfig!==JSON.stringify(latest))throw new Error('Разделы изменились. Открой окно заново.');
    const result=callback(draft);
    if(result&&typeof result.then==='function')throw new Error('Изменение разделов должно применяться целиком.');
    if(result===false)return {ok:false,reason:'cancelled'};
    if(observed!==scope())throw new Error('Аккаунт изменился. Открой окно заново.');
    if(before!==JSON.stringify(currentConfig()??null))throw new Error('Данные изменились во время редактирования. Повтори действие.');
    assertConfig(draft);
    const next=normalize(draft);
    if(JSON.stringify(next)===JSON.stringify(latest))return {ok:true,changed:false};
    state.workspaceBuilder=next;save();
    if(typeof renderAll==='function')renderAll();else renderSidebarBuilder();
    if(options.label&&typeof toast==='function')toast(options.label);
    return {ok:true,changed:true};
  }
  function notifyError(error){if(typeof toast==='function')toast(error.message||'Не удалось изменить раздел');}
  function guarded(callback){try{return callback()}catch(error){notifyError(error);return {ok:false,message:error.message};}}
  function activeSection(){return builderConfig().sections.find(section=>section.id===document.body.dataset.view);}
  function addTools(section,page){
    let toolbar=[...page.children].find(child=>child.classList.contains('builder-section-toolbar'));
    if(!toolbar){
      toolbar=document.createElement('div');toolbar.className='builder-section-toolbar';toolbar.dataset.printIgnore='';
      const label=document.createElement('span');label.className='builder-section-label';
      const add=document.createElement('button');add.type='button';add.className='btn secondary';add.textContent='+ Добавить';add.dataset.builderAdd='';
      const registry=document.createElement('button');registry.type='button';registry.className='btn ghost';registry.textContent='Блоки';registry.title='Общие блоки и таблицы';registry.dataset.builderRegistry='';
      toolbar.append(label,add,registry);page.prepend(toolbar);
      add.onclick=()=>typeof root.openBlockPicker==='function'?root.openBlockPicker(section.id):notifyError(new Error('Окно добавления ещё загружается.'));
      registry.onclick=()=>root.openBlockRegistry?.();
    }
    toolbar.querySelector('.builder-section-label').textContent=section.title;
    let host=[...page.querySelectorAll('.builder-section-blocks')].find(child=>child.dataset.builderSection===section.id);
    if(!host){host=document.createElement('div');host.className='builder-section-blocks';host.dataset.builderSection=section.id;page.append(host);}
    return host;
  }
  function renderCustomPages(config){
    const ids=new Set(config.sections.filter(section=>!section.builtin).map(section=>section.id));
    document.querySelectorAll('.builder-custom-view').forEach(page=>{if(!ids.has(page.id))page.remove();});
    const app=document.querySelector('.app')||document.body;
    for(const section of config.sections){
      if(section.builtin)continue;
      let page=document.getElementById(section.id);
      if(page&&!page.classList.contains('builder-custom-view'))continue;
      if(!page){
        page=document.createElement('section');page.id=section.id;page.className='view builder-custom-view';page.dataset.builderCustom='';
        const heading=document.createElement('div');heading.className='dashboard-heading builder-custom-heading';
        const text=document.createElement('div'),h1=document.createElement('h1'),sub=document.createElement('p');h1.dataset.builderSectionTitle='';sub.className='small';sub.textContent='Мои блоки, заметки и таблицы';text.append(h1,sub);heading.append(text);page.append(heading);app.append(page);
      }
      page.setAttribute('aria-label',section.title);page.querySelector('[data-builder-section-title]').textContent=section.title;
    }
  }
  function renderMenu(config){
    const list=document.getElementById('builderMenuList');if(!list||!document.getElementById('builderMenuDialog').open)return;
    const focused=document.activeElement,focusedId=focused?.closest('[data-menu-section]')?.dataset.menuSection,focusedAction=focused?.dataset.menuAction;
    list.replaceChildren();
    const menu=config.sections.filter(section=>!floatingOnly(section.id)&&section.id!=='self');
    menu.forEach((section,index)=>{
      const row=document.createElement('div');row.className='builder-menu-row';row.dataset.menuSection=section.id;
      const visibility=document.createElement('label');visibility.className='builder-menu-visible';
      const mergedSelf=section.id==='personal'?config.sections.find(item=>item.id==='self'):null;
      const check=document.createElement('input');check.type='checkbox';check.checked=!section.hidden||!!mergedSelf&&!mergedSelf.hidden;check.dataset.menuAction='visible';check.setAttribute('aria-label','Показать в меню: '+section.title);
      const text=document.createElement('span');text.textContent=section.title;visibility.append(check,text);
      check.onchange=()=>guarded(()=>mutateBuilder(draft=>{const target=draft.sections.find(item=>item.id===section.id);if(target)target.hidden=!check.checked;if(section.id==='personal'){const oldSelf=draft.sections.find(item=>item.id==='self');if(oldSelf)oldSelf.hidden=!check.checked;}}));
      const actions=document.createElement('div');actions.className='builder-menu-actions';
      for(const [delta,label]of [[-1,'Выше'],[1,'Ниже']]){
        const button=document.createElement('button');button.type='button';button.className='btn ghost';button.textContent=delta<0?'↑':'↓';button.dataset.menuAction=delta<0?'up':'down';button.setAttribute('aria-label',label+': '+section.title);button.disabled=section.id==='overview'||(delta<0?index<=1:index===menu.length-1);
        button.onclick=()=>guarded(()=>mutateBuilder(draft=>moveSection(draft,section.id,delta)));actions.append(button);
      }
      const rename=document.createElement('button');rename.type='button';rename.className='btn secondary';rename.textContent='Переименовать';rename.dataset.menuAction='rename';rename.onclick=()=>openSectionEditor(section.id);actions.append(rename);
      if(!section.builtin){const remove=document.createElement('button');remove.type='button';remove.className='btn ghost';remove.textContent='Удалить';remove.dataset.menuAction='delete';remove.onclick=()=>deleteSection(section.id);actions.append(remove);}
      row.append(visibility,actions);list.append(row);
    });
    if(focusedId&&focusedAction){
      const row=[...list.children].find(item=>item.dataset.menuSection===focusedId),same=row?.querySelector('[data-menu-action="'+focusedAction+'"]');
      (same&&!same.disabled?same:row?.querySelector('button:not(:disabled),input'))?.focus();
    }
  }
  function renderSidebarBuilder(){
    if(!initialized||rendering)return;rendering=true;
    try{
      const config=builderConfig();renderCustomPages(config);
      const nav=document.querySelector('#plannerNavSlot .tabbar')||document.querySelector('.tabbar');
      if(nav){
        const known=new Map([...nav.querySelectorAll('.navbtn')].map(button=>[button.dataset.view,button]));
        const valid=new Set(config.sections.map(section=>section.id));
        known.get('planning')?.remove();
        for(const [id,button]of known)if(!valid.has(id)&&!builtinIds.has(id))button.remove();
        for(const section of config.sections){
          if(floatingOnly(section.id))continue;
          let button=nativeButtons.get(section.id)||known.get(section.id);
          if(!button){button=document.createElement('button');button.type='button';button.className='navbtn';button.dataset.view=section.id;const icon=document.createElement('span');icon.setAttribute('aria-hidden','true');icon.textContent=builtins.find(item=>item[0]===section.id)?.[2]||'▤';button.append(icon,document.createElement('span'));button.onclick=()=>openPlannerView(section.id);}
          const mergedSelf=section.id==='personal'?config.sections.find(item=>item.id==='self'):null;
          button.lastElementChild.textContent=section.title;button.hidden=section.id==='self'||section.hidden&&!(mergedSelf&&!mergedSelf.hidden);button.setAttribute('aria-label',section.title);nav.append(button);
        }
        let footer=document.getElementById('builderSidebarFooter');
        if(!footer){footer=document.createElement('div');footer.id='builderSidebarFooter';footer.className='builder-sidebar-footer';const add=document.createElement('button');add.type='button';add.className='btn secondary';add.textContent='+ Раздел';add.id='builderAddSection';add.onclick=()=>openSectionEditor();const settings=document.createElement('button');settings.type='button';settings.className='btn ghost';settings.textContent='Настроить меню';settings.id='builderConfigureMenu';settings.onclick=()=>{document.getElementById('builderMenuDialog').showModal();renderMenu(builderConfig());};footer.append(add,settings);}
        nav.append(footer);
      }
      for(const section of config.sections){
        const page=document.getElementById(section.id);if(!page||!page.classList.contains('view')&&!floatingOnly(section.id))continue;
        const heading=page.querySelector('h1');if(heading)heading.textContent=section.title;
        if(section.id==='regime')continue;
        const host=addTools(section,page);
        if(!host.contains(document.activeElement)||!document.activeElement?.matches('input,textarea,select,[contenteditable="true"]'))root.renderSectionBlocks?.(section,host);
      }
      const current=document.body.dataset.view;
      if(current&&!document.getElementById(current)?.classList.contains('view')){
        const fallback=config.sections.find(section=>!section.hidden&&document.getElementById(section.id)?.classList.contains('view'));
        if(fallback)openPlannerView(fallback.id);
      }
      document.querySelectorAll('.navbtn').forEach(button=>{const active=button.dataset.view===document.body.dataset.view;button.classList.toggle('active',active);if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});
      renderMenu(config);
      const token=JSON.stringify(currentConfig()??null);
      if(token!==lastStateToken){lastStateToken=token;document.dispatchEvent(new CustomEvent('planner:builder-change',{detail:{config:copy(config)}}));}
    }finally{rendering=false;}
  }
  function openSectionEditor(id){
    const section=id?builderConfig().sections.find(item=>item.id===id):null;
    if(id&&!section)return;
    menuContext={id:section?.id||null,originalTitle:section?.title||null,scope:scope()};
    const form=document.getElementById('builderSectionForm');form.reset();form.elements.title.value=section?.title||'';
    document.getElementById('builderSectionError').textContent='';document.getElementById('builderSectionDialogTitle').textContent=section?'Переименовать раздел':'Новый раздел';
    const manager=document.getElementById('builderMenuDialog');if(manager.open)manager.close();
    document.getElementById('builderSectionDialog').showModal();form.elements.title.focus();
  }
  function deleteSection(id){
    const config=builderConfig(),index=config.sections.findIndex(section=>section.id===id),section=config.sections[index];
    if(!section||section.builtin)return;
    if(!confirm('Удалить раздел «'+section.title+'» из меню? Его блоки останутся в общем списке. Удаление можно отменить.'))return;
    const observed=scope(),position={before:config.sections[index+1]?.id,after:config.sections[index-1]?.id,index};
    const result=guarded(()=>mutateBuilder(draft=>{const at=draft.sections.findIndex(item=>item.id===id);if(at<0)return false;draft.sections.splice(at,1);},{scope:observed}));
    if(!result?.ok)return;
    if(typeof undoStack!=='undefined'){
      undoStack.push({label:'Раздел удалён',restore:()=>{
        if(scope()!==observed)return {ok:false,message:'Аккаунт изменился. Открой нужный аккаунт для восстановления.'};
        try{const restored=mutateBuilder(draft=>restoreSection(draft,section,position),{scope:observed});return restored.ok?{ok:true}:{ok:false,message:'Раздел уже восстановлен.'};}catch(error){return {ok:false,message:error.message};}
      }});if(undoStack.length>20)undoStack.shift();if(typeof updateUndoBar==='function')updateUndoBar();
    }
    if(typeof toast==='function')toast('Раздел удалён; блоки сохранены');
  }
  function buildDialogs(){
    const manager=document.createElement('dialog');manager.id='builderMenuDialog';manager.className='week-dialog builder-menu-dialog';
    manager.innerHTML='<div class="row-between"><h2>Настроить меню</h2><button class="btn ghost" type="button" data-builder-close-menu aria-label="Закрыть настройки меню">×</button></div><p class="small">Стрелки меняют порядок. Скрытый раздел можно вернуть галочкой; его данные сохраняются.</p><div id="builderMenuList"></div><button id="builderRestoreMenu" class="btn secondary" type="button">Показать все разделы</button>';
    document.body.append(manager);manager.querySelector('[data-builder-close-menu]').onclick=()=>manager.close();
    document.getElementById('builderRestoreMenu').onclick=()=>guarded(()=>mutateBuilder(draft=>{draft.sections.forEach(section=>{section.hidden=false;});}));
    const editor=document.createElement('dialog');editor.id='builderSectionDialog';editor.className='week-dialog';
    editor.innerHTML='<form id="builderSectionForm" class="month-plan-form"><div class="row-between"><h2 id="builderSectionDialogTitle">Новый раздел</h2><button type="button" class="btn ghost" data-builder-close-section aria-label="Закрыть раздел">×</button></div><label>Название раздела<input name="title" type="text" maxlength="240" required placeholder="Например, Мои заметки"></label><p id="builderSectionError" class="small" role="status"></p><button class="btn" type="submit">Сохранить</button></form>';
    document.body.append(editor);editor.querySelector('[data-builder-close-section]').onclick=()=>editor.close();
    document.getElementById('builderSectionForm').onsubmit=event=>{
      event.preventDefault();const context=menuContext,error=document.getElementById('builderSectionError'),name=title(event.currentTarget.elements.title.value);
      if(!context||context.scope!==scope()){error.textContent='Аккаунт изменился. Открой раздел заново.';return;}
      if(!name){error.textContent='Укажи название раздела.';return;}
      const id=context.id||'custom-'+crypto.randomUUID();
      try{
        mutateBuilder(draft=>{
          if(context.id){const target=draft.sections.find(section=>section.id===context.id);if(!target||target.title!==context.originalTitle)throw new Error('Название уже изменилось. Открой раздел заново.');target.title=name;}
          else draft.sections.push({id,title:name,builtin:false,hidden:false,blocks:[]});
        },{scope:context.scope});
        editor.close();menuContext=null;if(!context.id)openPlannerView(id);
      }catch(problem){error.textContent=problem.message;}
    };
  }
  function initSidebarBuilder(){
    if(initialized)return;initialized=true;
    document.querySelectorAll('.navbtn').forEach(button=>{if(builtinIds.has(button.dataset.view))nativeButtons.set(button.dataset.view,button);});
    buildDialogs();
    const previousOpen=openPlannerView,previousRender=renderAll,previousRefresh=refreshOpenCabinet,previousSave=save;
    openPlannerView=function(view){renderSidebarBuilder();const result=previousOpen(view);renderSidebarBuilder();return result;};
    renderAll=function(...args){const result=previousRender(...args);renderSidebarBuilder();return result;};
    refreshOpenCabinet=function(...args){const result=previousRefresh(...args);renderSidebarBuilder();return result;};
    save=function(...args){const result=previousSave(...args);scheduleRender();return result;};
    document.addEventListener('focusout',event=>{if(event.target.closest?.('.builder-section-blocks'))scheduleRender();});
    document.addEventListener('planner:scope-change',()=>{menuContext=null;document.getElementById('builderSectionDialog')?.close();document.getElementById('builderMenuDialog')?.close();renderSidebarBuilder();});
    renderSidebarBuilder();
  }
  root.builderConfig=builderConfig;root.mutateBuilder=mutateBuilder;root.renderSidebarBuilder=renderSidebarBuilder;root.initSidebarBuilder=initSidebarBuilder;
  root.PlannerBuilder={config:builderConfig,mutate:mutateBuilder,scope,render:renderSidebarBuilder,activeSection};
})(typeof globalThis!=='undefined'?globalThis:this);
