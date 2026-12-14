const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const {items,validate}=require('../year-extras.js');
const sample={caption:'Солнце',photo:''};
test('annual extras validate dates, picture sources, ratings and reversible quarterly choices',()=>{
 assert.equal(items.length,7);
 assert.deepEqual(validate({}),{});
 validate({moments:{'2028-02-29':sample},quarter:{1:{notes:'',ids:['a','b','c']}}},2028);
 for(const data of [{moments:{'2027-02-29':sample}},{moments:{'2026-03-01':sample}},{board:{7:sample}},{board:{1:{...sample,photo:'https://invalid/'}}},{balance:{a:{start:-1,end:null}}},{wins:[{date:'2027-01-01',id:'w',title:''}]},{quarter:{1:{notes:'',ids:['x','x']}}},{quarter:{1:{notes:'',ids:['x','y','z','q']}}}]){
  assert.throws(()=>validate(data,2027));
 }
});
function setup(){
 const dom=new JSDOM('<main></main>',{runScripts:'outside-only'});
 const win=dom.window;
 win.eval(fs.readFileSync(require.resolve('../year-extras.js'),'utf8'));
 const host=win.document.querySelector('main');
 const f={host,win,year:2027,record:{},writes:0,live:true,succeeds:true,notice:'',close:()=>win.close()};
 const areas=Array.from({length:9},(_,i)=>({id:'s'+i,title:'Сфера '+i,goals:[{id:'g'+i,text:'Пункт '+i,done:i===0}]}));
 f.show=key=>win.YearExtras.render(key,host,{
  year:f.year,areas,data:structuredClone(f.record),isLive:()=>f.live,notify:m=>{f.notice=m;},
  save:next=>{if(!f.succeeds)return false;f.writes++;f.record=structuredClone(next);return true;}
 });
 f.find=sel=>host.querySelector(sel);
 f.click=t=>[...host.querySelectorAll('button')].find(x=>x.textContent===t).click();
 f.change=x=>x.dispatchEvent(new win.Event('change',{bubbles:true}));
 return f;
}
test('all year panels open without writes, keep siblings after save, reject inactive sessions and report failed writes',()=>{
 const f=setup();
 try{
  for(const item of items)f.show(item.key);
  assert.equal(f.writes,0);
  for(const key of ['letter','stop']){
   f.show(key);f.find('textarea').value=key;f.click('Сохранить');
   f.show(key);assert.equal(f.find('textarea').value,key);
  }
  f.show('quarter');f.click('Янв – мар');
  const units=f.host.querySelectorAll('input[type=checkbox]');
  for(const box of [...units].slice(0,3))box.click();
  assert.ok(units[3].disabled);f.click('Сохранить');
  assert.deepEqual(f.record.quarter[1].ids,['g0','g1','g2']);
  f.show('balance');const select=f.find('select');select.value='0';f.change(select);f.click('Сохранить');
  assert.deepEqual(f.record.balance.s0,{start:0,end:null});
  f.show('wins');f.find('textarea').value='Первый результат';f.click('Добавить победу');
  assert.equal(f.record.wins.length,1);
  f.show('board');f.find('textarea').value='Мечта';f.click('Сохранить');
  assert.equal(f.record.board[1].caption,'Мечта');
  f.show('moments');const day=f.find('input[type=date]');day.value='2027-01-01';f.change(day);
  f.find('textarea').value='Момент';f.click('Сохранить');
  assert.equal(f.record.moments['2027-01-01'].caption,'Момент');
  assert.equal(f.record.letter,'letter');assert.equal(f.record.stop,'stop');
  const writes=f.writes;
  f.succeeds=false;f.click('Сохранить');assert.match(f.notice,/размер/);
  f.live=false;f.succeeds=true;f.click('Сохранить');assert.equal(f.writes,writes);
 }finally{f.close();}
});
