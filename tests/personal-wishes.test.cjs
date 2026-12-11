const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../personal-wishes.js'),R=require('../record-links.js'),L=require('../planner-life.js');
const clone=value=>JSON.parse(JSON.stringify(value));
const days=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
const seed=()=>({weekStart:'2026-12-07',week:Object.fromEntries(days.map(day=>[day,[]])),inbox:[],scheduledWeekTasks:[],scheduleEntries:[],expenses:[{id:'finance',amount:12345}]});
const values=extra=>({title:'Проверочное желание',notes:'Подробная заметка',url:'https://example.test/idea',image:'',categoryId:'try',status:'idea',...extra});
function add(s,id='wish-a',extra={}){C.applyEdit(s,C.prepareWish(s,null,values(extra),id));return s.personalLife.wishes.find(w=>w.id===id);}

test('defaults remain RAM-only and reads retain unknown legacy data and stable category references',()=>{
 const s=seed();s.inbox.push({text:'Без ID',done:false});const before=clone(s),cats=C.categories(s);assert.deepEqual(cats.map(c=>c.id),['docs','meet','rest','self','watch','visit','try']);cats[0].name='Не сохранять';C.validateState(s);assert.deepEqual(C.categories(s)[0].name,'Документы');assert.deepEqual(s,before);assert.equal(s.personalLife,undefined);
 s.personalLife=null;C.categories(s);C.validateState(s);assert.equal(s.personalLife,null);add(s);s.personalLife.extension={keep:true};s.personalLife.wishes[0].extension={legacy:42};const kept=clone(s);C.validateState(s);C.categories(s);assert.deepEqual(s,kept);
});

test('wish and category edits preserve extensions and target only their own record; archive preserves references',()=>{
 const s=seed(),wish=add(s);wish.extension={keep:true};const cat=C.categories(s).find(c=>c.id==='try'),change=C.prepareCategory(s,cat,{name:'Испытать',color:'teal',archived:true});C.applyEdit(s,change);assert.equal(s.personalLife.wishes[0].categoryId,'try');assert.equal(s.personalLife.categories.find(c=>c.id==='try').archived,true);
 const edit=C.prepareWish(s,clone(wish),values({title:'Изменённое желание'}));s.personalLife.categories.find(c=>c.id==='self').name='Поздняя категория';C.applyEdit(s,edit);assert.deepEqual(s.personalLife.wishes[0].extension,{keep:true});C.applyEdit(s,edit,true);assert.equal(s.personalLife.wishes[0].title,'Проверочное желание');assert.equal(s.personalLife.categories.find(c=>c.id==='self').name,'Поздняя категория');
 C.applyEdit(s,change,true);assert.equal(s.personalLife.categories.find(c=>c.id==='try').name,'Попробовать');assert.equal(s.personalLife.wishes[0].categoryId,'try');
 const stale=C.prepareWish(s,clone(s.personalLife.wishes[0]),values({title:'Устаревшее'}));s.personalLife.wishes[0].notes='Новое';const before=clone(s);assert.throws(()=>C.applyEdit(s,stale),/измен/);assert.deepEqual(s,before);
 const added=C.prepareCategory(s,null,{name:'Используемая категория',color:'blue',archived:false},'used-category');C.applyEdit(s,added);s.personalLife.wishes[0].categoryId='used-category';const linked=clone(s);assert.throws(()=>C.applyEdit(s,added,true),/используется/);assert.deepEqual(s,linked);
});

test('URLs, image payloads, prototypes, IDs and task metadata are validated without executing user content',()=>{
 const s=seed();add(s);const png='data:image/png;base64,'+Buffer.from([137,80,78,71,13,10,26,10]).toString('base64');assert.equal(C.safeImage(png),true);assert.equal(C.safeImage('data:image/svg+xml;base64,PHN2Zy8+'),false);assert.equal(C.safeImage('https://example.test/image.png'),false);assert.equal(C.safeImage('data:image/png;base64,'+Buffer.from('<svg onload=alert(1)/>').toString('base64')),false);assert.equal(C.safeImage('data:image/png;base64,!!!!'),false);assert.equal(C.safeImage('data:image/jpeg;base64,'+Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(409597)]).toString('base64')),true);assert.equal(C.safeImage('data:image/jpeg;base64,'+Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(409598)]).toString('base64')),false);
 for(const url of ['javascript:alert(1)','data:text/html,test','https://user:password@example.test','file:///C:/test'])assert.equal(C.safeUrl(url),false);assert.equal(C.safeUrl('http://example.test/path'),true);
 for(const mutate of [s=>s.personalLife.wishes[0].url='javascript:alert(1)',s=>s.personalLife.wishes[0].image='data:image/svg+xml;base64,PHN2Zy8+',s=>s.personalLife.wishes[0].id='__proto__',s=>s.personalLife.categories[0].color='url(javascript:1)',s=>s.personalLife.categories.push(clone(s.personalLife.categories[0])),s=>s.inbox.push({text:'Task',done:false,personalWaiting:'yes'}),s=>s.inbox.push({text:'Task',done:false,personalCategoryId:'constructor'}),s=>s.personalLife.wishes[0].extension=Object.create({inherited:true})]){const next=clone(s);mutate(next);assert.throws(()=>C.validateState(next));}
 s.inbox.push({text:'Task',done:false,personalCategoryId:null,personalWaiting:true});C.validateState(s);
});

test('planning creates exactly one ordinary task and repeat planning moves the same canonical task with its edits',()=>{
 const s=seed(),wish=add(s);const before=clone(s),plan=C.preparePlan(s,wish.id,clone(wish),'2026-12-10',()=> 'uuid-1');assert.deepEqual(s,before);C.applyPlan(s,plan);const ref=s.personalLife.wishes[0].taskRef,task=R.locate(s,ref).item;assert.equal(s.week['Четверг'][0],task);assert.equal(task.plannerSection,'personal');assert.equal(task.personalCategoryId,'try');assert.equal(s.personalLife.wishes[0].status,'planned');task.text='Самостоятельно изменённый текст';task.done=true;task.goalId=0;task.personalWaiting=true;
 const repeat=C.preparePlan(s,wish.id,clone(s.personalLife.wishes[0]),'2026-12-11',()=>{throw new Error('Не создавать новый ID');});C.applyPlan(s,repeat);assert.equal(R.locate(s,ref).item,task);assert.equal(s.week['Четверг'].length,0);assert.equal(s.week['Пятница'][0],task);assert.equal(L.taskRows(s).length,1);assert.equal(task.text,'Самостоятельно изменённый текст');assert.equal(task.done,true);assert.equal(task.goalId,0);assert.equal(task.personalWaiting,true);assert.deepEqual(s.expenses,before.expenses);
});

test('typed existing task links are distinct; missing or ambiguous links cannot create replacement tasks',()=>{
 const s=seed();s.inbox=[{id:0,text:'Числовая',done:false},{id:'0',text:'Строковая',done:false}];const wish=add(s);wish.taskRef={kind:'task',id:0};const plan=C.preparePlan(s,wish.id,clone(wish),null);C.applyPlan(s,plan);assert.equal(R.locate(s,{kind:'task',id:0}).item.personalCategoryId,'try');assert.equal(R.locate(s,{kind:'task',id:'0'}).item.personalCategoryId,undefined);assert.equal(L.taskRows(s).length,2);
 s.inbox.splice(s.inbox.findIndex(t=>t.id===0),1);let before=clone(s);assert.throws(()=>C.preparePlan(s,wish.id,clone(wish),null),/удалена/);assert.deepEqual(s,before);s.inbox.push({id:0,text:'A',done:false},{id:0,text:'B',done:false});before=clone(s);assert.throws(()=>C.preparePlan(s,wish.id,clone(wish),null),/повторяется/);assert.deepEqual(s,before);
});

test('planning Undo is targeted and retains later task text, done state, waiting flags and scheduled wrapper extensions',()=>{
 const s=seed();s.scheduledWeekTasks=[{date:'2027-01-03',extension:{wrapper:true},task:{id:'existing',text:'Задача',done:false,plannerSection:'work',personalCategoryId:'docs',personalWaiting:true,extension:{keep:true}}}];const wish=add(s);wish.taskRef={kind:'task',id:'existing'};const task=s.scheduledWeekTasks[0].task,plan=C.preparePlan(s,wish.id,clone(wish),'2026-12-09');C.applyPlan(s,plan);task.text='Поздний текст';task.done=true;C.applyPlan(s,plan,true);
 assert.equal(s.scheduledWeekTasks[0].task,task);assert.equal(s.scheduledWeekTasks[0].date,'2027-01-03');assert.deepEqual(s.scheduledWeekTasks[0].extension,{wrapper:true});assert.equal(task.text,'Поздний текст');assert.equal(task.done,true);assert.equal(task.plannerSection,'work');assert.equal(task.personalCategoryId,'docs');assert.equal(task.personalWaiting,true);assert.deepEqual(task.extension,{keep:true});assert.equal(wish.status,'idea');
});

test('new-task Undo removes only unchanged, unused task and refuses subsequent edits, date changes or new references atomically',()=>{
 for(const mode of ['unchanged','text','date','pin','wrapper']){const s=seed(),wish=add(s),plan=C.preparePlan(s,wish.id,clone(wish),'2027-01-03',()=>mode);C.applyPlan(s,plan);const task=R.locate(s,plan.ref).item;if(mode==='text')task.text='Позднее';if(mode==='date')L.moveTask(s,plan.ref,{date:'2027-01-04'});if(mode==='pin')s.lifePlan={version:1,dailyPins:{'2027-01-03':[clone(plan.ref)]},taskEvents:[],trips:[]};if(mode==='wrapper')s.scheduledWeekTasks[0].later=true;
  if(mode==='unchanged'){C.applyPlan(s,plan,true);assert.equal(R.locate(s,plan.ref),null);assert.equal(wish.taskRef,undefined);assert.equal(wish.status,'idea');}else{const before=clone(s);assert.throws(()=>C.applyPlan(s,plan,true));assert.deepEqual(s,before);}
 }
});

test('plan forward CAS refuses intervening wish/task edits and category defaults materialize only on explicit writes',()=>{
 const s=seed(),wish=add(s),plan=C.preparePlan(s,wish.id,clone(wish),null,()=> 'cas');wish.notes='Поздняя заметка';const before=clone(s);assert.throws(()=>C.applyPlan(s,plan),/изменилось/);assert.deepEqual(s,before);assert.equal(L.taskRows(s).length,0);
 const clean=seed();const cat=C.categories(clean)[0],change=C.prepareCategory(clean,cat,{name:'Документы QA',color:'blue',archived:false});assert.equal(clean.personalLife,undefined);C.applyEdit(clean,change);assert.equal(clean.personalLife.categories.length,7);assert.equal(clean.personalLife.wishes.length,0);assert.equal(clean.personalLife.categories[0].id,'docs');assert.equal(clean.personalLife.categories[0].name,'Документы QA');
});
