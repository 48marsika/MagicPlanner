const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');

function fixture(monthlyPlans={}) {
  const dom=new JSDOM('<!doctype html><body><main><section id="development" class="view"></section><section id="misc"><div id="body"><div class="card"><h2>Тело</h2><label>Заметки</label><textarea id="bodyNotes"></textarea><table><tbody id="bodyRows"><tr><td>01.12.2026</td><td><input data-k="weight"></td><td><input data-k="chest"></td><td><input data-k="waist"></td><td><input data-k="hips"></td></tr></tbody></table></div></div><div id="plants"></div></section></main></body>',{url:'https://planner.test/',runScripts:'outside-only'});
  const window=dom.window;
  let saved=0,undo,changed=0;
  Object.assign(window,{state:{monthlyPlans,body:{notes:'Мои заметки',rows:{'01.12.2026':{weight:'72'}}}},localPlannerDate:()=> '2026-12-08',mandatoryMonthTitle:period=>period,clone:value=>JSON.parse(JSON.stringify(value)),save:()=>{saved++},toast:()=>{},esc:value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))});
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  window.deleteWithUndo=(list,index,render)=>{const [item]=list.splice(index,1);undo=()=>{list.splice(index,0,item);render()};window.save();render();};
  window.document.addEventListener('planner:development-change',()=>changed++);
  window.eval(fs.readFileSync(path.join(__dirname,'../development.js'),'utf8'));
  window.renderAll=()=>window.renderDevelopment();
  window.initDevelopment();
  return {dom,window,document:window.document,saved:()=>saved,changed:()=>changed,undo:()=>undo()};
}
const click=(window,element)=>element.dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
const change=(window,element)=>element.dispatchEvent(new window.Event('change',{bubbles:true}));

test('existing body element moves to development once and keeps its input listener',()=>{
  const f=fixture();
  const notes=f.document.getElementById('bodyNotes');let inputCalls=0;notes.oninput=()=>inputCalls++;
  f.window.initDevelopment();
  assert.equal(f.document.querySelectorAll('#body').length,1);
  assert.ok(f.document.getElementById('development').contains(notes));
  assert.equal(f.document.getElementById('plants').parentElement.id,'misc');
  notes.dispatchEvent(new f.window.Event('input'));
  assert.equal(inputCalls,1);
  assert.equal(f.document.querySelector('#bodyRows input').getAttribute('aria-label'),'Вес, кг · 01.12.2026');
  f.dom.window.close();
});

test('body history can reveal all original checkpoints without changing saved values',()=>{
  const f=fixture();
  const tbody=f.document.getElementById('bodyRows');
  tbody.insertAdjacentHTML('beforeend','<tr><td>01.11.2026</td><td><input value=""></td><td><input></td><td><input></td><td><input></td></tr>');
  f.window.renderDevelopment();
  assert.equal(tbody.rows[1].hidden,true);
  click(f.window,f.document.getElementById('developmentMeasurementsAll'));
  assert.equal(tbody.rows[1].hidden,false);
  assert.equal(f.saved(),0);
  f.dom.window.close();
});

test('add, edit, date marks and delete all operate on the shared monthly plans',()=>{
  const f=fixture({'2026-12':[{id:'legacy',name:'Испанский',goal:8,days:[]} ]});
  click(f.window,f.document.getElementById('developmentAdd'));
  const form=f.document.getElementById('developmentPlanForm');
  form.elements.name.value='Прогулка';form.elements.area.value='body';form.elements.goal.value='12';form.elements.notes.value='20 минут';
  form.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));
  const rows=f.window.state.monthlyPlans['2026-12'];
  assert.equal(rows.length,2);
  assert.equal(rows[1].area,'body');assert.equal(rows[1].notes,'20 минут');
  const mark=f.document.querySelector('[data-dev-check="1"]');mark.checked=true;change(f.window,mark);
  assert.deepEqual(Array.from(rows[1].days),[8]);
  click(f.window,f.document.querySelector('[data-dev-edit="0"]'));
  form.elements.name.value='Испанский 15 минут';form.elements.area.value='mind';form.elements.goal.value='10';
  form.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));
  assert.equal(rows[0].id,'legacy');assert.equal(rows[0].area,'mind');assert.equal(rows[0].name,'Испанский 15 минут');
  click(f.window,f.document.querySelector('[data-dev-delete="1"]'));
  assert.equal(rows.length,1);
  f.undo();assert.equal(rows.length,2);assert.deepEqual(Array.from(rows[1].days),[8]);
  assert.ok(f.saved()>=4);assert.ok(f.changed()>=4);
  f.dom.window.close();
});

test('copying a month clears marks, clamps a goal and keeps optional metadata',()=>{
  const f=fixture({'2026-11':[{id:'old',name:'Прогулка',area:'body',goal:30,days:[1,2],notes:'На улице'}]});
  click(f.window,f.document.getElementById('developmentCopy'));
  const row=f.window.state.monthlyPlans['2026-12'][0];
  assert.notEqual(row.id,'old');assert.equal(row.area,'body');assert.equal(row.notes,'На улице');assert.deepEqual(Array.from(row.days),[]);
  assert.deepEqual(Array.from(f.window.state.monthlyPlans['2026-11'][0].days),[1,2]);
  f.dom.window.close();
});

test('editing a stale cloud-replaced plan does not overwrite the replacement',()=>{
  const f=fixture({'2026-12':[{id:'same',name:'Локальный план',days:[]}]});
  click(f.window,f.document.querySelector('[data-dev-edit="0"]'));
  f.window.state.monthlyPlans['2026-12']=[{id:'same',name:'Новая облачная версия',days:[1]}];
  const form=f.document.getElementById('developmentPlanForm');form.elements.name.value='Старое редактирование';
  form.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));
  assert.equal(f.window.state.monthlyPlans['2026-12'][0].name,'Новая облачная версия');
  assert.match(f.document.getElementById('developmentPlanError').textContent,/изменился/);
  assert.equal(f.saved(),0);
  f.dom.window.close();
});

test('work and personal tabs filter shared plans, preserve legacy fields and show body history only personally',()=>{
  const legacy={id:'legacy',name:'Личное чтение',goal:8,days:[]};
  const f=fixture({'2026-12':[legacy,{id:'work',name:'Рабочая методика',context:'work',area:'mind',goal:4,days:[]}]});
  assert.match(f.document.getElementById('developmentPlanList').textContent,/Личное чтение/);
  assert.doesNotMatch(f.document.getElementById('developmentPlanList').textContent,/Рабочая методика/);
  assert.equal(legacy.context,undefined);
  click(f.window,f.document.getElementById('developmentWorkTab'));
  assert.equal(f.document.getElementById('developmentWorkTab').getAttribute('aria-selected'),'true');
  assert.equal(f.document.getElementById('developmentPersonalTab').tabIndex,-1);
  assert.equal(f.document.getElementById('developmentBodyHost').hidden,true);
  assert.match(f.document.getElementById('developmentPlanList').textContent,/Рабочая методика/);
  const mark=f.document.querySelector('[data-dev-check="1"]');mark.checked=true;change(f.window,mark);
  assert.deepEqual(Array.from(f.window.state.monthlyPlans['2026-12'][1].days),[8]);
  assert.deepEqual(Array.from(legacy.days),[]);
  assert.equal(f.window.getDevelopmentSummary('2026-12').total,2);
  assert.equal(f.window.getDevelopmentSummary('2026-12','work').total,1);
  assert.equal(f.window.getDevelopmentSummary('2026-12','work').measurements.records,0);
  click(f.window,f.document.getElementById('developmentPersonalTab'));
  assert.equal(f.document.getElementById('developmentBodyHost').hidden,false);
  assert.equal(f.window.getDevelopmentSummary('2026-12').measurements.records,1);
  f.dom.window.close();
});

test('new plans default to selected tab and editing direction moves only the same shared record',()=>{
  const f=fixture();
  click(f.window,f.document.getElementById('developmentWorkTab'));
  click(f.window,f.document.getElementById('developmentAdd'));
  const form=f.document.getElementById('developmentPlanForm');
  assert.equal(form.elements.context.value,'work');
  form.elements.name.value='Навык презентаций';form.elements.goal.value='6';
  form.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));
  const rows=f.window.state.monthlyPlans['2026-12'],id=rows[0].id;
  assert.equal(rows[0].context,'work');
  click(f.window,f.document.querySelector('[data-dev-edit="0"]'));
  form.elements.context.value='personal';form.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));
  assert.equal(rows.length,1);assert.equal(rows[0].id,id);assert.equal(rows[0].context,'personal');
  assert.doesNotMatch(f.document.getElementById('developmentPlanList').textContent,/Навык презентаций/);
  click(f.window,f.document.getElementById('developmentPersonalTab'));
  assert.match(f.document.getElementById('developmentPlanList').textContent,/Навык презентаций/);
  click(f.window,f.document.querySelector('[data-dev-delete="0"]'));assert.equal(rows.length,0);
  f.undo();assert.equal(rows.length,1);assert.equal(rows[0].id,id);
  f.dom.window.close();
});

test('copy previous month appends only the selected direction and never duplicates another direction',()=>{
  const f=fixture({'2026-11':[{id:'old-work',name:'Рабочий навык',context:'work',goal:8,days:[1,2]},{id:'old-personal',name:'Личное',days:[2]}],'2026-12':[{id:'current-personal',name:'Уже личное',days:[1]}]});
  click(f.window,f.document.getElementById('developmentWorkTab'));
  assert.equal(f.document.getElementById('developmentCopy').hidden,false);
  click(f.window,f.document.getElementById('developmentCopy'));
  const rows=f.window.state.monthlyPlans['2026-12'];
  assert.equal(rows.length,2);assert.equal(rows[0].id,'current-personal');assert.equal(rows[1].context,'work');assert.deepEqual(Array.from(rows[1].days),[]);
  assert.equal(f.document.getElementById('developmentCopy').hidden,true);
  f.dom.window.close();
});

test('legacy direction filtering stays secondary and never saves state while choosing a view',()=>{
  const f=fixture();
  assert.equal(f.document.querySelector('.development-context-tabs').hidden,true);
  assert.equal(f.document.getElementById('developmentLegacyDetails').open,false);
  const filter=f.document.getElementById('developmentLegacyContext');filter.value='work';change(f.window,filter);
  assert.equal(f.document.getElementById('developmentWorkTab').getAttribute('aria-selected'),'true');
  assert.equal(f.document.getElementById('developmentContextPanel').getAttribute('aria-labelledby'),'developmentWorkTab');
  filter.value='personal';change(f.window,filter);
  assert.equal(f.document.getElementById('developmentPersonalTab').getAttribute('aria-selected'),'true');
  assert.equal(f.saved(),0);
  f.dom.window.close();
});

test('training is the primary editable table and a read render never creates or migrates legacy state',()=>{
  const f=fixture({'2026-12':[{id:'old',name:'Старая привычка',days:[1],goal:8}]});
  const before=JSON.stringify(f.window.state);f.window.renderDevelopment();
  assert.equal(JSON.stringify(f.window.state),before);
  assert.equal('developmentItems' in f.window.state,false);
  const host=f.document.getElementById('development');
  assert.ok([...host.children].indexOf(f.document.getElementById('developmentTraining'))<[...host.children].indexOf(f.document.getElementById('developmentLegacyDetails')));
  assert.deepEqual([...f.document.querySelectorAll('.development-training-table th')].slice(0,6).map(cell=>cell.textContent),['Название','Ссылка','Месяц','Цена, ₽','Выбор','Готовность']);
  assert.ok(f.document.getElementById('developmentLegacyDetails').contains(f.document.getElementById('body')));
  assert.equal(f.saved(),0);f.dom.window.close();
});

test('training add and inline edits retain exact money, choices and readiness without changing legacy plans',()=>{
  const f=fixture({'2026-12':[{id:'old',name:'Старая привычка',days:[1]}]});
  const oldPlans=JSON.stringify(f.window.state.monthlyPlans),oldBody=JSON.stringify(f.window.state.body);
  click(f.window,f.document.getElementById('developmentTrainingAdd'));
  const form=f.document.getElementById('developmentTrainingForm');
  form.elements.name.value='Курс испанского';form.elements.url.value='https://example.test/course';form.elements.month.value='2026-12';form.elements.price.value='1 234,50';form.elements.context.value='work';
  form.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));
  const row=f.window.state.developmentItems[0];assert.equal(row.priceCents,123450);assert.equal(row.context,'work');
  assert.equal(row.url,'https://example.test/course');
  let input=f.document.querySelector('[data-training-field="priceCents"]');input.value='0,29';change(f.window,input);assert.equal(row.priceCents,29);
  input=f.document.querySelector('[data-training-field="context"]');input.value='personal';change(f.window,input);assert.equal(row.context,'personal');
  input=f.document.querySelector('[data-training-field="done"]');input.checked=true;change(f.window,input);assert.equal(row.done,true);
  input=f.document.querySelector('[data-training-field="name"]');input.value='Мой испанский';change(f.window,input);assert.equal(row.name,'Мой испанский');
  const summary=f.window.getDevelopmentSummary('2026-12');assert.equal(summary.training.total,1);assert.equal(summary.training.done,1);assert.equal(summary.training.percent,100);assert.equal(summary.training.priceCents,29);assert.equal(summary.total,1);
  assert.equal(JSON.stringify(f.window.state.monthlyPlans),oldPlans);assert.equal(JSON.stringify(f.window.state.body),oldBody);
  click(f.window,f.document.querySelector('[data-training-delete]'));assert.equal(f.window.state.developmentItems.length,0);
  f.undo();assert.equal(f.window.state.developmentItems.length,1);assert.equal(f.window.state.developmentItems[0].priceCents,29);assert.equal(f.window.state.developmentItems[0].done,true);
  f.dom.window.close();
});

test('invalid inline URLs, prices and empty names leave the saved training record unchanged',()=>{
  const f=fixture();f.window.state.developmentItems=[{id:'course',name:'Курс',url:'https://example.test/',month:'2026-12',priceCents:500,context:'personal',done:false}];f.window.renderDevelopment();
  for(const [field,value]of [['url','javascript:alert(1)'],['priceCents','-5'],['name','   ']]){
    const input=f.document.querySelector('[data-training-field="'+field+'"]');input.value=value;change(f.window,input);assert.equal(input.getAttribute('aria-invalid'),'true');
  }
  assert.equal(f.window.state.developmentItems[0].url,'https://example.test/');assert.equal(f.window.state.developmentItems[0].priceCents,500);assert.equal(f.window.state.developmentItems[0].name,'Курс');assert.equal(f.saved(),0);
  f.dom.window.close();
});

test('month filtering reads all records and changing month keeps the row in the same source',()=>{
  const f=fixture();f.window.state.developmentItems=[{id:'one',name:'Декабрь',url:'',month:'2026-12',priceCents:0,context:'personal',done:false},{id:'two',name:'Январь',url:'',month:'2027-01',priceCents:100,context:'work',done:true}];f.window.renderDevelopment();
  const filter=f.document.getElementById('developmentTrainingMonthFilter');filter.value='2026-12';change(f.window,filter);
  assert.equal(f.document.querySelectorAll('[data-training-id]').length,1);
  const input=f.document.querySelector('[data-training-field="month"]');input.value='2027-02';change(f.window,input);
  assert.equal(f.window.state.developmentItems[0].month,'2027-02');
  click(f.window,f.document.getElementById('developmentTrainingShowAll'));assert.equal(f.document.querySelectorAll('[data-training-id]').length,2);
  assert.equal(f.window.getDevelopmentSummary('2026-12').training.total,0);assert.equal(f.window.getDevelopmentSummary('2027-01','work').training.done,1);
  f.dom.window.close();
});

test('a training draft and old inline controls cannot modify a replacement account state',()=>{
  const f=fixture();let scope='alice';f.window.MagicPlannerPersistence={getScope:()=>scope};
  f.window.state.developmentItems=[{id:'same',name:'Алиса',url:'',month:'2026-12',priceCents:0,context:'personal',done:false}];f.window.renderDevelopment();
  const old=f.document.querySelector('[data-training-field="name"]');
  click(f.window,f.document.getElementById('developmentTrainingAdd'));const form=f.document.getElementById('developmentTrainingForm');form.elements.name.value='Черновик Алисы';
  scope='bob';f.window.state={monthlyPlans:{},body:{rows:{}},developmentItems:[{id:'same',name:'Боб',url:'',month:'2026-12',priceCents:0,context:'personal',done:false}]};
  form.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(f.window.state.developmentItems.length,1);
  old.value='Из старого поля';f.window.developmentTrainingChanged({target:old});assert.equal(f.window.state.developmentItems[0].name,'Боб');
  f.document.dispatchEvent(new f.window.CustomEvent('planner:scope-change'));assert.equal(f.document.getElementById('developmentTrainingDialog').open,false);assert.equal(f.saved(),0);
  f.dom.window.close();
});

test('a stale new-plan draft cannot be saved after account replacement',()=>{
  const f=fixture();let scope='account:alice';f.window.MagicPlannerPersistence={getScope:()=>scope};
  click(f.window,f.document.getElementById('developmentWorkTab'));click(f.window,f.document.getElementById('developmentAdd'));
  const form=f.document.getElementById('developmentPlanForm');form.elements.name.value='Личный черновик Алисы';
  scope='account:bob';f.window.state={monthlyPlans:{},body:{rows:{}}};
  form.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));
  assert.equal(Object.keys(f.window.state.monthlyPlans).length,0);assert.equal(f.saved(),0);
  f.document.dispatchEvent(new f.window.CustomEvent('planner:scope-change'));
  assert.equal(f.document.getElementById('developmentPlanDialog').open,false);
  form.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));
  assert.equal(Object.keys(f.window.state.monthlyPlans).length,0);
  f.dom.window.close();
});
