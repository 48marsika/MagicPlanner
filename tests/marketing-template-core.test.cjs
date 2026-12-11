const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../marketing-template-core.js');
const B=require('../builder-blocks.js');
const P=require('../persistence.js');
const copy=value=>JSON.parse(JSON.stringify(value));
const ids=prefix=>{let n=0;return ()=>prefix+'-'+(++n);};
const fixture=prefix=>Core.make(B,ids(prefix||'smm'));
const byRole=(block,role)=>block.marketing.sections.find(section=>section.role===role);
function allIds(block){return [block.id,...block.marketing.sections.flatMap(section=>[section.id,...(section.table?.columns||[]).map(c=>c.id),...(section.table?.rows||[]).map(r=>r.id)])];}

test('one reusable template has twelve empty sections and literal beginner hints without copying planner calendars',()=>{
  const legacy={settings:{title:'Планнер'},week:{Понедельник:[{text:'Существующее дело',done:false}]},scheduleEntries:[{title:'Оригинальное событие'}],notebookAdditions:{projects:{molva:{calendar:{'2026-12-11':'Существующий календарь'}}}}};
  const before=copy(legacy),block=fixture();
  assert.equal(Core.validateState(legacy),legacy);assert.deepEqual(legacy,before);
  assert.equal(block.type,'note');assert.equal(block.templateKey,'smm-marketing');assert.equal(block.body,'');assert.equal(block.marketing.sections.length,12);
  assert.equal(byRole(block,'urgent').title,'🔴 Срочно');assert.equal(byRole(block,'calendar').width,'full');
  for(const section of block.marketing.sections){assert.ok(section.hint.trim());assert.equal(section.collapsed,false);if(section.type==='note')assert.equal(section.body,'');if(section.type==='calendar')assert.deepEqual(section.days,{});if(section.type==='table')assert.deepEqual(section.table.rows,[]);}
  assert.deepEqual(block.marketing.sections.filter(s=>s.role.startsWith('focus-')).map(s=>s.role),['focus-week','focus-month','focus-quarter','focus-year']);
  assert.equal(new Set(allIds(block)).size,allIds(block).length);
});

test('independent instances keep different identities and editable data even in the same section',()=>{
  const one=fixture('lipchanka'),two=fixture('molva'),before=copy(two),first=byRole(one,'focus-month'),calendar=byRole(one,'calendar');
  assert.equal(allIds(one).some(id=>allIds(two).includes(id)),false);
  Core.editSection(one,first.id,{body:'Новый результат',title:'Наш фокус'},copy(first));
  Core.setDay(one,calendar.id,'2026-12-11','Пост о новом уроке','');
  assert.deepEqual(two,before);assert.equal(first.body,'Новый результат');assert.equal(calendar.days['2026-12-11'],'Пост о новом уроке');
});

test('optional shared and native-project marketing metadata validate while old project, pet and development fields stay untouched',()=>{
  const one=fixture(),snapshot={notebookAdditions:{projects:{molva:{calendar:{'2026-12-11':'Оригинал'},marketing:copy(one.marketing),extension:{keep:true}}},pets:[{name:'Барсик'}],development:{done:5}},workspaceBuilder:{blocks:[one]}};
  const before=copy(snapshot);assert.equal(Core.validateState(snapshot),snapshot);assert.deepEqual(snapshot,before);
  snapshot.notebookAdditions.projects.molva.marketing.sections[0].height=NaN;assert.throws(()=>Core.validateState(snapshot));
  const malformed=copy(one.marketing);malformed.sections[0].extension=JSON.parse('{"__proto__":{"polluted":true}}');assert.throws(()=>Core.validateMarketing(malformed),/Некорректные/);assert.equal({}.polluted,undefined);
  assert.throws(()=>Core.validateState({workspaceBuilder:{blocks:[{...one,type:'widget'}]}}),/общим блоком/);
});

test('section edits preflight every field, reject stale snapshots and preserve unknown extension data and the canonical object',()=>{
  const block=fixture(),section=byRole(block,'focus-week');block.marketing.future={keep:true};section.future={nested:['keep',1]};
  const original=copy(section),before=copy(block);assert.throws(()=>Core.editSection(block,section.id,{title:'Новый заголовок',height:5},original));assert.deepEqual(block,before);
  assert.throws(()=>Core.editSection(block,section.id,{title:'Новый заголовок',height:undefined},original));assert.deepEqual(block,before);
  assert.throws(()=>Core.editSection(block,section.id,{id:'different'},original));assert.deepEqual(block,before);
  Core.editSection(block,section.id,{body:'<script>ordinary text</script>',width:'half',height:360},original);
  assert.equal(Core.find(block,section.id),section);assert.deepEqual(section.future,original.future);assert.deepEqual(block.marketing.future,{keep:true});assert.equal(section.body,'<script>ordinary text</script>');
  const after=copy(block);assert.throws(()=>Core.editSection(block,section.id,{body:'Позднее'},original),/уже изменился/);assert.deepEqual(block,after);
});

test('calendar edits retain each existing date, reject stale values and impossible dates, and remove only an explicitly cleared day',()=>{
  const block=fixture(),calendar=byRole(block,'calendar');calendar.future={keep:'calendar'};
  Core.setDay(block,calendar.id,'2028-02-29','Первый план','');Core.setDay(block,calendar.id,'2028-03-01','Второй план','');
  const before=copy(block);assert.throws(()=>Core.setDay(block,calendar.id,'2028-02-29','Старый ввод',''),/уже изменилась/);assert.deepEqual(block,before);
  for(const date of ['2026-02-29','2026-13-01','1899-12-31','9999-01-01','__proto__']){assert.throws(()=>Core.setDay(block,calendar.id,date,'Текст'));assert.deepEqual(block,before);}
  assert.throws(()=>Core.setDay(block,calendar.id,'2028-04-01','x'.repeat(20001)));assert.deepEqual(block,before);
  Core.setDay(block,calendar.id,'2028-02-29','','Первый план');assert.equal(Object.hasOwn(calendar.days,'2028-02-29'),false);assert.equal(calendar.days['2028-03-01'],'Второй план');assert.deepEqual(calendar.future,{keep:'calendar'});
});

test('native typed table operations stay atomic on conversion failures and retain rows, extension fields and section identity',()=>{
  const block=fixture(),section=byRole(block,'analytics');section.table.future={keep:true};const sectionId=section.id;
  let firstId,secondId;
  const before=copy(section);const added=Core.tableMutation(block,section.id,(config,draft,Native)=>{firstId=Native.addRow(config,draft.id).id;secondId=Native.addRow(config,draft.id).id;},before,B);
  assert.deepEqual(added.before,before);assert.equal(Core.find(block,sectionId),section);assert.equal(section.table.rows.length,2);assert.deepEqual(section.table.future,{keep:true});
  const textColumn=section.table.columns[1],numberColumn=section.table.columns[3],dateColumn=section.table.columns[0];
  Core.tableMutation(block,section.id,(config,draft,Native)=>{Native.setCell(config,draft.id,firstId,textColumn.id,'12,50','');Native.setCell(config,draft.id,secondId,textColumn.id,'не число','');Native.setCell(config,draft.id,firstId,numberColumn.id,'1 234,5','');Native.setCell(config,draft.id,firstId,dateColumn.id,'2028-02-29','');},copy(section),B);
  assert.equal(section.table.rows[0].cells[numberColumn.id],1234.5);assert.equal(section.table.rows[0].cells[dateColumn.id],'2028-02-29');
  const stable=copy(block);assert.throws(()=>Core.tableMutation(block,section.id,(config,draft,Native)=>Native.editColumn(config,draft.id,textColumn.id,'Число','number'),copy(section),B),/Строка 2/);assert.deepEqual(block,stable);
  assert.throws(()=>Core.tableMutation(block,section.id,async()=>{},copy(section),B),/целым/);assert.deepEqual(block,stable);
  assert.throws(()=>Core.tableMutation(block,section.id,()=>{},before,B),/уже изменилась/);assert.deepEqual(block,stable);
});

test('duplicating a section or instance remaps all known table identities and cell keys without sharing edited content',()=>{
  const block=fixture('source'),section=byRole(block,'urgent');section.extension={keep:true};
  Core.tableMutation(block,section.id,(config,draft,Native)=>{const row=Native.addRow(config,draft.id);Native.setCell(config,draft.id,row.id,draft.table.columns[0].id,'Проверить публикацию','');},copy(section),B);
  const duplicate=Core.duplicateSection(block,section.id,B,ids('duplicate'));
  assert.notEqual(duplicate.id,section.id);assert.equal(duplicate.table.rows[0].cells[duplicate.table.columns[0].id],'Проверить публикацию');assert.deepEqual(duplicate.extension,{keep:true});
  assert.equal(duplicate.table.columns.some(c=>section.table.columns.some(old=>old.id===c.id)),false);assert.notEqual(duplicate.table.rows[0].id,section.table.rows[0].id);
  Core.tableMutation(block,duplicate.id,(config,draft,Native)=>Native.setCell(config,draft.id,draft.table.rows[0].id,draft.table.columns[0].id,'Независимая запись','Проверить публикацию'),copy(duplicate),B);
  assert.equal(section.table.rows[0].cells[section.table.columns[0].id],'Проверить публикацию');
  const calendar=byRole(block,'calendar');Core.setDay(block,calendar.id,'2026-12-11','Исходный календарь','');block.workspaceAreas={projects:'decisions'};block.future={keep:'wrapper'};
  const cloned=Core.duplicateBlock(block,B,ids('clone'));
  assert.equal(allIds(block).some(id=>allIds(cloned).includes(id)),false);assert.deepEqual(cloned.future,block.future);assert.deepEqual(cloned.workspaceAreas,block.workspaceAreas);
  Core.setDay(cloned,byRole(cloned,'calendar').id,'2026-12-11','Изменённая копия','Исходный календарь');assert.equal(calendar.days['2026-12-11'],'Исходный календарь');
});

test('reordering is guarded by rendered order and retains the original objects and later independent content',()=>{
  const block=fixture(),first=block.marketing.sections[0],second=block.marketing.sections[1],order=block.marketing.sections.map(s=>s.id);
  const change=Core.moveSection(block,second.id,-1,order);assert.equal(change.changed,true);assert.equal(block.marketing.sections[0],second);assert.equal(block.marketing.sections[1],first);
  second.body='Поздняя заметка';const before=copy(block);assert.throws(()=>Core.moveSection(block,first.id,1,order),/Порядок/);assert.deepEqual(block,before);
  Core.moveSection(block,second.id,1,change.afterOrder);assert.equal(block.marketing.sections[1],second);assert.equal(second.body,'Поздняя заметка');
  assert.equal(Core.moveSection(block,first.id,-1).changed,false);
});

test('empty workspaces remain valid after deletion while section, table and identifier bounds prevent partial duplication',()=>{
  const block=fixture(),factory=ids('limit');while(block.marketing.sections.length<64)block.marketing.sections.push(Core.makeSection('focus-week',B,factory));Core.validateMarketing(block.marketing);
  const before=copy(block);assert.throws(()=>Core.duplicateSection(block,block.marketing.sections[0].id,B,ids('overflow')),/64/);assert.deepEqual(block,before);
  assert.throws(()=>Core.duplicateBlock(block,B,()=>block.id),/идентификатор/);assert.deepEqual(block,before);
  const bad=fixture();byRole(bad,'urgent').table.columns[0].id=byRole(bad,'urgent').id;assert.throws(()=>Core.validateMarketing(bad.marketing),/повторный ID/);
  block.marketing.sections=[];assert.equal(Core.validateMarketing(block.marketing),block.marketing);
  assert.throws(()=>Core.makeSection('commercial-launch',B,ids('forbidden')),/существующий блок/);
});

test('native backup round trips preserve the optional independent template, its calendar and unknown metadata',()=>{
  const block=fixture(),calendar=byRole(block,'calendar');Core.setDay(block,calendar.id,'2026-12-11','Текст календаря','');block.marketing.future={keep:['one','two']};
  const snapshot={settings:{title:'Планнер'},week:{Понедельник:[]},workspaceBuilder:{version:1,sections:[{id:'projects',title:'Проект',builtin:true,hidden:false,blocks:[block.id]}],blocks:[block]}};
  const parsed=P.parseBackup(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:snapshot}),{settings:{title:'Планнер'},week:{Понедельник:[]}});
  Core.validateState(parsed);assert.deepEqual(parsed,snapshot);assert.equal(parsed.workspaceBuilder.blocks[0].marketing.sections.find(s=>s.role==='calendar').days['2026-12-11'],'Текст календаря');
});
