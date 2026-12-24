const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createApp,click}=require('./app-fixture.cjs');
const legacy={notes:'synthetic test note',rows:{
  '01.09.2026':{weight:'75,4',chest:'88',waist:'78',belly:'83',hips:'95'},
  '17.04.2025':{weight:'77.1',hips:'96'}
}};
test('Cabinet scale-ruler is next to annual checkup and opens the original table without rewriting it',async()=>{
  const f=await createApp();
  try{
    f.window.MagicPlannerBridge.setState({...f.state(),body:legacy},{persist:false});
    const opener=f.document.querySelector('#overview #overviewMeasurementsOpen'),host=f.document.getElementById('developmentBodyHost'),before=host.parentNode;
    assert.equal(opener.previousElementSibling.getAttribute('aria-label'),'Годовой обход');
    assert.equal(opener.textContent,'');assert.equal(opener.getAttribute('aria-label'),'Мои замеры');
    const beforeData=f.state().body;
    opener.click();
    const dialog=f.document.getElementById('overviewWindow-bodyMeasurements');
    assert.ok(dialog.open&&dialog.contains(host));
    assert.ok(dialog.querySelector('#spaceCareMonth'));
    assert.equal(dialog.querySelector('[aria-label="Живот, см · 01.09.2026"]').value,'83');
    const old=dialog.querySelector('[aria-label="Вес, кг · 17.04.2025"]');
    assert.equal(old.value,'77.1');assert.equal(old.closest('tr').hidden,false);
    assert.deepEqual(f.state().body,beforeData);
    old.value='76.9';old.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    assert.equal(f.state().body.rows['17.04.2025'].weight,'76.9');
    assert.deepEqual(f.state().body.rows['01.09.2026'],beforeData.rows['01.09.2026']);
    click(f,'#overviewWindow-bodyMeasurements [data-window-close]');
    assert.equal(host.parentNode,before);assert.equal(dialog.open,false);
    assert.equal(f.document.querySelectorAll('#bodyRows').length,1);
  }finally{f.close();}
});
test('records received after startup load on the correct dates, and a mobile back action closes the window',async()=>{
  const f=await createApp();
  try{
    f.window.eval(fs.readFileSync(require.resolve('../window-back.js'),'utf8'));
    const current=f.state();f.window.MagicPlannerBridge.setState({...current,body:legacy,settings:{...current.settings,device:'phone'}},{persist:false});
    click(f,'#overviewMeasurementsOpen');await new Promise(r=>setImmediate(r));
    assert.equal(f.document.querySelector('#overviewWindow-bodyMeasurements [aria-label="Вес, кг · 17.04.2025"]').value,'77.1');
    assert.equal(f.document.getElementById('overviewWindow-bodyMeasurements').dataset.mobile,'true');
    click(f,'#overviewWindow-bodyMeasurements .planner-window-back');
    assert.equal(f.document.getElementById('overviewWindow-bodyMeasurements').open,false);
  }finally{f.close();}
});
