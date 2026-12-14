const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');

test('SMM week and idea append preserve existing content and other boards; checklist filtering/Undo keep one row per item',async()=>{
 const f=await createApp();
 try{
  const q=s=>f.document.querySelector(s),date=f.run('PlannerFocusHabitsCore.dateInfo().date');
  f.run(`state.notebookAdditions={projects:{molva:{calendar:{'${date}':'План на день'}},lipchanka:{calendar:{'${date}':'Без изменений'}}}};
   PlannerBuilder.mutate(c=>c.sections.push({id:'custom-ux-molva',title:'Молва',builtin:false,hidden:false,blocks:[]},{id:'custom-ux-lipchanka',title:'Липчанка Онлайн',builtin:false,hidden:false,blocks:[]}));
   renderAll();openPlannerView('custom-ux-molva');`);
  const root='#custom-ux-molva ',bank=root+'[data-role="ideas"] ',read=()=>f.state().notebookAdditions.projects.molva.calendar[date];
  const before=f.state();
  for(const name of ['molva','lipchanka'])assert.equal(f.document.querySelectorAll('#custom-ux-'+name+' .smm-week-day').length,7);
  click(f,root+'[data-smm-action="week-next"]');click(f,root+'[data-smm-action="today"]');
  assert.equal(q(root+'.smm-week-day[aria-pressed=true]').dataset.smmDay,date);
  assert.deepEqual(f.state(),before);
  if(!q(bank+'input'))click(f,bank+'[data-smm-action="add-row"]');
  const field=q(bank+'input');assert.ok(field,q('#smmStatus').textContent+' '+q(bank).textContent+' '+f.errors.join('; '));field.value='Новая идея';change(f,field);
  click(f,bank+'[data-smm-action="plan-idea"]');
  assert.ok(q('#overviewWindow-smmIdea').open);
  click(f,'[data-smm-action="confirm-idea"]');assert.equal(read(),'План на день\nНовая идея');
  assert.equal(f.state().notebookAdditions.projects.lipchanka.calendar[date],'Без изменений');
  click(f,bank+'[data-smm-action="plan-idea"]');assert.equal(q('[data-smm-action="confirm-idea"]').disabled,true);
  click(f,'[data-smm-action="cancel-idea"]');click(f,'#undoDelete');assert.equal(read(),'План на день');
  click(f,root+'[data-molva-launch-open]');
  const check=q('#molvaLaunchPending input'),id=check.dataset.molvaLaunchCheck;
  check.checked=true;change(f,check);
  click(f,'[data-molva-filter="completed"]');
  assert.equal(q('#molvaLaunchPending').hidden,true);assert.equal(q('#molvaLaunchCompleted input').dataset.molvaLaunchCheck,id);
  click(f,'[data-molva-undo]');assert.equal(q('#molvaLaunchPending').hidden,false);assert.equal(q('#molvaLaunchPending input').checked,false);
  assert.equal(f.document.querySelectorAll('[data-molva-launch-item]').length,76);
  assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('all projects uses source boards for same index, blockers and drag; personal suggestions wait for confirmation',async()=>{
 const f=await createApp();
 try{
  const q=s=>f.document.querySelector(s);
  f.run(`state.molvaCards=[{id:'m',stage:'doing',title:'Первая',note:'',planning:{deadline:'2026-12-14',milestone:false,dependsOn:[{board:'peresvet',id:'p'}]}}];
   state.peresvetCards=[{id:'p',stage:'next',title:'Вторая',note:'',planning:{deadline:'2026-12-15',milestone:false,dependsOn:[]}}];state.lipchankaCards=[];
   activeProjectBoard='molva';renderAll();openPlannerView('projects');PlannerProjectWorkspace.setWeek('2026-12-14');PlannerProjectWorkspace.setView('week');`);
  const before=f.state();
  click(f,'#projectWorkspaceAll');assert.deepEqual(f.state(),before);
  const target=q('[data-week-board="peresvet"]');assert.ok(target);assert.ok(q('[data-week-board="molva"]'));
  const drag=(node,type)=>node.dispatchEvent(new f.window.Event(type,{bubbles:true,cancelable:true}));
  drag(target,'dragstart');drag(q('.project-week-day[data-date="2026-12-16"]'),'drop');
  assert.equal(f.state().peresvetCards[0].planning.deadline,'2026-12-16');
  assert.deepEqual(f.state().molvaCards,before.molvaCards);
  click(f,'#undoDelete');assert.deepEqual(f.state().peresvetCards,before.peresvetCards);
  click(f,'#projectWorkspaceWeek [data-project-blocker=peresvet]');
  assert.equal(q('#molvaCardForm').elements.title.value,'Вторая');q('#molvaCardDialog').close();
  f.run(`for(const day of days)state.week[day]=[];state.inbox=[{id:'free',text:'Прогулка',done:false,plannerSection:'personal'}];state.scheduledWeekTasks=[];delete state.lifePlan;state.scheduleEntries=[];openPlannerView('personal');renderAll();`);
  const initial=f.state();click(f,'#personalTasksHost [data-personal-find-time]');
  assert.equal(f.document.querySelectorAll('#personalTasksHost [data-personal-slot]').length,3);
  click(f,'#personalTasksHost [data-personal-minutes="60"]');click(f,'#personalTasksHost [data-personal-slot]');
  assert.equal(q('#plannerTaskTimeForm').elements.duration.value,'60');
  assert.ok(q('#plannerTaskTimeDialog').open);assert.deepEqual(f.state(),initial);
  submit(f,q('#plannerTaskTimeForm'));assert.equal(f.state().scheduleEntries.length,1);assert.equal(f.state().scheduleEntries[0].durationMinutes,60);
  assert.equal(f.state().lifePlan.taskEvents.length,1);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});
