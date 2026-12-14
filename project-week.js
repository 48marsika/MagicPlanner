/* Magic Planner build: 58 */
/* A weekly projection of canonical project cards; only explicit deadline actions write. */
(function(root){
 'use strict';
 const imported=typeof module!=='undefined'&&module.exports&&typeof require==='function'?require('./project-planning.js'):null;
 const planning=()=>root.ProjectPlanningCore||imported||fail('Планирование проектов недоступно.');
 const fail=message=>{throw new Error(message);};
 const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype&&!Object.keys(value).some(key=>['__proto__','constructor','prototype'].includes(key));
 const same=(left,right)=>JSON.stringify(left)===JSON.stringify(right);
 const clone=value=>JSON.parse(JSON.stringify(value));
 const changes=new WeakMap();
 const validDate=value=>planning().validDate(value);
 function dateValue(value){if(!validDate(value))fail('Проверь дату: допустимы годы с 1900 по 9998.');return new Date(value+'T12:00:00Z');}
 function addDays(date,amount){
  const parsed=dateValue(date);if(!Number.isSafeInteger(amount))fail('Количество дней должно быть целым числом.');
  const shifted=new Date(parsed.getTime()+amount*86400000);if(!Number.isFinite(shifted.getTime()))fail('Дата выходит за допустимые границы.');
  const result=shifted.toISOString().slice(0,10);if(!validDate(result))fail('Дата выходит за допустимые границы.');return result;
 }
 function weekStart(date){const parsed=dateValue(date);return addDays(date,-((parsed.getUTCDay()+6)%7));}
 function cards(snapshot,board){
  const P=planning();if(!plain(snapshot)||!Object.hasOwn(P.boards,board))fail('Проект недоступен.');
  const list=snapshot[P.boards[board]];if(list==null)return [];if(!Array.isArray(list)||list.some(card=>!plain(card)))fail('Некорректные карточки проекта.');return list;
 }
 function dependencyIndex(snapshot){
  const P=planning(),index=new Map();for(const row of P.catalog(snapshot)){if(!row.key)continue;if(!index.has(row.key))index.set(row.key,[]);index.get(row.key).push(row);}return index;
 }
 function rows(snapshot,board,query='',index=dependencyIndex(snapshot)){
  const list=cards(snapshot,board);if(typeof query!=='string'||query.length>2000)fail('Проверь строку поиска.');
  const needle=query.trim().toLocaleLowerCase('ru-RU'),P=planning();
  return list.flatMap((card,at)=>{
   if(card.archived)return [];
   const text=(typeof card.title==='string'?card.title:'')+'\n'+(typeof card.note==='string'?card.note:'');
   return needle&&!text.toLocaleLowerCase('ru-RU').includes(needle)?[]:[{card,index:at,status:P.taskStatus(snapshot,board,card,index)}];
  });
 }
 function week(snapshot,board,start,query=''){
  start=weekStart(start);const end=addDays(start,6),days=Array.from({length:7},(_,i)=>({date:addDays(start,i),rows:[]}));
  const result={start,end,days,undated:[],before:[],after:[]},byDate=new Map(days.map(day=>[day.date,day.rows]));
  const grouped=board==='all',boards=grouped?Object.keys(planning().boards):[board],index=dependencyIndex(snapshot);
  for(const name of boards)for(const row of rows(snapshot,name,query,index)){
   if(grouped)row.board=name;
   const date=row.card.planning?.deadline;
   if(!validDate(date))result.undated.push(row);else if(date<start)result.before.push(row);else if(date>end)result.after.push(row);else byDate.get(date).push(row);
  }
  return result;
 }
 function summary(snapshot,board){
  const list=rows(snapshot,board),total=list.length,done=list.filter(row=>row.card.stage==='done').length;
  return {total,done,percent:total?Math.round(done/total*100):0,blocked:list.filter(row=>row.card.stage!=='done'&&row.status.blocked).length};
 }
 function deadline(card){return card.planning?.deadline??null;}
 function assertPlanning(card){if(card.planning!=null){if(!plain(card.planning))fail('Некорректное планирование карточки.');planning().taskValues(card.planning);}}
 function uniqueId(list,id){const found=list.map((card,index)=>({card,index})).filter(row=>row.card.id===id);if(found.length!==1)fail('Карточка удалена или её ID неоднозначен.');return found[0];}
 function locateForward(snapshot,lease){
  const list=cards(snapshot,lease.board),P=planning();
  const found=P.entityId(lease.before.id)?uniqueId(list,lease.before.id):(()=>{const at=list.indexOf(lease.raw);if(at<0||list.lastIndexOf(lease.raw)!==at)fail('Карточка удалена или заменена.');return {card:list[at],index:at};})();
  if(!same(found.card,lease.before))fail('Карточка уже изменилась. Открой срок заново.');return found;
 }
 function metadata(card,date){assertPlanning(card);return card.planning==null?{milestone:false,deadline:date,dependsOn:[]}:{...card.planning,deadline:date};}
 function validateCandidate(snapshot,board,index,card){
  const P=planning(),list=cards(snapshot,board).slice();list[index]=card;P.validateState({...snapshot,[P.boards[board]]:list});
 }
 function createId(){
  const id=root.crypto?.randomUUID?.()||(typeof require==='function'?require('node:crypto').randomUUID():null);
  if(!planning().entityId(id))fail('Не удалось назначить ID карточке.');return id;
 }
 function prepareDeadline(snapshot,board,index,original,date){
  const list=cards(snapshot,board),P=planning();if(!Number.isSafeInteger(index)||index<0||index>=list.length||!plain(original))fail('Карточка недоступна.');
  if(date===''||date===null)date=null;else if(!validDate(date))fail('Проверь срок карточки.');
  if(original.id!=null&&original.id!==''&&!P.entityId(original.id))fail('Некорректный ID карточки.');
  const found=P.entityId(original.id)?uniqueId(list,original.id):{card:list[index],index};
  if(!P.entityId(original.id)&&found.card!==original)fail('Карточка без ID была заменена. Открой срок заново.');
  if(!P.entityId(original.id)&&list.indexOf(original)!==list.lastIndexOf(original))fail('Карточка неоднозначна. Открой проект заново.');
  if(!same(found.card,original))fail('Карточка уже изменилась. Открой срок заново.');
  if(found.card.archived)fail('Архивная карточка недоступна для недельного планирования.');assertPlanning(found.card);
  const before=clone(found.card),from=deadline(found.card),changed=from!==date,id=P.entityId(found.card.id)?found.card.id:changed?createId():null;
  const lease={board,index:found.index,raw:found.card,before,id,from,to:date,changed,hadPlanning:Object.hasOwn(found.card,'planning'),planningBefore:found.card.planning};
  if(changed)validateCandidate(snapshot,board,found.index,{...found.card,id,planning:metadata(found.card,date)});
  const change=Object.freeze({kind:'project-deadline',board,index:found.index,id,from,to:date,changed});changes.set(change,lease);return change;
 }
 function restoredPlanning(card,lease){
  const current=card.planning;if(!plain(current)||!Object.hasOwn(current,'deadline')||current.deadline!==lease.to)fail('Срок карточки уже изменён. Отмена сохранит новые правки.');
  if(lease.planningBefore==null&&current.milestone===false&&Array.isArray(current.dependsOn)&&!current.dependsOn.length&&Object.keys(current).every(key=>['milestone','deadline','dependsOn'].includes(key)))return {remove:!lease.hadPlanning,value:lease.planningBefore};
  return {remove:false,value:{...current,deadline:lease.from}};
 }
 function applyDeadline(snapshot,change,undo=false){
  const lease=change&&changes.get(change);if(!lease||typeof undo!=='boolean')fail('Изменение срока недоступно.');
  if(!lease.changed){locateForward(snapshot,lease);return change;}
  const found=undo?uniqueId(cards(snapshot,lease.board),lease.id):locateForward(snapshot,lease);
  const next={...found.card};let restore;
  if(undo){restore=restoredPlanning(found.card,lease);if(restore.remove)delete next.planning;else next.planning=restore.value;}
  else{next.id=lease.id;next.planning=metadata(found.card,lease.to);}
  validateCandidate(snapshot,lease.board,found.index,next);
  if(undo){if(restore.remove)delete found.card.planning;else found.card.planning=restore.value;}
  else{found.card.id=lease.id;found.card.planning=next.planning;}
  return change;
 }
 const Core={validDate,weekStart,addDays,week,summary,prepareDeadline,applyDeadline};root.ProjectWeekCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
})(typeof globalThis!=='undefined'?globalThis:this);
