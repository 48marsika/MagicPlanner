const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../regime-core.js');
const item=(id,days,props={})=>({id,title:id,detail:'',days,type:'weekly',optional:false,archived:false,amount:0,anchor:'2027-01-15',every:14,...props});
const cycle=()=>({start:'2027-01-01',end:'2027-02-27',review:'2027-02-28',
  rows:[item('strength',[0,3]),item('cardio',[1,2,4]),item('project',[0,1,2,3,4,5,6],{optional:true}),item('language',[1,3,4]),item('savings',[],{type:'interval',amount:2000})],checks:{}});
test('calendar is Monday-first with short first and last week',()=>{
  const c=C.validate(cycle());assert.equal(C.weekFor(c,'2026-12-22'),'2026-12-28');assert.equal(C.weekFor(c,'2027-01-04'),'2027-01-04');
  assert.equal(C.weekFor(c,'2027-02-28'),'2027-02-22');assert.equal(C.weekday('1969-12-29'),0);
  assert.equal(C.summarize(c,'2027-01-01').remaining,58);assert.equal(C.summarize(c,'2027-02-27').remaining,1);
  assert.equal(C.summarize(c,'2027-02-28').remaining,0);assert.equal(C.occurrence(c,c.rows[0],'2026-12-28'),false);
});
test('fortnightly payments, sports schedule, optional checkmarks and totals',()=>{
  const c=cycle();c.checks={cardio:['2027-01-01'],project:['2027-01-01'],savings:['2027-01-15','2027-01-29']};
  const first=C.summarize(c,'2027-01-01');
  assert.equal(first.doneDue,1);assert.equal(first.due,2);assert.equal(first.optional,1);
  const end=C.summarize(c,c.review);
  assert.deepEqual(end.rows.map(r=>r.plan),[16,25,58,25,4]);
  assert.equal(end.done,3);assert.equal(end.plan,70);assert.deepEqual(end.totalMoney,{done:4000,plan:8000});
  assert.equal(C.forDay(c.rows.at(-1),'2027-02-12'),true);assert.equal(C.forDay(c.rows.at(-1),'2027-02-13'),false);
});
test('rescheduling and archiving preserve checked dates',()=>{
  const c=cycle();c.checks.language=['2027-01-01'];c.rows[3].days=[3];
  assert.ok(C.occurrence(c,c.rows[3],'2027-01-01'));c.rows[3].archived=true;
  const r=C.summarize(c,c.review).rows.find(r=>r.id==='language');assert.equal(r.done,1);assert.equal(r.plan,1);
  c.start='2027-01-02';assert.equal(C.occurrence(c,c.rows[3],'2027-01-01'),false);
  c.start='2027-01-01';assert.equal(C.occurrence(c,c.rows[3],'2027-01-01'),true);
  assert.throws(()=>C.validate({...c,review:c.end}));assert.throws(()=>C.validate({...c,checks:{invalid:['2027-02-02']}}));
});
test('private preset creates a clean cycle and cannot carry old checkmarks',()=>{
  const data={start:'2027-03-01',end:'2027-03-30',review:'2027-03-31',
    rows:[['Чтение','20 минут',[0,2,4],1],['Резерв','',null,0,2000,'2027-03-05',14]],
    checks:{'preset-1':['2027-03-01']}};
  const encoded=Buffer.from(JSON.stringify(data),'utf8').toString('base64url');
  const actual=C.decodePreset(encoded);
  assert.deepEqual(actual.checks,{});
  assert.equal(actual.rows[0].optional,true);
  assert.equal(actual.rows[1].type,'interval');
  assert.equal(C.forDay(actual.rows[1],'2027-03-19'),true);
  assert.throws(()=>C.decodePreset('cannot#parse'));
});
