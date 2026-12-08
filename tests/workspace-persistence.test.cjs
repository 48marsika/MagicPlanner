const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));

test('changing account scope invalidates an unsaved monthly priority draft',async()=>{
  const f=await createApp();
  try{
    await f.window.MagicPlannerPersistence.switchAccount('alice');
    f.run(`cabinetPeriod='2026-12';openPlannerView('overview');`);
    click(f,'[data-priority-edit="0"]');
    const form=f.document.getElementById('monthPriorityForm');form.elements.title.value='Личный черновик Алисы';
    await f.window.MagicPlannerPersistence.switchAccount('bob');
    assert.equal(f.document.getElementById('monthPriorityDialog').open,false,'a draft from the prior account must close');
    submit(f,form);
    assert.equal(f.state().monthPriorities?.['2026-12']?.[0]?.title||'','','a stale draft must not be stored in a different account');
  }finally{f.close();}
});

test('changing account scope invalidates a new important date before it is stored',async()=>{
  const f=await createApp();
  try{
    await f.window.MagicPlannerPersistence.switchAccount('alice');
    f.run(`cabinetPeriod='2026-12';openPlannerView('month');`);
    click(f,'[data-month-event-add]');
    const form=f.document.getElementById('workspaceEventForm');form.elements.title.value='Личная встреча Алисы';form.elements.date.value='2026-12-15';
    await f.window.MagicPlannerPersistence.switchAccount('bob');
    assert.equal(f.document.getElementById('workspaceEventDialog').open,false);
    submit(f,form);
    assert.equal((f.state().monthEvents||[]).length,0);
  }finally{f.close();}
});

test('latest selected priority image wins even when earlier decoding finishes last',async()=>{
  const f=await createApp();
  try{
    f.run(`cabinetPeriod='2026-12';openPlannerView('overview');window.priorityResolvers=[];workspacePriorityImage=()=>new Promise(resolve=>window.priorityResolvers.push(resolve));`);
    click(f,'[data-priority-edit="0"]');
    const input=f.document.getElementById('monthPriorityForm').elements.picture;
    Object.defineProperty(input,'files',{configurable:true,value:[{name:'first.jpg'}]});change(f,input);
    Object.defineProperty(input,'files',{configurable:true,value:[{name:'second.jpg'}]});change(f,input);
    f.window.priorityResolvers[1]('data:image/jpeg;base64,Yg==');await tick();
    f.window.priorityResolvers[0]('data:image/jpeg;base64,YQ==');await tick();
    assert.equal(f.document.getElementById('monthPriorityPreview').getAttribute('src'),'data:image/jpeg;base64,Yg==');
  }finally{f.close();}
});

test('an earlier image completion does not unlock saving while the latest image is pending',async()=>{
  const f=await createApp();
  try{
    f.run(`cabinetPeriod='2026-12';openPlannerView('overview');window.priorityResolvers=[];workspacePriorityImage=()=>new Promise(resolve=>window.priorityResolvers.push(resolve));`);
    click(f,'[data-priority-edit="0"]');const form=f.document.getElementById('monthPriorityForm'),input=form.elements.picture;
    Object.defineProperty(input,'files',{configurable:true,value:[{name:'first.jpg'}]});change(f,input);
    Object.defineProperty(input,'files',{configurable:true,value:[{name:'second.jpg'}]});change(f,input);
    f.window.priorityResolvers[0]('data:image/jpeg;base64,YQ==');await tick();
    assert.equal(form.querySelector('[type=submit]').disabled,true);
    submit(f,form);assert.equal(f.state().monthPriorities?.['2026-12']?.[0],undefined);
    f.window.priorityResolvers[1]('data:image/jpeg;base64,Yg==');await tick();
  }finally{f.close();}
});

test('calendar retains a weekly task after moving it to a date in the following week',async()=>{
  const f=await createApp();
  try{
    f.run(`cabinetPeriod='2026-12';state.weekStart='2026-12-07';state.week[days[0]][0]={text:'Подготовить встречу',done:false};moveWeekTask({start:state.weekStart,day:days[0],task:state.week[days[0]][0]},'2026-12-15');openPlannerView('month');`);
    assert.equal(f.state().scheduledWeekTasks[0].task.text,'Подготовить встречу');
    assert.match(f.document.getElementById('workspaceMonthEvents').textContent,/Подготовить встречу/);
    assert.match(f.document.querySelector('[data-calendar-date="2026-12-15"]').textContent,/1 задач/);
  }finally{f.close();}
});

test('reordered imported weekday keys keep the correct calendar dates',async()=>{
  const f=await createApp();
  try{
    const result=f.run(`PlannerWorkspaceCore.monthTasks({weekStart:'2026-12-07',week:{'Вторник':[{text:'Во вторник',done:false}],'Понедельник':[{text:'В понедельник',done:false}]}},'2026-12')`);
    assert.equal(result.find(task=>task.title==='Во вторник').date,'2026-12-08');
    assert.equal(result.find(task=>task.title==='В понедельник').date,'2026-12-07');
  }finally{f.close();}
});
test('a plant photo finishing after account switch cannot create the old account draft in the new account',async()=>{
  const f=await createApp();
  try{
    await f.window.MagicPlannerPersistence.switchAccount('alice');
    f.run(`window.imageResolvers=[];resizeImage=()=>new Promise(resolve=>window.imageResolvers.push(resolve));openPlantDialog();`);
    f.document.getElementById('plantField-name').value='Личное растение Алисы';
    Object.defineProperty(f.document.getElementById('plantPhoto'),'files',{configurable:true,value:[{name:'alice.jpg'}]});submit(f,f.document.getElementById('plantForm'));
    await f.window.MagicPlannerPersistence.switchAccount('bob');
    f.window.imageResolvers[0]('data:image/jpeg;base64,YQ==');await tick();
    assert.equal(f.state().houseplants.some(plant=>plant.name==='Личное растение Алисы'),false);
    assert.equal(f.document.getElementById('plantDialog').open,false);
  }finally{f.close();}
});
test('background image requests use the latest selection and stop when account scope changes',async()=>{
  const f=await createApp();
  try{
    await f.window.MagicPlannerPersistence.switchAccount('alice');
    f.run(`window.imageResolvers=[];resizeImage=()=>new Promise(resolve=>window.imageResolvers.push(resolve));`);
    const input=f.document.getElementById('bgUpload');
    Object.defineProperty(input,'files',{configurable:true,value:[{name:'first.jpg'}]});change(f,input);
    Object.defineProperty(input,'files',{configurable:true,value:[{name:'second.jpg'}]});change(f,input);
    f.window.imageResolvers[1]('data:image/jpeg;base64,Yg==');await tick();f.window.imageResolvers[0]('data:image/jpeg;base64,YQ==');await tick();
    assert.equal(f.state().settings.customBg,'data:image/jpeg;base64,Yg==');
    Object.defineProperty(input,'files',{configurable:true,value:[{name:'private.jpg'}]});change(f,input);
    await f.window.MagicPlannerPersistence.switchAccount('bob');f.window.imageResolvers[2]('data:image/jpeg;base64,Yw==');await tick();
    assert.equal(f.state().settings.customBg,'');
  }finally{f.close();}
});
test('a backup file finishing its read after account switch is not imported into the new account',async()=>{
  const f=await createApp();
  try{
    await f.window.MagicPlannerPersistence.switchAccount('alice');const backup=f.state();backup.yearGoals=[{id:'private',text:'Цель Алисы'}];
    const input=f.document.getElementById('importFile');let resolveText;
    Object.defineProperty(input,'files',{configurable:true,value:[{size:1024,text:()=>new Promise(resolve=>{resolveText=resolve})}]});change(f,input);
    await f.window.MagicPlannerPersistence.switchAccount('bob');resolveText(JSON.stringify(backup));await tick();
    assert.equal(f.state().yearGoals.length,0);
  }finally{f.close();}
});
