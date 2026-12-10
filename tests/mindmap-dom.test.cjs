const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
async function app(){
  const f=await createApp();
  if(!f.document.getElementById('self')){const page=f.document.createElement('section');page.id='self';page.className='view';page.innerHTML='<h1>Я</h1>';f.document.querySelector('main')?.append(page)||f.document.body.append(page);}
  if(!f.window.PlannerMindmap)f.run(fs.readFileSync(path.join(__dirname,'..','mindmap.js'),'utf8'));
  f.run('initPlannerMindmap()');return f;
}
const nonMindmap=f=>{const state=f.state();delete state.mindmaps;return state;};
function saveEditor(f,values){const form=f.document.getElementById('plannerMindmapForm');for(const [key,value]of Object.entries(values)){if(typeof value==='boolean')form.elements[key].checked=value;else form.elements[key].value=value;}submit(f,form);assert.equal(f.document.getElementById('plannerMindmapEditorError').textContent,'');}
function createMap(f,title='Синтетическая карта'){click(f,'#plannerMindmapNew');saveEditor(f,{mapTitle:title});return f.state().mindmaps.maps[0];}
function addNode(f,text='Моя ветка'){click(f,'#plannerMindmapAddNode');saveEditor(f,{nodeText:text});return f.state().mindmaps.maps[0].nodes.at(-1);}
function pointer(f,target,type,x,y,id=1,pointerType='mouse'){const event=new f.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperties(event,{pointerId:{value:id},pointerType:{value:pointerType}});target.dispatchEvent(event);}

test('initialization and repeated renders do not create or alter any owner records',async()=>{
  const f=await app();try{
    const before=f.state();assert.equal(before.mindmaps,undefined);f.run('initPlannerMindmap();renderPlannerMindmap();renderAll();renderAll()');assert.deepEqual(f.state(),before);
    assert.equal(f.document.querySelectorAll('#plannerMindmapHost').length,1);assert.equal(f.document.querySelectorAll('#plannerMindmapEditor').length,1);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('real forms edit nodes, tree parents and crosslinks; branch deletion and Undo preserve unrelated app data',async()=>{
  const f=await app();try{
    const other=nonMindmap(f),m=createMap(f),a=addNode(f,'Ветка A'),b=addNode(f,'Дочерняя B');
    click(f,'#plannerMindmapEditNode');saveEditor(f,{nodeText:'Изменённая B',parent:m.nodes[0].id,customColor:true,nodeColor:'#d23b68'});
    click(f,'#plannerMindmapAddLink');saveEditor(f,{from:b.id,to:a.id,linkLabel:'Связь идей'});
    const saved=f.state().mindmaps.maps[0];assert.equal(saved.nodes.find(node=>node.id===b.id).parentId,m.nodes[0].id);assert.equal(saved.nodes.find(node=>node.id===b.id).color,'#d23b68');assert.equal(saved.links.length,1);
    click(f,'#plannerMindmapLinks [data-mindmap-link]');saveEditor(f,{linkLabel:'Уточнённая связь'});assert.equal(f.state().mindmaps.maps[0].links[0].label,'Уточнённая связь');
    click(f,'#plannerMindmapDeleteNode');assert.equal(f.state().mindmaps.maps[0].nodes.length,2);assert.equal(f.state().mindmaps.maps[0].links.length,0);
    click(f,'#plannerMindmapUndo');assert.deepEqual(f.state().mindmaps.maps[0],{...saved,links:[{...saved.links[0],label:'Уточнённая связь'}]});
    assert.deepEqual(nonMindmap(f),other);f.run('PlannerMindmapCore.validate(state.mindmaps);PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('node dragging previews without writes, commits on release, and cancel/zoom/pan/pinch stay transient',async()=>{
  const f=await app();try{
    const m=createMap(f),id=m.nodes[0].id,viewport=f.document.getElementById('plannerMindmapViewport');let button=f.document.querySelector('[data-mindmap-node="'+id+'"]'),before=f.state();
    pointer(f,button,'pointerdown',100,100);pointer(f,viewport,'pointermove',160,130);assert.deepEqual(f.state(),before);pointer(f,viewport,'pointerup',160,130);
    assert.equal(f.state().mindmaps.maps[0].nodes[0].x,60);assert.equal(f.state().mindmaps.maps[0].nodes[0].y,30);
    before=f.state();button=f.document.querySelector('[data-mindmap-node="'+id+'"]');pointer(f,button,'pointerdown',100,100);pointer(f,viewport,'pointermove',140,140);pointer(f,viewport,'pointercancel',140,140);assert.deepEqual(f.state(),before);
    button=f.document.querySelector('[data-mindmap-node="'+id+'"]');pointer(f,button,'pointerdown',100,100);pointer(f,viewport,'pointermove',180,190);f.run('renderAll()');pointer(f,viewport,'pointerup',180,190);assert.deepEqual(f.state(),before);
    click(f,'#plannerMindmapZoomIn');pointer(f,viewport,'pointerdown',20,20);pointer(f,viewport,'pointermove',90,90);pointer(f,viewport,'pointerup',90,90);
    const transform=f.document.getElementById('plannerMindmapWorld').style.transform;
    pointer(f,viewport,'pointerdown',100,100,1,'touch');pointer(f,viewport,'pointerdown',200,100,2,'touch');pointer(f,viewport,'pointermove',260,100,2,'touch');pointer(f,viewport,'pointerup',260,100,2,'touch');pointer(f,viewport,'pointerup',100,100,1,'touch');
    assert.notEqual(f.document.getElementById('plannerMindmapWorld').style.transform,transform);assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('scope changes cancel node drafts and gestures; import and returning account recover the same map',async()=>{
  const f=await app();try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('qa-map-a');const other=nonMindmap(f),m=createMap(f,'Карта аккаунта A');addNode(f,'Ветка аккаунта A');const saved=f.state(),backup=JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved});
    click(f,'#plannerMindmapEditNode');const form=f.document.getElementById('plannerMindmapForm');form.elements.nodeText.value='Старый черновик';
    await P.switchAccount('qa-map-b');assert.equal(f.document.getElementById('plannerMindmapEditor').open,false);submit(f,form);assert.equal(f.state().mindmaps,undefined);
    assert.equal(await P.importText(backup),true);assert.deepEqual(f.state().mindmaps,saved.mindmaps);
    await P.switchAccount('qa-map-a');assert.deepEqual(f.state().mindmaps,saved.mindmaps);assert.deepEqual(nonMindmap(f),other);
    const viewport=f.document.getElementById('plannerMindmapViewport'),node=f.document.querySelector('[data-mindmap-node="'+m.nodes[0].id+'"]');pointer(f,node,'pointerdown',100,100);pointer(f,viewport,'pointermove',140,160);
    await P.switchAccount('qa-map-c');pointer(f,viewport,'pointerup',140,160);assert.equal(f.state().mindmaps,undefined);
    await P.switchAccount('qa-map-a');assert.deepEqual(f.state().mindmaps,saved.mindmaps);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('a stale same-node editor and Undo cannot overwrite later map changes',async()=>{
  const f=await app();try{
    createMap(f);const node=addNode(f,'Исходный текст');click(f,'#plannerMindmapEditNode');
    f.run(`state.mindmaps.maps[0].nodes.find(node=>node.id==='${node.id}').text='Более новое изменение';save();renderAll()`);
    const form=f.document.getElementById('plannerMindmapForm');form.elements.nodeText.value='Устаревший текст';submit(f,form);
    assert.match(f.document.getElementById('plannerMindmapEditorError').textContent,/уже изменился/);assert.equal(f.state().mindmaps.maps[0].nodes.at(-1).text,'Более новое изменение');
    f.document.getElementById('plannerMindmapEditor').close();const before=f.state();click(f,'#plannerMindmapUndo');assert.deepEqual(f.state(),before);assert.match(f.document.getElementById('plannerMindmapStatus').textContent,/не заменит новые данные/);
    f.run('PlannerMindmapCore.validate(state.mindmaps)');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
