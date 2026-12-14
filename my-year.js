/* Magic Planner build: 60 */
(function(root){
'use strict';
const catalog=[
 ['finance','Финансы',[
  'Погасить кредит',
  'Собрать финансовую подушку',
  'Сформировать отдельный резерв на ЧП',
  'Выйти на желаемый чистый доход после всех выплат месяца',
  'Удерживать этот доход три месяца подряд',
  'Создать источник дохода, не зависящий от количества проведённых уроков',
  'Начать формировать долгосрочный капитал',
  'Создать копилку «Мои удовольствия» и тратить без чувства вины'
 ]],
 ['career','Карьера',[
  'Найти удалённую работу со стабильным доходом',
  'Изучить DevOps на практике',
  'Пройти курсы повышения квалификации преподавателя',
  'Изучить педагогический дизайн (Instructional Design)',
  'Собрать профессиональное портфолио из собственных проектов',
  'Подготовить резюме для IT, EdTech и авиалогистики',
  'Самостоятельно развернуть и обслуживать свой образовательный проект'
 ]],
 ['business','Мой бизнес',[
  'Запустить МОЛВУ',
  'Привлечь первых 100 зарегистрированных пользователей МОЛВЫ',
  'Получить первых 10 платящих пользователей',
  'Открыть витрину авторских материалов',
  'Довести до продажи пять собственных образовательных продуктов',
  'Автоматизировать выдачу купленных материалов',
  'Решить, как развивать «Пересвет», «Липчанку Онлайн» и остальные проекты',
  'Добиться еженедельной экономии времени с «Работником года»'
 ]],
 ['learning','Развитие',[
  'Английский язык — C2','Испанский язык — B2',
  'Прочитать 12 книг для собственного удовольствия',
  'Прочитать две книги в оригинале на испанском',
  'Оценить уровень обоих языков в начале и конце года',
  'Каждый месяц выделять день для изучения чего-то нового',
  'Разобраться в архитектуре своих программ и сайтов'
 ]],
 ['health','Тело и здоровье',[
  'Снижать вес в комфортном темпе','Наладить удобный режим сна',
  'Найти физическую активность, которая нравится',
  'Регулярно выделять время на движение и прогулки',
  'Пройти запланированные профилактические осмотры',
  'Собрать гардероб, в котором я нравлюсь себе уже сейчас'
 ]],
 ['home','Дом и уют',[
  'Расхламить квартиру по комнатам','Обустроить рабочее место, за которым приятно работать',
  'Организовать домашнее хранение','Разобрать ноутбук, облачные папки, фотографии, документы и архивы',
  'Настроить резервное копирование важных проектов','Вести календарь заботы о питомцах и растениях'
 ]],
 ['family','Семья и близкие',[
  'Проводить летние выходные с семьёй','Организовать семейную поездку',
  'Сделать семейный фотоальбом за год','Выделить время на общение с близкими вне занятий',
  'Хотя бы раз в месяц встречаться с друзьями','Спокойно обозначать личные границы с близкими'
 ]],
 ['joy','Для себя',[
  'Устроить 12 свиданий с собой','Посетить три новых города или места',
  'Провести минимум семь дней в отпуске без работы','Сходить на концерт, спектакль или выставку',
  'Попробовать новое хобби для удовольствия','Сохранить по фотографии счастливого момента на каждый день года',
  'Исполнить давнюю мечту, которую постоянно откладываю'
 ]],
 ['time','Свобода и время',[
  'Оставлять воскресенье полностью свободным от работы','Сохранять два свободных вечера в неделю',
  'Летом работать не более 20 часов в неделю','В обычный сезон ориентироваться на лимит в 45 часов в неделю',
  'Одновременно вести максимум три крупных проекта','Каждый квартал пересматривать цели и отпускать неактуальные',
  'Отдыхать без ощущения, что нужно срочно доделать ещё один урок'
 ]]
];
const copy=x=>JSON.parse(JSON.stringify(x));
const fact=x=>x&&typeof x==='object'&&!Array.isArray(x);
const text=(v,n)=>typeof v==='string'&&v.length<=n;
const image=v=>v===undefined||v===''||(text(v,115000)&&/^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(v));
const assert=(ok)=>{if(!ok)throw Error('Проверь данные раздела «Мой год».');};
function fresh(year){
 const first=+year===2027;
 return {areas:catalog.map(([id,title,goals])=>({id,title,goals:first?goals.map((text,i)=>({id:id+'-'+(i+1),text,done:false})):[]})),
  top:{word:first?'Свобода':'',dream:'',main:first?'Финансовая независимость':'',resolution:first?'Я создаю жизнь, в которой мне спокойно за завтрашний день. Я позволяю себе учиться, менять направление и гордиться маленькими победами. Я забочусь о своём теле с любовью, провожу время с близкими и радуюсь тому, что у меня уже есть. Я живу сейчас.':''},extra:{}};
}
function validatePlan(p,year){
 assert(fact(p)&&fact(p.top)&&Array.isArray(p.areas)&&p.areas.length===catalog.length&&fact(p.extra));
 const ids=new Set();
 for(const key of ['word','main','dream','resolution'])assert(text(p.top[key],key==='resolution'?5000:200));
 assert(image(p.top.photo));
 p.areas.forEach((area,i)=>{
  assert(fact(area)&&area.id===catalog[i][0]&&text(area.title,55)&&area.title.trim()&&image(area.photo)&&Array.isArray(area.goals)&&area.goals.length<=150);
  for(const g of area.goals){
   assert(fact(g)&&text(g.id,100)&&/^[a-zA-Z0-9_-]+$/.test(g.id)&&!ids.has(g.id)&&text(g.text,500)&&g.text.trim()&&typeof g.done==='boolean'&&(g.link===undefined||text(g.link,300)));
   ids.add(g.id);
  }
 });
 const extra=root.YearExtras||(typeof module!=='undefined'&&typeof require==='function'&&require('./year-extras.js'));
 if(Object.keys(p.extra).length){assert(extra?.validate);extra.validate(p.extra,+year);}
}
function validateState(s){
 const plans=s?.notebookAdditions?.yearPlans;if(plans===undefined)return s;
 assert(fact(plans));
 for(const [year,p]of Object.entries(plans)){assert(/^20\d\d$/.test(year)&&+year>=2027);validatePlan(p,+year);}
 return s;
}
function read(s,y){return copy(s?.notebookAdditions?.yearPlans?.[y]||fresh(y));}
function totals(goals){
 const count=goals.length,done=goals.filter(g=>g.done).length;
 return {count,done,percent:count===0?0:done===count?100:Math.min(99,Math.round(100*done/count))};
}
function project(plan,links=[]){
 const byId=new Map(links.map(l=>[l.id,l]));
 const areas=plan.areas.map(a=>{
  const goals=a.goals.map(g=>{
   const linked=g.link?byId.get(g.link):null;
   return {...g,done:linked?linked.done:!!g.done,linked};
  });
  return {...a,goals,...totals(goals)};
 });
 return {areas,...totals(areas.flatMap(a=>a.goals))};
}
function amounts(p,values){
 const labels=['Собрать финансовую подушку — ','Сформировать резерв на ЧП — ','Получать чистыми после всех выплат месяца — '];
 const source=catalog[0][2],rows=p.areas[0].goals;
 values.forEach((amount,i)=>{
  const g=rows.find(g=>g.id==='finance-'+(i+2));
  if(g&&g.text===source[i+1])g.text=labels[i]+amount.toLocaleString('ru-RU')+' ₽';
 });
}
const core={validateState,validatePlan,read,project,totals,fresh,amounts};
root.PlannerYearCore=core;
if(typeof module!=='undefined'&&module.exports)module.exports=core;
if(typeof document==='undefined')return;
const get=id=>document.getElementById(id);
function el(tag,cls='',value){
 const node=document.createElement(tag);if(cls)node.className=cls;if(value!==undefined)node.textContent=value;return node;
}
function btn(label,run,cls='btn secondary'){
 const b=el('button',cls,label);b.type='button';b.onclick=run;return b;
}
const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
const owner=()=>({snapshot:state,account:scope(),year});
const current=c=>c.snapshot===state&&c.account===scope()&&year===c.year;
const notify=msg=>{const box=get('myYearAlert');if(box)box.textContent=msg;if(typeof toast==='function')toast(msg);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const model=()=>read(state,year);
const links=()=>root.YearLinks.list(state,year);
const withLinks=p=>project(p,p.areas.some(a=>a.goals.some(g=>g.link))?links():[]);
const win=()=>root.OverviewFloatingWindows;
let year=2027,session=null,prepared=null,started=false;
function commit(c,edit){
 if(!current(c)){notify('Открой этот год заново. Данные изменились.');return false;}
 const snap=state,original=snap.notebookAdditions,had=Object.hasOwn(snap,'notebookAdditions'),p=model();
 try{
  edit(p);validatePlan(p,year);
  const next={...original,yearPlans:{...original?.yearPlans,[year]:p}};
  const bytes=v=>new Blob([JSON.stringify({state:v})]).size;
  const total=bytes({...snap,notebookAdditions:next});
  if(total>900*1024&&total>bytes(snap))throw Error('Для синхронизации не хватает места. Уменьши фото или освободи место в планнере.');
  if(same(p,original?.yearPlans?.[year]))return true;
  snap.notebookAdditions=next;
  try{if(save()===false)throw Error('Не удалось сохранить. Попробуй ещё раз.');}
  catch(e){if(snap.notebookAdditions===next){if(had)snap.notebookAdditions=original;else delete snap.notebookAdditions;}throw e;}
  if(!current(c))return false;
  render();return true;
 }catch(e){notify(e.message);return false;}
}
function bar(progress,label){
 const div=el('div','yr-bar');div.setAttribute('role','progressbar');div.setAttribute('aria-label',label);
 div.setAttribute('aria-valuenow',String(progress.percent));div.setAttribute('aria-valuemin','0');div.setAttribute('aria-valuemax','100');
 const fill=el('i');fill.style.width=progress.percent+'%';div.append(fill);return div;
}
function progressInfo(t,heading){
 const row=el('div','yr-stats');row.append(el('span','',heading),el('span','yr-count',t.done+' из '+t.count),el('b','',t.percent+'%'));return row;
}
function daysLeft(){
 const day=typeof localPlannerDate==='function'?localPlannerDate():new Date().toISOString().slice(0,10);
 const current=Number(day.slice(0,4)),target=current<year?year:year+1;
 const days=Math.ceil((Date.UTC(target,0,1)-Date.parse(day+'T00:00:00Z'))/86400000);
 return current>year?['Итоги года','Год завершён']:[current<year?'До начала года':'До конца года',days+' '+(days%100>=11&&days%100<=14?'дней':days%10===1?'день':days%10>=2&&days%10<=4?'дня':'дней')];
}
function picture(value){
 const img=el('img');img.src=value;img.alt='';return img;
}
function render(){
 const host=get('yearPlan');if(!host||document.body.dataset.view!=='myYear')return;
 if(session&&!current(session))close();
 const c=owner(),p=model(),summary=withLinks(p);
 host.replaceChildren();
 const summaryBar=el('div','yr-summary');
 const select=el('select','yr-select');select.setAttribute('aria-label','Выбрать год');
 const years=new Set([year,2027,...Object.keys(state.notebookAdditions?.yearPlans||{}).map(Number)]);
 const last=Math.max(...years);if(last<2099)years.add(last+1);
 for(const y of [...years].sort())select.add(new Option('Мой '+y,String(y)));
 select.value=String(year);
 select.onchange=()=>{if(current(c)){close();year=+select.value;render();}};
 const total=el('div','yr-total');total.id='yearTotal';total.append(progressInfo(summary,'Общая готовность'),bar(summary,'Общая готовность'));
 summaryBar.append(select,total);host.append(summaryBar);
 if(year===2027&&prepared){
  const sample=copy(p);applyPersonal(sample,prepared);
  if(!same(sample,p)){
   const wrap=el('div','yr-invite'),t=el('div');t.append(el('b','','Личная версия на 2027 год'),el('p','','Посмотри, какие цели изменятся. Твои правки и отметки сохранятся.'));
   wrap.append(t,btn('Посмотреть цели',()=>{if(current(c))showPersonal();},'btn'));host.append(wrap);
  }
 }
 const top=el('div','yr-top');
 const [dl,dv]=daysLeft();
 for(const [key,label,value]of [['word','Слово года',p.top.word],['dream','Мечта года',p.top.dream],['main','Главная цель',p.top.main],['days',dl,dv]]){
  const tile=key==='days'?el('div','yr-top-item'):btn('',()=>{if(current(c))editHeader(key,label);},'yr-top-item');
  tile.dataset.yearTop=key;tile.append(el('small','',label),el('strong','',value||(key==='dream'&&p.top.photo?'Моя мечта':'+ Добавить')));
  if(key==='dream'&&p.top.photo)tile.append(picture(p.top.photo));top.append(tile);
 }
 host.append(top);
 const columns=el('div','yr-columns'),grid=el('div','yr-grid'),side=el('aside','yr-side');
 for(const a of summary.areas){
  const tile=btn('',()=>{if(current(c))openArea(a.id);},'yr-area');tile.dataset.yearArea=a.id;
  tile.setAttribute('aria-haspopup','dialog');tile.setAttribute('aria-label',a.title+' · '+a.done+' из '+a.count+' · '+a.percent+'%');
  const cover=el('div','yr-art');
  if(a.photo){cover.append(picture(a.photo));cover.classList.add('yr-photo');}
  else cover.innerHTML=root.YearArt.cover(a.id);
  cover.append(el('strong','',a.title));
  if(a.done===a.count&&a.count)cover.append(el('span','yr-complete','✓ Готово'));
  const info=el('div','yr-progress');info.append(progressInfo(a,'Готовность'),bar(a,a.title));
  tile.append(info,cover);grid.append(tile);
 }
 const resolution=btn('',()=>{if(current(c))editHeader('resolution','Моя резолюция');},'yr-resolution');
 resolution.append(el('b','','Моя резолюция  ↗'),el('span','',p.top.resolution||'Записать свои намерения на год'));
 const shortcuts=el('div','yr-tools');
 for(const item of root.YearExtras.items){
  const b=btn(item.key==='moments'&&year%4===0?'366 моментов счастья':item.title,()=>{if(current(c))showExtra(item);},'yr-shortcut');b.dataset.yearExtra=item.key;shortcuts.append(b);
 }
 side.append(resolution,shortcuts);columns.append(grid,side);host.append(columns);
 if(year===2027)side.append(btn('Мои финансовые ориентиры',()=>{if(current(c))showPersonal();},'yr-config'));
}
function close(){session=null;win().close('myYear');get('myYearSource')?.replaceChildren();}
function popup(title){
 const source=get('myYearSource');source.replaceChildren();
 const area=el('div','yr-popup-body'),err=el('p','yr-error');err.id='myYearAlert';err.setAttribute('role','alert');source.append(err,area);
 const c=session={...owner(),area};
 win().setTitle('myYear',title+' · '+year);
 const w=win().open('myYear');w.querySelector('.overview-window-content').scrollTop=0;
 w.onclose=()=>{if(!w.open&&session===c){session=null;source.replaceChildren();}};
 return c;
}
const live=c=>current(c)&&session===c&&win().isOpen('myYear')&&c.area.isConnected;
function showExtra(item){
 const c=popup(item.title),p=model();let before=copy(p.extra);
 root.YearExtras.render(item.key,c.area,{year,data:copy(before),areas:withLinks(p).areas,isLive:()=>live(c),notify,
  save(next){
   if(!live(c)||!same(before,model().extra))return false;
   if(!commit(c,d=>{d.extra=copy(next);}))return false;
   before=copy(next);return true;
  }
 });
}
function areaOf(p,id){return p.areas.find(a=>a.id===id);}
function ensure(ok){if(!ok)throw Error('Запись уже изменилась. Открой её заново.');}
function input(label,value='',max=200,multi=false){
 const wrap=el('label','yr-field',label),field=el(multi?'textarea':'input');field.value=value||'';field.maxLength=max;
 if(multi)field.rows=max>500?10:3;wrap.append(field);return {wrap,field};
}
function editor(c,onSave,back){
 const form=el('form','yr-editor'),actions=el('div','yr-actions'),saveButton=btn('Сохранить',null,'btn');
 saveButton.type='submit';actions.append(btn('Отмена',()=>{if(live(c))back();},'btn ghost'),saveButton);
 form.onsubmit=e=>{e.preventDefault();if(live(c)&&!saveButton.disabled)onSave();};form.append(actions);c.area.append(form);
 return {actions,saveButton,append:(...nodes)=>actions.before(...nodes)};
}
function photoControl(c,form,data){
 const container=el('div','yr-file'),preview=el('div','yr-preview'),file=el('input');file.type='file';file.accept='image/*';file.hidden=true;
 const pick=btn('Добавить фото',()=>file.click()),remove=btn('Убрать фото',()=>{data.photo='';draw();},'btn ghost');
 function draw(){preview.replaceChildren();if(data.photo)preview.append(picture(data.photo));remove.hidden=!data.photo;pick.textContent=data.photo?'Заменить фото':'Добавить фото';}
 file.onchange=async()=>{
  const imageFile=file.files?.[0];file.value='';if(!imageFile||!live(c))return;
  form.saveButton.disabled=pick.disabled=remove.disabled=true;
  try{
   if(!imageFile.type.startsWith('image/')||imageFile.type==='image/svg+xml')throw Error();
   let dataUrl=await resizeImage(imageFile,440);if(dataUrl.length>63000)dataUrl=await resizeImage(imageFile,285);
   if(!live(c))return;if(!image(dataUrl))throw Error();
   data.photo=dataUrl;draw();
  }catch{if(live(c))notify('Не удалось загрузить фото. Попробуй другое изображение.');}
  finally{form.saveButton.disabled=pick.disabled=remove.disabled=false;}
 };
 draw();container.append(preview,file,pick,remove);form.append(container);
}
function editHeader(key,title){
 const c=popup(title),before=model().top,data=copy(before),f=input(title,data[key],key==='resolution'?5000:200,key==='resolution'||key==='main');
 const form=editor(c,()=>{
  if(commit(c,p=>{ensure(same(p.top,before));data[key]=f.field.value.trim();p.top=data;}))close();
 },close);
 form.append(f.wrap);if(key==='dream')photoControl(c,form,data);
}
function editArea(id){
 const p=model(),original=areaOf(p,id),c=popup('Оформление сферы'),data=copy(original),name=input('Название',data.title,55);
 const form=editor(c,()=>{
  const value=name.field.value.trim();if(!value)return notify('Впиши название сферы.');
  if(commit(c,m=>{const a=areaOf(m,id);ensure(a.title===original.title&&a.photo===original.photo);a.title=value;a.photo=data.photo||'';}))openArea(id);
 },()=>openArea(id));
 form.append(name.wrap);photoControl(c,form,data);
}
function openArea(id){
 const p=model(),a=areaOf(withLinks(p),id),c=popup(a.title),div=c.area;
 const status=el('div','yr-detail-stats');status.append(progressInfo(a,'Готовность'),bar(a,a.title));
 const controls=el('div','yr-controls');
 controls.append(btn('+ Цель',()=>{if(live(c))editGoal(id);},'btn'),btn('Название и обложка',()=>{if(live(c))editArea(id);}));
 div.append(status,controls);
 const before=areaOf(p,id),list=el('div','yr-checklist');
 for(const g of a.goals){
  const row=el('div','yr-row'),label=el('label','yr-check'),box=el('input');box.type='checkbox';box.dataset.yearGoal=g.id;box.checked=g.done;
  const raw=before.goals.find(o=>o.id===g.id);
  const words=el('span','yr-words');words.append(el('span','',g.text));
  if(g.link)words.append(el('small','',g.linked?g.linked.group+' · '+g.linked.title+' · '+g.linked.percent+'%':'Источник недоступен. Выбери другую связь или отметь вручную.'));
  label.append(box,words);row.dataset.done=String(g.done);
  box.onchange=()=>{
   const wanted=box.checked;
   if(!live(c)){box.checked=g.done;return;}
   if(g.linked&&!confirm('Перейти на ручную отметку? Связь этой цели будет снята, исходная запись останется без изменений.')){box.checked=g.done;return;}
   const ok=commit(c,d=>{
    const goal=areaOf(d,id).goals.find(x=>x.id===g.id);
    ensure(same(goal,raw));delete goal.link;goal.done=wanted;
   });
   if(!ok){box.checked=g.done;return;}
   const scroll=div.closest('.overview-window-content'),pos=scroll?.scrollTop||0;
   openArea(id);
   const currentList=get('myYearSource');currentList.closest('.overview-window-content').scrollTop=pos;
   [...currentList.querySelectorAll('[data-year-goal]')].find(x=>x.dataset.yearGoal===g.id)?.focus({preventScroll:true});
  };
  const edit=btn('✎',()=>{if(live(c))editGoal(id,g.id);},'yr-pencil');edit.setAttribute('aria-label','Изменить цель · '+g.text);edit.title='Изменить или связать с записью';
  row.append(label,edit);list.append(row);
 }
 if(!a.count)list.append(el('p','yr-muted','Добавь первую цель на этот год.'));
 div.append(list);
}
function editGoal(id,gid){
 const a=areaOf(model(),id),original=a.goals.find(g=>g.id===gid);
 if(gid&&!original)return;
 const c=popup(gid?'Изменить цель':'Новая цель'),field=input('Цель',original?.text,500,true);
 const choice=el('select');choice.name='link';choice.add(new Option('Отмечать вручную',''));
 const options=links(),groups=new Map();
 for(const x of options){
  if(x.id.length>300)continue;
  if(!groups.has(x.group)){const op=el('optgroup');op.label=x.group;groups.set(x.group,op);choice.append(op);}
  groups.get(x.group).append(new Option(x.title+' · '+x.percent+'%',x.id));
 }
 if(original?.link&&!options.some(x=>x.id===original.link))choice.add(new Option('Источник недоступен',original.link));
 choice.value=original?.link||'';
 const label=el('label','yr-field','Готовность по записи планнера');label.append(choice);
 const form=editor(c,()=>{
  const text=field.field.value.trim();if(!text)return notify('Впиши цель.');
  if(commit(c,p=>{
   const goals=areaOf(p,id).goals;
   const goal=gid?goals.find(g=>g.id===gid):{id:crypto.randomUUID(),done:false};
   if(gid)ensure(same(goal,original));
   goal.text=text;
   if(choice.value)goal.link=choice.value;
   else{
    if(goal.link)goal.done=options.find(l=>l.id===goal.link)?.done??goal.done;
    delete goal.link;
   }
   if(!gid)goals.push(goal);
  }))openArea(id);
 },()=>openArea(id));
 form.append(field.wrap,label,el('small','yr-muted','Связанная цель обновляется автоматически. Изменения в этом списке не меняют исходную запись.'));
 if(gid){
  const del=btn('Удалить цель',()=>{
   if(!live(c)||!confirm('Удалить эту цель из списка года?'))return;
   if(commit(c,p=>{
    const goals=areaOf(p,id).goals,index=goals.findIndex(g=>g.id===gid);ensure(same(goals[index],original));goals.splice(index,1);
   }))openArea(id);
  },'btn ghost yr-delete');form.actions.prepend(del);
 }
}
function applyPersonal(plan,proposal){
 amounts(plan,proposal.values);
 const keys=[['family',0],['family',1],['family',3],['home',5]];
 for(const [i,[id,pos]]of keys.entries()){
  const g=areaOf(plan,id).goals.find(g=>g.id===id+'-'+(pos+1)),term=proposal.titles?.[i];
  if(term&&g&&g.text===catalog.find(a=>a[0]===id)[2][pos])g.text=term;
 }
}
function showPersonal(){
 const before=model(),data=copy(before),c=popup('Личные ориентиры');
 if(prepared)applyPersonal(data,prepared);
 const selected=['finance-2','finance-3','finance-4',...(prepared?.titles?['family-1','family-2','family-4','home-6']:[])];
 const rows=data.areas.flatMap(a=>a.goals),fields=[];
 const form=editor(c,()=>{
  if(fields.some(x=>!x.field.value.trim()))return notify('Заполни названия целей.');
  if(commit(c,p=>{
   const list=p.areas.flatMap(a=>a.goals);
   for(const {field,id,initial}of fields){
    const g=list.find(o=>o.id===id);ensure(g&&g.text===initial);
    g.text=field.value.trim();
   }
  })){prepared=null;close();render();}
 },close);
 form.append(el('p','yr-muted','Проверь формулировки и сохрани их в открытом профиле. Удалённые цели не вернутся, галочки останутся на месте.'));
 for(const id of selected){
  const g=rows.find(o=>o.id===id);if(!g)continue;
  const a=before.areas.find(area=>area.goals.some(o=>o.id===id)),original=a.goals.find(o=>o.id===id);
  const f=input(a.title,g.text,500,true);f.field.rows=2;form.append(f.wrap);fields.push({id,field:f.field,initial:original.text});
 }
 form.saveButton.textContent='Применить к моему году';
}
function fromLink(){
 const hash=location.hash.match(/^#my2027(?:-([a-z0-9]{1,6})-([a-z0-9]{1,6})-([a-z0-9]{1,6})(?:\.([a-zA-Z0-9_-]{1,2000}))?)?$/);
 if(!hash)return;
 try{history.replaceState(null,'',location.pathname+location.search);}catch{}
 prepared=null;
 if(hash[1]){
  const values=hash.slice(1,4).map(n=>parseInt(n,36));
  let titles;
  if(hash[4])try{
   const bytes=atob(hash[4].replace(/-/g,'+').replace(/_/g,'/'));
   const labels=JSON.parse(decodeURIComponent([...bytes].map(x=>'%'+x.charCodeAt(0).toString(16).padStart(2,'0')).join('')));
   if(Array.isArray(labels)&&labels.length===4&&labels.every(s=>text(s,70)&&s.trim()))titles=[
    'Каждые летние выходные проводить у '+labels[0],
    'Организовать совместную поездку с '+labels[1],
    'Проводить время с '+labels[2]+' за пределами занятий английским',
    'Вести календарь заботы о '+labels[3]+' и растениях'
   ];
  }catch{}
  if(values.every(v=>Number.isSafeInteger(v)&&v>0&&v<=1e9))prepared={values,titles};
 }
 year=2027;openPlannerView('myYear');
}
function init(){
 if(started)return;started=true;
 const source=el('div');source.hidden=true;source.id='myYearSource';document.body.append(source);
 win().register('myYear',{title:'Мой год',source:source.id});
 const origOpen=openPlannerView,origRender=renderAll;
 openPlannerView=function(view){
  if(session&&view!=='myYear')close();
  const result=origOpen.apply(this,arguments);if(view==='myYear')render();return result;
 };
 renderAll=function(){const result=origRender.apply(this,arguments);render();return result;};
 document.addEventListener('planner:scope-change',()=>{close();year=2027;render();});
 root.addEventListener('hashchange',fromLink);
}
root.PlannerYear={fromLink,render};root.initPlannerYear=init;
})(globalThis);

