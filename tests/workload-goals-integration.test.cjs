const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const clone=value=>JSON.parse(JSON.stringify(value));
const element=(f,id)=>f.document.getElementById(id);

function seed(f){
  f.run(`state.yearGoals=[{id:'combined-goal',text:'Проверочная цель',progress:37},{id:'combined-other-goal',text:'Другая цель',progress:72}];
    state.weekStart='2026-12-07';state.week[days[0]]=[{text:'Связанная задача',done:false,goalId:'combined-goal'}];
    state.weekHistory=[{start:'2026-11-30',tasks:{'Понедельник':[{id:'combined-history-task',text:'Задача из снимка',done:true}]}}];
    state.molvaCards=[{id:'combined-card-done',title:'Карточка готова',stage:'done'},{id:'combined-card-open',title:'Карточка в работе',stage:'doing'}];
    state.scheduleStudents=[{id:'combined-student',name:'Ученик для проверки'}];
    state.scheduleEntries=[{id:'combined-series',title:'Проверочный урок',date:'2026-12-07',startMinute:600,durationMinutes:60,notes:'Пробная запись',status:'scheduled',kind:'work',color:'blue',recurrence:'weekly',activityType:'lesson',actualMinutes:55,studentSource:'planner',studentId:'combined-student',studentName:'Ученик для проверки',revision:0}];
    state.settings.workload={regularHours:45,summerHours:20,overrides:{'2026-12-14':30},extension:{preserved:true}};
    state.salaryMonths['2026-12']={sources:[{id:'combined-salary',name:'Месячный доход',amountCents:987654}]};
    state.creditTracker={initialCents:100000,payments:[{id:'combined-credit',date:'2026-12-08',amountCents:12500}]};
    state.ofzYears={'2026':{holdings:[{id:'combined-bond',code:'QA-COUPON',quantity:1,couponCents:12345,months:[11],received:{'11':{date:'2026-12-08',amountCents:12345}}}]}};
    save();scheduleNavigate('2026-12-07');renderAll();`);
}
function linked(f){return JSON.parse(f.run('JSON.stringify(getGoalLinksSummary())'));}
function report(f,week='2026-12-07'){return JSON.parse(f.run(`JSON.stringify(PlannerWorkloadCore.summary(state,${JSON.stringify(week)},{goalLinks:getGoalLinksSummary()}))`));}
function join(f,{project='molva',task=null}={}){
  click(f,'#goalLinksAdd');const form=element(f,'goalLinksForm'),goal=[...form.elements.goal.options].find(option=>option.textContent==='Проверочная цель');assert.ok(goal);form.elements.goal.value=goal.value;form.elements.project.value=project;
  if(task!==null){const option=[...form.elements.task.options].find(item=>item.value!==''&&item.textContent.includes(task));assert.ok(option);form.elements.task.value=option.value;}else form.elements.task.value='';
  submit(f,form);assert.equal(element(f,'goalLinksError').textContent,'');
}
function financeAndStudents(f){const state=f.state();return Object.fromEntries(['treasury','creditTracker','salaryMonths','salaryPaymentHelper','utilityMonths','ofzYears','scheduleStudents'].map(key=>[key,state[key]]));}
function validate(f){f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);}

test('optional UI joins deduplicate inherited goal tasks and project cards while weekly review preserves manual progress',async()=>{
  const f=await createApp();try{
    seed(f);const financial=financeAndStudents(f),legacy=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;
    assert.equal(legacy.goalLinks,undefined);assert.equal(legacy.week.Понедельник[0].id,undefined);
    f.run('renderPlannerGoalLinks();renderPlannerWorkload(true);getGoalLinksSummary();');assert.deepEqual(f.state(),legacy);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
    join(f,{task:'Связанная задача'});const taskId=f.state().week.Понедельник[0].id;assert.ok(taskId);
    join(f);join(f,{task:'Карточка готова'});
    let goal=linked(f).goals.find(item=>item.id==='combined-goal');assert.equal(goal.total,3);assert.equal(goal.done,1);assert.equal(goal.manualPercent,37);
    const check=f.document.querySelector('input[aria-label="Выполнено: Связанная задача"]');assert.ok(check);check.checked=true;change(f,check);
    goal=linked(f).goals.find(item=>item.id==='combined-goal');assert.equal(goal.done,2);assert.equal(goal.total,3);assert.equal(f.state().yearGoals[0].progress,37);
    const summary=report(f);assert.equal(summary.goals[0].linkedDone,2);assert.equal(summary.goals[0].linkedTotal,3);assert.equal(summary.goals[0].manualPercent,37);assert.equal(summary.tasks.source,'current');assert.equal(summary.income.totalCents,12345);
    const before=f.state(),picker=element(f,'plannerWorkloadWeek');picker.value='2026-11-30';change(f,picker);
    assert.equal(report(f,'2026-11-30').tasks.source,'history');assert.equal(report(f,'2026-11-30').tasks.done,1);assert.equal(report(f,'2026-11-30').goals[0].manualPercent,37);
    assert.match(element(f,'plannerWorkloadGoals').textContent,/По связанным записям: 2 из 3/);assert.deepEqual(f.state(),before);assert.deepEqual(financeAndStudents(f),financial);validate(f);
  }finally{f.close();}
});

test('actual minutes are saved only on one weekly occurrence and editor copy clears fact while preserving lesson identity',async()=>{
  const f=await createApp();try{
    seed(f);const financial=financeAndStudents(f);f.window.openPlannerScheduleEntry('combined-series@2026-12-14');let form=element(f,'plannerScheduleForm');
    assert.equal(form.elements.actualMinutes.disabled,false);assert.equal(form.elements.actualMinutes.value,'');form.elements.actualMinutes.value='65';form.elements.status.value='done';submit(f,form);
    assert.equal(f.state().scheduleEntries[0].actualMinutes,55);assert.equal(f.state().scheduleEntries[0].exceptions['2026-12-14'].actualMinutes,65);
    assert.equal(f.run('scheduleCurrentEntry("combined-series@2026-12-21").actualMinutes'),null);
    f.window.openPlannerScheduleEntry('combined-series@2026-12-14');form=element(f,'plannerScheduleForm');click(f,'#plannerScheduleCopy');
    assert.equal(form.elements.actualMinutes.disabled,true);assert.equal(form.elements.actualMinutes.value,'');form.elements.date.value='2026-12-15';submit(f,form);
    const copy=f.state().scheduleEntries.find(item=>item.id!=='combined-series');assert.ok(copy);assert.equal(copy.actualMinutes,null);assert.equal(copy.recurrence,'none');assert.equal(copy.status,'scheduled');assert.equal(copy.studentId,'combined-student');assert.equal(copy.activityType,'lesson');
    assert.equal(report(f,'2026-12-14').explicitWorkMinutes,65);assert.equal(report(f,'2026-12-21').explicitWorkMinutes,0);
    const before=f.state();f.run('renderPlannerWorkload(true);renderAll();getGoalLinksSummary();');assert.deepEqual(f.state(),before);assert.deepEqual(financeAndStudents(f),financial);validate(f);
  }finally{f.close();}
});

test('seasonal and week-specific limits save separately and overload never edits or cancels schedule records',async()=>{
  const f=await createApp();try{
    seed(f);const beforeEvents=f.state().scheduleEntries,financial=financeAndStudents(f),picker=element(f,'plannerWorkloadWeek');
    picker.value='2027-06-09';change(f,picker);assert.equal(picker.value,'2027-06-07');assert.equal(report(f,'2027-06-07').limit.source,'summer');
    const form=element(f,'plannerWorkloadLimits'),old=f.state().settings.workload;form.elements.regularHours.focus();form.elements.regularHours.value='40';form.elements.summerHours.value='10';form.elements.override.value='0,5';assert.deepEqual(f.state().settings.workload,old);submit(f,form);
    assert.deepEqual(f.state().settings.workload,{regularHours:40,summerHours:10,overrides:{'2026-12-14':30,'2027-06-07':.5},extension:{preserved:true}});
    assert.equal(report(f,'2027-06-07').overPlan,true);assert.equal(report(f,'2027-06-07').limit.source,'override');assert.equal(element(f,'plannerWorkloadWarning').hidden,false);assert.match(element(f,'plannerWorkloadWarning').textContent,/автоматической отмены нет/);
    click(f,'#plannerWorkloadSeasonal');assert.equal(f.state().settings.workload.overrides['2027-06-07'],.5);submit(f,form);
    assert.equal(Object.hasOwn(f.state().settings.workload.overrides,'2027-06-07'),false);assert.equal(f.state().settings.workload.overrides['2026-12-14'],30);assert.equal(report(f,'2027-06-07').limit.hours,10);
    picker.value='2027-09-06';change(f,picker);assert.equal(report(f,'2027-09-06').limit.source,'regular');assert.equal(report(f,'2027-09-06').limit.hours,40);
    assert.deepEqual(f.state().scheduleEntries,beforeEvents);assert.deepEqual(financeAndStudents(f),financial);validate(f);
  }finally{f.close();}
});

test('full backup and separate account caches retain goal joins, fact exceptions and limits with financial/student records unchanged',async()=>{
  const f=await createApp();try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('qa-combined-goals-a');seed(f);join(f,{task:'Связанная задача'});
    f.window.openPlannerScheduleEntry('combined-series@2026-12-14');const event=element(f,'plannerScheduleForm');event.elements.actualMinutes.value='45';submit(f,event);
    const financial=financeAndStudents(f),saved=f.state(),backup=JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved});
    await P.switchAccount('qa-combined-goals-b');assert.equal(f.state().goalLinks,undefined);assert.equal(f.state().settings.workload,undefined);assert.equal(await P.importText(backup),true);
    assert.deepEqual(f.state().goalLinks,saved.goalLinks);assert.deepEqual(f.state().scheduleEntries,saved.scheduleEntries);assert.deepEqual(f.state().settings.workload,saved.settings.workload);assert.deepEqual(financeAndStudents(f),financial);
    f.run('scheduleNavigate("2026-12-07");PlannerSpaces.open("work","plannerWorkloadHost");renderPlannerWorkload(true)');const limits=element(f,'plannerWorkloadLimits');
    limits.closest('details').open=true;await new Promise(resolve=>setTimeout(resolve,0));
    assert.equal(limits.closest('.planner-space-pane').hidden,false);limits.elements.regularHours.focus();assert.equal(f.document.activeElement,limits.elements.regularHours);
    limits.elements.regularHours.value='41';submit(f,limits);assert.equal(element(f,'plannerWorkloadError').textContent,'Лимиты сохранены.');assert.equal(f.state().settings.workload.regularHours,41);
    await P.switchAccount('qa-combined-goals-a');assert.equal(P.hasConflict(),false);assert.equal(f.state().settings.workload.regularHours,45);assert.deepEqual(f.state().goalLinks,saved.goalLinks);assert.deepEqual(f.state().scheduleEntries,saved.scheduleEntries);assert.equal(f.state().yearGoals[0].progress,37);assert.deepEqual(financeAndStudents(f),financial);
    const cached=JSON.parse(f.window.localStorage.getItem('magic-planner:v5:state:account:qa-combined-goals-a'));assert.deepEqual(cached.state.goalLinks,saved.goalLinks);assert.deepEqual(cached.state.scheduleEntries,saved.scheduleEntries);
    await P.switchAccount('qa-combined-goals-b');assert.equal(P.hasConflict(),false);assert.equal(f.state().settings.workload.regularHours,41);assert.deepEqual(financeAndStudents(f),financial);assert.equal(f.state().scheduleEntries[0].exceptions['2026-12-14'].actualMinutes,45);validate(f);
  }finally{f.close();}
});
