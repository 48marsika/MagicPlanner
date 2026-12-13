const test=require('node:test'),assert=require('node:assert/strict');
const Core=require('../molva-launch-core.js'),copy=v=>JSON.parse(JSON.stringify(v));
test('the neutral catalog has stable unique tasks in four agreed groups and no private account details',()=>{
 assert.deepEqual(Core.groups.map(g=>g.title),['Бренд и оформление','Аккаунты и доступы','До переезда','После закрытия кредита']);
 const rows=Core.groups.flatMap(g=>g.items),ids=rows.map(r=>r.id),text=rows.map(r=>r.text+' '+(r.note||'')).join('\n');
 assert.equal(new Set(ids).size,ids.length);assert.equal(ids.length,76);assert.ok(ids.every(id=>/^[a-z][a-z0-9-]+$/.test(id)));
 for(const fragment of ['МОЛВА́ / MOLVÁ','Сирин, не Сокол','8–12','6–8','этомолва.рф','баюнъ.рф','Новый домен не нужен','Langlisto → Работник → МОЛВА','B1–B2','без автосписаний'])assert.ok(text.includes(fragment),fragment);
 assert.doesNotMatch(text,/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|\d+[\s\u00a0]*(?:₽|руб\.?)/i);
 const service=rows.find(r=>r.id==='accounts-register');for(const column of ['Сервис','ссылка','владелец','восстановление','2FA','продление'])assert.ok(service.note.includes(column));
 assert.ok(Core.groups.find(g=>g.id==='after-credit').items.some(r=>r.id==='after-test-payment'));assert.ok(Core.groups.find(g=>g.id==='after-credit').items.some(r=>r.id==='after-server'));
});
test('opening, counting and changing returned rows never initialize or mutate saved data',()=>{
 const snapshot={notebookAdditions:{projects:{molva:{calendar:{'2026-12-13':'keep'},marketing:{keep:true}}},pets:[{name:'Пример'}],books:['keep']}},before=copy(snapshot);
 Core.validateState(snapshot);const first=Core.read(undefined);assert.ok(first.flatMap(g=>g.items).every(r=>!r.done));first[0].items[0].done=true;first[0].items[0].text='Changed copy';assert.equal(Core.read(undefined)[0].items[0].done,false);assert.notEqual(Core.read(undefined)[0].items[0].text,'Changed copy');assert.deepEqual(Core.summary(undefined),{total:76,done:0});assert.deepEqual(snapshot,before);
 assert.deepEqual(Core.setDone(undefined,'brand-logo',false,false),{value:undefined,changed:false});assert.throws(()=>Core.groups.push({}));
});
test('a first mark materializes once; reopen, JSON roundtrip and unmark preserve all other progress and metadata',()=>{
 let data=Core.setDone(undefined,'brand-logo',true,false).value;assert.deepEqual(data,{version:1,checked:{'brand-logo':true}});
 data.extension={keep:['metadata']};data.checked['future-compatible-task']=true;const before=copy(data),result=Core.setDone(data,'after-https',true,false);assert.equal(result.changed,true);assert.deepEqual(data,before);assert.equal(result.value.checked['brand-logo'],true);assert.equal(result.value.checked['future-compatible-task'],true);assert.deepEqual(result.value.extension,before.extension);
 const reloaded=copy(result.value);for(let n=0;n<3;n++){Core.read(reloaded);Core.summary(reloaded);}assert.deepEqual(reloaded,result.value);assert.deepEqual(Core.summary(reloaded),{total:76,done:2});
 const unchecked=Core.setDone(reloaded,'brand-logo',false,true).value;assert.equal(Core.read(unchecked)[0].items[0].done,false);assert.equal(unchecked.checked['after-https'],true);assert.equal(unchecked.checked['future-compatible-task'],true);assert.deepEqual(unchecked.extension,before.extension);assert.equal(Core.summary(unchecked).done,1);
 const empty=Core.setDone(Core.setDone(undefined,'brand-logo',true,false).value,'brand-logo',false,true).value;assert.deepEqual(empty,{version:1,checked:{}});assert.equal(Core.read(empty).length,4);
});
test('targeted compare-and-set allows independent marks but rejects a stale mark atomically',()=>{
 const first=Core.setDone(undefined,'brand-logo',true,false).value,later=Core.setDone(first,'brand-avatar',true,false).value,before=copy(later);
 const changed=Core.setDone(later,'brand-logo',false,true);assert.equal(changed.value.checked['brand-avatar'],true);assert.throws(()=>Core.setDone(later,'brand-logo',false,false),/уже изменена/);assert.deepEqual(later,before);assert.deepEqual(Core.setDone(later,'brand-logo',true,true),{value:later,changed:false});
});
test('malformed, prototype-bearing and unbounded values reject without losing caller data',()=>{
 const good={version:1,checked:{'brand-logo':true},extension:{keep:true}},before=copy(good);
 for(const bad of [{version:2,checked:{}},{version:1,checked:[]},{version:1,checked:{'brand-logo':'yes'}},{version:1,checked:{'bad id':true}},{version:1,checked:Object.create({inherited:true})},{version:1,checked:{constructor:true}},{version:1,checked:{},extension:undefined},{version:1,checked:{},extension:Infinity},{version:1,checked:{},extension:'x'.repeat(20001)},JSON.parse('{"version":1,"checked":{},"__proto__":{"polluted":true}}')])assert.throws(()=>Core.validateData(bad));
 const tooMany={version:1,checked:{}};for(let i=0;i<1001;i++)tooMany.checked['future-'+i]=false;assert.throws(()=>Core.validateData(tooMany));
 for(const id of ['__proto__','constructor','prototype','not-a-catalog-task','brand logo'])assert.throws(()=>Core.setDone(good,id,true,false));
 assert.throws(()=>Core.setDone(good,'brand-logo','yes',true));assert.throws(()=>Core.setDone(good,'brand-logo',false,'yes'));assert.deepEqual(good,before);assert.equal({}.polluted,undefined);
 assert.throws(()=>Core.validateState({notebookAdditions:{molvaLaunchChecklist:{version:1,checked:null}}}));
});
