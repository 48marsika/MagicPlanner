const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const open=f=>click(f,'[aria-label="Мои книги"]');
const find=(f,selector)=>f.document.querySelector('#notebookBooks '+selector);
const stats=f=>find(f,'.reading-summary strong').textContent;
const select=(f,y)=>{const s=find(f,'.reading-tools select');s.value=String(y);change(f,s)};
test('two full years, invalid drafts, check, undo check, reload and account backup',async t=>{
 const f=await createApp();t.after(()=>f.close());
 const y=Number(f.run('localPlannerDate().slice(0,4)'));
 open(f);
 assert.equal(stats(f),'Пока нет книг');
 click(f,'#readingAdd');
 const form=find(f,'form');
 const input=form.elements.title,type=form.elements.type;
 assert.deepEqual([...type.options].map(o=>o.value),['Случайно','Англ. яз.','Исп. яз.','Развитие']);
 input.value='Новая книга';assert.equal(form.checkValidity(),false);submit(f,form);
 type.value='Развитие';input.value='   ';submit(f,form);
 assert.equal(f.state().notebookAdditions?.books?.length??0,0);
 assert.equal(stats(f),'Пока нет книг');
 click(f,'#readingEditor .btn.ghost');
 for(const year of [y,y+1]){
  select(f,year);
  assert.equal(stats(f),'Пока нет книг');
  for(let i=0;i<50;i++){
   click(f,'#readingAdd');
   const editor=find(f,'form');
   editor.elements.title.value='Книга '+year+' №'+i;
   editor.elements.type.selectedIndex=i%4;
   editor.elements.read.checked=i<(year===y?12:25);
   submit(f,editor);
  }
  assert.equal(stats(f),year===y?'12 / 50 · 24%':'25 / 50 · 50%');
 }
 select(f,y);
 const check=find(f,'.reading-row input[type=checkbox]');
 check.click();assert.equal(stats(f),'11 / 50 · 22%');
 check.click();assert.equal(stats(f),'12 / 50 · 24%');
 const saved=f.state(),P=f.window.MagicPlannerPersistence;
 assert.equal(saved.notebookAdditions.books.length,100);
 const g=await createApp(saved);t.after(()=>g.close());open(g);
 assert.equal(stats(g),'12 / 50 · 24%');select(g,y+1);assert.equal(stats(g),'25 / 50 · 50%');
 await P.switchAccount('qa-read');
 const before=f.state();check.click();assert.deepEqual(f.state(),before);
 assert.equal(await P.importText(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved})),true);
 assert.deepEqual(f.state().notebookAdditions.books,saved.notebookAdditions.books);
 assert.deepEqual(f.errors,[]);assert.deepEqual(g.errors,[]);
});
test('legacy book records are opt-in, lossless and safe on failed save',async t=>{
 const f=await createApp();t.after(()=>f.close());
 f.run("state.notebookAdditions={books:[{id:'one',title:'Прежняя книга',genre:'История',notes:'Старая заметка',rating:'5',unknown:{ok:true}},{id:'empty',title:''}],other:42};save()");
 const before=f.state().notebookAdditions;
 open(f);assert.deepEqual(f.state().notebookAdditions,before);assert.equal(stats(f),'Пока нет книг');
 click(f,'.reading-legacy .reading-title');
 const editor=find(f,'form'),year=editor.querySelector('[aria-label="Год"]');
 assert.equal(year.value,'');assert.equal(editor.elements.type.value,'');
 editor.elements.type.value='Исп. яз.';submit(f,editor);
 assert.deepEqual(f.state().notebookAdditions,before);
 year.value=String(Number(f.run('localPlannerDate().slice(0,4)'))-1);
 submit(f,editor);
 assert.equal(stats(f),'0 / 1 · 0%');
 const saved=f.state().notebookAdditions;
 assert.deepEqual(saved,{...before,books:[{...before.books[0],year:Number(year.value),type:'Исп. яз.',read:false},before.books[1]]});
 f.run('save=()=>false');
 const check=find(f,'.reading-row:not(.reading-legacy *) input[type=checkbox]');check.click();
 assert.equal(check.checked,false);assert.deepEqual(f.state().notebookAdditions,saved);
 assert.deepEqual(f.errors.map(e=>e.message),['Не удалось сохранить изменения.']);
});
