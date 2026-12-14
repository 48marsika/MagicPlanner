/* Magic Planner build: 60 */
/* Review-only storage: native localStorage and account databases are never used. */
(function(root){
  'use strict';
  const marker=document.querySelector('meta[name="planner-review"][content="synthetic-isolated-v1"]');
  if(!marker)return;
  const namespace='magic-planner:review:v1';let nativeSession=null,sessionBacked=false;
  try{nativeSession=root.sessionStorage;}catch(error){}
  function exampleState(){
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()),part=type=>parts.find(item=>item.type===type).value;
    const today=part('year')+'-'+part('month')+'-'+part('day');
    const add=(date,days)=>{const value=new Date(date+'T12:00:00Z');value.setUTCDate(value.getUTCDate()+days);return value.toISOString().slice(0,10);};
    const dayOffset=(new Date(today+'T12:00:00Z').getUTCDay()+6)%7,monday=add(today,-dayOffset),now=new Date().toISOString();
    const event=(id,title,offset,startMinute,kind,color)=>({id,title,date:add(monday,offset),startMinute,durationMinutes:50,kind,color,recurrence:'weekly',status:'scheduled',notes:'Пример события. Его можно изменить или удалить.',revision:0,createdAt:now,updatedAt:now});
    const task=(id,title,stage,offset,note='Пример задачи проекта')=>({id,title,stage,note,planning:{milestone:offset===0,deadline:offset===null?null:add(monday,offset),dependsOn:[]}});
    return {
      notebookAdditions:{pets:[{id:'review-pet-barsik',name:'Барсик (пример)',species:'Кот/кошка',weight:'4,5',visit:add(today,1),files:[],careDates:[{id:'review-pet-food',title:'Купить корм (пример)',date:add(today,3),kind:'food',done:false}]},{id:'review-pet-rys',name:'Рыся (пример)',species:'Кот/кошка',weight:'3,8',visit:'',files:[]}],projects:{molva:{calendar:{[today]:'Пробная тема МОЛВЫ'},groups:[{id:'review-original-group',name:'Прежние идеи',items:[{id:'review-original-item',title:'Исходная заметка',note:'Тест сохранности'}]}]},lipchanka:{calendar:{[today]:'Пробная тема Липчанки'}}}},
      settings:{appearance:'cozy',theme:'emerald',monthlyTheme:false,device:'auto',title:'MagicPlanner · Режим примеров',quote:'Синтетические данные для проверки интерфейса',opacity:93,customBg:'',sidebarCollapsed:false,overviewWidgets:{titles:{moment:'Время и календарь',countdown:'До маленькой цели'},countdown:{title:'Завершить пробный план',date:add(today,14)}}},
      week:Object.fromEntries(['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'].map((day,index)=>[day,[{text:index===0?'Попробовать новую доску':'',done:false},{text:'',done:false}]])),
      weekStart:monday,yearGoals:[{text:'Прочитать 12 книг',done:false}],weeklyFocus:{[monday]:'Сделать важное и оставить время для отдыха'},habits:[{name:'Прогулка',checks:{[today]:true}},{name:'Чтение',checks:{}}],
      inbox:[{id:'review-personal-docs',text:'Обновить документы',done:false,plannerSection:'personal',personalCategoryId:'docs'},{id:'review-personal-wait',text:'Дождаться ответа о встрече',done:false,plannerSection:'personal',personalCategoryId:'meet',personalWaiting:true},{id:'review-trip-task',text:'Выбрать маршрут поездки',done:false,plannerSection:'personal',personalCategoryId:'visit'}],
      scheduledWeekTasks:[{date:today,task:{id:'review-personal-today',text:'Забрать заказ по дороге домой',done:false,plannerSection:'personal',personalCategoryId:'self'}}],
      personalLife:{version:1,categories:[{id:'docs',name:'Документы',color:'blue'},{id:'meet',name:'Встречи',color:'purple'},{id:'rest',name:'Отдых',color:'green'},{id:'self',name:'Для себя',color:'pink'},{id:'watch',name:'Посмотреть',color:'slate'},{id:'visit',name:'Посетить',color:'teal'},{id:'try',name:'Попробовать',color:'orange'}],wishes:[{id:'review-wish-travel',title:'Небольшое путешествие',notes:'Выбрать город и оставить время для прогулок.',url:'',image:'',categoryId:'visit',status:'idea'},{id:'review-wish-hobby',title:'Попробовать керамику',notes:'Найти уютную мастерскую.',url:'https://example.com/',image:'',categoryId:'try',status:'idea'}]},
      balanceWheel:{version:1,areas:[{id:'health',name:'Здоровье',color:'#5c9d77'},{id:'relations',name:'Отношения',color:'#d77c9d'},{id:'family',name:'Семья',color:'#c99545'},{id:'work',name:'Работа',color:'#658ddd'},{id:'money',name:'Финансы',color:'#489f9a'},{id:'growth',name:'Развитие',color:'#a17ccc'},{id:'rest',name:'Отдых',color:'#d48265'},{id:'home',name:'Дом',color:'#8195af'}],months:{[today.slice(0,7)]:{scores:{health:6,relations:8,family:7,work:5,money:4,growth:8,rest:6,home:7},note:'Пример: оставить больше времени на отдых в следующем месяце.'}}},
      lifePlan:{version:1,dailyPins:{},taskEvents:[],trips:[{id:'review-trip',title:'Выходные в новом городе',startDate:add(today,14),endDate:add(today,16),route:'Поезд → прогулка по центру → музей',links:[{title:'План маршрута',url:'https://example.com/route'}],tasks:[{ref:{kind:'task',id:'review-trip-task'},offsetDays:-7}]}]},
      scheduleStudents:[{id:'review-student',name:'Пробный ученик'}],developmentItems:[{id:'review-course',name:'Пробный курс',url:'https://example.com/course',month:today.slice(0,7),priceCents:0,context:'personal',done:false}],
      molvaCards:[task('review-project-card','Проверить удобство проекта','doing',dayOffset),task('review-project-outline','Подготовить структуру','next',0),task('review-project-prototype','Собрать прототип','doing',2,'Добавить примеры и проверить понятность управления.'),task('review-project-ready','Согласовать результат','done',4),task('review-project-later','Идея следующего этапа','next',null),task('review-project-finish','Проверить финальную версию','next',6)],
      lipchankaCards:[task('review-language-card','Подготовить пробный материал','next',1)],peresvetCards:[task('review-platform-card','Проверить пример модуля','doing',3)],
      projectPlanning:{version:1,passports:{molva:{result:'Удобная доска для спокойной работы над проектом',nextAction:'Проверить карточки и недельный вид',deadline:add(monday,13),health:'onTrack'}}},
      scheduleEntries:[{...event('review-event-work','Пробный урок',dayOffset,600,'work','blue'),studentSource:'planner',studentId:'review-student',studentName:'Пробный ученик'},event('review-event-study','Время для чтения',dayOffset,840,'personal','green'),event('review-event-rest','Прогулка и отдых',dayOffset,1020,'personal','pink')],
      schedulePreferences:{start:480,end:1260,step:15,confirm:true,view:'week'},
      mindmaps:{version:1,activeId:'review-map',maps:[{id:'review-map',title:'Идеи на неделю',nodes:[{id:'review-map-root',text:'Моя неделя',x:0,y:0,parentId:null},{id:'review-map-work',text:'Работа и идеи',x:260,y:-100,parentId:'review-map-root'},{id:'review-map-personal',text:'Отдых и развитие',x:260,y:110,parentId:'review-map-root'}],links:[]}]},
      workspaceBuilder:{version:1,sections:[{id:'overview',title:'Обзор',builtin:true,hidden:false,blocks:[]},{id:'work',title:'Расписание',builtin:true,hidden:false,blocks:['review-note','review-readiness']},{id:'personal',title:'Личное',builtin:true,hidden:false,blocks:['review-note']},{id:'projects',title:'Проект',builtin:true,hidden:false,blocks:['review-project-material']},{id:'custom-review-molva',title:'Молва',builtin:false,hidden:false,blocks:[]},{id:'custom-review-lipchanka',title:'Липчанка Онлайн',builtin:false,hidden:false,blocks:[]}],blocks:[
        {id:'review-project-material',type:'note',title:'Материалы пробного проекта',body:'Здесь остаются ссылки, заметки и решения. Это тот же редактируемый блок проекта.',workspaceAreas:{projects:'decisions'}},
        {id:'review-note',type:'note',title:'Заметка для примера',body:'Одна общая заметка видна в нескольких разделах. Попробуй изменить текст, добавить картинку или создать свою заметку.'},
        {id:'review-readiness',type:'table',title:'Пробная доска готовности',purpose:'readiness',readinessColumns:{task:'review-col-task',done:'review-col-done',due:'review-col-due',note:'review-col-note'},table:{columns:[{id:'review-col-task',label:'Задача',type:'text'},{id:'review-col-done',label:'Готово',type:'checkbox'},{id:'review-col-due',label:'Срок',type:'date'},{id:'review-col-note',label:'Заметка',type:'text'}],rows:[{id:'review-row-one',cells:{'review-col-task':'Попробовать перенос карточки','review-col-done':false,'review-col-due':add(today,2),'review-col-note':'Можно перетащить в «Готово» или поставить отметку.'}},{id:'review-row-two',cells:{'review-col-task':'Открыть режим примеров','review-col-done':true,'review-col-due':today,'review-col-note':'Готовая задача тоже остаётся в общей таблице.'}}]}}
      ]},
      cabinetLayout:{version:30,order:['moment','today','nextEvent','countdown','monthlyGoals','priorities','habits','yearGoals','development','savings','helper'],hidden:[]},
      treasury:{funds:[],payments:[],transactions:[]}
    };
  }
  let entries=null;
  try{const saved=JSON.parse(nativeSession?.getItem(namespace)||'null');if(saved?.version===1&&Array.isArray(saved.entries)&&saved.entries.length<=2000&&saved.entries.every(pair=>Array.isArray(pair)&&pair.length===2&&typeof pair[0]==='string'&&typeof pair[1]==='string'))entries=new Map(saved.entries);}catch(error){}
  if(!entries)entries=new Map([['yuliaPlannerV3',JSON.stringify(exampleState())]]);
  function persist(){try{nativeSession?.setItem(namespace,JSON.stringify({version:1,entries:[...entries]}));sessionBacked=!!nativeSession;}catch(error){sessionBacked=false;}}
  const storage=Object.create(null);
  Object.defineProperties(storage,{
    length:{get:()=>entries.size},key:{value:index=>[...entries.keys()][Number(index)]??null},
    getItem:{value:key=>entries.get(String(key))??null},setItem:{value:(key,value)=>{entries.set(String(key),String(value));persist();}},
    removeItem:{value:key=>{entries.delete(String(key));persist();}},clear:{value:()=>{entries.clear();persist();}},
    [Symbol.toStringTag]:{value:'Storage'}
  });
  try{
    Object.defineProperty(root,'localStorage',{value:storage,configurable:false,writable:false});
    Object.defineProperty(root,'sessionStorage',{value:storage,configurable:false,writable:false});
    Object.defineProperty(root,'indexedDB',{value:undefined,configurable:false,writable:false});
  }catch(error){return;}
  root.addEventListener('storage',event=>event.stopImmediatePropagation(),true);
  persist();
  function reset(){try{nativeSession?.removeItem(namespace);}catch(error){}root.location.reload();}
  root.PlannerReviewIsolation=Object.freeze({ready:true,namespace,get sessionBacked(){return sessionBacked;},reset});
  document.documentElement.dataset.plannerReview='true';
  const style=document.createElement('style');style.textContent='html[data-planner-review] #authOverlay{display:none!important}#plannerReviewBadge{position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:140;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 28px);padding:8px 11px;border:1px solid var(--line,#b9c9b9);border-radius:13px;background:var(--panel-strong,#fffef9);color:var(--text,#2f3a32);box-shadow:0 3px 14px #0002;font:12px/1.35 system-ui}#plannerReviewBadge button{border:0;border-left:1px solid var(--line,#b9c9b9);border-radius:0;padding:2px 0 2px 8px;background:transparent;color:inherit;font:inherit;cursor:pointer}@media print{#plannerReviewBadge{display:none!important}}';document.head.append(style);
  function badge(){
    const overlay=document.getElementById('authOverlay');if(overlay){overlay.hidden=true;overlay.inert=true;overlay.classList.add('hidden');}
    const email=document.getElementById('authEmail');if(email)email.value='';
    if(document.getElementById('plannerReviewBadge'))return;
    const host=document.createElement('aside');host.id='plannerReviewBadge';host.setAttribute('aria-label','Изолированный режим примеров');host.dataset.printIgnore='';
    const label=document.createElement('span');label.textContent='Режим примеров';label.title='Без аккаунта. Изменения хранятся отдельно в этой вкладке.';const button=document.createElement('button');button.type='button';button.textContent='Сбросить примеры';button.onclick=reset;host.append(label,button);document.body.append(host);
  }
  if(document.body)badge();else document.addEventListener('DOMContentLoaded',badge,{once:true});
})(window);
