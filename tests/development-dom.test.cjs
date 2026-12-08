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
