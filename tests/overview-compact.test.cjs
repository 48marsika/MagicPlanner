const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const source=fs.readFileSync(path.join(__dirname,'..','overview-compact.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'..','overview-compact.css'),'utf8');
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function app(){const f=await createApp();if(!f.window.initPlannerOverviewCompact)f.run(source);if(!f.window.initPlannerFocusHabits)f.run(fs.readFileSync(path.join(__dirname,'..','focus-habits.js'),'utf8'));f.run('initPlannerFocusHabits();initPlannerOverviewCompact();PlannerOverviewCompact.render()');await pause();return f;}
const get=(f,id)=>f.document.getElementById(id);
const cards=f=>[...get(f,'cabinetBlocks').querySelectorAll('[data-cabinet-block]')];
const readonlyInputs=f=>get(f,'cabinetBlocks').querySelectorAll('[data-cabinet-block] input[type="checkbox"]');
function seed(f){f.run(`state.cabinetLayout={version:30,order:['moment','today','nextEvent','countdown','monthlyGoals','priorities','yearGoals','development','savings','habits','helper'],hidden:['monthlyGoals','helper']};
  state.settings.overviewWidgets={titles:{today:'План дня',moment:'Сейчас',yearGoals:'Мои цели'},countdown:{title:'Пробная дата',date:'2027-01-15'}};
  state.yearGoals=[{id:'compact-goal',text:'Проверочная цель',progress:40}];
  state.weekStart=todayWeekContext().currentStart;state.week[todayWeekContext().day]=[{id:'compact-task',text:'Задача для обзора',done:false}];
  state.habits=[{name:'Привычка для обзора',checks:{}}];
  state.scheduledWeekTasks=[{id:'compact-pending',date:localPlannerDate(),task:{id:'compact-pending-task',text:'Назначенная задача',done:false}}];
  state.monthPriorities={...state.monthPriorities,[cabinetPeriod]:[{id:'compact-priority',title:'Сохранённый приоритет',image:''},{id:'compact-priority-two',title:'',image:''},{id:'compact-priority-three',title:'',image:''},{id:'compact-priority-four',title:'',image:''}]};
  save();renderAll();`);}

test('exact overview regions keep the same native cards and preserve saved layout, visibility and four priorities',async()=>{
  const f=await app();try{
    seed(f);await pause();const before=f.state(),sources=new Map(cards(f).map(node=>[node.dataset.cabinetBlock,node])),revision=f.window.MagicPlannerPersistence.getRecord().revision,clock=get(f,'plannerClock');
    f.run('initPlannerOverviewCompact();PlannerOverviewCompact.render();renderAll();renderMonthPriorities();');await pause();
    assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);for(const node of cards(f))assert.equal(sources.get(node.dataset.cabinetBlock),node);
    assert.equal(get(f,'plannerClock'),clock);assert.equal(f.document.querySelector('[data-cabinet-block="monthlyGoals"]').hidden,true);assert.equal(f.document.querySelector('[data-cabinet-block="helper"]').hidden,true);
    assert.equal(f.document.querySelector('[data-cabinet-block="today"] h2').textContent,'План дня');assert.equal(f.document.querySelector('[data-cabinet-block="moment"] h2').textContent,'Сейчас');
    assert.equal(get(f,'monthPriorityGrid').children.length,4);assert.equal(get(f,'monthPriorityGrid').querySelectorAll('[data-priority-edit]').length,4);assert.equal(get(f,'monthPriorityGrid').querySelectorAll('.is-empty').length,3);
    assert.match(get(f,'monthPriorityGrid').textContent,/Сохранённый приоритет/);assert.match(css,/month-priority-placeholder\s*\{ display:none!important/);
    for(const [key,parent]of [['priorities','plannerOverviewPriorities'],['moment','plannerOverviewTime'],['today','plannerOverviewToday'],['yearGoals','plannerOverviewGoals'],['savings','plannerOverviewSavings'],['helper','plannerOverviewHelper']])assert.equal(sources.get(key).parentElement.id,parent);
    for(const [id,parent]of [['plannerFocusTimer','plannerOverviewTimer'],['plannerWeekFocus','plannerOverviewWeekFocus'],['plannerHabitsMonth','plannerOverviewHabits']])assert.equal(get(f,id).parentElement.id,parent);
    assert.deepEqual([...get(f,'plannerOverviewGrid').children].map(node=>node.id),['plannerOverviewMain','plannerOverviewSide','plannerOverviewHabits']);
    assert.deepEqual([...get(f,'plannerOverviewMain').children].map(node=>node.id),['plannerOverviewPriorities','plannerOverviewWorkspace']);assert.deepEqual([...get(f,'plannerOverviewWorkspace').children].map(node=>node.id),['plannerOverviewToday','plannerOverviewFocusPair']);
    assert.deepEqual([...get(f,'plannerOverviewFocusPair').children].map(node=>node.id),['plannerOverviewWeekFocus','plannerOverviewTimer']);assert.deepEqual([...get(f,'plannerOverviewSide').children].map(node=>node.id),['plannerOverviewCalendarSlot','plannerOverviewSideBody']);
    assert.deepEqual([...get(f,'plannerOverviewSideBody').children].map(node=>node.id),['plannerOverviewTools','plannerOverviewGoals','plannerOverviewSavings']);
    assert.deepEqual([...get(f,'plannerOverviewTools').children].map(node=>node.id),['plannerOverviewHelper','plannerOverviewTime']);
    assert.match(css,/#plannerOverviewGrid\s*\{ display:grid;grid-template-columns:minmax\(0,1fr\) clamp\(200px,24%,300px\) clamp\(300px,30%,420px\);grid-template-areas:"priorities priorities calendar" "today week tools" "today timer goals" "today savings savings" "habits habits habits";align-items:stretch;gap:10px/);
    assert.match(css,/#plannerOverviewMain,#plannerOverviewSide,#plannerOverviewWorkspace,#plannerOverviewFocusPair,#plannerOverviewSideBody\s*\{ display:contents/);assert.match(css,/month-priority-grid[^}]*flex:1;[^}]*align-items:stretch/);
    assert.ok(sources.get('priorities').matches('#plannerOverviewPriorities > [data-cabinet-block="priorities"]'));assert.match(css,/#plannerOverviewPriorities > \[data-cabinet-block="priorities"\]\s*\{ display:flex;flex-direction:column;flex:1;min-height:0/);
    assert.match(css,/@media\(max-width:1100px\)[^\n]*grid-template-areas:"priorities calendar" "today tools" "today week" "today timer" "goals savings" "habits habits"/);assert.match(css,/body\[data-device="tablet"\] #plannerOverviewGrid[^}]*grid-template-columns:minmax\(0,1.3fr\) minmax\(240px,1fr\)/);
    assert.match(css,/@media\(max-width:600px\)[^\n]*grid-template-areas:"priorities" "calendar" "tools" "today" "week" "timer" "goals" "savings" "habits"/);assert.match(css,/#plannerOverviewCalendar\s*\{ padding:10px/);assert.match(css,/overview-month-calendar time[^}]*width:22px;height:22px/);
    assert.equal(sources.get('nextEvent').hidden,true);assert.equal(sources.get('habits').hidden,true);for(const key of ['nextEvent','countdown','monthlyGoals','development','habits'])assert.ok(sources.get(key).closest('#plannerOverviewSecondarySources'));
    assert.ok(f.document.querySelector('[data-cabinet-block="today"]').classList.contains('overview-compact-main'));
    assert.equal(f.document.querySelectorAll('#plannerClock').length,1);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('overview previews are read-only while explicit quick-task and priority editor still use their source records',async()=>{
  const f=await app();try{
    seed(f);await pause();assert.equal(readonlyInputs(f).length,0);assert.ok(get(f,'cabinetBlocks').querySelectorAll('.overview-readonly-check').length>=2);
    const form=get(f,'plannerQuickTask');form.elements.task.focus();form.elements.task.value='Быстрая задача из обзора';submit(f,form);await pause();
    const all=[...Object.values(f.state().week).flat(),...f.state().scheduledWeekTasks.map(item=>item.task)];assert.equal(all.filter(task=>task.text==='Быстрая задача из обзора').length,1);
    click(f,'#monthPriorityGrid [data-priority-edit="1"]');const priority=get(f,'monthPriorityForm');priority.elements.title.value='Добавленный приоритет';submit(f,priority);await pause();
    assert.equal(Object.values(f.state().monthPriorities).flat().filter(item=>item.title==='Добавленный приоритет').length,1);assert.equal(get(f,'monthPriorityGrid').children.length,4);
    assert.equal(readonlyInputs(f).length,0);assert.equal(f.state().habits[0].checks&&Object.keys(f.state().habits[0].checks).length,0);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('helper stays in a floating window while other overview links navigate to their canonical sections',async()=>{
  const f=await app();try{
    const calls=[];f.window.PlannerSpaces={open:(section,target)=>calls.push({section,target})};f.window.PlannerFinanceWorkspace={open:target=>calls.push({finance:target})};f.window.OverviewFloatingWindows.open=key=>calls.push({floating:key});
    seed(f);await pause();const before=f.state();
    for(const selector of ['[data-overview-window="goals"]','[data-overview-window="development"]','#overviewSavingsLink','[data-overview-window="helper"]','#cabinetDebtOpen','[data-cabinet-target="month-goals"]','[data-cabinet-target="week"]','#plannerDashboardHabits button']){
      const target=get(f,'overview').querySelector(selector);assert.ok(target,selector);target.click();
    }
    assert.deepEqual(calls,[{section:'self',target:'goals'},{section:'development',target:undefined},{finance:'savings'},{floating:'helper'},{finance:'credit'},{section:'self',target:'monthlyGoalBox'},{section:'personal',target:'planning'},{section:'development',target:'habits'}]);
    for(const key of ['goals','development','savings','helper','cabinet'])assert.equal(f.window.OverviewFloatingWindows.isOpen(key),false);
    assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('private dashboard queue and clock DOM updates are redecorated without extra saves or preference changes',async()=>{
  const f=await app();try{
    seed(f);await pause();f.run('save()');const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;
    await pause();get(f,'plannerClock').textContent='12:34:56';await pause();
    assert.equal(readonlyInputs(f).length,0);assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
    const had=get(f,'monthPriorityGrid').children.length;f.run('renderPlannerDashboard();renderMonthPriorities();');await pause();assert.equal(get(f,'monthPriorityGrid').children.length,had);assert.deepEqual(f.state(),before);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('account replacement restores each account layout and stale navigation cannot open a former account preview',async()=>{
  const f=await app();try{
    const P=f.window.MagicPlannerPersistence,calls=[];f.window.PlannerSpaces={open:(section,target)=>calls.push({section,target})};
    await P.switchAccount('qa-compact-a');seed(f);await pause();const saved=f.state();
    const old=get(f,'overview').querySelector('[data-overview-window="goals"]');old.dispatchEvent(new f.window.Event('pointerdown',{bubbles:true}));
    await P.switchAccount('qa-compact-b');await pause();const other=f.state(),revision=P.getRecord().revision;old.click();await pause();
    assert.equal(calls.length,0);assert.deepEqual(f.state(),other);assert.equal(P.getRecord().revision,revision);assert.equal(f.state().settings.overviewWidgets,undefined);
    await P.switchAccount('qa-compact-a');await pause();assert.deepEqual(f.state().cabinetLayout,saved.cabinetLayout);assert.deepEqual(f.state().settings.overviewWidgets,saved.settings.overviewWidgets);assert.deepEqual(f.state().monthPriorities,saved.monthPriorities);assert.equal(P.hasConflict(),false);
    assert.equal(f.document.querySelector('[data-cabinet-block="today"] h2').textContent,'План дня');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('legacy layout shapes and their extension metadata remain untouched during compact reads and visibility changes',async()=>{
  const f=await app();try{
    f.run(`state.cabinetLayout={order:['savings','today','priorities'],hidden:['helper'],extension:{legacy:true}};renderAll();`);await pause();
    const before=f.state(),sources=cards(f),revision=f.window.MagicPlannerPersistence.getRecord().revision;
    f.run('PlannerOverviewCompact.render();renderCabinetLayout();');await pause();assert.deepEqual(f.state(),before);assert.equal(cards(f).length,sources.length);assert.ok(cards(f).every(node=>sources.includes(node)));
    const card=f.document.querySelector('[data-cabinet-block="nextEvent"]');card.hidden=true;await pause();assert.equal(card.hidden,true);assert.deepEqual(f.state(),before);
    assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.equal(f.state().cabinetLayout.version,undefined);assert.deepEqual(f.state().cabinetLayout.extension,{legacy:true});assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('calendar follows Moscow current month and highlights the current day independently of the selected cabinet period',async()=>{
  const f=await app();try{
    const before=f.state(),core=f.window.PlannerOverviewCompact;
    const leap=core.calendarData(new Date('2028-02-28T22:00:00Z'));assert.equal(leap.date,'2028-02-29');assert.equal(leap.total,29);assert.equal(leap.offset,1);
    const rollover=core.calendarData(new Date('2026-12-31T21:05:00Z'));assert.equal(rollover.date,'2027-01-01');assert.equal(rollover.total,31);assert.equal(rollover.offset,4);
    f.run('cabinetPeriod="2025-02"');core.renderCalendar(new Date('2026-12-31T21:05:00Z'));
    assert.match(get(f,'plannerOverviewCalendarTitle').textContent,/январь 2027/);assert.equal(get(f,'plannerOverviewCalendar').querySelectorAll('[data-calendar-day]').length,31);assert.equal(get(f,'plannerOverviewCalendar').querySelector('[aria-current="date"]').dateTime,'2027-01-01');assert.equal(get(f,'plannerOverviewCalendar').querySelectorAll('button.overview-calendar-day').length,31);
    assert.deepEqual(f.state(),before);core.renderCalendar();assert.equal(get(f,'plannerOverviewCalendar').dataset.calendarDate,core.calendarData().date);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('native layout restoration preserves focus drafts and new month-habit controls remain interactive',async()=>{
  const f=await app();try{
    seed(f);await pause();const timer=get(f,'plannerFocusTimer'),focus=get(f,'plannerWeekFocus'),habits=get(f,'plannerHabitsMonth'),field=get(f,'plannerWeekFocusText'),before=f.state();
    field.focus();field.value='Несохранённый фокус недели';f.run('renderCabinetLayout();renderAll();renderCabinetLayout()');await pause();
    assert.equal(f.document.activeElement,field);assert.equal(field.value,'Несохранённый фокус недели');assert.deepEqual(f.state(),before);assert.equal(get(f,'plannerFocusTimer'),timer);assert.equal(get(f,'plannerWeekFocus'),focus);assert.equal(get(f,'plannerHabitsMonth'),habits);
    const checkbox=habits.querySelector('input[type="checkbox"]');assert.ok(checkbox);assert.equal(checkbox.disabled,false);const key=checkbox.dataset.habitDate;checkbox.checked=true;change(f,checkbox);await pause();assert.equal(f.state().habits[0].checks[key],true);assert.ok(habits.querySelector('input[type="checkbox"]'));assert.equal(readonlyInputs(f).length,0);assert.deepEqual(f.errors,[]);
    f.run('state.cabinetLayout={version:30,order:[],hidden:[]};renderAll()');click(f,'#cabinetLayoutOpen');const hide=f.document.querySelector('[data-layout-key="savings"] input');hide.checked=false;change(f,hide);click(f,'#cabinetLayoutSave');await pause();
    assert.ok(f.state().cabinetLayout.hidden.includes('savings'));assert.equal(f.document.querySelector('[data-cabinet-block="savings"]').hidden,true);assert.equal(get(f,'plannerOverviewSavings').hidden,true);assert.equal(timer.hidden,false);assert.equal(focus.hidden,false);assert.equal(habits.hidden,false);
    assert.equal(get(f,'plannerOverviewSideBody').hidden,false);f.run('state.cabinetLayout.hidden=["moment","helper","yearGoals","savings"];renderAll()');await pause();
    const hiddenState=f.state(),hiddenRevision=f.window.MagicPlannerPersistence.getRecord().revision;assert.equal(get(f,'plannerOverviewSideBody').hidden,true);assert.equal(get(f,'plannerOverviewCalendarSlot').hidden,false);
    f.run('PlannerOverviewCompact.render()');await pause();assert.deepEqual(f.state(),hiddenState);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,hiddenRevision);assert.equal(get(f,'plannerOverviewSideBody').hidden,true);
    const ids=[...f.document.querySelectorAll('[id]')].map(node=>node.id);assert.equal(ids.length,new Set(ids).size);
  }finally{f.close();}
});

test('independent focus, habit, calendar and clock mutations do not repackage native cards or commit drafts',async()=>{
  const f=await app();try{
    seed(f);await pause();const field=get(f,'plannerHabitsMonth').querySelector('[data-month-habit-name]');field.focus();field.value='Несохранённое название';field.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    const before=f.state(),repackages=f.window.PlannerOverviewCompact.repackCount,revision=f.window.MagicPlannerPersistence.getRecord().revision;
    for(let i=0;i<4;i++){get(f,'plannerFocusCountdown').textContent='20:0'+i;get(f,'plannerFocusProgress').value=i/10;get(f,'plannerWeekFocusMessage').textContent='Проверка '+i;get(f,'plannerHabitsMessage').textContent='Проверка '+i;get(f,'plannerClock').textContent='12:34:5'+i;get(f,'plannerCalendarDate').textContent='Дата для проверки '+i;}
    f.window.PlannerOverviewCompact.renderCalendar(new Date('2027-01-01T10:00:00Z'));await pause();
    assert.equal(f.window.PlannerOverviewCompact.repackCount,repackages);assert.equal(f.document.activeElement,field);assert.equal(field.value,'Несохранённое название');assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('visibility-only settings preserve stored order, secondary hidden choices and extension metadata',async()=>{
  const f=await app();try{
    f.run(`state.cabinetLayout={version:30,order:['helper','priorities','today'],hidden:['nextEvent','countdown','development','monthlyGoals','habits','future-native'],extension:{retained:true}};save();renderAll();`);await pause();
    const saved=f.state().cabinetLayout;click(f,'#cabinetLayoutOpen');assert.match(get(f,'cabinetLayoutTitle').textContent,/Блоки Обзора/);assert.doesNotMatch(get(f,'cabinetLayoutDialog').querySelector('p.small').textContent,/Перетаскивай|стрелки/);
    const hide=f.document.querySelector('[data-layout-key="savings"] input');hide.checked=false;change(f,hide);assert.deepEqual(f.state().cabinetLayout,saved);click(f,'#cabinetLayoutSave');await pause();
    assert.deepEqual(f.state().cabinetLayout.order,saved.order);assert.deepEqual(f.state().cabinetLayout.extension,saved.extension);for(const key of saved.hidden)assert.ok(f.state().cabinetLayout.hidden.includes(key));assert.ok(f.state().cabinetLayout.hidden.includes('savings'));assert.equal(get(f,'plannerOverviewSavings').hidden,true);
    const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;f.run('renderAll();renderCabinetLayout();');await pause();assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);
    assert.match(css,/cabinet-layout-handle,\[data-layout-move\]/);assert.match(css,/data-layout-key="nextEvent"/);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('one outer renderAll batches nested layout wrappers and idle timers cause no repack loop',async()=>{
  const f=await app();try{
    await pause();const api=f.window.PlannerOverviewCompact,before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision,start=api.repackCount;
    f.run('renderAll()');assert.ok(api.repackCount-start<=2,'one outer source render packs at most twice');await pause();
    const idle=api.repackCount;await new Promise(resolve=>setTimeout(resolve,1000));assert.equal(api.repackCount,idle,'idle timer and clock ticks do not repackage source cards');
    assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.equal(get(f,'plannerFocusTimer').parentElement.id,'plannerOverviewTimer');assert.equal(get(f,'plannerHabitsMonth').parentElement.id,'plannerOverviewHabits');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
