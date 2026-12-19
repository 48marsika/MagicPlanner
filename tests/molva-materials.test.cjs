const test=require('node:test'),assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const {parse,quantity,deficit}=require('../molva-materials.js');
const sample='Папка;Единица;A1;A2;B1;B2;C1;C2;Смешанный / без уровня\n"Тест; 1";штук;0;—;;1;2;3;4';
test('counts and strict CSV / TSV, preserving confirmed zero',()=>{
 const [row]=parse('\ufeff'+sample,[]);
 assert.deepEqual(row.facts,[0,null,null,1,2,3,4]);
 assert.equal(parse(sample.replaceAll(';','\t').replace('Тест\t','Тест'),[]).length,1);
 assert.equal(parse(sample,[{...row,name:'Updated',deleted:true}])[0].skip,true);
 for(const x of ['-1','2.5','1e3','9007199254740992'])assert.throws(()=>quantity(x));
 for(const x of [sample+';',sample.replace(';0;',';-5;'),sample+'\n'+sample.split('\n')[1]])assert.throws(()=>parse(x,[]));
 assert.equal(deficit(0,null),null);assert.equal(deficit(null,1),null);assert.equal(deficit(3,1),0);
});
test('MOLVA window preserves other notebook records and never replaces edits during import',async()=>{
 const f=await createApp();
 try{
  f.run(require('node:fs').readFileSync(require.resolve('../molva-materials.js'),'utf8'));
  f.run(`{
   state.notebookAdditions={books:[{id:'qa',title:'Тест'}],projects:{molva:{calendar:{'2026-01-01':'QA'}}}};
   PlannerBuilder.mutate(c=>{c.sections.push({id:'custom-test-molva',title:'МОЛВА',builtin:false,hidden:false,blocks:[]})});renderAll()
  }`);
  await new Promise(r=>setTimeout(r,0));
  click(f,'.navbtn[data-view="custom-test-molva"]');
  const q=s=>f.document.querySelector('#molvaMaterials '+s);
  const btn=t=>[...f.document.querySelectorAll('#molvaMaterials button')].find(b=>b.textContent===t).click();
  const edit=(s,v)=>{const n=q(s);n.value=v;change(f,n)};
  const data=()=>f.state().notebookAdditions,rows=()=>data().molvaMaterials;
  const before=data();
  click(f,'.builder-section-toolbar > [data-materials-open]');
  btn('+ Папка');q('form input').value='Тест';q('form input+input').value='задач';submit(f,q('form'));
  edit('.mm-folder input','Проба');assert.equal(rows()[0].name,'Проба');
  edit('.mm-cell input','0');edit('[aria-label="A1 · Цель"]','5');assert.equal(q('output').textContent,'5');
  edit('.mm-cell input','-2');assert.equal(q('.mm-cell input').value,'0');
  edit('.mm-cell input','6');assert.equal(q('output').textContent,'0');
  f.window.confirm=()=>false;btn('Удалить');assert.equal(rows()[0].deleted,undefined);
  f.window.confirm=()=>true;btn('Удалить');assert.ok(rows()[0].deleted);btn('Восстановить');
  const preview=()=>{btn('Импорт');q('textarea').value=sample;btn('Предпросмотр')};
  preview();assert.equal(rows().length,1);btn('Добавить новые папки');assert.equal(rows().length,2);
  edit('.mm-row:last-child .mm-cell input','9');preview();btn('Добавить новые папки');assert.equal(rows()[1].facts[0],9);
  const rest=data();delete rest.molvaMaterials;assert.deepEqual(rest,before);
  f.run('save=()=>false');edit('.mm-cell input','8');assert.equal(rows()[0].facts[0],6);
  f.run('document.dispatchEvent(new Event("planner:scope-change"))');assert.equal(q('input'),null);
  assert.deepEqual(f.errors,[]);
 }finally{f.close()}
});
