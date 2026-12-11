const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
function seed(f){f.run(`
 state.molvaCards=[
  {id:'project-a',title:'Подготовить структуру',note:'Подробности результата',stage:'next',planning:{milestone:true,deadline:'2026-12-08',dependsOn:[]}},
  {id:'project-b',title:'Собрать прототип',note:'Сначала структура',stage:'doing',planning:{milestone:false,deadline:'2026-12-11',dependsOn:[{board:'molva',id:'project-a'}]}},
  {id:'project-c',title:'Готовая задача',note:'Готово',stage:'done',planning:{milestone:false,deadline:'2026-12-12',dependsOn:[]}},
  {title:'Без срока и ID',note:'Не терять',stage:'next'},
  {id:'project-archived',title:'Архив',note:'',stage:'done',archived:true}
 ];
 state.peresvetCards=[{id:'other-card',title:'Другой проект',note:'',stage:'next'}];
 state.projectPlanning={version:1,passports:{molva:{result:'Готовый модуль',nextAction:'Проверить структуру',deadline:'2026-12-31',health:'atRisk'}}};
 activeProjectBoard='molva';renderAll();openPlannerView('projects');
 `);}
function input(f,selector,value){const node=f.document.querySelector(selector);node.value=value;node.dispatchEvent(new f.window.Event('input',{bubbles:true}));return node;}
function drag(f,node,type){const event=new f.window.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(event,'dataTransfer',{value:{setData(){},effectAllowed:'',dropEffect:''}});node.dispatchEvent(event);}

test('project views reuse canonical cards, summary, identities and read-only initialization',async()=>{
 const f=await createApp();try{seed(f);const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;
 f.run('PlannerProjectWorkspace.render();initPlannerProjectWorkspace();renderAll();');
 assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
 assert.equal(f.document.querySelectorAll('#projectWorkspaceRoot').length,1);assert.equal(f.document.querySelectorAll('#projectWorkspaceSummary>.project-summary-tile').length,4);
 assert.match(f.document.getElementById('projectWorkspaceSummary').textContent,/25%/);
 assert.equal(f.state().molvaCards[3].id,undefined);assert.equal(f.document.querySelectorAll('#molvaColumns>.molva-column').length,3);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('week and stage search show the same existing tasks; switching boards cannot open an old hidden native card',async()=>{
 const f=await createApp();try{seed(f);f.window.PlannerProjectWorkspace.setWeek('2026-12-07');f.window.PlannerProjectWorkspace.setView('week');
 assert.equal(f.document.querySelectorAll('.project-week-day').length,7);
 assert.equal(f.document.querySelectorAll('.project-week-day [data-project-week-index]').length,3);
 assert.match(f.document.getElementById('projectWorkspaceUnscheduled').textContent,/Без срока и ID/);
 input(f,'#projectWorkspaceSearch','ПРОТОТИП');assert.equal(f.document.querySelectorAll('.project-week-card').length,1);
 input(f,'#projectWorkspaceSearch','');const select=f.document.getElementById('projectWorkspaceSelect');select.value='peresvet';change(f,select);
 f.document.querySelector('#projectWorkspaceUnscheduled .project-week-card-title').click();
 assert.equal(f.document.getElementById('molvaCardForm').elements.title.value,'Другой проект');f.document.getElementById('molvaCardDialog').close();
 f.window.PlannerProjectWorkspace.setView('stages');assert.match(f.document.getElementById('molvaColumns').textContent,/Другой проект/);assert.doesNotMatch(f.document.getElementById('molvaColumns').textContent,/Собрать прототип/);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('week drag changes only the deadline and Undo preserves later text and task fields',async()=>{
 const f=await createApp();try{seed(f);f.window.PlannerProjectWorkspace.setWeek('2026-12-07');f.window.PlannerProjectWorkspace.setView('week');const before=f.state().molvaCards[1],other=f.state().peresvetCards;
 drag(f,f.document.querySelector('[data-project-week-index="1"]'),'dragstart');drag(f,f.document.querySelector('.project-week-day[data-date="2026-12-10"]'),'drop');
 assert.deepEqual(f.state().molvaCards[1],{...before,planning:{...before.planning,deadline:'2026-12-10'}});
 f.run(`state.molvaCards[1].note='Поздний текст';save();`);click(f,'#undoDelete');
 assert.equal(f.state().molvaCards[1].planning.deadline,'2026-12-11');assert.equal(f.state().molvaCards[1].note,'Поздний текст');assert.deepEqual(f.state().peresvetCards,other);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('stale week drag refuses in-place edits and does not assign a missing ID',async()=>{
 const f=await createApp();try{seed(f);f.window.PlannerProjectWorkspace.setWeek('2026-12-07');f.window.PlannerProjectWorkspace.setView('week');
 drag(f,f.document.querySelector('[data-project-week-index="3"]'),'dragstart');f.run(`state.molvaCards[3].note='Новая заметка';`);const before=f.state();
 drag(f,f.document.querySelector('.project-week-day[data-date="2026-12-10"]'),'drop');assert.deepEqual(f.state(),before);assert.match(f.document.getElementById('projectWorkspaceStatus').textContent,/изменилась/);assert.equal(f.state().molvaCards[3].id,undefined);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('floating passport and materials lease one source inside the project, including shared block edits and navigation',async()=>{
 const f=await createApp();try{seed(f);f.run(`PlannerBuilder.mutate(c=>{const b=BuilderBlocksCore.make('note',{title:'Материал QA',body:'Оригинал'});b.id='project-note';c.blocks.push(b);BuilderBlocksCore.attach(c,'projects',b.id);});`);
 const passport=f.document.getElementById('projectPassportHost'),host=f.document.querySelector('#projects .builder-section-blocks');
 f.window.PlannerProjectWorkspace.openPassport();assert.equal(f.document.getElementById('overviewWindow-projectPassport').open,true);assert.ok(f.document.getElementById('projects').contains(passport));
 f.window.OverviewFloatingWindows.close('projectPassport');assert.equal(f.document.getElementById('projectPassportHost'),passport);
 f.window.PlannerProjectWorkspace.openMaterials();f.run('renderAll();renderAll();');
 assert.equal(f.document.getElementById('overviewWindow-projectMaterials').open,true);assert.equal(f.document.querySelectorAll('#projects .builder-section-blocks').length,1);assert.equal(f.document.querySelector('#projects .builder-section-blocks'),host);
 assert.match(f.document.getElementById('projectMaterialsSource').textContent,/Материал QA/);
 f.run(`PlannerBuilder.mutate(c=>{BuilderBlocksCore.find(c,'project-note').body='Изменено';});`);assert.equal(f.state().workspaceBuilder.blocks.find(b=>b.id==='project-note').body,'Изменено');
 f.window.OverviewFloatingWindows.close('projectMaterials');f.window.PlannerSpaces.open('projects','project-note');assert.equal(f.document.getElementById('overviewWindow-projectMaterials').open,true);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('mobile chooses one stage and one day while preferences survive reinitialization and account changes close windows',async()=>{
 const f=await createApp();try{seed(f);f.document.body.dataset.device='phone';f.window.PlannerProjectWorkspace.render();assert.equal(f.document.querySelectorAll('#molvaColumns>.molva-column:not([hidden])').length,1);
 const stage=f.document.getElementById('projectWorkspaceStage');stage.value='next';change(f,stage);f.window.PlannerProjectWorkspace.setWeek('2026-12-07');f.window.PlannerProjectWorkspace.setView('week');
 const day=f.document.getElementById('projectWorkspaceDay');day.value='2';change(f,day);assert.equal(f.document.querySelectorAll('.project-week-day:not([hidden])').length,1);assert.equal(f.document.querySelector('.project-week-day:not([hidden])').dataset.date,'2026-12-09');
 const settings=f.state().settings.projectWorkspace;f.run('initPlannerProjectWorkspace();renderAll();');assert.deepEqual(f.state().settings.projectWorkspace,settings);
 const restored=await createApp(f.state());try{restored.run('openPlannerView("projects")');assert.equal(restored.document.getElementById('projectWorkspaceWeek').hidden,false);assert.equal(restored.document.getElementById('projectWorkspaceStage').value,'next');assert.deepEqual(restored.state().settings.projectWorkspace,settings);assert.deepEqual(restored.errors,[]);}finally{restored.close();}
 f.window.PlannerProjectWorkspace.openPassport();const P=f.window.MagicPlannerPersistence;await P.switchAccount('project-mobile-other');assert.equal(f.document.getElementById('overviewWindow-projectPassport').open,false);assert.equal(f.document.getElementById('projectWorkspaceSearch').value,'');assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('weekly add uses the selected day in the existing editor and saves an ordinary project card',async()=>{
 const f=await createApp();try{seed(f);f.window.PlannerProjectWorkspace.setWeek('2026-12-07');f.window.PlannerProjectWorkspace.setView('week');
 f.document.querySelector('.project-week-day[data-date="2026-12-09"] .btn').click();const form=f.document.getElementById('molvaCardForm');assert.equal(form.elements.deadline.value,'2026-12-09');form.elements.title.value='Новая недельная задача';submit(f,form);
 const added=f.state().molvaCards.find(c=>c.title==='Новая недельная задача');assert.equal(added.planning.deadline,'2026-12-09');assert.equal(added.stage,'next');assert.equal(f.document.querySelectorAll('#molvaCardForm [name=deadline]').length,1);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('a week card keeps its identity after a concurrent reorder and ambiguous done cards cannot be archived',async()=>{
 const f=await createApp();try{seed(f);f.window.PlannerProjectWorkspace.setWeek('2026-12-07');f.window.PlannerProjectWorkspace.setView('week');
 const oldButton=f.document.querySelector('[data-project-week-index="1"] .project-week-card-title');
 f.run('state.molvaCards.unshift(state.molvaCards.pop());');oldButton.click();
 assert.equal(f.document.getElementById('molvaCardForm').elements.title.value,'Собрать прототип');f.document.getElementById('molvaCardDialog').close();
 f.run(`state.molvaCards=[{id:'duplicate',title:'Первый',note:'',stage:'done'},{id:'duplicate',title:'Второй',note:'',stage:'done'}];renderAll();`);
 f.window.PlannerProjectWorkspace.setView('stages');const before=f.state().molvaCards;f.document.querySelector('[data-molva-card="1"] [data-project-done-action=archive]').click();assert.deepEqual(f.state().molvaCards,before);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('a toolbar gesture started in another account cannot save preferences or create a card in the new account',async()=>{
 const f=await createApp();try{seed(f);const old=f.document.querySelector('[data-project-view=week]');old.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));
 await f.window.MagicPlannerPersistence.switchAccount('project-toolbar-next');const before=f.state();old.click();assert.deepEqual(f.state(),before);
 const add=f.document.getElementById('molvaAdd');add.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));await f.window.MagicPlannerPersistence.switchAccount('project-toolbar-last');const last=f.state();add.click();assert.deepEqual(f.state(),last);assert.equal(f.document.getElementById('molvaCardDialog').open,false);
 old.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));old.click();assert.equal(f.state().settings.projectWorkspace.view,'week');assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('opening a task from floating materials refreshes the selected native board and returns from week to stages',async()=>{
 const f=await createApp();try{seed(f);f.run(`state.molvaCards=state.molvaCards.slice(0,1);state.peresvetCards=[{id:'p1',title:'Проект B один',note:'',stage:'next'},{id:'p2',title:'Проект B два',note:'',stage:'doing'},{id:'p3',title:'Проект B три',note:'',stage:'next'}];renderAll();`);
 f.window.PlannerProjectWorkspace.setView('stages');f.window.PlannerProjectWorkspace.setView('week');const select=f.document.getElementById('projectWorkspaceSelect');select.value='peresvet';change(f,select);
 f.window.PlannerSpaces.open('projects','projectPlanningHost');f.document.querySelector('#projectPlanningHost>details').open=true;f.document.querySelector('[data-project-planning-index="2"] button:last-child').click();
 assert.equal(f.document.getElementById('molvaCardForm').elements.title.value,'Проект B три');assert.equal(f.document.getElementById('molvaCardDialog').open,true);assert.equal(f.document.getElementById('overviewWindow-projectMaterials').open,false);assert.equal(f.state().settings.projectWorkspace.view,'stages');assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});
