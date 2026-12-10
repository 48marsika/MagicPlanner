const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../persistence.js');
const defaults={settings:{title:'Планнер'},week:{Понедельник:[]}};
const clone=value=>JSON.parse(JSON.stringify(value));
const training=()=>({id:'course-one',name:'Курс',url:'https://example.com/course',month:'2026-12',priceCents:123456,context:'work',done:false,extension:{keep:true}});
const event=()=>({id:'schedule-one',title:'Урок',date:'2026-12-08',startMinute:600,durationMinutes:45,notes:'Материалы',status:'scheduled',revision:0,createdAt:'2026-12-08T06:00:00.000Z'});
const populated=()=>({...clone(defaults),developmentItems:[training()],scheduleEntries:[event()]});

test('new development table and movable schedule roundtrip with exact values and metadata',()=>{
  const saved=populated(),before=clone(saved);
  assert.deepEqual(core.validateState(saved,defaults),saved);
  assert.deepEqual(core.parseBackup(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved}),defaults),saved);
  assert.deepEqual(saved,before);
  assert.deepEqual(core.validateState(defaults,defaults),defaults);
  assert.equal('developmentItems' in defaults,false);assert.equal('scheduleEntries' in defaults,false);
});
test('development validation rejects unsafe links and invalid amounts, months and ready flags',()=>{
  for(const [key,value]of [['url','javascript:alert(1)'],['url','data:text/html,test'],['month','2026-13'],['month','1899-12'],['priceCents',1.2],['priceCents',-1],['done','yes'],['context','other'],['name','  ']]){
    const saved=populated();saved.developmentItems[0][key]=value;assert.throws(()=>core.validateState(saved,defaults));
  }
  const duplicate=populated();duplicate.developmentItems.push(training());assert.throws(()=>core.validateState(duplicate,defaults));
});
test('schedule validates real dates and bounded times while preserving cancellations',()=>{
  for(const [key,value]of [['date','2026-02-29'],['startMinute',-1],['startMinute',1439],['durationMinutes',4],['durationMinutes',900],['revision',-1],['revision',1.5],['status','maybe']]){
    const saved=populated();saved.scheduleEntries[0][key]=value;assert.throws(()=>core.validateState(saved,defaults));
  }
  const saved=populated();Object.assign(saved.scheduleEntries[0],{date:'2028-02-29',startMinute:1435,durationMinutes:5,status:'cancelled'});
  assert.deepEqual(core.validateState(saved,defaults),saved);
  const duplicate=populated();duplicate.scheduleEntries.push(event());assert.throws(()=>core.validateState(duplicate,defaults));
});
test('weekly series, personal category, colors and targeted exceptions roundtrip without materializing occurrences',()=>{
  const saved=populated(),item=saved.scheduleEntries[0];
  Object.assign(item,{date:'2026-12-07',recurrence:'weekly',kind:'work',color:'blue',importSource:'private-week',importKey:'day-0-at-1000',importStartWeek:'2026-12-07',importGroup:'Моя неделя',exceptions:{'2026-12-14':{revision:1,date:'2026-12-16',startMinute:660,durationMinutes:50,color:'green',kind:'personal'},'2026-12-21':{revision:0,deleted:true}}});
  const before=clone(saved);assert.deepEqual(core.validateState(saved,defaults),saved);assert.deepEqual(saved,before);assert.equal(saved.scheduleEntries.length,1);
  assert.deepEqual(core.parseBackup(JSON.stringify(saved),defaults),saved);
});
test('weekly validation rejects invalid repeats, unsafe colors and malformed exception anchors before restoration',()=>{
  const weekly=()=>{const saved=populated();Object.assign(saved.scheduleEntries[0],{date:'2026-12-07',recurrence:'weekly',kind:'personal',color:'pink',exceptions:{'2026-12-14':{revision:0}}});return saved;};
  for(const [key,value]of [['recurrence','daily'],['color','red;background:url(test)'],['kind','anything'],['importSource','only-one-label']]){const saved=weekly();saved.scheduleEntries[0][key]=value;assert.throws(()=>core.validateState(saved,defaults));}
  for(const [anchor,override]of [['2026-12-08',{revision:0}],['2026-11-30',{revision:0}],['2026-12-14',{revision:-1}],['2026-12-14',{revision:0,startMinute:1400,durationMinutes:60}],['2026-12-14',{revision:0,deleted:'yes'}]]){const saved=weekly();saved.scheduleEntries[0].exceptions={[anchor]:override};assert.throws(()=>core.validateState(saved,defaults));}
});
test('lesson student IDs and local catalog roundtrip while a personal occurrence can explicitly clear a series student',()=>{
  const saved=populated();saved.scheduleStudents=[{id:'pupil-1',name:'Ученик А'}];
  Object.assign(saved.scheduleEntries[0],{date:'2026-12-07',kind:'work',recurrence:'weekly',studentSource:'planner',studentId:'pupil-1',studentName:'Ученик А',exceptions:{'2026-12-14':{revision:0,kind:'personal',studentSource:null,studentId:null,studentName:null}}});
  assert.deepEqual(core.validateState(saved,defaults),saved);
  assert.deepEqual(core.parseBackup(JSON.stringify(saved),defaults),saved);
  const journal=clone(saved);Object.assign(journal.scheduleEntries[0],{studentSource:'journal',studentId:'journal-pupil'});assert.deepEqual(core.validateState(journal,defaults),journal);
  const legacy=clone(journal);legacy.scheduleEntries[0].kind='personal';assert.deepEqual(core.validateState(legacy,defaults),legacy);
});
test('malformed catalogs and mismatched student references are rejected',()=>{
  for(const students of [[{id:'same',name:'А'},{id:'same',name:'Б'}],[{id:'bad id',name:'А'}],[{id:'p1',name:' '}]] ){
    const saved=populated();saved.scheduleStudents=students;assert.throws(()=>core.validateState(saved,defaults));
  }
  for(const patch of [{studentId:'p1'},{studentSource:'journal'},{studentSource:'secret-key',studentId:'p1'},{studentName:'Без ссылки'}]){
    const saved=populated();Object.assign(saved.scheduleEntries[0],patch);assert.throws(()=>core.validateState(saved,defaults));
  }
});
