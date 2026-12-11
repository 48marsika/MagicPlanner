const test=require('node:test'),assert=require('node:assert/strict');
const Core=require('../pet-care.js');
const copy=value=>JSON.parse(JSON.stringify(value));
const value=(patch={})=>({title:'Купить корм',date:'2026-12-15',kind:'food',done:false,...patch});
const pet=()=>({id:'cat-one',name:'Барсик',visit:'2026-12-12',weight:'5 кг',food:'Своя запись о питании',history:'Сохранить историю',files:[{id:'doc',data:'original'}],future:{keep:true}});

test('old visit projects once into both read-only views without creating IDs, dates or metadata',()=>{
 const one=pet(),snapshot={notebookAdditions:{pets:[one],books:[{title:'Книга'}],daily:{'2026-12-11':true},projects:{molva:{calendar:{'2026-12-11':'Пост'}}}}},before=copy(snapshot);
 const all=Core.entries(snapshot),byPet=Core.entries(snapshot,{petId:one.id});assert.equal(all.length,1);assert.equal(byPet.length,1);assert.equal(all[0].id,Core.LEGACY);assert.equal(all[0].date,one.visit);assert.deepEqual(all[0],byPet[0]);assert.deepEqual(snapshot,before);Core.validateState(snapshot);assert.deepEqual(snapshot,before);
 const old={notebookAdditions:{pets:[{name:'Прежняя запись',visit:'уточнить дату',weight:{keep:'as is'}}]}};assert.equal(Core.validateState(old),old);assert.equal(Core.entries(old).length,0);
});

test('a visit edit keeps its canonical source and Undo preserves later independent pet fields',()=>{
 const one=pet(),before=copy(one),expected=Core.entry(one,Core.LEGACY),receipt=Core.edit(one,Core.LEGACY,value({title:'Наш визит',date:'2026-12-20',kind:'visit'}),expected);
 assert.equal(one.visit,'2026-12-20');assert.equal(one.visitTitle,'Наш визит');assert.equal(one.careDates,undefined);assert.equal(Core.petEntries(one).length,1);one.weight='5,1 кг';one.history='Поздняя правка';Core.restore(one,receipt);assert.equal(one.visit,before.visit);assert.equal(one.visitTitle,undefined);assert.equal(one.weight,'5,1 кг');assert.equal(one.history,'Поздняя правка');assert.deepEqual(one.files,before.files);assert.deepEqual(one.future,before.future);
});

test('new dates are explicit, bounded and atomic; a first veterinary date reuses an empty legacy slot',()=>{
 const one=pet(),before=copy(one);assert.throws(()=>Core.add(one,value({date:''}),()=> 'row-a'),/Заполни/);assert.deepEqual(one,before);assert.throws(()=>Core.add(one,value({date:'2026-02-30'}),()=> 'row-a'));assert.deepEqual(one,before);
 Core.add(one,value(),()=> 'row-a');assert.equal(one.careDates.length,1);assert.equal(one.visit,before.visit);const blank={id:'cat-two',name:'Рысь',visit:'',weight:'4 кг'};const receipt=Core.add(blank,value({kind:'visit',title:'Ветеринар'}),()=>{throw Error('No new ID should be needed')});assert.equal(receipt.id,Core.LEGACY);assert.equal(blank.visit,'2026-12-15');assert.equal(blank.careDates,undefined);Core.restore(blank,receipt);assert.deepEqual(blank,{id:'cat-two',name:'Рысь',visit:'',weight:'4 кг'});
});

test('duplicates, including a second copy of the old veterinary date, reject without partially changing records',()=>{
 const one=pet();Core.add(one,value(),()=> 'food-a');let before=copy(one);assert.throws(()=>Core.add(one,value({title:'  купить   КОРМ  '}),()=> 'food-b'),/уже есть/);assert.deepEqual(one,before);
 assert.throws(()=>Core.add(one,value({title:'Другое название визита',kind:'visit',date:one.visit}),()=> 'vet-dupe'),/уже есть/);assert.deepEqual(one,before);
 Core.add(one,value({title:'Ещё один визит',kind:'visit',date:'2026-12-19'}),()=> 'vet-next');assert.equal(Core.petEntries(one).filter(r=>r.kind==='visit').length,2);before=copy(one);assert.throws(()=>Core.edit(one,'vet-next',value({title:'Другое',kind:'visit',date:one.visit}),Core.entry(one,'vet-next')),/уже есть/);assert.deepEqual(one,before);
});

test('completion reuses the same date and automatically stops applying when its source date is changed',()=>{
 const one=pet(),receipt=Core.complete(one,Core.LEGACY,true,Core.entry(one,Core.LEGACY));assert.equal(one.visitCompletedDate,one.visit);assert.equal(Core.petEntries(one).length,0);assert.equal(Core.petEntries(one,{includeDone:true})[0].done,true);Core.restore(one,receipt);assert.equal(one.visitCompletedDate,undefined);
 Core.complete(one,Core.LEGACY,true,Core.entry(one,Core.LEGACY));one.visit='2026-12-28';assert.equal(Core.entry(one,Core.LEGACY).done,false);assert.throws(()=>Core.restore(one,receipt),/уже изменена/);
});

test('removing and restoring a canonical visit changes only visit fields and leaves later custom dates untouched',()=>{
 const one=pet();one.visitTitle='Приём';one.visitCompletedDate=one.visit;const receipt=Core.remove(one,Core.LEGACY,Core.entry(one,Core.LEGACY));assert.equal(one.visit,'');assert.equal(Core.petEntries(one,{includeDone:true}).length,0);Core.add(one,value(),()=> 'food-later');Core.restore(one,receipt);assert.equal(one.visit,'2026-12-12');assert.equal(one.visitTitle,'Приём');assert.equal(one.visitCompletedDate,one.visit);assert.equal(one.careDates[0].id,'food-later');assert.equal(one.weight,'5 кг');
});

test('custom record Undo targets its fields and record identity while preserving independent rows and extension data',()=>{
 const one=pet(),added=Core.add(one,value(),()=> 'food-a');one.careDates[0].extension={keep:true};const expected=Core.entry(one,'food-a'),edited=Core.edit(one,'food-a',value({title:'Запас корма',date:'2026-12-18'}),expected);Core.add(one,value({title:'Игрушка',kind:'other',date:'2026-12-20'}),()=> 'other-b');one.careDates[0].done=true;Core.restore(one,edited);assert.equal(one.careDates[0].title,'Купить корм');assert.equal(one.careDates[0].date,'2026-12-15');assert.equal(one.careDates[0].done,true);assert.deepEqual(one.careDates[0].extension,{keep:true});assert.equal(one.careDates[1].id,'other-b');assert.throws(()=>Core.restore(one,added),/уже изменена/);
 const removed=Core.remove(one,'food-a',Core.entry(one,'food-a'));Core.restore(one,removed);assert.equal(one.careDates[0].id,'food-a');assert.equal(one.careDates[1].id,'other-b');
});

test('Undo of the first own date restores legacy absence, but cannot remove a later independently added date',()=>{
 const one=pet(),original=copy(one),receipt=Core.add(one,value(),()=> 'food-a');Core.restore(one,receipt);assert.deepEqual(one,original);
 const receipt2=Core.add(one,value(),()=> 'food-a');Core.add(one,value({title:'Прогулка',kind:'other'}),()=> 'other-b');Core.restore(one,receipt2);assert.equal(one.careDates.length,1);assert.equal(one.careDates[0].id,'other-b');
});

test('stale expected records and ID collisions cannot overwrite or partially mutate canonical data',()=>{
 const one=pet(),expected=Core.entry(one,Core.LEGACY);one.visit='2026-12-14';const before=copy(one);assert.throws(()=>Core.edit(one,Core.LEGACY,value({kind:'visit'}),expected),/уже изменена/);assert.deepEqual(one,before);
 Core.add(one,value(),()=> 'date-a');const next=copy(one);assert.throws(()=>Core.add(one,value({date:'2026-12-22'}),()=> 'date-a'),/уникальную/);assert.deepEqual(one,next);assert.throws(()=>Core.add(one,value({date:'2026-12-22'}),()=>Core.LEGACY));assert.deepEqual(one,next);assert.throws(()=>Core.remove(one,'missing'),/удалена/);assert.deepEqual(one,next);
});

test('optional new metadata validates through a backup JSON round trip without imposing rules on old pet fields',()=>{
 const one=pet();one.weight={legacy:'unchanged'};Core.add(one,value(),()=> 'own-date');one.careDates[0].extension={notes:['keep']};const snapshot={notebookAdditions:{pets:[one],books:[{id:'old-book'}],daily:{a:true}},treasury:{old:'keep'}},restored=JSON.parse(JSON.stringify(snapshot));assert.equal(Core.validateState(restored),restored);assert.deepEqual(restored,snapshot);
 for(const bad of [{...copy(one),careDates:[{id:'__proto__',...value()}]},{...copy(one),visitCompletedDate:'2026-02-30'},{...copy(one),visitTitle:''},{...copy(one),careDates:null}])assert.throws(()=>Core.validateState({notebookAdditions:{pets:[bad]}}));
 const unsafe=copy(one);unsafe.careDates[0].extension=JSON.parse('{"__proto__":{"polluted":true}}');assert.throws(()=>Core.validatePet(unsafe));assert.equal({}.polluted,undefined);
});
