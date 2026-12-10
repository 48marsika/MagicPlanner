const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const source=fs.readFileSync(path.join(__dirname,'../schedule-lesson-students.js'),'utf8');
const copy=value=>JSON.parse(JSON.stringify(value));
function fixture(t){
  const dom=new JSDOM('<dialog id="plannerScheduleEditorDialog"><form id="plannerScheduleForm"><label>Тип<select name="kind"><option value="work">Урок</option><option value="personal">Личное</option></select></label><label>Название<input name="title"></label></form></dialog>',{url:'https://planner.test/',runScripts:'outside-only'});t.after(()=>dom.window.close());
  const w=dom.window;w.state={scheduleEntries:[],treasury:{funds:[],transactions:[]}};w.activeScope='account:alice';w.studentJournalAccount='alice';w.studentBalanceRows=[];
  w.MagicPlannerPersistence={getScope:()=>w.activeScope};w.links=[];w.readStudentBalanceLinks=()=>w.links;
  w.journalDisplayName=(link,student)=>link.alias||student?.name||link.journalName||'';
  w.writeStudentBalanceLinks=links=>{w.links=links};w.updateStudentJournalFromCloud=()=>{};w.renderStudentBalance=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  w.eval(source);w.initScheduleLessonStudents();const form=w.document.getElementById('plannerScheduleForm'),api=w.ScheduleLessonStudents;
  const open=(entry={})=>{form.reset();form.elements.kind.value=entry.kind||'work';form.elements.title.value=entry.title||'';api.open(form,entry);w.document.getElementById('plannerScheduleEditorDialog').showModal();};
  const select=value=>{form.elements.lessonStudent.value=value;form.elements.lessonStudent.dispatchEvent(new w.Event('change',{bubbles:true}));};
  const newName=value=>{form.elements.lessonStudentNewName.value=value;form.elements.lessonStudentNewName.dispatchEvent(new w.Event('input',{bubbles:true}));};
  return {dom,w,api,form,open,select,newName};
}
test('journal catalog is account-scoped and exports only safe identities and names',t=>{
  const f=fixture(t);f.w.links=[{id:'journal-one',key:'never-export-secret',alias:'Ученик A',journalName:'Другое имя'}];f.w.studentBalanceRows=[{id:'journal-one',student:{name:'Имя из журнала',price:999,months:{private:true}}}];
  assert.deepEqual(copy(f.api.catalog()),[{source:'journal',id:'journal-one',name:'Ученик A'}]);
  assert.doesNotMatch(JSON.stringify(f.api.catalog()),/secret|999|months|price/);
  f.w.activeScope='account:bob';assert.deepEqual(copy(f.api.catalog()),[]);
});
test('new lessons require an explicit selection while legacy unbound work events remain editable',t=>{
  const f=fixture(t);f.open({kind:'work'});assert.throws(()=>f.api.collect(f.form),/Выбери ученика/);
  f.open({id:'legacy',kind:'work',title:'Сохранённый урок'});assert.deepEqual(copy(f.api.collect(f.form)),{studentSource:null,studentId:null,studentName:null});
  f.form.elements.kind.value='personal';assert.deepEqual(copy(f.api.collect(f.form)),{studentSource:null,studentId:null,studentName:null});
});
test('selecting by stable ID supports rename and auto-title stops after manual input',t=>{
  const f=fixture(t);f.w.state.scheduleStudents=[{id:'student-a',name:'Ученик A'},{id:'student-b',name:'Ученик B'}];f.open({kind:'work'});f.select('planner:student-a');
  assert.equal(f.form.elements.title.value,'Ученик A');assert.equal(f.api.collect(f.form).studentId,'student-a');
  f.w.state.scheduleStudents[0].name='Новое имя A';assert.equal(f.api.collect(f.form).studentId,'student-a');assert.equal(f.api.collect(f.form).studentName,'Новое имя A');
  f.form.elements.title.value='Моя тема урока';f.form.elements.title.dispatchEvent(new f.w.Event('input',{bubbles:true}));f.select('planner:student-b');assert.equal(f.form.elements.title.value,'Моя тема урока');
});
test('new planner student is created only after the synchronous event write succeeds and never mutates finances',t=>{
  const f=fixture(t),before=JSON.stringify(f.w.state.treasury);f.open({kind:'work'});f.select('new');f.newName('Ученик C');
  const reference=copy(f.api.collect(f.form));assert.equal('scheduleStudents' in f.w.state,false);assert.equal(f.form.elements.title.value,'Ученик C');
  assert.throws(()=>f.api.commit(f.form,{kind:'work',...reference},()=>{throw new Error('Core validation failed')}),/Core validation/);assert.equal('scheduleStudents' in f.w.state,false);
  const result=f.api.commit(f.form,{kind:'work',...reference},()=>({id:'draft-event'}));assert.equal(result.id,'draft-event');
  assert.deepEqual(copy(f.w.state.scheduleStudents),[{id:reference.studentId,name:'Ученик C'}]);assert.equal(JSON.stringify(f.w.state.treasury),before);
});
test('cancelled drafts create no student and identical names are not merged',t=>{
  const f=fixture(t);f.w.state.scheduleStudents=[{id:'existing',name:'Ученик A'}];f.open({kind:'work'});f.select('new');f.newName('Ученик A');f.w.document.getElementById('plannerScheduleEditorDialog').close();
  assert.equal(f.w.state.scheduleStudents.length,1);assert.throws(()=>f.api.collect(f.form),/изменились/);
  f.open({kind:'work'});f.select('new');f.newName('Ученик A');const reference=f.api.collect(f.form);f.api.commit(f.form,{kind:'work',...reference},()=>true);assert.equal(f.w.state.scheduleStudents.length,2);assert.notEqual(f.w.state.scheduleStudents[1].id,'existing');
});
test('disconnected historical bindings retain their ID and snapshot without recreating a student',t=>{
  const f=fixture(t);f.open({id:'event-one',kind:'work',title:'Исторический урок',studentSource:'journal',studentId:'deleted-link',studentName:'Ученик D'});
  assert.match(f.form.elements.lessonStudent.selectedOptions[0].textContent,/связь недоступна/);assert.deepEqual(copy(f.api.collect(f.form)),{studentSource:'journal',studentId:'deleted-link',studentName:'Ученик D'});
  f.api.commit(f.form,{kind:'work',...f.api.collect(f.form)},()=>true);assert.equal('scheduleStudents' in f.w.state,false);
});
test('mode drafts retain an unsaved new student in memory while personal storage fields become tombstones',t=>{
  const f=fixture(t);f.open({kind:'work'});f.select('new');f.newName('Черновик E');const lesson=f.api.collect(f.form,{draft:true});
  f.form.elements.kind.value='personal';f.api.open(f.form,{kind:'personal',...lesson});const personal=f.api.collect(f.form,{draft:true});assert.equal(personal.studentId,null);assert.equal(personal.studentSource,null);assert.equal(personal.studentName,null);
  f.form.elements.kind.value='work';f.api.open(f.form,{kind:'work',...personal});const restored=f.api.collect(f.form);assert.equal(restored.studentId,lesson.studentId);assert.equal(restored.studentName,'Черновик E');assert.equal('scheduleStudents' in f.w.state,false);
});
test('account replacement invalidates selections and stale commit never calls the event writer',t=>{
  const f=fixture(t);f.open({kind:'work'});f.select('new');f.newName('Черновик A');const reference=copy(f.api.collect(f.form));
  f.w.activeScope='account:bob';f.w.state={scheduleEntries:[]};let calls=0;assert.throws(()=>f.api.commit(f.form,{kind:'work',...reference},()=>{calls++}),/изменились/);assert.equal(calls,0);assert.equal('scheduleStudents' in f.w.state,false);
  f.w.document.dispatchEvent(new f.w.CustomEvent('planner:scope-change'));assert.equal(f.form.querySelector('[data-lesson-student-panel]').hidden,true);assert.equal(f.form.elements.lessonStudent.options.length,0);
});
test('switching a disconnected historical lesson to personal and back preserves the original binding draft',t=>{
  const f=fixture(t);f.open({id:'historic',kind:'work',title:'Исторический урок',studentSource:'planner',studentId:'removed-planner-student',studentName:'Ученик F'});
  const lesson=f.api.collect(f.form,{draft:true});f.form.elements.kind.value='personal';f.api.open(f.form,{id:'historic',kind:'personal',...lesson});const personal=f.api.collect(f.form,{draft:true});
  f.form.elements.kind.value='work';f.api.open(f.form,{id:'historic',kind:'work',...personal});
  assert.deepEqual(copy(f.api.collect(f.form)),{studentSource:'planner',studentId:'removed-planner-student',studentName:'Ученик F'});
});
test('journal alias changes update the open selector without exposing source keys',t=>{
  const f=fixture(t);f.w.writeStudentBalanceLinks([{id:'journal-a',key:'secret-a',alias:'Ученик A'}]);f.open({kind:'work'});f.select('journal:journal-a');
  f.w.writeStudentBalanceLinks([{id:'journal-a',key:'secret-b',alias:'Переименованный ученик'}]);assert.match(f.form.elements.lessonStudent.selectedOptions[0].textContent,/Переименованный/);assert.equal(f.api.collect(f.form).studentId,'journal-a');assert.doesNotMatch(JSON.stringify(f.api.catalog()),/secret-/);
});
