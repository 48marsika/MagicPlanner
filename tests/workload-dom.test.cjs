const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const clone=value=>JSON.parse(JSON.stringify(value));
const element=(f,id)=>f.document.getElementById(id);
const event=(extra={})=>({id:'workload-event',title:'Проверочная запись',date:'2026-12-07',startMinute:600,durationMinutes:60,notes:'',status:'scheduled',kind:'personal',activityType:'work',color:'blue',recurrence:'none',revision:0,...extra});
function seed(f,entries=[event()],week='2026-12-07'){f.run('state.scheduleEntries='+JSON.stringify(entries)+';scheduleNavigate('+JSON.stringify(week)+');renderAll()');}
function editor(f,id='workload-event'){f.window.openPlannerScheduleEntry(id);return element(f,'plannerScheduleForm');}
function result(f,week='2026-12-07'){return JSON.parse(f.run('JSON.stringify(PlannerWorkloadCore.summary(state,'+JSON.stringify(week)+'))'));}

test('workload mounts once in Work with pure defaults, unknown actual/income labels and stable read-only renders',async()=>{
  const f=await createApp();try{
    const before=f.state();f.run('initPlannerWorkload();renderPlannerWorkload();renderAll();renderAll()');assert.deepEqual(f.state(),before);assert.equal(f.document.querySelectorAll('#plannerWorkloadHost').length,1);assert.equal(element(f,'work').contains(element(f,'plannerWorkloadHost')),true);assert.equal(element(f,'plannerWorkloadLimits').elements.regularHours.value,'45');assert.equal(element(f,'plannerWorkloadLimits').elements.summerHours.value,'20');assert.equal(element(f,'plannerWorkloadActual').textContent,'Не записано');assert.match(element(f,'plannerWorkloadIncome').textContent,/Нет записей о поступлениях с датами/);assert.doesNotMatch(element(f,'plannerWorkloadIncome').textContent,/0 ₽/);
    const row=element(f,'plannerWorkloadRows').firstElementChild;f.run('renderAll();renderAll()');assert.equal(element(f,'plannerWorkloadRows').firstElementChild,row);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('limits save only on explicit submit, preserve other weeks, support seasonal reset and reject invalid values',async()=>{
  const f=await createApp();try{
    seed(f);f.run('state.settings.workload={regularHours:45,summerHours:20,overrides:{"2026-12-14":30},extension:{kept:true}};renderPlannerWorkload(true)');
    const form=element(f,'plannerWorkloadLimits');form.elements.regularHours.focus();form.elements.regularHours.value='44,5';form.elements.summerHours.value='18';form.elements.override.value='0,5';const before=clone(f.state().settings.workload);assert.deepEqual(f.state().settings.workload,before);submit(f,form);
    assert.deepEqual(f.state().settings.workload,{regularHours:44.5,summerHours:18,overrides:{'2026-12-14':30,'2026-12-07':.5},extension:{kept:true}});assert.equal(element(f,'plannerWorkloadWarning').hidden,false);assert.equal(f.state().scheduleEntries[0].status,'scheduled');
    const saved=clone(f.state().settings.workload);form.elements.regularHours.value='169';submit(f,form);assert.deepEqual(f.state().settings.workload,saved);assert.match(element(f,'plannerWorkloadError').textContent,/168/);form.elements.regularHours.value='44,5';click(f,'#plannerWorkloadSeasonal');assert.deepEqual(f.state().settings.workload,saved);submit(f,form);assert.equal(Object.hasOwn(f.state().settings.workload.overrides,'2026-12-07'),false);assert.equal(f.state().settings.workload.overrides['2026-12-14'],30);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('the week picker normalizes Mondays and stays in step with schedule navigation without writing user data',async()=>{
  const f=await createApp();try{
    seed(f);const before=f.state(),picker=element(f,'plannerWorkloadWeek');picker.value='2027-06-09';change(f,picker);assert.equal(picker.value,'2027-06-07');assert.equal(element(f,'plannerScheduleDate').value,'2027-06-07');assert.match(element(f,'plannerWorkloadLimit').textContent,/20 ч.*летний/);click(f,'#plannerScheduleNext');assert.equal(picker.value,'2027-06-14');assert.deepEqual(f.state(),before);
    picker.value='2027-09-08';change(f,picker);assert.equal(picker.value,'2027-09-06');assert.match(element(f,'plannerWorkloadLimit').textContent,/45 ч.*обычный/);assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('event editor records explicit work/rest time and the report separates entered actual from done-duration estimates',async()=>{
  const f=await createApp();try{
    seed(f,[event(),event({id:'estimated',date:'2026-12-08',kind:'work',activityType:null,status:'done',durationMinutes:50}),event({id:'rest',date:'2026-12-09',activityType:'rest',durationMinutes:30,status:'done'})]);
    const form=editor(f);form.elements.actualMinutes.value='75';form.elements.activityType.value='work';form.elements.status.value='done';submit(f,form);
    const report=result(f);assert.equal(report.explicitWorkMinutes,75);assert.equal(report.estimatedWorkMinutes,50);assert.equal(report.groups.rest.estimatedMinutes,30);assert.match(element(f,'plannerWorkloadActualNote').textContent,/Введено: 1,25 ч/);assert.match(element(f,'plannerWorkloadActualNote').textContent,/оценка: 0,83 ч/);
    const before=clone(report);element(f,'plannerScheduleKindFilter').value='personal';change(f,element(f,'plannerScheduleKindFilter'));assert.deepEqual(result(f),before);assert.match(element(f,'plannerWorkloadHost').textContent,/независимо от фильтров/);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('weekly creation clears actual, series actual is disabled, occurrence facts remain local and copy clears them',async()=>{
  const f=await createApp();try{
    f.run('scheduleNavigate("2026-12-07");openPlannerScheduleEntry(null,"2026-12-07",600)');let form=element(f,'plannerScheduleForm');form.elements.title.value='Повторяемая работа';form.elements.activityType.value='work';form.elements.actualMinutes.value='55';form.elements.recurrence.value='weekly';change(f,form.elements.recurrence);assert.equal(form.elements.actualMinutes.disabled,true);submit(f,form);
    let record=f.state().scheduleEntries[0];assert.equal(record.actualMinutes,null);const id=record.id;form=editor(f,id+'@2026-12-14');assert.equal(form.elements.actualMinutes.disabled,false);form.elements.actualMinutes.value='45';form.elements.editScope.value='series';change(f,form.elements.editScope);assert.equal(form.elements.actualMinutes.disabled,true);form.elements.editScope.value='occurrence';change(f,form.elements.editScope);assert.equal(form.elements.actualMinutes.value,'45');submit(f,form);assert.equal(f.state().scheduleEntries[0].exceptions['2026-12-14'].actualMinutes,45);assert.equal(f.run('scheduleCurrentEntry('+JSON.stringify(id+'@2026-12-21')+').actualMinutes'),null);
    form=editor(f,id+'@2026-12-14');click(f,'#plannerScheduleCopy');assert.equal(form.elements.actualMinutes.disabled,true);assert.equal(form.elements.actualMinutes.value,'');form.elements.date.value='2026-12-15';submit(f,form);record=f.state().scheduleEntries[1];assert.equal(record.actualMinutes,null);assert.equal(record.activityType,'work');assert.equal(record.recurrence,'none');assert.equal(f.state().scheduleEntries[0].exceptions['2026-12-14'].actualMinutes,45);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('stale limit/editor drafts and a queued old week picker cannot write across account replacement',async()=>{
  const f=await createApp();try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('workload-a');seed(f);const form=element(f,'plannerWorkloadLimits');form.elements.regularHours.focus();form.elements.regularHours.value='35';f.run('state.settings.workload={regularHours:40,summerHours:18,overrides:{}}');submit(f,form);assert.equal(f.state().settings.workload.regularHours,40);assert.match(element(f,'plannerWorkloadError').textContent,/изменились/);
    const entry=editor(f);entry.elements.actualMinutes.value='90';const picker=element(f,'plannerWorkloadWeek');picker.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));await P.switchAccount('workload-b');const before=clone(f.state());submit(f,form);assert.deepEqual(f.state(),before);assert.equal(element(f,'plannerScheduleEditorDialog').open,false);assert.throws(()=>f.window.scheduleWorkloadEditorRead(entry),/изменились/);picker.value='2026-12-07';change(f,picker);assert.deepEqual(f.state(),before);assert.match(element(f,'plannerWorkloadError').textContent,/Аккаунт изменился/);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('weekly review uses the selected archived task snapshot, dated coupon records only and current goal progress',async()=>{
  const f=await createApp();try{
    seed(f,[]);f.run('state.weekStart="2026-12-14";state.weekHistory=[{start:"2026-12-07",tasks:{"Понедельник":[{id:"old-one",text:"Готовая задача",done:true},{id:"old-two",text:"Не завершена",done:false}]}}];state.scheduledWeekTasks=[{date:"2026-12-09",task:{id:"queued",text:"Назначенная переносом",done:false}}];state.yearGoals=[{id:"workload-goal",text:"Текущая цель",progress:40}];state.salaryMonths["2026-12"]={sources:[{id:"salary-test",name:"Месячный доход",amountCents:999999}]};state.ofzYears={"2026":{holdings:[{id:"test-bond",code:"TEST-COUPON",quantity:1,couponCents:12345,months:[11],received:{"11":{date:"2026-12-08",amountCents:12345}}},{id:"test-bond",code:"TEST-COUPON",quantity:1,couponCents:12345,months:[11],received:{"11":{date:"2026-12-08",amountCents:12345}}}]}};renderAll()');
    const before=f.state();assert.match(element(f,'plannerWorkloadTasks').textContent,/Выполнено задач: 1 из 3/);assert.match(element(f,'plannerWorkloadTasks').textContent,/сохранённому снимку/);assert.match(element(f,'plannerWorkloadTasks').textContent,/очереди переноса.*1/);assert.match(element(f,'plannerWorkloadIncome').textContent,/123,45 ₽/);assert.match(element(f,'plannerWorkloadIncome').textContent,/не зарплата/);assert.doesNotMatch(element(f,'plannerWorkloadIncome').textContent,/9.?999,99/);assert.match(element(f,'plannerWorkloadGoals').textContent,/Вручную: 40%/);assert.match(element(f,'plannerWorkloadGoals').textContent,/не изменение/);f.run('renderPlannerWorkload();renderAll()');assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
