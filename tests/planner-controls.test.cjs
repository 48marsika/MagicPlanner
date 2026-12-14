const test=require('node:test'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const script=require('node:fs').readFileSync(require.resolve('../planner-controls.js'),'utf8');

function fixture(t,native=false){
  const {window:w}=new JSDOM('<dialog open><form><button type="button">OK</button></form></dialog>',{runScripts:'outside-only'});
  t.after(()=>w.close());
  w.CSS={supports:()=>native};
  w.matchMedia=()=>({matches:false});
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLElement.prototype.getBoundingClientRect=()=>new w.DOMRect(50,60,150,40);
  w.eval(script);
  // The planner builds fields on demand after the controls script has loaded.
  const d=w.document,form=d.querySelector('form'),select=d.createElement('select');
  select.innerHTML='<option value="a">А</option><option disabled>Б</option><optgroup disabled label="Группа"><option>В</option></optgroup><option value="g">&lt;b&gt;Г&lt;/b&gt;</option>';
  form.append(select);
  const events=[];
  for(const name of ['input','change'])form.addEventListener(name,e=>events.push([name,e.target.value]));
  const menu=()=>d.querySelector('.planner-picker[role=listbox]');
  const options=()=>[...menu().querySelectorAll('[role=option]')];
  const press=()=>select.dispatchEvent(new w.MouseEvent('mousedown',{button:0,bubbles:true,cancelable:true}));
  const key=key=>select.dispatchEvent(new w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
  return {d,form,select,events,menu,options,press,key};
}

test('fallback opens from a dynamic field, preserves focus and commits only actual changes',t=>{
  const {d,select,events,menu,options,press}=fixture(t);
  assert.equal(press(),false);
  assert.equal(d.activeElement,select);
  const [a,b,c,g]=options();
  assert.equal(a.getAttribute('aria-selected'),'true');
  for(const item of [b,c]){
    assert.equal(item.getAttribute('aria-disabled'),'true');
    item.click();
    assert.equal(select.value,'a');
  }
  assert.equal(g.textContent.trim(),'<b>Г</b>');
  assert.equal(g.querySelector('b'),null);
  g.click();
  assert.equal(menu(),null);
  assert.equal(d.activeElement,select);
  assert.equal(select.value,'g');
  select.click();
  options().at(-1).click();
  assert.deepEqual(events,[['input','g'],['change','g']]);
});

test('fallback cancels before dialog Escape, skips disabled rows and leaves Tab to the browser',t=>{
  const {form,select,events,menu,key}=fixture(t);
  let escaped=false;
  form.closest('dialog').addEventListener('keydown',e=>{if(e.key==='Escape')escaped=true});
  select.focus();
  key('Enter');
  assert.ok(menu());
  key('ArrowDown');
  assert.equal(key('Escape'),false);
  assert.equal(escaped,false);
  assert.equal(menu(),null);
  assert.equal(select.value,'a');
  assert.deepEqual(events,[]);
  key(' ');
  assert.ok(menu());
  key('ArrowDown');
  key('Enter');
  assert.equal(menu(),null);
  assert.deepEqual(events,[['input','g'],['change','g']]);
  key('Enter');
  assert.equal(key('Tab'),true);
  assert.equal(menu(),null);
  key('ArrowDown');
  assert.ok(menu());
  form.querySelector('button').focus();
  assert.equal(menu(),null);
});

test('fallback leaves disabled and multi-row controls alone',t=>{
  const {select,press,menu}=fixture(t);
  for(const prop of [{disabled:true},{disabled:false,multiple:true},{multiple:false,size:5}]){
    Object.assign(select,prop);
    assert.equal(press(),true);
    select.click();
    assert.equal(menu(),null);
  }
});

test('native customizable select keeps browser interaction',t=>{
  const {select,press,key,menu}=fixture(t,true);
  select.focus();
  assert.equal(press(),true);
  select.click();
  assert.equal(key('Enter'),true);
  assert.equal(menu(),null);
});

test('week shortcuts and custom input are one field and never submit the savings form',t=>{
  const html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
  const {window:w}=new JSDOM(html.match(/<form id="savings52Form"[\s\S]*?<\/form>/)[0],{runScripts:'outside-only'});
  t.after(()=>w.close());
  w.CSS={supports:()=>true};
  w.eval(script);
  const field=w.document.querySelector('#savingsWeeks');
  const options=[...w.document.querySelectorAll('#savingsWeekPresets button')];
  assert.deepEqual(options.map(x=>x.value),['12','26','52','104']);
  const selected=()=>options.filter(x=>x.getAttribute('aria-pressed')==='true').map(x=>x.value);
  assert.deepEqual(selected(),['52']);
  let submits=0;
  field.form.addEventListener('submit',e=>{e.preventDefault();submits++});
  for(const button of options){
    assert.equal(button.type,'button');
    button.click();
    assert.equal(field.value,button.value);
    assert.deepEqual(selected(),[button.value]);
  }
  field.value='37';
  field.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(field.checkValidity(),true);
  assert.deepEqual(selected(),[]);
  field.value='261';
  assert.equal(field.checkValidity(),false);
  assert.equal(submits,0);
});
