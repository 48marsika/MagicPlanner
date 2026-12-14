const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change}=require('./app-fixture.cjs');

const gallery='#notebookPets .pet-gallery > article[data-notebook-pet]';
const portrait='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const form='#petProfileForm ';
const get=(f,selector)=>f.document.querySelector(selector);
const notebook=f=>f.state().notebookAdditions;
const revision=f=>f.window.MagicPlannerPersistence.getRecord().revision;
function fill(f,key,value){
  const input=get(f,form+'[name="'+key+'"]');
  input.value=value;
  input.dispatchEvent(new f.window.Event('input',{bubbles:true}));
  change(f,input);
}

test('opening and cancelling a pet draft makes no records, saving a name creates one reusable card',async()=>{
  const f=await createApp();
  try{
    f.run("openPlannerView('pets')");
    const before=notebook(f),initial=revision(f);
    click(f,'#notebookPets > button');
    assert.equal(get(f,'#overviewWindow-petProfile').open,true);
    fill(f,'name','Черновик');
    click(f,'#petProfileCancel');
    assert.deepEqual(notebook(f),before);
    assert.equal(revision(f),initial);
    click(f,'#notebookPets > button');
    fill(f,'name','Луна');
    fill(f,'species','Собака');
    click(f,'#petProfileSave');
    assert.equal(get(f,'#overviewWindow-petProfile').open,false);
    const saved=notebook(f).pets;
    assert.equal(saved.length,1);
    assert.equal(saved[0].name,'Луна');
    assert.equal(saved[0].species,'Собака');
    f.run("renderAll();openPlannerView('pets')");
    assert.equal(f.document.querySelectorAll(gallery).length,1);
    assert.equal(get(f,gallery).dataset.notebookPet,saved[0].id);
    assert.ok(get(f,gallery+' .pet-portrait svg'));
    assert.equal(get(f,gallery+' .pet-care-compact').dataset.petCarePet,saved[0].id);
    assert.deepEqual(notebook(f).pets,saved);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});

test('portrait edits preserve care dates, files and sibling pets, with a reversible draft and direct photo replacement',async()=>{
  const f=await createApp();
  try{
    const d=f.run('localPlannerDate()');
    const first={id:'qa-a',name:'Ирис',species:'Кот/кошка',age:'4',sex:'',breed:'',sterilized:'',weight:'4,7',
      history:'Сохранённая история',food:'Корм',photo:portrait,visit:d,files:[{id:'qa-doc',name:'qa.pdf',data:'data:application/pdf;base64,JVBERg=='}],
      careDates:[{id:'qa-food',kind:'food',title:'Купить корм',date:d,done:false}],extension:{keep:true}};
    const second={...first,id:'qa-b',name:'Слива',photo:'',visit:'',careDates:[],files:[]};
    const source={pets:[first,second],books:[{id:'qa-book',title:'Книга QA'}]};
    f.run('state.notebookAdditions='+JSON.stringify(source)+';save();renderAll();openPlannerView("pets")');
    const a=gallery+'[data-notebook-pet="qa-a"] ',b=gallery+'[data-notebook-pet="qa-b"] ';
    assert.equal(get(f,a+'.pet-portrait img').getAttribute('src'),portrait);
    assert.ok(get(f,b+'.pet-portrait svg'));
    assert.equal(f.document.querySelectorAll(a+'.pet-care-compact [data-pet-care-entry="legacy-visit"]').length,1);
    click(f,a+'.pet-portrait');
    assert.equal(get(f,'#overviewWindow-petProfile').open,true);
    assert.equal(get(f,form+'[name="photo"]').type,'file');
    assert.equal(get(f,form+'[name="history"]').value,first.history);
    click(f,'#petPhotoRemove');
    fill(f,'weight','9');
    click(f,'#petProfileCancel');
    assert.deepEqual(notebook(f),source);
    click(f,a+'button.pet-edit');
    fill(f,'weight','4,9');
    click(f,'#petProfileSave');
    const edited={...first,weight:'4,9'};
    assert.deepEqual(notebook(f),{...source,pets:[edited,second]});
    click(f,a+'.pet-portrait');
    click(f,'#petPhotoRemove');
    click(f,'#petProfileSave');
    assert.ok(get(f,a+'.pet-portrait svg'));
    assert.deepEqual(notebook(f),{...source,pets:[{...edited,photo:''},second]});
    f.run('resizeImage=async()=>'+JSON.stringify(portrait));
    const camera=get(f,a+'input.pet-camera-input');
    const file=new f.window.File([Buffer.from(portrait.split(',')[1],'base64')],'test.png',{type:'image/png'});
    Object.defineProperty(camera,'files',{value:[file]});
    change(f,camera);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(get(f,a+'.pet-portrait img').getAttribute('src'),portrait);
    assert.deepEqual(notebook(f),{...source,pets:[edited,second]});
    assert.equal(f.document.querySelectorAll('#petCareToday [data-pet-care-entry="qa-food"]').length,1);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
