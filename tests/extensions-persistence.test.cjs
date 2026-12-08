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
