/* Magic Planner build: 68 */
(()=>{
'use strict';
const db='https://firestore.googleapis.com/v1/projects/magicplanner-f19c1/databases/(default)/documents/';
async function documentFor(link,uid,fields){
  const path=await pathFor(link);
  const token=await window.plannerLessonToken(uid);
  if(studentJournalAccount!==uid)throw Error('Аккаунт изменился');
  const response=await fetch(db+path,{
    method:fields?'PATCH':'GET',cache:'no-store',signal:AbortSignal.timeout(30000),
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:fields&&JSON.stringify({fields})
  });
  if(!fields&&response.status===404 && (await response.json()).error?.status==='NOT_FOUND')return null;
  if(!response.ok)throw Error('Проверь подключение');
  const doc=await response.json();
  return {record:JSON.parse(doc.fields.sealed.stringValue),rev:Number(doc.fields.rev.integerValue)};
}
async function source(link,uid,archive){
  const doc=await documentFor(link,uid);
  return doc ? {[link.id]:doc.record} : archive();
}
window.PlannerLessons={source};
const host=document.getElementById('studentBalancePanel');
const panel=document.createElement('div');
panel.id='lessonJournal';
const dialog=document.getElementById('cabinetFloating');
const q=s=>panel.querySelector(s);
let roster=[],selected=0,ym,generation=0,account='',preferred='';
function clear(){
  generation++;
  roster=[];account='';
  panel.inert=false;panel.replaceChildren();panel.remove();
  host.classList.remove('show-lessons');
}
function manage(){
  clear();
  document.getElementById('cabinetFloatingTitle').textContent='Баланс учеников';
  originalOpen();
}
const originalOpen=window.openStudentBalance;
dialog.addEventListener('close',clear);
window.openStudentBalance=()=>{
  clear();
  account=studentJournalAccount;
  roster=readStudentBalanceLinks();
  if(!account||!roster.length)return manage();
  selected=Math.max(0,roster.findIndex(r=>r.id===preferred));
  ym=cabinetPeriod>='2026-10'&&cabinetPeriod<='2027-12'?cabinetPeriod:monthlyFocusPeriod().key;
  document.getElementById('cabinetFloatingTitle').textContent='Журнал уроков';
  host.classList.add('show-lessons');host.prepend(panel);
  sync();
};
function safeData(data){
  const seen=new Set();
  const months=data.months.map(r=>{
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.ym)||seen.has(r.ym))throw Error('Месяц');
    seen.add(r.ym);
    const subscription=r.subscription==null||r.subscription===''?null:Number(r.subscription);
    if(subscription!==null&&!Number.isSafeInteger(subscription))throw Error('Количество');
    const dates=[...new Set(r.dates||[])].sort();
    if(dates.some(d=>typeof d!=='string'||!d.startsWith(r.ym+'-')||new Date(d).toISOString().slice(0,10)!==d))throw Error('Дата');
    return {ym:r.ym,subscription,dates};
  });
  const terms={};
  for(const key of ["price","minutes","defaultQuantity"]){
    const value=data[key];
    if((typeof value==="number"||typeof value==="string")&&Number.isFinite(Number(value))&&Number(value)>0){
      terms[key]=Number(value);
    }
  }
  return {name:cleanJournalName(data.name),months,...terms};
}
async function sync(change){
  const n=++generation,link=roster[selected],uid=account;
  preferred=link.id;
  const connected=()=>n===generation&&uid===studentJournalAccount&&readStudentBalanceLinks().some(r=>r.id===link.id&&r.key===link.key);
  panel.inert=true;
  if(!change)panel.textContent='Загружаю журнал…';
  try{
    if(!connected())throw Error();
    let doc;
    if(change){
      const {data,previous}=change;
      if(!previous.rev){
        const latest=(await loadJournalBundle())[link.id];
        if(!latest||latest.mac!==previous.record.mac)throw Error();
      }
      const sealed=await seal(link,safeData(data));
      if(!connected())throw Error();
      doc=await documentFor(link,uid,{rev:{integerValue:String(previous.rev+1)},sealed:{stringValue:JSON.stringify(sealed)}});
    }else{
      doc=await documentFor(link,uid);
      if(!doc)doc={rev:0,record:(await loadJournalBundle())[link.id]};
    }
    const data=safeData(await readJournalStudent({[link.id]:doc.record},link));
    if(!connected())throw Error();
    roster[selected].displayName=journalDisplayName(link,data);
    const cached=studentBalanceRows.find(r=>r.id===link.id);
    if(cached)cached.student=data;
    draw(data,doc,change?.focus);
  }catch{
    if(n!==generation)return;
    panel.innerHTML='<div id="lessonPane"><p role="alert">Не удалось подтвердить данные. Обнови журнал перед новой правкой.</p><button class="btn">Обновить</button><button class="btn ghost">Подключения</button></div>';
    q('button').onclick=()=>sync();
    q('button:last-child').onclick=manage;
  }finally{if(n===generation)panel.inert=false;}
}

// Plain, uncompressed XLSX. Only dates and counts are exported.
function workbook(table){
  const xml = '<?xml version="1.0" encoding="UTF-8"?>';
  const ns='http://schemas.openxmlformats.org/';
  const ss=ns+'spreadsheetml/2006/main', rel=ns+'officeDocument/2006/relationships';
  const links=(type,target)=>xml+'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>';
  const rows=table.map(row=>'<row>'+row.map(v=>{
    if(v==null)return '<c/>';
    if(typeof v==='number'&&isFinite(v))return '<c><v>'+v+'</v></c>';
    const text=String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    return '<c t="inlineStr"><is><t>'+text+'</t></is></c>';
  }).join('')+'</row>').join('');
  const files={
    '[Content_Types].xml':xml+'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':links('officeDocument','xl/workbook.xml'),
    'xl/workbook.xml':xml+'<workbook xmlns="'+ss+'" xmlns:r="'+rel+'"><sheets><sheet name="Уроки" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':links('worksheet','worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml':xml+'<worksheet xmlns="'+ss+'"><cols><col min="1" max="4" width="23" customWidth="1"/><col min="5" max="5" width="50" customWidth="1"/></cols><sheetData>'+rows+'</sheetData></worksheet>'
  };
  const u16=n=>[n&255,n>>>8&255],u32=n=>[...u16(n),...u16(n>>>16)];
  const chunks=[],directory=[];
  let offset=0;
  for(const [name,value] of Object.entries(files)){
    const data=bytes(value),path=bytes(name);
    let crc=-1;
    for(const b of data){
      crc^=b;
      for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    const fields=[...u16(20),...u32(0),...u16(0),...u16(33),...u32(~crc),...u32(data.length),...u32(data.length),...u16(path.length),...u16(0)];
    const header=Uint8Array.from([...u32(0x04034b50),...fields,...path]);
    chunks.push(header,data);
    directory.push(...u32(0x02014b50),...u16(20),...fields,...Array(10).fill(0),...u32(offset),...path);
    offset+=header.length+data.length;
  }
  const count=Object.keys(files).length;
  const end=[...u32(0x06054b50),...u32(0),...u16(count),...u16(count),...u32(directory.length),...u32(offset),...u16(0)];
  return new Blob([...chunks,Uint8Array.from(directory),Uint8Array.from(end)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

const bytes = text => new TextEncoder().encode(text);
const encode = b => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
async function pathFor({id,key}) {
  const hash = await crypto.subtle.digest('SHA-256',bytes('lesson-read-v1:'+id+':'+key));
  return 'lessonBooks/'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
async function seal(link,data) {
  const raw = journalBytes(link.key);
  const iv = crypto.getRandomValues(new Uint8Array(16));
  const aes = await crypto.subtle.importKey('raw',raw.slice(0,32),'AES-CBC',false,['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC',iv},aes,bytes(JSON.stringify(data))));
  const hmac = await crypto.subtle.importKey('raw',raw.slice(32),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const mac = await crypto.subtle.sign('HMAC',hmac,new Uint8Array([...bytes('lessons-v1:'+link.id),...iv,...ct]));
  return {v:1,iv:encode(iv),ct:encode(ct),mac:encode(mac)};
}
const books = document.querySelector('.notebook-icons [aria-label="Мои книги"]');
if(!books)return;
const shortcut = document.createElement('button');
shortcut.className = 'btn ghost';
shortcut.type = 'button';
shortcut.setAttribute('aria-label','Журнал уроков');
shortcut.setAttribute('aria-haspopup','dialog');
shortcut.innerHTML = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 15l3 3 5-5"/></svg>';
shortcut.onclick=()=>{
  if(dialog.open)return;
  if(dialog.contains(host)){
    dialog.addEventListener('close',()=>queueMicrotask(()=>window.openCabinetFloating('students')),{once:true});
  }else window.openCabinetFloating('students');
};
books.parentElement.querySelector('[aria-label="Баланс учеников"]').addEventListener('click',e=>{e.stopImmediatePropagation();shortcut.onclick();},true);
books.before(shortcut);
const css=document.createElement('style');
css.textContent=`
#studentBalancePanel.show-lessons>:not(#lessonJournal){display:none!important}
#cabinetFloating:has(#lessonPane){width:min(460px,96vw)!important;max-width:96vw!important;padding:10px!important;box-sizing:border-box;max-height:94dvh;overflow:auto}
#lessonPane{font-size:14px;max-width:100%;color:inherit}
#lessonPane input,#lessonPane select{max-width:100%;box-sizing:border-box;width:100%;padding:8px;border:1px solid var(--line);background:var(--panel);border-radius:10px;color:inherit;font-size:16px}
#lessonPane button{cursor:pointer;min-height:40px;padding:4px 8px}
#lessonPane :focus-visible{outline:2px solid var(--accent-dark);outline-offset:1px}
#lessonStats{display:grid;grid-template-columns:1.22fr 1fr 1fr;gap:3px;margin:9px 0;text-align:center}
#lessonStats>*{border-radius:10px;background:var(--panel-strong);padding:8px 1px;display:flex;align-items:center;justify-content:space-between;flex-direction:column;font-size:clamp(11px,3vw,14px)}
#lessonStats b{font-size:24px;line-height:39px}
#lessonStats .lessonTotal{display:flex;width:100%;gap:3px;align-items:center}
#lessonStats input{min-width:0;flex:1;text-align:center;padding:8px 1px;appearance:textfield}
#lessonStats input::-webkit-inner-spin-button{appearance:none}
#lessonStats #addLessons{min-width:40px;padding:0;font-size:24px;line-height:1}
#lessonPurchase{padding:10px;background:var(--panel-strong);border-radius:12px;margin:8px 0}
#lessonPurchase input{margin:6px 0}
#lessonPreview{display:block;font-weight:600;margin-bottom:8px}
#lessonGrid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center;margin:9px 0}
#lessonGrid span{font-size:12px;padding:4px 0}
#lessonGrid button{height:44px;min-width:0;background:var(--panel);color:inherit;border:1px solid var(--line);border-radius:9px;padding:0;font-size:15px}
#lessonGrid [aria-pressed=true]{background:#246553;color:white;font-weight:bold}
#lessonGrid [aria-pressed=true]::after{content:'✓';display:block}
#lessonPane .row-between{display:flex;justify-content:space-between;align-items:center}
#lessonPane [hidden]{display:none!important}
`;
document.head.append(css);
async function download(data){
  const sheet=[];
  sheet.push(['Месяц','Абонемент · уроков','Проведено','Осталось','Даты']);
  for(const r of [...data.months].sort((a,b)=>a.ym.localeCompare(b.ym))){
    const dates=[...new Set(r.dates)].sort();
    sheet.push([r.ym,r.subscription,dates.length,journalLessonsRemaining(data.months,r.ym),dates.join(', ')]);
  }

  const a=document.createElement('a');
  a.href=URL.createObjectURL(workbook(sheet));
  a.download='Уроки.xlsx'; a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function draw(data,previous,focus){
  panel.inert=false;
  const row=data.months.find(m=>m.ym===ym) || {ym,subscription:null,dates:[]};
  const days=new Set(row.dates);
  const [y,m]=ym.split('-').map(Number);
  const first=new Date(y,m-1,1);
  panel.innerHTML=`<section id="lessonPane">
    <select aria-label="Ученик"></select>
    <form id="lessonForm">
    <div id="lessonStats">
    <div><label for="lessonTotal">Абонемент · уроков</label><div class="lessonTotal"><input id="lessonTotal" aria-label="Абонемент · уроков" type="number" min="0" max="9999" inputmode="numeric" required>
    <button class="btn" type="button" id="addLessons" aria-label="Добавить купленные уроки" aria-controls="lessonPurchase" aria-expanded="false">+</button></div></div>
    <div>Проведено<b id="used">${days.size}</b></div>
    <div>Осталось<b aria-live="polite" id="left">${journalLessonsRemaining(data.months,ym)??'—'}</b></div>
    </div>
    <div hidden id="saveBar">Всего куплено за месяц <button class="btn">Сохранить</button> <button class="btn ghost" type="reset">Отмена</button></div>
    </form>
    <form id="lessonPurchase" hidden>
      <label>Сколько уроков куплено?<input type="number" inputmode="numeric" enterkeyhint="done" min="1" step="1" required></label>
      <output id="lessonPreview" aria-live="polite"></output>
      <button class="btn" type="submit" disabled>Добавить</button>
      <button class="btn ghost" type="reset">Отмена</button>
    </form>
    <div class="row-between"><button class="btn secondary" id="backMonth" aria-label="Предыдущий месяц">‹</button>
    <strong>${first.toLocaleDateString('ru',{month:'long',year:'numeric'})}</strong>
    <button class="btn secondary" id="forwardMonth" aria-label="Следующий месяц">›</button></div>
    <div id="lessonGrid">${'ПН ВТ СР ЧТ ПТ СБ ВС'.split(' ').map(d=>'<span>'+d+'</span>').join('')}</div>
    <div class="row-between"><button class="btn secondary" id="excel">Скачать Excel</button><button class="btn ghost" id="connections">Подключения</button></div>
    </section>`;
  roster.forEach((r,i)=>q('select').add(new Option(r.displayName||journalDisplayName(r)||"Ученик "+(i+1),i,false,i===selected)));
  q('select').onchange=e=>{selected=Number(e.target.value);sync();};
  q('#connections').onclick=manage;
  q('#excel').onclick=()=>download(data);
  for(const step of [-1,1]){
    const button=q(step===1?'#forwardMonth':'#backMonth');
    button.disabled=ym===(step===1?'2027-12':'2026-10');
    button.onclick=()=>{
      ym=new Date(Date.UTC(y,m-1+step,1)).toISOString().slice(0,7);
      draw(data,previous,'#'+button.id);
    };
  }
  function save(next,focus){
    if(panel.inert)return;
    if(!previous.rev&&!confirm('Перевести этого ученика в Планнер? Даты и остаток будут обновляться здесь. Личная ссылка останется прежней. Изменения в старом журнале больше не будут учитываться.'))return;
    sync({data:{...data,months:[...data.months.filter(r=>r.ym!==ym),next]},previous,focus});
  }
  const form=q('form'), input=q('input');
  input.value=row.subscription??'';
  const plus=q('#addLessons'), purchase=q('#lessonPurchase'), quantity=q('#lessonPurchase input');
  const bought=row.subscription??0;
  const balance=journalLessonsRemaining(data.months,ym)??0;
  quantity.max=String(9999-bought);
  function lockContext(){
    plus.disabled=true;
    q('#lessonGrid').inert=true;
    panel.querySelectorAll('.row-between button,select').forEach(b=>b.disabled=true);
  }
  form.oninput=()=>{
    lockContext();
    q('#saveBar').hidden=false;
  };
  form.onreset=()=>draw(data,previous,'#lessonTotal');
  plus.onclick=()=>{
    lockContext();
    input.disabled=true;
    purchase.hidden=false;
    plus.setAttribute('aria-expanded','true');
    quantity.focus();
  };
  quantity.oninput=()=>{
    const valid=quantity.validity.valid;
    q('#lessonPurchase [type=submit]').disabled=!valid;
    q('#lessonPreview').textContent=valid
      ? 'Куплено за месяц: '+(bought+quantity.valueAsNumber)+' · Останется: '+(balance+quantity.valueAsNumber)
      : quantity.value ? 'Введите целое число от 1 до '+quantity.max : '';
  };
  purchase.onreset=()=>draw(data,previous,'#addLessons');
  purchase.onsubmit=e=>{
    e.preventDefault();
    if(purchase.hidden||!quantity.validity.valid)return;
    save({...row,subscription:bought+quantity.valueAsNumber},'#addLessons');
  };
  if(bought>=9999)plus.disabled=true;
  form.onsubmit=e=>{e.preventDefault();save({...row,subscription:input.valueAsNumber},'input');};
  for(let d=1;d<=new Date(y,m,0).getDate();d++){
    const date=ym+'-'+String(d).padStart(2,'0');
    const b=document.createElement('button');
    if(d===1)b.style.gridColumnStart=(first.getDay()+6)%7+1;
    b.textContent=d;
    b.setAttribute('aria-label',date);
    b.setAttribute('aria-pressed',String(days.has(date)));
    b.onclick=()=>{
      const next=new Set(days);
      if(next.has(date))next.delete(date);else next.add(date);
      save({...row,dates:[...next].sort()},'[aria-label="'+date+'"]');
    };
    q('#lessonGrid').append(b);
  }
  if(focus)queueMicrotask(()=>q(focus)?.focus({preventScroll:true}));
}

})();
