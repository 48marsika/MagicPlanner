/* Magic Planner build: 55 */
/* Original SVG wheel. Research references and license notes: docs/balance-wheel-references.md. */
(function(root){
  'use strict';
  const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),fail=text=>{throw new Error(text);};
  const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
  const safeId=v=>typeof v==='string'&&v.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
  const validMonth=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v)&&v>='1900-01'&&v<='9998-12';
  const defaultAreas=[['health','Здоровье','#5c9d77'],['relations','Отношения','#d77c9d'],['family','Семья','#c99545'],['work','Работа','#658ddd'],['money','Финансы','#489f9a'],['growth','Развитие','#a17ccc'],['rest','Отдых','#d48265'],['home','Дом','#8195af']].map(([id,name,color])=>({id,name,color}));
  const config=snapshot=>snapshot.balanceWheel??{version:1,areas:copy(defaultAreas),months:{}};
  const activeAreas=snapshot=>config(snapshot).areas.filter(a=>!a.archived);
  const score=(snapshot,month,id)=>config(snapshot).months[month]?.scores[id]??0;
  const savedScore=(snapshot,month,id)=>config(snapshot).months[month]?.scores[id]??null;
  const monthNote=(snapshot,month)=>config(snapshot).months[month]?.note||'';
  function safeJson(value,depth=0){
    if(depth>20)fail('Слишком сложные данные колеса.');
    if(value===null||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)||typeof value==='string'&&value.length<=10000)return;
    if(Array.isArray(value)){if(value.length>10000)fail('Слишком большой список колеса.');value.forEach(x=>safeJson(x,depth+1));return;}
    if(!plain(value)||Object.keys(value).some(k=>['__proto__','constructor','prototype'].includes(k)))fail('Некорректные данные колеса.');
    Object.values(value).forEach(x=>safeJson(x,depth+1));
  }
  function validateState(snapshot){
    if(snapshot.balanceWheel==null)return snapshot;const value=snapshot.balanceWheel;safeJson(value);
    if(!plain(value)||value.version!==1||!Array.isArray(value.areas)||value.areas.length>64||!plain(value.months)||Object.keys(value.months).length>600)fail('Проверь данные колеса баланса.');
    const seen=new Set();for(const a of value.areas){if(!plain(a)||!safeId(a.id)||seen.has(a.id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>80||typeof a.color!=='string'||!/^#[0-9a-f]{6}$/i.test(a.color)||a.archived!==undefined&&typeof a.archived!=='boolean')fail('Проверь название и цвет сферы.');seen.add(a.id);}
    const count=value.areas.filter(a=>!a.archived).length;if(count<3||count>12)fail('В колесе должно быть от 3 до 12 активных сфер.');
    for(const [month,data]of Object.entries(value.months)){if(!validMonth(month)||!plain(data)||!plain(data.scores)||Object.keys(data.scores).length>128||data.note!==undefined&&(typeof data.note!=='string'||data.note.length>5000))fail('Проверь месяц и заметку колеса.');for(const [id,n]of Object.entries(data.scores))if(!safeId(id)||!Number.isInteger(n)||n<0||n>10)fail('Оценка сферы должна быть от 0 до 10.');}
    return snapshot;
  }
  function ensure(snapshot){if(snapshot.balanceWheel==null)snapshot.balanceWheel={version:1,areas:copy(defaultAreas),months:{}};return snapshot.balanceWheel;}
  function area(snapshot,id){const found=config(snapshot).areas.filter(a=>a.id===id);if(found.length!==1)fail('Сфера удалена или её ID повторяется.');return found[0];}
  function shiftMonth(month,delta){if(!validMonth(month)||!Number.isInteger(delta))fail('Проверь месяц.');const n=Number(month.slice(0,4))*12+Number(month.slice(5))-1+delta;const result=String(Math.floor(n/12)).padStart(4,'0')+'-'+String((n%12+12)%12+1).padStart(2,'0');return validMonth(result)?result:null;}
  function prepareScores(snapshot,month,values){
    validateState(snapshot);if(!validMonth(month)||!plain(values)||!Object.keys(values).length||Object.keys(values).length>12)fail('Проверь оценки и месяц.');
    const items=Object.entries(values).map(([id,after])=>{const a=area(snapshot,id);if(a.archived||!Number.isInteger(after)||after<0||after>10)fail('Оценка должна быть от 0 до 10.');return {id,before:savedScore(snapshot,month,id),after,area:copy(a)};});
    return {kind:'scores',month,items};
  }
  function prepareArea(snapshot,id,values){
    validateState(snapshot);if(!safeId(id)||!plain(values))fail('Проверь сферу.');const before=config(snapshot).areas.find(a=>a.id===id)||null;
    const after={...before,id,name:String(values.name||'').trim(),color:values.color,archived:!!values.archived};
    const change={kind:'area',id,before:copy(before),after};applyChange(copy(snapshot),change);return change;
  }
  function prepareNote(snapshot,month,note){if(!validMonth(month)||typeof note!=='string'||note.length>5000)fail('Заметка должна быть не длиннее 5000 символов.');return {kind:'note',month,before:monthNote(snapshot,month),after:note};}
  function prepareOrder(snapshot,ids){const before=config(snapshot).areas.map(a=>a.id);if(!Array.isArray(ids)||ids.length!==before.length||new Set(ids).size!==ids.length||ids.some(id=>!before.includes(id)))fail('Проверь порядок сфер.');return {kind:'order',before,after:copy(ids)};}
  function mutate(snapshot,change,undo){
    const from=undo?'after':'before',to=undo?'before':'after';
    if(change.kind==='scores'){
      if(!validMonth(change.month)||!Array.isArray(change.items)||!change.items.length)fail('Некорректное изменение оценок.');
      for(const item of change.items){if(!same(area(snapshot,item.id),item.area)||savedScore(snapshot,change.month,item.id)!==item[from])fail('Сфера или её оценка уже изменились. Повтори действие.');}
      const data=ensure(snapshot);data.months[change.month]||={scores:{},note:''};
      for(const item of change.items){if(item[to]===null)delete data.months[change.month].scores[item.id];else data.months[change.month].scores[item.id]=item[to];}
      if(!Object.keys(data.months[change.month].scores).length&&!data.months[change.month].note){const extras=Object.keys(data.months[change.month]).filter(k=>!['scores','note'].includes(k));if(!extras.length)delete data.months[change.month];}
    }else if(change.kind==='area'){
      const live=config(snapshot).areas.find(a=>a.id===change.id)||null;if(!same(live,change[from]))fail('Сфера уже изменена. Открой её заново.');
      if(!change[to]&&Object.values(config(snapshot).months).some(m=>Object.hasOwn(m.scores,change.id)))fail('У сферы уже есть оценки. Сначала сохрани её историю.');
      const list=ensure(snapshot).areas,index=list.findIndex(a=>a.id===change.id);if(change[to]){if(index<0)list.push(copy(change[to]));else list[index]=copy(change[to]);}else if(index>=0)list.splice(index,1);
    }else if(change.kind==='note'){
      if(!validMonth(change.month)||monthNote(snapshot,change.month)!==change[from])fail('Заметка уже изменилась. Сохрани свой текст и открой месяц заново.');const data=ensure(snapshot);data.months[change.month]||={scores:{},note:''};data.months[change.month].note=change[to];
    }else if(change.kind==='order'){
      const list=config(snapshot).areas;if(!same(list.map(a=>a.id),change[from]))fail('Порядок сфер уже изменился.');const map=new Map(list.map(a=>[a.id,a]));ensure(snapshot).areas=change[to].map(id=>map.get(id));
    }else fail('Неизвестное изменение колеса.');
  }
  function applyChange(snapshot,change,undo=false){const next=copy(snapshot);mutate(next,change,undo);validateState(next);mutate(snapshot,change,undo);return change;}
  const round=n=>Math.round(n*1000)/1000;
  function point(angle,radius,cx=300,cy=300){return [round(cx+Math.cos(angle)*radius),round(cy+Math.sin(angle)*radius)];}
  function cellPath(index,count,level){
    if(!Number.isInteger(index)||!Number.isInteger(count)||count<3||count>12||index<0||index>=count||!Number.isInteger(level)||level<1||level>10)fail('Некорректная геометрия колеса.');
    const step=2*Math.PI/count,start=-Math.PI/2+index*step+.004,end=start+step-.008,outer=level*18.2,inner=(level-1)*18.2;
    const a=point(start,outer),b=point(end,outer),c=point(end,inner),d=point(start,inner);
    return inner?'M '+a+' A '+outer+' '+outer+' 0 0 1 '+b+' L '+c+' A '+inner+' '+inner+' 0 0 0 '+d+' Z':'M 300 300 L '+a+' A '+outer+' '+outer+' 0 0 1 '+b+' Z';
  }
  function hitTest(x,y,count){
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isInteger(count)||count<3||count>12)return null;const dx=x-300,dy=y-300,distance=Math.hypot(dx,dy);if(distance>183)return null;const angle=(Math.atan2(dy,dx)+Math.PI/2+Math.PI*2)%(Math.PI*2);return {index:Math.min(count-1,Math.floor(angle/(2*Math.PI/count))),level:Math.max(0,Math.min(10,Math.ceil(distance/18.2)))};
  }
  const Core={validateState,config,activeAreas,score,monthNote,validMonth,shiftMonth,prepareScores,prepareArea,prepareNote,prepareOrder,applyChange,cellPath,hitTest};root.BalanceWheelCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;if(typeof document==='undefined')return;
  const get=id=>document.getElementById(id),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local',owner=()=>({state,scope:scope()}),current=o=>o&&o.state===state&&o.scope===scope();
  const todayMonth=()=>root.PlannerFocusHabitsCore.dateInfo().date.slice(0,7),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const svgEl=(tag,attrs={})=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
  let host=null,ready=false,rendering=false,period=null,observedOwner=null,renderToken=null,paint=null,editor=null,noteDraft=null,ignoreClickUntil=0;
  function requireOwner(o){if(!current(o))fail('Аккаунт или данные изменились. Повтори действие.');}
  function message(text=''){const n=get('balanceWheelStatus');if(n)n.textContent=text;}
  function guarded(o,callback,error=null){try{requireOwner(o);return callback();}catch(e){const target=error||(get('balanceAreasDialog')?.open?'balanceAreaError':'balanceWheelStatus');if(target==='balanceWheelStatus'&&ready&&!paint){renderToken=null;render();}if(get(target))get(target).textContent=e.message;return false;}}
  function button(text,callback,cls='btn secondary'){const n=el('button',text,cls),o=owner();n.type='button';n.onclick=()=>guarded(o,callback);return n;}
  function capture(){return {...owner(),raw:state.balanceWheel,month:period||todayMonth()};}
  function requireCapture(o){requireOwner(o);if(o.raw!==state.balanceWheel||o.month!==(period||todayMonth()))fail('Колесо или месяц изменились. Повтори действие.');}
  function commit(change,captured,label){
    requireCapture(captured);const candidate=copy(state);applyChange(candidate,change);root.PlannerPersistenceCore.validateState(candidate,defaults);applyChange(state,change);
    const observed=owner();undoStack.push({label,restore:()=>{try{requireOwner(observed);const next=copy(state);applyChange(next,change,true);root.PlannerPersistenceCore.validateState(next,defaults);applyChange(state,change,true);renderAll();return {ok:true};}catch(e){return {ok:false,message:e.message};}}});if(undoStack.length>20)undoStack.shift();updateUndoBar();renderToken=null;save();renderAll();render();
  }
  function setMonth(value){if(!validMonth(value)){message('Выбери месяц от 1900 до 9998 года.');return false;}cancelPaint();period=value;noteDraft=null;renderToken=null;message();render();return true;}
  function changeScore(id,value,captured,areaBefore,before){
    requireCapture(captured);if(!same(area(state,id),areaBefore)||savedScore(state,captured.month,id)!==before)fail('Сфера или оценка уже изменились. Повтори действие.');
    const change=prepareScores(state,captured.month,{[id]:Number(value)});if(change.items[0].before===change.items[0].after)return;
    commit(change,captured,'Оценка сферы изменена');get('balance-range-'+id)?.focus({preventScroll:true});
  }
  function preview(values){
    const svg=get('balanceWheelSvg');if(!svg)return;for(const path of svg.querySelectorAll('[data-balance-area]')){const id=path.dataset.balanceArea,n=values[id]??score(state,period||todayMonth(),id);path.setAttribute('fill',Number(path.dataset.balanceLevel)<=n?area(state,id).color:'transparent');path.setAttribute('fill-opacity',Number(path.dataset.balanceLevel)<=n?'.82':'1');}
    for(const [id,n]of Object.entries(values)){const output=get('balance-score-'+id);if(output)output.textContent=n+' / 10';const range=get('balance-range-'+id);if(range)range.value=String(n);}
  }
  function cancelPaint(){if(paint){try{paint.svg.releasePointerCapture?.(paint.pointer);}catch{}paint=null;renderToken=null;}}
  function paintHit(event,captured){const box=captured.svg.getBoundingClientRect();if(!box.width||!box.height)return null;return hitTest((event.clientX-box.left)*600/box.width,(event.clientY-box.top)*600/box.height,captured.areas.length);}
  function paintMove(event){if(!paint||event.pointerId!==paint.pointer)return;const d=paint;try{requireCapture(d);if(!same(activeAreas(state),d.areas))fail('Сферы изменились. Повтори жест.');const hit=paintHit(event,d);if(!hit)return;d.after[d.areas[hit.index].id]=hit.level;preview(d.after);}catch(e){cancelPaint();render();message(e.message);}}
  function paintEnd(event,cancelled=false){
    if(!paint||event.pointerId!==paint.pointer)return;const d=paint;paint=null;try{d.svg.releasePointerCapture?.(d.pointer);}catch{}ignoreClickUntil=Date.now()+500;
    if(cancelled){renderToken=null;render();return;}
    guarded(d,()=>{requireCapture(d);if(!same(activeAreas(state),d.areas))fail('Сферы изменились. Повтори жест.');for(const id of Object.keys(d.after))if(savedScore(state,d.month,id)!==d.before[id])fail('Оценка изменилась в другом окне. Повтори жест.');const changes=Object.fromEntries(Object.entries(d.after).filter(([id,n])=>n!==d.before[id]));if(Object.keys(changes).length)commit(prepareScores(state,d.month,changes),d,'Колесо баланса закрашено');else{renderToken=null;render();}});
  }
  function makeChart(areas,captured){
    const originalAreas=copy(areas),originalScores=Object.fromEntries(areas.map(a=>[a.id,savedScore(state,captured.month,a.id)]));
    const svg=svgEl('svg',{id:'balanceWheelSvg',viewBox:'0 0 600 600',role:'img','aria-label':'Колесо баланса за '+captured.month+'. '+areas.map(a=>a.name+': '+score(state,captured.month,a.id)+' из 10').join('; ')});
    for(const [i,a]of areas.entries())for(let n=1;n<=10;n++){const path=svgEl('path',{d:cellPath(i,areas.length,n),fill:n<=score(state,captured.month,a.id)?a.color:'transparent','fill-opacity':n<=score(state,captured.month,a.id)?.82:1,stroke:'var(--line)','stroke-width':.85,'data-balance-area':a.id,'data-balance-level':n});svg.append(path);}
    const labels=svgEl('g',{class:'balance-wheel-labels','aria-hidden':'true'});for(const [i,a]of areas.entries()){const angle=-Math.PI/2+(i+.5)*Math.PI*2/areas.length,p=point(angle,227),text=svgEl('text',{x:p[0],y:p[1]-7,'text-anchor':'middle'});const words=a.name.split(/\s+/),lines=[''];for(const word of words){const last=lines.length-1;if(lines[last].length+word.length>16&&lines[last])lines.push(word);else lines[last]+=(lines[last]?' ':'')+word;}const visible=lines.slice(0,2);if(lines.length>2)visible[1]=visible[1].slice(0,14)+'…';for(const [lineIndex,line]of visible.entries()){const span=svgEl('tspan',{x:p[0],dy:lineIndex?15:0});span.textContent=line.length>19?line.slice(0,17)+'…':line;text.append(span);}const scoreLabel=svgEl('tspan',{x:p[0],dy:17,class:'balance-wheel-label-score'});scoreLabel.textContent=score(state,captured.month,a.id)+' / 10';text.append(scoreLabel);labels.append(text);}svg.append(labels);
    svg.onpointerdown=e=>{if(e.button!==0||paint)return;const d={...captured,svg,areas:copy(originalAreas),pointer:e.pointerId,before:copy(originalScores),after:{}};const hit=paintHit(e,d);if(!hit)return;e.preventDefault();guarded(d,()=>{requireCapture(d);if(!same(activeAreas(state),d.areas))fail('Сферы изменились. Повтори жест.');paint=d;try{svg.setPointerCapture?.(e.pointerId);}catch{}paintMove(e);});};
    svg.onpointermove=paintMove;svg.onpointerup=e=>paintEnd(e);svg.onpointercancel=e=>paintEnd(e,true);svg.onlostpointercapture=e=>{if(paint&&paint.pointer===e.pointerId)paintEnd(e,true);};
    svg.onclick=e=>{if(Date.now()<ignoreClickUntil)return;const p=e.target.closest?.('[data-balance-area]');if(!p)return;guarded(captured,()=>changeScore(p.dataset.balanceArea,Number(p.dataset.balanceLevel),captured,originalAreas.find(a=>a.id===p.dataset.balanceArea),originalScores[p.dataset.balanceArea]));};return svg;
  }
  function render(){
    if(!ready||!host||rendering||paint)return;rendering=true;try{
      if(!current(observedOwner)){period=null;noteDraft=null;observedOwner=owner();renderToken=null;}
      const month=period||todayMonth(),areas=activeAreas(state),token=JSON.stringify([month,state.balanceWheel]);if(renderToken===token)return;renderToken=token;const captured=capture();host.replaceChildren();const wrapper=el('section');wrapper.id='balanceWheelRoot';
      const toolbar=el('div',null,'balance-wheel-toolbar');toolbar.append(el('h2','Колесо баланса'));const prev=shiftMonth(month,-1),next=shiftMonth(month,1),previous=button('‹',()=>setMonth(prev)),following=button('›',()=>setMonth(next));previous.disabled=!prev;previous.setAttribute('aria-label','Предыдущий месяц колеса');following.disabled=!next;following.setAttribute('aria-label','Следующий месяц колеса');const input=el('input');input.id='balanceWheelMonth';input.type='month';input.min='1900-01';input.max='9998-12';input.value=month;input.setAttribute('aria-label','Месяц колеса баланса');input.onchange=()=>guarded(captured,()=>setMonth(input.value));toolbar.append(previous,input,following,button('Этот месяц',()=>setMonth(todayMonth())),button('Сферы',openAreas));wrapper.append(toolbar);
      const average=areas.reduce((n,a)=>n+score(state,month,a.id),0)/areas.length;wrapper.append(el('p','Средняя оценка '+average.toLocaleString('ru-RU',{maximumFractionDigits:1})+' / 10 · Нажми или проведи по колесу, чтобы закрасить сферы.','balance-wheel-summary'));
      const layout=el('div',null,'balance-wheel-layout'),chart=el('div',null,'balance-wheel-chart');chart.append(makeChart(areas,captured));const controls=el('div',null,'balance-wheel-controls');
      for(const a of areas){const row=el('div',null,'balance-wheel-row');row.style.setProperty('--balance-color',a.color);const name=button(a.name,()=>openAreas(a.id),'balance-wheel-name');const output=el('output',score(state,month,a.id)+' / 10','balance-wheel-score');output.id='balance-score-'+a.id;const range=el('input');range.type='range';range.min='0';range.max='10';range.step='1';range.value=String(score(state,month,a.id));range.id='balance-range-'+a.id;range.dataset.balanceRange=a.id;range.setAttribute('aria-label',a.name+' · оценка от 0 до 10');const before=savedScore(state,month,a.id),original=copy(a);range.oninput=()=>guarded(captured,()=>preview({[a.id]:Number(range.value)}));range.onchange=()=>guarded(captured,()=>changeScore(a.id,range.value,captured,original,before));row.append(name,output,range);controls.append(row);}layout.append(chart,controls);wrapper.append(layout);
      const renderedNote=monthNote(state,month),note=el('details',null,'balance-wheel-note');note.append(el('summary','Заметка месяца'));const text=el('textarea');text.id='balanceWheelNote';text.rows=3;text.maxLength=5000;text.setAttribute('aria-label','Заметка к колесу за месяц');text.value=noteDraft&&current(noteDraft)&&noteDraft.month===month?noteDraft.text:renderedNote;text.oninput=()=>{const prior=noteDraft&&current(noteDraft)&&noteDraft.month===month?noteDraft:null;noteDraft={...captured,text:text.value,before:prior?prior.before:renderedNote};};note.append(text,button('Сохранить заметку',()=>{const d=noteDraft||{...captured,text:text.value,before:renderedNote};requireOwner(d);if(monthNote(state,month)!==d.before)fail('Заметка изменилась. Сохрани свой текст и открой месяц заново.');const change=prepareNote(state,month,d.text);noteDraft=null;commit(change,captured,'Заметка колеса сохранена');}));wrapper.append(note);
      const status=el('p',null,'small');status.id='balanceWheelStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');wrapper.append(status);host.append(wrapper);
    }finally{rendering=false;}
  }
  function editArea(id=null){const original=id?copy(area(state,id)):null;editor={...capture(),original};const f=get('balanceAreaForm');f.elements.name.value=original?.name||'';f.elements.color.value=original?.color||'#658ddd';get('balanceAreaSubmit').textContent=original?'Сохранить сферу':'+ Добавить сферу';get('balanceAreaError').textContent='';}
  function drawAreas(selected=null){
    const list=get('balanceAreaList');list.replaceChildren();const data=config(state),active=activeAreas(state);for(const a of data.areas){const row=el('div',null,'balance-area-row');row.dataset.balanceAreaRow=a.id;const captured=capture(),original=copy(a),name=el('span',a.name+(a.archived?' · архив':''));name.style.borderInlineStart='4px solid '+a.color;row.append(name,button('Изменить',()=>editArea(a.id),'btn ghost'));
      const originalOrder=data.areas.map(a=>a.id);const move=delta=>{requireCapture(captured);const ids=config(state).areas.map(a=>a.id);if(!same(ids,originalOrder))fail('Порядок сфер уже изменился.');const index=ids.indexOf(a.id),target=index+delta;if(target<0||target>=ids.length)return;[ids[index],ids[target]]=[ids[target],ids[index]];commit(prepareOrder(state,ids),captured,'Порядок сфер изменён');drawAreas(a.id);};const up=button('↑',()=>move(-1),'btn ghost'),down=button('↓',()=>move(1),'btn ghost');up.setAttribute('aria-label','Выше: '+a.name);down.setAttribute('aria-label','Ниже: '+a.name);up.disabled=data.areas[0].id===a.id;down.disabled=data.areas.at(-1).id===a.id;
      const archive=button(a.archived?'Вернуть':'В архив',()=>{requireCapture(captured);if(!same(area(state,a.id),original))fail('Сфера уже изменилась.');commit(prepareArea(state,a.id,{...a,archived:!a.archived}),captured,'Сфера изменена');drawAreas();},'btn ghost');archive.disabled=a.archived?active.length>=12:active.length<=3;row.append(up,down,archive);list.append(row);}editArea(selected);
  }
  function openAreas(id=null){const dialog=get('balanceAreasDialog');dialog._owner=owner();drawAreas(id);dialog.showModal();}
  function init(target){
    const next=typeof target==='string'?get(target):target;if(!next)return;if(host!==next){host=next;renderToken=null;observedOwner=null;}
    if(!ready){const dialog=el('dialog',null,'week-dialog balance-wheel-dialog');dialog.id='balanceAreasDialog';dialog.setAttribute('aria-labelledby','balanceAreasTitle');dialog.innerHTML='<div class="row-between"><h2 id="balanceAreasTitle">Сферы колеса</h2><button class="btn ghost" type="button" data-balance-close aria-label="Закрыть">×</button></div><p class="small">От 3 до 12 активных сфер. Архив сохраняет прошлые оценки.</p><div id="balanceAreaList" class="balance-area-list"></div><form id="balanceAreaForm"><label>Название<input name="name" required maxlength="80"></label><label>Цвет<input name="color" type="color"></label><p id="balanceAreaError" role="alert" class="small"></p><div class="helper-edit-actions"><button id="balanceAreaSubmit" class="btn" type="submit">+ Добавить сферу</button><button id="balanceAreaNew" class="btn secondary" type="button">Новая сфера</button></div></form>';
      document.body.append(dialog);dialog.querySelector('[data-balance-close]').onclick=()=>dialog.close();get('balanceAreaNew').onclick=()=>guarded(dialog._owner,()=>editArea());get('balanceAreaForm').onsubmit=e=>{e.preventDefault();const d=editor;guarded(d,()=>{requireCapture(d);if(d.original&&!same(area(state,d.original.id),d.original))fail('Сфера уже изменилась. Открой её заново.');const f=e.target,id=d.original?.id||'sphere-'+crypto.randomUUID();commit(prepareArea(state,id,{name:f.elements.name.value,color:f.elements.color.value,archived:d.original?.archived||false}),d,'Сфера колеса сохранена');drawAreas(id);},'balanceAreaError');};
      document.addEventListener('planner:scope-change',()=>{cancelPaint();period=null;noteDraft=null;editor=null;observedOwner=null;renderToken=null;dialog.close();render();});root.addEventListener('resize',()=>{if(paint){cancelPaint();render();}});ready=true;
    }render();return root.BalanceWheel;
  }
  root.BalanceWheel={init,render,setMonth,openAreas};
})(typeof globalThis!=='undefined'?globalThis:this);
