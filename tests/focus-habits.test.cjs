const test=require('node:test');const assert=require('node:assert/strict');const Core=require('../focus-habits.js');
test('focus dates follow Moscow month boundaries, Monday weeks and leap years',()=>{
  assert.deepEqual(Core.dateInfo(new Date('2027-01-31T21:05:00Z')),{date:'2027-02-01',month:'2027-02',days:28,week:'2027-02-01'});
  assert.equal(Core.dateInfo(new Date('2024-02-10T00:00:00Z')).days,29);
  assert.equal(Core.dateInfo(new Date('2026-12-10T00:00:00Z')).week,'2026-12-07');
  assert.equal(Core.monthCount({checks:{'2024-02-01':true,'2024-02-29':true,'2024-02-30':true,'2024-03-01':true}},'2024-02',29),2);
});
test('timer uses deadlines rather than tick counts and safe bounded settings/focus validation',()=>{
  const timer={running:true,deadline:60000,remaining:120000};assert.equal(Core.remaining(timer,10000),50000);assert.equal(Core.remaining(timer,90000),0);assert.equal(Core.remaining({...timer,running:false},90000),120000);assert.equal(Core.clock(59999),'01:00');
  Core.validateSettings({minutes:1,sound:'soft',volume:0});Core.validateFocus({'2026-12-07':'One next step'});
  for(const s of [{minutes:0,sound:'bell',volume:50},{minutes:25.5,sound:'bell',volume:50},{minutes:25,sound:'remote-url',volume:50},{minutes:25,sound:'bell',volume:101}])assert.throws(()=>Core.validateSettings(s));
  for(const f of [{'2026-12-08':'Wrong weekday'},{'2026-12-07':'x'.repeat(50001)},[],JSON.parse('{"__proto__":"bad"}')])assert.throws(()=>Core.validateFocus(f));
});
