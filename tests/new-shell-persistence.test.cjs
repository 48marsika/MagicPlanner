const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const P=require('../persistence.js');
const M=require('../mindmap.js');
const D=require('../dashboard.js');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const clone=value=>JSON.parse(JSON.stringify(value));
function defaults(){
  const source=fs.readFileSync(path.join(__dirname,'..','planner.js'),'utf8').split('let applyingIncomingState=')[0];
  return JSON.parse(vm.runInNewContext(source+'\nJSON.stringify(defaults)'));
}
function extend(base){
  const seed=clone(base);
  seed.settings={...seed.settings,appearance:'cozy',sidebarCollapsed:true,scheduleCategoryFilter:{kind:'work',category:'qa-category'},overviewWidgets:{titles:{today:'Мой день',schedule:'Моё расписание',clock:'Время'},countdown:{title:'Проверочная дата',date:'2027-01-15'}},floatingWindows:{goals:{left:140,top:100,width:620,height:460}},customColors:{background:'#F5EFE4',accent:'#087C62'}};
  seed.cabinetLayout={version:30,order:['schedule','today','monthlyGoals','priorities','yearGoals','development','savings','helper'],hidden:['helper']};
  seed.scheduleCategories=[{id:'qa-category',name:'Учёба QA',color:'blue',archived:false,revision:0},{id:'qa-archived',name:'Прежняя QA',color:'green',archived:true,revision:1}];
  seed.scheduleStudents=[{id:'schedule-student-qa',name:'Ученик QA'}];
  seed.scheduleEntries=[{id:'qa-series',title:'Проверочное занятие',date:'2026-12-07',startMinute:600,durationMinutes:60,kind:'work',color:'blue',recurrence:'weekly',notes:'',status:'scheduled',revision:1,updatedAt:'2026-12-10T00:00:00Z',studentSource:'planner',studentId:'schedule-student-qa',studentName:'Ученик QA',categoryId:'qa-category',exceptions:{'2026-12-14':{date:'2026-12-15',startMinute:660,revision:1,updatedAt:'2026-12-10T00:00:00Z',categoryId:'qa-archived'}}}];
  seed.treasury.funds[0]={...seed.treasury.funds[0],current:'125,50',target:'500',ledger:[{id:'qa-ledger',date:'2026-12-10',amountCents:12550,type:'deposit',note:'Проверочная запись'}]};
  const map=M.newMap('Проверочная карта','qa-map','qa-root');M.addNode(map,'qa-root','Проверочная ветка','qa-branch');M.setLink(map,{from:'qa-branch',to:'qa-root',label:'Связь QA'},'qa-link');seed.mindmaps={version:1,maps:[map],activeId:map.id};
  return seed;
}
function extensionSlice(state){return clone({settings:state.settings,cabinetLayout:state.cabinetLayout,scheduleCategories:state.scheduleCategories,scheduleEntries:state.scheduleEntries,scheduleStudents:state.scheduleStudents,mindmaps:state.mindmaps,treasury:state.treasury});}
function withoutPreferences(state){const copy=clone(state);for(const field of ['sidebarCollapsed','scheduleCategoryFilter','floatingWindows','overviewWidgets','appearance'])delete copy.settings[field];delete copy.scheduleCategories;return copy;}
function pointer(f,target,type,x,y,id=1){const event=new f.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:id});target.dispatchEvent(event);}

test('real legacy defaults and all optional shell extensions pass import validation without schema migration writes',()=>{
  const legacy=defaults(),before=JSON.stringify(legacy);assert.equal(legacy.mindmaps,undefined);assert.equal(legacy.settings.overviewWidgets,undefined);
  assert.deepEqual(P.validateState(legacy,legacy),legacy);assert.deepEqual(P.parseBackup(JSON.stringify(legacy),legacy),legacy);assert.equal(JSON.stringify(legacy),before);
  const extended=extend(legacy),copy=clone(extended);assert.deepEqual(P.validateState(extended,legacy),extended);
  assert.deepEqual(P.parseBackup(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:extended}),legacy),extended);assert.deepEqual(extended,copy);
});

test('malformed new settings and mindmap references are blocked before replacing any planner data',()=>{
  const template=defaults(),valid=extend(template),before=JSON.stringify(valid);
  const mutations=[s=>s.settings.sidebarCollapsed='yes',s=>s.settings.scheduleCategoryFilter={kind:'wrong',category:'all'},s=>s.settings.overviewWidgets.titles.today='',s=>s.settings.overviewWidgets.countdown.date='2027-02-31',s=>s.settings.floatingWindows.goals.width='600',s=>s.settings.floatingWindows.goals.top=-1,s=>s.scheduleCategories[0].color='url(red)',s=>s.scheduleCategories.push(clone(s.scheduleCategories[0])),s=>s.mindmaps.maps[0].nodes[1].parentId='missing',s=>s.mindmaps.activeId='missing'];
  for(const mutate of mutations){const candidate=clone(valid);mutate(candidate);assert.throws(()=>P.parseBackup(JSON.stringify(candidate),template));}
  assert.equal(JSON.stringify(valid),before);
});

test('final boot, renders, focus and floating source leases preserve imported records and saved layout',async()=>{
  const f=await createApp(extend(defaults()));try{
    const before=f.state(),record=f.window.MagicPlannerPersistence.getRecord().revision;
    assert.equal(f.document.body.dataset.sidebarCollapsed,'true');assert.equal(f.document.body.dataset.theme,'cozy');
    assert.equal(f.document.getElementById('plannerScheduleKindFilter').value,'work');assert.equal(f.document.getElementById('plannerScheduleCategoryFilter').value,'qa-category');
    f.run('renderAll();renderAll();PlannerShellDesign.refresh();renderPlannerScheduleCategories();renderPlannerMindmap();applySettings();');
    f.window.dispatchEvent(new f.window.Event('focus'));
    for(const key of ['cabinet','goals','development','savings','helper']){f.window.OverviewFloatingWindows.open(key);f.window.OverviewFloatingWindows.close(key);}
    assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,record);
    assert.deepEqual(f.state().cabinetLayout,{version:30,order:['schedule','today','monthlyGoals','priorities','yearGoals','development','savings','helper'],hidden:['helper']});
    assert.equal(f.document.querySelectorAll('#plannerMindmapHost').length,1);const ids=[...f.document.querySelectorAll('[id]')].map(node=>node.id);assert.equal(new Set(ids).size,ids.length);
    assert.equal(f.document.querySelectorAll('#work #plannerScheduleHost').length,1);assert.equal(f.document.querySelectorAll('#overview #plannerScheduleHost').length,0);
    const cards=[...f.document.querySelectorAll('#cabinetBlocks [data-cabinet-block]')];
    assert.equal(cards.length,11);assert.equal(new Set(cards.map(card=>card.dataset.cabinetBlock)).size,11,'each original card remains a single canonical source inside the exact overview regions');
    assert.equal(f.document.querySelector('#plannerOverviewHelper [data-cabinet-block="helper"]').hidden,true,'saved native visibility is retained in the fixed region');
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('next event and the day plan project moved weekly occurrences and ignore completed or cancelled candidates',()=>{
  const series={id:'qa-projection',title:'Проекция QA',date:'2026-12-07',startMinute:600,durationMinutes:60,kind:'work',color:'blue',recurrence:'weekly',notes:'',status:'scheduled',revision:1,updatedAt:'2026-12-10T00:00:00Z',exceptions:{'2026-12-07':{date:'2026-12-10',revision:1,updatedAt:'2026-12-10T00:00:00Z'},'2026-12-14':{deleted:true,revision:1,updatedAt:'2026-12-10T00:00:00Z'}}};
  const snapshot={scheduleEntries:[series,{...series,id:'qa-done',recurrence:'none',exceptions:undefined,date:'2026-12-10',startMinute:640,status:'done'},{...series,id:'qa-cancelled',recurrence:'none',exceptions:undefined,date:'2026-12-10',startMinute:650,status:'cancelled'}]},before=JSON.stringify(snapshot);
  const now=new Date('2026-12-10T07:30:00Z'),next=D.nextEvent(snapshot,now);
  assert.equal(next.seriesId,'qa-projection');assert.equal(next.occurrenceDate,'2026-12-07');assert.equal(next.date,'2026-12-10');
  assert.ok(D.dayEvents(snapshot,'2026-12-10').some(entry=>entry.id===next.id));
  const later=D.nextEvent(snapshot,new Date('2026-12-10T12:00:00Z'));assert.equal(later.date,'2026-12-21');assert.equal(later.status,'scheduled');
  assert.equal(JSON.stringify(snapshot),before);assert.deepEqual(D.dateParts(new Date('2026-12-09T22:30:00Z')),{date:'2026-12-10',minute:90});
  assert.equal(D.countdown('2028-02-29','2028-02-28'),1);assert.equal(D.countdown('2026-12-10','2026-12-10'),0);
});

test('the real clock interval changes its display and recomputes the minute without persisting timestamps or projections',async()=>{
  const f=await createApp(extend(defaults()));try{
    f.run(`const PlannerTestNativeDate=Date;let plannerTestClockNow='2026-12-10T09:00:00Z';Date=class extends PlannerTestNativeDate{constructor(...args){super(...(args.length?args:[plannerTestClockNow]));}static now(){return PlannerTestNativeDate.parse(plannerTestClockNow);}};renderPlannerDashboard();`);
    const clock=f.document.getElementById('plannerClock'),first=clock.textContent,before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;
    f.run(`plannerTestClockNow='2026-12-10T09:01:05Z'`);await new Promise(resolve=>setTimeout(resolve,1150));
    assert.notEqual(clock.textContent,first);assert.match(clock.textContent,/12:01:05/);assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('quick tasks use the current day, a dated pending task or inbox while leaving schedule and finances untouched',async()=>{
  const f=await createApp();try{
    f.run(`state.weekStart=todayWeekContext().monday;save();renderAll()`);
    const form=f.document.getElementById('plannerQuickTask'),schedule=clone(f.state().scheduleEntries||[]),treasury=clone(f.state().treasury),context=JSON.parse(f.run('JSON.stringify(todayWeekContext())'));
    form.elements.task.focus();form.elements.task.value='Задача на сегодня QA';submit(f,form);
    assert.equal(f.state().week[context.day].filter(task=>task.text==='Задача на сегодня QA').length,1);assert.equal(f.state().scheduledWeekTasks.length,0);
    f.run(`state.weekStart=shiftPlannerDate(todayWeekContext().monday,-7);save();renderAll()`);const oldWeek=clone(f.state().week);
    form.elements.task.focus();form.elements.task.value='Задача вне открытой недели QA';submit(f,form);
    assert.deepEqual(f.state().week,oldWeek);assert.equal(f.state().scheduledWeekTasks.filter(item=>item.date===context.date&&item.task.text==='Задача вне открытой недели QA').length,1);
    const dated=clone(f.state().scheduledWeekTasks);form.elements.destination.value='inbox';form.elements.task.focus();form.elements.task.value='Входящая QA';submit(f,form);
    assert.equal(f.state().inbox.filter(task=>task.text==='Входящая QA').length,1);assert.deepEqual(f.state().scheduledWeekTasks,dated);assert.deepEqual(f.state().scheduleEntries||[],schedule);assert.deepEqual(f.state().treasury,treasury);
    f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('widget title and countdown edits save together, refresh labels and reject a newer preferences version',async()=>{
  const f=await createApp();try{
    const before=f.state(),withoutWidgetPrefs=value=>{const state=clone(value);delete state.settings.overviewWidgets;return state;};
    click(f,'#overview [data-dashboard-settings]');const form=f.document.getElementById('plannerDashboardSettingsForm');
    form.elements['title-moment'].value='Моё время QA';form.elements['title-today'].value='Мой план QA';form.elements.countdownTitle.value='Дата QA';form.elements.countdownDate.value='2027-01-15';submit(f,form);
    assert.equal(f.document.getElementById('plannerDashboardSettings').open,false);assert.equal(f.document.querySelector('[data-cabinet-block="moment"] h2').textContent,'Моё время QA');assert.match(f.document.getElementById('plannerCountdown').textContent,/Дата QA/);
    assert.deepEqual(f.state().settings.overviewWidgets,{titles:{today:'Мой план QA',moment:'Моё время QA'},countdown:{title:'Дата QA',date:'2027-01-15'}});assert.deepEqual(withoutWidgetPrefs(f.state()),withoutWidgetPrefs(before));
    click(f,'#cabinetLayoutOpen');assert.match(f.document.getElementById('cabinetLayoutList').textContent,/Мой план QA/);f.document.getElementById('cabinetLayoutDialog').close();
    click(f,'#overview [data-dashboard-settings]');form.elements.countdownTitle.value='Устаревший черновик';
    f.run(`state.settings.overviewWidgets.countdown.title='Более новая дата';save();renderPlannerDashboard()`);const current=f.state();submit(f,form);
    assert.match(f.document.getElementById('plannerDashboardSettingsError').textContent,/Данные изменились/);assert.deepEqual(f.state(),current);f.document.getElementById('plannerDashboardSettings').close();
    f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('dashboard drafts from another account cannot save titles, countdown or quick tasks',async()=>{
  const f=await createApp();try{
    const persistence=f.window.MagicPlannerPersistence;await persistence.switchAccount('qa-dashboard-a');
    const quick=f.document.getElementById('plannerQuickTask');quick.elements.task.focus();quick.elements.task.value='Чужой черновик QA';
    click(f,'#overview [data-dashboard-settings]');const form=f.document.getElementById('plannerDashboardSettingsForm');form.elements['title-today'].value='Чужой заголовок QA';form.elements.countdownTitle.value='Чужая дата QA';form.elements.countdownDate.value='2027-01-15';
    await persistence.switchAccount('qa-dashboard-b');const before=f.state();submit(f,form);submit(f,quick);
    assert.deepEqual(f.state(),before);assert.equal(f.state().settings.overviewWidgets,undefined);assert.equal(f.document.getElementById('plannerDashboardSettings').open,false);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('preferences, categories, series exceptions, maps and finances roundtrip through backup and separate account stores',async()=>{
  const f=await createApp();try{
    const persistence=f.window.MagicPlannerPersistence;await persistence.switchAccount('qa-shell-a');
    const seed=extend(f.state());assert.equal(await persistence.importText(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:seed})),true);
    const saved=extensionSlice(f.state());await persistence.switchAccount('qa-shell-b');
    assert.equal(f.state().mindmaps,undefined);assert.equal(f.state().settings.sidebarCollapsed,undefined);assert.equal(f.document.body.dataset.sidebarCollapsed,'false');
    assert.equal(await persistence.importText(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:seed})),true);assert.deepEqual(extensionSlice(f.state()),saved);
    click(f,'#plannerSidebarCollapse');const kind=f.document.getElementById('plannerScheduleKindFilter');kind.value='personal';change(f,kind);
    const changed=f.state();assert.equal(changed.settings.sidebarCollapsed,false);assert.equal(changed.settings.scheduleCategoryFilter.kind,'personal');
    await persistence.switchAccount('qa-shell-a');assert.deepEqual(extensionSlice(f.state()),saved);assert.equal(f.document.body.dataset.sidebarCollapsed,'true');assert.equal(f.document.getElementById('plannerScheduleKindFilter').value,'work');
    await persistence.switchAccount('qa-shell-b');assert.deepEqual(extensionSlice(f.state()),extensionSlice(changed));
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('explicit category/filter/menu changes touch no lesson, student, financial or mindmap records',async()=>{
  const f=await createApp(extend(defaults()));try{
    const before=withoutPreferences(f.state());
    click(f,'#plannerSidebarCollapse');click(f,'#plannerCozyTheme');
    const kind=f.document.getElementById('plannerScheduleKindFilter');kind.value='personal';change(f,kind);
    f.run('openPlannerScheduleCategories()');const form=f.document.getElementById('plannerScheduleCategoryForm');form.elements.name.value='Новая QA';form.elements.color.value='purple';submit(f,form);
    assert.equal(f.state().scheduleCategories.length,3);assert.deepEqual(withoutPreferences(f.state()),before);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('old floating drag and native category interaction cannot write preferences after account replacement',async()=>{
  const f=await createApp();try{
    const persistence=f.window.MagicPlannerPersistence;await persistence.switchAccount('qa-window-a');
    const seed=extend(f.state());await persistence.importText(JSON.stringify(seed));
    const filter=f.document.getElementById('plannerScheduleKindFilter');filter.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));
    f.window.OverviewFloatingWindows.open('goals');const bar=f.document.querySelector('#overviewWindow-goals .overview-window-bar');pointer(f,bar,'pointerdown',100,100);
    await persistence.switchAccount('qa-window-b');const before=f.state();
    filter.value='work';change(f,filter);pointer(f,bar,'pointermove',200,180);pointer(f,bar,'pointerup',200,180);
    assert.deepEqual(f.state(),before);assert.equal(f.state().settings.floatingWindows,undefined);assert.equal(f.state().settings.scheduleCategoryFilter,undefined);
    await persistence.switchAccount('qa-window-a');assert.deepEqual(f.state().settings.floatingWindows,seed.settings.floatingWindows);assert.deepEqual(f.state().settings.scheduleCategoryFilter,seed.settings.scheduleCategoryFilter);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
