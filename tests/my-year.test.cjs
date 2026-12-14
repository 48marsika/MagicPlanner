const test=require('node:test'),assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const Core=require('../my-year.js');
const active=f=>f.run("openPlannerView('myYear')");
const goal='[data-year-goal="finance-1"]',area='[data-year-area="finance"]';
const plans=f=>f.state().notebookAdditions?.yearPlans;
test('nine independent areas, weighted totals, optional source progress and separate years',()=>{
 const p=Core.fresh(2027);Core.validatePlan(p,2027);
 assert.deepEqual(p.areas.map(a=>a.goals.length),[8,7,8,7,6,6,6,7,7]);
 const first=p.areas[0].goals[0];first.link='demo:1';
 const data=Core.project(p,[{id:first.link,done:true,percent:100}]);
 assert.equal(data.done,1);assert.equal(data.percent,2);assert.equal(data.areas[0].percent,13);assert.equal(first.done,false);
 assert.equal(Core.project(Core.fresh(2028)).count,0);
 assert.equal(Core.project(p).percent,0);Core.amounts(p,[123,456,789]);
 assert.match(p.areas[0].goals[2].text,/456/);
 assert.equal(Core.totals(new Array(300).fill({done:true}).concat({done:false})).percent,99);
 p.areas[3].goals[0].id=first.id;assert.throws(()=>Core.validatePlan(p,2027));
});
test('second nav item, galleries, reversible progress, edit and readback after reload',async()=>{
 const f=await createApp();let g;
 try{
  const before=f.state(),rev=f.window.MagicPlannerPersistence.getRecord().revision;
  active(f);
  assert.deepEqual([...f.document.querySelectorAll('#plannerNavSlot .navbtn')].slice(0,2).map(n=>n.dataset.view),['overview','myYear']);
  assert.equal(f.document.querySelectorAll('#yearPlan .yr-area svg').length,9);assert.equal(f.document.querySelectorAll('[data-year-extra]').length,7);
  click(f,area);assert.equal(f.document.querySelectorAll('#myYearSource input[type=checkbox]').length,8);
  assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,rev);assert.deepEqual(f.state(),before);
  click(f,goal);assert.equal(plans(f)[2027].areas[0].goals[0].done,true);assert.match(f.document.querySelector('#yearTotal').textContent,/1 из 62/);
  click(f,goal);assert.equal(plans(f)[2027].areas[0].goals[0].done,false);
  click(f,goal);click(f,'#myYearSource .yr-pencil');f.document.querySelector('#myYearSource textarea').value='Проверочная цель';submit(f,f.document.querySelector('#myYearSource form'));
  assert.equal(plans(f)[2027].areas[0].goals[0].text,'Проверочная цель');
  f.window.OverviewFloatingWindows.close('myYear');
  const select=f.document.querySelector('.yr-select');select.value='2028';change(f,select);
  click(f,area);click(f,'#myYearSource .yr-controls button');f.document.querySelector('#myYearSource textarea').value='Новое';submit(f,f.document.querySelector('#myYearSource form'));
  assert.equal(plans(f)[2028].areas[0].goals.length,1);assert.equal(plans(f)[2027].areas[0].goals.length,8);
  assert.deepEqual(f.state().scheduleEntries,before.scheduleEntries);
  assert.deepEqual(f.errors,[]);
  const record=f.state();
  g=await createApp(record);active(g);click(g,area);
  assert.equal(g.document.querySelector(goal).checked,true);assert.equal(plans(g)[2027].areas[0].goals[0].text,'Проверочная цель');
  assert.deepEqual(g.errors,[]);
 }finally{f.close();g?.close();}
});
test('optional personal fields require confirmation and never overwrite manual edits or ticks',async()=>{
 const f=await createApp();
 try{
  active(f);click(f,area);click(f,goal);f.window.OverviewFloatingWindows.close('myYear');
  const before=f.state(),label=Buffer.from(JSON.stringify(['друга','подругой','братом','котах'])).toString('base64url');
  f.run("history.replaceState(null,'','#my2027-2s-5k-8c."+label+"');PlannerYear.fromLink()");
  assert.deepEqual(f.state(),before);assert.equal(f.window.location.hash,'');
  click(f,'.yr-invite button');submit(f,f.document.querySelector('#myYearSource form'));
  const all=plans(f)[2027].areas[0].goals;assert.equal(all[0].done,true);assert.match(all[1].text,/100/);assert.match(all[3].text,/300/);
  assert.match(plans(f)[2027].areas[6].goals[0].text,/друга/);
  click(f,area);const current=f.state();f.run('save=()=>false');click(f,goal);assert.deepEqual(f.state(),current);assert.equal(f.document.querySelector(goal).checked,true);
  assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});
