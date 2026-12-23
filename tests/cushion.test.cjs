const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../cushion');
test('the checklist recurs each month; checking twice never doubles a deposit',()=>{
 let c={...C.fresh(),sources:[{id:'src-demo',name:'Example',amount:5000}]};
 c=C.toggle(c,'2026-12','src-demo',true);
 c=C.toggle(c,'2026-12','src-demo',true);
 assert.equal(C.total(c),5000);assert.equal(c.months['2027-01'],undefined);
 c=C.toggle(c,'2027-01','src-demo',true);
 assert.equal(C.total(c),10000);
 c=C.toggle(c,'2027-01','src-demo',false);
 assert.equal(C.total(c),5000);assert.equal(c.months['2027-01'],undefined);
});
test('editing the target, changing the source and removing it do not alter deposits',()=>{
 const initial={...C.fresh(),sources:[{id:'src-demo',name:'Example',amount:5000}]};
 let c=C.toggle(initial,'2027-01','src-demo',true);
 c={...c,target:100000,sources:[{id:'src-demo',name:'New label',amount:10000}]};
 c=C.toggle(c,'2027-02','src-demo',true);
 assert.equal(c.months['2027-01'][0].name,'Example');assert.equal(C.total(c),15000);
 assert.equal(C.total({...c,sources:[]}),15000);
 assert.doesNotThrow(()=>C.validateState({safetyCushion:c}));
});
test('imports whole roubles without storing any personal preset in the module',()=>{
 assert.deepEqual(C.importRows('Один; 5 000 ₽\nДва — 4 800 ₽'),[{name:'Один',amount:5000},{name:'Два',amount:4800}]);
 assert.throws(()=>C.importRows('Один; -2'));
 assert.throws(()=>C.validateState({safetyCushion:{...C.fresh(),target:0}}));
 assert.throws(()=>C.toggle(C.fresh(),'2027-13','src-test',false));
});
test('Overview window imports once and saves totals by month without changing other views',async()=>{
 const fs=require('node:fs');const {createApp,click,submit}=require('./app-fixture.cjs');
 const f=await createApp();try{
  const {document:d,run,w}= {document:f.document,run:f.run,w:f.window};
  const b=d.createElement('button');b.setAttribute('aria-label','Журнал уроков');d.querySelector('[aria-label="Мои книги"]').before(b);
  run(fs.readFileSync(require.resolve('../cushion.js'),'utf8'));
  w.initPlannerCushion();
  assert.equal(b.nextElementSibling.getAttribute('aria-label'),'Подушка безопасности');
  click(f,'[aria-label="Подушка безопасности"]');
  const box=d.querySelector('#overviewWindow-safetyCushion');assert.equal(box.open,true);
  const source=d.querySelector('#cushionSource');
  const named=s=>Array.from(source.querySelectorAll('button')).find(b=>b.textContent===s);
  named('Вставить список').click();source.querySelector('textarea').value='Первый; 5000\nВторой; 6000';submit(f,source.querySelector('form'));
  assert.equal(f.state().safetyCushion.sources.length,2);
  source.querySelector('input[type=checkbox]').click();
  assert.equal(source.querySelector('progress').value,5000);
  assert.equal(source.querySelector('progress').max,200000);
  source.querySelector('[aria-label="Следующий месяц"]').click();
  assert.equal(source.querySelector('input[type=checkbox]').checked,false);
  source.querySelector('input[type=checkbox]').click();
  assert.equal(source.querySelector('progress').value,10000);
  Array.from(source.querySelectorAll('button')).find(b=>b.textContent.startsWith('Цель:')).click();
  source.querySelector('input[type=number]').value=50000;submit(f,source.querySelector('form'));
  assert.equal(source.querySelector('progress').max,50000);
  assert.equal(source.querySelector('.cushion-badge').textContent,'20%');
  source.querySelector('[aria-label="Удалить: Первый"]').click();
  assert.equal(source.querySelector('progress').value,10000);
  assert.equal(f.state().safetyCushion.sources.length,1);
  assert.match(source.textContent,/из истории/);
  const persisted=Object.keys(w.localStorage).filter(k=>k.startsWith('magic-planner:v5:')).map(k=>w.localStorage.getItem(k));
  assert.ok(persisted.some(v=>v.includes('"safetyCushion"')));
  assert.equal(f.errors.length,0);
 }finally{f.close();}
});
