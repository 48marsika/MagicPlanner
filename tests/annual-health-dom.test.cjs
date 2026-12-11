const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');

const get=(f,id)=>f.document.getElementById(id);
const revision=f=>f.window.MagicPlannerPersistence.getRecord().revision;
async function seeded(){
  const f=await createApp(),date=f.run('localPlannerDate()'),year=date.slice(0,4);
  f.run(`{
    const answers=Object.fromEntries(SpanishPracticeCore.deck.quiz.map(q=>[q.id,q.answer]));
    state.notebookAdditions={
      books:[{id:'annual-qa-book',title:'Сохранённая книга',genre:'Другое',rating:'5',notes:'Не менять'}],
      daily:{'${date}':true},
      pets:[{id:'annual-qa-pet',name:'Питомец QA',weight:'4,7',visit:'${date}',history:'Сохранить',files:[],careDates:[{id:'annual-qa-food',title:'Своя дата',kind:'food',date:'${date}',done:false}],extension:{budget:'Не менять'}}],
      spanishPractice:SpanishPracticeCore.complete(undefined,answers,{id:'annual-qa-spanish',completedAt:new Date().toISOString()}),
      projects:{molva:{calendar:{'${date}':'Прежняя тема'},marketing:MarketingTemplateCore.make(BuilderBlocksCore).marketing,extension:{keep:true}}},
      extension:{keep:'notebook'}
    };save();renderAll();
  }`);
  assert.deepEqual(f.errors,[]);
  return {f,date,year};
}
function unrelated(f){const value=f.state();delete value.notebookAdditions.annualHealth;return value;}
function openAnnual(f){
  click(f,'[aria-label="Годовой обход"]');
  assert.equal(get(f,'overviewWindow-annualHealth').open,true);
  assert.ok(get(f,'overviewWindow-annualHealth').contains(get(f,'annualHealthSource')));
}
const rows=(f,year)=>f.state().notebookAdditions.annualHealth?.years[year]?.items;
function uiRows(f){return [...get(f,'annualHealthList').querySelectorAll('li[data-annual-health-item]')].map(element=>({id:element.dataset.annualHealthItem,element,check:element.querySelector('input[type="checkbox"]')}));}
function uiRow(f,id){return uiRows(f).find(row=>row.id===id)||null;}
function setYear(f,year){const field=get(f,'annualHealthYear');field.value=year;change(f,field);}
function mark(f,id,done){const field=uiRow(f,id)?.check;assert.ok(field,'The doctor checkbox must exist');field.checked=done;change(f,field);return field;}
function openDoctorEditor(f,id){const row=uiRow(f,id);assert.ok(row);row.element.querySelector('[data-annual-health-edit]').click();return get(f,'annualHealthAddForm');}
function fillDoctorForm(f,form,{name,note=''}){assert.ok(form);form.elements.namedItem('name').value=name;form.elements.namedItem('note').value=note;}
function editDoctor(f,id,values){const form=openDoctorEditor(f,id);fillDoctorForm(f,form,values);submit(f,form);assert.equal(get(f,'annualHealthStatus').textContent,'');}
function addDoctor(f,values){const existing=uiRows(f).map(r=>r.id);click(f,'#annualHealthAdd');const form=get(f,'annualHealthAddForm');fillDoctorForm(f,form,values);submit(f,form);assert.equal(get(f,'annualHealthStatus').textContent,'');const added=uiRows(f).find(r=>!existing.includes(r.id));assert.ok(added,'The added doctor must have a new identity');return added;}
function deleteDoctor(f,id){const row=uiRow(f,id);assert.ok(row);row.element.querySelector('[data-annual-health-delete]').click();assert.equal(get(f,'annualHealthStatus').textContent,'');}

test('Overview opens the annual checklist directly after ES in one floating window without saving defaults',async()=>{
  const {f}=await seeded();try{
    const annual=f.document.querySelector('#overview [aria-label="Годовой обход"]'),es=f.document.querySelector('#overview [aria-label="Испанский на 5 минут"]');
    assert.ok(annual);assert.ok(es);assert.equal(es.nextElementSibling,annual,'The requested button belongs immediately beside ES');
    const before=f.state(),r=revision(f);let external=0;f.window.open=()=>{external++;};
    openAnnual(f);const host=get(f,'annualHealthSource');
    for(const name of ['Терапевт','Стоматолог','Гинеколог','Офтальмолог','Дерматолог'])assert.ok(host.textContent.includes(name),name+' must be in the editable starter list');
    assert.match(host.textContent,/Не все.*ежегодно/i);assert.equal(host.querySelectorAll('iframe').length,0);assert.equal(external,0);
    f.window.OverviewFloatingWindows.close('annualHealth');openAnnual(f);f.run('renderAll();');
    assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.equal(f.state().notebookAdditions.annualHealth,undefined);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('calendar years retain independent marks and reading a new year does not save it',async()=>{
  const {f,year}=await seeded();try{
    openAnnual(f);const preserved=unrelated(f),first=uiRows(f)[0];mark(f,first.id,true);
    assert.equal(rows(f,year).find(r=>r.id===first.id).done,true);const savedYear=JSON.parse(JSON.stringify(rows(f,year)));
    const next=String(Number(year)+1),beforeRead=f.state(),r=revision(f);setYear(f,next);
    assert.equal(rows(f,next),undefined);assert.deepEqual(f.state(),beforeRead);assert.equal(revision(f),r);
    const future=uiRows(f)[0];assert.equal(future.check.checked,false);mark(f,future.id,true);
    assert.equal(rows(f,next).find(r=>r.id===future.id).done,true);assert.deepEqual(rows(f,year),savedYear);
    setYear(f,year);assert.equal(uiRow(f,first.id).check.checked,true);assert.deepEqual(unrelated(f),preserved);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('doctors can be renamed, added, deleted and restored while unrelated notebook and finance data stay intact',async()=>{
  const {f,year}=await seeded();try{
    openAnnual(f);const preserved=unrelated(f),first=uiRows(f)[0],initialCount=uiRows(f).length;
    editDoctor(f,first.id,{name:'Мой врач QA',note:'Личный график QA'});assert.equal(rows(f,year).find(r=>r.id===first.id).name,'Мой врач QA');
    const added=addDoctor(f,{name:'Другой врач QA',note:'Свой пункт'});assert.equal(rows(f,year).length,initialCount+1);assert.equal(rows(f,year).find(r=>r.id===added.id).done,false);
    deleteDoctor(f,added.id);assert.equal(rows(f,year).length,initialCount);assert.equal(uiRow(f,added.id),null);
    click(f,'#undoDelete');assert.equal(rows(f,year).length,initialCount+1);assert.equal(rows(f,year).filter(r=>r.id===added.id).length,1);assert.ok(uiRow(f,added.id));
    assert.deepEqual(unrelated(f),preserved);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('an explicitly emptied year stays empty through render, reopening and reload',async()=>{
  const {f,year}=await seeded();let reloaded=null;try{
    openAnnual(f);for(const row of uiRows(f))deleteDoctor(f,row.id);
    assert.deepEqual(rows(f,year),[]);assert.equal(uiRows(f).length,0);assert.match(get(f,'annualHealthSource').textContent,/пуст|добав/i);
    const empty=f.state(),r=revision(f);f.run('renderAll();');f.window.OverviewFloatingWindows.close('annualHealth');openAnnual(f);
    assert.equal(uiRows(f).length,0);assert.deepEqual(f.state(),empty);assert.equal(revision(f),r);
    reloaded=await createApp(empty);openAnnual(reloaded);setYear(reloaded,year);assert.equal(uiRows(reloaded).length,0);assert.deepEqual(rows(reloaded,year),[]);assert.deepEqual(reloaded.errors,[]);assert.deepEqual(f.errors,[]);
  }finally{f.close();reloaded?.close();}
});

test('saved annual marks and doctor text survive reload and an actual validated backup/account round trip',async()=>{
  const {f,year}=await seeded();let reloaded=null;try{
    openAnnual(f);const preserved=unrelated(f),first=uiRows(f)[0];mark(f,first.id,true);editDoctor(f,first.id,{name:'Свой терапевт QA',note:'Сохранить текст'});
    const future=String(Number(year)+1);setYear(f,future);const nextFirst=uiRows(f)[0];mark(f,nextFirst.id,true);const saved=f.state(),savedAnnual=saved.notebookAdditions.annualHealth;
    reloaded=await createApp(saved);openAnnual(reloaded);setYear(reloaded,year);assert.equal(uiRow(reloaded,first.id).check.checked,true);assert.match(get(reloaded,'annualHealthSource').textContent,/Свой терапевт QA/);assert.deepEqual(reloaded.state().notebookAdditions.annualHealth,savedAnnual);
    const P=f.window.MagicPlannerPersistence,backup=JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved});await P.switchAccount('qa-annual-import');assert.equal(await P.importText(backup),true);assert.equal(P.hasConflict(),false);openAnnual(f);setYear(f,future);
    assert.deepEqual(f.state().notebookAdditions.annualHealth,savedAnnual);assert.equal(uiRow(f,nextFirst.id).check.checked,true);assert.deepEqual(unrelated(f),preserved);assert.deepEqual(f.errors,[]);assert.deepEqual(reloaded.errors,[]);
  }finally{f.close();reloaded?.close();}
});

test('failed saves reset checkbox appearance and retain a failed Undo for a successful retry',async()=>{
  const {f,year}=await seeded();try{
    openAnnual(f);const first=uiRows(f)[0],before=f.state(),r=revision(f),undo=f.run('undoStack.length');
    f.run('globalThis.annualQAOriginalSave=save;save=()=>false;');mark(f,first.id,true);
    assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.equal(f.run('undoStack.length'),undo);assert.equal(uiRow(f,first.id).check.checked,false);assert.match(get(f,'annualHealthSource').textContent,/сохран/i);
    f.run('save=annualQAOriginalSave;');const added=addDoctor(f,{name:'Врач для Undo QA',note:'Свой пункт'}),saved=f.state(),savedRevision=revision(f),savedUndo=f.run('undoStack.length');
    f.run('save=()=>false;');click(f,'#undoDelete');assert.deepEqual(f.state(),saved);assert.equal(revision(f),savedRevision);assert.equal(f.run('undoStack.length'),savedUndo);assert.equal(get(f,'undoBar').hidden,false);
    f.run('save=annualQAOriginalSave;');click(f,'#undoDelete');assert.equal((rows(f,year)||[]).some(r=>r.id===added.id),false);assert.deepEqual(f.errors,[]);
  }finally{f.run('if(globalThis.annualQAOriginalSave)save=annualQAOriginalSave;');f.close();}
});

test('targeted annual Undo retains a later independent doctor change',async()=>{
  const {f,year}=await seeded();try{
    openAnnual(f);const [one,two]=uiRows(f);mark(f,one.id,true);
    f.run(`state.notebookAdditions.annualHealth.years['${year}'].items.find(r=>r.id==='${two.id}').note='Поздняя независимая правка';save();renderAll();`);
    click(f,'#undoDelete');assert.equal(rows(f,year).find(r=>r.id===one.id).done,false);assert.equal(rows(f,year).find(r=>r.id===two.id).note,'Поздняя независимая правка');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('stale rows, replaced year forms and detached account controls cannot overwrite later data',async()=>{
  const {f,year}=await seeded();try{
    openAnnual(f);const first=uiRows(f)[0];mark(f,first.id,true);const staleCheck=uiRow(f,first.id).check;
    f.run(`state.notebookAdditions.annualHealth.years['${year}'].items.find(r=>r.id==='${first.id}').done=false;save();`);let before=f.state(),r=revision(f);staleCheck.checked=true;change(f,staleCheck);assert.deepEqual(f.state(),before);assert.equal(revision(f),r);
    f.window.PlannerAnnualHealth.render(true);const beforeNameChange=uiRow(f,first.id).check;f.run(`state.notebookAdditions.annualHealth.years['${year}'].items.find(r=>r.id==='${first.id}').name='Позднее имя врача';save();`);before=f.state();r=revision(f);beforeNameChange.checked=true;change(f,beforeNameChange);assert.deepEqual(f.state(),before);assert.equal(revision(f),r);
    f.window.PlannerAnnualHealth.render(true);const oldForm=openDoctorEditor(f,first.id),oldCheck=uiRow(f,first.id).check;setYear(f,String(Number(year)+1));before=f.state();r=revision(f);fillDoctorForm(f,oldForm,{name:'Из старого года',note:'Не сохранять'});submit(f,oldForm);assert.deepEqual(f.state(),before);assert.equal(revision(f),r);
    await f.window.MagicPlannerPersistence.switchAccount('qa-annual-new-owner');const fresh=f.state(),freshRevision=revision(f);oldCheck.checked=true;change(f,oldCheck);submit(f,oldForm);assert.deepEqual(f.state(),fresh);assert.equal(revision(f),freshRevision);assert.equal(get(f,'overviewWindow-annualHealth').open,false);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('account replacement inside save cannot roll old annual data into the new account',async()=>{
  const {f}=await seeded();try{
    openAnnual(f);const first=uiRows(f)[0];
    f.run("globalThis.annualQAOriginalSave=save;save=()=>{globalThis.annualQAAccountSwitch=MagicPlannerPersistence.switchAccount('qa-annual-save-replacement');globalThis.annualQAAfterSwitch=MagicPlannerBridge.getState();return false;};");
    mark(f,first.id,true);await f.run('annualQAAccountSwitch');const expected=JSON.parse(f.run('JSON.stringify(annualQAAfterSwitch)'));
    assert.deepEqual(f.state(),expected);assert.equal(f.window.MagicPlannerPersistence.getScope(),'account:qa-annual-save-replacement');assert.equal(f.run('undoStack.length'),0);assert.equal(get(f,'overviewWindow-annualHealth').open,false);assert.deepEqual(f.errors,[]);
  }finally{f.run('if(globalThis.annualQAOriginalSave)save=annualQAOriginalSave;');f.close();}
});
