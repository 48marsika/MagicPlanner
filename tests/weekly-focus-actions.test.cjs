const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,submit}=require('./app-fixture.cjs');

const week='2026-09-14',prior='2026-09-07';
const seed=text=>({settings:{},week:{},weeklyFocus:{[week]:text,[prior]:'  Другая неделя  \r\n'}});
const rows=f=>[...f.document.querySelectorAll('#plannerWeekFocusRows .week-focus-line')];
const values=f=>rows(f).map(row=>row.querySelector('textarea').value);
const marks=f=>rows(f).map(row=>row.querySelector('input[type=checkbox]').checked);
const button=(f,i,action)=>rows(f)[i].querySelector('button[data-focus-'+action+']');
function remove(f,i){
  const before=stored(f).revision;
  button(f,i,'delete').click();
  assert.equal(stored(f).revision,before);
  assert.equal(button(f,i,'confirm').textContent,'Удалить');
  assert.equal(f.document.activeElement,button(f,i,'cancel'));
  button(f,i,'confirm').click();
}
const stored=f=>JSON.parse(f.window.localStorage.getItem('magic-planner:v5:state:local'));
function undo(f){
  const control=f.document.querySelector('#plannerWeekFocusForm button#plannerWeekFocusUndo');
  assert.ok(control&&!control.hidden&&!control.disabled);
  assert.equal(control.textContent,'Отменить удаление');
  control.click();
}
function show(f,date=week){
  f.run("window.originalDate ||= Date; window.Date=class extends originalDate {constructor(...args){super(...(args.length?args:['"+date+"T12:00:00Z']))}}; PlannerFocusHabits.renderWeekFocus()");
}

test('edit focuses only the chosen field and manual save preserves adjacent checks and empty lines',async()=>{
  const f=await createApp(seed(' Начало \r\n\r\nЗадача\nКонец'));
  try{
    show(f);
    rows(f)[0].querySelector('input').click();
    const before=stored(f).revision,field=rows(f)[2].querySelector('textarea');
    for(const [i,row] of rows(f).entries()){
      for(const [action,label] of [['edit','Изменить'],['delete','Удалить']]){
        const control=button(f,i,action);
        assert.ok(row.contains(control)&&control.type==='button'&&!control.hidden);
        assert.equal(control.getAttribute('aria-label'),label+' строку '+(i+1));
        assert.equal(control.title,label);
        assert.equal(control.textContent.trim(),'');
        assert.ok(control.querySelector('svg[aria-hidden="true"][focusable="false"] path[d]'));
      }
    }
    button(f,1,'delete').click();
    button(f,1,'cancel').click();
    assert.deepEqual(values(f),[' Начало ','','Задача','Конец']);
    button(f,2,'edit').click();
    assert.equal(f.document.activeElement,field);
    assert.equal(stored(f).revision,before);
    field.value=' Обновить ';
    field.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    submit(f,f.document.querySelector('#plannerWeekFocusForm'));
    assert.deepEqual(stored(f).state.weeklyFocus,seed(' Начало \r\n\r\n Обновить \nКонец').weeklyFocus);
    assert.deepEqual(marks(f),[true,false,false,false]);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('delete and undo distinguish duplicate rows, persist the exact text and retain the correct check after reload',async()=>{
  const raw='  Начало  \r\n\r\nПовтор\r\nПовтор\r\nКонец\rХвост\n';
  const f=await createApp(seed(raw));
  let saved;
  try{
    show(f);
    rows(f)[3].querySelector('input').click();
    const before=stored(f).state;
    remove(f,3);
    assert.deepEqual(marks(f),[false,false,false,false,false,false]);
    undo(f);
    assert.deepEqual(stored(f).state.weeklyFocus,before.weeklyFocus);
    assert.deepEqual(stored(f).state.weeklyFocusChecks,before.weeklyFocusChecks);
    assert.deepEqual(marks(f),[false,false,false,true,false,false,false]);
    remove(f,2);
    assert.equal(button(f,2,'edit').getAttribute('aria-label'),'Изменить строку 3');
    assert.equal(button(f,2,'delete').getAttribute('aria-label'),'Удалить строку 3');
    saved=stored(f).state;
    assert.deepEqual(saved.weeklyFocus,seed(raw.replace('Повтор\r\n','')).weeklyFocus);
    assert.deepEqual(marks(f),[false,false,true,false,false,false]);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
  const reloaded=await createApp(saved);
  try{
    show(reloaded);
    assert.deepEqual(values(reloaded),['  Начало  ','','Повтор','Конец','Хвост','']);
    assert.deepEqual(marks(reloaded),[false,false,true,false,false,false]);
    assert.deepEqual(reloaded.errors,[]);
  }finally{reloaded.close();}
});

test('first, last and sole row deletion and undo preserve the editor and exact boundaries',async()=>{
  const f=await createApp(seed('А\r\nБ'));
  try{
    show(f);
    rows(f)[1].querySelector('input').click();
    remove(f,1);
    assert.equal(stored(f).state.weeklyFocus[week],'А');
    undo(f);
    assert.equal(stored(f).state.weeklyFocus[week],'А\r\nБ');
    remove(f,0);
    assert.equal(stored(f).state.weeklyFocus[week],'Б');
    assert.deepEqual(marks(f),[true]);
    remove(f,0);
    assert.deepEqual(values(f),['']);
    assert.equal(stored(f).state.weeklyFocus?.[week]??'','');
    undo(f);
    assert.deepEqual(stored(f).state.weeklyFocus,seed('Б').weeklyFocus);
    assert.deepEqual(marks(f),[true]);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('detached actions cannot alter a different week or a replacement snapshot',async()=>{
  const f=await createApp(seed('А\nБ'));
  try{
    show(f);
    button(f,0,'delete').click();
    const oldWeek=button(f,0,'confirm');
    show(f,prior);
    const before=f.state(),revision=stored(f).revision;
    oldWeek.click();
    assert.deepEqual(f.state(),before);
    button(f,0,'delete').click();
    const oldState=button(f,0,'confirm');
    f.run('MagicPlannerBridge.setState({...state,weeklyFocus:{"2026-09-07":"Новая запись"}},{persist:false})');
    oldState.click();
    assert.deepEqual(values(f),['Новая запись']);
    assert.equal(stored(f).revision,revision);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('Undo retains later edits, marks, empty lines and a CR followed by an empty LF row',async()=>{
  const f=await createApp(seed('А\rБ\n\nВ'));
  try{
    show(f);
    const first=rows(f)[0].querySelector('textarea');
    first.setSelectionRange(1,1);
    first.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true}));
    assert.deepEqual(values(f),['А','Б','','В']);
    remove(f,1);
    assert.deepEqual(stored(f).state.weeklyFocus[week].split(/\r\n|\r|\n/),['А','','В']);
    rows(f)[2].querySelector('input').click();
    button(f,2,'edit').click();
    const field=rows(f)[2].querySelector('textarea');
    field.value=' Обновлено ';
    field.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    undo(f);
    assert.equal(stored(f).state.weeklyFocus[week],'А\rБ\n\n Обновлено ');
    assert.deepEqual(marks(f),[false,false,false,true]);
    assert.deepEqual(values(f),['А','Б','',' Обновлено ']);
    assert.equal(f.document.querySelectorAll('#plannerWeekFocusText').length,1);
    assert.equal(f.document.querySelector('#plannerWeekFocusUndo'),null);
    remove(f,3);
    f.document.querySelector('#plannerWeekFocusAdd').click();
    rows(f)[3].querySelector('textarea').value='Дополнение';
    undo(f);
    assert.equal(stored(f).state.weeklyFocus[week],'А\rБ\n\n Обновлено \nДополнение');
    assert.deepEqual(marks(f),[false,false,false,true,false]);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
