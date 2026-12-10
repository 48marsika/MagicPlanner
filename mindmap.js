/* Magic Planner build: 44 */
/* Native DOM nodes and SVG connections; no external runtime or remote data. */
(function(root){
  'use strict';
  const clone=value=>JSON.parse(JSON.stringify(value));
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
  const fail=message=>{throw new Error(message);};
  const safeId=value=>typeof value==='string'&&value.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(value)&&!['__proto__','constructor','prototype'].includes(value);
  const text=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
  const coordinate=value=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=100000;
  const uuid=()=>root.crypto?.randomUUID?.()||'mind-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  function validate(value){
    if(value===undefined)return value;
    if(!plain(value)||value.version!==1||!Array.isArray(value.maps)||value.maps.length>50)fail('Некорректный список карт мыслей.');
    const mapIds=new Set();
    for(const map of value.maps){
      if(!plain(map)||!safeId(map.id)||mapIds.has(map.id)||!text(map.title,240)||!Array.isArray(map.nodes)||map.nodes.length>1000||!Array.isArray(map.links)||map.links.length>2000)fail('Проверь название и размер карты мыслей.');
      mapIds.add(map.id);const nodes=new Map();let roots=0;
      for(const node of map.nodes){
        if(!plain(node)||!safeId(node.id)||nodes.has(node.id)||!text(node.text,2000)||!coordinate(node.x)||!coordinate(node.y)||(node.parentId!==null&&!safeId(node.parentId))||(node.color!==undefined&&(typeof node.color!=='string'||!/^#[0-9a-f]{6}$/i.test(node.color))))fail('Некорректный узел карты мыслей.');
        nodes.set(node.id,node);if(node.parentId===null)roots++;
      }
      if(map.nodes.length&&roots!==1)fail('У карты должен быть один центральный узел.');
      for(const node of map.nodes){
        const path=new Set([node.id]);let parent=node.parentId;
        while(parent!==null){if(!nodes.has(parent)||path.has(parent))fail('Ветки карты не должны образовывать замкнутый круг.');path.add(parent);parent=nodes.get(parent).parentId;}
      }
      const links=new Set(),pairs=new Set();
      for(const link of map.links){
        const pair=link?.from+'>'+link?.to;
        if(!plain(link)||!safeId(link.id)||links.has(link.id)||!nodes.has(link.from)||!nodes.has(link.to)||link.from===link.to||pairs.has(pair)||(link.label!==undefined&&(typeof link.label!=='string'||link.label.length>240)))fail('Некорректная дополнительная связь карты.');
        links.add(link.id);pairs.add(pair);
      }
    }
    if(value.activeId!==null&&(!safeId(value.activeId)||!mapIds.has(value.activeId)))fail('Выбранная карта не найдена.');
    return value;
  }
  const snapshot=value=>{validate(value);return value===undefined?{version:1,maps:[],activeId:null}:clone(value);};
  const findMap=(data,id)=>data.maps.find(map=>map.id===id)||fail('Карта уже удалена. Открой список заново.');
  const findNode=(map,id)=>map.nodes.find(node=>node.id===id)||fail('Узел уже удалён. Выбери другой.');
  function newMap(title='Моя карта',id=uuid(),nodeId=uuid()){
    if(!text(title,240))fail('Укажи название карты от 1 до 240 символов.');
    return {id,title:title.trim(),nodes:[{id:nodeId,text:title.trim(),x:0,y:0,parentId:null}],links:[]};
  }
  function descendants(map,id){
    findNode(map,id);const ids=new Set([id]);let changed=true;
    while(changed){changed=false;for(const node of map.nodes)if(!ids.has(node.id)&&ids.has(node.parentId)){ids.add(node.id);changed=true;}}
    return ids;
  }
  function addNode(map,parentId,value='Новая мысль',id=uuid()){
    if(map.nodes.length>=1000||!text(value,2000))fail('Укажи текст узла (до 2000 символов); в карте может быть до 1000 узлов.');
    const parent=parentId===null?null:findNode(map,parentId);
    if(!parent&&map.nodes.length)fail('Выбери ветку для нового узла.');
    const center=map.nodes.find(node=>node.parentId===null),siblings=map.nodes.filter(node=>node.parentId===parentId),side=parent?.parentId===null?(siblings.length%2?-1:1):(parent&&center&&parent.x<center.x?-1:1);
    let x=parent?parent.x+side*260:0,y=parent?parent.y:0;
    for(let i=0;i<1000&&map.nodes.some(node=>Math.abs(node.x-x)<210&&Math.abs(node.y-y)<100);i++)y+=110;
    const node={id,text:value.trim(),x,y,parentId};map.nodes.push(node);return node;
  }
  function updateNode(map,id,changes){
    const node=findNode(map,id),next={...node,...changes,id:node.id};
    if(node.parentId===null&&next.parentId!==null)fail('Центральный узел нельзя сделать веткой.');
    if(node.parentId!==null&&next.parentId===null)fail('У карты уже есть центральный узел.');
    if(next.parentId!==null&&descendants(map,id).has(next.parentId))fail('Нельзя перенести ветку внутрь неё самой.');
    const candidate={...map,nodes:map.nodes.map(item=>item.id===id?next:item)};
    validate({version:1,maps:[candidate],activeId:map.id});Object.assign(node,next);return node;
  }
  function removeNode(map,id){
    const node=findNode(map,id);if(node.parentId===null)fail('Чтобы убрать центральный узел, удали всю карту.');
    const ids=descendants(map,id);map.nodes=map.nodes.filter(item=>!ids.has(item.id));map.links=map.links.filter(link=>!ids.has(link.from)&&!ids.has(link.to));return ids.size;
  }
  function setLink(map,values,id=uuid()){
    const next={id,from:values.from,to:values.to,label:String(values.label||'').trim()},index=map.links.findIndex(link=>link.id===id);
    const candidate={...map,links:map.links.filter(link=>link.id!==id).concat(next)};
    validate({version:1,maps:[candidate],activeId:map.id});if(index<0)map.links.push(next);else map.links[index]=next;return next;
  }
  function arrange(map){
    const center=map.nodes.find(node=>node.parentId===null);if(!center)return;
    const children=new Map(map.nodes.map(node=>[node.id,[]]));for(const node of map.nodes)if(node.parentId!==null)children.get(node.parentId).push(node);
    center.x=0;center.y=0;let row=0;
    const stack=[...children.get(center.id)].reverse().map(node=>({node,depth:1}));
    while(stack.length){const {node,depth}=stack.pop();node.x=depth*260;node.y=row++*110;for(const child of [...children.get(node.id)].reverse())stack.push({node:child,depth:depth+1});}
  }
  const Core={validate,snapshot,clone,equal,newMap,findMap,findNode,descendants,addNode,updateNode,removeNode,setLink,arrange};
  root.PlannerMindmapCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;
  const views=new Map(),history=[];const pointers=new Map();let initialized=false,rendering=false,selected=null,selectionMap=null,editor=null,gesture=null,view=null,renderOwner=null;
  const get=id=>document.getElementById(id);
  const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()});
  const current=context=>context&&context.state===state&&context.scope===scope();
  const read=()=>snapshot(state.mindmaps);
  function active(data=read()){return data.maps.find(map=>map.id===data.activeId)||data.maps[0]||null;}
  function report(message=''){if(get('plannerMindmapStatus'))get('plannerMindmapStatus').textContent=message;}
  function mutate(callback,context=owner(),remember=true){
    if(!current(context))fail('Аккаунт или данные изменились. Открой карту заново.');
    const before=read(),token=JSON.stringify(state.mindmaps??null),draft=clone(before);callback(draft);validate(draft);
    if(!current(context)||token!==JSON.stringify(state.mindmaps??null))fail('Карта изменилась во время редактирования. Повтори действие.');
    if(equal(before,draft))return false;
    state.mindmaps=draft;if(remember){history.push({scope:scope(),before,after:clone(draft)});if(history.length>30)history.shift();}
    save();renderAll();return true;
  }
  function attempt(callback){try{return callback();}catch(error){report(error.message);return false;}}
  function viewportSize(){const box=get('plannerMindmapViewport').getBoundingClientRect();return {width:box.width||800,height:box.height||480};}
  function viewKey(map){return scope()+':'+map.id;}
  function useView(map){
    const key=viewKey(map);if(!views.has(key)){const size=viewportSize();views.set(key,{x:size.width/2-93,y:size.height/2-40,zoom:1});}view=views.get(key);return view;
  }
  function transform(){if(!view)return;get('plannerMindmapWorld').style.transform='translate('+view.x+'px,'+view.y+'px) scale('+view.zoom+')';get('plannerMindmapZoomValue').textContent=Math.round(view.zoom*100)+'%';}
  function zoom(factor,point){
    if(!view)return;const size=viewportSize(),p=point||{x:size.width/2,y:size.height/2},next=Math.min(2.5,Math.max(.25,view.zoom*factor)),ratio=next/view.zoom;
    view.x=p.x-(p.x-view.x)*ratio;view.y=p.y-(p.y-view.y)*ratio;view.zoom=next;transform();
  }
  function fit(){
    const map=active();if(!map||!map.nodes.length)return;useView(map);const size=viewportSize(),minX=Math.min(...map.nodes.map(node=>node.x)),maxX=Math.max(...map.nodes.map(node=>node.x+186)),minY=Math.min(...map.nodes.map(node=>node.y)),maxY=Math.max(...map.nodes.map(node=>node.y+90));
    view.zoom=Math.min(1.25,Math.max(.25,Math.min((size.width-50)/(maxX-minX||186),(size.height-50)/(maxY-minY||90))));view.x=(size.width-(maxX-minX)*view.zoom)/2-minX*view.zoom;view.y=(size.height-(maxY-minY)*view.zoom)/2-minY*view.zoom;transform();
  }
  function svgElement(name,attributes){const node=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [key,value]of Object.entries(attributes||{}))node.setAttribute(key,String(value));return node;}
  function drawConnections(map,override){
    const svg=get('plannerMindmapConnections');svg.replaceChildren();const defs=svgElement('defs'),marker=svgElement('marker',{id:'plannerMindmapArrow',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:6,markerHeight:6,orient:'auto-start-reverse'});marker.append(svgElement('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:'currentColor'}));defs.append(marker);svg.append(defs);
    const nodes=new Map(map.nodes.map(node=>[node.id,override?.id===node.id?{...node,...override}:node]));
    function connection(fromId,toId,cross,link){
      const from=nodes.get(fromId),to=nodes.get(toId);if(!from||!to)return;
      const right=to.x>=from.x,first={x:from.x+(right?186:0),y:from.y+38},last={x:to.x+(right?0:186),y:to.y+38},bend=Math.max(65,Math.abs(last.x-first.x)/2),d='M '+first.x+' '+first.y+' C '+(first.x+(right?bend:-bend))+' '+first.y+', '+(last.x+(right?-bend:bend))+' '+last.y+', '+last.x+' '+last.y;
      const path=svgElement('path',{d,class:cross?'mindmap-crosslink':'mindmap-tree-line',fill:'none'});
      if(cross){path.setAttribute('marker-end','url(#plannerMindmapArrow)');path.dataset.mindmapLink=link.id;path.setAttribute('tabindex','0');path.setAttribute('role','button');path.setAttribute('aria-label',(link.label||'Связь')+': '+from.text+' → '+to.text);const title=svgElement('title');title.textContent=link.label||'Дополнительная связь';path.append(title);}
      svg.append(path);if(cross&&link.label){const label=svgElement('text',{x:(first.x+last.x)/2,y:(first.y+last.y)/2-8,class:'mindmap-link-label','text-anchor':'middle'});label.textContent=link.label;svg.append(label);}
    }
    for(const node of map.nodes)if(node.parentId!==null)connection(node.parentId,node.id,false);
    for(const link of map.links)connection(link.from,link.to,true,link);
  }
  function selectNode(id){selected=id;const map=active();selectionMap=map?.id||null;get('plannerMindmapNodes').querySelectorAll('[data-mindmap-node]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mindmapNode===id)));renderActions(map);}
  function renderActions(map){
    const node=map?.nodes.find(item=>item.id===selected),hasMap=!!map;
    for(const id of ['plannerMindmapRename','plannerMindmapDeleteMap','plannerMindmapFit','plannerMindmapArrange'])get(id).disabled=!hasMap;
    get('plannerMindmapAddNode').disabled=!hasMap||!!map.nodes.length&&!node;get('plannerMindmapEditNode').disabled=!node;get('plannerMindmapDeleteNode').disabled=!node||node.parentId===null;get('plannerMindmapAddLink').disabled=!node||map.nodes.length<2;
    get('plannerMindmapUndo').disabled=!history.some(item=>item.scope===scope());
    get('plannerMindmapSelection').textContent=node?'Выбрано: '+node.text:'Выбери узел карты';
  }
  function renderPlannerMindmap(){
    if(!initialized||rendering)return;rendering=true;
    try{
      // Replacing nodes releases native pointer capture. A render from another editor
      // cancels the unsaved gesture instead of leaving a stale drag able to commit later.
      if(gesture){for(const id of pointers.keys()){try{(gesture.capture||get('plannerMindmapViewport')).releasePointerCapture?.(id);}catch(error){}}gesture=null;pointers.clear();}
      const data=read(),map=active(data),select=get('plannerMindmapSelect'),focused=get('plannerMindmapNodes').contains(document.activeElement)?document.activeElement?.dataset.mindmapNode:null;
      select.replaceChildren();for(const item of data.maps){const option=document.createElement('option');option.value=item.id;option.textContent=item.title;select.append(option);}select.disabled=!map;if(map)select.value=map.id;
      get('plannerMindmapEmpty').hidden=!!map;get('plannerMindmapViewport').hidden=!map;get('plannerMindmapLinks').replaceChildren();get('plannerMindmapNodes').replaceChildren();
      renderOwner=owner();
      if(selectionMap!==map?.id){selected=map?.nodes.find(node=>node.parentId===null)?.id||null;selectionMap=map?.id||null;}
      if(map){
        if(!map.nodes.some(node=>node.id===selected))selected=map.nodes.find(node=>node.parentId===null)?.id||null;useView(map);
        for(const node of map.nodes){const button=document.createElement('button');button.type='button';button.className='mindmap-node';button.dataset.mindmapNode=node.id;button.style.left=node.x+'px';button.style.top=node.y+'px';if(node.color)button.style.setProperty('--mindmap-node-color',node.color);button.setAttribute('aria-pressed',String(node.id===selected));button.setAttribute('aria-label',(node.parentId===null?'Центральный узел: ':'Узел: ')+node.text);button.title=node.text;button.textContent=node.text;get('plannerMindmapNodes').append(button);}
        drawConnections(map);transform();
        for(const link of map.links){const button=document.createElement('button');button.type='button';button.className='btn ghost mindmap-link-row';button.dataset.mindmapLink=link.id;button.textContent=(link.label?link.label+': ':'')+findNode(map,link.from).text+' → '+findNode(map,link.to).text;get('plannerMindmapLinks').append(button);}
        if(focused)get('plannerMindmapNodes').querySelector('[data-mindmap-node="'+focused+'"]')?.focus({preventScroll:true});
      }
      renderActions(map);
    }catch(error){report(error.message);}finally{rendering=false;}
  }
  function editorError(message=''){get('plannerMindmapEditorError').textContent=message;}
  function openEditor(mode,id){
    const data=read(),map=active(data),node=map?.nodes.find(item=>item.id===(id||selected)),link=map?.links.find(item=>item.id===id),form=get('plannerMindmapForm');
    if(mode!=='newMap'&&!map)return;if(['editNode','newNode','newLink'].includes(mode)&&map.nodes.length&&!node)return;
    editor={mode,context:owner(),mapId:map?.id||null,nodeId:node?.id||null,linkId:link?.id||null,original:clone(mode==='renameMap'?{title:map.title}:mode==='editNode'?node:mode==='editLink'?link:null)};form.reset();editorError();
    const titles={newMap:'Новая карта мыслей',renameMap:'Название карты',newNode:'Новая ветка',editNode:'Изменить узел',newLink:'Дополнительная связь',editLink:'Изменить связь'};
    get('plannerMindmapEditorTitle').textContent=titles[mode];get('plannerMindmapMapFields').hidden=!['newMap','renameMap'].includes(mode);get('plannerMindmapNodeFields').hidden=!['newNode','editNode'].includes(mode);get('plannerMindmapLinkFields').hidden=!['newLink','editLink'].includes(mode);
    form.elements.mapTitle.value=mode==='renameMap'?map.title:'Моя карта';form.elements.nodeText.value=mode==='editNode'?node.text:'';form.elements.nodeColor.value=mode==='editNode'&&node.color?node.color:'#087c62';form.elements.customColor.checked=mode==='editNode'&&!!node.color;
    const excluded=mode==='editNode'?descendants(map,node.id):new Set();form.elements.parent.replaceChildren();
    for(const item of map?.nodes||[]){if(excluded.has(item.id))continue;const option=document.createElement('option');option.value=item.id;option.textContent=item.text;form.elements.parent.append(option);}
    if(mode==='editNode'&&node.parentId===null){const option=document.createElement('option');option.value='';option.textContent='Центральный узел';form.elements.parent.replaceChildren(option);form.elements.parent.disabled=true;}else{form.elements.parent.disabled=false;if(node)form.elements.parent.value=mode==='editNode'?node.parentId:node.id;}
    for(const name of ['from','to']){form.elements[name].replaceChildren();for(const item of map?.nodes||[]){const option=document.createElement('option');option.value=item.id;option.textContent=item.text;form.elements[name].append(option);}}
    if(link){form.elements.from.value=link.from;form.elements.to.value=link.to;form.elements.linkLabel.value=link.label||'';}else if(node){form.elements.from.value=node.id;form.elements.to.value=map.nodes.find(item=>item.id!==node.id)?.id||'';}
    get('plannerMindmapDeleteLink').hidden=mode!=='editLink';get('plannerMindmapEditor').showModal();(mode.includes('Map')?form.elements.mapTitle:mode.includes('Node')?form.elements.nodeText:form.elements.linkLabel).focus();
  }
  function submitEditor(event){
    event.preventDefault();const edit=editor,form=event.target;if(!edit)return;
    try{
      mutate(data=>{
        if(edit.mode==='newMap'){const map=newMap(form.elements.mapTitle.value);data.maps.push(map);data.activeId=map.id;return;}
        const map=findMap(data,edit.mapId);
        if(edit.mode==='renameMap'){if(map.title!==edit.original.title)fail('Название уже изменилось. Открой редактор заново.');if(!text(form.elements.mapTitle.value,240))fail('Укажи название от 1 до 240 символов.');map.title=form.elements.mapTitle.value.trim();}
        if(edit.mode==='newNode'){const parent=map.nodes.length?form.elements.parent.value:null;selected=addNode(map,parent,form.elements.nodeText.value).id;selectionMap=map.id;}
        if(edit.mode==='editNode'){
          const node=findNode(map,edit.nodeId);if(!equal(node,edit.original))fail('Этот узел уже изменился. Открой редактор заново.');
          const changes={text:form.elements.nodeText.value.trim(),parentId:node.parentId===null?null:form.elements.parent.value};if(form.elements.customColor.checked)changes.color=form.elements.nodeColor.value;else delete node.color;updateNode(map,node.id,changes);
        }
        if(edit.mode==='newLink'||edit.mode==='editLink'){
          if(edit.linkId&&!equal(map.links.find(link=>link.id===edit.linkId),edit.original))fail('Связь уже изменилась. Открой редактор заново.');
          setLink(map,{from:form.elements.from.value,to:form.elements.to.value,label:form.elements.linkLabel.value},edit.linkId||undefined);
        }
      },edit.context);get('plannerMindmapEditor').close();report('Сохранено');
    }catch(error){editorError(error.message);}
  }
  function removeSelected(){
    const map=active(),node=map?.nodes.find(item=>item.id===selected);if(!node||node.parentId===null)return;
    const context=owner(),original=clone(map),count=descendants(map,node.id).size;
    if(confirm('Удалить '+(count===1?'этот узел':'ветку: '+count+' узлов')+' и её дополнительные связи?'))attempt(()=>mutate(data=>{const target=findMap(data,map.id);if(!equal(target,original))fail('Карта изменилась. Проверь ветку перед удалением.');removeNode(target,node.id);},context));
  }
  function pointerDown(event){
    if(event.button!==undefined&&event.button!==0)return;const viewport=get('plannerMindmapViewport'),box=viewport.getBoundingClientRect(),map=active();if(!map||!view||!current(renderOwner))return;
    const point={x:event.clientX-box.left,y:event.clientY-box.top};
    if(event.target.closest?.('[data-mindmap-link]'))return;
    pointers.set(event.pointerId,point);
    if(pointers.size===2){
      if(gesture?.kind==='node'){const original=get('plannerMindmapNodes').querySelector('[data-mindmap-node="'+gesture.node.id+'"]');if(original){original.style.left=gesture.node.x+'px';original.style.top=gesture.node.y+'px';}drawConnections(map);}
      viewport.setPointerCapture?.(event.pointerId);const [a,b]=[...pointers.values()];gesture={kind:'pinch',context:owner(),distance:Math.hypot(a.x-b.x,a.y-b.y)||1,zoom:view.zoom,x:view.x,y:view.y,center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};event.preventDefault();return;
    }
    if(pointers.size>1)return;const node=event.target.closest?.('[data-mindmap-node]');
    const original=node?clone(findNode(map,node.dataset.mindmapNode)):null;if(original)selectNode(original.id);
    const capture=node||viewport;capture.setPointerCapture?.(event.pointerId);
    gesture={kind:original?'node':'pan',context:owner(),mapId:map.id,node:original,start:point,x:view.x,y:view.y,moved:false,pointerId:event.pointerId,capture};
    if(event.pointerType==='touch'||!original)event.preventDefault();
  }
  function pointerMove(event){
    if(!pointers.has(event.pointerId)||!gesture||!current(gesture.context))return;const box=get('plannerMindmapViewport').getBoundingClientRect(),point={x:event.clientX-box.left,y:event.clientY-box.top};pointers.set(event.pointerId,point);event.preventDefault();
    if(gesture.kind==='pinch'){
      if(pointers.size<2)return;const [a,b]=[...pointers.values()],center={x:(a.x+b.x)/2,y:(a.y+b.y)/2},next=Math.max(.25,Math.min(2.5,gesture.zoom*Math.hypot(a.x-b.x,a.y-b.y)/gesture.distance)),ratio=next/gesture.zoom;
      view.zoom=next;view.x=center.x-(gesture.center.x-gesture.x)*ratio;view.y=center.y-(gesture.center.y-gesture.y)*ratio;transform();return;
    }
    const dx=point.x-gesture.start.x,dy=point.y-gesture.start.y;if(Math.hypot(dx,dy)>3)gesture.moved=true;
    if(gesture.kind==='pan'){view.x=gesture.x+dx;view.y=gesture.y+dy;transform();return;}
    if(gesture.moved){const next={id:gesture.node.id,x:Math.round(gesture.node.x+dx/view.zoom),y:Math.round(gesture.node.y+dy/view.zoom)},button=get('plannerMindmapNodes').querySelector('[data-mindmap-node="'+next.id+'"]');if(button){button.style.left=next.x+'px';button.style.top=next.y+'px';}gesture.next=next;drawConnections(active(),next);}
  }
  function pointerEnd(event,cancelled=false){
    const finished=gesture;pointers.delete(event.pointerId);
    try{(finished?.capture||get('plannerMindmapViewport')).releasePointerCapture?.(event.pointerId);}catch(error){}
    if(!finished)return;if(finished.kind==='pinch'){if(pointers.size<2){gesture=null;pointers.clear();}return;}
    if(finished.pointerId!==event.pointerId)return;gesture=null;
    if(finished.kind==='node'&&finished.moved){
      if(!cancelled)attempt(()=>mutate(data=>{const map=findMap(data,finished.mapId),node=findNode(map,finished.node.id);if(node.x!==finished.node.x||node.y!==finished.node.y)fail('Положение узла уже изменилось. Повтори перенос.');updateNode(map,node.id,finished.next);},finished.context));
      renderPlannerMindmap();
    }
  }
  function initPlannerMindmap(){
    if(initialized)return;const section=get('self');if(!section)return;initialized=true;
    const host=document.createElement('div');host.id='plannerMindmapHost';host.className='planner-mindmap';
    host.innerHTML='<div class="mindmap-map-toolbar"><label>Карта мыслей<select id="plannerMindmapSelect" aria-label="Выбрать карту мыслей"></select></label><button class="btn" id="plannerMindmapNew" type="button">+ Карта</button><button class="btn secondary" id="plannerMindmapRename" type="button">Название</button><button class="btn ghost" id="plannerMindmapDeleteMap" type="button">Удалить карту</button></div><p class="small mindmap-guide">Связывай идеи в ветки и отдельные связи. Перетаскивай узлы или свободное поле. На телефоне масштаб меняется двумя пальцами; кнопки масштаба доступны всегда.</p><div class="mindmap-node-toolbar"><button class="btn" id="plannerMindmapAddNode" type="button">+ Ветка</button><button class="btn secondary" id="plannerMindmapEditNode" type="button">Изменить узел</button><button class="btn secondary" id="plannerMindmapAddLink" type="button">+ Связь</button><button class="btn ghost" id="plannerMindmapDeleteNode" type="button">Удалить ветку</button><button class="btn ghost" id="plannerMindmapUndo" type="button">Отменить действие</button></div><p class="small" id="plannerMindmapSelection"></p><p id="plannerMindmapEmpty" class="mindmap-empty">Здесь можно собрать свои идеи, цели и связи между ними. Нажми «+ Карта», чтобы начать.</p><div id="plannerMindmapViewport" class="mindmap-viewport" tabindex="0" role="region" aria-label="Карта мыслей: перетаскивание и масштаб" hidden><div id="plannerMindmapWorld" class="mindmap-world"><svg id="plannerMindmapConnections" class="mindmap-connections" aria-label="Связи узлов"></svg><div id="plannerMindmapNodes"></div></div></div><div class="mindmap-view-toolbar"><button class="btn secondary" id="plannerMindmapZoomOut" type="button" aria-label="Уменьшить карту">−</button><output id="plannerMindmapZoomValue" aria-live="polite">100%</output><button class="btn secondary" id="plannerMindmapZoomIn" type="button" aria-label="Увеличить карту">+</button><button class="btn ghost" id="plannerMindmapFit" type="button">Вся карта</button><button class="btn ghost" id="plannerMindmapArrange" type="button">Упорядочить ветки</button></div><details class="mindmap-links"><summary>Дополнительные связи</summary><div id="plannerMindmapLinks"></div></details><p id="plannerMindmapStatus" class="small" role="status" aria-live="polite"></p>';
    section.append(host);
    const dialog=document.createElement('dialog');dialog.id='plannerMindmapEditor';dialog.className='week-dialog mindmap-dialog';dialog.innerHTML='<form id="plannerMindmapForm"><div class="row-between"><h2 id="plannerMindmapEditorTitle">Карта мыслей</h2><button class="btn ghost" type="button" data-mindmap-close aria-label="Закрыть">×</button></div><div id="plannerMindmapMapFields"><label>Название карты<input name="mapTitle" maxlength="240"></label></div><div id="plannerMindmapNodeFields"><label>Текст узла<textarea name="nodeText" maxlength="2000" rows="4"></textarea></label><label>Родительская ветка<select name="parent"></select></label><label class="mindmap-color-toggle"><input name="customColor" type="checkbox"> Свой цвет рамки</label><label>Цвет<input name="nodeColor" type="color" value="#087c62"></label></div><div id="plannerMindmapLinkFields"><label>От узла<select name="from"></select></label><label>К узлу<select name="to"></select></label><label>Подпись связи<input name="linkLabel" maxlength="240"></label><button class="btn ghost" id="plannerMindmapDeleteLink" type="button">Удалить связь</button></div><p id="plannerMindmapEditorError" class="small" role="status" aria-live="polite"></p><div class="mindmap-editor-actions"><button class="btn ghost" type="button" data-mindmap-close>Отмена</button><button class="btn" type="submit">Сохранить</button></div></form>';
    document.body.append(dialog);get('plannerMindmapForm').onsubmit=submitEditor;dialog.querySelectorAll('[data-mindmap-close]').forEach(button=>button.onclick=()=>dialog.close());dialog.addEventListener('close',()=>{editor=null;editorError();});
    get('plannerMindmapNew').onclick=()=>openEditor('newMap');get('plannerMindmapRename').onclick=()=>openEditor('renameMap');get('plannerMindmapAddNode').onclick=()=>openEditor('newNode');get('plannerMindmapEditNode').onclick=()=>openEditor('editNode');get('plannerMindmapAddLink').onclick=()=>openEditor('newLink');
    get('plannerMindmapSelect').onchange=event=>attempt(()=>{const id=event.target.value;mutate(data=>{findMap(data,id);data.activeId=id;},renderOwner);});
    get('plannerMindmapDeleteNode').onclick=removeSelected;
    get('plannerMindmapDeleteMap').onclick=()=>attempt(()=>{const map=active(),context=owner();if(!map)return;const original=clone(map);if(confirm('Удалить карту «'+map.title+'» со всеми узлами?'))mutate(data=>{const target=findMap(data,map.id);if(!equal(target,original))fail('Карта изменилась. Проверь её перед удалением.');data.maps=data.maps.filter(item=>item.id!==map.id);if(data.activeId===map.id)data.activeId=data.maps[0]?.id||null;},context);});
    get('plannerMindmapDeleteLink').onclick=()=>{const edit=editor;if(!edit?.linkId)return;try{mutate(data=>{const map=findMap(data,edit.mapId);if(!equal(map.links.find(link=>link.id===edit.linkId),edit.original))fail('Связь уже изменилась. Открой редактор заново.');map.links=map.links.filter(link=>link.id!==edit.linkId);},edit.context);dialog.close();}catch(error){editorError(error.message);}};
    get('plannerMindmapUndo').onclick=()=>attempt(()=>{const index=history.findLastIndex(item=>item.scope===scope()),item=history[index];if(!item)return;if(!equal(read(),item.after))fail('После этого действия карта менялась. Отмена не заменит новые данные.');mutate(data=>{Object.keys(data).forEach(key=>delete data[key]);Object.assign(data,clone(item.before));},owner(),false);history.splice(index,1);renderActions(active());});
    get('plannerMindmapZoomIn').onclick=()=>zoom(1.2);get('plannerMindmapZoomOut').onclick=()=>zoom(1/1.2);get('plannerMindmapFit').onclick=fit;
    get('plannerMindmapArrange').onclick=()=>attempt(()=>{const map=active();if(map)mutate(data=>arrange(findMap(data,map.id)));fit();});
    host.addEventListener('click',event=>{const node=event.target.closest('[data-mindmap-node]'),link=event.target.closest('[data-mindmap-link]');if(link)openEditor('editLink',link.dataset.mindmapLink);else if(node)selectNode(node.dataset.mindmapNode);});
    host.addEventListener('dblclick',event=>{const node=event.target.closest('[data-mindmap-node]');if(node)openEditor('editNode',node.dataset.mindmapNode);});
    const viewport=get('plannerMindmapViewport');viewport.addEventListener('pointerdown',pointerDown);viewport.addEventListener('pointermove',pointerMove);viewport.addEventListener('pointerup',event=>pointerEnd(event));viewport.addEventListener('pointercancel',event=>pointerEnd(event,true));
    viewport.addEventListener('wheel',event=>{if(!view)return;event.preventDefault();const box=viewport.getBoundingClientRect();if(event.ctrlKey||event.metaKey)zoom(Math.exp(-event.deltaY*.005),{x:event.clientX-box.left,y:event.clientY-box.top});else{view.x-=event.deltaX;view.y-=event.deltaY;transform();}},{passive:false});
    viewport.addEventListener('keydown',event=>{
      if(event.target.closest('[data-mindmap-link]')&&['Enter',' '].includes(event.key)){event.preventDefault();openEditor('editLink',event.target.dataset.mindmapLink);return;}
      const node=event.target.closest('[data-mindmap-node]');if(node)selectNode(node.dataset.mindmapNode);
      if(['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)||!active())return;
      if(event.key==='F2'){event.preventDefault();openEditor('editNode');}else if(event.key==='Insert'||event.key==='Tab'&&node&&!event.shiftKey){event.preventDefault();openEditor('newNode');}else if(event.key==='Delete'&&node){event.preventDefault();removeSelected();}else if(['+','=','-','0'].includes(event.key)){event.preventDefault();if(event.key==='0')fit();else zoom(event.key==='-'?1/1.2:1.2);}else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
        event.preventDefault();const dx=event.key==='ArrowLeft'?-20:event.key==='ArrowRight'?20:0,dy=event.key==='ArrowUp'?-20:event.key==='ArrowDown'?20:0;
        if(event.altKey&&node)attempt(()=>{const map=active(),id=node.dataset.mindmapNode;mutate(data=>{const target=findMap(data,map.id),item=findNode(target,id);updateNode(target,id,{x:item.x+dx,y:item.y+dy});});});else{view.x-=dx*2;view.y-=dy*2;transform();}
      }
    });
    const previousRender=renderAll,previousRefresh=refreshOpenCabinet;renderAll=function(...args){const result=previousRender(...args);renderPlannerMindmap();return result;};refreshOpenCabinet=function(...args){const result=previousRefresh(...args);renderPlannerMindmap();return result;};
    document.addEventListener('planner:scope-change',()=>{editor=null;gesture=null;pointers.clear();history.length=0;selected=null;selectionMap=null;dialog.close();report();renderPlannerMindmap();});
    renderPlannerMindmap();
  }
  root.initPlannerMindmap=initPlannerMindmap;root.renderPlannerMindmap=renderPlannerMindmap;
  root.PlannerMindmap={init:initPlannerMindmap,render:renderPlannerMindmap,openEditor,fit,zoom,mutate,scope};
})(typeof globalThis!=='undefined'?globalThis:this);
