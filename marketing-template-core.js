/* Magic Planner build: 55 */
/* A reusable SMM workspace is one independent shared block, never a copy of planner calendars. */
(function(root){
  'use strict';
  const copy=value=>JSON.parse(JSON.stringify(value));
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
  const fail=message=>{throw new Error(message);};
  const safeId=value=>typeof value==='string'&&value.length>0&&value.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(value)&&!['__proto__','prototype','constructor'].includes(value);
  const widths=['full','half','third','quarter'],fieldTypes=['text','number','date','checkbox'];
  const definitions=[
    {role:'calendar',type:'calendar',title:'Контент-календарь',hint:'Пиши тему и план прямо в ячейке нужного дня.',width:'full',height:560},
    {role:'urgent',type:'table',title:'🔴 Срочно',hint:'Запиши дело, которое нельзя откладывать, и ближайший срок.',width:'full',height:200,columns:[['Задача','text'],['Срок','date'],['Готово','checkbox']]},
    {role:'focus-week',type:'note',title:'Фокус недели',hint:'Какой один результат нужен к концу этой недели?',width:'quarter',height:200},
    {role:'focus-month',type:'note',title:'Фокус месяца',hint:'Что важно завершить или улучшить за месяц?',width:'quarter',height:200},
    {role:'focus-quarter',type:'note',title:'Фокус квартала',hint:'Какой заметный результат нужен за ближайшие три месяца?',width:'quarter',height:200},
    {role:'focus-year',type:'note',title:'Фокус года',hint:'К чему проект должен прийти к концу года?',width:'quarter',height:200},
    {role:'audience',type:'table',title:'Целевая аудитория',hint:'Кому помогаем? Запиши потребность, ситуацию и частый вопрос человека.',width:'half',height:330,columns:[['Сегмент','text'],['Потребность','text'],['Ситуация','text'],['Вопрос','text']]},
    {role:'strategy',type:'table',title:'Контент-стратегия',hint:'Выбери темы-рубрики, форматы материалов и площадки для публикации.',width:'half',height:330,columns:[['Рубрика','text'],['Формат','text'],['Площадка','text'],['Цель','text']]},
    {role:'funnel',type:'table',title:'Воронка продаж',hint:'Опиши путь человека: знакомство → интерес → решение → возвращение.',width:'half',height:330,columns:[['Этап','text'],['Действие клиента','text'],['Контент','text'],['Следующий шаг','text']]},
    {role:'analytics',type:'table',title:'Аналитика',hint:'Запиши результаты за период и короткий вывод: что повторить или изменить.',width:'half',height:330,columns:[['Дата','date'],['Площадка','text'],['Показатель','text'],['План','number'],['Факт','number'],['Вывод','text']]},
    {role:'ideas',type:'table',title:'Банк идей',hint:'Сохраняй темы, вопросы и удачные мысли. Дату можно выбрать позже.',width:'half',height:330,columns:[['Идея','text'],['Рубрика','text'],['Площадка','text'],['Статус','text']]},
    {role:'competitors',type:'table',title:'Конкуренты',hint:'Добавь ссылку, полезное наблюдение и то, что подходит твоему проекту.',width:'half',height:330,columns:[['Конкурент','text'],['Ссылка','text'],['Наблюдение','text'],['Идея для нас','text']]}
  ];
  function builder(provided){
    const B=provided||(typeof BuilderBlocksCore!=='undefined'?BuilderBlocksCore:root.BuilderBlocksCore)||(typeof require==='function'?require('./builder-blocks.js'):null);
    if(!B?.make||!B?.cell)fail('Не загружены общие таблицы планнера.');return B;
  }
  const defaultId=()=>root.crypto.randomUUID();
  function allocate(factory=defaultId,used=new Set()){
    const id=factory();if(!safeId(id)||used.has(id))fail('Не удалось создать уникальный идентификатор SMM.');used.add(id);return id;
  }
  function validDate(value){
    if(typeof value!=='string'||!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(value)||value<'1900-01-01'||value>'9998-12-31')return false;
    const date=new Date(value+'T12:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
  }
  function safeJson(value,depth=0,tracker={count:0}){
    if(++tracker.count>160000||depth>24)fail('Данные SMM слишком сложные.');
    if(value===null||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)||typeof value==='string'&&value.length<=100000)return;
    if(Array.isArray(value)){if(value.length>10000)fail('Слишком большой список SMM.');for(const item of value)safeJson(item,depth+1,tracker);return;}
    if(!plain(value)||Object.keys(value).some(key=>['__proto__','prototype','constructor'].includes(key)))fail('Некорректные данные SMM.');
    for(const item of Object.values(value))safeJson(item,depth+1,tracker);
  }
  function registerId(id,used,label){if(!safeId(id)||used.has(id))fail('Некорректный или повторный ID '+label+'.');used.add(id);}
  function validateTable(data,used){
    if(!plain(data)||!Array.isArray(data.columns)||data.columns.length<1||data.columns.length>20||!Array.isArray(data.rows)||data.rows.length>1000)fail('В SMM-таблице допустимы 1–20 столбцов и до 1000 строк.');
    const columns=new Map();for(const column of data.columns){if(!plain(column))fail('Некорректный столбец SMM.');registerId(column.id,used,'столбца SMM');if(typeof column.label!=='string'||!column.label.trim()||column.label.length>240||!fieldTypes.includes(column.type))fail('Проверь подпись и тип столбца SMM.');columns.set(column.id,column.type);}
    for(const row of data.rows){if(!plain(row)||!plain(row.cells)||Object.keys(row.cells).some(id=>!columns.has(id)))fail('Значения строки SMM не соответствуют столбцам.');registerId(row.id,used,'строки SMM');for(const [id,value]of Object.entries(row.cells)){
      const type=columns.get(id);if(value==null||value==='')continue;
      if(type==='text'&&(typeof value!=='string'||value.length>20000)||type==='number'&&(typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>Number.MAX_SAFE_INTEGER)||type==='date'&&!validDate(value)||type==='checkbox'&&typeof value!=='boolean')fail('Значение ячейки SMM не соответствует типу столбца.');
    }}
  }
  function validateMarketing(data){
    if(!plain(data)||data.version!==1||!Array.isArray(data.sections)||data.sections.length>64)fail('В шаблоне SMM допустимо до 64 блоков.');safeJson(data);
    if(JSON.stringify(data).length>2000000)fail('Шаблон SMM слишком большой. Раздели данные между независимыми экземплярами.');
    const used=new Set();for(const item of data.sections){
      if(!plain(item))fail('Некорректный блок SMM.');registerId(item.id,used,'блока SMM');const definition=definitions.find(d=>d.role===item.role);
      if(!definition||item.type!==definition.type||typeof item.title!=='string'||!item.title.trim()||item.title.length>240||typeof item.hint!=='string'||item.hint.length>1000||!widths.includes(item.width)||!Number.isInteger(item.height)||item.height<160||item.height>1200||typeof item.collapsed!=='boolean')fail('Проверь название, размер и вид блока SMM.');
      if(item.type==='note'&&(typeof item.body!=='string'||item.body.length>100000))fail('Заметка SMM должна быть текстом до 100 000 символов.');
      if(item.type==='calendar'){
        if(!plain(item.days)||Object.keys(item.days).length>4000)fail('В контент-календаре допустимо до 4000 заполненных дней.');
        for(const [date,value]of Object.entries(item.days))if(!validDate(date)||typeof value!=='string'||value.length>20000)fail('Проверь дату и текст контент-календаря.');
      }
      if(item.type==='table')validateTable(item.table,used);
    }return data;
  }
  function validateState(snapshot){
    const blocks=snapshot.workspaceBuilder?.blocks;if(blocks!==undefined&&!Array.isArray(blocks))fail('Некорректный список общих блоков.');
    for(const block of blocks||[])if(block?.marketing!==undefined){if(block.type!=='note')fail('Рабочее пространство SMM должно быть общим блоком заметки.');validateMarketing(block.marketing);}
    for(const project of Object.values(snapshot.notebookAdditions?.projects||{}))if(project?.marketing!==undefined)validateMarketing(project.marketing);
    return snapshot;
  }
  function find(block,id){
    if(!block||!plain(block.marketing)||!Array.isArray(block.marketing.sections))fail('Шаблон SMM уже удалён.');
    const matches=block.marketing.sections.filter(item=>item.id===id);if(matches.length!==1)fail('Блок SMM удалён или его ID повторяется.');return matches[0];
  }
  function makeSection(role,provided,factory=defaultId,used=new Set()){
    const B=builder(provided),definition=definitions.find(d=>d.role===role);if(!definition)fail('Выбери существующий блок SMM.');
    const id=allocate(factory,used),base={id,role,type:definition.type,title:definition.title,hint:definition.hint,width:definition.width,height:definition.height,collapsed:false};
    if(definition.type==='note')base.body='';
    if(definition.type==='calendar')base.days={};
    if(definition.type==='table'){
      const native=B.make('table',{title:definition.title}),config={blocks:[native]};
      definition.columns.forEach(([label,type],index)=>{if(index<native.table.columns.length)B.editColumn(config,native.id,native.table.columns[index].id,label,type);else B.addColumn(config,native.id,label,type);});
      native.table.columns.forEach(column=>{column.id=allocate(factory,used);});base.table=native.table;
    }
    validateMarketing({version:1,sections:[base]});return base;
  }
  function make(provided,factory=defaultId){
    const B=builder(provided),used=new Set(),block=B.make('note',{title:'SMM и маркетинг',body:''});block.id=allocate(factory,used);block.templateKey='smm-marketing';block.marketing={version:1,sections:definitions.map(d=>makeSection(d.role,B,factory,used))};validateMarketing(block.marketing);return block;
  }
  const editable=new Set(['title','hint','body','table','days','width','height','collapsed']);
  function editSection(block,id,patch,expected){
    validateMarketing(block.marketing);const item=find(block,id);if(expected!==undefined&&!same(item,expected))fail('Блок SMM уже изменился. Открой его заново.');
    if(!plain(patch)||Object.keys(patch).some(key=>!editable.has(key)))fail('Нельзя изменить идентификатор или вид блока SMM.');safeJson(patch);const parsed=copy(patch);
    const next=copy(block.marketing),draft=next.sections.find(s=>s.id===id);Object.assign(draft,parsed);validateMarketing(next);
    const before=copy(item);for(const [key,value]of Object.entries(parsed))item[key]=copy(value);return {id,before,after:copy(item)};
  }
  function moveSection(block,id,delta,expectedOrder){
    validateMarketing(block.marketing);const sections=block.marketing.sections,beforeOrder=sections.map(item=>item.id);if(expectedOrder!==undefined&&!same(beforeOrder,expectedOrder))fail('Порядок блоков SMM уже изменился.');
    if(![-1,1].includes(delta))fail('Перемести блок SMM на одну позицию.');const from=sections.findIndex(item=>item.id===id);if(from<0)fail('Блок SMM удалён.');const to=from+delta;if(to<0||to>=sections.length)return {id,from,to:from,beforeOrder,afterOrder:copy(beforeOrder),changed:false};
    [sections[from],sections[to]]=[sections[to],sections[from]];return {id,from,to,beforeOrder,afterOrder:sections.map(item=>item.id),changed:true};
  }
  function allIds(marketing){const used=new Set();for(const section of marketing.sections){used.add(section.id);for(const column of section.table?.columns||[])used.add(column.id);for(const row of section.table?.rows||[])used.add(row.id);}return used;}
  function remapSection(original,factory,used){
    const item=copy(original);item.id=allocate(factory,used);
    if(item.table){const columns=new Map();for(const column of item.table.columns){const before=column.id;column.id=allocate(factory,used);columns.set(before,column.id);}for(const row of item.table.rows){row.id=allocate(factory,used);row.cells=Object.fromEntries(Object.entries(row.cells).map(([id,value])=>[columns.get(id),value]));}}
    return item;
  }
  function duplicateSection(block,id,provided,factory=defaultId){
    builder(provided);validateMarketing(block.marketing);const original=find(block,id),item=remapSection(original,factory,allIds(block.marketing));item.title=(item.title.slice(0,229)+' — копия').slice(0,240);
    const next=copy(block.marketing),index=next.sections.findIndex(s=>s.id===id)+1;next.sections.splice(index,0,copy(item));validateMarketing(next);block.marketing.sections.splice(index,0,item);return item;
  }
  function duplicateBlock(block,provided,factory=defaultId){
    builder(provided);validateMarketing(block.marketing);const next=copy(block),used=allIds(block.marketing);used.add(block.id);next.id=allocate(factory,used);next.title=(next.title.slice(0,229)+' — копия').slice(0,240);next.marketing.sections=block.marketing.sections.map(s=>remapSection(s,factory,used));validateMarketing(next.marketing);return next;
  }
  function setDay(block,id,date,value,expectedValue){
    validateMarketing(block.marketing);const item=find(block,id);if(item.type!=='calendar'||!validDate(date)||typeof value!=='string'||value.length>20000)fail('Проверь дату и текст контент-календаря.');
    const before=item.days[date]??'';if(expectedValue!==undefined&&before!==expectedValue)fail('Ячейка календаря уже изменилась. Сохрани свой текст и открой день заново.');
    const next=copy(block.marketing),draft=next.sections.find(s=>s.id===id);if(value==='')delete draft.days[date];else draft.days[date]=value;validateMarketing(next);
    if(value==='')delete item.days[date];else item.days[date]=value;return {id,date,before,after:value};
  }
  function tableMutation(block,id,callback,expected,provided){
    const B=builder(provided);validateMarketing(block.marketing);const item=find(block,id);if(item.type!=='table'||typeof callback!=='function')fail('Выбери таблицу SMM.');if(expected!==undefined&&!same(item,expected))fail('Таблица SMM уже изменилась. Открой её заново.');
    const before=copy(item),draft=copy(item),result=callback({blocks:[draft]},draft,B);if(result&&typeof result.then==='function')fail('Изменение таблицы SMM должно быть целым.');
    const next=copy(block.marketing);next.sections[next.sections.findIndex(s=>s.id===id)]=draft;validateMarketing(next);item.table=copy(draft.table);return {id,before,after:copy(item),result};
  }
  const Core={definitions:copy(definitions),widths:copy(widths),safeId,validDate,make,makeSection,validateState,validateMarketing,find,editSection,moveSection,duplicateSection,duplicateBlock,setDay,tableMutation};
  root.MarketingTemplateCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
})(typeof globalThis!=='undefined'?globalThis:this);
