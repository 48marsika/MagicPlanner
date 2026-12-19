const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');

const get=(f,id)=>f.document.getElementById(id);
const revision=f=>f.window.MagicPlannerPersistence.getRecord().revision;
const pet=(f,id='qa-barsik')=>f.state().notebookAdditions.pets.find(item=>item.id===id);
const plus=(date,days)=>{const value=new Date(date+'T12:00:00Z');value.setUTCDate(value.getUTCDate()+days);return value.toISOString().slice(0,10);};
async function seeded(){
  const f=await createApp(),d=f.run('localPlannerDate()');
  f.run(`state.notebookAdditions={
    books:[{id:'qa-book',title:'Сохранённая книга',genre:'Другое',rating:'5',notes:'Не менять'}],
    daily:{'${d}':true},
    projects:{molva:{calendar:{'${d}':'Сохранённая тема'},marketing:MarketingTemplateCore.make(BuilderBlocksCore).marketing,extension:{keep:true}}},
    pets:[
      {id:'qa-barsik',name:'Барсик QA',species:'Кот/кошка',sex:'',age:'3',weight:'4,7',breed:'',sterilized:'да',photo:'',history:'Сохранённая история',food:'Сохранённое питание',visit:'${d}',files:[],extension:{budget:'Не менять'}},
      {id:'qa-rys',name:'Рысь QA',species:'Кот/кошка',sex:'',age:'2',weight:'5,1',breed:'',sterilized:'да',photo:'',history:'Другая история',food:'Другое питание',visit:'${plus(d,1)}',files:[]}
    ],extension:{keep:'notebook'}
  };save();renderAll();`);
  assert.deepEqual(f.errors,[]);
  return {f,d};
}
function unrelated(f){
  const value=f.state();
  delete value.notebookAdditions.spanishPractice;
  for(const item of value.notebookAdditions.pets||[]){delete item.careDates;delete item.visitCompletedDate;delete item.visit;}
  return value;
}
const formValue=(form,name,value)=>{const field=form.elements.namedItem(name);assert.ok(field,'Missing field '+name);field.value=value;return field;};
const careCard=(f,id='qa-barsik')=>f.document.querySelector('.pet-care-compact[data-pet-care-pet="'+id+'"]');
const careRow=(host,id='legacy-visit',petId='qa-barsik')=>host.querySelector('li[data-pet-care-entry="'+id+'"][data-pet-care-pet="'+petId+'"]');
function saveCare(f,{title,date,kind='other',done=false}){
  const form=get(f,'petCareForm');assert.ok(form);
  get(f,'petCareTitle').value=title;get(f,'petCareDate').value=date;get(f,'petCareKind').value=kind;get(f,'petCareDone').checked=done;submit(f,form);
  assert.equal(get(f,'petCareError')?.textContent||'','');
}

test('pet cards and Today read the same existing visit without creating records or changing unrelated data',async()=>{
  const {f,d}=await seeded();try{
    const before=f.state(),r=revision(f);
    f.run("openPlannerView('pets');PlannerPetCare.render();");
    assert.ok(careCard(f));assert.ok(careCard(f,'qa-rys'));
    assert.equal(careCard(f).querySelectorAll('li[data-pet-care-entry="legacy-visit"]').length,1);
    assert.equal(careRow(careCard(f)).querySelector('time').dateTime,d);
    assert.equal(get(f,'petCareToday').querySelectorAll('li[data-pet-care-entry="legacy-visit"]').length,2);
    assert.match(get(f,'petCareToday').textContent,/Барсик QA/);assert.match(get(f,'petCareToday').textContent,/Рысь QA/);
    careRow(get(f,'petCareToday')).querySelector('button').click();assert.equal(get(f,'overviewWindow-petCare').open,true);assert.equal(get(f,'petCareDate').value,d);
    f.window.OverviewFloatingWindows.close('petCare');f.window.PlannerPetCare.open('qa-barsik');assert.equal(get(f,'petCareDate').value,'','New dates must be chosen by the user');
    assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.equal(pet(f).careDates,undefined);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('pet date editing, completion and deletion from either view update one record and Undo restores it',async()=>{
  const {f,d}=await seeded();try{
    const preserved=unrelated(f),schedule=f.state().scheduleEntries;
    f.window.PlannerPetCare.open('qa-barsik');saveCare(f,{title:'Купить корм QA',date:plus(d,3),kind:'food'});
    assert.equal(pet(f).careDates.length,1);const id=pet(f).careDates[0].id;
    assert.ok(careRow(careCard(f),id));assert.ok(careRow(get(f,'petCareToday'),id));
    careRow(get(f,'petCareToday'),id).querySelector('button').click();saveCare(f,{title:'Купить привычный корм QA',date:plus(d,4),kind:'food'});
    assert.equal(pet(f).careDates.length,1);assert.equal(pet(f).careDates[0].id,id);assert.equal(careRow(careCard(f),id).querySelector('time').dateTime,plus(d,4));
    const done=careRow(get(f,'petCareToday'),id).querySelector('input[type="checkbox"]');done.checked=true;change(f,done);
    assert.equal(pet(f).careDates[0].done,true);assert.equal(careRow(careCard(f),id),null);assert.equal(careRow(get(f,'petCareToday'),id),null);
    const all=careRow(get(f,'petCareSource'),id);assert.ok(all);all.querySelector('[aria-label^="Удалить "]').click();assert.equal(pet(f).careDates.length,0);
    click(f,'#undoDelete');assert.equal(pet(f).careDates.length,1);assert.equal(pet(f).careDates[0].id,id);assert.equal(pet(f).careDates[0].done,true);
    assert.deepEqual(f.state().scheduleEntries,schedule,'Pet dates must not create duplicate schedule events');assert.deepEqual(unrelated(f),preserved);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('the legacy visit remains canonical during edits and duplicate prevention, while Undo retains later weight changes',async()=>{
  const {f,d}=await seeded();try{
    careRow(get(f,'petCareToday')).querySelector('button').click();assert.equal(get(f,'petCareKind').disabled,true);
    saveCare(f,{title:'Плановый осмотр QA',date:plus(d,2),kind:'visit'});
    assert.equal(pet(f).visit,plus(d,2));assert.equal(pet(f).visitTitle,'Плановый осмотр QA');assert.equal(pet(f).careDates,undefined);
    assert.equal(careCard(f).querySelectorAll('li[data-pet-care-entry="legacy-visit"]').length,1);
    f.window.PlannerPetCare.open('qa-barsik');const before=f.state(),r=revision(f);get(f,'petCareTitle').value='Другой осмотр QA';get(f,'petCareDate').value=plus(d,2);get(f,'petCareKind').value='visit';submit(f,get(f,'petCareForm'));
    assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.match(get(f,'petCareError').textContent,/уже есть/);
    f.run("state.notebookAdditions.pets.find(p=>p.id==='qa-barsik').weight='4,8';save();");click(f,'#undoDelete');
    assert.equal(pet(f).visit,d);assert.equal(pet(f).weight,'4,8');assert.equal(pet(f).history,'Сохранённая история');
    const visitDone=careRow(careCard(f)).querySelector('input');visitDone.checked=true;change(f,visitDone);assert.equal(pet(f).visitCompletedDate,d);assert.equal(careRow(careCard(f)),null);assert.match(careCard(f).textContent,/Все даты/);
    [...careCard(f).querySelectorAll('button')].find(button=>button.textContent==='Все даты').click();assert.equal(careRow(get(f,'petCareSource')).querySelector('input').checked,true);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('pet dates have clear empty states and a failed save or failed Undo leaves the prior state retryable',async()=>{
  const {f,d}=await seeded();try{
    f.run("for(const p of state.notebookAdditions.pets)p.visit='';save();renderAll();");assert.match(careCard(f).textContent,/Ближайших дат нет/);assert.match(get(f,'petCareToday').textContent,/Ближайших дат нет/);
    f.window.PlannerPetCare.open('qa-barsik');const before=f.state(),r=revision(f),undo=f.run('undoStack.length');f.run('globalThis.qaOriginalSave=save;save=()=>false;');
    get(f,'petCareTitle').value='Несохранённая дата';get(f,'petCareDate').value=plus(d,3);get(f,'petCareKind').value='other';submit(f,get(f,'petCareForm'));
    assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.equal(f.run('undoStack.length'),undo);assert.match(get(f,'petCareError').textContent,/сохран/i);
    f.run('save=qaOriginalSave;');saveCare(f,{title:'Сохранённая дата',date:plus(d,3)});const saved=f.state(),savedRevision=revision(f),savedUndo=f.run('undoStack.length');
    f.run('save=()=>false;');const failedCheck=careRow(get(f,'petCareToday'),pet(f).careDates[0].id).querySelector('input');failedCheck.checked=true;change(f,failedCheck);assert.equal(failedCheck.checked,false,'An unsaved completion must not remain checked');assert.deepEqual(f.state(),saved);assert.equal(f.run('undoStack.length'),savedUndo);
    click(f,'#undoDelete');assert.deepEqual(f.state(),saved);assert.equal(revision(f),savedRevision);assert.equal(f.run('undoStack.length'),savedUndo);
    f.run('save=qaOriginalSave;');click(f,'#undoDelete');assert.equal(pet(f).careDates?.length||0,0);assert.deepEqual(f.errors,[]);
  }finally{f.run('if(globalThis.qaOriginalSave)save=qaOriginalSave;');f.close();}
});

test('stale pet forms and detached row controls cannot change deleted pets or a replacement account',async()=>{
  const {f,d}=await seeded();try{
    f.window.PlannerPetCare.open('qa-barsik','legacy-visit');const oldForm=get(f,'petCareForm'),oldCheckbox=careRow(get(f,'petCareToday')).querySelector('input');
    f.run(`state.notebookAdditions.pets.find(p=>p.id==='qa-barsik').visit='${plus(d,5)}';save();`);const changed=f.state(),r=revision(f);oldForm.querySelector('#petCareDate').value=plus(d,6);submit(f,oldForm);assert.deepEqual(f.state(),changed);assert.equal(revision(f),r);
    f.window.PlannerPetCare.open('qa-barsik','legacy-visit');const removedForm=get(f,'petCareForm');f.run("state.notebookAdditions.pets=state.notebookAdditions.pets.filter(p=>p.id!=='qa-barsik');save();renderAll();");const removed=f.state();removedForm.querySelector('#petCareDate').value=plus(d,7);submit(f,removedForm);assert.deepEqual(f.state(),removed);
    await f.window.MagicPlannerPersistence.switchAccount('qa-pets-new-owner');const fresh=f.state(),freshRevision=revision(f);oldCheckbox.checked=true;change(f,oldCheckbox);oldForm.querySelector('#petCareDate').value=plus(d,8);submit(f,oldForm);assert.deepEqual(f.state(),fresh);assert.equal(revision(f),freshRevision);assert.equal(get(f,'overviewWindow-petCare').open,false);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

function openSpanish(f){
  click(f,'[aria-label="Испанский на 5 минут"]');
  assert.equal(get(f,'overviewWindow-notebookSpanish').open,true);
  assert.ok(get(f,'overviewWindow-notebookSpanish').contains(get(f,'notebookSpanish')));
}
function quizAnswers(f,{wrongFirst=false}={}){
  const questions=f.window.SpanishPracticeCore.deck.quiz;
  questions.forEach((question,index)=>{
    const select=get(f,'spanishPracticeQuiz').querySelector('[data-spanish-question="'+question.id+'"]');assert.ok(select);
    select.value=wrongFirst&&index===0?question.options.find(option=>option.id!==question.answer).id:question.answer;change(f,select);
  });
}

test('ES opens an original A2 pilot inside a planner window without external navigation or automatic progress',async()=>{
  const {f}=await seeded();try{
    const before=f.state(),r=revision(f);let external=0;f.window.open=()=>{external++;};f.window.fetch=()=>{external++;return Promise.reject(new Error('Unexpected network request'));};
    openSpanish(f);const host=get(f,'notebookSpanish');assert.match(host.textContent,/Пилот\s*·\s*A2/);assert.match(host.textContent,/Оригинальный A2-пилот/);assert.equal(host.querySelectorAll('iframe').length,0);
    assert.equal(get(f,'spanishPracticeTranslation').hidden,true);assert.ok(get(f,'spanishPracticePhrase').textContent.includes('¿Me puede ayudar'));
    assert.equal(f.window.SpanishPracticeCore.deck.cards.length,12);assert.equal(host.querySelectorAll('[data-spanish-question]').length,6);
    assert.equal(external,0);assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.equal(f.state().notebookAdditions.spanishPractice,undefined);
    click(f,'#spanishPracticeReveal');assert.equal(get(f,'spanishPracticeTranslation').hidden,false);assert.equal(f.state().notebookAdditions.spanishPractice.card.translationVisible,true);
    click(f,'#spanishPracticeNext');assert.equal(f.state().notebookAdditions.spanishPractice.card.index,1);assert.equal(get(f,'spanishPracticeTranslation').hidden,true);assert.equal(f.state().notebookAdditions.spanishPractice.completedCount,0);assert.deepEqual(unrelated(f),unrelated({state:()=>before}));assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('a scored Spanish attempt is saved once, displays answers, and survives reload plus an actual backup/account round trip',async()=>{
  const {f}=await seeded();let reloaded=null;try{
    const preserved=unrelated(f),d=f.run('localPlannerDate()');f.window.PlannerPetCare.open('qa-barsik');saveCare(f,{title:'Корм до поездки QA',date:plus(d,3),kind:'food'});const savedPets=f.state().notebookAdditions.pets,careId=pet(f).careDates[0].id;f.window.OverviewFloatingWindows.close('petCare');openSpanish(f);quizAnswers(f,{wrongFirst:true});submit(f,get(f,'spanishPracticeQuiz'));
    const progress=f.state().notebookAdditions.spanishPractice;assert.equal(progress.lastResult.score,5);assert.equal(progress.lastResult.total,6);assert.equal(progress.completedCount,1);assert.equal(progress.bestScore,5);
    assert.equal(get(f,'spanishPracticeCheck').disabled,true);assert.equal(get(f,'notebookSpanish').querySelectorAll('.spanish-practice-feedback[data-correct="false"]').length,1);assert.match(get(f,'notebookSpanish').textContent,/Правильный ответ: fui/);assert.match(get(f,'spanishPracticeResult').textContent,/5 из 6/);
    const saved=f.state(),r=revision(f);submit(f,get(f,'spanishPracticeQuiz'));assert.deepEqual(f.state(),saved);assert.equal(revision(f),r);assert.equal(f.state().notebookAdditions.spanishPractice.completedCount,1);
    reloaded=await createApp(saved);openSpanish(reloaded);assert.match(get(reloaded,'spanishPracticeResult').textContent,/5 из 6/);assert.deepEqual(reloaded.state().notebookAdditions.spanishPractice,progress);assert.deepEqual(reloaded.state().notebookAdditions.pets,savedPets);assert.equal(get(reloaded,'petCareToday').querySelectorAll('[data-pet-care-entry="'+careId+'"]').length,1);
    const P=f.window.MagicPlannerPersistence,backup=JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved});await P.switchAccount('qa-spanish-import');assert.equal(await P.importText(backup),true);assert.deepEqual(f.state().notebookAdditions.spanishPractice,progress);assert.deepEqual(f.state().notebookAdditions.pets,savedPets);assert.equal(P.hasConflict(),false);assert.deepEqual(unrelated(f),preserved);assert.deepEqual(f.errors,[]);assert.deepEqual(reloaded.errors,[]);
  }finally{f.close();reloaded?.close();}
});

test('Spanish invalid or failed submissions create no result and a successful retry preserves every other notebook branch',async()=>{
  const {f}=await seeded();try{
    const preserved=unrelated(f);openSpanish(f);const before=f.state(),r=revision(f);submit(f,get(f,'spanishPracticeQuiz'));assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.match(get(f,'spanishPracticeStatus').textContent,/всех шести/);
    quizAnswers(f);f.run('globalThis.qaOriginalSave=save;save=()=>false;');const undo=f.run('undoStack.length');submit(f,get(f,'spanishPracticeQuiz'));
    assert.deepEqual(f.state(),before);assert.equal(revision(f),r);assert.equal(f.run('undoStack.length'),undo);assert.match(get(f,'spanishPracticeStatus').textContent,/сохран/i);assert.equal(get(f,'spanishPracticeCheck').disabled,false);
    f.run('save=qaOriginalSave;');submit(f,get(f,'spanishPracticeQuiz'));assert.equal(f.state().notebookAdditions.spanishPractice.lastResult.score,6);assert.equal(f.state().notebookAdditions.spanishPractice.completedCount,1);assert.deepEqual(unrelated(f),preserved);assert.deepEqual(f.errors,[]);
  }finally{f.run('if(globalThis.qaOriginalSave)save=qaOriginalSave;');f.close();}
});

test('old Spanish controls cannot overwrite a newer result, a replaced draft or another account',async()=>{
  const {f}=await seeded();try{
    openSpanish(f);quizAnswers(f);const oldForm=get(f,'spanishPracticeQuiz'),oldReveal=get(f,'spanishPracticeReveal');
    click(f,'#spanishPracticeNewAttempt');const beforeDraft=f.state();submit(f,oldForm);assert.deepEqual(f.state(),beforeDraft);assert.equal(f.state().notebookAdditions.spanishPractice,undefined);
    quizAnswers(f);const staleForm=get(f,'spanishPracticeQuiz');f.run("state.notebookAdditions.spanishPractice=SpanishPracticeCore.setCard(undefined,{index:2,translationVisible:false});save();");const newer=f.state(),r=revision(f);submit(f,staleForm);oldReveal.click();assert.deepEqual(f.state(),newer);assert.equal(revision(f),r);
    f.window.PlannerSpanishPractice.render(true);const oldAccountForm=get(f,'spanishPracticeQuiz'),oldSelect=oldAccountForm.querySelector('select');await f.window.MagicPlannerPersistence.switchAccount('qa-spanish-new-owner');assert.equal(get(f,'overviewWindow-notebookSpanish').open,false);const fresh=f.state(),freshRevision=revision(f);oldSelect.value='a';change(f,oldSelect);submit(f,oldAccountForm);oldReveal.click();assert.deepEqual(f.state(),fresh);assert.equal(revision(f),freshRevision);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('a save callback that replaces the account cannot roll either feature into the new account',async()=>{
  for(const feature of ['pet','spanish']){
    const {f,d}=await seeded();try{
      if(feature==='pet'){f.window.PlannerPetCare.open('qa-barsik');get(f,'petCareTitle').value='Старый владелец';get(f,'petCareDate').value=plus(d,2);}
      else{openSpanish(f);quizAnswers(f);}
      f.run(`globalThis.qaOriginalSave=save;save=()=>{globalThis.qaAccountSwitch=MagicPlannerPersistence.switchAccount('qa-save-replacement-${feature}');globalThis.qaAfterAccountSwitch=MagicPlannerBridge.getState();return false;};`);
      submit(f,get(f,feature==='pet'?'petCareForm':'spanishPracticeQuiz'));await f.run('qaAccountSwitch');
      const expected=JSON.parse(f.run('JSON.stringify(qaAfterAccountSwitch)'));assert.deepEqual(f.state(),expected);assert.equal(f.window.MagicPlannerPersistence.getScope(),'account:qa-save-replacement-'+feature);assert.equal(f.run('undoStack.length'),0);assert.deepEqual(f.errors,[]);
    }finally{f.run('if(globalThis.qaOriginalSave)save=qaOriginalSave;');f.close();}
  }
});


test('named cats keep their coat in either card order and in the profile',async t=>{
 const {f}=await seeded();
 t.after(()=>f.window.close());
 f.run("state.notebookAdditions.pets[0].name='Барсик';state.notebookAdditions.pets[1].name='Рыся';renderAll()");
 const fur=selector=>f.document.querySelector(selector+' svg').style.getPropertyValue('--pet-fur');
 for(let i=0;i<2;i++){
  assert.equal(fur('[data-notebook-pet="qa-barsik"]'),'#9ba4ae');
  assert.equal(fur('[data-notebook-pet="qa-rys"]'),'#ef973f');
  f.run('state.notebookAdditions.pets.reverse();renderAll()');
 }
 f.document.querySelector('[data-notebook-pet="qa-barsik"] .pet-portrait').click();
 assert.equal(fur('#petProfileSource .pet-preview'),'#9ba4ae');
});
