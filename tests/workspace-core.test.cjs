const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../workspace.js');

test('month calendar maps named weekdays independently of JSON insertion order and includes scheduled tasks',()=>{
  const entries=core.monthTasks({weekStart:'2026-12-07',week:{'Вторник':[{text:'Tuesday',done:false}],'Понедельник':[{text:'Monday',done:true}]},weekHistory:[{start:'2026-12-07',tasks:{'Понедельник':[{text:'old duplicate'}]}}],scheduledWeekTasks:[{date:'2026-12-15',task:{text:'Moved to next week',done:false}},{date:'2027-01-01',task:{text:'Other month'}}]},'2026-12');
  assert.deepEqual(entries.map(row=>[row.date,row.title]),[['2026-12-07','Monday'],['2026-12-08','Tuesday'],['2026-12-15','Moved to next week']]);
});

test('important dates reject impossible dates before state mutation',()=>{
  assert.equal(core.eventInput({title:'Invalid',date:'2026-02-29'}),null);
  assert.equal(core.eventInput({title:'Invalid',date:'2026-04-31'}),null);
  assert.deepEqual(core.eventInput({title:'  Leap  ',date:'2028-02-29',note:'  Note  '}),{title:'Leap',date:'2028-02-29',note:'Note'});
});
