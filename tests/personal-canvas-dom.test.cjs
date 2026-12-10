const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const Core=require('../personal-canvas.js');
const Mindmap=require('../mindmap.js');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
async function app(){const f=await createApp();if(!f.window.PersonalCanvasCore)f.run(fs.readFileSync(path.join(__dirname,'..','personal-canvas.js'),'utf8'));f.run('initPlannerPersonalCanvas()');return f;}
const other=f=>{const state=f.state();delete state.personalCanvases;return state;};
function saveEditor(f,values){const form=f.document.getElementById('personalCanvasForm');for(const [name,value]of Object.entries(values))form.elements[name].value=value;submit(f,form);assert.equal(f.document.getElementById('personalCanvasEditorError').textContent,'');}
function newBoard(f){f.window.PlannerPersonalCanvas.open();click(f,'#personalCanvasNew');saveEditor(f,{boardTitle:'Доска QA'});return f.state().personalCanvases.boards[0];}
function newText(f,text='Заметка QA'){click(f,'#personalCanvasAddText');saveEditor(f,{nodeText:text});return f.state().personalCanvases.boards[0].nodes.at(-1);}
function pointer(f,target,type,x,y,id=1,pointerType='mouse'){const event=new f.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperties(event,{pointerId:{value:id},pointerType:{value:pointerType}});target.dispatchEvent(event);}

test('launch and floating real source are pure and preserve the existing mindmap and every other record',async()=>{
  const f=await app();try{
    const before=f.state(),source=f.document.getElementById('plannerPersonalCanvasSource'),home=source.parentElement,mindmap=f.document.getElementById('plannerMindmapHost');f.run('initPlannerPersonalCanvas();renderPlannerPersonalCanvas();renderAll()');assert.deepEqual(f.state(),before);assert.equal(f.state().personalCanvases,undefined);
    click(f,'#personalCanvasOpen');assert.equal(source.closest('dialog').id,'overviewWindow-personalCanvas');const style=f.document.createElement('style');style.textContent=fs.readFileSync(path.join(__dirname,'..','overview-floating.css'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'..','personal-canvas.css'),'utf8');f.document.head.append(style);assert.equal(f.window.getComputedStyle(source).display,'flex');f.window.OverviewFloatingWindows.close('personalCanvas');assert.equal(source.parentElement,home);assert.equal(source.hidden,true);assert.equal(f.document.getElementById('plannerMindmapHost'),mindmap);assert.deepEqual(f.state(),before);assert.equal(f.document.querySelectorAll('#plannerPersonalCanvasHost').length,1);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('forms create safe text/link cards, directed connections, edit and exact Undo without changing other modules',async()=>{
  const f=await app();try{
    const before=other(f);newBoard(f);const a=newText(f,'<img onerror=QA>'),b=newText(f,'B QA');click(f,'#personalCanvasAddLink');saveEditor(f,{nodeUrl:'https://example.com/reference',nodeText:'Источник QA'});const link=f.document.querySelector('.personal-canvas-card-body a');assert.equal(link.protocol,'https:');assert.equal(link.rel,'noopener noreferrer');assert.equal(f.document.querySelector('.personal-canvas-card-body img'),null);
    click(f,'#personalCanvasConnect');saveEditor(f,{fromNode:a.id,toNode:b.id,edgeLabel:'A → B'});assert.equal(f.state().personalCanvases.boards[0].edges.length,1);
    click(f,'#personalCanvasEdit');saveEditor(f,{nodeText:'Другая подпись',nodeColor:'1'});click(f,'#personalCanvasUndo');assert.equal(f.state().personalCanvases.boards[0].nodes.at(-1).color,undefined);assert.equal(f.state().personalCanvases.boards[0].nodes.at(-1).text,'Источник QA');
    assert.deepEqual(other(f),before);f.run('PersonalCanvasCore.validate(state.personalCanvases);PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('drag and resize preview never persist until release; cancel, pan, zoom and touch pinch stay transient',async()=>{
  const f=await app();try{
    newBoard(f);const node=newText(f),viewport=f.document.getElementById('personalCanvasViewport');let handle=f.document.querySelector('[data-canvas-drag]'),before=f.state();pointer(f,handle,'pointerdown',100,100);pointer(f,viewport,'pointermove',160,130);assert.deepEqual(f.state(),before);pointer(f,viewport,'pointerup',160,130);let current=f.state().personalCanvases.boards[0].nodes[0];assert.equal(current.x,node.x+60);assert.equal(current.y,node.y+30);
    let resize=f.document.querySelector('[data-canvas-resize]');before=f.state();pointer(f,resize,'pointerdown',200,200);pointer(f,viewport,'pointermove',250,240);assert.deepEqual(f.state(),before);pointer(f,viewport,'pointerup',250,240);current=f.state().personalCanvases.boards[0].nodes[0];assert.equal(current.width,330);assert.equal(current.height,220);
    before=f.state();handle=f.document.querySelector('[data-canvas-drag]');pointer(f,handle,'pointerdown',100,100);pointer(f,viewport,'pointermove',180,190);pointer(f,viewport,'pointercancel',180,190);assert.deepEqual(f.state(),before);
    click(f,'#personalCanvasZoomIn');pointer(f,viewport,'pointerdown',20,20);pointer(f,viewport,'pointermove',80,70);pointer(f,viewport,'pointerup',80,70);const transform=f.document.getElementById('personalCanvasWorld').style.transform;
    pointer(f,viewport,'pointerdown',100,100,1,'touch');pointer(f,viewport,'pointerdown',200,100,2,'touch');pointer(f,viewport,'pointermove',260,100,2,'touch');pointer(f,viewport,'pointerup',260,100,2,'touch');pointer(f,viewport,'pointerup',100,100,1,'touch');assert.notEqual(f.document.getElementById('personalCanvasWorld').style.transform,transform);assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('node deletion Undo preserves a later other-card edit and stale edit cannot overwrite newer content',async()=>{
  const f=await app();try{
    newBoard(f);const a=newText(f,'A QA'),b=newText(f,'B QA');click(f,'#personalCanvasConnect');saveEditor(f,{fromNode:a.id,toNode:b.id,edgeLabel:'Связь QA'});click(f,'#personalCanvasDelete');assert.equal(f.state().personalCanvases.boards[0].nodes.length,1);
    f.run(`state.personalCanvases.boards[0].nodes[0].text='Позднее A';save();renderAll()`);click(f,'#personalCanvasUndo');assert.equal(f.state().personalCanvases.boards[0].nodes.length,2);assert.equal(f.state().personalCanvases.boards[0].nodes[0].text,'Позднее A');assert.equal(f.state().personalCanvases.boards[0].edges.length,1);
    click(f,'#personalCanvasEdit');const form=f.document.getElementById('personalCanvasForm');f.run(`state.personalCanvases.boards[0].nodes.find(node=>node.id===${JSON.stringify(a.id)}).text='Ещё новее';save();renderAll()`);form.elements.nodeText.value='Старый черновик';submit(f,form);assert.match(f.document.getElementById('personalCanvasEditorError').textContent,/изменилась/);assert.equal(f.state().personalCanvases.boards[0].nodes[0].text,'Ещё новее');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('account replacement cancels editor and gestures; backup recovers boards without altering old mindmaps',async()=>{
  const f=await app();try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('qa-canvas-a');newBoard(f);newText(f,'Запись аккаунта A');const saved=f.state(),backup=JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved});click(f,'#personalCanvasEdit');const form=f.document.getElementById('personalCanvasForm');form.elements.nodeText.value='Чужой черновик';await P.switchAccount('qa-canvas-b');const before=f.state();submit(f,form);assert.deepEqual(f.state(),before);assert.equal(f.state().personalCanvases,undefined);assert.equal(f.document.getElementById('personalCanvasEditor').open,false);
    assert.equal(await P.importText(backup),true);assert.deepEqual(f.state().personalCanvases,saved.personalCanvases);assert.deepEqual(f.state().mindmaps,saved.mindmaps);f.window.PlannerPersonalCanvas.open();const viewport=f.document.getElementById('personalCanvasViewport');pointer(f,f.document.querySelector('[data-canvas-drag]'),'pointerdown',100,100);pointer(f,viewport,'pointermove',200,200);await P.switchAccount('qa-canvas-c');pointer(f,viewport,'pointerup',200,200);assert.equal(f.state().personalCanvases,undefined);
    await P.switchAccount('qa-canvas-a');assert.deepEqual(f.state().personalCanvases,saved.personalCanvases);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('cold boot validates saved canvas before persistence, keeps its launcher first and rejects an unsafe import atomically',async()=>{
  const source=fs.readFileSync(path.join(__dirname,'..','planner.js'),'utf8').split('let applyingIncomingState=')[0],seed=JSON.parse(vm.runInNewContext(source+'\nJSON.stringify(defaults)'));
  const board=Core.newBoard('Сохранённая доска','qa-cold-board');Core.addNode(board,'text',{text:'Сохранённый текст'},'qa-cold-text');Core.addNode(board,'link',{url:'https://example.com/saved',text:'Источник'},'qa-cold-link');Core.setEdge(board,{fromNode:'qa-cold-text',toNode:'qa-cold-link',label:'Связь'},'qa-cold-edge');seed.personalCanvases={version:1,boards:[board],activeId:board.id};const oldMap=Mindmap.newMap('Прежняя карта','qa-existing-map','qa-existing-root');seed.mindmaps={version:1,maps:[oldMap],activeId:oldMap.id};
  const f=await createApp(seed);try{
    assert.deepEqual(f.state().personalCanvases,seed.personalCanvases);assert.deepEqual(f.state().mindmaps,seed.mindmaps);const launch=f.document.getElementById('plannerPersonalCanvasHost'),mindmap=f.document.getElementById('plannerMindmapHost');assert.equal(launch.parentElement,mindmap.parentElement);assert.ok(launch.compareDocumentPosition(mindmap)&f.window.Node.DOCUMENT_POSITION_FOLLOWING);
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision,invalid=JSON.parse(JSON.stringify(before));invalid.personalCanvases.boards[0].nodes[1].url='javascript:alert(1)';await assert.rejects(f.window.MagicPlannerPersistence.importText(JSON.stringify(invalid)));assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);f.run('renderAll();applySettings();renderPlannerPersonalCanvas()');assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('consecutive cards start apart and a 1280-to-390 viewport resize fits them without data writes or interrupting a drag',async()=>{
  const f=await app();try{
    const viewport=f.document.getElementById('personalCanvasViewport');let width=1280,height=600;viewport.getBoundingClientRect=()=>({left:0,top:0,right:width,bottom:height,width,height});Object.defineProperty(f.window,'innerWidth',{configurable:true,value:1280});
    newBoard(f);const first=newText(f,'Первая карточка QA');click(f,'#personalCanvasAddLink');saveEditor(f,{nodeUrl:'https://example.com/second',nodeText:'Вторая карточка QA'});let board=f.state().personalCanvases.boards[0];const second=board.nodes[1];assert.deepEqual(board.nodes[0],first);assert.ok(second.x>=first.x+first.width||second.x+second.width<=first.x||second.y>=first.y+first.height||second.y+second.height<=first.y);
    click(f,'#personalCanvasConnect');saveEditor(f,{fromNode:first.id,toNode:second.id,edgeLabel:'Видимая связь'});assert.equal(f.document.querySelectorAll('.personal-canvas-edge').length,1);
    const snapshot=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision,frame=()=>new Promise(resolve=>f.window.requestAnimationFrame(()=>f.window.requestAnimationFrame(resolve)));
    width=390;height=500;Object.defineProperty(f.window,'innerWidth',{configurable:true,value:390});f.window.dispatchEvent(new f.window.Event('resize'));await frame();
    const readTransform=()=>{const match=f.document.getElementById('personalCanvasWorld').style.transform.match(/translate\(([^p]+)px,([^p]+)px\) scale\(([^)]+)\)/);assert.ok(match);return {x:Number(match[1]),y:Number(match[2]),zoom:Number(match[3])};};let transform=readTransform();for(const node of board.nodes){assert.ok(transform.x+node.x*transform.zoom>=0);assert.ok(transform.y+node.y*transform.zoom>=0);assert.ok(transform.x+(node.x+node.width)*transform.zoom<=width+.01);assert.ok(transform.y+(node.y+node.height)*transform.zoom<=height+.01);}
    assert.deepEqual(f.state(),snapshot);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
    const handle=f.document.querySelector('[data-canvas-drag]');pointer(f,handle,'pointerdown',100,100);pointer(f,viewport,'pointermove',140,130);const during=f.document.getElementById('personalCanvasWorld').style.transform;Object.defineProperty(f.window,'innerWidth',{configurable:true,value:1280});width=1280;height=600;f.window.dispatchEvent(new f.window.Event('resize'));await frame();assert.equal(f.document.getElementById('personalCanvasWorld').style.transform,during);assert.deepEqual(f.state(),snapshot);
    pointer(f,viewport,'pointerup',140,130);board=f.state().personalCanvases.boards[0];assert.notEqual(board.nodes[0].x,first.x);transform=readTransform();assert.ok(Number.isFinite(transform.x)&&Number.isFinite(transform.zoom));assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
