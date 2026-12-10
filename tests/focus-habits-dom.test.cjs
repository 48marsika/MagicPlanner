const test=require('node:test');const assert=require('node:assert/strict');const {createApp,click,change,submit}=require('./app-fixture.cjs');
const tick=()=>new Promise(r=>setTimeout(r,0));
test('monthly habit matrix reads the same checks, keeps other months and edits names without copies',async()=>{
 const f=await createApp();try{
  f.run(`state.habits=[{name:'Habit proof',checks:{'2024-02-29':true,'2024-03-01':true},extension:'keep'}];renderAll();`);
  const before=f.state(),picker=f.document.getElementById('plannerHabitsMonthPicker');picker.value='2024-02';change(f,picker);assert.deepEqual(f.state(),before);
  assert.equal(f.document.querySelectorAll('#plannerHabitsMonthHead th').length,31);assert.match(f.document.querySelector('.month-habit-readiness').textContent,/1 \/ 29/);
  const box=f.document.querySelector('[data-habit-date="2024-02-29"]');assert.equal(box.checked,true);box.focus();box.checked=false;change(f,box);assert.equal(f.state().habits[0].checks['2024-03-01'],true);assert.equal(f.state().habits[0].checks['2024-02-29'],false);assert.equal(f.document.activeElement.dataset.habitDate,'2024-02-29');
  const name=f.document.querySelector('[data-month-habit-name]');name.value='Renamed proof';change(f,name);assert.equal(f.state().habits.length,1);assert.equal(f.state().habits[0].extension,'keep');assert.equal(f.state().habits[0].name,'Renamed proof');
  click(f,'#plannerHabitsMonthAdd');assert.equal(f.state().habits.length,2);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});
test('dirty habit drafts and stale controls cannot leak data across accounts',async()=>{
 const f=await createApp();try{
  await f.window.MagicPlannerPersistence.switchAccount('habit-a');f.run(`state.habits=[{name:'Private A',checks:{}}];save();renderAll();`);
  const old=f.document.querySelector('[data-month-habit-name]');old.focus();old.value='A draft';old.dispatchEvent(new f.window.Event('input',{bubbles:true}));
  const oldCheck=f.document.querySelector('[data-habit-date]');await f.window.MagicPlannerPersistence.switchAccount('habit-b');await tick();
  assert.equal(f.document.querySelector('#plannerHabitsMonthRows').textContent.includes('Private A'),false);assert.equal(f.document.querySelector('#plannerHabitsMonthRows input[data-month-habit-name]')?.value?.includes('A draft')||false,false);
  const before=f.state();oldCheck.checked=true;change(f,oldCheck);assert.deepEqual(f.state(),before);
 }finally{f.close();}
});
test('weekly focus preserves other weeks and refuses a changed draft target',async()=>{
 const f=await createApp();try{
  const week=f.window.PlannerFocusHabitsCore.dateInfo().week,form=f.document.getElementById('plannerWeekFocusForm');
  const before=f.state();submit(f,form);assert.deepEqual(f.state(),before,'empty unchanged focus is a no-op');
  form.elements.focus.value='Current priority';submit(f,form);assert.equal(f.state().weeklyFocus[week],'Current priority');
  form.elements.focus.focus();form.elements.focus.value='Old draft';f.run(`state.weeklyFocus[${JSON.stringify(week)}]='Newer remote value';state.weeklyFocus['2025-12-01']='Previous week';`);submit(f,form);
  assert.equal(f.state().weeklyFocus[week],'Newer remote value');assert.equal(f.state().weeklyFocus['2025-12-01'],'Previous week');assert.match(f.document.getElementById('plannerWeekFocusMessage').textContent,/измени/);
 }finally{f.close();}
});
test('focus timer starts, pauses, rings once, resets and keeps runtime separate from synchronized records',async()=>{
 const f=await createApp();try{
  let tones=0;f.window.AudioContext=class{currentTime=0;destination={};resume(){return Promise.resolve()}close(){return Promise.resolve()}createOscillator(){return {type:'',frequency:{setValueAtTime(){tones++}},connect(){},start(){},stop(){}}}createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}};
  const form=f.document.getElementById('plannerFocusSettings');form.elements.minutes.value='1';form.elements.sound.value='soft';form.elements.volume.value='30';submit(f,form);assert.deepEqual(f.state().settings.focusTimer,{minutes:1,sound:'soft',volume:30});
  const before=f.state();click(f,'#plannerFocusStart');const key='magic-planner:focus:v1:'+f.window.MagicPlannerPersistence.getScope(),runtime=JSON.parse(f.window.sessionStorage.getItem(key));assert.equal(runtime.running,true);assert.deepEqual(f.state(),before,'timer runtime is device/session state');
  click(f,'#plannerFocusStart');assert.equal(JSON.parse(f.window.sessionStorage.getItem(key)).running,false);assert.match(f.document.getElementById('plannerFocusStatus').textContent,/паузе/);click(f,'#plannerFocusStart');const resumed=JSON.parse(f.window.sessionStorage.getItem(key));
  f.window.PlannerFocusHabits.tick(resumed.deadline+1);assert.equal(tones,2);f.window.PlannerFocusHabits.tick(resumed.deadline+2);assert.equal(tones,2);assert.equal(f.document.getElementById('plannerFocusCountdown').textContent,'00:00');
  click(f,'#plannerFocusReset');assert.equal(f.document.getElementById('plannerFocusCountdown').textContent,'01:00');assert.deepEqual(f.state(),before);
  click(f,'#plannerFocusStart');await f.window.MagicPlannerPersistence.switchAccount('timer-b');await tick();const count=tones;f.window.PlannerFocusHabits.tick(Date.now()+9999999);assert.equal(tones,count);assert.equal(f.document.getElementById('plannerFocusCountdown').textContent,'25:00');
 }finally{f.close();}
});
