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
  assert.deepEqual(end.rows.map(r=>r.plan),[16,25,0,25,4]);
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
test('moving an occurrence counts once, with its original rule and mark',()=>{
  const c=cycle();
  C.setException(c,'strength','2027-01-07','move','2027-01-09');
  const moved=C.schedule(c).byOrigin.get('strength@2027-01-07');
  assert.equal(moved.shown,'2027-01-09');assert.equal(moved.origin,'2027-01-07');
  assert.equal(C.schedule(c).byShown.get('2027-01-07').some(e=>e.row.id==='strength'),false);
  assert.throws(()=>C.setException(c,'strength','2027-01-07','move','2027-01-11'),/уже есть/);
  assert.equal(C.summarize(c,'2027-01-08').plan,C.summarize(cycle(),'2027-01-08').plan);
  c.checks.strength=['2027-01-07'];
  assert.equal(C.summarize(c,'2027-01-09').done,1);
  assert.throws(()=>C.setException(c,'strength','2027-01-07','pause'),/Сними/);
});
test('day pause excludes rest, keeps checks, and undo retains earlier per-item pauses and moves',()=>{
  const c=cycle();
  C.setException(c,'strength','2027-01-07','move','2027-01-09');
  C.setException(c,'project','2027-01-09','pause');
  c.checks.cardio=['2027-01-08'];
  C.dayPause(c,'2027-01-09');
  assert.equal(C.schedule(c).byOrigin.get('strength@2027-01-07').paused,true);
  assert.equal(C.summarize(c,'2027-01-10').plan,C.summarize(cycle(),'2027-01-10').plan-1);
  assert.equal(C.summarize(c,'2027-01-10').done,1);
  assert.equal(C.summarize(c,'2027-01-10').paused,2);
  assert.equal(C.summarize(c,'2027-01-10').moved,1);
  C.dayPause(c,'2027-01-09',true);
  assert.equal(C.schedule(c).byOrigin.get('strength@2027-01-07').shown,'2027-01-09');
  assert.equal(C.summarize(c,'2027-01-10').paused,1);
});
test('effective dates keep January stats and checkmarks, even after multiple future edits',()=>{
  const c=cycle();
  c.checks.language=['2027-01-01'];
  const b={...c,rows:c.rows.map(r=>r.id==='language'?{...r,title:'new',days:[0],optional:true}:r)};
  const edited=C.versionEdit(c,b,'2027-02-01');
  assert.deepEqual(C.rowsOn(edited,'2027-01-31').find(r=>r.id==='language').days,[1,3,4]);
  assert.deepEqual(C.rowsOn(edited,'2027-02-01').find(r=>r.id==='language').days,[0]);
  assert.equal(C.summarize(edited,'2027-01-15').due,C.summarize(c,'2027-01-15').due);
  assert.equal(C.summarize(edited,'2027-01-15').doneDue,1);
  assert.equal(C.summarize(edited,'2027-02-27').rows.find(r=>r.id==='language').plan,13);
  const updated=C.versionEdit(edited,{...edited,rows:edited.rows.map(r=>({...r,detail:'changed'}))},'2027-02-20');
  assert.equal(C.rowsOn(updated,'2027-01-31')[0].detail,'');
  assert.equal(C.rowsOn(updated,'2027-02-21')[0].detail,'changed');
  assert.deepEqual(C.validate(JSON.parse(JSON.stringify(updated))).checks,c.checks);
});
