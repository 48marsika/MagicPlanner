/* Magic Planner build: 74 */
(function(root){
'use strict';
const levels=['A1','A2','B1','B2','C1','C2','Смешанный / без уровня'];
const header=['Папка','Единица',...levels];
const key=(name,unit)=>JSON.stringify([name,unit].map(s=>s.trim().replace(/\s+/g,' ').normalize().toLowerCase()));
function quantity(value){
 const text=value.trim();
 if(!text||text==='—')return null;
 if(!/^\d+$/.test(text)||!Number.isSafeInteger(Number(text)))throw Error('Введи целое число от 0 или оставь поле пустым.');
 return Number(text);
}
const deficit=(fact,goal)=>fact==null||goal==null?null:Math.max(goal-fact,0);
function validateText(s,max){
 if(!s.trim()||s.length>max||/[\x00-\x1f\ufffd]/.test(s))throw Error('Проверь название папки и единицу измерения.');
 return s.trim();
}
// Quoted CSV cells can contain separators and escaped double quotes.
function split(line,separator){
 const cells=[];let value='',quoted=false,closed=false;
 for(let i=0;i<line.length;i++){
  const ch=line[i];
  if(quoted){
   if(ch!=='"')value+=ch;
   else if(line[i+1]==='"'){value+='"';i++}
   else{quoted=false;closed=true}
  }else if(ch===separator){cells.push(value.trim());value='';closed=false}
  else if(ch==='"'&&!value&&!closed)quoted=true;
  else if(closed||ch==='"')throw Error('Проверь кавычки.');
  else value+=ch;
 }
 if(quoted)throw Error('Не закрыты кавычки.');
 return [...cells,value.trim()];
}
function parse(text,existing){
 if(text.length>500000)throw Error('Файл слишком большой. Раздели его на части.');
 const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
 const sep=['\t',';',','].find(s=>lines[0].includes(s));
 const head=sep?split(lines[0],sep):[];
 if(head.length!==9||head.some((v,i)=>v.toLowerCase()!==header[i].toLowerCase()))throw Error('Нужна строка заголовков по образцу ниже.');
 const known=new Set(existing.flatMap(r=>[key(r.name,r.unit),r.origin]));
 const rows=[],batch=new Set();
 for(let i=1;i<lines.length;i++){
  if(!lines[i].trim())continue;
  try{
   const [n,u,...cells]=split(lines[i],sep);
   if(cells.length!==7)throw Error('Нужно 9 столбцов, включая пустые.');
   const name=validateText(n,240),unit=validateText(u,50),origin=key(name,unit);
   if(batch.has(origin))throw Error('Такая папка с этой единицей уже есть в файле.');
   batch.add(origin);
   rows.push({name,unit,origin,facts:cells.map(quantity),skip:known.has(origin)});
  }catch(e){throw Error('Строка '+(i+1)+'. '+e.message)}
 }
 if(!rows.length)throw Error('Нет строк с папками.');
 return rows;
}
if(typeof module!=='undefined'&&module.exports)module.exports={quantity,deficit,parse};
if(typeof document==='undefined')return;
const windows=()=>root.OverviewFloatingWindows,scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
const getRows=()=>state.notebookAdditions?.molvaMaterials??[];
function el(tag,text,cls){
 const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;
}
function button(text,action,cls='btn secondary'){
 const b=el('button',text,cls);b.type='button';b.onclick=action;return b;
}
function field(label,value,placeholder,max){
 const input=el('input');input.type='text';input.autocomplete='off';input.maxLength=max;
 input.setAttribute('aria-label',label);input.value=value??'';input.placeholder=placeholder;return input;
}
let host,view;
function allowed(id){
 return id&&document.body.dataset.view===id&&document.getElementById(id)?.querySelector('[data-molva-launch-open]')?.dataset.molvaLaunchOpen===id;
}
function reset(){
 view=null;windows().close('molvaMaterials');host.replaceChildren();
}
function decorate(){
 if(!host){
  host=el('section');host.id='molvaMaterials';host.hidden=true;document.body.append(host);
  windows().register('molvaMaterials',{title:'Материалы по уровням',source:host.id,refresh:render});
  document.addEventListener('planner:scope-change',reset);
 }
 for(const b of document.querySelectorAll('[data-materials-open]')){
  if(b.previousElementSibling?.dataset.molvaLaunchOpen!==b.dataset.materialsOpen)b.remove();
 }
 for(const launch of document.querySelectorAll('[data-molva-launch-open]')){
  const id=launch.dataset.molvaLaunchOpen;
  if(launch.nextElementSibling?.dataset.materialsOpen===id)continue;
  const b=button('Материалы по уровням',()=>{
   if(!allowed(id))return;
   if(!windows().isOpen('molvaMaterials'))view=null;
   windows().open('molvaMaterials');
  });
  b.dataset.materialsOpen=id;b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls','overviewWindow-molvaMaterials');
  launch.after(b);
 }
 if(view&&!allowed(view.page))reset();
}
function render(){
 const page=document.body.dataset.view;
 if(!allowed(page)||!windows().isOpen('molvaMaterials'))return;
 const rows=getRows(),snapshot=JSON.stringify(rows);
 if(view&&view.owner===state&&view.account===scope()&&view.page===page&&view.snapshot===snapshot)return;
 host.replaceChildren();
 if(!Array.isArray(rows)||rows.some(r=>!r||typeof r.name!=='string'||typeof r.unit!=='string'||![r.facts,r.goals].every(a=>Array.isArray(a)&&a.length===7&&a.every(n=>n===null||Number.isSafeInteger(n)&&n>=0)))){
  host.append(el('p','Не удалось прочитать таблицу. Исходные записи сохранены.'));return;
 }
 const ctx=view={owner:state,account:scope(),snapshot,page};
 const live=()=>view===ctx&&state===ctx.owner&&scope()===ctx.account&&allowed(page)&&windows().isOpen('molvaMaterials');
 const status=el('p',null,'mm-status');status.setAttribute('role','status');
 function tell(message){status.textContent=message}
 function commit(edit,redraw=false){
  if(!live())return false;
  if(JSON.stringify(getRows())!==ctx.snapshot){render();toast('Таблица обновилась. Проверь данные.');return false}
  const before=state.notebookAdditions,next=JSON.parse(ctx.snapshot);
  try{
   edit(next);
   state.notebookAdditions={...before,molvaMaterials:next};
   if(save()===false)throw Error('Не удалось сохранить изменения. Проверь хранилище.');
  }catch(error){if(state===ctx.owner&&scope()===ctx.account)state.notebookAdditions=before;tell(error.message);return false}
  if(!live())return false;
  ctx.snapshot=JSON.stringify(next);
  if(redraw){view=null;render();toast('Сохранено')}else tell('Сохранено');
  return true;
 }
 function unique(all,row){
  if(all.some(r=>r!==row&&key(r.name,r.unit)===key(row.name,row.unit)))throw Error('Такое сочетание папки и единицы уже есть. Проверь также удалённые папки.');
 }
 const tools=el('div',null,'mm-tools'),form=el('form',null,'mm-tools'),importer=el('section',null,'mm-import');
 const name=field('Новая папка','','Название папки',240),unit=field('Единица измерения','','Единица, например уроки',50);
 name.required=unit.required=true;form.hidden=importer.hidden=true;
 const add=button('+ Папка',()=>{form.hidden=false;importer.hidden=true;name.focus()},'btn');
 tools.append(add,button('Импорт',()=>{form.hidden=true;importer.hidden=!importer.hidden}));
 const submit=el('button','Добавить','btn');submit.type='submit';
 form.append(name,unit,submit,button('Отмена',()=>{form.hidden=true;add.focus()}));
 const empty=()=>Array(7).fill(null);
 form.onsubmit=e=>{
  e.preventDefault();if(form.hidden)return;
  commit(all=>{
   const row={name:validateText(name.value,240),unit:validateText(unit.value,50),facts:empty(),goals:empty()};
   unique(all,row);all.unshift(row);
  },true);
 };
 const hint=el('p','Факт · Цель · Добавить. Прочерк — ещё не проверено, 0 — проверено и пусто. Цель по желанию.','small');
 host.append(tools,hint,status,form,importer);
 const file=el('input');file.type='file';file.accept='.csv,.tsv,.txt';file.setAttribute('aria-label','Файл CSV или TSV');
 const source=el('textarea');source.placeholder='Вставь таблицу с заголовками';source.setAttribute('aria-label','Таблица для импорта');
 const preview=el('div'),format=el('code',header.join(';'));
 let ticket=0;
 const clear=()=>{ticket++;preview.replaceChildren();tell('')};
 source.oninput=clear;
 function inspect(){
  clear();
  if(!live())return;
  try{
   const data=parse(source.value,getRows()),fresh=data.filter(r=>!r.skip);
   const expected=ctx.snapshot,current=ticket;
   const report=el('strong','Добавить папок: '+fresh.length+' · Пропустить: '+(data.length-fresh.length));
   const confirmImport=button('Добавить новые папки',()=>{
    if(!live()||current!==ticket||importer.hidden)return;
    if(expected!==ctx.snapshot){clear();tell('Таблица изменилась. Повтори предпросмотр.');return}
    commit(all=>{for(const {name,unit,origin,facts} of fresh)all.push({name,unit,origin,facts,goals:empty()})},true);
   },'btn');
   confirmImport.disabled=!fresh.length;preview.append(report,confirmImport);
   for(const r of data){
    const item=el('div',null,'mm-preview');
    item.append(el('strong',(r.skip?'Пропустить · ':'Добавить · ')+r.name+' · '+r.unit),el('p',levels.map((l,i)=>l+' '+(r.facts[i]??'—')).join('  ·  ')));
    preview.append(item);
   }
  }catch(e){tell(e.message)}
 }
 file.onchange=async()=>{
  clear();source.value='';const current=ticket,f=file.files?.[0];if(!f)return;
  if(f.size>500000){tell('Файл слишком большой. Раздели его на части.');return}
  try{
   const text=await f.text();if(!live()||current!==ticket)return;
   source.value=text;inspect();
  }catch{if(live()&&current===ticket)tell('Не удалось прочитать файл.')}
 };
 importer.append(el('p','CSV или TSV в UTF-8. Загружаются только факты. Совпадения по папке и единице пропускаются, включая удалённые и ранее импортированные строки.'),format,file,source,button('Предпросмотр',inspect),preview);
 const grid=el('div',null,'mm-grid'),titles=el('div',null,'mm-row mm-head'),trash=el('details');
 titles.append(el('strong','Папка / единица'),...levels.map(l=>el('strong',l)));grid.append(titles);
 const deleted=rows.filter(r=>r.deleted).length;
 if(deleted)trash.append(el('summary','Удалённые папки · '+deleted));
 host.append(grid);if(deleted)host.append(trash);
 if(rows.length===deleted)grid.append(el('p','Папок пока нет. Добавь первую или загрузи таблицу.'));
 rows.forEach((row,i)=>{
  if(row.deleted){
   const line=el('div',null,'mm-tools');
   line.append(el('span',row.name+' · '+row.unit),button('Восстановить',()=>commit(all=>{delete all[i].deleted},true)));
   trash.append(line);return;
  }
  const line=el('div',null,'mm-row'),folder=el('div',null,'mm-folder');
  for(const [k,title,max] of [['name','Название папки',240],['unit','Единица',50]]){
   const input=field(title,row[k],title,max);input.required=true;
   input.onchange=()=>{
    const saved=getRows()[i]?.[k];
    if(commit(all=>{all[i][k]=validateText(input.value,max);unique(all,all[i])}))input.value=input.value.trim();
    else input.value=saved??'';
   };
   folder.append(input);
  }
  folder.append(button('Удалить',()=>{
   if(live()&&confirm('Удалить папку «'+getRows()[i].name+'»? Её можно будет восстановить.'))commit(all=>{all[i].deleted=true},true);
  },'btn ghost'));
  line.append(folder);
  levels.forEach((level,j)=>{
   const cell=el('div',null,'mm-cell'),out=el('output');
   cell.append(el('strong',level,'mm-level'));
   function show(){
    const current=getRows()[i];if(!current)return;
    const diff=deficit(current.facts[j],current.goals[j]);
    out.textContent=diff==null?'—':String(diff);out.title='Добавить';
    out.setAttribute('aria-label',level+' · Добавить');out.classList.toggle('mm-done',diff===0);
   }
   for(const [k,title] of [['facts','Факт'],['goals','Цель']]){
    const input=field(level+' · '+title,row[k][j],'—',20);input.inputMode='numeric';input.title=title;
    const label=el('label');label.append(el('span',title),input);cell.append(label);
    input.onchange=()=>{
     if(!live())return;
     commit(all=>{all[i][k][j]=quantity(input.value)});
     input.value=getRows()[i]?.[k][j]??'';show();
    };
   }
   const result=el('label');result.append(el('span','Добавить'),out);cell.append(result);show();line.append(cell);
  });
  grid.append(line);
 });
}
root.PlannerMolvaMaterials={decorate};
})(typeof globalThis==='undefined'?this:globalThis);
