const test=require('node:test'),assert=require('node:assert/strict');
const Core=require('../annual-health.js'),copy=v=>JSON.parse(JSON.stringify(v));
const year='2026';
test('opening defaults is pure, editable by year, and never claims every specialist is required yearly',()=>{
 const snapshot={notebookAdditions:{books:[{title:'Книга'}],pets:[{weight:'4,7'}],daily:{'2026-12-11':true},spanishPractice:{keep:true},projects:{keep:true}}},before=copy(snapshot);
 Core.validateState(snapshot);const rows=Core.readYear(undefined,year);assert.equal(rows.items.length,5);assert.ok(rows.items.every(r=>!r.done));assert.match(Core.notice,/Не все пункты нужны ежегодно/);assert.match(rows.items.find(r=>r.id==='annual-eye').note,/личному графику/);rows.items[0].done=true;assert.equal(Core.readYear(undefined,year).items[0].done,false);assert.deepEqual(snapshot,before);
});
test('year snapshots preserve prior marks and unknown metadata without changing the source',()=>{
 const original={version:1,years:{'2025':{items:[{id:'owner-doctor',name:'Мой врач',note:'Свой график',done:true}],extension:{keep:true}}},extension:{owner:'keep'}},before=copy(original);
 const result=Core.edit(original,year,'annual-dentist',{done:true},{done:false});assert.equal(result.value.years[year].items.find(r=>r.id==='annual-dentist').done,true);assert.equal(Core.readYear(result.value,'2027').items.find(r=>r.id==='annual-dentist').done,false);assert.deepEqual(result.value.years['2025'],original.years['2025']);assert.deepEqual(result.value.extension,original.extension);assert.deepEqual(original,before);
});
test('add, edit, deletion and undo preserve independent rows and later independent fields',()=>{
 let data=Core.add(undefined,year,{name:'ЛОР',note:'Личный график'},()=> 'doctor-ent').value;
 const original=Core.find(data,year,'doctor-ent'),edited=Core.edit(data,year,'doctor-ent',{name:'Мой ЛОР'},original);data=edited.value;data=Core.edit(data,year,'doctor-ent',{done:true},{done:false}).value;data=Core.add(data,year,{name:'Кардиолог',note:'По назначению'},()=> 'doctor-cardio').value;
 data=Core.restore(data,edited.receipt).value;assert.equal(Core.find(data,year,'doctor-ent').name,'ЛОР');assert.equal(Core.find(data,year,'doctor-ent').done,true);assert.equal(Core.find(data,year,'doctor-cardio').name,'Кардиолог');
 const removed=Core.remove(data,year,'doctor-ent',Core.find(data,year,'doctor-ent'));data=Core.restore(removed.value,removed.receipt).value;assert.equal(Core.find(data,year,'doctor-ent').done,true);assert.equal(Core.find(data,year,'doctor-cardio').name,'Кардиолог');
});
test('undo first changes restores absence but retains independently saved years',()=>{
 const change=Core.edit(undefined,year,'annual-dentist',{done:true},{done:false});assert.equal(Core.restore(change.value,change.receipt).value,undefined);
 const later=Core.edit(change.value,'2027','annual-eye',{done:true},{done:false}).value,restored=Core.restore(later,change.receipt).value;assert.equal(restored.years[year],undefined);assert.equal(restored.years['2027'].items.find(r=>r.id==='annual-eye').done,true);
 const added=Core.add(undefined,year,{name:'Мой врач'},()=> 'own-doctor');assert.equal(Core.restore(added.value,added.receipt).value,undefined);
});
test('an intentionally empty saved year stays empty instead of respawning defaults',()=>{
 let data;for(const row of Core.defaults)data=Core.remove(data,year,row.id,row).value;
 assert.deepEqual(Core.readYear(data,year).items,[]);assert.equal(Core.readYear(data,'2027').items.length,5);
});
test('stale edits and unsafe, duplicate or unbounded values reject atomically',()=>{
 const data=Core.edit(undefined,year,'annual-dentist',{name:'Свой стоматолог'},{name:'Стоматолог'}).value,before=copy(data);
 assert.throws(()=>Core.edit(data,year,'annual-dentist',{name:'Старое окно'},{name:'Стоматолог'}),/уже изменён/);assert.throws(()=>Core.add(data,year,{name:'  Свой стоматолог  ',note:'Периодичность согласовать с врачом'},()=> 'duplicate'),/уже есть/);assert.throws(()=>Core.add(data,year,{name:''},()=> 'bad'));assert.throws(()=>Core.add(data,year,{name:'ЛОР'},()=> '__proto__'));assert.throws(()=>Core.readYear(data,'26'));assert.throws(()=>Core.readYear(data,'1899'));assert.throws(()=>Core.edit(data,year,'annual-dentist',{done:'yes'}));assert.deepEqual(data,before);
 for(const bad of [{version:1,years:[]},{version:1,years:{'2026':{items:[{id:'x',name:'Врач',done:'yes'}]}}},{version:1,years:{'2026':{items:[{id:'x',name:'Врач',done:false},{id:'x',name:'Другой врач',done:false}]}}}])assert.throws(()=>Core.validateData(bad));
});
test('an undo cannot replace a later edit or an independently restored record',()=>{
 const edited=Core.edit(undefined,year,'annual-dentist',{note:'Заметка'},Core.find(undefined,year,'annual-dentist')),later=Core.edit(edited.value,year,'annual-dentist',{note:'Поздняя заметка'},{note:'Заметка'}).value;assert.throws(()=>Core.restore(later,edited.receipt),/уже изменено/);
 const removed=Core.remove(later,year,'annual-dentist',Core.find(later,year,'annual-dentist'));assert.throws(()=>Core.restore(later,removed.receipt),/уже восстановлен/);
});
