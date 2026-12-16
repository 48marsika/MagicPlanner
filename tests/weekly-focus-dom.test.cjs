const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,submit}=require('./app-fixture.cjs');

const first='2026-09-07',second='2026-09-14';
const fields=f=>[...f.document.querySelectorAll('#plannerWeekFocusRows textarea')];
const boxes=f=>[...f.document.querySelectorAll('#plannerWeekFocusRows input[type=checkbox]')];
const marks=f=>boxes(f).map(box=>box.checked);
const stored=f=>JSON.parse(f.window.localStorage.getItem('magic-planner:v5:state:local'));
const save=f=>submit(f,f.document.querySelector('#plannerWeekFocusForm'));
function week(f,monday){
  // Change only the isolated planner clock, not the test runner's clock.
  f.run(`window.realDate ||= Date;
    window.Date=class extends realDate {constructor(...args){super(...(args.length?args:['${monday}T12:00:00Z']))}};
    PlannerFocusHabits.renderWeekFocus()`);
}
function type(f,index,text){
  const field=fields(f)[index];
  field.focus();
  field.value=text;
  field.dispatchEvent(new f.window.Event('input',{bubbles:true}));
}

test('opening and re-rendering preserve legacy whitespace and separators, marks survive storage and reload per week',async()=>{
  const long='Фрагмент '.repeat(260);
  const raw='  Начало  \r\n\r\nПовтор\rПовтор\n'+long+'\n';
  const weeklyFocus={[first]:raw,[second]:raw};
  const f=await createApp({settings:{},week:{},weeklyFocus});
  let saved;
  try{
    const before=f.state(),revision=stored(f).revision;
    week(f,first);
    f.run('renderAll();PlannerFocusHabits.renderWeekFocus()');
    assert.deepEqual(fields(f).map(e=>e.value),['  Начало  ','','Повтор','Повтор',long,'']);
    assert.deepEqual(marks(f),[false,false,false,false,false,false]);
    save(f);
    assert.deepEqual(f.state(),before);
    assert.equal(stored(f).revision,revision);
    boxes(f)[3].click();
    assert.deepEqual(stored(f).state.weeklyFocus,weeklyFocus);
    assert.ok(stored(f).state.weeklyFocusChecks[first]);
    assert.deepEqual(marks(f),[false,false,false,true,false,false]);
    week(f,second);
    assert.deepEqual(marks(f),[false,false,false,false,false,false]);
    boxes(f)[2].click();
    saved=stored(f).state;
    assert.deepEqual(saved.weeklyFocus,weeklyFocus);
    assert.deepEqual(saved.settings,before.settings);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
  const reloaded=await createApp(saved);
  try{
    week(reloaded,first);
    assert.deepEqual(marks(reloaded),[false,false,false,true,false,false]);
    boxes(reloaded)[3].click();
    assert.deepEqual(marks(reloaded),[false,false,false,false,false,false]);
    week(reloaded,second);
    assert.deepEqual(marks(reloaded),[false,false,true,false,false,false]);
    assert.deepEqual(stored(reloaded).state.weeklyFocus,weeklyFocus);
    assert.deepEqual(reloaded.errors,[]);
  }finally{reloaded.close();}
});

test('inserting before a checked duplicate and appending a task keep the mark on the original occurrence',async()=>{
  const f=await createApp({settings:{},week:{},weeklyFocus:{[first]:'Пункт\nПункт'}});
  try{
    week(f,first);
    boxes(f)[1].click();
    const target=fields(f)[1];
    target.focus();
    target.setSelectionRange(0,0);
    target.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    assert.deepEqual(fields(f).map(e=>e.value),['Пункт','','Пункт']);
    type(f,1,'  Вставка ');
    click(f,'#plannerWeekFocusAdd');
    type(f,3,'Конец');
    save(f);
    assert.equal(stored(f).state.weeklyFocus[first],'Пункт\n  Вставка \nПункт\nКонец');
    week(f,second);
    week(f,first);
    assert.deepEqual(marks(f),[false,false,true,false]);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('an old checkbox cannot overwrite a more recent weekly note or inherit its position',async()=>{
  const f=await createApp({settings:{},week:{},weeklyFocus:{[first]:'Первая\nВторая'}});
  try{
    week(f,first);
    boxes(f)[1].click();
    const old=boxes(f)[0];
    f.run(`state.weeklyFocus['${first}']='Новая\\nДругая'`);
    const before=f.state(),revision=stored(f).revision;
    old.click();
    assert.deepEqual(f.state(),before);
    assert.equal(stored(f).revision,revision);
    week(f,second);
    week(f,first);
    assert.deepEqual(fields(f).map(e=>e.value),['Новая','Другая']);
    assert.deepEqual(marks(f),[false,false]);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('paste, edit and delete preserve other marks and ignore controls from a replaced snapshot',async()=>{
  const f=await createApp({settings:{},week:{},weeklyFocus:{[first]:'Один\r\nДва'}});
  try{
    week(f,first);
    boxes(f)[0].click();boxes(f)[1].click();
    const firstField=fields(f)[0];
    firstField.setSelectionRange(4,4);
    const paste=new f.window.Event('paste',{cancelable:true,bubbles:true});
    Object.defineProperty(paste,'clipboardData',{value:{getData:()=>'\n\n Новый \r\nЕщё'}});
    firstField.dispatchEvent(paste);
    assert.deepEqual(marks(f),[true,false,false,false,true]);
    const blank=fields(f)[1];
    blank.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true}));
    assert.equal(fields(f).length,5,'Backspace alone cannot remove a row');
    blank.closest('.week-focus-line').querySelector('[data-focus-confirm]').click();
    type(f,0,'');
    assert.equal(marks(f)[0],false,'clearing an item clears its mark before reusing the row');
    type(f,0,'Заменённый пункт');
    save(f);
    assert.equal(stored(f).state.weeklyFocus[first],'Заменённый пункт\n Новый \r\nЕщё\r\nДва');
    assert.deepEqual(marks(f),[false,false,false,true]);
    const detached=boxes(f)[3];
    f.run('MagicPlannerBridge.setState({...state,weeklyFocus:{},weeklyFocusChecks:{}},{persist:false})');
    const before=f.state();
    detached.click();
    assert.deepEqual(f.state(),before);
    assert.deepEqual(fields(f).map(e=>e.value),['']);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
