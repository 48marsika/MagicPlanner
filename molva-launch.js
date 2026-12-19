/* Magic Planner build: 74 */
/* One launch checklist for the existing MOLVA sidebar; no project or service actions. */
(function(root){
 'use strict';
 if(typeof document==='undefined')return;
 const core=()=>root.MolvaLaunchCore,get=id=>document.getElementById(id),copy=v=>JSON.parse(JSON.stringify(v));
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local',fail=m=>{throw new Error(m);};
 let ready=false,rendering=false,queued=false,sectionId=null,epoch=0,last=null,completedOpen=false;
 const collapsed=new Set(),stored=()=>state.notebookAdditions?.molvaLaunchChecklist;
 function molvaPage(page){
  if(!page?.matches('.builder-custom-view'))return false;
  const section=root.PlannerBuilder?.config().sections.find(s=>s.id===page.id);
  return !!section&&!section.builtin&&!section.hidden&&[...page.children].some(n=>n.matches('.smm-project-custom[data-smm-project="molva"]')&&n.dataset.smmSidebar===page.id);
 }
 const owner=()=>({state,scope:scope(),sectionId,epoch});
 function guard(c){
  if(!c||c.state!==state||c.scope!==scope())fail('Аккаунт изменился. Открой чек-лист заново.');
  if(c.epoch!==epoch||c.sectionId!==sectionId||document.body.dataset.view!==c.sectionId||!molvaPage(get(c.sectionId))||!root.OverviewFloatingWindows.isOpen('molvaLaunch'))fail('Раздел или окно изменились. Открой чек-лист заново.');
 }
 function message(text=''){const node=get('molvaLaunchStatus');if(node)node.textContent=text;}
 function decorate(){
  if(!ready)return;
  for(const page of document.querySelectorAll('.builder-custom-view')){
   const existing=[...page.querySelectorAll('[data-molva-launch-open]')],allowed=molvaPage(page);
   if(!allowed){for(const b of existing)b.remove();continue;}
   const toolbar=[...page.children].find(n=>n.classList.contains('builder-section-toolbar'));if(!toolbar)continue;
   let button=existing.shift();for(const extra of existing)extra.remove();
   if(!button){button=el('button','Чек-лист запуска','btn secondary molva-launch-open');button.type='button';button.dataset.molvaLaunchOpen=page.id;button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','overviewWindow-molvaLaunch');button.onclick=()=>open(page.id);}
   if(button.parentElement!==toolbar)toolbar.insertBefore(button,toolbar.querySelector(':scope > .planner-more-actions'));
  }
  root.PlannerMolvaMaterials?.decorate();
  if(sectionId&&(document.body.dataset.view!==sectionId||!molvaPage(get(sectionId)))){
   sectionId=null;epoch++;last=null;root.OverviewFloatingWindows.close('molvaLaunch');
  }
 }
 function queue(){if(queued)return;queued=true;Promise.resolve().then(()=>{queued=false;decorate();render();});}
 function toggle(c,item,wanted,checkbox){
  try{
   guard(c);const target=c.state,previous=target.notebookAdditions,had=Object.hasOwn(target,'notebookAdditions');
   const visible=[...get('molvaLaunchPending').querySelectorAll('details[open] input')],index=visible.findIndex(n=>n.dataset.molvaLaunchCheck===item.id);
   const nearby=visible[index+1]?.dataset.molvaLaunchCheck||visible[index-1]?.dataset.molvaLaunchCheck;
   const result=core().setDone(previous?.molvaLaunchChecklist,item.id,wanted,item.done);if(!result.changed){checkbox.checked=item.done;return;}
   const next=copy(previous||{});next.molvaLaunchChecklist=result.value;
   root.PlannerPersistenceCore.validateState({...target,notebookAdditions:next},defaults);guard(c);target.notebookAdditions=next;
   try{if(save()===false)fail('Не удалось сохранить отметку. Повтори действие.');if(target!==state||c.scope!==scope())fail('Аккаунт изменился. Открой чек-лист заново.');}
   catch(error){if(had)target.notebookAdditions=previous;else delete target.notebookAdditions;throw error;}
   if(!wanted){const group=core().groups.find(g=>g.items.some(i=>i.id===item.id));if(group)collapsed.delete(group.id);}
   completedOpen=false;last=null;render(true);message(wanted?'Пункт выполнен':'Пункт возвращён');
   const reverse=el('button','Отменить','btn ghost'),updated=owner();reverse.type='button';reverse.dataset.molvaUndo=item.id;
   reverse.onclick=()=>toggle(updated,{...item,done:wanted},!wanted,reverse);get('molvaLaunchStatus').append(reverse);
   const source=get('molvaLaunchSource'),returned=[...source.querySelectorAll('[data-molva-launch-item]')].find(n=>n.dataset.molvaLaunchItem===item.id&&!n.closest('#molvaLaunchCompleted'));
   const adjacent=[...get('molvaLaunchPending').querySelectorAll('details[open] input')].find(n=>n.dataset.molvaLaunchCheck===nearby);
   const focus=returned?.querySelector('input')||adjacent||reverse;
   focus.focus({preventScroll:true});focus.scrollIntoView?.({block:'nearest'});
  }catch(error){checkbox.checked=item.done;message(error.message);}
 }
 function row(item,c){
  const li=el('li',null,'molva-launch-row');li.dataset.molvaLaunchItem=item.id;
  const label=el('label'),check=el('input');check.type='checkbox';check.checked=item.done;check.dataset.molvaLaunchCheck=item.id;check.setAttribute('aria-label',(item.done?'Вернуть: ':'Выполнено: ')+item.text);
  const text=el('span',null,'molva-launch-item-text');text.append(el('span',item.text));if(item.note)text.append(el('small',item.note));
  check.onchange=()=>toggle(c,item,check.checked,check);label.append(check,text);li.append(label);return li;
 }
 function render(force=false){
  if(!ready||rendering)return;const source=get('molvaLaunchSource');if(!source)return;
  const signature=JSON.stringify(stored()??null);if(!force&&last?.state===state&&last.scope===scope()&&last.signature===signature)return;
  rendering=true;
  try{
   const groups=core().read(stored()),summary=core().summary(stored());epoch++;const c=owner();source.replaceChildren();
   const head=el('div',null,'molva-launch-head');source.append(head);
   const totals=el('div',null,'molva-launch-totals'),count=el('p','Выполнено '+summary.done+' из '+summary.total);count.id='molvaLaunchCount';count.setAttribute('role','status');count.setAttribute('aria-live','polite');
   const progress=el('progress');progress.max=summary.total||1;progress.value=summary.done;progress.setAttribute('aria-label','Готовность чек-листа запуска');totals.append(count,progress);head.append(totals);
   const pending=el('div');pending.id='molvaLaunchPending';for(const group of groups){
    const items=group.items.filter(i=>!i.done);if(!items.length)continue;
    const details=el('details',null,'molva-launch-group');details.dataset.molvaLaunchGroup=group.id;details.open=!collapsed.has(group.id);
    const title=el('summary'),name=el('span',group.title),amount=el('span',(group.items.length-items.length)+' / '+group.items.length,'molva-launch-group-count');title.append(name,amount);details.append(title);
    const list=el('ul');for(const item of items)list.append(row(item,c));details.append(list);details.ontoggle=()=>{if(!details.isConnected||c.state!==state||c.scope!==scope())return;if(details.open)collapsed.delete(group.id);else collapsed.add(group.id);};pending.append(details);
   }
   if(summary.done===summary.total)pending.append(el('p','Все пункты отмечены. В «Выполнено» можно вернуть любой из них.','molva-launch-empty'));source.append(pending);
   const completed=el('details',null,'molva-launch-completed');completed.id='molvaLaunchCompleted';completed.open=completedOpen;
   completed.append(el('summary','Выполнено · '+summary.done));for(const group of groups){const items=group.items.filter(i=>i.done);if(!items.length)continue;const heading=el('h3',group.title),list=el('ul');for(const item of items)list.append(row(item,c));completed.append(heading,list);}
   if(!summary.done)completed.append(el('p','Здесь появятся отмеченные пункты.','molva-launch-empty'));const filters=el('div',null,'molva-launch-filters'),remaining=el('button','Осталось · '+(summary.total-summary.done),'btn secondary'),done=el('button','Выполнено · '+summary.done,'btn secondary');
   function select(value){
    if(!source.contains(completed)||c.state!==state||c.scope!==scope())return;
    completedOpen=value;if(completed.open!==value)completed.open=value;pending.hidden=value;
    remaining.setAttribute('aria-pressed',String(!value));done.setAttribute('aria-pressed',String(value));
   }
   for(const [b,flag] of [[remaining,false],[done,true]]){
    b.type='button';b.dataset.molvaFilter=flag?'completed':'pending';b.setAttribute('aria-controls',flag?completed.id:pending.id);filters.append(b);
    b.onclick=()=>{select(flag);source.scrollIntoView?.({block:'start'});};
   }
   completed.ontoggle=()=>select(completed.open);head.append(filters);source.append(completed);select(completedOpen);
   const status=el('p');status.id='molvaLaunchStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');head.append(status);last={state,scope:scope(),signature};
  }catch(error){message(error.message);}finally{rendering=false;}
 }
 function open(id=document.body.dataset.view){
  if(!ready||document.body.dataset.view!==id||!molvaPage(get(id)))return null;
  sectionId=id;last=null;render(true);return root.OverviewFloatingWindows.open('molvaLaunch');
 }
 function init(){
  if(ready){decorate();return;}if(!core()||!root.OverviewFloatingWindows?.isReady())return;
  const source=el('div',null,'molva-launch');source.id='molvaLaunchSource';source.hidden=true;document.body.append(source);
  if(!root.OverviewFloatingWindows.register('molvaLaunch',{title:'Чек-лист запуска · МОЛВА',source:source.id,refresh:()=>render()})){source.remove();return;}
  ready=true;
  const oldRender=renderAll;renderAll=function(){const result=oldRender.apply(this,arguments);decorate();render();return result;};
  const oldOpen=openPlannerView;openPlannerView=function(){const result=oldOpen.apply(this,arguments);decorate();return result;};
  document.addEventListener('planner:builder-change',queue);
  document.addEventListener('planner:scope-change',()=>{sectionId=null;epoch++;last=null;completedOpen=false;collapsed.clear();root.OverviewFloatingWindows.close('molvaLaunch');queue();});
  decorate();render(true);
 }
 root.PlannerMolvaLaunch={init,open,render,decorate};root.initPlannerMolvaLaunch=init;
})(typeof globalThis!=='undefined'?globalThis:this);
