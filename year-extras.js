/* Magic Planner build: 60 */
(function(root){
 'use strict';
 const items=[
  {key:'board',title:'Карта желаний'}, {key:'balance',title:'Колесо баланса'},
  {key:'letter',title:'Письмо себе'}, {key:'wins',title:'Мои победы'},
  {key:'moments',title:'365 моментов счастья'}, {key:'quarter',title:'Итоги квартала'},
  {key:'stop',title:'От чего я отказываюсь'}
 ];
 const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.prototype.toString.call(v)==='[object Object]'&&(!Object.getPrototypeOf(v)||Object.getPrototypeOf(Object.getPrototypeOf(v))===null);
 const id=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(v)&&!['constructor','prototype'].includes(v);
 const text=(v,max)=>typeof v==='string'&&v.length<=max;
 const exact=(obj,fields)=>plain(obj)&&Object.keys(obj).length===fields.length&&fields.every(key=>Object.hasOwn(obj,key));
 function date(v,year){
  if(typeof v!=='string'||!/^\d{4}-\d\d-\d\d$/.test(v)||v<'1900-01-01'||v>'9998-12-31'||year!=null&&v.slice(0,4)!==String(year))return false;
  const d=new Date(v+'T12:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;
 }
 const fail=msg=>{throw new Error(msg);};
 function validate(data,year){
  if(!plain(data)||Object.keys(data).some(k=>!items.some(item=>item.key===k)))fail('Проверь данные личного года.');
  for(const key of ['board','moments','balance','quarter']){
   if(!Object.hasOwn(data,key))continue;
   const obj=data[key];
   if(!plain(obj)||Object.keys(obj).length>({board:6,moments:366,balance:9,quarter:4})[key])fail('Проверь число записей в разделе.');
   for(const [k,v] of Object.entries(obj)){
    if(key==='balance'){
     if(!id(k)||!exact(v,['start','end'])||![v.start,v.end].every(n=>n===null||Number.isInteger(n)&&n>=0&&n<=10))fail('Оцени каждую сферу от 0 до 10.');
    }else if(key==='quarter'){
     if(!/^[1-4]$/.test(k)||!exact(v,['ids','notes'])||!text(v.notes,4000)||!Array.isArray(v.ids)||v.ids.length>3||v.ids.some(x=>!id(x))||new Set(v.ids).size!==v.ids.length)fail('Выбери до трёх главных целей на квартал.');
    }else{
     const board=key==='board';
     if(!(board?/^[1-6]$/.test(k):date(k,year))||!exact(v,['photo','caption'])||!text(v.caption,board?140:300)||!text(v.photo,board?18000:1900)||v.photo&&!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v.photo)||!v.photo&&!v.caption.trim())fail('Проверь дату, фото и подпись.');
    }
   }
  }
  for(const key of ['letter','stop'])if(Object.hasOwn(data,key)&&!text(data[key],10000))fail('Сократи текст до 10 000 символов.');
  if(Object.hasOwn(data,'wins')){
   const seen=new Set();
   if(!Array.isArray(data.wins)||data.wins.length>500)fail('Допустимо до 500 побед за год.');
   for(const v of data.wins){
    if(!exact(v,['id','date','title'])||!id(v.id)||seen.has(v.id)||!date(v.date,year)||!text(v.title,700)||!v.title.trim())fail('Проверь дату и название победы.');
    seen.add(v.id);
   }
  }
  return data;
 }
 async function compress(file,board){
  if(!/^image\/(?:jpeg|png|webp|gif|avif)$/i.test(file.type))fail('Выбери фотографию в формате JPG, PNG или WebP.');
  let bitmap;
  if(typeof root.createImageBitmap==='function'){
   try{
    bitmap=await root.createImageBitmap(file);
    const canvas=document.createElement('canvas');
    for(const size of board?[360,270,180]:[126,96,72,48]){
     const ratio=Math.min(1,size/Math.max(bitmap.width,bitmap.height));
     canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
     const g=canvas.getContext('2d');g.drawImage(bitmap,0,0,canvas.width,canvas.height);
     const url=canvas.toDataURL('image/webp',board ? .78 : .6);
     if(url.startsWith('data:image/')&&url.length<=(board?18000:1900))return url;
    }
   }catch{}finally{bitmap?.close?.();}
  }
  for(const size of board?[260,175,112]:[90,60,35]){
   const url=await resizeImage(file,size);
   if(url.length<=(board?18000:1900))return url;
  }
  fail('Не удалось сжать снимок. Попробуй другой файл.');
 }
 function el(tag,cls='',content){
  const n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n;
 }
 function btn(title,action,style='secondary'){
  const n=el('button','btn '+style,title);n.type='button';n.onclick=action;return n;
 }
 const label=(title,x)=>{const n=el('label','ye-label',title);n.append(x);return n;};
 const note=v=>el('p','ye-note',v);
 function field(value,length,rows){
  const x=el(rows?'textarea':'input');if(rows)x.rows=rows;x.maxLength=length;x.value=value??'';return x;
 }
 const toolbar=(...children)=>{const x=el('div','ye-actions');x.append(...children);return x;};
 function render(key,host,ctx){
  if(!items.some(item=>item.key===key))return;
  const year=String(ctx.year),start=year+'-01-01',end=year+'-12-31';
  const now=new Date(),dateNow=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
  const today=dateNow.startsWith(year+'-')?dateNow:start;
  let data=validate(ctx.data,year),focus=null,selected=key==='board'?'1':today,quarter=String(Math.ceil(Number(today.slice(5,7))/3));
  const frame=el('section','ye'),content=el('div','ye-body'),status=el('p','ye-status');
  status.setAttribute('role','status');host.replaceChildren(frame);frame.append(content,status);
  function active(){return host.contains(frame)&&ctx.isLive();}
  function message(msg,error=false){status.textContent=msg;status.classList.toggle('ye-error',error);if(error)ctx.notify(msg);}
  function commit(value){
   if(!active())return false;
   const next={...data,[key]:JSON.parse(JSON.stringify(value))};
   try{
    validate(next,year);
    if(ctx.save(next)!==true){message('Не удалось сохранить. Проверь актуальность данных и общий размер планнера. Можно убрать фото из черновика.',true);return false;}
   }catch(e){message(e.message||'Запись не сохранилась.',true);return false;}
   data=next;message('Сохранено');return true;
  }
  function draw(){
   content.replaceChildren();
   if(key==='letter'||key==='stop')write();
   if(key==='wins')wins();
   if(key==='board'||key==='moments')pictures();
   if(key==='balance')balance();
   if(key==='quarter')quarters();
  }
  const dated=value=>{const d=el('input');d.type='date';d.min=start;d.max=end;d.value=value;return d;};
  function write(){
   const letter=key==='letter',x=field(data[key],10000,11);
   x.placeholder=letter?'Дорогая я, когда ты прочтёшь это письмо…':'Что я хочу оставить в прошлом году? По одной мысли в строке.';
   content.append(label(letter?'Прочитать 31 декабря '+year+' года':'Мой список на '+year+' год',x),toolbar(btn('Сохранить',()=>commit(x.value),'')));
  }
  function wins(){
   const rows=data.wins||[],current=rows.find(v=>v.id===focus);
   const when=dated(current?.date||today),title=field(current?.title,700,2);
   const save=btn(current?'Сохранить изменения':'Добавить победу',()=>{
    if(!date(when.value,year)||!title.value.trim())return message('Выбери дату в '+year+' году и напиши, что получилось.',true);
    const record={id:current?.id||root.crypto.randomUUID(),date:when.value,title:title.value.trim()};
    if(commit(current?rows.map(v=>v.id===focus?record:v):[...rows,record])){focus=null;draw();}
   },'');
   content.append(label('Дата',when),label('Чем я горжусь',title),toolbar(save,...current?[btn('Отмена',()=>{focus=null;draw();})]:[]));
   for(const v of rows.slice().sort((a,b)=>b.date.localeCompare(a.date))){
    const edit=btn('Изменить',()=>{focus=v.id;draw();content.querySelector('textarea').focus();});
    const remove=btn('Удалить',()=>{if(root.confirm('Удалить запись о победе?')&&commit(rows.filter(x=>x.id!==v.id))){focus=null;draw();}},'ghost');
    const card=el('article','ye-win');card.append(note(v.date.split('-').reverse().join('.')),el('p','',v.title),toolbar(edit,remove));content.append(card);
   }
  }
  function pictures(){
   const board=key==='board',records=data[key]||{},v=records[selected],when=dated(selected);
   const gallery=el('div','ye-gallery'),editor=el('div','ye-picture'),caption=field(v?.caption,board?140:300,2);
   const preview=el('img','ye-preview');preview.alt='Выбранное фото';
   let photo=v?.photo||'',busy=false;
   const input=el('input');input.type='file';input.accept='image/jpeg,image/png,image/webp,image/gif,image/avif';input.hidden=true;
   const choose=btn('Добавить фото',()=>input.click()),clear=btn('Убрать фото',()=>{photo='';refresh();},'ghost');
   function refresh(){preview.hidden=clear.hidden=!photo;if(photo)preview.src=photo;else preview.removeAttribute('src');choose.textContent=photo?'Заменить фото':'Добавить фото';}
   refresh();
   const save=btn('Сохранить',()=>{
    if(busy||!active())return;
    if(!photo&&!caption.value.trim())return message('Добавь фото или подпись.',true);
    const record={photo,caption:caption.value.trim()};
    if(commit({...records,[selected]:record}))draw();
   },'');
   input.onchange=async()=>{
    const file=input.files?.[0];input.value='';if(!file||!active()||busy)return;
    busy=clear.disabled=save.disabled=choose.disabled=true;message('Сжимаю снимок…');
    try{
     const src=await compress(file,board);if(!active()||!content.contains(editor))return;
     photo=src;refresh();message('Фото в черновике. Нажми «Сохранить».');
    }catch(e){if(active()&&content.contains(editor))message(e.message||'Не удалось открыть фото.',true);}
    finally{busy=clear.disabled=save.disabled=choose.disabled=false;}
   };
   function pick(next){
    if(busy||next===selected)return;
    if((photo!==(v?.photo||'')||caption.value!==(v?.caption||''))&&!root.confirm('Перейти без сохранения изменений?'))return;
    selected=next;message('');draw();
   }
   if(!board){
    const days=date(year+'-02-29',year)?366:365;
    when.onchange=()=>{if(date(when.value,year))pick(when.value);else message('Выбери дату в '+year+' году.',true);when.value=selected;};
    content.append(note('Дней с записями · '+Object.keys(records).length+' из '+days+'. Фото сохраняется как миниатюра.'),label('День',when));
   }
   const slots=board?['1','2','3','4','5','6']:Object.keys(records).sort().reverse();
   for(const slot of slots){
    const row=records[slot],title=board?'Желание '+slot:slot.slice(5).split('-').reverse().join('.');
    const tile=btn('',()=>pick(slot),'ye-tile');tile.setAttribute('aria-pressed',String(selected===slot));
    tile.setAttribute('aria-label',title+(row?.caption?' · '+row.caption:''));
    if(row?.photo){const img=el('img');img.loading='lazy';img.alt='';img.src=row.photo;tile.append(img);}
    if(!board||!row?.caption)tile.append(el('span','',title));
    if(row?.caption)tile.append(el('span','',row.caption));gallery.append(tile);
   }
   if(board)content.append(gallery);
   editor.append(preview,input,toolbar(choose,clear),label(board?'Подпись · желание '+selected:'Что меня порадовало',caption));
   const buttons=toolbar(save);
   if(v)buttons.append(btn('Удалить запись',()=>{if(busy||!root.confirm('Удалить фото и подпись?'))return;const next={...records};delete next[selected];if(commit(next))draw();},'ghost'));
   editor.append(buttons);content.append(editor);if(!board&&slots.length)content.append(gallery);
  }
  function balance(){
   const areas=ctx.areas,values={...data.balance};
   const wheel=el('div','ye-wheel'),table=el('div','ye-ratings');
   const NS='http://www.w3.org/2000/svg';
   const svg=(tag,attrs)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
   function chart(){
    const graph=svg('svg',{viewBox:'-125 -125 250 250','aria-hidden':'true'});
    const step=2*Math.PI/areas.length,point=(angle,r)=>[Math.sin(angle)*r,-Math.cos(angle)*r].join(' ');
    for(let i=1;i<=10;i++)graph.append(svg('circle',{r:i*10,fill:'none',stroke:'currentColor',opacity:i%5 ? .1 : .34}));
    areas.forEach((area,i)=>{
     const angle=i*step,left=angle-step/2,right=angle+step/2;
     graph.append(svg('path',{d:'M0 0 L'+point(left,100),stroke:'currentColor',opacity:.25}));
     for(const side of ['start','end']){
      const r=10*(values[area.id]?.[side]||0);if(!r)continue;
      const tone=side==='end'?'var(--accent)':'#cf8337';
      const path='M'+point(left,r)+' A'+r+' '+r+' 0 0 1 '+point(right,r);
      graph.append(svg('path',{d:path+' L0 0 Z',fill:tone,opacity:side==='end' ? .47 : .33}));
      graph.append(svg('path',{d:path,stroke:tone,'stroke-width':side==='end'?2:3,fill:'none'}));
     }
     const number=svg('text',{x:Math.sin(angle)*114,y:-Math.cos(angle)*114,fill:'currentColor','text-anchor':'middle','dominant-baseline':'central','font-size':13});
     number.textContent=String(i+1);graph.append(number);
    });
    wheel.replaceChildren(graph);
   }
   table.append(el('strong','','Сфера'),el('strong','ye-start','Начало'),el('strong','ye-end','Конец'));
   areas.forEach((area,i)=>{
    const score={start:null,end:null,...values[area.id]};
    table.append(el('span','',String(i+1)+'. '+area.title));
    for(const side of ['start','end']){
     const select=el('select');select.setAttribute('aria-label',area.title+' · '+(side==='start'?'начало':'конец')+' года');
     for(let v=-1;v<=10;v++){const option=el('option','',v<0?'—':String(v));option.value=v<0?'':String(v);select.append(option);}
     select.value=String(score[side]??'');
     select.onchange=()=>{
      score[side]=select.value===''?null:Number(select.value);values[area.id]={...score};
      chart();
     };
     table.append(select);
    }
   });
   chart();
   const layout=el('div','ye-comparison');layout.append(wheel,table);
   content.append(note('Оцени каждую сферу от 0 до 10. Прочерк оставит её без оценки.'),layout,toolbar(btn('Сохранить',()=>commit(values),'')));
  }
  function quarters(){
   const value=data.quarter?.[quarter]||{ids:[],notes:''},selectedIds=new Set(value.ids);
   const fields=el('div','ye-goals'),notes=field(value.notes,4000,5),nav=el('div','ye-tabs'),summary=note('');
   const goals=ctx.areas.flatMap(a=>a.goals),known=new Set(goals.map(g=>g.id));
   function sync(){
    const done=goals.filter(g=>selectedIds.has(g.id)&&g.done).length;
    summary.textContent='Выбрано '+selectedIds.size+' из 3 · выполнено '+done;
    for(const box of fields.querySelectorAll('input'))box.disabled=!box.checked&&selectedIds.size>=3;
   }
   for(const [i,title] of ['Янв – мар','Апр – июн','Июл – сен','Окт – дек'].entries()){
    const n=String(i+1);
    const tab=btn(title,()=>{
     if(n===quarter)return;
     const dirty=value.notes!==notes.value||selectedIds.size!==value.ids.length||value.ids.some(x=>!selectedIds.has(x));
     if(dirty&&!root.confirm('Сменить квартал без сохранения изменений?'))return;
     quarter=n;message('');draw();
    });
    tab.setAttribute('aria-pressed',String(n===quarter));nav.append(tab);
   }
   function option(container,goal){
    const row=el('label','ye-choice'),box=el('input');box.type='checkbox';box.checked=selectedIds.has(goal.id);
    row.append(box,el('span','',goal.text+(goal.done?' · выполнено':'')));container.append(row);
    box.onchange=()=>{if(box.checked)selectedIds.add(goal.id);else selectedIds.delete(goal.id);sync();};
   }
   for(const x of value.ids)if(!known.has(x))option(fields,{id:x,text:'Цель недоступна. Сними отметку для замены.'});
   for(const area of ctx.areas){
    if(!area.goals.length)continue;
    const block=el('details');block.open=area.goals.some(g=>selectedIds.has(g.id));
    block.append(el('summary','',area.title));for(const goal of area.goals)option(block,goal);
    fields.append(block);
   }
   sync();
   const save=btn('Сохранить',()=>{
    const chosen={ids:Array.from(selectedIds),notes:notes.value};
    if(commit({...data.quarter,[quarter]:chosen}))draw();
   },'');
   content.append(nav,note('Отметь до трёх главных целей. Готовность меняется в самих сферах.'),summary,fields,label('Что получилось и что беру в следующий квартал',notes),toolbar(save));
  }
  draw();
 }
 const api={items,render,validate};root.YearExtras=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);

