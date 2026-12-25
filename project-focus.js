/* Magic Planner build: 80 */
(function(root){
  'use strict';
  const kinds=['week','month','quarter','year','games','season','materials'];
  const boards=['molva','lipchanka'];
  const labels=['Фокус недели','Фокус месяца','Фокус квартала','Фокус года','Идеи игр','Сезонные идеи','Дополнить материалы'];
  const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
  const maxRows=200,maxText=2000;
  const iso=d=>d.toISOString().slice(0,10);
  const date=d=>new Date(d+'T12:00:00Z');
  const currentDate=()=>root.PlannerFocusHabitsCore.dateInfo().date;
  function anchor(d,k,step=0){
    if(kinds.indexOf(k)>=4)return 'list';
    const day=date(d),y=day.getUTCFullYear(),m=day.getUTCMonth();
    if(k==='week'){day.setUTCDate(day.getUTCDate()-(day.getUTCDay()+6)%7+step*7);return iso(day);}
    const shift=k==='year'?12:k==='quarter'?3:1;
    return iso(new Date(Date.UTC(y,Math.floor(m/shift)*shift+step*shift,1)));
  }
  function validKey(d,k){
    if(kinds.indexOf(k)>=4)return d==='list';
    if(typeof d!=='string'||!/^\d{4}-\d\d-\d\d$/.test(d)||d<'1900-01-01'||d>'9998-12-31')return false;
    return Number.isFinite(date(d).valueOf())&&iso(date(d))===d&&anchor(d,k)===d;
  }
  function validateState(s){
    const data=s.projectFocus;if(data===undefined)return;
    if(!plain(data)||Object.keys(data).some(b=>!boards.includes(b)))throw new Error('Проверь данные фокусов проектов.');
    for(const board of Object.values(data)){
      if(!plain(board)||Object.keys(board).some(k=>!kinds.includes(k)))throw new Error('Неизвестный список проекта.');
      for(const [k,periods] of Object.entries(board)){
        if(!plain(periods)||Object.keys(periods).length>1040)throw new Error('Проверь периоды фокуса.');
        for(const [d,rows] of Object.entries(periods)){
          if(!validKey(d,k)||!Array.isArray(rows)||rows.length>maxRows)throw new Error('Проверь период и список фокуса.');
          const ids=new Set();
          for(const row of rows){
            if(!plain(row)||typeof row.id!=='string'||!/^[a-z0-9-]{1,64}$/i.test(row.id)||ids.has(row.id)||typeof row.text!=='string'||!row.text.trim()||row.text.length>maxText||typeof row.done!=='boolean')throw new Error('Проверь запись фокуса.');
            ids.add(row.id);
          }
        }
      }
    }
  }
  const core={anchor,validKey,validateState};
  if(typeof module!=='undefined'&&module.exports)module.exports=core;
  root.ProjectFocusCore=core;
  if(typeof document==='undefined')return;
  const art=[
    '<path d="M22 64V20m0 4c12-12 20 9 35-2v24c-15 11-23-10-35 2M15 66h27"/><path d="m66 17 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
    '<rect x="17" y="23" width="48" height="43" rx="8"/><path d="M17 37h48M29 17v12m24-12v12m-23 23 7 7 14-14"/>',
    '<path d="m40 14 25 14-25 14-25-14 25-14Z M15 40l25 14 25-14M15 52l25 14 25-14"/>',
    '<circle cx="40" cy="40" r="25"/><path d="m47 33-4 12-10 4 4-12 10-4Z M40 11v9m0 40v9M11 40h9m40 0h9"/>',
    '<path d="M27 29h26c8 0 11 8 14 22 2 10-4 15-12 8l-8-7H33l-8 7c-8 7-14 2-12-8 3-14 6-22 14-22zM24 42h14m-7-7v14m19-7h.1m8 5h.1"/><path d="m58 13 3 6 6 3-6 2-3 6-2-6-6-2 6-3z"/>',
    '<path d="M39 63c-12-8-18-20-18-38 17 2 25 9 25 20 3-9 10-15 22-18-1 22-9 34-29 36Zm0 5c0-15 7-23 17-28M14 37l4 4m-5-14h3m38-8 4-5"/>',
    '<path d="M16 23h21c8 0 11 4 11 10v34c-3-7-9-9-15-9H16z M48 33c0-6 3-10 9-10h9v35h-7c-6 0-9 3-11 9 M23 34h13m-13 9h15m17-1h12m-6-6v12"/>'
  ];
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
  const btn=(text,action,cls='btn secondary')=>{const b=el('button',cls,text);b.type='button';b.onclick=action;return b;};
  const data=(b,k,d)=>state.projectFocus?.[b]?.[k]?.[d]||[];
  const account=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const mounts=new WeakMap();
  const copy=v=>JSON.parse(JSON.stringify(v));
  const short=d=>d.slice(8)+'.'+d.slice(5,7);
  const months=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  function periodLabel(k,d){
    if(k==='week'){const end=date(d);end.setUTCDate(end.getUTCDate()+6);return short(d)+'–'+short(iso(end))+(d.slice(0,4)!==iso(end).slice(0,4)?'':' · '+d.slice(0,4));}
    if(k==='month')return months[Number(d.slice(5,7))-1]+' '+d.slice(0,4);
    if(k==='quarter')return ['I','II','III','IV'][Math.floor((Number(d.slice(5,7))-1)/3)]+' квартал · '+d.slice(0,4);
    if(k==='year')return d.slice(0,4)+' год';
    return 'Без срока';
  }
  function mount(host,b,placement,active){
    if(!boards.includes(b))return;
    let ui=mounts.get(host);
    if(!ui||ui.b!==b||ui.owner!==state||ui.scope!==account()||!ui.box.isConnected){
      ui?.box.remove();
      const box=el('section','project-focus-board');box.dataset.projectFocus=b;box.setAttribute('aria-label','Фокусы и идеи проекта');
      const focus=el('div','project-focus-tiles'),ideas=el('div','project-focus-tiles project-focus-ideas'),area=el('div','project-focus-panel'),msg=el('p','project-focus-status');
      msg.setAttribute('role','status');
      box.append(focus,ideas,area,msg);placement.before(box);
      ui={box,focus,ideas,area,msg,b,owner:state,scope:account(),active,k:'week',selected:null,editing:null,undo:null,tiles:{}};
      mounts.set(host,ui);
      for(const [i,k] of kinds.entries()){
        const tile=btn('',()=>{const run=ui.active;if(!isCurrent(ui,run))return;ui.k=k;ui.selected=null;ui.editing=null;ui.undo=null;ui.msg.textContent='';draw(ui,true);ui.area.querySelector('.project-focus-new')?.focus({preventScroll:true});},'project-focus-tile');
        tile.dataset.focusKind=k;tile.style.setProperty('--focus-i',i);
        const pic=el('span','project-focus-art');pic.setAttribute('aria-hidden','true');
        pic.innerHTML='<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="40" cy="40" r="33" fill="currentColor" fill-opacity=".09" stroke-opacity=".16"/>'+art[i]+'</svg>';
        const title=el('strong','',labels[i]),count=el('span','project-focus-count');tile.append(pic,title,count);(i<4?focus:ideas).append(tile);ui.tiles[k]={tile,count};
      }
    }
    ui.active=active;draw(ui);
  }
  function unmount(host){const ui=mounts.get(host);ui?.box.remove();mounts.delete(host);}
  function isCurrent(ui,active=ui.active){return ui.owner===state&&account()===ui.scope&&ui.box.isConnected&&active();}
  function picked(ui){return ui.selected||anchor(currentDate(),ui.k);}
  function apply(ui,k,d,base,next,announce=''){
    if(!isCurrent(ui)||ui.k!==k||picked(ui)!==d||JSON.stringify(base)!==JSON.stringify(data(ui.b,k,d))){ui.msg.textContent='Список изменился. Открой его заново.';draw(ui,true);return false;}
    const before=state.projectFocus,local=copy(before||{});local[ui.b]||={};local[ui.b][k]||={};
    if(next.length)local[ui.b][k][d]=next;else delete local[ui.b][k][d];
    try{
      validateState({projectFocus:local});state.projectFocus=local;
      if(save()===false)throw new Error('Не удалось сохранить. Попробуй ещё раз.');
    }catch(error){if(before===undefined)delete state.projectFocus;else state.projectFocus=before;ui.msg.textContent=error.message;return false;}
    ui.msg.textContent=announce;return true;
  }
  function draw(ui,force=false){
    const k=ui.k,d=picked(ui),rows=copy(data(ui.b,k,d));const signature=JSON.stringify([k,d,rows]);
    for(const type of kinds){
      const tile=ui.tiles[type],list=data(ui.b,type,type===k?d:anchor(currentDate(),type));
      tile.tile.setAttribute('aria-expanded',String(type===k));
      tile.count.textContent=list.length?list.filter(r=>r.done).length+' из '+list.length:periodLabel(type,type===k?d:anchor(currentDate(),type));
    }
    if(!force&&ui.signature===signature)return;
    ui.signature=signature;ui.area.replaceChildren();
    const heading=el('div','project-focus-heading'),h=el('h3','',labels[kinds.indexOf(k)]);heading.append(h);
    if(kinds.indexOf(k)<4){
      const nav=el('div','project-focus-nav'),move=step=>{if(!isCurrent(ui))return;const target=anchor(d,k,step);if(!validKey(target,k))return;ui.selected=target;ui.editing=null;ui.undo=null;ui.msg.textContent='';draw(ui,true);ui.area.querySelector(step<0?'[data-focus-previous]':'[data-focus-next]')?.focus({preventScroll:true});};
      const prev=btn('‹',()=>move(-1)),next=btn('›',()=>move(1)),today=btn('Сейчас',()=>{if(!isCurrent(ui))return;ui.selected=null;ui.editing=null;ui.undo=null;ui.msg.textContent='';draw(ui,true);});
      prev.dataset.focusPrevious='';next.dataset.focusNext='';prev.setAttribute('aria-label','Предыдущий период');next.setAttribute('aria-label','Следующий период');prev.disabled=!validKey(anchor(d,k,-1),k);next.disabled=!validKey(anchor(d,k,1),k);today.hidden=d===anchor(currentDate(),k);
      nav.append(prev,el('span','',periodLabel(k,d)),next,today);heading.append(nav);
    }
    ui.area.append(heading);
    const list=el('ul','project-focus-list');ui.area.append(list);
    function done(next,announcement,selector){
      if(!apply(ui,k,d,rows,next,announcement))return false;
      ui.editing=null;draw(ui,true);if(selector)ui.area.querySelector(selector)?.focus({preventScroll:true});return true;
    }
    rows.forEach((row,i)=>{
      const li=el('li','project-focus-row');li.dataset.focusRow=row.id;
      const check=el('input');check.type='checkbox';check.checked=row.done;check.setAttribute('aria-label','Выполнено: '+row.text);
      check.onchange=()=>{const next=rows.map(r=>r.id===row.id?{...r,done:check.checked}:r);if(!done(next,check.checked?'Отмечено':'Отметка снята','[data-focus-row="'+row.id+'"] input[type=checkbox]'))check.checked=row.done;};
      li.append(check);
      if(ui.editing===row.id){
        const form=el('form','project-focus-edit'),input=el('input');input.type='text';input.value=row.text;input.required=true;input.maxLength=maxText;input.setAttribute('aria-label','Редактировать пункт');
        const confirm=el('button','btn','Сохранить');confirm.type='submit';const cancel=btn('Отмена',()=>{ui.editing=null;draw(ui,true);});
        form.onsubmit=e=>{e.preventDefault();const text=input.value.trim();if(text)done(rows.map(r=>r.id===row.id?{...r,text}:r),'Сохранено','[data-focus-row="'+row.id+'"] [data-focus-edit]');};
        form.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();cancel.click();}};
        form.append(input,confirm,cancel);li.append(form);
      }else{
        const text=el('span','project-focus-text',row.text);if(row.done)text.dataset.done='';
        const caption=btn('✎',()=>{if(!isCurrent(ui))return;ui.editing=row.id;draw(ui,true);ui.area.querySelector('.project-focus-edit input')?.focus();},'btn ghost project-focus-icon');
        caption.dataset.focusEdit='';caption.setAttribute('aria-label','Редактировать: '+row.text);caption.title='Редактировать';
        const del=btn('×',()=>{const next=rows.filter(r=>r.id!==row.id);const before=ui.undo;ui.undo={row,i,k,d};if(!done(next,'Пункт удалён','.project-focus-undo'))ui.undo=before;},'btn ghost project-focus-icon');
        del.dataset.focusDelete='';del.setAttribute('aria-label','Удалить: '+row.text);del.title='Удалить';li.append(text,caption,del);
      }
      list.append(li);
    });
    const form=el('form','project-focus-add'),input=el('input','project-focus-new');input.type='text';input.placeholder='Напиши пункт…';input.maxLength=maxText;input.required=true;input.setAttribute('aria-label','Новый пункт: '+labels[kinds.indexOf(k)]);
    const add=el('button','btn','+ Добавить');add.type='submit';
    form.onsubmit=e=>{e.preventDefault();const text=input.value.trim();if(text)done([...rows,{id:root.crypto.randomUUID(),text,done:false}],'Добавлено','.project-focus-new');};
    form.append(input,add);ui.area.append(form);
    const undo=ui.undo;if(undo&&undo.k===k&&undo.d===d&&!rows.some(r=>r.id===undo.row.id))ui.area.append(btn('Вернуть удалённый пункт',()=>{const next=[...rows];next.splice(Math.min(undo.i,next.length),0,undo.row);ui.undo=null;if(!done(next,'Пункт возвращён','.project-focus-new'))ui.undo=undo;},'btn secondary project-focus-undo'));
  }
  root.PlannerProjectFocus={mount,unmount};
})(typeof globalThis!=='undefined'?globalThis:this);
