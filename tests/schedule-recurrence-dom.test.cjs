const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const copy=value=>JSON.parse(JSON.stringify(value));
const weekly=(extra={})=>({id:'weekly-test',title:'Регулярное занятие',date:'2026-12-07',startMinute:600,durationMinutes:50,notes:'Общая заметка',status:'scheduled',kind:'work',color:'blue',recurrence:'weekly',revision:0,extension:{retained:true},...extra});
function seed(f,entries=[weekly()],date='2026-12-14'){f.run('state.scheduleEntries='+JSON.stringify(entries)+';scheduleNavigate('+JSON.stringify(date)+');renderAll()');}
function editor(f,fields={}){const form=f.document.getElementById('plannerScheduleForm');for(const [key,value]of Object.entries(fields))form.elements.namedItem(key).value=value;return form;}
function mode(f,value){const select=editor(f).elements.editScope;select.value=value;change(f,select);}
function projection(f,date){return JSON.parse(f.run('JSON.stringify(scheduleProjectedEntries(['+JSON.stringify(date)+']))'));}
function open(f,date='2026-12-14'){f.window.openPlannerScheduleEntry('weekly-test@'+date);return editor(f);}
function pointer(f,target,type,props={}){
  const event=new f.window.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:98,clientY:200,...props});
  Object.defineProperty(event,'pointerType',{value:'mouse'});Object.defineProperty(event,'pointerId',{value:1});target.dispatchEvent(event);
}
function geometry(f){
  f.document.getElementById('plannerScheduleGrid').getBoundingClientRect=()=>({left:0,top:100,width:748,height:800,right:748,bottom:900});
  f.document.querySelectorAll('[data-schedule-column]').forEach(column=>{column.getBoundingClientRect=()=>({left:48+Number(column.dataset.scheduleDayIndex)*100,top:152,width:100,height:672});});
}

test('editor creates one weekly record with independent category and palette, and renders only the selected week',async()=>{
  const f=await createApp();try{
    const beforeWeek=copy(f.state().week);f.run('openPlannerScheduleEntry(null,"2026-12-07",600)');
    const form=editor(f,{title:'Повторяемое занятие',duration:'50',kind:'personal',color:'blue',recurrence:'weekly'});submit(f,form);
    const stored=copy(f.state().scheduleEntries);assert.equal(stored.length,1);assert.equal(stored[0].recurrence,'weekly');assert.equal(stored[0].kind,'personal');assert.equal(stored[0].color,'blue');assert.equal(stored[0].durationMinutes,50);assert.doesNotMatch(stored[0].id,/@/);
    assert.equal(form.elements.color.options.length,9);assert.equal(f.document.querySelectorAll('#plannerScheduleGrid [data-schedule-entry]').length,1);assert.equal(f.document.querySelector('#plannerScheduleGrid [data-schedule-entry]').dataset.scheduleColor,'blue');
    f.window.scheduleNavigate('2027-01-04');assert.equal(f.document.querySelectorAll('#plannerScheduleGrid [data-schedule-entry]').length,1);assert.match(f.document.querySelector('[data-schedule-gesture="move"]').getAttribute('aria-label'),/Личное событие, каждую неделю/);
    click(f,'#plannerScheduleViewAgenda');assert.equal(f.document.querySelector('.planner-schedule-agenda-entry').dataset.scheduleColor,'blue');assert.match(f.document.getElementById('plannerScheduleAgendaRows').textContent,/Каждую неделю/);
    f.window.scheduleNavigate('2026-11-30');assert.equal(f.document.querySelectorAll('#plannerScheduleGrid [data-schedule-entry]').length,0);
    assert.deepEqual(f.state().scheduleEntries,stored);assert.deepEqual(f.state().week,beforeWeek);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('occurrence and whole-series modes retain separate drafts; a saved occurrence does not change future weeks',async()=>{
  const f=await createApp();try{
    seed(f);let form=open(f);assert.equal(form.elements.editScope.value,'occurrence');assert.equal(form.elements.recurrence.disabled,true);assert.equal(form.elements.date.value,'2026-12-14');
    editor(f,{date:'2026-12-15',start:'11:00',kind:'personal',color:'green',notes:'Отдельная заметка'});mode(f,'series');assert.equal(form.elements.date.value,'2026-12-07');assert.equal(form.elements.recurrence.disabled,false);
    editor(f,{title:'Черновик серии'});mode(f,'occurrence');assert.equal(form.elements.date.value,'2026-12-15');assert.equal(form.elements.color.value,'green');mode(f,'series');assert.equal(form.elements.title.value,'Черновик серии');mode(f,'occurrence');assert.equal(f.state().scheduleEntries[0].title,'Регулярное занятие');
    submit(f,form);const series=f.state().scheduleEntries[0];assert.equal(series.date,'2026-12-07');assert.equal(series.title,'Регулярное занятие');assert.equal(series.startMinute,600);assert.equal(series.color,'blue');
    const override=series.exceptions['2026-12-14'];assert.equal(override.startMinute,660);assert.equal(override.date,'2026-12-15');assert.equal(override.kind,'personal');assert.equal(Object.hasOwn(override,'title'),false);
    assert.equal(projection(f,'2026-12-14').length,0);assert.equal(projection(f,'2026-12-15')[0].color,'green');assert.equal(projection(f,'2026-12-21')[0].color,'blue');assert.equal(projection(f,'2026-12-21')[0].kind,'work');
    assert.equal(f.document.querySelector('#plannerScheduleGrid [data-schedule-entry]').dataset.scheduleColor,'green');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('whole-series edits preserve overrides and reject stale edits and Undo after later changes',async()=>{
  const f=await createApp();try{
    seed(f);f.run('PlannerScheduleCore.update(scheduleEntries(),scheduleCurrentEntry("weekly-test@2026-12-14"),{date:"2026-12-15",color:"green"});PlannerScheduleCore.remove(scheduleEntries(),scheduleCurrentEntry("weekly-test@2026-12-21"));renderAll()');
    let form=open(f,'2026-12-28');mode(f,'series');editor(f,{title:'Обновлённая серия',start:'09:00',color:'purple'});submit(f,form);
    assert.equal(f.document.getElementById('plannerScheduleDate').value,'2026-12-14','whole-series editing keeps the visible week');assert.equal(projection(f,'2026-12-28')[0].startMinute,540);assert.equal(projection(f,'2026-12-15')[0].color,'green');assert.equal(projection(f,'2026-12-15')[0].title,'Обновлённая серия');assert.equal(projection(f,'2026-12-21').length,0);
    f.run('PlannerScheduleCore.update(scheduleEntries(),scheduleCurrentEntry("weekly-test@2027-01-04"),{notes:"Более поздняя правка"})');const before=copy(f.state().scheduleEntries);click(f,'#undoDelete');assert.deepEqual(f.state().scheduleEntries,before);
    form=open(f,'2026-12-28');editor(f,{notes:'Устаревший черновик'});f.run('PlannerScheduleCore.update(scheduleEntries(),scheduleCurrentEntry("weekly-test@2026-12-28"),{notes:"Актуальная заметка"})');submit(f,form);assert.match(f.document.getElementById('plannerScheduleEditorError').textContent,/изменились/);assert.equal(projection(f,'2026-12-28')[0].notes,'Актуальная заметка');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('deleting only one occurrence and deleting the entire series have separate reversible effects',async()=>{
  const f=await createApp();try{
    seed(f);open(f);assert.match(f.document.getElementById('plannerScheduleDelete').textContent,/только это/);click(f,'#plannerScheduleDelete');assert.equal(f.state().scheduleEntries.length,1);assert.equal(projection(f,'2026-12-14').length,0);assert.equal(projection(f,'2026-12-21').length,1);
    click(f,'#undoDelete');assert.equal(projection(f,'2026-12-14').length,1);assert.equal(f.state().scheduleEntries[0].exceptions['2026-12-14'].revision,2);
    open(f);mode(f,'series');let confirmed=0;f.window.confirm=()=>{confirmed++;return false;};click(f,'#plannerScheduleDelete');assert.equal(f.state().scheduleEntries.length,1);
    f.window.confirm=()=>{confirmed++;return true;};click(f,'#plannerScheduleDelete');assert.equal(confirmed,2);assert.equal(f.state().scheduleEntries.length,0);click(f,'#undoDelete');const restored=f.state().scheduleEntries[0];assert.equal(restored.recurrence,'weekly');assert.deepEqual(restored.extension,{retained:true});assert.equal(restored.exceptions['2026-12-14'].revision,2);assert.equal(projection(f,'2027-01-04').length,1);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('dragging a weekly event saves one exception and its Undo preserves another later occurrence edit',async()=>{
  const f=await createApp();try{
    seed(f);geometry(f);const button=f.document.querySelector('[data-schedule-gesture="move"]');pointer(f,button,'pointerdown');pointer(f,f.window,'pointermove',{clientX:198,clientY:224});pointer(f,f.window,'pointerup',{clientX:198,clientY:224});
    assert.equal(f.document.getElementById('plannerScheduleConfirmDialog').open,true);assert.equal(f.state().scheduleEntries[0].exceptions,undefined);click(f,'#plannerScheduleConfirmSave');
    let series=f.state().scheduleEntries[0];assert.equal(series.startMinute,600);assert.equal(series.date,'2026-12-07');assert.equal(series.exceptions['2026-12-14'].date,'2026-12-15');assert.equal(series.exceptions['2026-12-14'].startMinute,630);
    f.run('PlannerScheduleCore.update(scheduleEntries(),scheduleCurrentEntry("weekly-test@2026-12-21"),{kind:"personal",color:"pink"})');const later=copy(f.state().scheduleEntries[0].exceptions['2026-12-21']);click(f,'#undoDelete');series=f.state().scheduleEntries[0];assert.equal(projection(f,'2026-12-14')[0].startMinute,600);assert.deepEqual(series.exceptions['2026-12-21'],later);assert.equal(projection(f,'2026-12-21')[0].color,'pink');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('editor acknowledges a known future overlap for new weekly events and repeat-only conversions',async()=>{
  const f=await createApp();try{
    const future=weekly({id:'future',title:'Уже запланировано',date:'2026-12-21',recurrence:'none'});seed(f,[future]);
    f.run('openPlannerScheduleEntry(null,"2026-12-14",600)');let form=editor(f,{title:'Новая серия',duration:'50',recurrence:'weekly'});submit(f,form);assert.equal(f.state().scheduleEntries.length,1);assert.match(f.document.getElementById('plannerScheduleEditorOverlapText').textContent,/21.12.2026/);assert.equal(form.elements.allowOverlap.checked,false);
    form.elements.allowOverlap.checked=true;submit(f,form);assert.equal(f.state().scheduleEntries.length,2);
    f.document.getElementById('plannerScheduleEditorDialog').close();seed(f,[weekly({recurrence:'none'}),future]);f.window.openPlannerScheduleEntry('weekly-test');form=editor(f,{recurrence:'weekly'});submit(f,form);assert.equal(f.state().scheduleEntries[0].recurrence,'none');assert.equal(f.document.getElementById('plannerScheduleEditorOverlap').hidden,false);form.elements.allowOverlap.checked=true;submit(f,form);assert.equal(f.state().scheduleEntries[0].recurrence,'weekly');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
