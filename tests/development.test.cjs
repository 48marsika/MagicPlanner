const test=require('node:test');
const assert=require('node:assert/strict');
const {developmentValidPeriod,developmentDays,developmentPlanView,developmentStats,developmentMeasurementStats,developmentShiftMonth,developmentTrainingURL,developmentTrainingPrice,developmentTrainingSummary}=require('../development.js');

test('calendar bounds and leap years use calendar days',()=>{
  assert.equal(developmentDays('2028-02'),29);
  assert.equal(developmentDays('2027-02'),28);
  assert.equal(developmentValidPeriod('9999-01'),false);
  assert.equal(developmentValidPeriod('2026-13'),false);
  assert.equal(developmentShiftMonth('2026-12',1),'2027-01');
  assert.equal(developmentShiftMonth('2027-01',-1),'2026-12');
});
test('legacy plans remain general and duplicate/invalid marks do not inflate progress',()=>{
  const source={id:'legacy',name:'Чтение',goal:8,days:[1,1,2,29,30,-1,'3']};
  const before=JSON.stringify(source);
  assert.deepEqual(developmentPlanView(source,'2027-02'),{id:'legacy',name:'Чтение',area:'general',context:'personal',notes:'',goal:8,days:[1,2]});
  assert.equal(JSON.stringify(source),before);
});
test('body and mind summaries share goals and cap each completed plan independently',()=>{
  const rows=[{id:'a',name:'Прогулка',area:'body',goal:2,days:[1,2,3,4]}, {id:'b',name:'Испанский',area:'mind',goal:6,days:[1,2]}, {id:'c',name:'План без цели',days:[1]}];
  const summary=developmentStats(rows,'2026-12');
  assert.equal(summary.total,3);
  assert.equal(summary.marked,7);
  assert.equal(summary.target,8);
  assert.equal(summary.credited,4);
  assert.equal(summary.percent,50);
  assert.equal(summary.body.percent,100);
  assert.equal(summary.mind.percent,33);
  assert.equal(summary.general.total,1);
  assert.equal(summary.complete,1);
});
test('measurement summary counts saved records without rating personal measurements',()=>{
  const input={rows:{'01.09.2026':{weight:'',chest:''},'01.10.2026':{weight:'72',waist:'0'},'01.12.2026':{hips:'99'},'01.11.2026':{weight:'  '}}};
  assert.deepEqual(developmentMeasurementStats(input),{records:2,lastDate:'01.12.2026',fields:3});
  assert.deepEqual(developmentMeasurementStats({}),{records:0,lastDate:'',fields:0});
});

test('malformed legacy entries cannot shift controls onto a different plan',()=>{
  const summary=developmentStats([null,{id:'kept',name:'Сохрани меня',days:[1]}],'2026-12');
  assert.equal(summary.rows[0].index,1);
});

test('work and personal progress can be filtered while default summary still counts all shared plans',()=>{
  const legacy={id:'legacy',name:'Чтение',area:'mind',goal:10,days:[1,2]};
  const rows=[legacy,{id:'work',name:'Методика',context:'work',area:'mind',goal:4,days:[1,2,3]},{id:'personal',name:'Прогулка',context:'personal',area:'body',goal:8,days:[1]}];
  const before=JSON.stringify(rows);
  assert.equal(developmentStats(rows,'2026-12').total,3);
  assert.equal(developmentStats(rows,'2026-12','work').total,1);
  assert.equal(developmentStats(rows,'2026-12','work').percent,75);
  assert.equal(developmentStats(rows,'2026-12','personal').total,2);
  assert.deepEqual(developmentStats(rows,'2026-12','personal').rows.map(row=>row.index),[0,2]);
  assert.equal(JSON.stringify(rows),before,'filtering never assigns a context to legacy records');
});

test('training links allow only full HTTP(S) addresses without embedded credentials',()=>{
  assert.equal(developmentTrainingURL(''),'');assert.equal(developmentTrainingURL('https://example.test/course?q=1#lesson'),'https://example.test/course?q=1#lesson');
  for(const value of ['javascript:alert(1)','data:text/html,test','file:///C:/test','/relative','ftp://example.test','https://user:password@example.test'])assert.throws(()=>developmentTrainingURL(value));
});
test('training prices parse kopecks exactly and reject negative, excessive precision and non-numeric entries',()=>{
  assert.equal(developmentTrainingPrice('1 234,50'),123450);assert.equal(developmentTrainingPrice('0.29'),29);assert.equal(developmentTrainingPrice(''),0);
  for(const value of ['-1','1.235','1e3','Infinity','NaN','text','10000000001'])assert.throws(()=>developmentTrainingPrice(value));
});
test('training readiness is counted by month and choice independently from old activity marks',()=>{
  const rows=[{id:'a',month:'2026-12',context:'work',done:true,priceCents:100},{id:'b',month:'2026-12',context:'personal',done:false,priceCents:200},{id:'c',month:'2027-01',context:'work',done:true,priceCents:300}];
  const before=JSON.stringify(rows),summary=developmentTrainingSummary(rows,'2026-12');assert.equal(summary.total,2);assert.equal(summary.done,1);assert.equal(summary.percent,50);assert.equal(summary.priceCents,300);assert.equal(summary.work.percent,100);assert.equal(summary.personal.percent,0);
  assert.equal(developmentTrainingSummary(rows,'2026-12','work').total,1);assert.equal(developmentTrainingSummary(rows).total,3);assert.equal(JSON.stringify(rows),before);
});
