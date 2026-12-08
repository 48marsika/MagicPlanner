const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');

test('real planner training CRUD uses the shared Undo stack and keeps old measurements and plans intact',async()=>{
  const f=await createApp();
  try{
    f.run(`state.monthlyPlans['2026-12']=[{id:'legacy',name:'Чтение',goal:8,days:[1]}];openPlannerView('development');renderDevelopment();`);
    const before=f.state(),legacyPlans=JSON.stringify(before.monthlyPlans),legacyBody=JSON.stringify(before.body);
    click(f,'#developmentTrainingAdd');const form=f.document.getElementById('developmentTrainingForm');
    form.elements.name.value='Новый курс';form.elements.url.value='https://example.test/course';form.elements.month.value='2026-12';form.elements.price.value='1250,29';form.elements.context.value='work';submit(f,form);
    assert.equal(f.state().developmentItems.length,1);const id=f.state().developmentItems[0].id;
    const done=f.document.querySelector('[data-training-field="done"]');done.checked=true;change(f,done);
    assert.equal(f.run(`getDevelopmentSummary('2026-12').training.percent`),100);
    click(f,'[data-training-delete]');assert.equal(f.state().developmentItems.length,0);
    click(f,'#undoDelete');assert.equal(f.state().developmentItems.length,1);assert.equal(f.state().developmentItems[0].id,id);assert.equal(f.state().developmentItems[0].priceCents,125029);assert.equal(f.state().developmentItems[0].done,true);
    assert.equal(JSON.stringify(f.state().monthlyPlans),legacyPlans);assert.equal(JSON.stringify(f.state().body),legacyBody);
    await f.window.MagicPlannerPersistence.whenStored();
    assert.equal(f.window.MagicPlannerPersistence.getRecord().state.developmentItems[0].id,id);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('new training records return only with the account that owns them',async()=>{
  const f=await createApp();
  try{
    const P=f.window.MagicPlannerPersistence;await P.switchAccount('alice');f.run(`openPlannerView('development')`);
    click(f,'#developmentTrainingAdd');const form=f.document.getElementById('developmentTrainingForm');form.elements.name.value='Курс Алисы';form.elements.month.value='2026-12';form.elements.price.value='0';submit(f,form);await P.whenStored();
    assert.equal(f.state().developmentItems?.length||0,1,'Alice add: '+f.document.getElementById('developmentTrainingError').textContent);assert.equal(P.getRecord().state.developmentItems?.length||0,1,'Alice persisted');
    assert.equal(P.hasConflict(),false,'Alice save must not conflict with its own render normalization');
    assert.equal(JSON.parse(f.window.localStorage.getItem('magic-planner:v5:state:account:alice')).state.developmentItems?.length||0,1,'Alice storage immediately: '+JSON.stringify({scope:P.getScope(),recordScope:P.getRecord().scope,conflict:P.hasConflict(),error:P.hasLocalWriteError(),status:f.document.getElementById('cloudStatus').textContent}));
    await P.switchAccount('bob');assert.equal(f.state().developmentItems?.length||0,0);
    click(f,'#developmentTrainingAdd');form.elements.name.value='Курс Боба';form.elements.month.value='2027-01';submit(f,form);await P.whenStored();
    assert.equal(f.state().developmentItems?.length||0,1,'Bob add: '+f.document.getElementById('developmentTrainingError').textContent);
    assert.equal(P.hasConflict(),false,'Bob save must not conflict with its own render normalization');
    assert.equal(JSON.parse(f.window.localStorage.getItem('magic-planner:v5:state:account:bob')).state.developmentItems[0].name,'Курс Боба');
    const aliceCache=JSON.parse(f.window.localStorage.getItem('magic-planner:v5:state:account:alice'));assert.equal(aliceCache.state.developmentItems?.length||0,1,'Alice storage before returning');
    await P.switchAccount('alice');assert.equal(P.getRecord().state.developmentItems?.length||0,1,'Alice record returned');assert.equal(f.state().developmentItems?.length||0,1,'Alice UI returned');assert.equal(f.state().developmentItems[0].name,'Курс Алисы');
    assert.equal(P.hasConflict(),false,'returning account keeps a clean observed storage baseline');
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
