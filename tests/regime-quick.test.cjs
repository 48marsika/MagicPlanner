const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,change}=require('./app-fixture.cjs');
const C=require('../regime-core.js');

test('home shortcut opens the actual same checklist, uses today only, and preserves state across reload',async()=>{
  const f=await createApp();let reload;
  try{
    const date=f.run('localPlannerDate()'),start=C.shift(date,-1),end=C.shift(date,1);
    const row=(id,optional=false)=>({id,title:'Пункт '+id,detail:'',optional,archived:false,amount:0,type:'weekly',days:[0,1,2,3,4,5,6],anchor:start,every:14});
    const config={start,end,review:C.shift(end,1),rows:[row('practice'),row('bonus',true)],checks:{practice:[start]}};
    f.run('state.regime='+JSON.stringify(config)+';save();');
    const page=(x)=>x.document.getElementById('regime');
    const hash=(x,h)=>{x.window.history.replaceState(null,'',h);x.window.dispatchEvent(new x.window.HashChangeEvent('hashchange'));};
    hash(f,'#regime-today');
    const input=()=>page(f).querySelector('input[data-row=practice]');
    assert.equal(f.document.body.dataset.view,'regime');assert.equal(f.document.title,'Режим · Сегодня');
    assert.equal(page(f).querySelector('[data-regime-day]').dataset.regimeDay,date);
    assert.equal(page(f).querySelector('.regime-table,.regime-stats,.regime-pane-tabs'),null);
    assert.equal(page(f).querySelector('.regime-quick-count').textContent,'Отмечено 0 / 2');
    assert.equal(input().checked,false);input().checked=true;change(f,input());
    assert.deepEqual(f.state().regime.checks.practice,[start,date]);
    assert.equal(page(f).querySelector('.regime-quick-count').textContent,'Отмечено 1 / 2');
    hash(f,'#regime');assert.equal(page(f).hasAttribute('data-regime-quick'),false);
    assert.equal(page(f).querySelector('input[data-row=practice][data-date="'+date+'"]').checked,true);
    reload=await createApp(f.state());hash(reload,'#regime-today');
    assert.equal(page(reload).querySelector('input[data-row=practice]').checked,true);
    reload.run('localPlannerDate=()=>'+JSON.stringify(C.shift(end,1))+';renderPlannerRegime()');
    assert.equal(page(reload).querySelector('input[data-row=practice]'),null);assert.match(page(reload).querySelector('.regime-quick-card').textContent,/завершён/);
    reload.run('localPlannerDate=()=>'+JSON.stringify(C.shift(start,-1))+';renderPlannerRegime()');
    assert.equal(page(reload).querySelector('input[data-row=practice]'),null);assert.match(page(reload).querySelector('.regime-quick-card').textContent,/начнётся/);
    assert.deepEqual(f.errors,[]);assert.deepEqual(reload.errors,[]);
  }finally{f.close();reload?.close();}
});
