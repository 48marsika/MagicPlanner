/* Magic Planner build: 77 */
(function(root){
'use strict';
const key='safetyCushion', title='Подушка безопасности', monthOK=m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const amount=(n,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<=1e9;
const validRow=r=>r&&/^src-[a-z0-9-]{1,60}$/.test(r.id)&&typeof r.name==='string'&&r.name.trim()&&r.name.length<=100&&amount(r.amount,1);
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const distinct=rows=>Array.isArray(rows)&&rows.length<=250&&rows.every(validRow)&&new Set(rows.map(r=>r.id)).size===rows.length;
const fresh=()=>({target:200000,sources:[],months:{}});
function validateState(s){
 const c=s[key];if(c===undefined)return;
 if(!record(c)||!amount(c.target,1)||!distinct(c.sources)||!record(c.months)||Object.keys(c.months).length>1200||Object.entries(c.months).some(([m,r])=>!monthOK(m)||!distinct(r)))throw new Error('Проверь данные подушки безопасности.');
}
function toggle(c,m,id,checked){
 if(!monthOK(m))throw new Error('Проверь месяц.');
 const existing=c.months[m]||[];
 let next=existing.filter(r=>r.id!==id);
 if(checked){const r=c.sources.find(r=>r.id===id);if(!r)throw new Error('Источник уже удалён.');next=[...next,{...r}];}
 const months={...c.months};if(next.length)months[m]=next;else delete months[m];
 return {...c,months};
}
const sum=rows=>rows.reduce((n,r)=>n+r.amount,0);
const total=c=>Object.values(c.months).reduce((n,r)=>n+sum(r),0);
function importRows(raw){const rows=raw.trim().split(/\r?\n/).filter(s=>s.trim()).map(line=>{
 const x=line.match(/^\s*(.{1,100}?)\s*(?:;|\t|\s[–—-]\s)\s*([\d \u00a0\u202f]+)\s*₽?\s*$/);
 if(!x)throw new Error('Одна строка: название; сумма в рублях.');const n=Number(x[2].replace(/\s/g,''));if(!amount(n,1))throw new Error('Сумма должна быть целым числом больше нуля.');return {name:x[1].trim(),amount:n};});
 if(!rows.length||rows.length>100)throw new Error('Добавь от 1 до 100 строк.');return rows;}
const api={fresh,validateState,toggle,sum,total,importRows};
root.PlannerCushionCore=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof document==='undefined')return;
const el=(tag,text,klass)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(klass)n.className=klass;return n};
const button=(text,fn,klass='secondary')=>{const b=el('button',text,'btn '+klass);b.type='button';b.onclick=fn;return b};
const icon=(symbol,label,fn)=>{const b=button(symbol,fn,'ghost');b.setAttribute('aria-label',label);b.title=label;return b};
const scope=()=>root.MagicPlannerPersistence?.getScope()||'local';
const period=()=>localPlannerDate().slice(0,7);
const roubles=n=>new Intl.NumberFormat('ru-RU').format(n)+' ₽';
const labelMonth=s=>{const [y,m]=s.split('-');return new Intl.DateTimeFormat('ru-RU',{year:'numeric',month:'long',timeZone:'UTC'}).format(new Date(y+'-'+m+'-15T12:00:00Z'));};
const get=()=>state[key]||fresh();const makeId=()=> 'src-'+(root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
function shift(m,by){let [y,n]=m.split('-').map(Number);n+=by;if(n===0){n=12;y--;}if(n===13){n=1;y++;}return String(y).padStart(4,'0')+'-'+String(n).padStart(2,'0');}
let source,selected=null,mode=null,owner=null,error='',initialised=false,pending=null;
function saveNext(next){
 const before=state[key];try{validateState({[key]:next});state[key]=next;if(save()===false)throw new Error('Не удалось сохранить изменения.');error='';return true;}
 catch(e){if(before===undefined)delete state[key];else state[key]=before;error=e.message;return false;}
}
function input(label,value,type='text'){const e=el('input');e.type=type;e.value=value??'';e.required=true;e.setAttribute('aria-label',label);if(type==='number'){e.min=1;e.max=1e9;e.step=1;e.inputMode='numeric'}else e.maxLength=100;return e;}
function labeled(c,n){const l=el('label',c);l.append(n);return l;}
function editor(c){
 const form=el('form',null,'cushion-editor'), header=el('div',null,'cushion-bar');
 const kind=mode.kind;header.append(el('strong',kind==='target'?'Изменить цель':kind==='import'?'Заполнить список':mode.id?'Изменить источник':'Новый источник'),button('Отмена',()=>{mode=null;error='';render();},'ghost'));form.append(header);
 let a,b;
 if(kind==='target'){a=input('Цель, ₽',c.target,'number');form.append(labeled('Цель, ₽',a));}
 else if(kind==='import'){a=el('textarea');a.required=true;a.rows=6;a.maxLength=12000;a.setAttribute('aria-label','Строки импорта');a.placeholder='Источник; 5000';a.value=pending||'';form.append(el('small','По одной строке: название; сумма в рублях. Совпадающие названия повторно не добавляются.'),a);}
 else {const r=c.sources.find(r=>r.id===mode.id);a=input('Название источника',r?.name);b=input('Сумма, ₽',r?.amount,'number');form.append(labeled('Название',a),labeled('Сумма, ₽',b),el('small','Меняется список на будущее. Уже отмеченные взносы не пересчитываются.'));}
 const submit=el('button','Сохранить','btn');submit.type='submit';const alert=el('p',null,'small');alert.setAttribute('role','alert');form.append(alert,submit);
 const editing=mode, startScope=scope(), startState=state, original=state[key];
 form.onsubmit=e=>{e.preventDefault();try{
  if(startScope!==scope()||startState!==state||original!==state[key])throw new Error('Данные изменились. Открой окно заново.');
  let next={...get()};
  if(kind==='target')next.target=a.valueAsNumber;
  else if(kind==='import'){const names=new Set(next.sources.map(r=>r.name.toLowerCase()));const additions=importRows(a.value).filter(r=>{const k=r.name.toLowerCase();if(names.has(k))return false;names.add(k);return true;}).map(r=>({...r,id:makeId()}));next.sources=[...next.sources,...additions];}
  else {const r={id:editing.id||makeId(),name:a.value.trim(),amount:b.valueAsNumber};next.sources=editing.id?next.sources.map(x=>x.id===editing.id?r:x):[...next.sources,r];}
  if(!saveNext(next))throw new Error(error);pending=null;mode=null;render();
 }catch(err){alert.textContent=err.message;}};
 return form;
}
function render(){
 if(!source)return;
 const c=get(),m=selected||period(), paid=c.months[m]||[], done=new Map(paid.map(r=>[r.id,r]));
 const saved=total(c),ratio=saved/c.target*100,pct=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(ratio)+'%';
 source.replaceChildren();
 const hero=el('section',null,'cushion-hero');const sumLine=el('div',null,'cushion-bar');
 sumLine.append(el('span','Накоплено за всё время','small'),el('strong',pct,'cushion-badge'));hero.append(sumLine,el('div',roubles(saved),'cushion-total'));
 const meter=el('progress');meter.max=c.target;meter.value=Math.min(saved,c.target);meter.setAttribute('aria-label','Готовность подушки '+pct);hero.append(meter);
 const ends=el('div',null,'cushion-bar');ends.append(el('span','0 ₽','small'),button('Цель: '+roubles(c.target)+' ✎',()=>{mode={kind:'target'};render();},'ghost'));hero.append(ends);source.append(hero);
 const nav=el('div',null,'cushion-bar cushion-month');
 nav.append(icon('‹','Предыдущий месяц',()=>{selected=shift(m,-1);mode=null;render();}),el('strong',labelMonth(m)),icon('›','Следующий месяц',()=>{selected=shift(m,1);mode=null;render();}));
 source.append(nav);if(selected&&selected!==period())source.append(button('Текущий месяц',()=>{selected=null;mode=null;render();},'ghost'));
 source.append(el('p','За месяц: '+roubles(sum(paid)),'cushion-month-total'));
 if(mode)source.append(editor(c));if(error){const notice=el('p',error,'small');notice.setAttribute('role','alert');source.append(notice);}
 const rows=el('div',null,'cushion-rows');const old=paid.filter(r=>!c.sources.some(x=>x.id===r.id));
 for(const r of [...c.sources,...old]){
  const snap=done.get(r.id), archived=!c.sources.some(x=>x.id===r.id);
  const line=el('div',null,'cushion-line');const l=el('label',null,'cushion-check');
  const box=el('input');box.type='checkbox';box.checked=!!snap;box.setAttribute('aria-label',r.name+', '+roubles(snap?.amount??r.amount));box.onchange=()=>{if(owner!==scope())return;try{saveNext(toggle(get(),m,r.id,box.checked));}catch(e){error=e.message;}render();source.querySelectorAll('input[type=checkbox]')[Array.from(rows.children).indexOf(line)]?.focus({preventScroll:true});};
  const text=el('span',snap?.name||r.name);text.append(el('small',roubles(snap?.amount??r.amount)+(archived?' · из истории':'')));l.append(box,text);line.append(l);
  if(!archived)line.append(icon('✎','Изменить: '+r.name,()=>{mode={kind:'source',id:r.id};render();}),icon('⌫','Удалить: '+r.name,()=>{if(owner!==scope()||!confirm('Убрать «'+r.name+'» из списка? Уже отмеченные взносы останутся в истории.'))return;const latest=get();saveNext({...latest,sources:latest.sources.filter(x=>x.id!==r.id)});mode=null;render();}));
  rows.append(line);
 }
 source.append(rows);if(!rows.children.length)source.append(el('p','Добавь источники и отмечай только те суммы, которые уже отложила.','small'));
 const actions=el('div',null,'cushion-actions');actions.append(button('+ Источник',()=>{mode={kind:'source'};render();}),button('Вставить список',()=>{mode={kind:'import'};render();},'ghost'));source.append(actions);
}
function init(){
 if(initialised)return;const journal=document.querySelector('.notebook-icons [aria-label="Журнал уроков"]')||document.querySelector('.notebook-icons [aria-label="Баланс учеников"]'), windows=root.OverviewFloatingWindows;
 if(!journal||!windows)return;initialised=true;source=el('div');source.hidden=true;source.id='cushionSource';document.body.append(source);
 windows.register('safetyCushion',{title,source:source.id,refresh:render});
 const b=icon('',title,open);b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls','overviewWindow-safetyCushion');
 b.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-3.2 7-9V6l-7-3-7 3v7c0 5.8 7 9 7 9Z"/><path d="m9 12 2 2 4-4"/></svg>';journal.after(b);
 function open(){owner=scope();selected=null;mode=pending?{kind:'import'}:null;error='';windows.open('safetyCushion');render();}
 document.addEventListener('planner:scope-change',()=>{selected=null;mode=null;owner=null;windows.close('safetyCushion');});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!selected&&windows.isOpen('safetyCushion'))render();});
 if(location.hash.startsWith('#cushion=')){try{const data=decodeURIComponent(location.hash.slice(9));importRows(data);pending=data;history.replaceState(null,'',location.pathname+location.search);open();}catch{}}
}
root.initPlannerCushion=init;
})(globalThis);
