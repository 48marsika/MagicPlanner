const test=require('node:test');
const assert=require('node:assert/strict');
const {anchor,validKey,validateState}=require('../project-focus.js');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const mid='custom-project-focus-molva',lid='custom-project-focus-lipchanka';
function pages(f){f.run(`PlannerBuilder.mutate(c=>{c.sections.push({id:'${mid}',title:'МОЛВÁ',builtin:false,hidden:false,blocks:[]},{id:'${lid}',title:'Липчанка Онлайн',builtin:false,hidden:false,blocks:[]});})`);}
const open=(f,id)=>click(f,'.navbtn[data-view="'+id+'"]');
const panel=(f,id)=>f.document.querySelector('#'+id+' .project-focus-board');
const tile=(p,k)=>p.querySelector('[data-focus-kind="'+k+'"]').click();
function add(f,p,text){p.querySelector('.project-focus-new').value=text;submit(f,p.querySelector('.project-focus-add'));}
const row=(p)=>p.querySelector('.project-focus-row');
test('Moscow local dates map to stable Monday, month, quarter and year buckets',()=>{
  assert.equal(anchor('2027-01-01','week'),'2026-12-28');
  assert.equal(anchor('2027-01-01','week',1),'2027-01-04');
  assert.equal(anchor('2027-01-31','month',1),'2027-02-01');
  assert.equal(anchor('2027-04-04','quarter',-1),'2027-01-01');
  assert.equal(anchor('2027-10-04','quarter',1),'2028-01-01');
  assert.equal(anchor('2027-10-04','year',1),'2028-01-01');
  assert.equal(anchor('2027-10-04','games',1),'list');
  assert.equal(validKey('2027-03-01','quarter'),false);
  assert.throws(()=>validateState({projectFocus:{peresvet:{}}}));
  assert.throws(()=>validateState({projectFocus:{molva:{games:{'2027-01-01':[]}}}}));
  assert.throws(()=>validateState({projectFocus:{molva:{games:{list:[{id:'a',text:'',done:false}]}}}}));
});
test('both sidebar views put seven distinct tiles before project content without writing a default',async()=>{
  const f=await createApp();
  try{
    pages(f);const before=f.state();
    for(const id of [mid,lid]){
      open(f,id);const p=panel(f,id);assert.ok(p);
      assert.equal(p.nextElementSibling.matches('.smm-project-custom'),true);
      assert.equal(p.querySelector('.project-focus-tiles').children.length,4);
      assert.equal(p.querySelector('.project-focus-ideas').children.length,3);
      assert.equal(new Set([...p.querySelectorAll('.project-focus-emblem')].map(e=>e.innerHTML)).size,7);
    }
    assert.equal(f.state().projectFocus,undefined);assert.equal(before.projectFocus,undefined);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
test('add, check, edit, remove, undo and reload without crossing projects or horizons',async()=>{
  const f=await createApp();let n;
  try{
    pages(f);open(f,mid);const p=panel(f,mid);
    add(f,p,'Тестовый недельный пункт');assert.match(row(p).textContent,/недельный пункт/);
    const check=row(p).querySelector('input');check.checked=true;change(f,check);
    row(p).querySelector('[data-focus-edit]').click();
    row(p).querySelector('input[type=text]').value='Отредактированный пункт';
    submit(f,row(p).querySelector('form'));assert.match(row(p).textContent,/Отредактированный/);
    assert.equal(row(p).querySelector('input').checked,true);
    row(p).querySelector('[data-focus-delete]').click();assert.equal(row(p),null);
    p.querySelector('.project-focus-undo').click();assert.equal(row(p).querySelector('input').checked,true);
    p.querySelector('[data-focus-previous]').click();assert.equal(row(p),null);
    add(f,p,'Предыдущая неделя');p.querySelector('[data-focus-next]').click();assert.match(row(p).textContent,/Отредактированный/);
    for(const key of ['month','quarter','year','games','season','materials']){tile(p,key);assert.equal(row(p),null);add(f,p,'Тест '+key);}
    open(f,lid);const l=panel(f,lid);tile(l,'games');assert.equal(row(l),null);add(f,l,'Игры Липчанки');
    const before=f.state();add(f,p,'Не должно сохраниться со скрытой вкладки');assert.deepEqual(f.state().projectFocus,before.projectFocus);
    n=await createApp(before);open(n,mid);const saved=panel(n,mid);assert.equal(row(saved).querySelector('input').checked,true);
    for(const key of ['month','quarter','year','games','season','materials']){tile(saved,key);assert.match(row(saved).textContent,new RegExp('Тест '+key));}
    open(n,lid);const other=panel(n,lid);tile(other,'games');assert.match(row(other).textContent,/Игры Липчанки/);
    assert.deepEqual(f.state().weeklyFocus, before.weeklyFocus);assert.deepEqual(f.errors,[]);assert.deepEqual(n.errors,[]);
  }finally{f.close();n?.close();}
});
test('each card previews its first three entries and refreshes after edits, checking, deletion and period navigation',async()=>{
  const f=await createApp();
  try{
    pages(f);
    const preview=(p,k)=>p.querySelector('[data-focus-kind="'+k+'"] .project-focus-preview');
    const contents=(p,k)=>[...preview(p,k).querySelectorAll('.project-focus-preview-text')].map(e=>e.textContent);
    for(const id of [mid,lid]){
      open(f,id);const p=panel(f,id);
      for(const key of ['week','month','quarter','year','games','season','materials']){
        tile(p,key);
        assert.equal(preview(p,key).hidden,true);
        for(let i=1;i<=4;i++)add(f,p,key+' '+i);
        assert.deepEqual(contents(p,key),[1,2,3].map(i=>key+' '+i));
        assert.equal(preview(p,key).querySelector('.project-focus-preview-more').textContent,'Ещё 1');
      }
      tile(p,'week');
      const check=row(p).querySelector('input');check.checked=true;change(f,check);
      assert.equal(preview(p,'week').querySelector('[data-done] .project-focus-preview-mark').textContent,'✓');
      row(p).querySelector('[data-focus-edit]').click();
      row(p).querySelector('input[type=text]').value='<тест> изменён';
      submit(f,row(p).querySelector('form'));
      assert.equal(contents(p,'week')[0],'<тест> изменён');
      row(p).querySelector('[data-focus-delete]').click();
      assert.deepEqual(contents(p,'week'),['week 2','week 3','week 4']);
      p.querySelector('[data-focus-previous]').click();assert.equal(preview(p,'week').hidden,true);
      p.querySelector('[data-focus-next]').click();assert.deepEqual(contents(p,'week'),['week 2','week 3','week 4']);
    }
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
