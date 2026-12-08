const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../builder-blocks.js');
const copy=value=>JSON.parse(JSON.stringify(value));
const config=()=>({version:1,sections:[{id:'one',title:'Один',blocks:[]},{id:'two',title:'Два',blocks:[]}],blocks:[]});
function tableFixture(){
  const data=config(),block=Core.make('table',{title:'Расходы'});data.blocks.push(block);Core.attach(data,'one',block.id);
  return {data,block,table:block.table};
}
test('development widget reflects the shared training table readiness without copying its records',()=>{
  const rows=[{id:'course',name:'Курс по работе',done:true},{id:'book',name:'Книга',done:false}],before=copy(rows);
  const summary=Core.summary({},'development',{development:{training:{total:2,done:1,rows}}});
  assert.deepEqual(summary.stats,[['Готово','1 из 2']]);
  assert.deepEqual(summary.rows.map(row=>[row.label,row.percent]),[['Курс по работе',100],['Книга',0]]);
  assert.deepEqual(rows,before);
});
test('one shared registry record can be attached twice, detached locally and restored with all references',()=>{
  const data=config(),note=Core.make('note',{title:'Общее',body:'Одна запись'});data.blocks.push(note);
  Core.attach(data,'one',note.id);Core.attach(data,'two',note.id);Core.attach(data,'one',note.id);
  assert.equal(data.blocks.length,1);assert.deepEqual(data.sections[0].blocks,[note.id]);
  const detached=Core.detach(data,'one',note.id);assert.equal(data.blocks[0].body,'Одна запись');assert.deepEqual(data.sections[1].blocks,[note.id]);
  Core.attach(data,detached.sectionId,detached.blockId,detached.index);
  const removed=Core.remove(data,note.id);assert.equal(data.blocks.length,0);assert.ok(data.sections.every(section=>section.blocks.length===0));
  data.blocks.push(Core.make('note',{title:'Новая независимая запись'}));Core.restore(data,removed);
  assert.equal(data.blocks.length,2);assert.ok(data.sections.every(section=>section.blocks[0]===note.id));
});
test('restoring a removed block preserves it even if one of its original sections was deleted',()=>{
  const data=config(),note=Core.make('note');data.blocks.push(note);Core.attach(data,'one',note.id);Core.attach(data,'two',note.id);
  const removed=Core.remove(data,note.id);data.sections.splice(0,1);Core.restore(data,removed);
  assert.equal(data.blocks[0].id,note.id);assert.deepEqual(data.sections[0].blocks,[note.id]);
  assert.throws(()=>Core.restore(data,removed),/уже существует/);
});
test('typed cells accept localized numbers, blanks and real dates without persisting numeric drafts',()=>{
  assert.equal(Core.cell('number','1 234,50'),1234.5);assert.equal(Core.cell('number','-12,5'),-12.5);
  assert.equal(Core.cell('number','1e3'),1000);assert.equal(Core.cell('number','0.0000000000000000000001'),1e-22);
  for(const value of ['Infinity','NaN','1.2.3','1e400','1e-400','999999999999999999999','1.1234567890123456'])assert.throws(()=>Core.cell('number',value),value);
  assert.equal(Core.cell('number',''),'');assert.equal(Core.cell('checkbox',null),false);assert.equal(Core.cell('checkbox',true),true);
  assert.throws(()=>Core.cell('checkbox','true'));assert.equal(Core.cell('date','2028-02-29'),'2028-02-29');
  for(const value of ['2026-02-29','2026-04-31','2026-13-01'])assert.throws(()=>Core.cell('date',value),value);
  assert.equal(Core.cell('text','<b>обычный текст</b>'),'<b>обычный текст</b>');
});
test('cell edits reject stale values and leave the shared record untouched',()=>{
  const {data,block,table}=tableFixture(),row=Core.addRow(data,block.id),column=table.columns[1];
  assert.equal(Core.setCell(data,block.id,row.id,column.id,'10,50',''),10.5);
  const before=copy(data);assert.throws(()=>Core.setCell(data,block.id,row.id,column.id,'999',''),/изменилась/);assert.deepEqual(data,before);
});
test('column conversion is atomic, rejects incompatible rows and supports empty tables safely',()=>{
  const {data,block,table}=tableFixture(),column=table.columns[0],first=Core.addRow(data,block.id),second=Core.addRow(data,block.id);
  first.cells[column.id]='12,50';second.cells[column.id]='не число';const before=copy(data);
  assert.throws(()=>Core.editColumn(data,block.id,column.id,'Сумма','number'),/Строка 2/);assert.deepEqual(data,before);
  second.cells[column.id]='25';Core.editColumn(data,block.id,column.id,'Сумма','number');assert.equal(first.cells[column.id],12.5);assert.equal(second.cells[column.id],25);
  table.rows=[];assert.throws(()=>Core.editColumn(data,block.id,column.id,'Сумма','unexpected'),/тип/);
});
test('column removal deletes orphan keys and undo restores values while keeping later rows and edits',()=>{
  const {data,block,table}=tableFixture(),row=Core.addRow(data,block.id),column=table.columns[0];
  row.cells[column.id]='Исходная запись';const removed=Core.removeColumn(data,block.id,column.id);
  assert.equal(Object.hasOwn(row.cells,column.id),false);
  const later=Core.addRow(data,block.id);later.cells[table.columns[0].id]=42;
  Core.restoreColumn(data,block.id,removed);assert.equal(row.cells[column.id],'Исходная запись');assert.equal(later.cells[column.id],'');assert.equal(later.cells[table.columns[1].id],42);
  assert.throws(()=>Core.removeColumn(data,block.id,'missing'),/уже удалён/);
});
test('row undo preserves extension metadata and validates values against a changed column type before restoring',()=>{
  const {data,block,table}=tableFixture(),row=Core.addRow(data,block.id),column=table.columns[0];
  row.extra={privateTag:'preserved'};row.cells[column.id]='abc';const removed=Core.removeRow(data,block.id,row.id);
  Core.editColumn(data,block.id,column.id,'Число','number');const before=copy(data);
  assert.throws(()=>Core.restoreRow(data,block.id,removed),/число/);assert.deepEqual(data,before);
  Core.editColumn(data,block.id,column.id,'Текст','text');Core.restoreRow(data,block.id,removed);
  assert.deepEqual(table.rows[0].extra,{privateTag:'preserved'});assert.equal(table.rows[0].cells[column.id],'abc');
});
test('block order changes per section without changing any shared data',()=>{
  const data=config(),a=Core.make('note',{title:'A'}),b=Core.make('note',{title:'B'});data.blocks.push(a,b);
  Core.attach(data,'one',a.id);Core.attach(data,'one',b.id);Core.attach(data,'two',a.id);Core.attach(data,'two',b.id);
  Core.move(data,'one',b.id,-1);assert.deepEqual(data.sections[0].blocks,[b.id,a.id]);assert.deepEqual(data.sections[1].blocks,[a.id,b.id]);assert.equal(data.blocks[0].title,'A');
});
test('live widget summaries read shared sources without changing or copying source records',()=>{
  const snapshot={weekStart:'2026-12-07',week:{Вторник:[{text:'Работа',done:false},{text:'Чтение',done:true}]},yearGoals:[{text:'Запуск',progress:50}],monthlyPlans:{'2026-12':[{name:'Испанский',goal:8,days:[1,2]}]},creditTracker:{initialCents:10000,payments:[{amountCents:1000}]}};
  const before=copy(snapshot),context={date:'2026-12-08',period:'2026-12',savings:{rows:[{name:'Цель',totalCents:1000,targetCents:2000,progress:50},{name:'Архив',archived:true,totalCents:5000}]}};
  assert.equal(Core.summary(snapshot,'today',context).stats[0][1],'1 из 2');
  assert.equal(Core.summary(snapshot,'goals',context).rows[0].percent,50);
  assert.equal(Core.summary(snapshot,'monthPlans',context).rows[0].percent,25);
  assert.equal(Core.summary(snapshot,'savings',context).rows.length,1);
  assert.equal(Core.summary(snapshot,'credit',context).rows[0].value,9000);
  snapshot.weekStart='2026-11-02';assert.match(Core.summary(snapshot,'today',context).empty,/другой недели/);snapshot.weekStart='2026-12-07';assert.deepEqual(snapshot,before);
});
test('linked priority images retain the existing larger source allowance while new note uploads stay bounded',()=>{
  const image='data:image/png;base64,'+'a'.repeat(160000);
  assert.equal(Core.safeImage(image),false);assert.equal(Core.safeImage(image,1400000),true);
  const summary=Core.summary({monthPriorities:{'2026-12':[{title:'Важное',image}]}},'priorities',{period:'2026-12'});
  assert.equal(summary.rows[0].image,image);
  assert.throws(()=>Core.make('note',{image}),/Картинка/);
  assert.equal(Core.safeImage('data:image/svg+xml;base64,YQ=='),false);
});
