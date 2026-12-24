/* Magic Planner build: 78 */
const notebookCourseSeed=[{"name": "Linux и терминал", "month": "2027-01", "url": "https://stepik.org/course/73/promo", "notes": "Linux и терминал. [Введение в Linux](https://stepik.org/course/73/promo). Если вводную часть HTML/CSS ещё не прошла — выделим на неё первые несколько занятий.\nПрактика: Ориентироваться в папках, читать файлы и журналы, понимать права доступа, процессы, свободное место и память.", "context": "work", "priceCents": 0, "done": false}, {"name": "Сети и устройство веба", "month": "2027-02", "url": "https://stepik.org/course/303033/promo", "notes": "Сети и устройство веба. [«Просто о простом»: курс для начинающих сетевых специалистов](https://stepik.org/course/303033/promo). Основные темы: IP, DNS, порты, TCP, HTTP/HTTPS.\nПрактика: Объяснить путь от ввода адреса до открытия сайта. Различать проблему сети, недоступное приложение и ошибку отдельного запроса.", "context": "work", "priceCents": 0, "done": false}, {"name": "Git и первые Bash-скрипты", "month": "2027-03", "url": "https://stepik.org/course/282407/promo", "notes": "Git и первые Bash-скрипты. [Git для тестировщика](https://stepik.org/course/282407/promo) — несмотря на название, нужная нам база Git. Bash закрепляем по курсу Linux; пробелы — через [Основы командной строки](https://stepik.org/course/245048/promo).\nПрактика: Сделать ветку, прочитать изменения, сохранить версию, разрешить простой учебный конфликт и вернуть прежний код.", "context": "work", "priceCents": 0, "done": false}, {"name": "Python для автоматизации", "month": "2027-04", "url": "https://stepik.org/course/58852/promo", "notes": "Python для автоматизации. Выбранные разделы [«Поколение Python»: курс для начинающих](https://stepik.org/course/58852/promo): условия, циклы, строки, списки и функции. Затем файлы и JSON на собственной практике.\nПрактика: Написать скрипт, который проверяет папку, считает объём и контрольные суммы файлов, формирует отчёт.", "context": "work", "priceCents": 0, "done": false}, {"name": "SQL и PostgreSQL", "month": "2027-05", "url": "https://stepik.org/course/63054/promo", "notes": "SQL и PostgreSQL. [Интерактивный тренажёр по SQL](https://stepik.org/course/63054/promo), затем выбранные главы [PostgreSQL Tutorial](https://www.postgresql.org/docs/current/tutorial.html).\nПрактика: Создать учебные таблицы пользователей, уроков и результатов; написать запросы с фильтрами и связями; сделать первую копию учебной базы и восстановить её отдельно.", "context": "work", "priceCents": 0, "done": false}, {"name": "Основы JavaScript", "month": "2027-06", "url": "https://learn.javascript.ru/", "notes": "Основы JavaScript. [Современный учебник JavaScript](https://learn.javascript.ru/): функции, объекты, массивы, JSON, ошибки, Promise и async/await.\nПрактика: Читать небольшую функцию, объяснять её вход и результат, находить простую ошибку и проверять исправление.", "context": "work", "priceCents": 0, "done": false}, {"name": "Backend: Node.js, немного TypeScript и Fastify", "month": "2027-07", "url": "https://nodejs.org/learn/getting-started/introduction-to-nodejs", "notes": "Backend: Node.js, немного TypeScript и Fastify. [Node.js Learn](https://nodejs.org/learn/getting-started/introduction-to-nodejs) и [Fastify Getting Started](https://fastify.dev/docs/latest/Guides/Getting-Started/).\nПрактика: Сделать маленькую учебную API: получить уроки, записать результат, проверить входные данные. Разобраться в запросах, ответах, настройках и правах доступа.", "context": "work", "priceCents": 0, "done": false}, {"name": "Docker и Compose", "month": "2027-08", "url": "https://stepik.org/course/253174/promo", "notes": "Docker и Compose. [Знакомство с Docker](https://stepik.org/course/253174/promo), затем [официальный практикум Docker](https://docs.docker.com/learn/paths/get-started-with-docker-containers/).\nПрактика: Запустить учебное приложение и PostgreSQL вместе. Понимать образы, контейнеры, сети и тома; сохранять данные после перезапуска.", "context": "work", "priceCents": 0, "done": false}, {"name": "Развёртывание приложения", "month": "2027-09", "url": "https://nginx.org/ru/docs/beginners_guide.html", "notes": "Развёртывание приложения. [Nginx для начинающих](https://nginx.org/ru/docs/beginners_guide.html), затем [настройка HTTPS](https://nginx.org/ru/docs/http/configuring_https_servers.html).\nПрактика: Связать веб-сервер с приложением, проверить конфигурацию, прочитать ошибку проксирования и выполнить учебное обновление с возвратом к прежней версии.", "context": "work", "priceCents": 0, "done": false}, {"name": "CI/CD — автоматические проверки и доставка обновлений", "month": "2027-10", "url": "https://docs.github.com/en/actions/get-started/quickstart", "notes": "CI/CD — автоматические проверки и доставка обновлений. [GitHub Actions Quickstart](https://docs.github.com/en/actions/get-started/quickstart).\nПрактика: После изменения кода автоматически запускать тесты и сборку; читать причину неудачной проверки. Затем добавить управляемое обновление учебного стенда.", "context": "work", "priceCents": 0, "done": false}, {"name": "Мониторинг, резервирование и восстановление", "month": "2027-11", "url": "https://prometheus.io/docs/introduction/first_steps/", "notes": "Мониторинг, резервирование и восстановление. Выбранные части [Prometheus](https://prometheus.io/docs/introduction/first_steps/), [Grafana Fundamentals](https://grafana.com/tutorials/grafana-fundamentals/) и [резервирования PostgreSQL](https://www.postgresql.org/docs/current/backup.html).\nПрактика: Собрать небольшой дашборд, настроить одно уведомление, восстановить базу и файлы в новую папку/базу и проверить результат.", "context": "work", "priceCents": 0, "done": false}, {"name": "Итоговый проект и учебные аварии", "month": "2027-12", "url": "", "notes": "Итоговый проект и учебные аварии. Собираем всё изученное.\nПрактика: Развернуть учебную «мини-МОЛВУ», обновить её, найти несколько специально внесённых неисправностей, восстановить данные и написать понятную инструкцию.", "context": "work", "priceCents": 0, "done": false}, {"name": "British Council — How to adapt resources", "url": "https://www.teachingenglish.org.uk/training/courses/teachingenglish-how-adapt-resources", "month": "2027-01", "notes": "[British Council — How to adapt resources](https://www.teachingenglish.org.uk/training/courses/teachingenglish-how-adapt-resources), **9–12 часов**, английский\nПодбирать и переделывать материалы под уровень, интересы и темп подростка или взрослого. **Доступ объявлен до 31.03.2027.**", "context": "work", "priceCents": 0, "done": false}, {"name": "British Council — Feedback and error correction", "url": "https://www.teachingenglish.org.uk/training/courses/teachingenglish-feedback-and-error-correction", "month": "2027-02", "notes": "[British Council — Feedback and error correction](https://www.teachingenglish.org.uk/training/courses/teachingenglish-feedback-and-error-correction), **9–12 часов**, английский\nВыбирать, когда исправлять ошибку, как сохранять беглость речи и давать полезную обратную связь. **Доступ до 31.03.2027.**", "context": "work", "priceCents": 0, "done": false}, {"name": "Open University — Teaching secondary modern foreign languages", "url": "https://www.open.edu/openlearn/education-development/teaching-secondary-modern-foreign-languages/content-section-0", "month": "2027-03", "notes": "[Open University — Teaching secondary modern foreign languages](https://www.open.edu/openlearn/education-development/teaching-secondary-modern-foreign-languages/content-section-0), **11 часов**, английский\nМотивация, использование изучаемого языка на уроке, самостоятельность и творческие задания. Это методическая база, опубликованная в 2016 году.", "context": "work", "priceCents": 0, "done": false}, {"name": "Open University — Take your teaching online", "url": "https://www.open.edu/openlearn/education-development/education/take-your-teaching-online/content-section-overview", "month": "2027-04", "notes": "[Open University — Take your teaching online](https://www.open.edu/openlearn/education-development/education/take-your-teaching-online/content-section-overview), **ориентир 24–32 часа**, английский\nСвязывать цели, задания, взаимодействие и оценивание. Особенно пригодится для самостоятельных уроков МОЛВЫ и работы через Пересвет.", "context": "work", "priceCents": 0, "done": false}, {"name": "UNED — La traducción audiovisual y el aprendizaje de lenguas", "url": "https://iedra.uned.es/courses/course-v1:UNED%2BTraduccionAudiovisual_006%2B2025/about", "month": "2027-05", "notes": "[UNED — La traducción audiovisual y el aprendizaje de lenguas](https://iedra.uned.es/courses/course-v1:UNED%2BTraduccionAudiovisual_006%2B2025/about), **25 часов**, испанский\nПроектировать задания с субтитрами, дубляжом, озвучиванием и аудиодескрипцией. Обучение в режиме слушателя бесплатно; сертификат в план не включаем.", "context": "work", "priceCents": 0, "done": false}, {"name": "6 шагов к успешному выступлению", "url": "https://stepik.org/course/125804/promo", "month": "2027-06", "notes": "[6 шагов к успешному выступлению](https://stepik.org/course/125804/promo), **русский**, 6 модулей\nДыхание, техника речи, голос, структура объяснения, внимание аудитории и ответы на вопросы. Кроме 5,5 часа видео потребуется регулярная практика.", "context": "work", "priceCents": 0, "done": false}];
(function(root){
'use strict';
const get=id=>document.getElementById(id),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const btn=(text,fn,cls='btn secondary')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const id=()=>crypto.randomUUID(),today=()=>localPlannerDate(),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
const groups=[['Платформы социальных сетей',['ТГ','Инстаграм','Threads','MAX','ВК','Сайт']],['Типы контента',['Сезонные публикации','Удалёнка репетитора','Видео уроков и результаты','Как делать уроки быстро','Проблемы учеников и педагогическая запущенность','Профессиональный английский','Книги']],['Календарь публикаций контента',['Месячные темы','Еженедельное расписание публикаций']],['Стратегии привлечения аудитории',['Ответы на комментарии','Бесплатные уроки в ТГ']],['Мониторинг эффективности',['Охват и впечатления','Метрики вовлечения','Показатели конверсии']]];
const read=()=>state.notebookAdditions||{};
function change(edit){const before=state.notebookAdditions,next=JSON.parse(JSON.stringify(before||{}));edit(next);state.notebookAdditions=next;if(save()===false){state.notebookAdditions=before;alert('Не удалось сохранить изменения.');return false}root.PlannerPetCare?.render();return true}
function field(value,callback,opts={}){const x=el(opts.multiline?'textarea':'input');if(!opts.multiline)x.type=opts.type||'text';x.value=value??'';x.maxLength=opts.max||2000;if(opts.placeholder)x.placeholder=opts.placeholder;if(opts.label)x.setAttribute('aria-label',opts.label);const owner=state,account=scope();x.onchange=()=>{if(owner!==state||account!==scope())return;callback(x.value)};return x}
function label(title,input){const l=el('label',title);l.append(input);return l}
function removeButton(fn){return btn('×',()=>{if(confirm('Удалить запись?'))fn()},'btn ghost')}
function panel(title){const n=el('article',undefined,'card notebook-panel');n.append(el('h2',title));return n}
let projectMonth='',lastProject='',projectOwner=null;
function projectData(board){return read().projects?.[board]||{}}
function editProject(board,edit){change(d=>{d.projects??={};d.projects[board]??={};edit(d.projects[board])})}
function renderProject(force=false){
 const host=get('notebookProject');if(!host)return;
 const board=typeof activeProjectBoard==='string'?activeProjectBoard:'molva';host.hidden=!['molva','lipchanka'].includes(board);if(host.hidden)return;
 if(!force&&lastProject===board&&projectOwner===state)return;lastProject=board;projectOwner=state;projectMonth ||= today().slice(0,7);
 root.MarketingWorkspace?.beforeProject(board);host.replaceChildren();const data=projectData(board),p=panel('Стратегия и контент');p.append(el('p','Одинаковый шаблон для проектов. Заполняй ветки своими идеями, добавляй или удаляй пункты.','small'));
 const grid=el('div',undefined,'notebook-strategy-grid');
 const rows=data.groups||groups.map(([name,items],i)=>({id:'group-'+i,name,items:items.map((title,j)=>({id:'item-'+j,title,note:''}))}));
 const update=fn=>{editProject(board,d=>{d.groups??=JSON.parse(JSON.stringify(rows));fn(d.groups)});renderProject(true)};
 rows.forEach((g,i)=>{const box=el('section',undefined,'notebook-branch');const head=el('div',undefined,'row-between');head.append(field(g.name,v=>update(r=>r[i].name=v),{label:'Название ветки'}),removeButton(()=>update(r=>r.splice(i,1))));box.append(head);
 g.items.forEach((item,j)=>{const row=el('div',undefined,'notebook-branch-row');row.append(field(item.title,v=>update(r=>r[i].items[j].title=v),{label:'Пункт'}),field(item.note,v=>update(r=>r[i].items[j].note=v),{multiline:true,placeholder:'План / заметки',label:'Заметки'}),removeButton(()=>update(r=>r[i].items.splice(j,1))));box.append(row)});box.append(btn('+ Пункт',()=>update(r=>r[i].items.push({id:id(),title:'Новый пункт',note:''}))));grid.append(box)});
 p.append(grid,btn('+ Ветка',()=>update(r=>r.push({id:id(),name:'Новая ветка',items:[]}))));host.append(p);
 const cal=panel('Календарь проекта');const picker=field(projectMonth,v=>{if(/^\d{4}-\d{2}$/.test(v)){projectMonth=v;renderProject(true)}},{type:'month',label:'Месяц календаря'});
 cal.append(picker,el('p','Впиши задачу прямо в нужный день. Можно записать несколько строк.','small'));
 const table=el('div',undefined,'notebook-calendar'),[y,m]=projectMonth.split('-').map(Number),start=(new Date(y,m-1,1).getDay()+6)%7,count=new Date(y,m,0).getDate();
 ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach(x=>table.append(el('strong',x)));
 for(let i=0;i<start;i++)table.append(el('div'));
 for(let day=1;day<=count;day++){const date=projectMonth+'-'+String(day).padStart(2,'0'),cell=el('div',undefined,'notebook-day');cell.append(el('strong',String(day)),field(data.calendar?.[date]||'',v=>editProject(board,d=>{d.calendar??={};if(v.trim())d.calendar[date]=v;else delete d.calendar[date]}),{multiline:true,label:'Задачи '+date,placeholder:'Что сделать'}));table.append(cell)}
 cal.append(table);host.append(cal);root.MarketingWorkspace?.mountProject(host,board);
}
const readingTypes=['Случайно','Англ. яз.','Исп. яз.','Развитие'];
const readingYear=value=>/^\d{4}$/.test(String(value))&&Number(value)>=1000?Number(value):null;
const readingTitle=book=>typeof book==='string'?book:String(book?.title??'');
const readyBook=book=>readingYear(book?.year)&&readingTypes.includes(book.type)&&readingTitle(book).trim();
let bookView=null;
function renderBooks(){
 const host=get('notebookBooks'),owner=state,account=scope(),current=Number(today().slice(0,4));
 const rows=read().books??[];
 if(!Array.isArray(rows)){
  host.replaceChildren(el('p','Не удалось открыть список. Исходные записи сохранены без изменений.'));
  return;
 }
 const snapshot=JSON.stringify(rows);
 if(bookView?.owner===owner&&bookView.account===account&&bookView.snapshot===snapshot)return;
 const year=bookView?.account===account?bookView.year:current;
 const view=bookView={owner,account,snapshot,year};
 const active=()=>bookView===view&&state===owner&&scope()===account&&!host.hidden;
 function write(fn){
  if(!active())return false;
  if(JSON.stringify(read().books??[])!==view.snapshot){renderBooks();toast('Список обновился. Проверь книгу.');return false}
  if(!change(d=>{d.books??=[];fn(d.books)}))return false;
  view.snapshot=JSON.stringify(read().books);
  return true;
 }
 function redraw(next=year){
  view.snapshot=null;view.year=next;renderBooks();
 }
 function years(value){
  const select=el('select');select.required=true;select.setAttribute('aria-label','Год');
  const set=new Set([year,...rows.map(r=>readingYear(r?.year)).filter(Boolean)]);
  for(let y=current-10;y<=current+10;y++)set.add(y);
  if(!value)select.add(new Option('Выбери год',''));
  for(const y of [...set].sort((a,b)=>a-b))select.add(new Option(String(y),String(y)));
  select.value=value||'';return select;
 }
 function types(value){
  const select=el('select');select.required=true;select.name='type';

  for(const name of readingTypes)select.add(new Option(name,name));
  select.value=readingTypes.includes(value)?value:'';return select;
 }
 const header=el('div',undefined,'reading-head'),choose=years(year);
 const stats=el('strong'),bar=el('progress'),summary=el('div',undefined,'reading-summary');
 stats.setAttribute('aria-live','polite');bar.setAttribute('aria-label','Готовность');bar.max=100;
 function count(){
  const planned=(read().books||[]).filter(r=>readyBook(r)&&Number(r.year)===year);
  const total=planned.length,done=planned.filter(r=>r.read===true).length;
  bar.value=total?Math.round(100*done/total):0;
  stats.textContent=total?done+' / '+total+' · '+bar.value+'%':'Пока нет книг';
 }
 summary.append(el('span','Готовность'),stats,bar);
 const add=btn('+ Книга',()=>edit(-1),'btn');add.id='readingAdd';
 const tools=el('div',undefined,'reading-tools');tools.append(label('Год',choose),add);
 header.append(summary,tools);
 const editor=el('form',undefined,'reading-form'),list=el('div'),legacy=el('details',undefined,'reading-legacy');
 editor.hidden=true;editor.id='readingEditor';
 const missing=rows.filter(r=>!readyBook(r)).length;
 legacy.append(el('summary','Дозаполнить · '+missing),el('p','Укажи название, год и тип. До этого книга не входит в годовой план.','small'));
 const fragment=document.createDocumentFragment();fragment.append(header,editor);
 if(missing)fragment.append(legacy);
 fragment.append(list);
 choose.onchange=()=>{if(active()&&readingYear(choose.value))redraw(Number(choose.value))};
 function edit(index){
  if(!active())return;
  const fresh=index===-1,old=read().books?.[index],book=fresh?{}:typeof old==='string'?{title:old}:old||{};
  const input=el('input');input.name='title';input.placeholder='Название книги';input.required=true;
  input.setAttribute('aria-label','Название');input.value=readingTitle(book);
  input.oninput=()=>input.setCustomValidity('');
  const type=types(book.type),checked=el('input');checked.type='checkbox';checked.name='read';checked.checked=book.read===true;
  const first=el('div',undefined,'reading-first'),check=label('Прочитано',checked);check.className='reading-check';
  first.append(input,check);
  const dest=fresh?null:years(readingYear(book.year));
  const buttons=el('div',undefined,'reading-actions'),submit=el('button','Сохранить','btn');
  submit.type='submit';
  function close(){
   editor.hidden=true;editor.replaceChildren();choose.disabled=add.disabled=false;
   list.inert=legacy.inert=false;
  }
  buttons.append(submit,btn('Отмена',()=>{close();add.focus()},'btn ghost'));
  if(!fresh)buttons.append(btn('Удалить',()=>{
   if(active()&&confirm('Удалить книгу и её записи?')&&write(all=>all.splice(index,1)))redraw();
  },'btn ghost'));
  editor.replaceChildren(first,label('Тип',type));
  if(dest)editor.append(label('Год',dest));
  const extra=['genre','rating','notes'].filter(k=>book[k]!=null);
  const controls={};
  if(extra.length){
   const info=el('details');info.append(el('summary','Прежние записи'));
   for(const k of extra){
    const value=controls[k]=el(k==='notes'?'textarea':'input');value.value=book[k];
    info.append(label({genre:'Жанр',rating:'Моя оценка',notes:'Заметки'}[k],value));
   }
   editor.append(info);
  }
  editor.append(buttons);editor.hidden=false;choose.disabled=add.disabled=true;
  list.inert=legacy.inert=true;
  editor.onsubmit=e=>{
   e.preventDefault();
   const title=input.value.trim(),target=dest?readingYear(dest.value):year;
   if(!title){input.setCustomValidity('Введи название книги');input.reportValidity();return}
   if(!target||!readingTypes.includes(type.value)||editor.hidden)return;
   const next={...book,id:book.id??id(),title,type:type.value,year:target,read:checked.checked};
   for(const k of extra)if(controls[k].value!==String(book[k]))next[k]=controls[k].value;
   if(write(all=>{if(fresh)all.push(next);else all[index]=next})){
    redraw(target);get('readingAdd').focus({preventScroll:true});toast('Книга сохранена');
   }
  };
  input.focus();editor.scrollIntoView?.({block:'nearest'});
 }
 rows.forEach((book,i)=>{
  const title=readingTitle(book),complete=readyBook(book);
  if(complete&&Number(book.year)!==year)return;
  const row=el('div',undefined,'reading-row');
  const open=btn(title||'Без названия',()=>edit(i),'reading-title');
  open.setAttribute('aria-label','Изменить книгу · '+(title||'Без названия'));
  const first=el('div',undefined,'reading-first');first.append(open);row.append(first);
  if(!complete){
   first.append(btn('Заполнить',()=>edit(i)));legacy.append(row);return;
  }
  const done=el('input');done.type='checkbox';done.checked=book.read===true;
  const check=label('Прочитано',done);check.className='reading-check';first.append(check);
  const type=types(book.type);row.append(label('Тип',type));
  done.onchange=()=>{
   if(!write(all=>{all[i].read=done.checked})){done.checked=!done.checked;return}
   count();
  };
  type.onchange=()=>{
   if(!readingTypes.includes(type.value)||!write(all=>{all[i].type=type.value})){type.value=read().books?.[i]?.type||book.type;return}

  };
  list.append(row);
 });
 host.replaceChildren(fragment);count();
}

const petSpecies=['Кот/кошка','Собака','Кролик','Хомяк','Морская свинка','Попугай','Рыбка','Черепаха','Хорёк','Другое'];
const petOwner=()=>({snapshot:state,account:scope()});
const currentOwner=c=>c.snapshot===state&&c.account===scope();
const petName=pet=>String(pet.name||'').trim()||'Без имени';
const petData=id=>(read().pets||[]).find(p=>p.id===id);
const samePetValue=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
let petSession=null;
function petPicture(target,pet){
 target.replaceChildren();
 const fallback=()=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 240 140');svg.setAttribute('aria-hidden','true');
  const dog=pet.species==='Собака',cat=!pet.species||pet.species==='Кот/кошка';
  if(cat){
   const name=petName(pet).toLowerCase();
   const coat=name==='барсик'?['#9ba4ae','#596573']:name==='рыся'?['#ef973f','#af5422']:null;
   if(coat){
    svg.style.setProperty('--pet-fur',coat[0]);
    svg.style.setProperty('--pet-stripe',coat[1]);
   }
  }
  const face=cat||dog?(
   (dog?'<path fill="var(--pet-ink)" d="M92 57C49 25 37 108 69 102L87 87M148 57c43-32 55 51 23 45l-18-15"/>':
   '<path fill="var(--pet-fur)" d="M74 89Q63 16 81 34L113 61H127L159 34Q177 16 166 89Z"/><path fill="#f3a89a" d="M78 68L76 42 100 59M162 68L164 42 140 59"/>')+
   '<ellipse cx="120" cy="89" rx="50" ry="40" fill="var(--pet-fur)"/><path d="M82 112C89 96 107 102 120 86C133 102 151 96 158 112Q120 146 82 112Z" fill="#fff6e8"/>'+
   (cat?'<path d="M108 52l4 10m8-11v13m12-12-4 10" stroke="var(--pet-stripe)" stroke-width="5" stroke-linecap="round"/>':'<ellipse fill="var(--pet-stripe)" cx="142" cy="79" rx="16" ry="17"/>')+
   '<g stroke="#493b38" stroke-width="3" stroke-linecap="round" fill="none"><path d="M93 85q6-7 12 0m30 0q6-7 12 0M120 99q-5 12-13 5m13-5q5 12 13 5"/><path d="M115 96h10l-5 4z" fill="#493b38"/></g><g fill="#e88f83" opacity=".65"><ellipse cx="91" cy="94" rx="7" ry="3"/><ellipse cx="149" cy="94" rx="7" ry="3"/></g>'+
   (cat?'<path d="M83 100l-27-4m28 10-25 5m98-11 27-4m-28 10 25 5" stroke="#674b43" stroke-width="2.4" stroke-linecap="round"/>':'')):
   '<g fill="var(--pet-ink)"><ellipse cx="84" cy="76" rx="10" ry="14" transform="rotate(-20 84 76)"/><ellipse cx="107" cy="57" rx="10" ry="15"/><ellipse cx="133" cy="57" rx="10" ry="15"/><ellipse cx="156" cy="76" rx="10" ry="14" transform="rotate(20 156 76)"/><path d="M93 102Q120 54 147 102C164 138 125 116 120 116S76 138 93 102"/></g>';
  svg.innerHTML='<circle cx="120" cy="84" r="67" fill="#fff" opacity=".36"/><g fill="#fff" opacity=".9"><path d="M42 35l3 9 9 3-9 3-3 9-3-9-9-3 9-3zm150 27 3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><circle cx="181" cy="35" r="3"/><circle cx="39" cy="85" r="3"/></g>'+face;
  target.replaceChildren(svg);
 };
 if(typeof pet.photo!=='string'||!/^data:image\/(?:jpeg|jpg|png|webp|gif|avif);base64,/i.test(pet.photo)){fallback();return;}
 const img=el('img');img.alt=petName(pet);img.decoding='async';img.onerror=fallback;img.src=pet.photo;target.append(img);
}
function petPicker(text,name,accept,action){
 const input=el('input');input.type='file';input.accept=accept;input.name=name;
 const button=btn(text,()=>input.click(),'btn secondary');input.hidden=true;
 input.onchange=()=>{const f=input.files?.[0];input.value='';if(f)action(f);};
 return {button,input};
}
async function petImage(file){
 if(!file.type.startsWith('image/')||file.type==='image/svg+xml')throw Error('Выбери фотографию в формате JPG, PNG или WebP.');
 let data=await resizeImage(file,640);
 if(data.length>280000)data=await resizeImage(file,480);
 if(data.length>280000)throw Error('Снимок слишком большой. Попробуй другое фото.');
 return data;
}
function petDocument(file){
 if(file.size>250000||!['application/pdf','image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Выбери PDF или изображение до 250 КБ.');
 return new Promise((ok,fail)=>{
  const reader=new FileReader();reader.onerror=reader.onabort=()=>fail(Error('Не удалось открыть документ.'));
  reader.onload=()=>ok({id:id(),name:file.name,data:String(reader.result)});reader.readAsDataURL(file);
 });
}
function renderPets(){
 const host=get('notebookPets');if(!host)return;
 if(petSession&&!currentOwner(petSession))closePet();
 host.replaceChildren();
 const pets=read().pets||[],owner=petOwner();
 const add=btn('+ Добавить питомца',()=>{if(currentOwner(owner))openPet();},'btn pet-add');
 add.setAttribute('aria-haspopup','dialog');host.append(add);
 if(!pets.length){host.append(el('p','Добавь первого питомца. Фото можно выбрать позже.','pet-no-records'));return;}
 const gallery=el('div',undefined,'pet-gallery');host.append(gallery);
 pets.forEach((pet,i)=>{
  const name=petName(pet),card=el('article',undefined,'card pet-tile');
  card.dataset.notebookPet=pet.id;card.dataset.coat=String(i%4);
  const show=()=>{if(currentOwner(owner)&&petData(pet.id))openPet(pet.id);};
  const media=el('div',undefined,'pet-cover'),portrait=btn('',show,'pet-portrait');
  portrait.setAttribute('aria-label','Открыть профиль · '+name);portrait.setAttribute('aria-haspopup','dialog');
  petPicture(portrait,pet);
  const picker=petPicker('','photo','image/*',async file=>{
   const live=petData(pet.id);
   if(!currentOwner(owner)||!live||!card.isConnected)return;
   const before=live.photo;
   picker.button.disabled=true;media.setAttribute('aria-busy','true');
   try{
    const data=await petImage(file);
    if(!currentOwner(owner)||!petData(pet.id))return;
    if(petData(pet.id).photo!==before){alert('Фотография уже изменилась. Выбери её ещё раз.');return;}
    if(change(d=>{d.pets.find(p=>p.id===pet.id).photo=data;}))renderPets();
   }catch(e){if(currentOwner(owner))alert(e.message||'Не удалось открыть фото.');}
   finally{picker.button.disabled=false;media.removeAttribute('aria-busy');}
  });
  picker.input.className='pet-camera-input';
  picker.button.className='pet-camera';picker.button.title=pet.photo?'Заменить фото':'Добавить фото';
  picker.button.setAttribute('aria-label',picker.button.title+' · '+name);
  picker.button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4q1 0 1 1v11q0 1-1 1H3q-1 0-1-1V8q0-1 1-1z"/><circle cx="12" cy="13" r="4"/></svg>';
  media.append(portrait,picker.input,picker.button);
  const info=el('div',undefined,'pet-tile-info'),title=el('h2',name);
  title.title=name;info.append(title);
  const meta=[pet.breed||pet.species,pet.age].filter(Boolean).join(' · ');
  if(meta){const line=el('p',meta);line.title=meta;info.append(line);}
  const edit=btn('Профиль',show,'btn secondary pet-edit');edit.setAttribute('aria-label','Профиль · '+name);edit.setAttribute('aria-haspopup','dialog');
  card.append(media,info,edit);
  root.PlannerPetCare?.mountPet(card,pet.id);gallery.append(card);
 });
}
function closePet(){
 petSession=null;root.OverviewFloatingWindows.close('petProfile');get('petProfileSource')?.replaceChildren();
}
function openPet(petId=null){
 const windows=root.OverviewFloatingWindows,source=get('petProfileSource');
 if(windows.isOpen('petProfile')&&petSession&&currentOwner(petSession)){
  if(petSession.id===petId){windows.open('petProfile');return;}
  if(petSession.dirty&&!confirm('Открыть другой профиль без сохранения изменений?'))return;
 }
 const original=petId?petData(petId):{id:id(),name:'',species:petSpecies[0],sex:'',age:'',weight:'',breed:'',sterilized:'',photo:'',history:'',food:'',visit:'',files:[]};
 if(!original)return;
 const base=JSON.parse(JSON.stringify(original)),draft=JSON.parse(JSON.stringify(original));
 const session=petSession={...petOwner(),id:petId,dirty:false};
 const live=()=>petSession===session&&currentOwner(session)&&windows.isOpen('petProfile');
 const form=el('form');form.id='petProfileForm';form.autocomplete='off';
 const notice=el('p',undefined,'pet-warning');notice.setAttribute('role','alert');
 const actions=el('div',undefined,'pet-actions'),cancel=btn('Отмена',closePet,'btn ghost'),saveBtn=btn('Сохранить',null,'btn');
 saveBtn.type='submit';saveBtn.id='petProfileSave';cancel.id='petProfileCancel';actions.append(cancel,saveBtn);
 const preview=el('div',undefined,'pet-preview'),imageActions=el('div',undefined,'pet-picture-actions');
 const header=el('div',undefined,'pet-top'),fields=el('div',undefined,'pet-fields'),more=el('details',undefined,'pet-more');
 const identity=el('div',undefined,'pet-identity');
 form.addEventListener('input',()=>{session.dirty=true;});
 async function loadFile(readFile,update){
  if(!live()||session.pending)return;
  session.pending=true;saveBtn.disabled=true;notice.textContent='';
  try{
   const value=await readFile();
   if(live()){update(value);session.dirty=true;}
  }catch(e){if(live())notice.textContent=e.message||'Не удалось открыть файл.';}
  finally{saveBtn.disabled=false;session.pending=false;}
 }
 const photo=petPicker('Добавить фото','photo','image/*',f=>loadFile(()=>petImage(f),value=>{draft.photo=value;drawPhoto();}));
 const remove=btn('Убрать фото',()=>{if(!session.pending){draft.photo='';session.dirty=true;drawPhoto();}},'btn ghost');
 remove.id='petPhotoRemove';
 function drawPhoto(){
  petPicture(preview,draft);photo.button.textContent=draft.photo?'Заменить фото':'Добавить фото';remove.hidden=!draft.photo;
 }
 drawPhoto();imageActions.append(photo.input,photo.button,remove);
 const frame=el('div',undefined,'pet-identity-photo');frame.append(preview,imageActions);
 const type=el('select');type.name='species';
 const options=[...petSpecies];if(draft.species&&!options.includes(draft.species))options.push(draft.species);
 for(const species of options)type.add(new Option(species,species));
 type.value=draft.species||petSpecies[0];
 type.onchange=()=>{draft.species=type.value;session.dirty=true;drawPhoto();};
 function prop(key,title,kind='text'){
  const control=el(kind==='textarea'?'textarea':'input');control.name=key;
  if(kind!=='textarea')control.type=kind;
  control.value=draft[key]??'';control.maxLength=2000;
  if(key==='name'){control.required=true;control.placeholder='Как зовут питомца?';}
  if(key==='visit'){control.min='1900-01-01';control.max='9998-12-31';}
  const initial=control.value;
  control.oninput=control.onchange=()=>{if(control.value!==initial)draft[key]=control.value;else if(key in base)draft[key]=base[key];else delete draft[key];session.dirty=true;};
  return label(title,control);
 }
 identity.append(prop('name','Имя'),label('Вид',type),prop('breed','Порода'));header.append(frame,identity);
 fields.append(prop('age','Возраст'),prop('weight','Вес'),prop('sex','Пол'),prop('sterilized','Стерилизация (да/нет)'));
 const detailFields=el('div',undefined,'pet-fields pet-details');
 const documents=el('section',undefined,'pet-documents'),docList=el('div');
 const upload=petPicker('+ Документ','document','application/pdf,image/jpeg,image/png,image/webp',f=>loadFile(()=>petDocument(f),value=>{draft.files=[...(draft.files||[]),value];drawFiles();}));
 function drawFiles(){
  docList.replaceChildren();
  for(const [index,file] of (draft.files||[]).entries()){
   const row=el('div',undefined,'pet-file'),link=el('a',file.name);
   if(/^data:(application\/pdf|image\/(jpeg|png|webp));base64,/.test(file.data))link.href=file.data;
   link.download=file.name;
   const del=btn('Убрать',()=>{draft.files.splice(index,1);session.dirty=true;drawFiles();},'btn ghost');
   del.setAttribute('aria-label','Убрать документ · '+file.name);row.append(link,del);docList.append(row);
  }
 }
 drawFiles();documents.append(docList,upload.input,upload.button,el('small','PDF или изображение до 250 КБ'));
 detailFields.append(prop('food','Питание и время кормления','textarea'),prop('history','История болезни','textarea'));
 more.append(el('summary','Питание, здоровье и документы'),detailFields,documents);
 if(petId){
  const del=btn('Удалить питомца',()=>{
   if(!live()||!confirm('Удалить профиль «'+petName(base)+'» вместе с его датами и документами?'))return;
   if(!samePetValue(base,petData(petId))){notice.textContent='Данные изменились. Открой профиль заново.';return;}
   if(change(d=>{d.pets=d.pets.filter(p=>p.id!==petId);})){closePet();renderPets();}
  },'btn ghost pet-delete');more.append(del);
 }
 form.append(header,fields,prop('visit','Плановый визит к ветеринару','date'),more,notice,actions);
 form.onsubmit=event=>{
  event.preventDefault();if(!live()||session.pending)return;
  const name=form.elements.namedItem('name');if(!petId||name.value!==base.name)draft.name=name.value.trim();
  if(!name.value.trim()){notice.textContent='Впиши имя питомца.';name.focus();return;}
  const existing=petId?petData(petId):base;
  const keys=Object.keys(draft).filter(key=>!samePetValue(base[key],draft[key]));
  if(keys.includes('visit'))keys.push('visitTitle','visitCompletedDate');
  if(!existing||keys.some(key=>!samePetValue(existing[key],base[key]))){
   notice.textContent='Эти данные уже изменились. Открой профиль заново.';return;
  }
  if(petId&&!keys.length){closePet();return;}
  const next={...existing};
  for(const key of keys)if(key in draft)next[key]=draft[key];
  if(keys.includes('visit')){delete next.visitCompletedDate;if(!next.visit)delete next.visitTitle;}
  try{root.PetCareCore?.validatePet(next);}catch(e){notice.textContent=e.message;return;}
  if(change(d=>{d.pets??=[];if(petId)d.pets[d.pets.findIndex(p=>p.id===petId)]=next;else d.pets.push(next);})){
   closePet();renderPets();
   const updated=[...get('notebookPets').querySelectorAll('[data-notebook-pet]')].find(card=>card.dataset.notebookPet===next.id);
   updated?.querySelector('.pet-edit')?.focus({preventScroll:true});
  }
 };
 source.replaceChildren(form);
 windows.setTitle('petProfile',petId?'Профиль · '+petName(base).slice(0,100):'Новый питомец');
 const dialog=windows.open('petProfile');
 if(dialog){
  dialog.querySelector('.overview-window-content').scrollTop=0;
  dialog.onclose=()=>{if(!dialog.open&&petSession===session){petSession=null;source.replaceChildren();}};
  if(!petId)form.elements.namedItem('name').focus({preventScroll:true});
 }
}

function renderDaily(){const h=get('notebookDaily');h.replaceChildren();const day=field(today(),draw,{type:'date',label:'Дата активности'});h.append(day);const content=el('div');h.append(content);function draw(date){content.replaceChildren();const offset=Math.floor((Date.parse(date+'T12:00:00Z')-Date.parse(date.slice(0,4)+'-01-01T12:00:00Z'))/86400000);if(!Number.isFinite(offset))return;const difficulty=offset<120?'Начальный':offset<245?'Средний':'Продвинутый';const level=offset<120?0:offset<245?1:2;const a=offset%17+3+level*13,b=offset%11+2+level*4,n=offset%7+2+level*3;const activities=[['Числовая последовательность',Array.from({length:4},(_,i)=>a+i*n).join(', ')+', ?',String(a+4*n)],['Устный счёт',a+' × '+b+' + '+n+' = ?',String(a*b+n)],['Логика','В ряду '+[a,a+n,a+2*n,a+3*n+1,a+4*n].join(', ')+' одно число нарушает закономерность. Какое?',String(a+3*n+1)]];const solution=[1,2,3,4,3,4,1,2,2,1,4,3,4,3,2,1].map(x=>(x+offset)%4+1);const cells=solution.map((n,i)=>(i+offset)%3===0?'·':n);activities.push(['Мини-судоку 4×4','Заполни пропуски: '+Array.from({length:4},(_,i)=>cells.slice(i*4,i*4+4).join(' ')).join(' / ')+'. В каждой строке, столбце и квадрате 2×2 — цифры 1–4.',Array.from({length:4},(_,i)=>solution.slice(i*4,i*4+4).join(' ')).join(' / ')]);const game=activities[offset%4];content.append(el('p',difficulty+' · день '+(offset+1)),el('h3',game[0]),el('p',game[1]));const answer=el('details');answer.append(el('summary','Проверить ответ'),el('p',game[2]));content.append(answer);const check=el('input');check.type='checkbox';check.checked=!!read().daily?.[date];check.onchange=()=>change(d=>{d.daily??={};d.daily[date]=check.checked});content.append(label('Выполнено',check))}draw(day.value)}
function importCourses(){const existing=state.developmentItems||[],added=notebookCourseSeed.concat([{name:'Introduction to teaching grammar',url:'https://www.teachingenglish.org.uk/pathways/introduction-to-teaching-grammar',month:'2027-03',notes:'Методика преподавания грамматики · около 2 часов',context:'work',priceCents:0,done:false},{name:'Introduction to teaching speaking',url:'https://www.teachingenglish.org.uk/pathways/introduction-to-teaching-speaking',month:'2027-04',notes:'Методика преподавания говорения · около 2 часов',context:'work',priceCents:0,done:false}]).filter(x=>!existing.some(e=>e.name===x.name&&e.month===x.month));if(!added.length){toast('Курсы уже в таблице');return}if(!confirm('Добавить '+added.length+' курсов в план развития на 2027 год?'))return;const before=state.developmentItems;state.developmentItems=[...existing,...added.map(x=>({...x,id:id()}))];if(save()===false){state.developmentItems=before;return}developmentRenderTraining();toast('Курсы добавлены')}
function init(){
 const project=el('div');project.id='notebookProject';get('projectWorkspaceRoot')?.append(project);
 const source=el('div');source.hidden=true;source.id='notebookBooks';document.body.append(source);root.OverviewFloatingWindows.register('notebookBooks',{title:'Мои книги',source:source.id,refresh:renderBooks});
 const daily=el('div');daily.hidden=true;daily.id='notebookDaily';document.body.append(daily);root.OverviewFloatingWindows.register('notebookDaily',{title:'365 активностей',source:daily.id,refresh:renderDaily});
 root.OverviewFloatingWindows.register('developmentMap',{title:'Карта моего развития',source:'plannerMindmapHost',refresh:()=>{root.PlannerMindmap.render();root.PlannerMindmap.fit()}});
 const tg=el('div');tg.id='notebookSpanish';tg.hidden=true;document.body.append(tg);root.OverviewFloatingWindows.register('notebookSpanish',{title:'Испанский на 5 минут',source:tg.id,refresh:()=>root.PlannerSpanishPractice?.render()});
 const header=get('monthPrioritiesTitle')?.parentElement; if(header){const bar=el('div',undefined,'notebook-icons');for(const [symbol,title,key] of [['📚','Мои книги','notebookBooks'],['🎓','Баланс учеников','students'],['ES','Испанский на 5 минут','notebookSpanish'],['Годовой обход','Годовой обход','annualHealth']]){const b=btn(symbol,()=>key==='annualHealth'?root.PlannerAnnualHealth.open():key==='students'?root.PlannerFinanceWorkspace.open('students'):root.OverviewFloatingWindows.open(key),'btn ghost');b.title=title;b.setAttribute('aria-label',title);bar.append(b)}header.append(bar)}
 const bodyHost=get('developmentBodyHost'),annual=get('overview')?.querySelector('[aria-label="Годовой обход"]');
 const measureMonth=get('spaceCareMonth')?.closest('label');
 if(bodyHost&&annual){
  if(measureMonth)bodyHost.prepend(measureMonth);
  root.OverviewFloatingWindows.register('bodyMeasurements',{title:'Мои замеры',source:bodyHost.id,refresh:()=>renderDevelopment()});
  const ruler=el('button',undefined,'btn ghost planner-measurement-open');
  ruler.type='button';ruler.id='overviewMeasurementsOpen';ruler.title='Мои замеры';
  ruler.setAttribute('aria-label','Мои замеры');ruler.setAttribute('aria-haspopup','dialog');ruler.setAttribute('aria-controls','overviewWindow-bodyMeasurements');
  ruler.dataset.overviewWindow='bodyMeasurements';
  ruler.innerHTML='<svg aria-hidden="true" focusable="false" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16.5 16.5 3l4.5 4.5L7.5 21zM12.5 7l2 2M9.5 10l2 2M6.5 13l2 2"/></svg>';
  annual.after(ruler);
 }
 const dev=get('developmentTraining');if(dev){const bar=el('div',undefined,'notebook-icons');const map=btn('⌘',()=>{const dialog=root.OverviewFloatingWindows.open('developmentMap');dialog?.classList.add('notebook-map-window')},'btn ghost');map.title='Карта развития';map.setAttribute('aria-label','Карта развития');bar.append(map,btn('365 активностей',()=>root.OverviewFloatingWindows.open('notebookDaily')),btn('Загрузить курсы 2027',importCourses));dev.prepend(bar)}
 const schedule=get('plannerScheduleHost');if(schedule){const hint=schedule.querySelector('.planner-schedule-heading .small');if(hint)hint.hidden=true;}
 const profile=el('div');profile.id='petProfileSource';profile.hidden=true;document.body.append(profile);
 root.OverviewFloatingWindows.register('petProfile',{title:'Профиль питомца',source:profile.id});
 document.addEventListener('planner:scope-change',()=>{petSession=null;profile.replaceChildren();});
 const pets=get('pets');if(pets){const content=el('div');content.id='notebookPets';pets.append(content)}
 const old=renderAll;renderAll=function(...args){const result=old.apply(this,args);renderProject();renderPets();return result};
 const before=openPlannerView;openPlannerView=function(...args){const result=before.apply(this,args);renderProject();if(args[0]==='pets')renderPets();return result};
 get('projectWorkspaceSelect')?.addEventListener('change',()=>renderProject(true));
 const boardRender=renderMolvaBoard;renderMolvaBoard=function(...args){const result=boardRender.apply(this,args);renderProject();return result};
 document.addEventListener('planner:scope-change',()=>{bookView=null;lastProject='';projectOwner=null;renderProject(true);renderPets();for(const key of ['notebookBooks','notebookDaily','developmentMap','notebookSpanish'])root.OverviewFloatingWindows.close(key)});
 renderProject(true);renderPets();
}
root.NotebookProjectRefresh=board=>{if(['molva','lipchanka'].includes(board)){activeProjectBoard=board;const select=get('projectWorkspaceSelect');if(select)select.value=board;}return renderProject(true);};
root.initNotebookAdditions=init;
})(globalThis);
