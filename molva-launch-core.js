/* Magic Planner build: 60 */
/* A neutral reminder template. No service access, account setup, or product actions. */
(function(root){
 'use strict';
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
 const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
 const fail=m=>{throw new Error(m);},safeId=v=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,95}$/.test(v)&&!['constructor','prototype','__proto__'].includes(v);
 const groups=[
  {id:'brand',title:'Бренд и оформление',items:[
   {id:'brand-logo',text:'Собрать логотип МОЛВА́ / MOLVÁ'},
   {id:'brand-sirin',text:'Собрать изображения Сирин',note:'Маскот МОЛВЫ — Сирин, не Сокол.'},
   {id:'brand-colors',text:'Собрать цвета бренда'},
   {id:'brand-fonts',text:'Собрать шрифты бренда'},
   {id:'brand-originals',text:'Собрать исходники оформления'},
   {id:'brand-avatar',text:'Подготовить аватар'},
   {id:'brand-cover',text:'Подготовить обложку'},
   {id:'brand-icon',text:'Подготовить иконку сайта и приложения'},
   {id:'brand-preview',text:'Подготовить превью ссылки'},
   {id:'brand-emojis',text:'Собрать отдельный набор МОЛВЫ: 8–12 статических эмодзи'},
   {id:'brand-stickers',text:'Собрать 6–8 стикеров с Сирин'},
   {id:'brand-post-announcement',text:'Подготовить шаблон поста: анонс'},
   {id:'brand-post-game',text:'Подготовить шаблон поста: игра'},
   {id:'brand-post-news',text:'Подготовить шаблон поста: новость'},
   {id:'brand-post-demo',text:'Подготовить шаблон поста: демо'},
   {id:'brand-description',text:'Подготовить описание проекта'},
   {id:'brand-pinned',text:'Подготовить закреплённый пост'}
  ]},
  {id:'accounts',title:'Аккаунты и доступы',items:[
   {id:'accounts-main-domain',text:'Проверить домен этомолва.рф'},
   {id:'accounts-registrar',text:'Проверить регистратора и владельца домена'},
   {id:'accounts-dns',text:'Проверить DNS домена'},
   {id:'accounts-renewal',text:'Проверить продление домена'},
   {id:'accounts-bayun',text:'Отдельно учесть баюнъ.рф',note:'Новый домен не нужен.'},
   {id:'accounts-vk',text:'Подготовить сообщество ВК как основной канал'},
   {id:'accounts-telegram',text:'Решить, нужен ли отдельный Telegram',note:'По желанию.'},
   {id:'accounts-dzen',text:'Учесть Дзен, если он планируется'},
   {id:'accounts-rutube',text:'Учесть Rutube, если он планируется'},
   {id:'accounts-youtube',text:'Учесть YouTube, если он планируется'},
   {id:'accounts-github-private',text:'Проверить приватность GitHub-репозитория'},
   {id:'accounts-github-owner',text:'Проверить владельца и доступы GitHub'},
   {id:'accounts-drive-folder',text:'Выделить рабочую папку Drive отдельно от резервной копии'},
   {id:'accounts-email',text:'Выбрать рабочую почту',note:'Доменную почту можно подключить позже.'},
   {id:'accounts-register',text:'Подготовить таблицу сервисов и доступов',note:'Сервис · ссылка · владелец · восстановление · 2FA · продление.'},
   {id:'accounts-secrets',text:'Хранить секреты вне планнера',note:'В чек-листе только напоминания, без паролей, ключей и кодов восстановления.'}
  ]},
  {id:'before',title:'До переезда',items:[
   {id:'before-demo',text:'Подготовить демо'},
   {id:'before-route',text:'Подготовить один законченный учебный маршрут'},
   {id:'before-audit',text:'Провести аудит A1–A2 в Langlisto'},
   {id:'before-a1-a2',text:'После аудита подготовить A1–A2: Langlisto → Работник → МОЛВА'},
   {id:'before-novella',text:'Подготовить новеллу B1–B2 отдельно'},
   {id:'before-about',text:'Подготовить страницу о проекте'},
   {id:'before-faq',text:'Подготовить FAQ'},
   {id:'before-feedback',text:'Подготовить обратную связь'},
   {id:'before-screenshots',text:'Подготовить скриншоты'},
   {id:'before-media-rights',text:'Собрать реестр прав на медиа'},
   {id:'before-text-rights',text:'Собрать реестр прав на тексты'},
   {id:'before-exclusives',text:'Проверить эксклюзивы до публичного использования'},
   {id:'before-access-rules',text:'Подготовить черновик правил доступа'},
   {id:'before-privacy',text:'Подготовить черновик правил конфиденциальности'},
   {id:'before-support',text:'Подготовить черновик правил поддержки'},
   {id:'before-login',text:'Проверить тестовый вход'},
   {id:'before-lesson',text:'Проверить тестовый урок'},
   {id:'before-progress',text:'Проверить сохранение прогресса'},
   {id:'before-recovery',text:'Проверить восстановление'},
   {id:'before-no-live-ai',text:'Проверить, что живой ИИ не подключён'}
  ]},
  {id:'after-credit',title:'После закрытия кредита',items:[
   {id:'after-server',text:'Подготовить российское размещение сервера'},
   {id:'after-database',text:'Подготовить российское размещение БД'},
   {id:'after-media',text:'Подготовить российское размещение медиа'},
   {id:'after-backups',text:'Подготовить российское размещение резервных копий'},
   {id:'after-staging',text:'Подготовить тестовый контур до переезда'},
   {id:'after-restore',text:'Проверить восстановление из резервной копии до переезда'},
   {id:'after-domain',text:'Проверить подключение домена'},
   {id:'after-https',text:'Проверить HTTPS'},
   {id:'after-email',text:'Подготовить рабочую почту'},
   {id:'after-errors',text:'Подготовить уведомления об ошибках'},
   {id:'after-login',text:'Проверить вход'},
   {id:'after-recovery',text:'Проверить восстановление доступа'},
   {id:'after-sync',text:'Проверить синхронизацию'},
   {id:'after-isolation',text:'Проверить изоляцию данных'},
   {id:'after-documents',text:'Проверить документы до приёма реальных учеников'},
   {id:'after-personal-data',text:'Проверить работу с персональными данными до приёма реальных учеников'},
   {id:'after-test-payment',text:'Проверить тестовую оплату в ЮKassa'},
   {id:'after-test-receipt',text:'Проверить чек после тестовой оплаты'},
   {id:'after-test-access',text:'Проверить выдачу доступа после тестовой оплаты'},
   {id:'after-test-refund',text:'Проверить тестовый возврат'},
   {id:'after-access-term',text:'Проверить срок доступа'},
   {id:'after-real-payment',text:'Допускать реальную оплату только после отдельных проверок'},
   {id:'after-no-recurring',text:'Проверить, что реальная оплата работает без автосписаний'}
  ]}
 ];
 const ids=new Set(groups.flatMap(g=>g.items.map(r=>r.id)));
 function safeJson(value,depth=0,count={n:0}){
  if(++count.n>5000||depth>10)fail('Слишком сложные данные чек-листа запуска.');
  if(value===null||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)||typeof value==='string'&&value.length<=20000)return;
  if(Array.isArray(value)){if(value.length>1000)fail('Слишком большой список в данных чек-листа.');for(const v of value)safeJson(v,depth+1,count);return;}
  if(!plain(value)||Object.keys(value).some(k=>['constructor','prototype','__proto__'].includes(k)))fail('Некорректные данные чек-листа запуска.');
  for(const v of Object.values(value))safeJson(v,depth+1,count);
 }
 function validateData(value){
  if(!plain(value)||value.version!==1||!plain(value.checked)||Object.keys(value.checked).length>1000)fail('Некорректные отметки чек-листа запуска.');
  safeJson(value);if(JSON.stringify(value).length>150000)fail('Данные чек-листа запуска слишком большие.');
  for(const [id,done]of Object.entries(value.checked))if(!safeId(id)||typeof done!=='boolean')fail('Некорректная отметка чек-листа запуска.');
  return value;
 }
 function validateState(snapshot){const value=snapshot?.notebookAdditions?.molvaLaunchChecklist;if(value!==undefined)validateData(value);return snapshot;}
 function read(value){if(value!==undefined)validateData(value);return groups.map(g=>({...g,items:g.items.map(r=>({...r,done:value?.checked[r.id]===true}))}));}
 function summary(value){const all=read(value).flatMap(g=>g.items);return {total:all.length,done:all.filter(r=>r.done).length};}
 function setDone(value,id,done,expectedBoolean){
  if(!safeId(id)||!ids.has(id))fail('Такого пункта нет в чек-листе запуска.');
  if(typeof done!=='boolean'||expectedBoolean!==undefined&&typeof expectedBoolean!=='boolean')fail('Проверь отметку пункта.');
  if(value!==undefined)validateData(value);const before=value?.checked[id]===true;
  if(expectedBoolean!==undefined&&before!==expectedBoolean)fail('Отметка уже изменена. Открой чек-лист заново.');
  if(before===done)return {value:copy(value),changed:false};
  const next=value===undefined?{version:1,checked:{}}:copy(value);
  if(done)next.checked[id]=true;else delete next.checked[id];
  validateData(next);return {value:next,changed:true};
 }
 function freeze(value){Object.freeze(value);for(const v of Object.values(value))if(v&&typeof v==='object')freeze(v);return value;}
 freeze(groups);
 const Core={groups,validateData,validateState,read,setDone,summary};root.MolvaLaunchCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
})(typeof globalThis!=='undefined'?globalThis:this);
