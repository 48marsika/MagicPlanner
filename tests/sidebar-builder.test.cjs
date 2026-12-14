const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {JSDOM}=require('jsdom');
const Core=require('../sidebar-builder.js');
const source=fs.readFileSync(path.join(__dirname,'../sidebar-builder.js'),'utf8');
const clone=value=>JSON.parse(JSON.stringify(value));
function fixture(seed){
  const nav=Core.builtins.map(([id,label,icon])=>`<button class="navbtn" data-view="${id}"><span>${icon}</span><span>${label}</span></button>`).join('');
  const pages=Core.builtins.map(([id,label])=>`<section class="view${id==='overview'?' active':''}" id="${id}"><h1>${label}</h1>${id==='work'?'<input id="nativeInput" value="Живое поле">':''}</section>`).join('');
  const dom=new JSDOM(`<div id="plannerNavSlot"><nav class="tabbar">${nav}</nav></div><div class="app">${pages}</div>`,{url:'https://planner.test/',runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window;w.confirm=()=>true;
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  const context=dom.getInternalVMContext(),run=code=>vm.runInContext(code,context);
  run(`let state={workspaceBuilder:${JSON.stringify(seed||null)},sharedCount:0};const undoStack=[];window.saved=0;window.scoped='local';window.notifications=[];window.widgetRenders=0;
    function save(){window.saved++;return true}function renderAll(){}function refreshOpenCabinet(){}function toast(text){window.notifications.push(text)}function updateUndoBar(){}
    function openPlannerView(view){const page=document.getElementById(view);if(!page?.classList.contains('view'))return;document.querySelectorAll('.view').forEach(item=>item.classList.toggle('active',item.id===view));document.body.dataset.view=view}
    window.MagicPlannerPersistence={getScope:()=>window.scoped};
    window.renderSectionBlocks=(section,host)=>{window.widgetRenders++;host.replaceChildren();if(section.blocks.length){const input=document.createElement('input');input.className='testLiveCell';input.value=String(state.sharedCount);host.append(input)}};
    window.openBlockPicker=id=>{window.pickerSection=id};window.openBlockRegistry=()=>{window.registryOpened=true};document.body.dataset.view='overview';`);
  run(source);run('initSidebarBuilder()');
  return {dom,w,document:w.document,run,state:()=>JSON.parse(run('JSON.stringify(state)')),config:()=>JSON.parse(run('JSON.stringify(builderConfig())')),close:()=>dom.window.close()};
}
function click(f,selector){const element=f.document.querySelector(selector);assert.ok(element,selector);element.click();return element;}
function row(f,id){return [...f.document.querySelectorAll('[data-menu-section]')].find(item=>item.dataset.menuSection===id)}
function change(f,input){input.dispatchEvent(new f.w.Event('change',{bubbles:true}));}
function submit(f,form){form.dispatchEvent(new f.w.Event('submit',{bubbles:true,cancelable:true}));}
function add(f,name){click(f,'#builderAddSection');const form=f.document.getElementById('builderSectionForm');form.elements.title.value=name;submit(f,form);return f.config().sections.find(section=>section.title===name).id;}

test('default configuration is the default sections including the personal workspace and normalization is pure',()=>{
  const config=Core.normalize(null);assert.deepEqual(config.sections.map(section=>[section.id,section.title]),Core.builtins.map(([id,title])=>[id,title]));
  const raw={version:1,extra:{preserved:true},sections:[{id:'week',title:'Неделя',builtin:true,blocks:['one']},{id:'month',title:'Месяц',builtin:true,blocks:['two']}],blocks:[{id:'one',type:'note',title:'A',body:'text'},{id:'two',type:'table',title:'B',table:{columns:[],rows:[]}}]};
  const original=clone(raw),normalized=Core.normalize(raw);assert.deepEqual(raw,original);assert.equal(normalized.sections.filter(section=>section.id==='planning').length,1);assert.deepEqual(normalized.sections.find(section=>section.id==='planning').blocks,['one','two']);assert.deepEqual(normalized.extra,{preserved:true});
  raw.sections.push({id:'planning',title:'Мой кабинет',builtin:true,blocks:['two']});const combined=Core.normalize(raw).sections.find(section=>section.id==='planning');assert.equal(combined.title,'Мой кабинет');assert.deepEqual(combined.blocks,['one','two']);
});
test('adding a section creates one view, opens it and leaves reads and rendering free of writes',()=>{
  const f=fixture();try{
    assert.equal(f.w.saved,0);f.run('builderConfig();builderConfig();renderSidebarBuilder()');assert.equal(f.w.saved,0);
    const id=add(f,'Мои идеи');assert.match(id,/^custom-/);assert.equal(f.document.body.dataset.view,id);assert.equal(f.document.getElementById(id).querySelector('h1').textContent,'Мои идеи');
    assert.equal(f.document.querySelectorAll('.navbtn').length,Core.builtins.filter(([id])=>id!=='planning').length+1);assert.equal(f.document.querySelector('.navbtn[data-view="planning"]'),null);const ids=[...f.document.querySelectorAll('[id]')].map(element=>element.id);assert.equal(new Set(ids).size,ids.length);
    click(f,`#${id} [data-builder-add]`);assert.equal(f.w.pickerSection,id);click(f,`#${id} [data-builder-registry]`);assert.equal(f.w.registryOpened,true);
  }finally{f.close()}
});
test('menu arrows, rename and hide/restore retain native page nodes and data',()=>{
  const f=fixture();try{
    const original=f.document.getElementById('nativeInput');click(f,'#builderConfigureMenu');
    const down=row(f,'work').querySelector('[data-menu-action="down"]');down.focus();down.click();
    assert.equal(f.config().sections[0].id,'overview');assert.equal(f.document.querySelectorAll('.navbtn')[0].dataset.view,'overview');
    assert.equal(f.document.querySelectorAll('.navbtn')[1].dataset.view,'myYear');assert.equal(f.document.querySelectorAll('.navbtn')[3].dataset.view,'work');assert.ok(row(f,'work').contains(f.document.activeElement));
    row(f,'work').querySelector('[data-menu-action="up"]').click();
    assert.equal(f.document.querySelectorAll('.navbtn')[2].dataset.view,'work');row(f,'work').querySelector('[data-menu-action="up"]').click();
    assert.equal(f.document.querySelectorAll('.navbtn')[1].dataset.view,'work');assert.equal(row(f,'work').querySelector('[data-menu-action="up"]').disabled,true);
    assert.equal(row(f,'overview').querySelector('[data-menu-action="down"]').disabled,true);assert.equal(row(f,'planning'),undefined);
    row(f,'work').querySelector('[data-menu-action="rename"]').click();const form=f.document.getElementById('builderSectionForm');form.elements.title.value='Моя работа';submit(f,form);
    assert.equal(f.document.querySelector('.navbtn[data-view="work"]').textContent.includes('Моя работа'),true);assert.equal(f.document.querySelector('#work h1').textContent,'Моя работа');assert.equal(f.document.getElementById('nativeInput'),original);assert.equal(original.value,'Живое поле');
    click(f,'#builderConfigureMenu');const visible=row(f,'work').querySelector('[data-menu-action="visible"]');visible.checked=false;change(f,visible);assert.equal(f.document.querySelector('.navbtn[data-view="work"]').hidden,true);
    click(f,'#builderRestoreMenu');assert.equal(f.document.querySelector('.navbtn[data-view="work"]').hidden,false);assert.equal(f.document.getElementById('nativeInput'),original);
  }finally{f.close()}
});
test('Cabinet is absent from menu while its shared block references remain available',()=>{
  const f=fixture({version:1,sections:[{id:'planning',title:'Кабинет',builtin:true,blocks:['saved-note']}],blocks:[{id:'saved-note',type:'note',title:'Сохранено',body:'Запись'}]});
  try{
    assert.deepEqual(f.config().sections.find(section=>section.id==='planning').blocks,['saved-note']);
    assert.equal(f.document.querySelector('.navbtn[data-view="planning"]'),null);
    click(f,'#builderConfigureMenu');assert.equal(row(f,'planning'),undefined);
    click(f,'#builderRestoreMenu');assert.equal(f.document.querySelector('.navbtn[data-view="planning"]'),null);
    assert.deepEqual(f.config().sections.find(section=>section.id==='planning').blocks,['saved-note']);
  }finally{f.close()}
});
test('renaming patches current state, preserves unrelated edits and rejects stale titles and scopes',()=>{
  const f=fixture();try{
    click(f,'#builderConfigureMenu');row(f,'work').querySelector('[data-menu-action="rename"]').click();
    f.run(`mutateBuilder(config=>{config.blocks.push({id:'shared',type:'note',title:'Свежий блок',body:'Текст'});config.sections.find(section=>section.id==='overview').blocks.push('shared')})`);
    const form=f.document.getElementById('builderSectionForm');form.elements.title.value='Дела';submit(f,form);assert.equal(f.config().blocks[0].title,'Свежий блок');
    click(f,'#builderConfigureMenu');row(f,'work').querySelector('[data-menu-action="rename"]').click();f.run(`mutateBuilder(config=>{config.sections.find(section=>section.id==='work').title='Из другого окна'})`);
    form.elements.title.value='Старый черновик';submit(f,form);assert.equal(f.config().sections.find(section=>section.id==='work').title,'Из другого окна');assert.match(f.document.getElementById('builderSectionError').textContent,/изменилось/);
    f.run(`window.scoped='account:other';document.dispatchEvent(new CustomEvent('planner:scope-change'))`);assert.equal(f.document.getElementById('builderSectionDialog').open,false);submit(f,form);assert.equal(f.config().sections.find(section=>section.id==='work').title,'Из другого окна');
  }finally{f.close()}
});
test('deleting a custom section keeps shared blocks and Undo restores only that section',()=>{
  const f=fixture();try{
    const id=add(f,'Список');f.run(`mutateBuilder(config=>{config.blocks.push({id:'shared',type:'note',title:'Общая заметка'});config.sections.find(section=>section.id==='${id}').blocks=['shared'];config.sections.find(section=>section.id==='work').blocks=['shared']})`);
    click(f,'#builderConfigureMenu');row(f,id).querySelector('[data-menu-action="delete"]').click();assert.equal(f.document.getElementById(id),null);assert.equal(f.config().blocks.length,1);assert.notEqual(f.document.body.dataset.view,id);
    const newer=add(f,'Новый список');f.run('undoStack.pop().restore()');assert.ok(f.config().sections.find(section=>section.id===newer));assert.ok(f.document.getElementById(id));assert.equal(f.config().blocks.length,1);assert.deepEqual(f.config().sections.find(section=>section.id==='work').blocks,['shared']);
  }finally{f.close()}
});
test('mutations preserve a focused live cell and refresh its placement after blur',async()=>{
  const f=fixture();try{
    f.run(`mutateBuilder(config=>{config.blocks.push({id:'shared',type:'table',title:'Таблица'});config.sections.find(section=>section.id==='work').blocks=['shared']});openPlannerView('work')`);
    const cell=f.document.querySelector('#work .testLiveCell');cell.focus();cell.value='Черновик';cell.setSelectionRange(3,3);
    f.run(`mutateBuilder(config=>{config.sections.find(section=>section.id==='overview').title='Главная'})`);
    assert.equal(f.document.querySelector('#work .testLiveCell'),cell);assert.equal(cell.value,'Черновик');assert.equal(cell.selectionStart,3);
    cell.blur();await new Promise(resolve=>setTimeout(resolve,10));assert.notEqual(f.document.querySelector('#work .testLiveCell'),cell);
    const native=f.document.getElementById('nativeInput');native.focus();f.run('state.sharedCount=7;save()');await new Promise(resolve=>setTimeout(resolve,10));assert.equal(f.document.querySelector('#work .testLiveCell').value,'7');assert.equal(f.document.activeElement,native);
  }finally{f.close()}
});
test('failed callbacks, dangling references and changed scopes never commit partial configuration',()=>{
  const f=fixture();try{
    const initial=f.config(),writes=f.w.saved;
    assert.throws(()=>f.run(`mutateBuilder(config=>{config.sections[0].title='Нельзя';throw new Error('test failure')})`));assert.deepEqual(f.config(),initial);assert.equal(f.w.saved,writes);
    assert.throws(()=>f.run(`mutateBuilder(config=>{config.sections[0].blocks=['missing']})`));assert.deepEqual(f.config(),initial);
    assert.throws(()=>f.run(`mutateBuilder(config=>{config.sections.push({id:'cloudStatus',title:'Нельзя заменить встроенный элемент',builtin:false,hidden:false,blocks:[]})})`));assert.deepEqual(f.config(),initial);
    assert.throws(()=>f.run(`mutateBuilder(config=>{config.sections[0].title='Нельзя';window.scoped='account:other'})`));assert.deepEqual(f.config(),initial);assert.equal(f.w.saved,writes);
  }finally{f.close()}
});
test('builder change notifications only fire for state changes and cannot recurse',()=>{
  const f=fixture();try{
    f.run(`window.changeEvents=0;document.addEventListener('planner:builder-change',()=>{window.changeEvents++;renderSidebarBuilder()});renderSidebarBuilder();renderSidebarBuilder()`);assert.equal(f.w.changeEvents,0);
    f.run(`mutateBuilder(config=>{config.sections[0].title='Главная'});renderSidebarBuilder()`);assert.equal(f.w.changeEvents,1);
  }finally{f.close()}
});
