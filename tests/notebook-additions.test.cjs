const test=require('node:test'),assert=require('node:assert/strict');
const {createApp,click,change}=require('./app-fixture.cjs');
test('notebook adds independent strategy calendars, books, pets and 2027 courses',async()=>{
 const f=await createApp();
 try{
  f.run("openPlannerView('projects')");
  const project=f.document.getElementById('projectWorkspaceSelect');project.value='lipchanka';change(f,project);
  const note=f.document.querySelector('#smmLegacySource textarea');note.value='План публикации';change(f,note);
  assert.equal(f.state().notebookAdditions.projects.lipchanka.groups[0].items[0].note,'План публикации');
  const day=f.document.querySelector('.notebook-day textarea');day.value='Пост';change(f,day);
  assert.ok(Object.values(f.state().notebookAdditions.projects.lipchanka.calendar).includes('Пост'));
  project.value='molva';change(f,project);assert.equal(f.document.querySelector('#smmLegacySource textarea').value,'');
  f.run("openPlannerView('overview')");click(f,'[aria-label="Мои книги"]');click(f,'#readingAdd');
  assert.equal(f.state().notebookAdditions.books?.length||0,0);
  const form=f.document.querySelector('#readingEditor');
  form.elements.title.value='Книга QA';form.elements.type.value='Развитие';form.requestSubmit();
  assert.equal(f.state().notebookAdditions.books.length,1);
  f.run("openPlannerView('pets')");click(f,'#notebookPets > button');
  const petName=f.document.querySelector('#petProfileForm [name="name"]');petName.value='Питомец QA';change(f,petName);
  click(f,'#petProfileSave');assert.equal(f.state().notebookAdditions.pets.length,1);
  f.run("openPlannerView('development')");const importButton=[...f.document.querySelectorAll('#developmentTraining button')].find(b=>b.textContent==='Загрузить курсы 2027');importButton.click();assert.equal(f.state().developmentItems.length,20);importButton.click();assert.equal(f.state().developmentItems.length,20);
  assert.equal(f.errors.length,0,f.errors.map(String).join('\n'));
 }finally{f.close()}
});
