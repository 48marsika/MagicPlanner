const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../workspace-tools.js');
const B=require('../builder-blocks.js');
const seed=()=>({settings:{},week:{Понедельник:[{text:'Найти книгу QA',done:false}]},inbox:[{id:1,text:'Идея QA',done:false}],yearGoals:[{id:123,text:'Цель QA',progress:40}],scheduleEntries:[{id:'event-qa',title:'Встреча QA',date:'2026-12-10',notes:'Обсудить книгу'}],molvaCards:[{id:'card-qa',title:'Проект QA',note:'Заметка о книге',stage:'doing'}],workspaceBuilder:{version:1,sections:[{id:'work',title:'Работа',blocks:['note-qa','table-qa']}],blocks:[{id:'note-qa',type:'note',title:'Запись QA',body:'Книга и идеи'},{id:'table-qa',type:'table',title:'Учёт QA',table:{columns:[{id:'c',label:'Значение',type:'text'}],rows:[{id:'r',cells:{c:'глубокая ячейка'}}]}}]}});

test('one search reads existing tasks, events, goals, projects, notes and table cells without creating IDs or copies',()=>{
  const s=seed(),before=JSON.stringify(s);assert.ok(C.search(s,'книгу').some(result=>result.kind==='task'));assert.ok(C.search(s,'книгу').some(result=>result.kind==='event'));assert.ok(C.search(s,'глубокая ячейка').some(result=>result.kind==='table'));
  assert.equal(C.search(s,'QA','project').length,1);assert.equal(C.search(s,'QA','goal')[0].locator.id,'n:123');assert.equal(JSON.stringify(s),before);assert.equal(s.week.Понедельник[0].id,undefined);
});
test('block filters combine a literal text query with type without interpreting selectors or HTML',()=>{
  const s=seed(),before=JSON.stringify(s);assert.equal(C.blockMatches(s.workspaceBuilder.blocks[0],{query:'КНИГА',type:'note'}),true);assert.equal(C.blockMatches(s.workspaceBuilder.blocks[0],{query:'книга',type:'table'}),false);assert.equal(C.blockMatches({type:'note',title:'<img onerror=QA>'},{query:'<img',type:'all'}),true);assert.equal(C.blockMatches(s.workspaceBuilder.blocks[0],{query:'[data-x]'}),false);assert.equal(JSON.stringify(s),before);
});
test('saved views validate bounded plain values and preserve legacy absence',()=>{
  assert.equal(C.validateViews(undefined),undefined);const valid={version:1,views:[{id:'qa-view',name:'QA вид',sectionId:'work',query:'книга',type:'note'}]};assert.deepEqual(C.validateViews(valid),valid);
  for(const change of [v=>v.views[0].query={},v=>v.views[0].name='',v=>v.views[0].sectionId='__proto__',v=>v.views[0].type='script',v=>v.views.push({...v.views[0]})]){const next=C.clone(valid);change(next);assert.throws(()=>C.validateViews(next));}
  const data=C.clone(valid);C.removeView(data,valid.views[0]);data.views.push({id:'later',name:'Другой',sectionId:'work',query:'',type:'all'});C.restoreView(data,valid.views[0],0);assert.equal(data.views.length,2);assert.throws(()=>C.restoreView(data,valid.views[0],0));
});
test('template preview definitions stay pure and explicit create uses shared builder records',()=>{
  const s=seed(),before=JSON.stringify(s);assert.equal(C.templates.length,7);assert.equal(C.recommendedTemplate('misc','shopping'),'shopping-list');assert.equal(C.recommendedTemplate('personal','trips'),'trip-note');assert.equal(C.recommendedTemplate('self','care'),'reflection-note');assert.equal(JSON.stringify(s),before);
  for(const template of C.templates){const config={version:1,sections:[{id:'work',title:'Работа',blocks:[]}],blocks:[]};const block=C.createTemplate(config,'work',template.key,template.title,B);assert.equal(config.blocks.length,1);assert.deepEqual(config.sections[0].blocks,[block.id]);assert.equal(block.templateKey,template.key);if(template.type==='table'){assert.equal(block.table.rows.length,template.rows);assert.deepEqual(block.table.columns.map(c=>[c.label,c.type]),template.columns);}}
});

test('finance and student search indexes stored labels only, not account fields, keys, amounts or row payloads',()=>{
  const s=seed();s.treasury={funds:[{name:'Копилка QA',current:12345,accountNumber:'SECRET-ACCOUNT'}],payments:[{name:'Платёж QA',secret:'PRIVATE-PAYMENT'}]};s.salaryMonths={'2026-12':{sources:[{name:'Источник QA',amount:'PRIVATE-AMOUNT'}]}};s.scheduleStudents=[{id:'local-qa',name:'Ученик QA',secret:'PRIVATE-STUDENT'}];const before=JSON.stringify(s),context={students:[{source:'journal',id:'journal-qa',name:'Журнал QA',key:'PRIVATE-KEY',price:'PRIVATE-PRICE'}]};
  const entries=C.catalog(s,context).filter(item=>['finance','student'].includes(item.kind)),json=JSON.stringify(entries);assert.ok(C.search(s,'Копилка','finance').length);assert.ok(C.search(s,'Журнал','student',60,context).length);for(const value of ['SECRET-ACCOUNT','PRIVATE-PAYMENT','PRIVATE-AMOUNT','PRIVATE-STUDENT','PRIVATE-KEY','PRIVATE-PRICE'])assert.equal(json.includes(value),false);assert.equal(JSON.stringify(s),before);
});
