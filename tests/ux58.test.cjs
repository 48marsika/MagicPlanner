const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change}=require('./app-fixture.cjs');
const core=require('../persistence.js');
const home=require('../home-routines.js');

test('compare changes with identical counts and group display separately',()=>{
  const a={settings:{theme:'light'},scheduleEntries:[{id:'lesson',date:'2026-12-01',startMinute:600}],expenseBudgets:{'2026-12':{expenses:[{id:'purchase',date:'2026-12-01',amountCents:10000}]}}};
  const b=structuredClone(a);b.settings.theme='dark';
  assert.deepEqual(core.compareVersions(a,b).records,[]);
  b.expenseBudgets['2026-12'].expenses[0].amountCents=12000;b.scheduleEntries[0].startMinute=610;
  const diff=core.compareVersions(a,b);
  assert.match(diff.payments[0],/100 ₽ → .*120 ₽/);assert.match(diff.examples[0],/10:00 → .*10:10/);
});
test('a set for a break respects the total minutes, due dates and history',()=>{
  const make=(id,n,history=[])=>({id,room:'A',effortMinutes:n,intervalDays:7,history});
  const rows=[make('a',5),make('b',10),make('c',15),make('d',5,[{date:'2026-12-14'}])];
  assert.deepEqual(home.chooseBundle(rows,15,'2026-12-14'),{ids:['a','b'],remaining:0});
  assert.equal(home.chooseBundle(rows,60,'2026-12-14').remaining,30);
});
test('day controls, profiles, habit range, review deck and inbox use the real sources',async()=>{
  const f=await createApp();
  try{
    const get=id=>f.document.getElementById(id);
    f.run(`state.learningWorkspace={version:1,courses:[],reviews:Array.from({length:7},(_,i)=>({id:'review-'+i,dueDate:i===6?'2099-12-20':'2024-12-01',question:'Q'+i,answer:'A'+i,sourceRef:null}))};state.inbox=[{text:'Move me',done:false,id:'move-first'}];renderAll();`);
    const before=f.state();
    click(f,'#plannerTodayMode');assert.equal(get('plannerTodayScheduleScroll').hidden,false);
    click(f,'#plannerTodayMode');assert.equal(get('plannerAgenda').hidden,false);
    click(f,'#habitRange');assert.equal(get('plannerHabitsMonthHead').querySelectorAll('th:not([hidden])').length,9);
    click(f,'#habitRange');
    get('localLayout').value='day';change(f,get('localLayout'));assert.equal(f.document.body.dataset.overviewStart,'day');
    get('localFont').value='large';change(f,get('localFont'));assert.equal(f.document.body.dataset.readingSize,'large');
    assert.deepEqual(f.state(),before);
    assert.equal(get('learningFive').textContent,'Повторить 5');click(f,'#learningFive');
    for(let i=0;i<5;i++){
      const answer=get('learningPractice').querySelector('.learning-review-answer');
      assert.equal(answer.hidden,true);assert.equal(answer.textContent,'A'+i);
      click(f,'#learningPractice .learning-actions button');assert.equal(answer.hidden,false);
      click(f,'#learningPractice .learning-actions button');
    }
    assert.equal(get('practiceTitle').textContent,'Повторение завершено');
    assert.equal(f.state().learningWorkspace.reviews.filter(r=>r.lastReviewed).length,5);
    get('learningPractice').close();
    const select=f.document.querySelector('#plannerSectionTasks-other .life-task-row select');
    select.value='misc';change(f,select);
    assert.equal(f.state().inbox[0].plannerSection,'misc');assert.equal(f.state().inbox.length,1);
    assert.equal(f.document.body.dataset.view,'misc');assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
