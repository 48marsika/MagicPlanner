/* Magic Planner build: 79 */
const KEY='yuliaPlannerV3';
const OLDKEY='yuliaPlannerV2';
const days=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
const monthNames=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];

function monthlyDates(startY,startM,endY,endM){
  const arr=[]; let y=startY,m=startM;
  while(y<endY || (y===endY && m<=endM)){
    arr.push({y,m,label:`01.${String(m+1).padStart(2,'0')}.${y}`});
    m++; if(m>11){m=0;y++}
  }
  return arr;
}
const bodyDates=monthlyDates(2026,8,2027,11);

const defaults={
  notebookAdditions:null,
  settings:{theme:'halloween',appearance:'emerald',device:'auto',title:'Мой волшебный планер',quote:'Большие перемены складываются из маленьких шагов ✦',opacity:93,customBg:''},
  week:Object.fromEntries(days.map(d=>[d,Array.from({length:5},()=>({text:'',done:false}))])),
  habits:[{name:'Чтение',checks:{}},{name:'Английский',checks:{}},{name:'Испанский',checks:{}}],
  yearGoals:[],
  monthGoals:{},
  monthlyGoalChoices:{},
  monthlyPlans:{},
  molvaCards:[],
  lipchankaCards:[],
  peresvetCards:[],
  peresvetBoardName:"Пересвет",
  weekStart:null,
  weekHistory:[],
  scheduledWeekTasks:[],
  inbox:[],
  recurringTasks:[],
  mandatoryMonths:{},
  expenseBudgets:{},
  expenseCategories:null,
  utilityMonths:{},
  utilityObjects:[],
  creditTracker:{initialCents:null,payments:[]},
  cabinetLayout:{order:[],hidden:[]},
  salaryMonths:{},
  salaryPaymentHelper:{},
  salaryHelperCustom:{},
  salaryHelperWindowEdits:{},
  salaryHelperItemEdits:{},
  salaryHelperBalances:{},
  houseplants:null,
  savings52:{active:null,history:[],pots:[],activeId:null},
  ofzYears:{},
  treasury:{
    selectedYear:2026,selectedMonth:8,
    months:{},
    payments:[
      {name:'Налоги',checks:{}},{name:'НПФ',checks:{}},{name:'Коммунальные услуги',checks:{}},{name:'Подписки',checks:{}}
    ],
    funds:[
      {name:'Финансовая подушка',goal:'Спокойствие и резерв',current:0,target:500000,image:''},
      {name:'Авто',goal:'Моя машина',current:0,target:1500000,image:''}
    ],
    transactions:[]
  },
  body:{notes:'',rows:Object.fromEntries(bodyDates.map(d=>[d.label,{weight:'',chest:'',waist:'',belly:'',hips:''}]))}
};

let applyingIncomingState=false;
let state=loadState();

function clone(x){return JSON.parse(JSON.stringify(x))}
function deepMerge(def,saved){
  if(Array.isArray(def)) return Array.isArray(saved)?saved:clone(def);
  if(def && typeof def==='object'){
    const out={...clone(def),...(saved||{})};
    Object.keys(def).forEach(k=>{ if(saved && k in saved) out[k]=deepMerge(def[k],saved[k]) });
    return out;
  }
  return saved===undefined?def:saved;
}
function migrateOld(old){
  const n=clone(defaults);
  if(old.settings)n.settings=deepMerge(n.settings,old.settings);
  if(old.week)n.week=old.week;
  if(old.habits)n.habits=old.habits.map(h=>({name:h.name||'Привычка',checks:h.checks||{}}));
  if(old.yearGoals)n.yearGoals=old.yearGoals;
  if(old.monthGoals)n.monthGoals=old.monthGoals;
  if(old.payments)n.treasury.payments=old.payments.map(p=>({name:p.name||'Платёж',checks:Object.fromEntries((p.months||[]).map((v,i)=>[`2026-${i}`,!!v]))}));
  if(old.funds)n.treasury.funds=old.funds.map(f=>({name:f.name||'Копилка',goal:'',current:f.current||0,target:f.target||0,image:''}));
  if(old.transactions)n.treasury.transactions=old.transactions;
  if(old.body){
    n.body.notes=old.body.notes||'';
    if(old.body.rows)n.body.rows={...n.body.rows,...old.body.rows};
  }
  return n;
}
function loadState(){
  if(window.MagicPlannerPersistence)return deepMerge(defaults,window.MagicPlannerPersistence.load(defaults,migrateOld));
  try{
    const v3=localStorage.getItem(KEY);
    if(v3)return deepMerge(defaults,JSON.parse(v3));
    const v2=localStorage.getItem(OLDKEY);
    if(v2)return migrateOld(JSON.parse(v2));
  }catch(e){}
  return clone(defaults);
}
function save(){
  if(applyingIncomingState)return true;
  if(window.MagicPlannerPersistence)return window.MagicPlannerPersistence.persist(state);
  try{localStorage.setItem(KEY,JSON.stringify(state))}catch(error){alert('Не удалось сохранить данные на устройстве. Скачай резервную копию перед закрытием.');return false;}
  if(window.MagicPlannerCloud && typeof window.MagicPlannerCloud.queueSave==='function'){
    window.MagicPlannerCloud.queueSave(state);
  }
}
function esc(s=''){return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
function toast(t='Сохранено'){const e=document.getElementById('toast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),1200)}
function money(n){return new Intl.NumberFormat('ru-RU').format(Math.round(Number(n)||0))+' ₽'}
function monthKey(y,m){return `${y}-${String(m+1).padStart(2,'0')}`}
function ensureTreasuryMonth(y,m){
  const k=monthKey(y,m);
  if(!state.treasury.months[k])state.treasury.months[k]={income:'',expense:'',balance:''};
  return state.treasury.months[k];
}

/* WEEK */

/* Monthly focus references annual goals by stable ID, independently for each month. */
function ensureGoalIds(){
  const used=new Set();
  let changed=false;
  state.yearGoals.forEach((goal,index)=>{
    if(goal.id===undefined || goal.id===null || goal.id==='' || goal.id===false || used.has(goal.id)){
      let id='legacy-goal-'+index;
      while(used.has(id))id+='-copy';
      goal.id=id;changed=true;
    }
    used.add(goal.id);
  });
  if(changed)save();
}
function monthlyFocusPeriod(){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit'}).formatToParts(new Date());
  const year=parts.find(p=>p.type==='year').value;
  const month=parts.find(p=>p.type==='month').value;
  return {key:year+'-'+month,label:monthNames[Number(month)-1]+' '+year};
}
let displayedFocusMonth='';

/* Salary allocation checklist; isolated from actual expenses to prevent double counting. */
const salaryHelperGroups=[
{id:'skyeng-1',name:'SkyEng 1',items:[
{id:'food-me',name:'Еда мне',amount:7000},
{id:'food-cats',name:'Еда котам',amount:7000},
{id:'green-dot',name:'Зеленая Точка',amount:1000},
{id:'mts',name:'МТС',amount:1000},
{id:'tax',name:'Налог',amount:8000},
{id:'ll',name:'LL',amount:1000},
{id:'vpn',name:'VPN',amount:1000}
]},
{id:'skyeng-2',name:'SkyEng 2',items:[
{id:'food-me',name:'Еда мне',amount:7000},
{id:'food-cats',name:'Еда котам',amount:7000},
{id:'codex',name:'Кодекс',amount:9000}
]},
{id:'students-sber',name:'Ученики — в Сбер ЧП',items:[
{id:'first',name:'Первый',amount:7000},
{id:'second',name:'Вторая',amount:7000},
{id:'third',name:'Третья',amount:4000},
{id:'fourth',name:'Четвёртая',amount:4000}
]}];
function helperGroupItems(group){
  return [...group.items,...(state.salaryHelperCustom?.[group.id]||[])]
    .map(item=>({...item,...state.salaryHelperItemEdits?.[helperPaymentKey(group.id,item.id)]}))
    .filter(item=>!item.deleted);
}
function addHelperItem(groupId,name,amount){
  name=name.trim();
  const cents=budgetParseCents(amount);
  if(!name||!cents||!salaryHelperGroups.some(group=>group.id===groupId))return false;
  state.salaryHelperCustom??={};
  (state.salaryHelperCustom[groupId]??=[]).push({id:crypto.randomUUID(),name,amount:cents/100});
  save();
  return true;
}
function helperBalanceCents(raw){
  const value=raw.trim().replace(/^−/,'-');
  const negative=value.startsWith('-');
  const cents=budgetParseCents(negative?value.slice(1):value);
  return cents===null?null:(negative?-cents:cents);
}
let helperPaymentPeriod=monthlyFocusPeriod().key;
let helperPaymentCalendar=helperPaymentPeriod;
function helperPaymentKey(group,item){return group+':'+item}
function helperPaymentRecord(month){
  return state.salaryPaymentHelper?.[month]||{};
}
function setHelperPayment(month,groupId,itemId,checked,date){
  const group=salaryHelperGroups.find(group=>group.id===groupId);
  if(!group||!helperGroupItems(group).some(item=>item.id===itemId)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return false;
  const paidDate=checked?(date||localPlannerDate()):'';
  if(checked){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(paidDate))return false;
    const parsed=new Date(paidDate+'T12:00:00Z');
    if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==paidDate)return false;
  }
  if(!state.salaryPaymentHelper||typeof state.salaryPaymentHelper!=='object')state.salaryPaymentHelper={};
  if(!state.salaryPaymentHelper[month])state.salaryPaymentHelper[month]={};
  state.salaryPaymentHelper[month][helperPaymentKey(groupId,itemId)]={checked:!!checked,paidDate};
  return true;
}

function helperEditor(name,amount,label,onSave,onDelete){
  const details=document.createElement('details');
  details.className='helper-edit';
  const summary=document.createElement('summary');
  summary.textContent='Изменить '+label;
  details.appendChild(summary);
  const form=document.createElement('form');
  form.className='helper-add-item';
  const nameInput=document.createElement('input');
  nameInput.required=true;
  nameInput.maxLength=100;
  nameInput.value=name;
  nameInput.setAttribute('aria-label','Название');
  form.appendChild(nameInput);
  const amountInput=document.createElement('input');
  if(amount!==null){
    amountInput.inputMode='decimal';
    amountInput.required=true;
    amountInput.maxLength=24;
    amountInput.value=String(amount).replace('.',',');
    amountInput.setAttribute('aria-label','Сумма, ₽');
    form.appendChild(amountInput);
  }
  const actions=document.createElement('div');
  actions.className='helper-edit-actions';
  const apply=document.createElement('button');
  apply.type='submit';
  apply.className='btn secondary';
  apply.textContent='Сохранить';
  const remove=document.createElement('button');
  remove.type='button';
  remove.className='btn ghost';
  remove.textContent='Удалить '+label;
  remove.onclick=()=>{
    if(!confirm('Удалить '+label+' «'+name+'» из помощника во всех месяцах?'))return;
    onDelete();
    save();
    renderSalaryPaymentHelper();
  };
  actions.append(apply,remove);
  const status=document.createElement('span');
  status.className='small';
  status.setAttribute('role','status');
  form.append(actions,status);
  form.onsubmit=event=>{
    event.preventDefault();
    const nextName=nameInput.value.trim();
    const cents=amount===null?null:budgetParseCents(amountInput.value);
    if(!nextName||(amount!==null&&!cents)){
      status.textContent='Укажи название'+(amount===null?'':' и сумму больше нуля');
      return;
    }
    onSave(nextName,cents===null?null:cents/100);
    save();
    renderSalaryPaymentHelper();
  };
  details.appendChild(form);
  return details;
}

function renderSalaryPaymentHelper(){
  const now=monthlyFocusPeriod().key;
  if(now!==helperPaymentCalendar){if(helperPaymentPeriod===helperPaymentCalendar)helperPaymentPeriod=now;helperPaymentCalendar=now}
  const balance=document.getElementById('helperBalance');
  balance.value=state.salaryHelperBalances?.[helperPaymentPeriod]??'';
  balance.dataset.month=helperPaymentPeriod;
  document.getElementById('helperBalanceStatus').textContent='';
  document.getElementById('helperMonthTitle').textContent=mandatoryMonthTitle(helperPaymentPeriod);
  document.getElementById('helperToday').disabled=helperPaymentPeriod===now;
  const columns=document.getElementById('helperPaymentColumns');columns.replaceChildren();
  const record=helperPaymentRecord(helperPaymentPeriod);
  const groups=salaryHelperGroups
    .map(group=>({...group,...state.salaryHelperWindowEdits?.[group.id]}))
    .filter(group=>!group.deleted);
  columns.classList.toggle('helper-short-layout',groups.length<3);
  if(!groups.length)columns.textContent='Все окна удалены.';
  groups.forEach(group=>{
    const items=helperGroupItems(group);
    const column=document.createElement('div');column.className='helper-payment-column helper-'+group.id;
    const heading=document.createElement('h4');heading.textContent=group.name;column.appendChild(heading);
    column.appendChild(helperEditor(group.name,null,'окно',name=>{
      (state.salaryHelperWindowEdits??={})[group.id]={name};
    },()=>{
      (state.salaryHelperWindowEdits??={})[group.id]={deleted:true};
    }));
    const count=items.filter(item=>record[helperPaymentKey(group.id,item.id)]?.checked).length;
    const info=document.createElement('p');info.className='small';
    info.textContent='Отмечено '+count+' из '+items.length+' · суммы '+budgetMoney(items.reduce((sum,item)=>sum+Math.round((item.amount||0)*100),0));
    column.appendChild(info);
    items.forEach(item=>{
      const mark=record[helperPaymentKey(group.id,item.id)]||{},row=document.createElement('div');row.className='helper-payment-row';
      const label=document.createElement('label'),checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=!!mark.checked;
      const text=document.createElement('span');text.textContent=item.name;
      label.append(checkbox,text);row.appendChild(label);
      if(item.amount!==null){const amount=document.createElement('strong');amount.className='helper-payment-amount';amount.textContent=budgetMoney(Math.round(item.amount*100));row.appendChild(amount)}
      const dateLabel=document.createElement('label');dateLabel.className='helper-payment-date';
      const dateText=document.createElement('span');dateText.textContent='Дата';
      const date=document.createElement('input');date.type='date';date.value=mark.paidDate||'';date.disabled=!mark.checked;date.setAttribute('aria-label','Дата: '+group.name+' — '+item.name);
      dateLabel.append(dateText,date);row.appendChild(dateLabel);
      checkbox.onchange=()=>{
        if(setHelperPayment(helperPaymentPeriod,group.id,item.id,checkbox.checked)){save();renderSalaryPaymentHelper()}
      };
      date.onchange=()=>{
        if(!setHelperPayment(helperPaymentPeriod,group.id,item.id,true,date.value)){date.value=helperPaymentRecord(helperPaymentPeriod)[helperPaymentKey(group.id,item.id)]?.paidDate||'';toast('Укажи корректную дату');return;}
        save();
      };
      const key=helperPaymentKey(group.id,item.id);
      row.appendChild(helperEditor(item.name,item.amount,'пункт',(name,amount)=>{
        (state.salaryHelperItemEdits??={})[key]={name,amount};
      },()=>{
        (state.salaryHelperItemEdits??={})[key]={deleted:true};
      }));
      if(mark.checked)row.classList.add('helper-payment-done');
      column.appendChild(row);
    });
    const form=document.createElement('form');form.className='helper-add-item';
    form.innerHTML='<input type="text" maxlength="100" required placeholder="Название пункта" aria-label="Название нового пункта"><input type="text" inputmode="decimal" maxlength="24" required placeholder="Сумма, ₽" aria-label="Сумма нового пункта"><button class="btn secondary" type="submit">+ Пункт</button>';
    form.onsubmit=event=>{
      event.preventDefault();
      if(!addHelperItem(group.id,form.elements[0].value,form.elements[1].value)){toast('Укажи название и сумму больше нуля');return;}
      renderSalaryPaymentHelper();
    };
    column.appendChild(form);
    columns.appendChild(column);
  });
}
document.getElementById('helperBalance').oninput=event=>{
  const input=event.target,raw=input.value.trim(),cents=helperBalanceCents(raw);
  const status=document.getElementById('helperBalanceStatus');
  if(raw&&cents===null){status.textContent='Укажи сумму с точностью до копейки';return;}
  status.textContent='';
  state.salaryHelperBalances??={};
  if(raw)state.salaryHelperBalances[input.dataset.month]=String(cents/100).replace('.',',');
  else delete state.salaryHelperBalances[input.dataset.month];
  save();
};
document.getElementById('helperPrev').onclick=()=>{helperPaymentPeriod=shiftMandatoryMonth(helperPaymentPeriod,-1);renderSalaryPaymentHelper()};
document.getElementById('helperNext').onclick=()=>{helperPaymentPeriod=shiftMandatoryMonth(helperPaymentPeriod,1);renderSalaryPaymentHelper()};
document.getElementById('helperToday').onclick=()=>{helperPaymentPeriod=monthlyFocusPeriod().key;renderSalaryPaymentHelper()};

function renderMonthlyFocus(){
  renderSalaryPaymentHelper();
  ensureGoalIds();
  if(!state.monthlyGoalChoices || typeof state.monthlyGoalChoices!=='object')state.monthlyGoalChoices={};
  const period=monthlyFocusPeriod();
  displayedFocusMonth=period.key;
  document.getElementById('monthlyGoalPeriod').textContent=period.label;
  const stored=state.monthlyGoalChoices[period.key];
  const selected=(Array.isArray(stored)?stored:[]).slice(0,3);
  const goals=state.yearGoals;
  const first=document.getElementById('monthlyGoalFirst'),second=document.getElementById('monthlyGoalSecond');
  const third=document.getElementById('monthlyGoalThird');
  [first,second,third].forEach((select,slot)=>{
    const others=selected.filter((id,index)=>index!==slot);
    select.innerHTML='<option value="">— Не выбрано —</option>'+goals.map(goal=>
      '<option value="'+esc(goal.id)+'"'+(others.includes(goal.id)?' disabled':'')+'>'+
      esc(goal.text.trim()||'Цель без названия')+(Number(goal.progress)>=100?' ✓':'')+'</option>'
    ).join('');
    select.value=goals.some(goal=>goal.id===selected[slot])?selected[slot]:'';
    select.disabled=!goals.length;
  });
  document.getElementById('monthlyGoalHint').textContent=goals.length?
    'Выбор сохраняется отдельно для каждого месяца. ✓ — выполненная цель.':
    'Добавь первую цель в поле выше — она появится здесь и во вкладке «Цели».';
  refreshTaskGoalSelectors();
}

function addMonthlyFocusGoal(text){
  const value=String(text||'').trim();
  if(!value)return {ok:false,reason:'empty'};
  ensureGoalIds();
  if(!state.monthlyGoalChoices||typeof state.monthlyGoalChoices!=='object')state.monthlyGoalChoices={};
  const key=monthlyFocusPeriod().key,stored=state.monthlyGoalChoices[key];
  const selected=Array.from({length:3},(_,i)=>Array.isArray(stored)?stored[i]||'':'');
  const slot=selected.findIndex(id=>!id||!state.yearGoals.some(goal=>goal.id===id));
  if(slot<0)return {ok:false,reason:'full'};
  const existing=state.yearGoals.find(goal=>String(goal.text||'').trim().toLocaleLowerCase('ru-RU')===value.toLocaleLowerCase('ru-RU'));
  if(existing&&selected.includes(existing.id))return {ok:false,reason:'duplicate'};
  const goal=existing||{id:crypto.randomUUID(),text:value,progress:0};
  if(!existing)state.yearGoals.push(goal);
  selected[slot]=goal.id;
  state.monthlyGoalChoices[key]=selected;
  return {ok:true};
}
document.getElementById('monthlyGoalAddForm').onsubmit=e=>{
  e.preventDefault();
  const input=document.getElementById('monthlyGoalNewText');
  const result=addMonthlyFocusGoal(input.value);
  if(!result.ok){
    const messages={full:'Уже выбраны три цели. Освободи место, выбрав «Не выбрано» в одном из списков.',duplicate:'Эта цель уже выбрана на месяц.',empty:'Впиши название цели.'};
    document.getElementById('monthlyGoalHint').textContent=messages[result.reason];
    return;
  }
  save();input.value='';renderGoals();input.focus();toast('Цель добавлена на месяц');
};

function chooseMonthlyFocus(slot,value){
  if(!Number.isInteger(slot)||slot<0||slot>2)return;
  const period=monthlyFocusPeriod();
  const stored=state.monthlyGoalChoices[period.key];
  const selected=(Array.isArray(stored)?stored:[]).slice(0,3);
  if(value && (!state.yearGoals.some(goal=>goal.id===value)||selected.some((id,index)=>index!==slot&&id===value)))return;
  selected[slot]=value;
  state.monthlyGoalChoices[period.key]=[selected[0]||'',selected[1]||'',selected[2]||''];
  save();
  renderMonthlyFocus();
}
document.getElementById('monthlyGoalFirst').onchange=e=>chooseMonthlyFocus(0,e.target.value);
document.getElementById('monthlyGoalSecond').onchange=e=>chooseMonthlyFocus(1,e.target.value);
document.getElementById('monthlyGoalThird').onchange=e=>chooseMonthlyFocus(2,e.target.value);
function refreshMonthlyFocus(){
  if(monthlyFocusPeriod().key!==displayedFocusMonth)renderMonthlyFocus();
}
setInterval(refreshMonthlyFocus,60000);
window.addEventListener('focus',refreshMonthlyFocus);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshMonthlyFocus()});


/* Dated weeks are archived before a new week is created. */
function localPlannerDate(){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
function shiftPlannerDate(key,amount){
  const d=new Date(key+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+amount);return d.toISOString().slice(0,10);
}
function mondayForDate(key){
  const day=new Date(key+'T12:00:00Z').getUTCDay();
  return shiftPlannerDate(key,-((day+6)%7));
}
function ensureWeekMetadata(){
  let changed=false;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(state.weekStart||'')){state.weekStart=mondayForDate(localPlannerDate());changed=true;}
  if(!Array.isArray(state.weekHistory)){state.weekHistory=[];changed=true;}
  if(changed)save();
}
function weekRangeLabel(start){
  const fmt=key=>new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}).format(new Date(key+'T12:00:00Z'));
  return fmt(start)+' — '+fmt(shiftPlannerDate(start,6));
}
function pendingWeekTasks(week){
  return days.flatMap(day=>(week[day]||[]).map((task,index)=>({day,index,task}))).filter(item=>!item.task.done&&String(item.task.text||'').trim());
}
function buildNextWeek(week,choices){
  const next=Object.fromEntries(days.map(day=>[day,[]]));
  for(const choice of choices){
    const task=(week[choice.day]||[])[choice.index];
    if(task&&!task.done&&String(task.text||'').trim()&&days.includes(choice.target)){
      next[choice.target].push({...clone(task),done:false});
    }
  }
  days.forEach(day=>{while(next[day].length<5)next[day].push({text:'',done:false})});
  return next;
}
function nextWeekStart(){
  const following=shiftPlannerDate(state.weekStart,7),current=mondayForDate(localPlannerDate());
  return following>current?following:current;
}
function renderWeekHistory(){
  const list=document.getElementById('weekHistoryList');list.replaceChildren();
  document.getElementById('weekHistoryCount').textContent='('+state.weekHistory.length+')';
  if(!state.weekHistory.length){list.textContent='Здесь появятся недели после нажатия «Новая неделя».';return;}
  state.weekHistory.slice().reverse().forEach(entry=>{
    const details=document.createElement('details');details.className='week-history-entry';
    const summary=document.createElement('summary');
    const tasks=days.flatMap(day=>entry.tasks[day]||[]).filter(t=>String(t.text||'').trim());
    summary.textContent=weekRangeLabel(entry.start)+' · выполнено '+tasks.filter(t=>t.done).length+' из '+tasks.length;
    details.appendChild(summary);
    days.forEach(day=>{
      const items=(entry.tasks[day]||[]).filter(t=>String(t.text||'').trim());if(!items.length)return;
      const title=document.createElement('h4');title.textContent=day;details.appendChild(title);
      const ul=document.createElement('ul');
      items.forEach(task=>{const li=document.createElement('li');li.textContent=(task.done?'✓ ':'○ ')+task.text+(task.goalId?' · ◎ '+taskGoalLabel(task):'');if(task.done)li.className='archived-done';ul.appendChild(li)});
      details.appendChild(ul);
    });
    if(!tasks.length){const p=document.createElement('p');p.textContent='В этой неделе не было записанных задач.';details.appendChild(p)}
    list.appendChild(details);
  });
}
let transferWeekStart=null;
function openNewWeek(){
  ensureWeekMetadata();transferWeekStart=state.weekStart;
  document.getElementById('newWeekDescription').textContent='Новая неделя: '+weekRangeLabel(nextWeekStart());
  const list=document.getElementById('weekTransferList');list.replaceChildren();
  const pending=pendingWeekTasks(state.week);
  if(!pending.length)list.textContent='Незавершённых задач нет. Можно начать с чистой недели.';
  pending.forEach(({day,index,task})=>{
    const row=document.createElement('div');row.className='week-transfer-row';row.dataset.day=day;row.dataset.index=index;
    const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=true;
    const span=document.createElement('span');span.textContent=task.text;label.append(check,span);
    const select=document.createElement('select');select.setAttribute('aria-label','День для задачи: '+task.text);
    days.forEach(d=>{const option=document.createElement('option');option.value=d;option.textContent=d;select.appendChild(option)});select.value=day;
    row.append(label,select);list.appendChild(row);
  });
  document.getElementById('newWeekDialog').showModal();
}
document.getElementById('transferAll').onclick=()=>document.querySelectorAll('#weekTransferList input[type=checkbox]').forEach(c=>c.checked=true);
document.getElementById('transferNone').onclick=()=>document.querySelectorAll('#weekTransferList input[type=checkbox]').forEach(c=>c.checked=false);
document.getElementById('confirmNewWeek').onclick=()=>{
  if(state.weekStart!==transferWeekStart){
    document.getElementById('newWeekDialog').close();toast('Неделя изменилась. Открой перенос заново.');return;
  }
  const choices=Array.from(document.querySelectorAll('.week-transfer-row')).filter(row=>row.querySelector('input').checked).map(row=>({day:row.dataset.day,index:Number(row.dataset.index),target:row.querySelector('select').value}));
  const next=buildNextWeek(state.week,choices),start=nextWeekStart();
  state.weekHistory.push({start:state.weekStart,archivedAt:new Date().toISOString(),tasks:clone(state.week)});
  undoStack.length=0;updateUndoBar();state.week=addRecurringToWeek(next,state.recurringTasks);state.weekStart=start;
  applyScheduledWeekTasks(start);
  save();document.getElementById('newWeekDialog').close();renderWeek();toast('Прошедшая неделя сохранена в истории');
};


/* Task links retain stable goal IDs; changing the monthly focus does not erase links. */
function taskGoalLabel(task){
  if(!task.goalId)return '';
  const goal=state.yearGoals.find(g=>g.id===task.goalId);
  return goal?(goal.text.trim()||'Цель без названия'):(task.goalTitle||'Удалённая цель');
}
function populateTaskGoalSelect(select,task){
  const stored=state.monthlyGoalChoices[monthlyFocusPeriod().key];
  const ids=Array.isArray(stored)?stored:[];
  const goals=state.yearGoals.filter(g=>ids.includes(g.id));
  select.replaceChildren();
  const none=document.createElement('option');none.value='';none.textContent='Без привязки к цели';select.appendChild(none);
  goals.forEach(goal=>{
    const option=document.createElement('option');option.value=goal.id;option.textContent=goal.text.trim()||'Цель без названия';select.appendChild(option);
  });
  if(task.goalId&&!goals.some(g=>g.id===task.goalId)){
    const option=document.createElement('option');option.value=task.goalId;option.textContent=taskGoalLabel(task)+' · вне целей месяца';select.appendChild(option);
  }
  select.value=task.goalId||'';
  select.title=task.goalId?'Цель: '+taskGoalLabel(task):'Выбери цель месяца в окошке сверху';
}
function makeTaskGoalSelect(task){
  const select=document.createElement('select');select.className='task-goal-select';select.setAttribute('aria-label','Связать задачу с целью месяца');
  select._plannerTask=task;
  populateTaskGoalSelect(select,task);
  select.onchange=()=>{
    task.goalId=select.value;
    task.goalTitle=state.yearGoals.find(g=>g.id===task.goalId)?.text||'';
    save();refreshTaskGoalSelectors();
  };
  return select;
}
function refreshTaskGoalSelectors(){
  document.querySelectorAll('.task-goal-select').forEach(select=>populateTaskGoalSelect(select,select._plannerTask));
}
function addInboxTask(text){
  const value=String(text||'').trim();if(!value)return false;
  if(!Array.isArray(state.inbox))state.inbox=[];
  state.inbox.push({id:crypto.randomUUID(),text:value,done:false});
  return true;
}
function moveInboxTask(id,day){
  if(!days.includes(day)||!Array.isArray(state.inbox))return false;
  const index=state.inbox.findIndex(task=>task.id===id);if(index<0)return false;
  const task=state.inbox[index];
  const target=state.week[day]||(state.week[day]=[]);
  const empty=target.findIndex(t=>!t.done&&!String(t.text||'').trim()&&!t.goalId);
  if(empty>=0)target[empty]={...task,done:false};else target.push({...task,done:false});
  state.inbox.splice(index,1);return true;
}
function renderInbox(){
  if(!Array.isArray(state.inbox))state.inbox=[];
  const list=document.getElementById('inboxList');list.replaceChildren();
  document.getElementById('inboxCount').textContent='('+state.inbox.length+')';
  if(!state.inbox.length){const p=document.createElement('p');p.className='small';p.textContent='Входящие пусты. Здесь можно собирать идеи и задачи без даты.';list.appendChild(p);return;}
  state.inbox.forEach(task=>{
    const row=document.createElement('div');row.className='inbox-row';
    const content=document.createElement('div');content.className='task-content';
    const input=document.createElement('input');input.className='text-input';input.value=task.text;input.setAttribute('aria-label','Текст записи во входящих');
    input.oninput=()=>{task.text=input.value;save()};
    content.append(input,makeTaskGoalSelect(task));
    const actions=document.createElement('div');actions.className='inbox-actions';
    const day=document.createElement('select');day.setAttribute('aria-label','День для переноса задачи');
    days.forEach(d=>{const option=document.createElement('option');option.value=d;option.textContent=d;day.appendChild(option)});
    const move=document.createElement('button');move.className='btn secondary';move.textContent='В неделю';
    move.onclick=()=>{if(moveInboxTask(task.id,day.value)){save();renderWeek();toast('Задача перенесена: '+day.value)}};
    const remove=document.createElement('button');remove.className='icon-btn';remove.textContent='×';remove.setAttribute('aria-label','Удалить запись');
    remove.onclick=()=>{const index=state.inbox.findIndex(t=>t.id===task.id);if(index>=0){deleteWithUndo(state.inbox,index,renderInbox,'Запись удалена')}};
    actions.append(day,move,remove);row.append(content,actions);list.appendChild(row);
  });
}
document.getElementById('inboxForm').onsubmit=e=>{
  e.preventDefault();const input=document.getElementById('inboxText');
  if(addInboxTask(input.value)){save();input.value='';renderInbox();input.focus()}
};


const undoStack=[];
function updateUndoBar(){
  document.getElementById('undoBar').hidden=!undoStack.length;
  document.getElementById('undoMessage').textContent=undoStack.at(-1)?.label||'';
}
function deleteWithUndo(list,index,render,label='Запись удалена'){
  if(index<0||index>=list.length)return;
  const [item]=list.splice(index,1);
  undoStack.push({label,restore:()=>{list.splice(Math.min(index,list.length),0,item);render()}});
  if(undoStack.length>20)undoStack.shift();
  save();render();updateUndoBar();
}
document.getElementById('undoDelete').onclick=()=>{const action=undoStack.pop();if(!action)return;const result=action.restore();if(result?.ok===false){undoStack.push(action);updateUndoBar();toast(result.message||'Не удалось отменить изменение');return;}save();updateUndoBar();toast('Удаление отменено')};
document.getElementById('dismissUndo').onclick=()=>{undoStack.length=0;updateUndoBar()};
function addRecurringToWeek(week,rules){
  (rules||[]).forEach(rule=>{
    (rule.days||[]).filter(day=>days.includes(day)).forEach(day=>{
      const list=week[day]||(week[day]=[]);
      if(list.some(task=>task.recurringId===rule.id))return;
      const task={text:rule.text,done:false,recurringId:rule.id};
      const blank=list.findIndex(t=>!t.done&&!String(t.text||'').trim()&&!t.goalId);
      if(blank>=0)list[blank]=task;else list.push(task);
    });
  });return week;
}
function createRecurringTask(text,selectedDays){
  const value=String(text||'').trim(),chosen=[...new Set(selectedDays)].filter(day=>days.includes(day));
  if(!value||!chosen.length)return false;
  if(!Array.isArray(state.recurringTasks))state.recurringTasks=[];
  const rule={id:crypto.randomUUID(),text:value,days:chosen};
  state.recurringTasks.push(rule);addRecurringToWeek(state.week,[rule]);return true;
}
function renderRecurringTasks(){
  if(!Array.isArray(state.recurringTasks))state.recurringTasks=[];
  const list=document.getElementById('recurringList');list.replaceChildren();
  if(!state.recurringTasks.length){list.textContent='Повторений пока нет.';return;}
  state.recurringTasks.forEach((rule,index)=>{
    const row=document.createElement('div');row.className='recurring-row';
    const text=document.createElement('div');text.textContent=rule.text;
    const note=document.createElement('div');note.className='small';note.textContent=rule.days.join(', ');text.appendChild(note);
    const remove=document.createElement('button');remove.className='icon-btn';remove.textContent='×';remove.setAttribute('aria-label','Удалить повторение: '+rule.text);
    remove.onclick=()=>deleteWithUndo(state.recurringTasks,index,renderRecurringTasks,'Повторение удалено');
    row.append(text,remove);list.appendChild(row);
  });
}
days.forEach((day,index)=>{
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=day;input.checked=index===0;
  label.append(input,document.createTextNode(day));document.getElementById('recurringDays').appendChild(label);
});
document.getElementById('recurringForm').onsubmit=e=>{
  e.preventDefault();const input=document.getElementById('recurringText');
  const selected=Array.from(document.querySelectorAll('#recurringDays input:checked')).map(i=>i.value);
  if(!selected.length){toast('Выбери хотя бы один день');return;}
  if(createRecurringTask(input.value,selected)){save();input.value='';renderWeek();toast('Повторение добавлено в текущую и будущие недели')}
};


let lastTodayPanelDate='',todayDraftIndex=null;
function todayWeekContext(date=localPlannerDate()){
  const weekday=(new Date(date+'T12:00:00Z').getUTCDay()+6)%7;
  const monday=mondayForDate(date);
  return {date,day:days[weekday],monday,isCurrent:state.weekStart===monday,isPast:state.weekStart<monday};
}
function updateTodayCount(){
  const info=todayWeekContext(),tasks=info.isCurrent?(state.week[info.day]||[]).filter(task=>String(task.text||'').trim()):[];
  document.getElementById('todayTaskCount').textContent=info.isCurrent?'Выполнено '+tasks.filter(task=>task.done).length+' из '+tasks.length:'';
}
function syncWeekTaskViews(day,index,task){
  document.querySelectorAll('[data-week-task]').forEach(row=>{
    if(row.dataset.day!==day||Number(row.dataset.index)!==index)return;
    const check=row.querySelector('input[type=checkbox]'),text=row.querySelector('.week-task-text');
    if(check)check.checked=!!task.done;
    if(text&&text.value!==task.text)text.value=task.text;
    row.querySelector('.week-move-button').hidden=!String(task.text||'').trim();
  });
  updateTodayCount();
}
let weekMoveSource = null;
let draggedWeekTask = null;
const weekMoveDayLabel = new Intl.DateTimeFormat('ru-RU', {timeZone:'UTC', weekday:'long', day:'numeric', month:'long'});
const weekMoveDialog = () => document.getElementById('weekMoveDialog');

function appendMovedTask(target, task) {
  const list = state.week[target];
  const empty = list.findIndex(item => !item.done && !String(item.text || '').trim() && !item.goalId && !item.recurringId);
  if (empty < 0) list.push(task);
  else list[empty] = task;
}

function applyScheduledWeekTasks(start) {
  const upcoming = [];
  for (const entry of state.scheduledWeekTasks) {
    if (mondayForDate(entry.date) > start) upcoming.push(entry);
    else appendMovedTask(todayWeekContext(entry.date).day, entry.task);
  }
  state.scheduledWeekTasks = upcoming;
}

function renderScheduledWeekTasks() {
  const count = state.scheduledWeekTasks.length;
  document.getElementById('scheduledWeekPanel').hidden = !count;
  document.getElementById('scheduledWeekCount').textContent = '(' + count + ')';
  const list = document.getElementById('scheduledWeekList');
  list.replaceChildren(...state.scheduledWeekTasks.map(({date,task}) => {
    const item = document.createElement('li');
    item.textContent = weekMoveDayLabel.format(new Date(date + 'T12:00Z')) + ' · ' + task.text;
    return item;
  }));
}

function moveWeekTask(source, date) {
  if (!source || state.weekStart !== source.start) return false;
  const list = state.week[source.day];
  const index = list.indexOf(source.task);
  if (index < 0 || !String(source.task.text || '').trim()) return false;
  const target = todayWeekContext(date);
  const next = shiftPlannerDate(source.start, 7);
  if (target.monday === source.start && target.day !== source.day) appendMovedTask(target.day, source.task);
  else if (target.monday === next) state.scheduledWeekTasks.push({date, task:source.task});
  else return false;
  list.splice(index, 1);
  todayDraftIndex = null;
  save();
  renderWeek();
  if (document.body.dataset.view === 'cabinet') {
    renderCabinetFocus();
    document.querySelector('#cabinetToday [data-cabinet-move]')?.focus({preventScroll:true});
  } else {
    document.querySelector('.day-card[data-week-day="'+target.day+'"] input')?.focus({preventScroll:true});
  }
  toast('Перенесено: ' + weekMoveDayLabel.format(new Date(date + 'T12:00Z')));
  return true;
}

function openWeekMove(day, task) {
  if (!String(task?.text || '').trim()) return;
  weekMoveSource = {day, task, start:state.weekStart};
  const sourceDate = shiftPlannerDate(state.weekStart, days.indexOf(day));
  const nextWeek = shiftPlannerDate(state.weekStart, 7);
  const options = days.map((_, i) => shiftPlannerDate(state.weekStart, i))
    .filter(date => date !== sourceDate);
  options.push(nextWeek);
  const select = document.getElementById('weekMoveDate');
  select.replaceChildren(...options.map(date => {
    const label = weekMoveDayLabel.format(new Date(date + 'T12:00Z'));
    return new Option(label + (date === nextWeek ? ' · следующая неделя' : ''), date);
  }));
  select.value = options.find(date => date > sourceDate && todayWeekContext(date).day !== days[6]) || options[0];
  document.getElementById('weekMoveName').textContent = task.text;
  select.onchange = () => {
    document.getElementById('weekMoveHint').textContent = select.value === nextWeek
      ? 'Задача появится в понедельник после начала новой недели.'
      : '';
  };
  select.onchange();
  weekMoveDialog().showModal();
  select.focus();
}

function weekMoveButton(day, task, fromToday) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-btn week-move-button';
  button.textContent = '↔';
  button.title = 'Перенести задачу';
  button.setAttribute('aria-label', 'Перенести задачу');
  button.hidden = !String(task.text || '').trim();
  button.onclick = () => openWeekMove(day, task);
  if (!fromToday) {
    button.draggable = true;
    button.ondragstart = event => {
      draggedWeekTask = {day, task, start:state.weekStart};
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', 'Magic Planner');
    };
    button.ondragend = () => {
      draggedWeekTask = null;
      document.querySelector('.week-drop-target')?.classList.remove('week-drop-target');
    };
  }
  return button;
}

function bindWeekDropTarget(card, day) {
  card.dataset.weekDay = day;
  card.ondragover = event => {
    if (!draggedWeekTask || draggedWeekTask.day === day) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    document.querySelector('.week-drop-target')?.classList.remove('week-drop-target');
    card.classList.add('week-drop-target');
  };
  card.ondragleave = event => {
    if (!card.contains(event.relatedTarget)) card.classList.remove('week-drop-target');
  };
  card.ondrop = event => {
    if (!draggedWeekTask) return;
    event.preventDefault();
    card.classList.remove('week-drop-target');
    const source = draggedWeekTask;
    draggedWeekTask = null;
    moveWeekTask(source, shiftPlannerDate(state.weekStart, days.indexOf(day)));
  };
}

document.getElementById('weekMoveClose').onclick = () => weekMoveDialog().close();
document.getElementById('weekMoveForm').onsubmit = event => {
  event.preventDefault();
  const date = document.getElementById('weekMoveDate').value;
  weekMoveDialog().close();
  if (!moveWeekTask(weekMoveSource, date)) toast('Открой задачу заново: недельный план изменился');
};

function makeWeekTaskRow(day,index,task,fromToday=false){
  const row=document.createElement('div');row.className='task-row';row.setAttribute('data-week-task','');row.dataset.day=day;row.dataset.index=String(index);
  const check=document.createElement('input');check.type='checkbox';check.className='check';check.checked=!!task.done;check.setAttribute('aria-label','Выполнено: '+(task.text||'задача'));
  const content=document.createElement('div');content.className='task-content';
  const text=document.createElement('input');text.type='text';text.className='text-input week-task-text';text.value=task.text||'';text.placeholder='Вписать задачу…';text.setAttribute('aria-label',fromToday?'Задача на сегодня':'Задача: '+day);
  text.oninput=()=>{
    task.text=text.value;save();syncWeekTaskViews(day,index,task);
    if(!fromToday&&todayWeekContext().isCurrent&&todayWeekContext().day===day)renderTodayPanel();
  };
  check.onchange=()=>{task.done=check.checked;save();syncWeekTaskViews(day,index,task)};
  const goal=makeTaskGoalSelect(task);content.append(text,goal);
  const remove=document.createElement('button');remove.className='icon-btn del';remove.textContent='×';remove.setAttribute('aria-label','Удалить задачу');
  remove.onclick=()=>{todayDraftIndex=null;deleteWithUndo(state.week[day],index,renderWeek,'Задача удалена')};
  row.append(check,content,weekMoveButton(day,task,fromToday),remove);return row;
}
function renderTodayPanel(){
  ensureWeekMetadata();
  const info=todayWeekContext();lastTodayPanelDate=info.date;
  document.getElementById('todayDateLabel').textContent=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date(info.date+'T12:00:00Z'));
  const list=document.getElementById('todayTaskList');list.replaceChildren();
  document.getElementById('addTodayTask').disabled=!info.isCurrent;
  const notice=document.getElementById('todayWeekNotice'),rollover=document.getElementById('todayNewWeek');
  rollover.hidden=info.isCurrent||!info.isPast;
  if(!info.isCurrent){
    notice.textContent='Открытый план: '+weekRangeLabel(state.weekStart)+'. '+(info.isPast?'Начни текущую неделю, чтобы её задачи появились здесь.':'Сегодня не входит в открытую неделю. Её задачи не показаны как сегодняшние.');
  }else{
    notice.textContent='Задачи из раздела «'+info.day+'» в недельном плане. Изменения и галочки общие.';
    const tasks=state.week[info.day]||[];
    tasks.forEach((task,index)=>{if(String(task.text||'').trim()||index===todayDraftIndex)list.appendChild(makeWeekTaskRow(info.day,index,task,true))});
    if(!list.children.length){const empty=document.createElement('p');empty.className='small';empty.textContent='На сегодня пока нет записанных задач. Добавь их здесь или в недельном плане.';list.appendChild(empty)}
  }
  updateTodayCount();
}
function renderWeek(){
  renderRecurringTasks();ensureWeekMetadata();
  document.getElementById('weekPeriodLabel').textContent=weekRangeLabel(state.weekStart);
  renderWeekHistory();renderScheduledWeekTasks();renderMonthlyFocus();
  const grid=document.getElementById('weekGrid');grid.replaceChildren();
  days.forEach(day=>{
    const card=document.createElement('div');card.className='day-card';
    bindWeekDropTarget(card,day);
    const head=document.createElement('div');head.className='day-head';
    const heading=document.createElement('h3');heading.textContent=day;
    const add=document.createElement('button');add.className='icon-btn add';add.textContent='＋';add.setAttribute('aria-label','Добавить задачу: '+day);
    add.onclick=()=>{state.week[day].push({text:'',done:false});save();renderWeek()};
    head.append(heading,add);card.appendChild(head);
    const box=document.createElement('div');box.className='taskbox';
    (state.week[day]||[]).forEach((task,index)=>box.appendChild(makeWeekTaskRow(day,index,task)));
    card.appendChild(box);grid.appendChild(card);
  });
  renderTodayPanel();bindPlannerFolds();
}
document.getElementById('addTodayTask').onclick=()=>{
  const info=todayWeekContext();if(!info.isCurrent){renderTodayPanel();return;}
  const tasks=state.week[info.day]||(state.week[info.day]=[]);
  todayDraftIndex=tasks.length;tasks.push({text:'',done:false});save();renderWeek();
  document.querySelector('#todayTaskList [data-index="'+todayDraftIndex+'"] .week-task-text')?.focus();
};
document.getElementById('todayNewWeek').onclick=openNewWeek;
function refreshTodayPanel(){
  if(localPlannerDate()!==lastTodayPanelDate){todayDraftIndex=null;renderTodayPanel()}
}
setInterval(refreshTodayPanel,60000);
window.addEventListener('focus',refreshTodayPanel);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshTodayPanel()});
document.getElementById('clearWeekBtn').onclick=openNewWeek;

/* HABITS - today, month and year progress */
function daysInMonth(y,m){return new Date(y,m+1,0).getDate()}
function habitKey(y,m,d){return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`}
function daysInYear(y){return new Date(y,1,29).getMonth()===1?366:365}
function habitMonthCount(checks,y,m){
  let count=0;
  for(let d=1;d<=daysInMonth(y,m);d++)if(checks[habitKey(y,m,d)])count++;
  return count;
}
function habitYearCount(checks,y){
  let count=0;
  for(let m=0;m<12;m++)count+=habitMonthCount(checks,y,m);
  return count;
}
function habitPct(count,total){return total?100*count/total:0}
function habitPctText(count,total){return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(habitPct(count,total))+'%'}
let lastRenderedHabitDate='';
function renderHabits(){
  const now=new Date();
  const y=now.getFullYear(),m=now.getMonth(),d=now.getDate();
  const k=habitKey(y,m,d);
  lastRenderedHabitDate=k;
  const formatted=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now);
  document.getElementById('habitTodayDate').textContent='Сегодня, '+formatted;
  const progress=document.getElementById('habitProgress');progress.innerHTML='';
  const tbody=document.getElementById('habitsBody');tbody.innerHTML='';
  if(!state.habits.length){
    progress.innerHTML='<div class="empty">Добавь первую привычку — её прогресс появится здесь.</div>';
    return;
  }
  state.habits.forEach((habit,ri)=>{
    if(!habit.checks || typeof habit.checks!=='object')habit.checks={};
    const checks=habit.checks;
    const completedMonth=habitMonthCount(checks,y,m),daysMonth=daysInMonth(y,m);
    const completedYear=habitYearCount(checks,y),daysYear=daysInYear(y);
    const monthWidth=habitPct(completedMonth,daysMonth).toFixed(2);
    const yearWidth=habitPct(completedYear,daysYear).toFixed(2);
    const card=document.createElement('div');
    card.className='habit-summary-card';
    card.innerHTML=`<div class="habit-summary-name">${esc(habit.name||'Без названия')}</div>
      <div class="habit-metric">
        <div class="habit-metric-row"><span class="habit-metric-label">${monthNames[m]}</span><span class="habit-metric-percent">${habitPctText(completedMonth,daysMonth)}</span></div>
        <div class="habit-metric-track"><span style="width:${monthWidth}%"></span></div>
        <div class="habit-metric-note">${completedMonth} из ${daysMonth} дней</div>
      </div>
      <div class="habit-metric">
        <div class="habit-metric-row"><span class="habit-metric-label">${y} год</span><span class="habit-metric-percent">${habitPctText(completedYear,daysYear)}</span></div>
        <div class="habit-metric-track"><span style="width:${yearWidth}%"></span></div>
        <div class="habit-metric-note">${completedYear} из ${daysYear} дней</div>
      </div>`;
    progress.appendChild(card);
    const tr=document.createElement('tr');
    tr.innerHTML=`<td><input class="habit-name" aria-label="Название привычки" value="${esc(habit.name||'')}"></td>
      <td><input class="check" aria-label="Выполнено сегодня: ${esc(habit.name||'Привычка')}" type="checkbox" ${checks[k]?'checked':''}></td>
      <td><button class="icon-btn del" aria-label="Удалить привычку" title="Удалить привычку">×</button></td>`;
    tr.querySelector('.habit-name').oninput=e=>{
      habit.name=e.target.value;
      card.querySelector('.habit-summary-name').textContent=habit.name||'Без названия';
      tr.querySelector('.check').setAttribute('aria-label','Выполнено сегодня: '+(habit.name||'Привычка'));
      save();
    };
    tr.querySelector('.check').onchange=e=>{checks[k]=e.target.checked;save();renderHabits()};
    tr.querySelector('.del').onclick=()=>{deleteWithUndo(state.habits,ri,renderHabits,'Привычка удалена')};
    tbody.appendChild(tr);
  });
}
function refreshHabitToday(){
  if(document.getElementById('habits').hidden)return;
  const now=new Date();
  const k=habitKey(now.getFullYear(),now.getMonth(),now.getDate());
  if(lastRenderedHabitDate!==k)renderHabits();
}
window.addEventListener('focus',refreshHabitToday);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshHabitToday()});
setInterval(refreshHabitToday,60000);
document.getElementById('addHabitBtn').onclick=()=>{
  state.habits.push({name:'Новая привычка',checks:{}});
  save();renderHabits();toast('Привычка добавлена');
}

/* ANNUAL GOALS */
function goalRow(obj,rm){
  const r=document.createElement('div');r.className='goal-row';
  r.innerHTML=`<input class="check" type="checkbox" ${obj.progress>=100?'checked':''}>
    <input class="text-input goaltext" placeholder="Написать цель…" value="${esc(obj.text||'')}">
    <button class="icon-btn del">×</button>`;
  r.querySelector('.check').onchange=e=>{obj.progress=e.target.checked?100:0;save();renderGoals()}
  if(Number(obj.progress)>=100)r.querySelector('.goaltext').classList.add('goal-done');
  r.querySelector('.goaltext').oninput=e=>{obj.text=e.target.value;save();renderMonthlyFocus()}
  r.querySelector('.del').onclick=rm;
  return r;
}
function renderGoals(){
  renderMonthlyFocus();
  const yg=document.getElementById('yearGoals');yg.innerHTML='';
  if(!state.yearGoals.length)yg.innerHTML='<div class="empty">Пока целей нет. Нажми «Добавить цель».</div>';
  state.yearGoals.forEach((g,i)=>yg.appendChild(goalRow(g,()=>{deleteWithUndo(state.yearGoals,i,renderGoals,'Цель удалена')})));
  const done=state.yearGoals.filter(g=>Number(g.progress)>=100).length;
  document.getElementById('yearGoalCount').textContent='Выполнено '+done+' из '+state.yearGoals.length;
}
document.getElementById('addYearGoal').onclick=()=>{state.yearGoals.push({id:crypto.randomUUID(),text:'',progress:0});save();renderGoals();toast('Цель добавлена')}

/* PAYMENT-MONTH-V3: текущий месяц сразу при входе, история не удаляется. */
const paymentToday=new Date();
let paymentPeriod={y:paymentToday.getFullYear(),m:paymentToday.getMonth()};
let lastPaymentCalendarMonth=paymentPeriod.y+'-'+paymentPeriod.m;
function paymentMonthKey(y,m){return `${y}-${m}`} /* формат совпадает со старыми ключами */
function parseNum(v){return Number(String(v).replace(/\s/g,'').replace(',','.'))||0}
function updatePaymentSummary(){
  const k=paymentMonthKey(paymentPeriod.y,paymentPeriod.m);
  const ps=state.treasury.payments||[];
  const paid=ps.filter(p=>p.checks&&p.checks[k]).length;
  document.getElementById('paymentMonthSummary').textContent=`Отмечено: ${paid} из ${ps.length} платежей за ${monthNames[paymentPeriod.m].toLowerCase()} ${paymentPeriod.y} года.`;
}
function renderPayments(){
  const y=paymentPeriod.y,m=paymentPeriod.m,k=paymentMonthKey(y,m);
  document.getElementById('paymentMonthTitle').textContent=monthNames[m]+' '+y;
  document.getElementById('paymentMonthColumn').textContent=monthNames[m];
  const now=new Date();
  document.getElementById('paymentMonthToday').disabled=(y===now.getFullYear()&&m===now.getMonth());
  const tb=document.getElementById('paymentsBody');tb.innerHTML='';
  state.treasury.payments.forEach((p,ri)=>{
    if(!p.checks||typeof p.checks!=='object')p.checks={};
    const tr=document.createElement('tr');
    tr.innerHTML=`<td><input class="pay-name" aria-label="Название платежа" value="${esc(p.name)}"></td>
      <td><input class="check" type="checkbox" aria-label="Оплачено за ${monthNames[m]} ${y}: ${esc(p.name)}" ${p.checks[k]?'checked':''}></td>
      <td><button class="icon-btn del" aria-label="Удалить платёж" title="Удалить платёж">×</button></td>`;
    tr.querySelector('.pay-name').oninput=e=>{
      p.name=e.target.value;
      tr.querySelector('.check').setAttribute('aria-label',`Оплачено за ${monthNames[m]} ${y}: ${p.name}`);
      save();
    };
    tr.querySelector('.check').onchange=e=>{p.checks[k]=e.target.checked;save();updatePaymentSummary();if(e.target.checked)offerPaymentExpense(p,paymentPeriod.y+'-'+String(paymentPeriod.m+1).padStart(2,'0'))};
    tr.querySelector('.del').onclick=()=>{deleteWithUndo(state.treasury.payments,ri,renderPayments,'Платёж удалён')};
    tb.appendChild(tr);
  });
  updatePaymentSummary();
}
function shiftPaymentMonth(delta){
  const d=new Date(paymentPeriod.y,paymentPeriod.m+delta,1);
  paymentPeriod={y:d.getFullYear(),m:d.getMonth()};
  renderPayments();
}
function resetPaymentToToday(){
  const now=new Date();
  paymentPeriod={y:now.getFullYear(),m:now.getMonth()};
  lastPaymentCalendarMonth=paymentPeriod.y+'-'+paymentPeriod.m;
  renderPayments();
}
function checkPaymentMonthRollover(){
  const now=new Date(),key=now.getFullYear()+'-'+now.getMonth();
  if(key===lastPaymentCalendarMonth)return;
  const [py,pm]=lastPaymentCalendarMonth.split('-').map(Number);
  const showingOldCurrent=(paymentPeriod.y===py&&paymentPeriod.m===pm);
  lastPaymentCalendarMonth=key;
  if(showingOldCurrent)resetPaymentToToday();
}
setInterval(checkPaymentMonthRollover,60000);
window.addEventListener('focus',checkPaymentMonthRollover);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkPaymentMonthRollover()});
document.getElementById('paymentMonthPrev').onclick=()=>shiftPaymentMonth(-1);
document.getElementById('paymentMonthNext').onclick=()=>shiftPaymentMonth(1);
document.getElementById('paymentMonthToday').onclick=resetPaymentToToday;
document.getElementById('addPayment').onclick=()=>{
  state.treasury.payments.push({name:'Новый платёж',checks:{}});
  save();renderPayments();toast('Платёж добавлен');
}

let plannerBackgroundImageJob=0,plannerPlantImageJob=0,plannerImportJob=0;
const plannerFundImageJobs=new WeakMap();
const plannerImageScope=()=>window.MagicPlannerPersistence?.getScope()||'local';
document.addEventListener('planner:scope-change',()=>{
  plannerBackgroundImageJob++;plannerPlantImageJob++;plannerImportJob++;
  ['bgUpload','plantPhoto','importFile'].forEach(id=>{const input=document.getElementById(id);if(input)input.value='';});
  const plantButton=document.getElementById('savePlant');if(plantButton)plantButton.disabled=false;
});
function resizeImage(file,max=700){
  return new Promise((resolve,reject)=>{
    const r=new FileReader();
    r.onload=()=>{const img=new Image();img.onload=()=>{const ratio=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));c.getContext('2d').drawImage(img,0,0,c.width,c.height);resolve(c.toDataURL('image/jpeg',.76))};img.onerror=reject;img.src=r.result};r.onerror=reject;r.readAsDataURL(file);
  });
}
function fundCard(f,i){
  const pct=f.target?Math.min(100,Math.round(parseNum(f.current)/Math.max(1,parseNum(f.target))*100)):0;
  const c=document.createElement('div');c.className='fund-card';
  c.innerHTML=`
    <div class="fund-top">
      ${f.image?`<img class="fund-img" src="${f.image}" alt="">`:`<div class="fund-img placeholder">◎</div>`}
      <div class="fund-meta">
        <h4>${esc(f.name||'Копилка')}</h4>
        <div class="fund-goal">${esc(f.goal||'Напиши свою цель')}</div>
        <div class="small">${money(f.current)} / ${money(f.target)}</div>
        <div class="progress"><span style="width:${pct}%"></span></div>
        <div class="small">${pct}% · осталось ${money(Math.max(0,parseNum(f.target)-parseNum(f.current)))}</div>
      </div>
    </div>
    <div class="fund-editor">
      <input class="full name" placeholder="Название копилки" value="${esc(f.name||'')}">
      <textarea class="full goal" rows="2" placeholder="Моя цель…">${esc(f.goal||'')}</textarea>
      <input class="current" type="number" placeholder="Сейчас" value="${f.current||0}">
      <input class="target" type="number" placeholder="Цель ₽" value="${f.target||0}">
      <input class="full image" type="file" accept="image/*">
      <button class="btn ghost full del">Удалить копилку</button>
    </div>`;
  c.querySelector('.name').oninput=e=>{f.name=e.target.value;save()}
  c.querySelector('.goal').oninput=e=>{f.goal=e.target.value;save()}
  c.querySelector('.current').onchange=e=>{f.current=e.target.value;save();renderFunds()}
  c.querySelector('.target').onchange=e=>{f.target=e.target.value;save();renderFunds()}
  c.querySelector('.image').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    const observed=plannerImageScope(),job=(plannerFundImageJobs.get(f)||0)+1;plannerFundImageJobs.set(f,job);
    try{const image=await resizeImage(file);if(observed!==plannerImageScope()||plannerFundImageJobs.get(f)!==job||!state.treasury.funds.includes(f))return;f.image=image;save();renderFunds();toast('Картинка сохранена');}
    catch(error){if(observed===plannerImageScope()&&plannerFundImageJobs.get(f)===job)toast('Не удалось прочитать картинку');}
  };
  c.querySelector('.del').onclick=()=>{deleteWithUndo(state.treasury.funds,i,renderFunds,'Копилка удалена')}
  return c;
}
function ensureTreasuryFundIds(){
  const used=new Set(state.treasury.funds.map(fund=>fund.id).filter(Boolean));
  state.treasury.funds.forEach((fund,index)=>{
    if(fund.id)return;
    let id='legacy-'+index;
    while(used.has(id))id+='-copy';
    used.add(id);
    fund.id=id;
  });
}
function renderFunds(){
  ensureTreasuryFundIds();
  const box=document.getElementById('fundsGrid');box.innerHTML='';
  state.treasury.funds.forEach((f,i)=>box.appendChild(fundCard(f,i)));
  if(!state.treasury.funds.length)box.innerHTML='<div class="empty">Добавь первую копилку.</div>';
}
document.getElementById('addFund').onclick=()=>{state.treasury.funds.push({id:crypto.randomUUID(),name:'Новая копилка',goal:'',current:0,target:0,image:''});save();renderFunds();toast('Копилка добавлена')}


/* A month owns its source names and sums; later months inherit names only. */
const initialSalarySources=['SkyEng 1','SkyEng 2','Saida','Nikita','Anna','Alina','LL'];
let salaryPeriod=monthlyFocusPeriod().key;
let salaryCalendarMonth=salaryPeriod;
function ensureSalaryMonth(key){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key))return false;
  if(!state.salaryMonths||typeof state.salaryMonths!=='object')state.salaryMonths={};
  if(state.salaryMonths[key])return false;
  const previous=Object.keys(state.salaryMonths).filter(k=>k<key).sort().at(-1);
  const sources=previous?state.salaryMonths[previous].sources.map(source=>({id:source.id,name:source.name,amountCents:null})):initialSalarySources.map((name,index)=>({id:'salary-default-'+index,name,amountCents:null}));
  state.salaryMonths[key]={sources};return true;
}
function salaryMonthTotals(record){
  return {total:record.sources.reduce((sum,source)=>sum+(source.amountCents??0),0),filled:record.sources.filter(source=>source.amountCents!==null&&source.amountCents!==undefined).length,count:record.sources.length};
}
function salarySetAmount(source,text){
  if(!String(text).trim()){source.amountCents=null;return true;}
  const cents=budgetParseCents(text);if(cents===null)return false;
  source.amountCents=cents;return true;
}
function salaryBarsSvg(sources){
  if(!sources.length)return '<p class="small">Добавь источник дохода.</p>';
  if(!sources.some(source=>source.amountCents!==null&&source.amountCents!==undefined))return '<p class="small">Впиши суммы — здесь появится диаграмма доходов.</p>';
  const width=720,left=170,right=140,height=sources.length*48+30,max=Math.max(1,...sources.map(source=>source.amountCents||0));
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Доход по источникам"><title>Доход по источникам за выбранный месяц</title>';
  sources.forEach((source,index)=>{
    const y=index*48+15,amount=source.amountCents??0,w=amount/max*(width-left-right);
    const label=source.amountCents==null?'—':budgetMoney(amount);
    svg+='<g><title>'+esc(source.name+': '+label)+'</title><text x="'+(left-10)+'" y="'+(y+18)+'" text-anchor="end" fill="currentColor" font-size="13">'+esc(source.name.length>22?source.name.slice(0,21)+'…':source.name)+'</text><rect x="'+left+'" y="'+y+'" width="'+w+'" height="26" rx="5" fill="var(--accent)"/><text x="'+(left+w+8)+'" y="'+(y+18)+'" fill="currentColor" font-size="13">'+esc(label)+'</text></g>';
  });return svg+'</svg>';
}
function salaryHistorySvg(months){
  const points=months.filter(month=>month.filled>0);
  if(!points.length)return '<p class="small">После ввода сумм появится график истории.</p>';
  const width=Math.max(720,points.length*90+120),height=310,left=95,right=35,top=35,bottom=80,max=Math.max(1,...points.map(m=>m.total));
  const serial=key=>Number(key.slice(0,4))*12+Number(key.slice(5))-1,first=serial(points[0].key),span=Math.max(1,serial(points.at(-1).key)-first);
  const x=m=>points.length===1?(width+left-right)/2:left+(serial(m.key)-first)/span*(width-left-right);
  const y=m=>height-bottom-m.total/max*(height-top-bottom);
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Доход по месяцам"><title>История зарплаты по месяцам с внесёнными суммами</title>';
  for(let i=0;i<=4;i++){const yy=height-bottom-i/4*(height-top-bottom);svg+='<line stroke-linecap="round" stroke-linejoin="round" x1="'+left+'" x2="'+(width-right)+'" y1="'+yy+'" y2="'+yy+'" stroke="currentColor" opacity=".15"/><text x="'+(left-9)+'" y="'+(yy+4)+'" text-anchor="end" fill="currentColor" font-size="11">'+esc(budgetMoney(Math.round(max*i/4)))+'</text>'}
  points.forEach((month,index)=>{
    const previous=points[index-1];
    if(previous&&serial(month.key)-serial(previous.key)===1)svg+='<line stroke-linecap="round" stroke-linejoin="round" x1="'+x(previous)+'" y1="'+y(previous)+'" x2="'+x(month)+'" y2="'+y(month)+'" stroke="var(--accent)" stroke-width="3"/>';
    svg+='<circle cx="'+x(month)+'" cy="'+y(month)+'" r="5" fill="var(--accent)"><title>'+esc(mandatoryMonthTitle(month.key)+': '+budgetMoney(month.total))+'</title></circle><text x="'+x(month)+'" y="'+(height-bottom+25)+'" text-anchor="end" transform="rotate(-35 '+x(month)+' '+(height-bottom+25)+')" fill="currentColor" font-size="12">'+esc(mandatoryMonthTitle(month.key))+'</text>';
  });return svg+'</svg>';
}
function renderSalaryCharts(){
  const record=state.salaryMonths[salaryPeriod],totals=salaryMonthTotals(record);
  document.getElementById('salaryTotal').textContent=totals.filled?budgetMoney(totals.total):'—';
  document.getElementById('salaryFilled').textContent='Суммы внесены: '+totals.filled+' из '+totals.count;
  refreshSalarySourceBars(record);
  const current=monthlyFocusPeriod().key;
  const months=Object.keys(state.salaryMonths).sort().map(key=>({key,...salaryMonthTotals(state.salaryMonths[key])}));
  document.getElementById('salaryHistoryRows').innerHTML=months.map(month=>'<tr><th scope="row">'+mandatoryMonthTitle(month.key)+(month.key===current?' · текущий':month.key>current?' · будущий':'')+'</th><td>'+(month.filled?budgetMoney(month.total):'—')+'</td><td>'+month.filled+' / '+month.count+'</td></tr>').join('');
  document.getElementById('salaryHistoryChart').innerHTML=salaryHistorySvg(months);
  renderTreasuryOverview();
}
function renderSalaryMonth(){
  const created=ensureSalaryMonth(salaryPeriod),record=state.salaryMonths[salaryPeriod];
  document.getElementById('salaryMonthTitle').textContent=mandatoryMonthTitle(salaryPeriod);
  document.getElementById('salaryMonthPicker').value=salaryPeriod;
  document.getElementById('salaryToday').disabled=salaryPeriod===monthlyFocusPeriod().key;
  const body=document.getElementById('salaryRows');body.replaceChildren();
  record.sources.forEach((source,index)=>{
    const row=document.createElement('tr'),nameCell=document.createElement('td'),name=document.createElement('input');name.type='text';name.value=source.name;name.maxLength=200;name.setAttribute('aria-label','Название источника дохода');
    name.oninput=()=>{source.name=name.value;save();renderSalaryCharts()};nameCell.appendChild(name);
    const share=document.createElement('div');share.className='salary-inline-share';share.innerHTML='<div class="salary-share-track"><span id="salaryShareFill-'+index+'"></span></div><span class="small" id="salaryShareLabel-'+index+'"></span>';nameCell.appendChild(share);
    const amountCell=document.createElement('td'),amount=document.createElement('input');amount.type='text';amount.inputMode='decimal';amount.placeholder='Сумма';amount.value=source.amountCents==null?'':String(source.amountCents/100);amount.setAttribute('aria-label','Доход от '+source.name+' за месяц');
    amount.oninput=()=>{
      if(salarySetAmount(source,amount.value)){amount.removeAttribute('aria-invalid');document.getElementById('salaryMessage').textContent='';save();renderSalaryCharts()}
      else{amount.setAttribute('aria-invalid','true');document.getElementById('salaryMessage').textContent='Введи неотрицательную сумму, максимум с двумя знаками после запятой.'}
    };
    amountCell.appendChild(amount);
    const removeCell=document.createElement('td'),remove=document.createElement('button');remove.className='icon-btn';remove.textContent='×';remove.setAttribute('aria-label','Удалить источник: '+source.name);
    const key=salaryPeriod;
    remove.onclick=()=>deleteWithUndo(record.sources,index,()=>{if(salaryPeriod===key)renderSalaryMonth();else renderSalaryCharts()},'Источник дохода удалён');
    removeCell.appendChild(remove);row.append(nameCell,amountCell,removeCell);body.appendChild(row);
  });
  renderSalaryCharts();
  if(created)save();
}
function openTreasurySalary(){selectTreasuryPanel('salary')}
document.getElementById('salaryAddForm').onsubmit=e=>{
  e.preventDefault();const input=document.getElementById('salaryNewName'),name=input.value.trim();if(!name)return;
  state.salaryMonths[salaryPeriod].sources.push({id:crypto.randomUUID(),name,amountCents:null});
  save();input.value='';renderSalaryMonth();input.focus();
};
document.getElementById('salaryPrev').onclick=()=>{salaryPeriod=shiftMandatoryMonth(salaryPeriod,-1);renderSalaryMonth()};
document.getElementById('salaryNext').onclick=()=>{salaryPeriod=shiftMandatoryMonth(salaryPeriod,1);renderSalaryMonth()};
document.getElementById('salaryToday').onclick=()=>{salaryPeriod=monthlyFocusPeriod().key;renderSalaryMonth()};
document.getElementById('salaryMonthPicker').onchange=e=>{if(/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)){salaryPeriod=e.target.value;renderSalaryMonth()}};
function refreshSalaryCalendar(){
  const current=monthlyFocusPeriod().key;
  if(current!==salaryCalendarMonth){salaryCalendarMonth=current;salaryPeriod=current;renderSalaryMonth()}
}
setInterval(refreshSalaryCalendar,60000);window.addEventListener('focus',refreshSalaryCalendar);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSalaryCalendar()});

function renderTreasury(){
  renderExpenseBudget();
  renderSalaryMonth();
  renderPayments();
  renderFunds();
  renderTreasuryOverview();
}
document.querySelectorAll('[data-treasury-tab]').forEach(button=>button.onclick=()=>selectTreasuryPanel(button.dataset.treasuryTab));

/* BODY */
const bodyColumns=[['weight','Вес, кг'],['chest','Грудь, см'],['waist','Талия, см'],['hips','Бёдра, см']];
const bodyDrafts=new Map(),bodyExtraDates=new Set();
let bodyDraftOwner=null,bodySaveMessage='';
function bodyISO(label){return /^\d{2}\.\d{2}\.\d{4}$/.test(label)?label.split('.').reverse().join('-'):'';}
function bodyValidDate(iso){
  if(!/^(?:19\d{2}|[2-9]\d{3})-\d{2}-\d{2}$/.test(iso)||iso>'9998-12-31')return false;
  const date=new Date(iso+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===iso;
}
function bodyColorOptions(){
  const p=window.PlannerAppearance;
  const custom=[['Акцент Планнера',state.settings.customColors?.accent],['Фон Планнера',state.settings.customColors?.background]].filter(([,v])=>/^#[0-9a-f]{6}$/i.test(v||''));
  const unique=new Map([['','Без цвета'],['theme','Цвет темы']]);
  for(const [name,value] of [...(p?.accents||[]),...(p?.backgrounds||[]),...custom])if(!unique.has(value.toUpperCase()))unique.set(value.toUpperCase(),name);
  return unique;
}
function bodySafeColor(value){return value==='theme'||/^#[0-9a-f]{6}$/i.test(value||'')?value:'';}
function bodySavedDate(label,row){return Object.values(row||{}).some(v=>v!=null&&v!=='');}
function bodyOwnDraft(){
  if(bodyDraftOwner===state)return;
  bodyDraftOwner=state;bodyDrafts.clear();bodyExtraDates.clear();bodySaveMessage='';
}
function bodyPaintRow(tr,value){
  const color=bodySafeColor(value);
  tr.toggleAttribute('data-measure-colored',!!color);
  if(color)tr.style.setProperty('--measurement-color',color==='theme'?'var(--accent)':color);
  else tr.style.removeProperty('--measurement-color');
}
function bodyShowSave(message){
  if(message!==undefined)bodySaveMessage=message;
  const btn=document.getElementById('bodySave'),reset=document.getElementById('bodyReset');
  if(btn)btn.disabled=!bodyDrafts.size;
  if(reset)reset.hidden=!bodyDrafts.size;
  const status=document.getElementById('bodySaveStatus');
  if(status)status.textContent=bodySaveMessage||(bodyDrafts.size?'Есть несохранённые изменения.':'');
}
function bodyUpdateDraft(owner,label,value,field,row){
  if(owner!==state||!row.isConnected)return;
  bodyOwnDraft();
  const original=state.body?.rows?.[label]||{};
  const edit={date:bodyISO(label),color:bodySafeColor(original.rowColor),values:Object.fromEntries(bodyColumns.map(([k])=>[k,String(original[k]??'')])),...bodyDrafts.get(label)};
  if(field==='date'||field==='color')edit[field]=value;
  else edit.values={...edit.values,[field]:value};
  const changed=edit.date!==bodyISO(label)||edit.color!==bodySafeColor(original.rowColor)||bodyColumns.some(([k])=>edit.values[k]!==String(original[k]??''));
  if(changed)bodyDrafts.set(label,edit);else bodyDrafts.delete(label);
  row.toggleAttribute('data-measure-draft',changed);
  row.dataset.measureDate=edit.date?edit.date.split('-').reverse().join('.'):label;
  bodyPaintRow(row,edit.color);bodyShowSave('');
}
function bodySaveDrafts(){
  bodyOwnDraft();
  if(!bodyDrafts.size)return;
  const body=state.body||{notes:'',rows:{}},current=body.rows||{},targets=new Set(),moves=[];
  for(const [from,edit] of bodyDrafts){
    if(!bodyValidDate(edit.date)){bodyShowSave('Проверь дату замера. Изменения не сохранены.');return;}
    const to=edit.date.split('-').reverse().join('.');
    if(targets.has(to)||(to!==from&&!bodyDrafts.has(to)&&bodySavedDate(to,current[to]))){
      bodyShowSave('На '+to+' уже есть замер. Выбери другую дату, чтобы не потерять запись.');return;
    }
    targets.add(to);moves.push({from,to,edit});
  }
  const rows={...current};
  for(const {from,to} of moves)if(from!==to)delete rows[from];
  for(const {from,to,edit} of moves){
    const row={...current[from],...edit.values};
    if(edit.color)row.rowColor=bodySafeColor(edit.color);else delete row.rowColor;
    rows[to]=row;
  }
  const previous=state.body;state.body={...body,rows};
  if(save()===false){state.body=previous;bodyShowSave('Не удалось сохранить. Черновик остался в таблице.');return;}
  bodyDrafts.clear();bodyExtraDates.clear();bodySaveMessage='Замеры сохранены.';
  renderBody();if(typeof renderDevelopment==='function')renderDevelopment();
}
function bodyAddDraftMonth(period){
  bodyOwnDraft();
  const iso=period+'-01';if(!bodyValidDate(iso))return;
  const label=iso.split('-').reverse().join('.');bodyExtraDates.add(label);
  renderBody();if(typeof renderDevelopment==='function')renderDevelopment();
  [...document.querySelectorAll('#bodyRows tr')].find(row=>row.dataset.measureDate===label)?.querySelector('[data-k]')?.focus();
}
function renderBody(){
  bodyOwnDraft();
  const owner=state,saved=state.body?.rows||{};
  document.getElementById('bodyNotes').value=owner.body?.notes||'';
  const tb=document.getElementById('bodyRows'),head=tb.closest('table').tHead?.rows[0];
  const toolbar=document.getElementById('bodyMeasureActions');
  if(!toolbar.dataset.ready){
    toolbar.dataset.ready='true';
    document.getElementById('bodySave').onclick=bodySaveDrafts;
    document.getElementById('bodyReset').onclick=()=>{bodyDrafts.clear();bodyExtraDates.clear();bodySaveMessage='Изменения отменены.';renderBody();if(typeof renderDevelopment==='function')renderDevelopment();};
  }
  tb.replaceChildren();
  if(head)head.innerHTML='<th>Дата</th>'+bodyColumns.map(([,label])=>'<th>'+label+'</th>').join('')+'<th>Цвет</th>';
  const labels=Object.keys(saved).filter(label=>bodyValidDate(bodyISO(label)));
  const monthsWithRows=new Set(labels.filter(label=>bodySavedDate(label,saved[label])).map(label=>label.slice(3)));
  const dates=new Set([...bodyDates.map(d=>d.label),...labels,...bodyExtraDates,...bodyDrafts.keys()].filter(label=>!monthsWithRows.has(label.slice(3))||bodySavedDate(label,saved[label])||bodyExtraDates.has(label)||bodyDrafts.has(label)));
  for(const label of [...dates].sort((a,b)=>bodyISO(a).localeCompare(bodyISO(b)))){
    const v=saved[label]||{},d=bodyDrafts.get(label),tr=document.createElement('tr');
    const iso=d?.date??bodyISO(label),color=d?.color??bodySafeColor(v.rowColor);
    tr.dataset.measureDate=iso?iso.split('-').reverse().join('.'):label;
    tr.toggleAttribute('data-measure-draft',!!d);
    tr.toggleAttribute('data-measure-stored',bodySavedDate(label,v));
    tr.innerHTML='<td data-label="Дата"><input type="date" class="measure-date" min="1900-01-01" max="9998-12-31" aria-label="Дата замера · '+esc(label)+'" value="'+esc(iso)+'"></td>'+
      bodyColumns.map(([field,name])=>'<td data-label="'+name+'"><input data-k="'+field+'" inputmode="decimal" aria-label="'+name+' · '+esc(label)+'" value="'+esc(String(d?.values?.[field]??v[field]??''))+'"></td>').join('')+
      '<td data-label="Цвет"><select class="measure-color" aria-label="Цвет строки · '+esc(label)+'"></select></td>';
    const palette=bodyColorOptions();if(color&&!palette.has(color))palette.set(color,'Сохранённый цвет');
    const select=tr.querySelector('select');
    for(const [value,name] of palette){const op=document.createElement('option');op.value=value;op.textContent=name;select.append(op);}
    select.value=color;
    tr.querySelector('.measure-date').oninput=e=>bodyUpdateDraft(owner,label,e.target.value,'date',tr);
    select.onchange=e=>bodyUpdateDraft(owner,label,e.target.value,'color',tr);
    tr.querySelectorAll('[data-k]').forEach(inp=>inp.oninput=e=>bodyUpdateDraft(owner,label,e.target.value,e.target.dataset.k,tr));
    bodyPaintRow(tr,color);tb.appendChild(tr);
  }
  bodyShowSave();
}
document.getElementById('bodyNotes').oninput=e=>{(state.body??={notes:'',rows:{}}).notes=e.target.value;save()}

/* SETTINGS */
const monthlyArtNames=["january","february","march","april","may","june","july","august","september","october","november","december"];
function syncThemeChrome(){
  const palette=getComputedStyle(document.body);
  const root=document.documentElement;
  root.style.colorScheme=palette.colorScheme;
  root.style.scrollbarColor=palette.getPropertyValue('--accent').trim()+' '+palette.getPropertyValue('--theme-soft').trim();
  document.querySelector('meta[name="theme-color"]').content=palette.getPropertyValue('--theme-hero').trim();
}
function applyMonthlyTheme(){
  if(document.getElementById('savings52Season'))document.getElementById('savings52Season').textContent=monthlyFocusPeriod().label+' · моя копилка';
  const automatic=!state.settings.appearance && state.settings.monthlyTheme!==false;
  const img=document.getElementById('monthArtImage');
  if(!automatic){delete document.body.dataset.monthArt;img.removeAttribute('src');return;}
  const month=Number(new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Moscow',month:'numeric'}).format(new Date()));
  const art=monthlyArtNames[month-1];
  document.body.dataset.monthArt=art;
  const src='https://48marsika.github.io/student-lessons/assets/monthly/'+art+'.webp';
  if(img.getAttribute('src')!==src)img.src=src;
  syncThemeChrome();
}
setInterval(applyMonthlyTheme,60000);
window.addEventListener('focus',applyMonthlyTheme);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)applyMonthlyTheme()});
function applySettings(){
  applyMonthlyTheme();
  const appearance=state.settings.appearance;
  document.body.dataset.theme=appearance||state.settings.theme;
  syncThemeChrome();
  updateCabinetThemeButton();
  document.body.dataset.device=state.settings.device||'auto';
  document.documentElement.style.setProperty('--panel-alpha',(state.settings.opacity||93)/100);
  document.getElementById('plannerTitle').textContent=state.settings.title;
  document.getElementById('plannerQuote').textContent=state.settings.quote;
  if(state.settings.customBg && !appearance && state.settings.monthlyTheme===false){
    document.body.style.backgroundImage=`linear-gradient(color-mix(in srgb,var(--theme-hero) 25%,transparent),color-mix(in srgb,var(--theme-hero) 40%,transparent)),url("${state.settings.customBg}")`;
  }else document.body.style.backgroundImage='';
  document.getElementById('titleInput').value=state.settings.title;
  document.getElementById('quoteInput').value=state.settings.quote;
  document.getElementById('opacityRange').value=state.settings.opacity||93;
  document.querySelectorAll('[data-theme-choice]').forEach(b=>b.classList.toggle('active',b.dataset.themeChoice===(appearance||(state.settings.monthlyTheme!==false?'monthly':state.settings.theme))));
  document.querySelectorAll('[data-device-choice]').forEach(b=>b.classList.toggle('active',b.dataset.deviceChoice===(state.settings.device||'auto')));
}
document.querySelectorAll('[data-theme-choice]').forEach(button=>button.onclick=()=>{
  plannerBackgroundImageJob++;
  const choice=button.dataset.themeChoice;
  if(choice==='emerald'||choice==='graphite')state.settings.appearance=choice;
  else{
    state.settings.appearance='';
    state.settings.monthlyTheme=choice==='monthly';
    if(!state.settings.monthlyTheme)state.settings.theme=choice;
    state.settings.customBg='';
  }
  save();applySettings();
});
document.querySelectorAll('[data-device-choice]').forEach(b=>b.onclick=()=>{state.settings.device=b.dataset.deviceChoice;save();applySettings();toast('Размер изменён')})
document.getElementById('opacityRange').oninput=e=>{state.settings.opacity=+e.target.value;save();applySettings()}
document.getElementById('savePersonal').onclick=()=>{state.settings.title=document.getElementById('titleInput').value||'Мой планер';state.settings.quote=document.getElementById('quoteInput').value||'';save();applySettings();toast()}
document.getElementById('removeBg').onclick=()=>{plannerBackgroundImageJob++;state.settings.customBg='';save();applySettings()}
document.getElementById('bgUpload').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;const observed=plannerImageScope(),job=++plannerBackgroundImageJob;
  try{const image=await resizeImage(file,1600);if(observed!==plannerImageScope()||job!==plannerBackgroundImageJob)return;state.settings.customBg=image;state.settings.appearance='';state.settings.monthlyTheme=false;save();applySettings();toast('Фон сохранён');}
  catch(error){if(observed===plannerImageScope()&&job===plannerBackgroundImageJob)toast('Не удалось прочитать фон');}
};
document.getElementById('exportBtn').onclick=()=>window.MagicPlannerPersistence.download();
document.getElementById('importFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;const observed=plannerImageScope(),job=++plannerImportJob;
  try{if(file.size>24000000)throw new Error('Файл слишком большой (максимум 24 МБ).');const text=await file.text();if(observed!==plannerImageScope()||job!==plannerImportJob)return;if(await window.MagicPlannerPersistence.importText(text))toast('Данные восстановлены');}
  catch(error){if(observed===plannerImageScope()&&job===plannerImportJob)alert(error.message||'Не удалось прочитать файл. Текущие данные сохранены.');}
  finally{if(job===plannerImportJob)e.target.value='';}
};
document.getElementById('resetBtn').onclick=()=>window.MagicPlannerPersistence.reset();

/* NAV */
function openPlannerView(view){
  const miscTarget=view==='plants'?'plants':'body';
  if(view==='body'||view==='plants')view='misc';
  if(view==='goals'||view==='mandatory'||view==='habits')view='week';
  if(!document.getElementById(view)?.classList.contains('view'))return;
  if(view==='misc')selectMiscPanel(miscTarget);
  if(view==='week')renderTodayPanel();
  if(view==='overview')renderBudgetDashboard();
  closePlannerSidebar();
  if(view==='treasury')openTreasuryOverview();
  document.querySelectorAll('.navbtn').forEach(button=>{
    const active=button.dataset.view===view;
    button.classList.toggle('active',active);
    if(active)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });
  document.querySelectorAll('.view').forEach(panel=>panel.classList.toggle('active',panel.id===view));
  document.body.dataset.view=view;
  if(view==='cabinet'||view==='month')showCabinetPeriod(view);
  window.scrollTo({top:0,behavior:'instant'});
}
document.querySelectorAll('.navbtn').forEach(button=>button.onclick=()=>openPlannerView(button.dataset.view));
document.getElementById('openSettings').onclick=()=>openPlannerView('settings');

window.MagicPlannerBridge = {
  getState:()=>clone(state),
  normalize:(incoming)=>deepMerge(defaults,incoming),
  setState:(incoming,options={})=>{
    undoStack.length=0;updateUndoBar();
    state=deepMerge(defaults,clone(incoming||{}));
    if(options.persist!==false)window.MagicPlannerPersistence?.persist(state,false);
    applyingIncomingState=true;
    try{renderAll()}finally{applyingIncomingState=false;}
  },
  saveLocal:()=>{
    window.MagicPlannerPersistence?.persist(state,false);
  }
};
initPlannerPersistence();


/* Each month owns its rows and marks. New months inherit only names and quotas. */
let mandatoryPeriod=monthlyFocusPeriod().key;
let mandatoryCalendarMonth=mandatoryPeriod;
function shiftMandatoryMonth(key,delta){
  const [year,month]=key.split('-').map(Number),date=new Date(Date.UTC(year,month-1+delta,1));
  return date.getUTCFullYear()+'-'+String(date.getUTCMonth()+1).padStart(2,'0');
}
function mandatoryQuota(value){
  return Math.max(1,Math.min(100,Math.floor(Number(value)||1)));
}
function ensureMandatoryMonth(key){
  if(!state.mandatoryMonths||typeof state.mandatoryMonths!=='object')state.mandatoryMonths={};
  if(state.mandatoryMonths[key])return false;
  const previous=Object.keys(state.mandatoryMonths).filter(k=>k<key).sort().at(-1);
  const source=previous?state.mandatoryMonths[previous].rows||[]:[];
  state.mandatoryMonths[key]={rows:source.map(row=>({id:row.id,name:row.name,target:mandatoryQuota(row.target),marks:[]}))};
  return true;
}
function mandatoryMonthTitle(key){
  const [year,month]=key.split('-').map(Number);return monthNames[month-1]+' '+year;
}
function updateMandatoryTotals(){
  const rows=state.mandatoryMonths[mandatoryPeriod].rows;
  let checked=0,total=0;
  rows.forEach((row,index)=>{
    const target=mandatoryQuota(row.target),done=(row.marks||[]).slice(0,target).filter(Boolean).length;
    checked+=done;total+=target;
    const tr=document.getElementById('mandatory-row-'+index);
    if(tr){tr.classList.toggle('mandatory-complete',done===target);tr.querySelector('.mandatory-total').textContent=done+'/'+target}
  });
  document.getElementById('mandatorySummary').textContent=rows.length?'Всего выполнений: '+checked+' из '+total+'. Полностью выполненные строки выделены зелёным.':'Добавь первую активность и укажи, сколько раз выполнить её за месяц.';
}
function renderMandatoryMonth(){
  const created=ensureMandatoryMonth(mandatoryPeriod);
  const rows=state.mandatoryMonths[mandatoryPeriod].rows;
  document.getElementById('mandatoryMonthTitle').textContent=mandatoryMonthTitle(mandatoryPeriod);
  const current=monthlyFocusPeriod().key;
  document.getElementById('mandatoryNext').disabled=mandatoryPeriod>=current;
  document.getElementById('mandatoryToday').disabled=mandatoryPeriod===current;
  document.getElementById('mandatoryMonthHint').textContent=mandatoryPeriod===current?'Активности и нормы перейдут в новый месяц автоматически; отметки останутся в этом месяце.':'История месяца. Изменения здесь относятся только к выбранному месяцу.';
  const max=Math.max(1,...rows.map(row=>mandatoryQuota(row.target)));
  const head=document.getElementById('mandatoryHead');head.innerHTML='<tr><th scope="col">Активность · норма</th>'+Array.from({length:max},(_,i)=>'<th scope="col">'+(i+1)+'</th>').join('')+'<th scope="col">Итог</th><th scope="col"><span class="small">Удалить</span></th></tr>';
  const body=document.getElementById('mandatoryBody');body.replaceChildren();
  rows.forEach((row,index)=>{
    const tr=document.createElement('tr');tr.id='mandatory-row-'+index;
    const nameCell=document.createElement('td');
    const name=document.createElement('input');name.className='text-input';name.value=row.name;name.setAttribute('aria-label','Название активности');
    name.oninput=()=>{row.name=name.value;save()};
    const label=document.createElement('label');label.className='mandatory-quota';label.textContent='Раз: ';
    const quota=document.createElement('input');quota.type='number';quota.min='1';quota.max='100';quota.step='1';quota.value=mandatoryQuota(row.target);quota.setAttribute('aria-label','Количество выполнений: '+row.name);
    quota.onchange=()=>{row.target=mandatoryQuota(quota.value);save();renderMandatoryMonth()};
    label.appendChild(quota);nameCell.append(name,label);tr.appendChild(nameCell);
    if(!Array.isArray(row.marks))row.marks=[];
    for(let i=0;i<max;i++){
      const td=document.createElement('td');
      if(i<mandatoryQuota(row.target)){
        const check=document.createElement('input');check.type='checkbox';check.checked=!!row.marks[i];check.setAttribute('aria-label',row.name+': выполнение '+(i+1));
        check.onchange=()=>{row.marks[i]=check.checked;save();updateMandatoryTotals()};
        td.appendChild(check);
      }else{td.textContent='—';td.className='mandatory-inactive';td.setAttribute('aria-label','Не требуется')}
      tr.appendChild(td);
    }
    const total=document.createElement('td');total.className='mandatory-total';tr.appendChild(total);
    const action=document.createElement('td'),remove=document.createElement('button');remove.className='icon-btn';remove.textContent='×';remove.setAttribute('aria-label','Удалить активность: '+row.name);
    remove.onclick=()=>deleteWithUndo(rows,index,renderMandatoryMonth,'Активность удалена');
    action.appendChild(remove);tr.appendChild(action);body.appendChild(tr);
  });
  updateMandatoryTotals();
  if(created)save();
}
document.getElementById('mandatoryAddForm').onsubmit=e=>{
  e.preventDefault();const name=document.getElementById('mandatoryName'),count=document.getElementById('mandatoryCount');
  const value=name.value.trim();if(!value)return;
  ensureMandatoryMonth(mandatoryPeriod);
  state.mandatoryMonths[mandatoryPeriod].rows.push({id:crypto.randomUUID(),name:value,target:mandatoryQuota(count.value),marks:[]});
  save();name.value='';renderMandatoryMonth();name.focus();
};
document.getElementById('mandatoryPrev').onclick=()=>{mandatoryPeriod=shiftMandatoryMonth(mandatoryPeriod,-1);renderMandatoryMonth()};
document.getElementById('mandatoryNext').onclick=()=>{const next=shiftMandatoryMonth(mandatoryPeriod,1);if(next<=monthlyFocusPeriod().key){mandatoryPeriod=next;renderMandatoryMonth()}};
function openCurrentMandatoryMonth(){mandatoryPeriod=monthlyFocusPeriod().key;renderMandatoryMonth()}
document.getElementById('mandatoryToday').onclick=openCurrentMandatoryMonth;
function refreshMandatoryCalendar(){
  if(document.getElementById('mandatory').hidden)return;
  const current=monthlyFocusPeriod().key;
  if(current!==mandatoryCalendarMonth){mandatoryCalendarMonth=current;mandatoryPeriod=current;renderMandatoryMonth()}
}
setInterval(refreshMandatoryCalendar,60000);
window.addEventListener('focus',refreshMandatoryCalendar);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshMandatoryCalendar()});


/* Amounts are stored as integer kopecks; months own independent plans and expenses. */
const expenseDefaultGroups={'food-me':'Повседневные','food-cats':'Коты',tax:'Обязательные',chatgpt:'Подписки',internet:'Обязательные',npf:'Пенсия',ll:'Подписки',unexpected:'Дополнительные',celebrations:'Подарки','household-chemicals':'Повседневные',clothes:'На себя',shoes:'На себя','medicine-me':'Здоровье','medicine-cats':'Коты',doctor:'Здоровье',vet:'Коты',marketplaces:'Дополнительные',utilities:'Обязательные'};
const defaultExpenseBudgetCategories=[
{id:'food-me',name:'Еда Я',planCents:1500000},
{id:'food-cats',name:'Еда Коты',planCents:1500000},
{id:'tax',name:'Налог',planCents:800000},
{id:'chatgpt',name:'ЧатГПТ',planCents:900000},
{id:'internet',name:'Интернет',planCents:400000},
{id:'npf',name:'НПФ',planCents:400000},
{id:'ll',name:'ЛЛ',planCents:230000},
{id:'unexpected',name:'Внезапные траты',planCents:0},
{id:'celebrations',name:'Праздники и дни рождения',planCents:0},
{id:'household-chemicals',name:'БытХимия',planCents:0},
{id:'clothes',name:'Одежда',planCents:0},
{id:'shoes',name:'Обувь',planCents:0},
{id:'medicine-me',name:'Таблетки Я',planCents:0},
{id:'medicine-cats',name:'Таблетки Коты',planCents:0},
{id:'doctor',name:'Врач',planCents:0},
{id:'vet',name:'Вет',planCents:0},
{id:'marketplaces',name:'WB/Ozon',planCents:0},
{id:'utilities',name:'Коммуналка',planCents:0}
].map(c=>({...c,group:expenseDefaultGroups[c.id]||''}));
function allExpenseCategories(){
  return Array.isArray(state.expenseCategories)?state.expenseCategories:defaultExpenseBudgetCategories;
}
function activeExpenseCategories(){return allExpenseCategories().filter(c=>!c.archived)}
function recordExpenseCategories(record){
  return allExpenseCategories().filter(c=>!c.archived||Object.hasOwn(record.plans||{},c.id)||Object.hasOwn(record.quarterlyBudget?.adjustments||{},c.id)||record.expenses.some(e=>e.category===c.id));
}
function fillExpenseSelect(select){
  const old=select.value;select.replaceChildren();
  activeExpenseCategories().forEach(c=>select.add(new Option(c.name,c.id)));
  if(activeExpenseCategories().some(c=>c.id===old))select.value=old;
}
let budgetPeriod=monthlyFocusPeriod().key;
function budgetParseCents(value){
  const text=String(value).replace(/\s/g,'').replace(',','.');
  if(!/^\d+(?:\.\d{1,2})?$/.test(text))return null;
  const [whole,fraction='']=text.split('.');
  const cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  return Number.isSafeInteger(cents)&&cents<=100000000000?cents:null;
}
function budgetMoney(cents){
  return new Intl.NumberFormat('ru-RU',{minimumFractionDigits:0,maximumFractionDigits:2}).format(cents/100)+' ₽';
}
function ensureExpenseBudget(key){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key))return false;
  if(!state.expenseBudgets||typeof state.expenseBudgets!=='object')state.expenseBudgets={};
  if(state.expenseBudgets[key]){
    const record=state.expenseBudgets[key];let changed=false;
    if(!record.plans){record.plans={};changed=true;}
    activeExpenseCategories().forEach(category=>{
      if(record.plans[category.id]===undefined){record.plans[category.id]=category.planCents;changed=true;}
    });
    return changed;
  }
  const previous=Object.keys(state.expenseBudgets).filter(k=>k<key).sort().at(-1);
  const prior=previous?state.expenseBudgets[previous]:null;
  state.expenseBudgets[key]={plans:Object.fromEntries(activeExpenseCategories().map(c=>[c.id,prior?.plans?.[c.id]??c.planCents])),expenses:[]};
  return true;
}
function expenseBudgetTotals(record){
  const rows=recordExpenseCategories(record).map(c=>{
    const plan=record.plans[c.id]??(c.archived?0:c.planCents);
    const actual=record.expenses.filter(e=>e.category===c.id).reduce((sum,e)=>sum+e.amountCents,0)+(globalThis.QuarterlyBudgetCore?.adjustment(record,c.id)||0);
    return {...c,plan,actual,remaining:plan-actual};
  });
  return {rows,plan:rows.reduce((sum,r)=>sum+r.plan,0),actual:rows.reduce((sum,r)=>sum+r.actual,0)};
}
function addBudgetExpense(key,{date,category,amount,note}){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.slice(0,7)!==key)return {ok:false,message:'Дата должна относиться к выбранному месяцу.'};
  const parsed=new Date(date+'T12:00:00Z');
  if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)return {ok:false,message:'Проверь дату.'};
  const cents=budgetParseCents(amount);
  if(cents===null||cents<=0)return {ok:false,message:'Введи сумму больше нуля, максимум с двумя знаками после запятой.'};
  if(!activeExpenseCategories().some(c=>c.id===category))return {ok:false,message:'Выбери категорию.'};
  ensureExpenseBudget(key);
  state.expenseBudgets[key].expenses.push({id:crypto.randomUUID(),date,category,amountCents:cents,note:String(note||'').trim().slice(0,300)});
  return {ok:true};
}
function budgetSvgBars(rows,title,planLabel,actualLabel){
  const width=720,left=142,right=135,plot=width-left-right,height=rows.length*69+42;
  const max=Math.max(1,...rows.flatMap(r=>[r.plan,r.actual]));
  const scale=value=>Math.max(0,value)/max*plot;
  let body='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+esc(title)+'"><title>'+esc(title)+'</title>';
  body+='<line stroke-linecap="round" stroke-linejoin="round" x1="'+left+'" x2="'+left+'" y1="15" y2="'+(height-25)+'" stroke="currentColor" opacity=".25"/>';
  rows.forEach((r,i)=>{
    const y=i*69+23;
    const accessible=r.name+': '+planLabel+' '+budgetMoney(r.plan)+', '+actualLabel+' '+budgetMoney(r.actual);
    body+='<g><title>'+esc(accessible)+'</title><text x="'+(left-12)+'" y="'+(y+16)+'" text-anchor="end" fill="currentColor" font-size="14">'+esc(r.name)+'</text>';
    body+='<rect x="'+left+'" y="'+y+'" width="'+scale(r.plan)+'" height="14" rx="4" fill="var(--budget-plan)"/><text x="'+(left+scale(r.plan)+8)+'" y="'+(y+12)+'" fill="currentColor" font-size="12">'+esc(budgetMoney(r.plan))+'</text>';
    body+='<rect x="'+left+'" y="'+(y+20)+'" width="'+scale(r.actual)+'" height="14" rx="4" fill="'+(r.actual>r.plan?'var(--budget-over)':'var(--budget-actual)')+'"/><text x="'+(left+scale(r.actual)+8)+'" y="'+(y+32)+'" fill="currentColor" font-size="12">'+esc(budgetMoney(r.actual))+'</text></g>';
  });
  return body+'</svg>';
}
function renderBudgetCharts(){
  const record=state.expenseBudgets[budgetPeriod],totals=expenseBudgetTotals(record),remaining=totals.plan-totals.actual;
  const cards=[['План на месяц',budgetMoney(totals.plan)],['Потрачено',budgetMoney(totals.actual)],[remaining<0?'Перерасход':'Остаток',budgetMoney(Math.abs(remaining))]];
  document.getElementById('budgetKpis').innerHTML=cards.map(([label,value],i)=>'<div class="budget-kpi'+(i===2&&remaining<0?' budget-over-text':'')+'"><span>'+label+'</span><strong>'+value+'</strong></div>').join('');
  totals.rows.forEach(row=>{
    const actual=document.getElementById('budget-actual-'+row.id),rest=document.getElementById('budget-rest-'+row.id);
    if(actual)actual.textContent=budgetMoney(row.actual);
    if(rest){rest.textContent=budgetMoney(row.remaining);rest.classList.toggle('budget-over-text',row.remaining<0)}
  });
  const history=Object.keys(state.expenseBudgets).sort().map(key=>{const t=expenseBudgetTotals(state.expenseBudgets[key]);return {name:mandatoryMonthTitle(key),plan:t.plan,actual:t.actual}});
  document.getElementById('budgetHistoryChart').innerHTML=budgetSvgBars(history,'Сравнение бюджета по месяцам','план','факт');
  renderBudgetSummary();
  renderTreasuryOverview();
}
function renderBudgetExpenses(){
  const list=document.getElementById('budgetExpenseList'),record=state.expenseBudgets[budgetPeriod];
  list.replaceChildren();document.getElementById('budgetExpenseCount').textContent='('+record.expenses.length+')';
  if(!record.expenses.length){list.textContent='Расходы пока не записаны.';return;}
  record.expenses.map((expense,index)=>({expense,index})).sort((a,b)=>b.expense.date.localeCompare(a.expense.date)||b.index-a.index).forEach(({expense,index})=>{
    const row=document.createElement('div');row.className='budget-expense-row';
    const text=document.createElement('div'),title=document.createElement('strong');title.textContent=budgetMoney(expense.amountCents)+' · '+(allExpenseCategories().find(c=>c.id===expense.category)?.name||"Архивная категория");
    const note=document.createElement('div');note.className='small';note.textContent=expense.date.split('-').reverse().join('.')+(expense.note?' · '+expense.note:'');text.append(title,note);
    const remove=document.createElement('button');remove.className='icon-btn';remove.textContent='×';remove.setAttribute('aria-label','Удалить расход '+budgetMoney(expense.amountCents));
    const key=budgetPeriod;
    remove.onclick=()=>deleteWithUndo(record.expenses,index,()=>{if(budgetPeriod===key)renderBudgetExpenses();renderBudgetCharts()},'Расход удалён');
    row.append(text,remove);list.appendChild(row);
  });
}
function renderExpenseBudget(key){
  if(key)budgetPeriod=key;
  const created=ensureExpenseBudget(budgetPeriod);
  document.getElementById('budgetTitle').textContent=mandatoryMonthTitle(budgetPeriod);
  document.getElementById('budgetMonth').value=budgetPeriod;
  document.getElementById('budgetToday').disabled=budgetPeriod===monthlyFocusPeriod().key;
  const record=state.expenseBudgets[budgetPeriod],body=document.getElementById('budgetRows');body.replaceChildren();
  recordExpenseCategories(record).forEach(category=>{
    const row=document.createElement('tr'),name=document.createElement('th');name.scope='row';name.textContent=category.name+(category.archived?" · архив":"");
    const planCell=document.createElement('td'),input=document.createElement('input');input.type='text';input.inputMode='decimal';input.value=String((record.plans[category.id]??category.planCents)/100);input.setAttribute('aria-label','План на '+category.name+', рублей');
    input.onchange=()=>{
      const value=budgetParseCents(input.value);
      if(value===null){input.value=String((record.plans[category.id]??category.planCents)/100);document.getElementById('budgetExpenseMessage').textContent='План: введи неотрицательную сумму с точностью до копеек.';return;}
      record.plans[category.id]=value;save();renderBudgetCharts();
    };
    planCell.appendChild(input);
    const actual=document.createElement('td');actual.id='budget-actual-'+category.id;
    const rest=document.createElement('td');rest.id='budget-rest-'+category.id;row.append(name,planCell,actual,rest);body.appendChild(row);
  });
  fillExpenseSelect(document.getElementById("budgetExpenseCategory"));
  const date=document.getElementById('budgetExpenseDate'),today=localPlannerDate();
  date.min=budgetPeriod+'-01';date.max=shiftPlannerDate(shiftMandatoryMonth(budgetPeriod,1)+'-01',-1);
  if(date.value.slice(0,7)!==budgetPeriod)date.value=today.slice(0,7)===budgetPeriod?today:budgetPeriod+'-01';
  document.getElementById('budgetExpenseMessage').textContent='';
  renderBudgetExpenses();renderBudgetCharts();
  if(created)save();
}

document.getElementById('budgetExpenseForm').onsubmit=e=>{
  e.preventDefault();
  const amount=document.getElementById('budgetExpenseAmount'),note=document.getElementById('budgetExpenseNote');
  const result=addBudgetExpense(budgetPeriod,{date:document.getElementById('budgetExpenseDate').value,category:document.getElementById('budgetExpenseCategory').value,amount:amount.value,note:note.value});
  if(!result.ok){document.getElementById('budgetExpenseMessage').textContent=result.message;return;}
  save();amount.value='';note.value='';renderBudgetExpenses();renderBudgetCharts();document.getElementById('budgetExpenseMessage').textContent='Расход записан.';amount.focus();
};
document.getElementById('budgetPrev').onclick=()=>renderExpenseBudget(shiftMandatoryMonth(budgetPeriod,-1));
document.getElementById('budgetNext').onclick=()=>renderExpenseBudget(shiftMandatoryMonth(budgetPeriod,1));
document.getElementById('budgetToday').onclick=()=>renderExpenseBudget(monthlyFocusPeriod().key);
document.getElementById('budgetMonth').onchange=e=>{if(/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value))renderExpenseBudget(e.target.value)};


let budgetSummaryYear=monthlyFocusPeriod().key.slice(0,4);
function budgetSummaryData(year){
  const keys=Object.keys(state.expenseBudgets||{}).filter(key=>key.startsWith(year+'-')).sort();
  const months=keys.map(key=>({key,...expenseBudgetTotals(state.expenseBudgets[key])}));
  const categories=allExpenseCategories().map(category=>{
    const plan=months.reduce((sum,month)=>sum+(month.rows.find(r=>r.id===category.id)?.plan??0),0);
    const actual=months.reduce((sum,month)=>sum+(month.rows.find(r=>r.id===category.id)?.actual??0),0);
    return {id:category.id,name:category.name,plan,actual,remaining:plan-actual};
  });
  const plan=months.reduce((sum,m)=>sum+m.plan,0),actual=months.reduce((sum,m)=>sum+m.actual,0);
  return {months,categories,plan,actual,remaining:plan-actual};
}
function budgetTrendSvg(months){
  if(!months.length)return '<p class="small">За этот год пока нет сохранённых месяцев.</p>';
  const width=800,height=320,left=90,right=30,top=35,bottom=75;
  const max=Math.max(1,...months.flatMap(m=>[m.plan,m.actual]));
  const first=Number(months[0].key.slice(5)),last=Number(months.at(-1).key.slice(5)),span=Math.max(1,last-first);
  const x=m=>months.length===1?(width+left-right)/2:left+(Number(m.key.slice(5))-first)/span*(width-left-right);
  const y=v=>height-bottom-v/max*(height-top-bottom);
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Динамика плана и фактических расходов"><title>План и факт по сохранённым месяцам</title>';
  for(let i=0;i<=4;i++){
    const value=max*i/4,yy=y(value);
    svg+='<line stroke-linecap="round" stroke-linejoin="round" x1="'+left+'" x2="'+(width-right)+'" y1="'+yy+'" y2="'+yy+'" stroke="currentColor" opacity=".12"/><text x="'+(left-10)+'" y="'+(yy+4)+'" text-anchor="end" fill="currentColor" font-size="11">'+esc(budgetMoney(Math.round(value)))+'</text>';
  }
  for(const [field,color] of [['plan','var(--budget-plan)'],['actual','var(--budget-actual)']]){
    // Leave gaps when a calendar month has no saved record.
    let previous=null;
    months.forEach(month=>{
      if(previous&&Number(month.key.slice(5))-Number(previous.key.slice(5))===1)svg+='<line stroke-linecap="round" stroke-linejoin="round" x1="'+x(previous)+'" y1="'+y(previous[field])+'" x2="'+x(month)+'" y2="'+y(month[field])+'" stroke="'+color+'" stroke-width="3"/>';
      svg+='<circle cx="'+x(month)+'" cy="'+y(month[field])+'" r="5" fill="'+color+'"><title>'+esc(mandatoryMonthTitle(month.key)+': '+(field==='plan'?'план ':'факт ')+budgetMoney(month[field]))+'</title></circle>';
      previous=month;
    });
  }
  months.forEach(month=>{svg+='<text x="'+x(month)+'" y="'+(height-bottom+25)+'" text-anchor="end" transform="rotate(-35 '+x(month)+' '+(height-bottom+25)+')" fill="currentColor" font-size="12">'+esc(monthNames[Number(month.key.slice(5))-1])+'</text>'});
  return svg+'</svg>';
}
function renderBudgetSummary(){
  const select=document.getElementById('budgetSummaryYear');
  const years=[...new Set([monthlyFocusPeriod().key.slice(0,4),budgetSummaryYear,...Object.keys(state.expenseBudgets||{}).map(key=>key.slice(0,4))])].sort();
  select.innerHTML=years.map(year=>'<option value="'+year+'">'+year+'</option>').join('');select.value=budgetSummaryYear;
  const data=budgetSummaryData(budgetSummaryYear),current=monthlyFocusPeriod().key;
  document.getElementById('budgetSummaryKpis').innerHTML=[['План сохранённых месяцев',data.plan],['Всего потрачено',data.actual],[data.remaining<0?'Общий перерасход':'Общий остаток',Math.abs(data.remaining)]].map(([label,value],i)=>'<div class="budget-kpi'+(i===2&&data.remaining<0?' budget-over-text':'')+'"><span>'+label+'</span><strong>'+budgetMoney(value)+'</strong></div>').join('');
  const cell=(value,negative=false)=>'<td'+(negative?' class="budget-over-text"':'')+'>'+value+'</td>';
  document.getElementById('budgetSummaryMonths').innerHTML=data.months.map(month=>{
    const previousKey=shiftMandatoryMonth(month.key,-1),previousRecord=state.expenseBudgets[previousKey];
    let change='—';
    if(month.key<current&&previousRecord){
      const difference=month.actual-expenseBudgetTotals(previousRecord).actual;
      change=(difference>0?'+':difference<0?'−':'')+budgetMoney(Math.abs(difference));
    }
    const ratio=month.plan?new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(month.actual/month.plan*100)+'%':month.actual?'Без плана':'—';
    const status=month.key>current?' · будущий':month.key===current?' · текущий':'';
    return '<tr><th scope="row">'+mandatoryMonthTitle(month.key)+status+'</th>'+cell(budgetMoney(month.plan))+cell(budgetMoney(month.actual))+cell(budgetMoney(month.plan-month.actual),month.actual>month.plan)+cell(ratio)+cell(change)+'</tr>';
  }).join('');
  document.getElementById('budgetSummaryMonthsFoot').innerHTML='<tr><th>Итого</th>'+cell(budgetMoney(data.plan))+cell(budgetMoney(data.actual))+cell(budgetMoney(data.remaining),data.remaining<0)+cell('—')+cell('—')+'</tr>';
  document.getElementById('budgetSummaryCategoriesHead').innerHTML='<tr><th>Категория</th>'+data.months.map(month=>'<th>'+mandatoryMonthTitle(month.key)+' · факт</th>').join('')+'<th>План всего</th><th>Факт всего</th><th>Остаток</th></tr>';
  document.getElementById('budgetSummaryCategories').innerHTML=data.categories.map(category=>'<tr><th scope="row">'+esc(category.name)+'</th>'+data.months.map(month=>cell(budgetMoney((month.rows.find(r=>r.id===category.id)?.actual??0)))).join('')+cell(budgetMoney(category.plan))+cell(budgetMoney(category.actual))+cell(budgetMoney(category.remaining),category.remaining<0)+'</tr>').join('');
  document.getElementById('budgetSummaryCategoriesFoot').innerHTML='<tr><th>Итого</th>'+data.months.map(month=>cell(budgetMoney(month.actual))).join('')+cell(budgetMoney(data.plan))+cell(budgetMoney(data.actual))+cell(budgetMoney(data.remaining),data.remaining<0)+'</tr>';
}
document.getElementById('budgetSummaryYear').onchange=e=>{budgetSummaryYear=e.target.value;renderBudgetSummary()};


let overviewPeriod=monthlyFocusPeriod().key;
let overviewCalendarMonth=overviewPeriod;
const treasuryPanels=['overview','salary','expenses','payments','funds'];
function selectTreasuryPanel(tab){
  if(!treasuryPanels.includes(tab))return;
  if(tab==='overview'){overviewPeriod=monthlyFocusPeriod().key;renderTreasuryOverview()}
  if(tab==='salary'){salaryPeriod=monthlyFocusPeriod().key;renderSalaryMonth()}
  if(tab==='expenses')renderExpenseBudget(monthlyFocusPeriod().key);
  if(tab==='payments')resetPaymentToToday();
  treasuryPanels.forEach(key=>document.getElementById('treasury-'+key).style.display=tab===key?'block':'none');
  document.querySelectorAll('[data-treasury-tab]').forEach(button=>{
    button.className='btn '+(button.dataset.treasuryTab===tab?'':'secondary');
    button.setAttribute('aria-pressed',String(button.dataset.treasuryTab===tab));
  });
}
function openTreasuryOverview(){selectTreasuryPanel('overview')}
function refreshOverviewCalendar(){
  const current=monthlyFocusPeriod().key;
  if(current!==overviewCalendarMonth){if(overviewPeriod===overviewCalendarMonth)overviewPeriod=current;overviewCalendarMonth=current;renderTreasuryOverview()}
}
setInterval(refreshOverviewCalendar,60000);
window.addEventListener('focus',refreshOverviewCalendar);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshOverviewCalendar()});

function treasuryOverviewData(key){
  const salary=state.salaryMonths?.[key],budget=state.expenseBudgets?.[key];
  const income=salary?salaryMonthTotals(salary):{total:0,filled:0};
  const expenses=budget?expenseBudgetTotals(budget):{plan:activeExpenseCategories().reduce((sum,c)=>sum+c.planCents,0),actual:0};
  return {income:income.total,incomeEntered:income.filled>0,plan:expenses.plan,actual:expenses.actual,balance:income.total-expenses.actual,hasBudget:!!budget};
}
function renderTreasuryOverview(){
  const data=treasuryOverviewData(overviewPeriod);
  document.getElementById('overviewTitle').textContent=mandatoryMonthTitle(overviewPeriod);
  document.getElementById('overviewPicker').value=overviewPeriod;
  document.getElementById('overviewToday').disabled=overviewPeriod===monthlyFocusPeriod().key;
  const cards=[['Доход',data.incomeEntered?budgetMoney(data.income):'Не внесён'],['План расходов',budgetMoney(data.plan)],['Фактические расходы',budgetMoney(data.actual)],['Доход минус расходы',data.incomeEntered?budgetMoney(data.balance):'—']];
  document.getElementById('overviewKpis').innerHTML=cards.map(([label,value],index)=>'<div class="budget-kpi'+(index===3&&data.incomeEntered&&data.balance<0?' budget-over-text':'')+'"><span>'+label+'</span><strong>'+value+'</strong></div>').join('');
  document.getElementById('overviewNote').textContent='Разница учитывает внесённые доходы и расходы этого месяца. Это не баланс банковского счёта. '+(!data.hasBudget?'План показан по исходным нормам; его можно задать в «Расходах».':'');
  const keys=[...new Set([...Object.keys(state.salaryMonths||{}),...Object.keys(state.expenseBudgets||{})])].sort();
  const rows=keys.map(key=>{const d=treasuryOverviewData(key);return {name:mandatoryMonthTitle(key),plan:d.income,actual:d.actual}});
  document.getElementById('overviewChart').innerHTML=rows.length?budgetSvgBars(rows,'Внесённые доходы и фактические расходы по месяцам','доход','расходы'):'<p class="small">Внеси доходы и расходы — здесь появится сравнение.</p>';
  renderFinanceYear();
  if(document.body.dataset.view==="overview")renderBudgetDashboard();
}
document.getElementById('overviewPrev').onclick=()=>{overviewPeriod=shiftMandatoryMonth(overviewPeriod,-1);renderTreasuryOverview()};
document.getElementById('overviewNext').onclick=()=>{overviewPeriod=shiftMandatoryMonth(overviewPeriod,1);renderTreasuryOverview()};
document.getElementById('overviewToday').onclick=()=>{overviewPeriod=monthlyFocusPeriod().key;renderTreasuryOverview()};
document.getElementById('overviewPicker').onchange=e=>{if(/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)){overviewPeriod=e.target.value;renderTreasuryOverview()}};
let pendingPaymentExpense=null;
function paymentCategory(name){
  const text=String(name||'').toLowerCase();
  if(/налог/.test(text))return 'tax';
  if(/нпф/.test(text))return 'npf';
  if(/интернет/.test(text))return 'internet';
  if(/коммун/.test(text))return 'utilities';
  if(/chat|чат/.test(text))return 'chatgpt';
  if(/\bll\b|^лл$/.test(text))return 'll';
  return 'unexpected';
}
function paymentLinkedExpense(payment,key){
  const link=payment.expenseLinks?.[key];
  return !!link&&!!state.expenseBudgets?.[key]?.expenses.some(expense=>expense.id===link);
}
function offerPaymentExpense(payment,key){
  if(paymentLinkedExpense(payment,key)){toast('Этот платёж уже есть в расходах');return;}
  pendingPaymentExpense={payment,key};
  const category=paymentCategory(payment.name);
  const select=document.getElementById('paymentExpenseCategory');select.replaceChildren();
  fillExpenseSelect(select);if(activeExpenseCategories().some(c=>c.id===category))select.value=category;
  const today=localPlannerDate(),date=document.getElementById('paymentExpenseDate');
  date.value=today.slice(0,7)===key?today:key+'-01';date.min=key+'-01';date.max=shiftPlannerDate(shiftMandatoryMonth(key,1)+'-01',-1);
  const plan=state.expenseBudgets?.[key]?.plans?.[category]??(activeExpenseCategories().find(c=>c.id===category)?.planCents??0);
  document.getElementById('paymentExpenseAmount').value=plan?String(plan/100):'';
  document.getElementById('paymentExpenseTitle').textContent=payment.name+' · '+mandatoryMonthTitle(key);
  document.getElementById('paymentExpenseMessage').textContent='';
  document.getElementById('paymentExpenseDialog').showModal();
}
function recordPaymentExpense(payment,key,entry){
  if(paymentLinkedExpense(payment,key))return {ok:false,message:'Этот платёж уже записан в расходах.'};
  const result=addBudgetExpense(key,entry);if(!result.ok)return result;
  if(!payment.expenseLinks)payment.expenseLinks={};
  const expense=state.expenseBudgets[key].expenses.at(-1);
  payment.expenseLinks[key]=expense.id;
  return {ok:true};
}
function closePaymentExpense(){document.getElementById('paymentExpenseDialog').close();pendingPaymentExpense=null}
document.getElementById('paymentExpenseClose').onclick=closePaymentExpense;
document.getElementById('paymentExpenseSkip').onclick=closePaymentExpense;
document.getElementById('paymentExpenseDialog').addEventListener('cancel',()=>{pendingPaymentExpense=null});
document.getElementById('paymentExpenseForm').onsubmit=e=>{
  e.preventDefault();if(!pendingPaymentExpense)return;
  const {payment,key}=pendingPaymentExpense;
  if(!state.treasury.payments.includes(payment)){closePaymentExpense();toast('Платёж изменился. Открой его заново.');return;}
  const result=recordPaymentExpense(payment,key,{date:document.getElementById('paymentExpenseDate').value,category:document.getElementById('paymentExpenseCategory').value,amount:document.getElementById('paymentExpenseAmount').value,note:'Обязательный платёж: '+payment.name});
  if(!result.ok){document.getElementById('paymentExpenseMessage').textContent=result.message;return;}
  save();closePaymentExpense();renderExpenseBudget();toast('Оплата добавлена в расходы');
};


const initialHouseplants=[{"id":"plant-chestnut","name":"Каштан комнатный","botanical":"Castanospermum australe — предполагаемый вид","image":"./assets/plants/chestnut.webp","about":"Австралийский каштан с глянцевыми перистыми листьями. Название условное: это не обычный уличный каштан.","light":"Яркий рассеянный свет, без обжигающего полуденного солнца.","water":"Дай верхней части грунта подсохнуть; затем полей и слей воду из поддона. Зимой проверяй грунт, поливай реже.","climate":"Ориентир 18–24 °C. Береги от холодных сквозняков и близкой батареи.","feeding":"Подкормка для комнатных растений в период активного роста по инструкции; зимой при остановке роста — пауза.","repot":"Рыхлый, хорошо дренируемый грунт; горшок с отверстиями. Пересаживай, когда корни заполнят ёмкость.","notes":"Вид не подтверждён фото. Семена токсичны — держи вне доступа котов и детей.","sources":[{"label":"Уход: PLNTS","url":"https://plnts.com/en/care/houseplants-family/castano"},{"label":"О токсичности семян","url":"https://www.poisonsinfo.health.qld.gov.au/plants-and-mushrooms/black-bean-castanospermum-australe"}]},{"id":"plant-chamaedorea","name":"Хамедорея","botanical":"Chamaedorea elegans — типичный комнатный вид","image":"./assets/plants/chamaedorea.webp","about":"Медленнорастущая комнатная пальма с тонкими перистыми листьями.","light":"Рассеянный свет или лёгкая полутень. Прямое летнее солнце может обжечь листья.","water":"Поливай после подсыхания поверхности грунта. Не оставляй воду в кашпо; зимой полив реже.","climate":"В росте предпочитает 20–27 °C. Не ставь вплотную к батарее; сухой воздух подсушивает кончики.","feeding":"Сбалансированная жидкая подкормка примерно раз в месяц весной и летом, по инструкции.","repot":"Лёгкий дренируемый субстрат. Пересадка весной, когда корням тесно; новый горшок лишь немного больше.","notes":"Протирай листья от пыли. Сухие кончики не означают автоматически, что нужно больше поливать.","sources":[{"label":"Уход: RHS","url":"https://www.rhs.org.uk/plants/chamaedorea/growing-guide"}]},{"id":"plant-pachira","name":"Пахира","botanical":"Pachira aquatica — ориентир для карточки","image":"./assets/plants/pachira.webp","about":"Тропическое деревце с пальчатыми листьями; стволы часто продаются заплетёнными.","light":"Светлое место с рассеянным светом; переносит полутень.","water":"Проверяй влажность грунта перед поливом: он не должен постоянно оставаться мокрым. Сливай воду из кашпо.","climate":"Тёплое защищённое место без холодных сквозняков.","feeding":"Подкармливай при активном росте удобрением для комнатных растений по инструкции; не подкармливай пересушенные корни.","repot":"Рыхлый, свободно пропускающий воду субстрат и дренажные отверстия. Не бери горшок сильно больше корневого кома.","notes":"Осматривай листья и ствол на щитовку и паутинного клеща. Объём полива зависит от горшка, света и сезона.","sources":[{"label":"Уход: RHS","url":"https://www.rhs.org.uk/plants/12078/pachira-aquatica/details"},{"label":"Общие правила: RHS","url":"https://www.rhs.org.uk/plants/types/houseplants/growing-guide"}]},{"id":"plant-peperomia","name":"Пеперомия","botanical":"Peperomia spp.; иллюстрация — P. obtusifolia","image":"./assets/plants/peperomia.webp","about":"Компактное растение с декоративными листьями. Видов много: карточка даёт общий ориентир.","light":"Яркий рассеянный свет; береги от прямого летнего солнца.","water":"Давай грунту частично просохнуть и проверяй его пальцем. Не поливай по календарю; зимой реже.","climate":"Тёплая комната, ориентир 18–30 °C; без сквозняков и жара батареи.","feeding":"В активный рост — жидкое удобрение в половинной концентрации примерно раз в две недели; сверяйся с инструкцией.","repot":"Рыхлый субстрат для комнатных растений с разрыхлителем. Небольшой горшок; пересадка по заполнению корнями.","notes":"Вид не подтверждён: для суккулентных пеперомий нужен более быстро просыхающий грунт. Главный риск — перелив.","sources":[{"label":"Уход: RHS","url":"https://www.rhs.org.uk/plants/peperomia/how-to-grow-peperomia"}]}];
const plantFieldNames=[["name","Название"],["botanical","Вид / сорт"],["about","Кратко о растении"],["light","Свет"],["water","Полив"],["climate","Температура и воздух"],["feeding","Подкормка"],["repot","Грунт и пересадка"],["notes","Мои заметки"]];
let editingPlantId=null;
function ensureHouseplants(){
  if(Array.isArray(state.houseplants))return false;
  state.houseplants=clone(initialHouseplants);
  save();
  if(window.MagicPlannerCloud)save();
  return true;
}
function storeHouseplant(values,id){
  const name=String(values.name||'').trim();
  if(!name)return false;
  ensureHouseplants();
  const index=id?state.houseplants.findIndex(plant=>plant.id===id):-1;
  if(id&&index<0)return false;
  const previous=index>=0?state.houseplants[index]:{};
  const record={...previous,id:id||crypto.randomUUID(),sources:previous.sources||[],image:values.image??previous.image??''};
  plantFieldNames.forEach(([key])=>record[key]=String(values[key]||'').trim().slice(0,key==='name'||key==='botanical'?200:2000));
  if(index>=0)state.houseplants[index]=record;else state.houseplants.push(record);
  return true;
}
function renderHouseplants(){
  ensureHouseplants();
  const grid=document.getElementById('plantsGrid');grid.replaceChildren();
  if(!state.houseplants.length){const p=document.createElement('p');p.className='small';p.textContent='Добавь растение кнопкой «+».';grid.appendChild(p)}
  state.houseplants.forEach((plant,index)=>{
    const card=document.createElement('article');card.className='plant-card';
    if(plant.image){const image=document.createElement('img');image.className='plant-image';image.src=plant.image;image.alt='Иллюстрация: '+plant.name;image.loading='lazy';image.width=640;image.height=640;card.appendChild(image)}
    else{const placeholder=document.createElement('div');placeholder.className='plant-image plant-image-empty';placeholder.textContent='♧';card.appendChild(placeholder)}
    const content=document.createElement('div');content.className='plant-content';
    const title=document.createElement('h3');title.textContent=plant.name;
    const botanical=document.createElement('p');botanical.className='small';botanical.textContent=plant.botanical||'Моё растение';
    const about=document.createElement('p');about.textContent=plant.about||'Добавь описание через «Изменить».';
    content.append(title,botanical,about);
    const care=document.createElement('dl');
    plantFieldNames.slice(3).forEach(([key,label])=>{
      if(!plant[key])return;
      const term=document.createElement('dt'),description=document.createElement('dd');
      term.textContent=label;description.textContent=plant[key];care.append(term,description);
    });content.appendChild(care);
    if(plant.sources?.length){
      const links=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Источники ухода';links.appendChild(summary);
      plant.sources.forEach(source=>{const link=document.createElement('a');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=source.label;links.appendChild(link)});content.appendChild(links);
    }
    const actions=document.createElement('div');actions.className='plant-actions';
    const edit=document.createElement('button');edit.className='btn secondary';edit.textContent='Изменить';edit.onclick=()=>openPlantDialog(plant.id);
    const remove=document.createElement('button');remove.className='btn ghost';remove.textContent='Удалить';remove.setAttribute('aria-label','Удалить растение '+plant.name);
    remove.onclick=()=>deleteWithUndo(state.houseplants,index,renderHouseplants,'Растение удалено');
    actions.append(edit,remove);content.appendChild(actions);card.appendChild(content);grid.appendChild(card);
  });
}
function openPlantDialog(id){
  plannerPlantImageJob++;document.getElementById('savePlant').disabled=false;
  ensureHouseplants();editingPlantId=id||null;
  const plant=id?state.houseplants.find(plant=>plant.id===id):{};
  if(!plant)return;
  document.getElementById('plantDialogTitle').textContent=id?'Изменить растение':'Новое растение';
  plantFieldNames.forEach(([key])=>document.getElementById('plantField-'+key).value=plant[key]||'');
  document.getElementById('plantPhoto').value='';document.getElementById('plantFormMessage').textContent='';
  document.getElementById('plantDialog').showModal();
}
function closePlantDialog(){document.getElementById('plantDialog').close();editingPlantId=null}
document.getElementById('addPlant').onclick=()=>openPlantDialog();
document.getElementById('closePlantDialog').onclick=closePlantDialog;
document.getElementById('cancelPlantDialog').onclick=closePlantDialog;
document.getElementById('plantDialog').addEventListener('cancel',()=>{editingPlantId=null;plannerPlantImageJob++;});
document.getElementById('plantDialog').addEventListener('close',()=>{editingPlantId=null;plannerPlantImageJob++;});
document.getElementById('plantForm').onsubmit=async e=>{
  e.preventDefault();
  const id=editingPlantId,values=Object.fromEntries(plantFieldNames.map(([key])=>[key,document.getElementById('plantField-'+key).value]));
  const observed=plannerImageScope(),job=++plannerPlantImageJob;
  const button=document.getElementById('savePlant');button.disabled=true;
  try{
    const photo=document.getElementById('plantPhoto').files[0];
    if(photo)values.image=await resizeImage(photo,700);
    if(observed!==plannerImageScope()||job!==plannerPlantImageJob||!document.getElementById('plantDialog').open)return;
    if(!storeHouseplant(values,id)){document.getElementById('plantFormMessage').textContent='Укажи название. Если растение удалено на другом устройстве, открой карточку заново.';return;}
    save();closePlantDialog();renderHouseplants();toast('Растение сохранено');
  }catch(error){if(observed===plannerImageScope()&&job===plannerPlantImageJob)document.getElementById('plantFormMessage').textContent='Не удалось прочитать фото. Попробуй другое изображение.'}
  finally{if(job===plannerPlantImageJob)button.disabled=false}
};


/* 52 strictly positive distinct amounts in integer kopecks, with an exact target sum. */
function savings52Shuffle(values,random=Math.random){
  const result=values.slice();
  for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]]}
  return result;
}
function savings52Amounts(total,weeks=52,random=Math.random){
  const minimum=weeks*(weeks+1)/2;
  if(!Number.isInteger(weeks)||weeks<1||weeks>260||!Number.isSafeInteger(total)||total<minimum||total>100000000000)return null;
  const unit=[10000,1000,100,1].find(unit=>total>=minimum*unit);
  const extra=total-minimum*unit,baseExtra=Math.floor(extra/(weeks*unit))*unit;
  const remainder=extra-baseExtra*weeks,units=Math.floor(remainder/unit),last=remainder%unit;
  const values=Array.from({length:weeks},(_,i)=>(i+1)*unit+baseExtra+(i>=weeks-units?unit:0)+(i===weeks-1?last:0));
  return savings52Shuffle(values,random);
}
function savings52Create(total,weeks=52,name=''){
  const amounts=savings52Amounts(total,weeks);if(!amounts)return null;
  return {id:crypto.randomUUID(),name:name||'Моя копилка',weeks,targetCents:total,createdAt:new Date().toISOString(),cells:amounts.map((amountCents,index)=>({number:index+1,amountCents,done:false,paidDate:''})),order:savings52Shuffle(Array.from({length:weeks},(_,i)=>i)),cursor:0,pending:null,marks:[]};
}
function savings52Totals(challenge){
  const done=challenge.cells.filter(cell=>cell.done);
  const saved=done.reduce((sum,cell)=>sum+cell.amountCents,0);
  return {saved,count:done.length,remaining:challenge.targetCents-saved};
}
function savings52Pick(challenge){
  if(challenge.pending!==null&&!challenge.cells[challenge.pending].done)return challenge.pending;
  challenge.pending=null;
  while(challenge.cursor<challenge.order.length){
    const index=challenge.order[challenge.cursor++];
    if(!challenge.cells[index].done){challenge.pending=index;return index}
  }
  // Only manually undone cells can remain after the draw order is exhausted.
  const index=challenge.cells.findIndex(cell=>!cell.done);
  if(index>=0){challenge.pending=index;return index}
  return null;
}
function savings52Mark(challenge,index){
  const cell=challenge.cells[index];if(!cell||cell.done)return false;
  cell.done=true;cell.paidDate=localPlannerDate();challenge.marks.push(index);
  if(challenge.pending===index)challenge.pending=null;
  return true;
}
function savings52UndoMark(challenge){
  const index=challenge.marks.pop();if(index===undefined)return false;
  challenge.cells[index].done=false;challenge.cells[index].paidDate='';
  if(challenge.pending===null)challenge.pending=index;
  return true;
}
function ensureSavings52(){
  if(!state.savings52||typeof state.savings52!=='object')state.savings52={active:null,history:[]};
  const model=state.savings52;
  if(!Array.isArray(model.history))model.history=[];
  if(!Array.isArray(model.pots))model.pots=[];
  // Adopt the old single active challenge without touching its cells, marks or draw order.
  if(model.active&&!model.pots.some(p=>p.id===model.active.id))model.pots.push(model.active);
  if(!model.activeId)model.activeId=model.active?.id||model.pots[0]?.id||null;
  model.active=model.pots.find(p=>p.id===model.activeId)||model.pots[0]||null;
  model.activeId=model.active?.id||null;
}
function renderSavings52(){
  document.getElementById('savings52Season').textContent=monthlyFocusPeriod().label+' · моя копилка';
  ensureSavings52();const challenge=state.savings52.active;
  renderSavingsPotPicker();
  document.getElementById('savingsCellCount').textContent=challenge?challenge.cells.length+' недель · '+challenge.cells.length+' ячеек':'Выбирай срок сама';
  document.getElementById('savings52Active').hidden=!challenge;
  document.getElementById('savings52Message').textContent=challenge?'Сумма всех ячеек точно равна цели. Для другой цели добавь ещё одну копилку — прогресс каждой сохраняется отдельно.':'Впиши цель и число недель — суммы распределятся автоматически. Каждая копилка независима.';
  if(challenge){
    const totals=savings52Totals(challenge),percent=totals.saved/challenge.targetCents*100;
    document.getElementById('savings52Stats').innerHTML=[['Цель',budgetMoney(challenge.targetCents)],['Уже отложено',budgetMoney(totals.saved)],['Осталось',budgetMoney(totals.remaining)]].map(([label,value])=>'<div class="budget-kpi"><span>'+label+'</span><strong>'+value+'</strong></div>').join('');
    document.getElementById('savings52ProgressFill').style.width=percent+'%';
    const progress=document.getElementById('savings52Progress');progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','100');progress.setAttribute('aria-valuenow',String(Math.round(percent)));progress.setAttribute('aria-valuetext',totals.count+' из '+challenge.cells.length+' ячеек, '+budgetMoney(totals.saved));
    const pending=challenge.pending!==null?challenge.cells[challenge.pending]:null;
    document.getElementById('savings52Picked').textContent=totals.count===challenge.cells.length?'Все ячейки закрыты. Цель достигнута!':pending&&!pending.done?'Выпала № '+pending.number+' — '+budgetMoney(pending.amountCents):'Закрыто '+totals.count+' из '+challenge.cells.length+'. Выбери следующую ячейку.';
    const draw=document.getElementById('savings52Draw');draw.disabled=totals.count===challenge.cells.length||!!(pending&&!pending.done);draw.textContent=pending&&!pending.done?'Отметь выбранную ячейку':'◇ Выбрать ячейку';
    document.getElementById('savings52Undo').disabled=!challenge.marks.length;
    const grid=document.getElementById('savings52Grid');grid.replaceChildren();
    challenge.cells.forEach((cell,index)=>{
      const button=document.createElement('button');button.type='button';button.className='savings52-cell'+(cell.done?' savings52-done':'')+(challenge.pending===index?' savings52-selected':'');
      button.setAttribute('aria-pressed',String(cell.done));button.setAttribute('aria-label','Ячейка '+cell.number+', '+budgetMoney(cell.amountCents)+(cell.done?', внесено '+cell.paidDate:challenge.pending===index?', выбрана':''));
      button.disabled=cell.done;
      const number=document.createElement('span');number.className='savings52-number';number.textContent='№ '+cell.number;
      const amount=document.createElement('strong');amount.textContent=budgetMoney(cell.amountCents);
      const status=document.createElement('span');status.className='small';status.textContent=cell.done?'✓ '+cell.paidDate.split('-').reverse().join('.'):challenge.pending===index?'Выбрана':'';
      button.append(number,amount,status);
      button.onclick=()=>{if(savings52Mark(challenge,index)){save();renderSavings52()}};
      grid.appendChild(button);
    });
  }
  const history=state.savings52.history;
  document.getElementById('savings52History').hidden=!history.length;
  const list=document.getElementById('savings52HistoryList');list.replaceChildren();
  history.slice().reverse().forEach(item=>{
    const totals=savings52Totals(item),row=document.createElement('p');
    row.textContent=(item.name||'Копилка')+' · цель '+budgetMoney(item.targetCents)+' · отложено '+budgetMoney(totals.saved)+' · '+totals.count+'/'+item.cells.length+' · '+String(item.createdAt).slice(0,10).split('-').reverse().join('.');
    const remove=document.createElement('button');remove.className='btn ghost';remove.textContent='Удалить';remove.onclick=()=>{const index=state.savings52.history.findIndex(p=>p.id===item.id);if(index>=0&&confirm('Удалить архивную копилку? Удаление можно отменить.'))deleteWithUndo(state.savings52.history,index,renderSavings52,'Архивная копилка удалена')};
    row.appendChild(remove);list.appendChild(row);
  });
}
document.getElementById('savings52Form').onsubmit=e=>{
  e.preventDefault();ensureSavings52();
  const total=budgetParseCents(document.getElementById('savings52Target').value),weeks=Number(document.getElementById('savingsWeeks').value);
  const minimum=weeks*(weeks+1)/2;
  if(!Number.isInteger(weeks)||weeks<1||weeks>260){document.getElementById('savings52Message').textContent='Выбери от 1 до 260 недель.';return;}
  if(total===null||total<minimum){document.getElementById('savings52Message').textContent='Для '+weeks+' разных положительных сумм нужно не менее '+budgetMoney(minimum)+'.';return;}
  const name=document.getElementById('savingsPotName').value.trim().slice(0,100)||'Копилка '+(state.savings52.pots.length+1);
  const challenge=savings52Create(total,weeks,name);if(!challenge)return;
  state.savings52.pots.push(challenge);state.savings52.activeId=challenge.id;state.savings52.active=challenge;
  save();renderSavings52();document.getElementById('savings52Form').hidden=true;document.getElementById('savings52Target').value='';document.getElementById('savingsPotName').value='';
};
document.getElementById('savings52Draw').onclick=()=>{
  const challenge=state.savings52.active;if(!challenge)return;
  const selected=savings52Pick(challenge);save();renderSavings52();
  if(selected!==null)document.getElementById('savings52Grid').children[selected]?.focus();
};
document.getElementById('savings52Undo').onclick=()=>{const challenge=state.savings52.active;if(challenge&&savings52UndoMark(challenge)){save();renderSavings52()}};


function renderSavingsPotPicker(){
  const picker=document.getElementById('savingsPotPicker');picker.replaceChildren();
  state.savings52.pots.forEach(pot=>{
    const option=document.createElement('option'),totals=savings52Totals(pot);option.value=pot.id;option.textContent=(pot.name||'Копилка')+' · '+budgetMoney(pot.targetCents)+' · '+totals.count+'/'+pot.cells.length;picker.appendChild(option);
  });
  picker.value=state.savings52.activeId||'';picker.disabled=!state.savings52.pots.length;
  if(!state.savings52.pots.length)document.getElementById('savings52Form').hidden=false;
}
document.getElementById('savingsPotPicker').onchange=e=>{
  state.savings52.activeId=e.target.value;state.savings52.active=state.savings52.pots.find(p=>p.id===e.target.value)||null;save();renderSavings52();
};
document.getElementById('addSavingsPot').onclick=()=>{document.getElementById('savings52Form').hidden=false;document.getElementById('savingsPotName').focus()};
document.getElementById('archiveSavingsPot').onclick=()=>{
  ensureSavings52();const model=state.savings52,pot=model.active;if(!pot)return;
  if(!confirm('Убрать «'+(pot.name||'Копилка')+'» в архив? Все отметки сохранятся.'))return;
  model.history.push(clone(pot));model.pots.splice(model.pots.findIndex(p=>p.id===pot.id),1);model.active=null;model.activeId=model.pots[0]?.id||null;save();renderSavings52();
};
document.querySelectorAll('[data-savings-panel]').forEach(button=>button.onclick=()=>{
  const ofz=button.dataset.savingsPanel==='ofz';
  document.getElementById('savingsPotsPanel').hidden=ofz;document.getElementById('savingsOfzPanel').hidden=!ofz;
  document.querySelectorAll('[data-savings-panel]').forEach(b=>b.className='btn '+(b===button?'':'secondary'));
  if(ofz)renderOfzYear();
});
let ofzYear=Number(monthlyFocusPeriod().key.slice(0,4)),editingOfzId=null;
function ensureOfzYear(year){
  if(!state.ofzYears||typeof state.ofzYears!=='object')state.ofzYears={};
  if(!state.ofzYears[year]){
    const previous=Object.keys(state.ofzYears).map(Number).filter(y=>y<year).sort((a,b)=>a-b).at(-1);
    const old=previous?state.ofzYears[previous]:null;
    state.ofzYears[year]={holdings:old?old.holdings.map(h=>({...clone(h),received:{}})):[],goalCents:old?.goalCents??100000};
  }return state.ofzYears[year];
}
function ofzTotals(record){
  const months=Array.from({length:12},()=>({plan:0,actual:0}));
  record.holdings.forEach(h=>{
    const coupon=h.quantity*h.couponCents;
    h.months.forEach(m=>{months[m].plan+=coupon;const received=h.received?.[m];if(received)months[m].actual+=typeof received==='object'?received.amountCents:coupon});
  });
  return {months,plan:months.reduce((a,m)=>a+m.plan,0),actual:months.reduce((a,m)=>a+m.actual,0),quantity:record.holdings.reduce((a,h)=>a+h.quantity,0)};
}
function renderOfzYear(){
  const record=ensureOfzYear(ofzYear),totals=ofzTotals(record);
  document.getElementById('ofzYearTitle').textContent=String(ofzYear);
  document.getElementById('ofzThisYear').disabled=ofzYear===Number(monthlyFocusPeriod().key.slice(0,4));
  document.getElementById('ofzKpis').innerHTML=[['Выпусков',record.holdings.length],['Облигаций, шт.',totals.quantity],['Купоны за год · расчёт',budgetMoney(totals.plan)],['Получено по отметкам',budgetMoney(totals.actual)]].map(([label,value])=>'<div class="budget-kpi"><span>'+label+'</span><strong>'+value+'</strong></div>').join('');
  document.getElementById('ofzHead').innerHTML='<tr><th>ОФЗ / счёт</th><th>Шт.</th><th>Купон на 1 шт.</th><th>Срок / погашение</th>'+monthNames.map(m=>'<th>'+m+'</th>').join('')+'<th>Цель купона</th><th>Изменить</th></tr>';
  const body=document.getElementById('ofzBody');body.replaceChildren();
  record.holdings.forEach((h,index)=>{
    const row=document.createElement('tr'),title=document.createElement('th');title.scope='row';title.textContent=h.code+(h.account?' · '+h.account:'');row.appendChild(title);
    [String(h.quantity),budgetMoney(h.couponCents),h.maturity||'—'].forEach(value=>{const cell=document.createElement('td');cell.textContent=value;row.appendChild(cell)});
    for(let month=0;month<12;month++){
      const cell=document.createElement('td');
      if(h.months.includes(month)){
        const label=document.createElement('label');label.className='ofz-month-cell';
        const value=document.createElement('span');value.textContent=budgetMoney(h.quantity*h.couponCents);
        const check=document.createElement('input');check.type='checkbox';check.checked=!!h.received?.[month];check.setAttribute('aria-label','Получен купон '+h.code+': '+monthNames[month]+' '+ofzYear);
        check.onchange=()=>{if(!h.received)h.received={};h.received[month]=check.checked?{amountCents:h.quantity*h.couponCents,date:localPlannerDate()}:null;save();renderOfzYear()};
        label.append(value,check);cell.appendChild(label);
      }else cell.textContent='—';
      row.appendChild(cell);
    }
    const goal=document.createElement('td');goal.textContent=h.quantity*h.couponCents>=record.goalCents?'✓ '+budgetMoney(h.quantity*h.couponCents):budgetMoney(h.quantity*h.couponCents)+' / '+budgetMoney(record.goalCents);row.appendChild(goal);
    const actions=document.createElement('td'),edit=document.createElement('button'),remove=document.createElement('button');edit.className='btn ghost';edit.textContent='Изменить';edit.onclick=()=>openOfzDialog(h.id);remove.className='btn ghost';remove.textContent='Удалить';remove.setAttribute('aria-label','Удалить выпуск '+h.code);remove.onclick=()=>{if(confirm('Удалить ОФЗ '+h.code+' за '+ofzYear+' год? Удаление можно отменить.'))deleteWithUndo(record.holdings,index,renderOfzYear,'Выпуск ОФЗ удалён')};actions.append(edit,remove);row.appendChild(actions);body.appendChild(row);
  });
  if(!record.holdings.length){const row=document.createElement('tr'),cell=document.createElement('td');cell.colSpan=18;cell.textContent='Пока 0 ОФЗ. Нажми «+ ОФЗ», когда добавишь первый выпуск.';row.appendChild(cell);body.appendChild(row)}
  document.getElementById('ofzFoot').innerHTML='<tr><th>Итого</th><td>'+totals.quantity+'</td><td colspan="2"></td>'+totals.months.map(m=>'<td>'+budgetMoney(m.plan)+'</td>').join('')+'<td colspan="2">'+budgetMoney(totals.plan)+' за год</td></tr>';
  document.getElementById('ofzCouponGoal').value=String(record.goalCents/100);
  const ready=record.holdings.filter(h=>h.quantity*h.couponCents>=record.goalCents).length;
  document.getElementById('ofzGoalSummary').textContent=record.holdings.length?'Цель достигнута по '+ready+' из '+record.holdings.length+' выпусков.':'Цель пока не оценивается: портфель пуст.';
  document.getElementById('ofzChart').innerHTML=budgetSvgBars(totals.months.map((m,i)=>({...m,name:monthNames[i]})),'Купоны по месяцам '+ofzYear,'расчёт','получено');
}
function openOfzDialog(id){
  const record=ensureOfzYear(ofzYear),h=id?record.holdings.find(h=>h.id===id):{};if(!h)return;
  editingOfzId=id||null;document.getElementById('ofzDialogTitle').textContent=id?'Изменить ОФЗ':'Добавить ОФЗ';
  document.getElementById('ofzCode').value=h.code||'';document.getElementById('ofzAccount').value=h.account||'';document.getElementById('ofzQuantity').value=h.quantity||0;document.getElementById('ofzCoupon').value=h.couponCents===undefined?'':String(h.couponCents/100);document.getElementById('ofzMaturity').value=h.maturity||'';
  document.querySelectorAll('#ofzPaymentMonths input').forEach(input=>input.checked=(h.months||[]).includes(Number(input.value)));
  document.getElementById('ofzFormMessage').textContent='';document.getElementById('ofzDialog').showModal();
}
monthNames.forEach((name,index)=>{const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=String(index);label.append(input,document.createTextNode(name));document.getElementById('ofzPaymentMonths').appendChild(label)});
document.getElementById('addOfz').onclick=()=>openOfzDialog();
document.getElementById('ofzClose').onclick=document.getElementById('ofzCancel').onclick=()=>document.getElementById('ofzDialog').close();
document.getElementById('ofzForm').onsubmit=e=>{
  e.preventDefault();const record=ensureOfzYear(ofzYear),quantity=Number(document.getElementById('ofzQuantity').value),coupon=budgetParseCents(document.getElementById('ofzCoupon').value),code=document.getElementById('ofzCode').value.trim();
  if(!code||!Number.isInteger(quantity)||quantity<0||quantity>10000000||coupon===null||!Number.isSafeInteger(quantity*coupon)){document.getElementById('ofzFormMessage').textContent='Проверь номер, целое количество и неотрицательную сумму купона.';return;}
  const old=editingOfzId?record.holdings.find(h=>h.id===editingOfzId):null;if(editingOfzId&&!old){document.getElementById('ofzFormMessage').textContent='Выпуск удалён. Открой форму заново.';return;}
  const holding={id:old?.id||crypto.randomUUID(),code,account:document.getElementById('ofzAccount').value.trim(),quantity,couponCents:coupon,maturity:document.getElementById('ofzMaturity').value.trim(),months:Array.from(document.querySelectorAll('#ofzPaymentMonths input:checked')).map(i=>Number(i.value)),received:old?.received||{}};
  if(old)record.holdings[record.holdings.indexOf(old)]=holding;else record.holdings.push(holding);
  save();document.getElementById('ofzDialog').close();renderOfzYear();
};
document.getElementById('ofzCouponGoal').onchange=e=>{const goal=budgetParseCents(e.target.value);if(goal===null){renderOfzYear();return;}ensureOfzYear(ofzYear).goalCents=goal;save();renderOfzYear()};
document.getElementById('ofzPrevYear').onclick=()=>{ofzYear--;renderOfzYear()};
document.getElementById('ofzNextYear').onclick=()=>{ofzYear++;renderOfzYear()};
document.getElementById('ofzThisYear').onclick=()=>{ofzYear=Number(monthlyFocusPeriod().key.slice(0,4));renderOfzYear()};


let editingSavingsPotId=null;
function savingsPotRebalance(pot,total,name){
  if(!Number.isSafeInteger(total)||total<1||total>100000000000)return {ok:false,message:'Проверь сумму цели.'};
  if(total===pot.targetCents){pot.name=name;return {ok:true};}
  const totals=savings52Totals(pot),open=pot.cells.filter(cell=>!cell.done);
  if(!open.length)return {ok:false,message:'Все ячейки уже закрыты. Для новой суммы создай новую копилку.'};
  if(total<=totals.saved)return {ok:false,message:'Новая цель должна быть больше уже отложенной суммы '+budgetMoney(totals.saved)+'.'};
  const remaining=total-totals.saved,blocked=new Set(pot.cells.filter(cell=>cell.done).map(cell=>cell.amountCents));
  let amounts=savings52Amounts(remaining,open.length);
  if(!amounts)return {ok:false,message:'Для '+open.length+' разных открытых ячеек не хватает суммы сверх уже отложенного. Увеличь цель.'};
  if(amounts.some(amount=>blocked.has(amount))){
    // Build the smallest allowed sequence, then assign the exact remaining difference.
    let next=1;const base=[];
    while(base.length<open.length){if(!blocked.has(next))base.push(next);next++}
    const minimum=base.reduce((sum,amount)=>sum+amount,0);
    if(remaining<minimum)return {ok:false,message:'Для разных положительных сумм с учётом закрытых ячеек нужно увеличить цель.'};
    const last=base.length-1;base[last]+=remaining-minimum;
    if(blocked.has(base[last])){
      let found=false;
      if(last>0){
        const maxDelta=Math.floor((base[last]-base[last-1]-1)/2),limit=Math.min(maxDelta,2*blocked.size+1);
        for(let delta=1;delta<=limit;delta++){
          if(!blocked.has(base[last-1]+delta)&&!blocked.has(base[last]-delta)){base[last-1]+=delta;base[last]-=delta;found=true;break;}
        }
      }
      if(!found)return {ok:false,message:'При этой цели суммы совпадают с закрытыми ячейками. Выбери немного другую сумму.'};
    }
    amounts=savings52Shuffle(base);
  }
  if(new Set(amounts).size!==amounts.length||amounts.some(amount=>blocked.has(amount))||amounts.reduce((sum,amount)=>sum+amount,0)!==remaining)return {ok:false,message:'Не удалось точно распределить цель. Попробуй другую сумму.'};
  open.forEach((cell,index)=>cell.amountCents=amounts[index]);
  pot.targetCents=total;pot.name=name;
  return {ok:true};
}
function openEditSavingsPot(){
  ensureSavings52();const pot=state.savings52.active;if(!pot)return;
  editingSavingsPotId=pot.id;
  document.getElementById('editSavingsPotName').value=pot.name||'Моя копилка';
  document.getElementById('editSavingsPotTarget').value=String(pot.targetCents/100);
  document.getElementById('editSavingsPotInfo').textContent='Уже отложено '+budgetMoney(savings52Totals(pot).saved)+'. Отмеченные взносы, даты и '+pot.cells.length+' ячеек сохранятся; изменятся только суммы незакрытых ячеек.';
  document.getElementById('editSavingsPotError').textContent='';
  document.getElementById('editSavingsPotDialog').showModal();
}
document.getElementById('editSavingsPot').onclick=openEditSavingsPot;
document.getElementById('closeEditSavingsPot').onclick=document.getElementById('cancelEditSavingsPot').onclick=()=>document.getElementById('editSavingsPotDialog').close();
document.getElementById('editSavingsPotForm').onsubmit=e=>{
  e.preventDefault();ensureSavings52();
  const pot=state.savings52.pots.find(p=>p.id===editingSavingsPotId),name=document.getElementById('editSavingsPotName').value.trim(),total=budgetParseCents(document.getElementById('editSavingsPotTarget').value);
  if(!pot||!name){document.getElementById('editSavingsPotError').textContent='Укажи название. Если копилка удалена, открой её заново.';return;}
  const result=savingsPotRebalance(pot,total,name);
  if(!result.ok){document.getElementById('editSavingsPotError').textContent=result.message;return;}
  save();document.getElementById('editSavingsPotDialog').close();renderSavings52();toast('Цель изменена, внесённые суммы сохранены');
};
function removeSavingsPot(id){
  ensureSavings52();const model=state.savings52,index=model.pots.findIndex(p=>p.id===id);
  if(index<0)return false;
  const [pot]=model.pots.splice(index,1);
  if(model.active?.id===id){model.active=null;model.activeId=model.pots[0]?.id||null;}
  undoStack.push({label:'Копилка удалена',restore:()=>{
    model.pots.splice(Math.min(index,model.pots.length),0,pot);model.activeId=pot.id;model.active=pot;renderSavings52();
  }});
  if(undoStack.length>20)undoStack.shift();
  save();renderSavings52();updateUndoBar();return true;
}
document.getElementById('deleteSavingsPot').onclick=()=>{
  const pot=state.savings52.active;if(!pot)return;
  if(confirm('Удалить копилку «'+(pot.name||'Моя копилка')+'» с её отметками? Удаление можно отменить.'))removeSavingsPot(pot.id);
};
document.getElementById('ofzGoalForm').onsubmit=e=>{
  e.preventDefault();const goal=budgetParseCents(document.getElementById('ofzCouponGoal').value);
  if(goal===null){document.getElementById('ofzGoalError').textContent='Введи неотрицательную сумму с точностью до копейки.';return;}
  ensureOfzYear(ofzYear).goalCents=goal;save();renderOfzYear();document.getElementById('ofzGoalError').textContent='Цель сохранена.';toast('Цель по ОФЗ сохранена');
};


/* Local folding preferences never change planner data or trigger cloud writes. */
function bindPlannerFolds(){
  document.querySelectorAll('details[data-fold-key]').forEach(details=>{
    if(details.dataset.foldBound)return;
    const key='magic-planner-fold:'+details.dataset.foldKey;
    try{const saved=localStorage.getItem(key);if(saved!==null)details.open=saved==='open'}catch(error){}
    details.dataset.foldBound='true';
    details.addEventListener('toggle',()=>{try{localStorage.setItem(key,details.open?'open':'closed')}catch(error){}});
  });
}
function refreshSalarySourceBars(record){
  const total=salaryMonthTotals(record).total;
  record.sources.forEach((source,index)=>{
    const amount=source.amountCents??0,percent=total?amount/total*100:0;
    const fill=document.getElementById('salaryShareFill-'+index),label=document.getElementById('salaryShareLabel-'+index);
    if(fill)fill.style.width=percent+'%';
    if(label)label.textContent=source.amountCents==null?'Сумма не внесена':budgetMoney(amount)+' · '+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(percent)+'% дохода';
  });
}
let financeYear=monthlyFocusPeriod().key.slice(0,4);
function financeMonthData(key){
  const salary=state.salaryMonths?.[key],budget=state.expenseBudgets?.[key];
  const incomes=(salary?.sources||[]).map(source=>({name:source.name||'Без названия',amount:source.amountCents??0})).filter(row=>row.amount>0);
  const expenses=budget?expenseBudgetTotals(budget).rows.map(row=>({name:row.name,amount:row.actual})):[];
  return {key,incomes,expenses,income:incomes.reduce((s,r)=>s+r.amount,0),expense:expenses.reduce((s,r)=>s+r.amount,0),hasIncome:!!salary?.sources.some(source=>source.amountCents!==null&&source.amountCents!==undefined),hasExpenses:!!budget?.expenses.length||Object.values(budget?.quarterlyBudget?.adjustments||{}).some(value=>value!==0)};
}
function financeYearData(year){
  const months=Array.from({length:12},(_,i)=>financeMonthData(year+'-'+String(i+1).padStart(2,'0')));
  const aggregate=field=>{
    const map=new Map();months.forEach(month=>month[field].forEach(row=>map.set(row.name,(map.get(row.name)||0)+row.amount)));
    return Array.from(map,([name,amount])=>({name,amount}));
  };
  return {months,incomes:aggregate('incomes'),expenses:aggregate('expenses'),income:months.reduce((s,m)=>s+m.income,0),expense:months.reduce((s,m)=>s+m.expense,0)};
}
function financePieColor(index){
  const amount=35+(index%8)*8;
  return 'color-mix(in srgb, var('+(index%2?'--text':'--accent')+') '+amount+'%,var(--panel-strong))';
}
function financePie(rows,title){
  const values=rows.filter(row=>row.amount>0),total=values.reduce((s,r)=>s+r.amount,0);
  if(!total)return '<div class="finance-pie-empty">Пока нет внесённых сумм</div>';
  let angle=-Math.PI/2;
  let svg='<svg viewBox="0 0 220 220" role="img" aria-label="'+esc(title)+'"><title>'+esc(title)+'</title>';
  const legend=[];
  values.forEach((row,index)=>{
    const fraction=row.amount/total,end=angle+fraction*Math.PI*2,color=financePieColor(index);
    const percent=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(fraction*100);
    const tooltip=row.name+': '+budgetMoney(row.amount)+' · '+percent+'%';
    if(values.length===1)svg+='<circle cx="110" cy="110" r="98" fill="'+color+'"><title>'+esc(tooltip)+'</title></circle>';
    else{
      const x1=110+98*Math.cos(angle),y1=110+98*Math.sin(angle),x2=110+98*Math.cos(end),y2=110+98*Math.sin(end);
      svg+='<path d="M110 110 L'+x1+' '+y1+' A98 98 0 '+(fraction>.5?1:0)+' 1 '+x2+' '+y2+' Z" fill="'+color+'" stroke="var(--panel-strong)" stroke-width="2"><title>'+esc(tooltip)+'</title></path>';
    }
    legend.push('<li><span class="finance-swatch" style="background:'+color+'"></span><span>'+esc(row.name)+'</span><strong>'+percent+'%</strong></li>');
    angle=end;
  });
  return '<div class="finance-pie">'+svg+'</svg><ul>'+legend.join('')+'</ul></div>';
}
function financeTable(rows,label,total,emptyText){
  const items=rows.filter(row=>row.amount>0);
  return '<div class="scrollbox"><table class="finance-table"><thead><tr><th>'+label+'</th><th>Сумма</th></tr></thead><tbody>'+(items.length?items.map(row=>'<tr><th scope="row">'+esc(row.name)+'</th><td>'+budgetMoney(row.amount)+'</td></tr>').join(''):'<tr><td colspan="2">'+emptyText+'</td></tr>')+'</tbody><tfoot><tr><th>Итого</th><td>'+budgetMoney(total)+'</td></tr></tfoot></table></div>';
}
function financePair(data,title){
  return '<div class="finance-pair"><div class="finance-column"><h4>Доходы</h4>'+financeTable(data.incomes,'Источник',data.income,'Доходы не внесены')+financePie(data.incomes,'Доли доходов · '+title)+'</div><div class="finance-column"><h4>Расходы</h4>'+financeTable(data.expenses,'Категория',data.expense,'Расходы не внесены')+financePie(data.expenses,'Доли расходов · '+title)+'</div></div>';
}
function renderFinanceYear(){
  const picker=document.getElementById('financeYearPicker');
  const years=[...new Set(['2026','2027',financeYear,...Object.keys(state.salaryMonths||{}).map(k=>k.slice(0,4)),...Object.keys(state.expenseBudgets||{}).map(k=>k.slice(0,4))])].sort();
  picker.innerHTML=years.map(year=>'<option value="'+year+'">'+year+'</option>').join('');picker.value=financeYear;
  const data=financeYearData(financeYear),current=monthlyFocusPeriod().key;
  document.getElementById('financeYearContent').innerHTML=financeDisplayMonths(data.months,current).map(month=>{
    const title=mandatoryMonthTitle(month.key),status=month.key===current?' · текущий':month.key>current?' · будущий':'';
    const opening=month.key===current?' open':'';
    return '<details class="finance-month planner-fold" data-fold-key="financeMonth-'+month.key+'"'+opening+'><summary>'+title+status+'<span class="small">Доход '+budgetMoney(month.income)+' · расход '+budgetMoney(month.expense)+'</span></summary><div class="planner-fold-body">'+financePair(month,title)+'</div></details>';
  }).join('')+'<details class="finance-annual planner-fold" data-fold-key="financeAnnual-'+financeYear+'" open><summary>Итого за '+financeYear+' год</summary><div class="planner-fold-body"><p class="small">Суммируются только внесённые данные. Будущие месяцы не считаются прогнозом дохода или расходов.</p>'+financePair(data,financeYear+' год')+'</div></details>';
  bindPlannerFolds();
}
document.getElementById('financeYearPicker').onchange=e=>{financeYear=e.target.value;renderFinanceYear()};


function financeDisplayMonths(months,current){
  const now=months.find(month=>month.key===current);
  if(!now)return months.slice();
  return [now,...months.filter(month=>month.key<current).reverse(),...months.filter(month=>month.key>current)];
}
function selectMiscPanel(panel){
  if(panel!=='body'&&panel!=='plants')return;
  document.getElementById('body').hidden=panel!=='body';
  document.getElementById('plants').hidden=panel!=='plants';
  document.querySelectorAll('[data-misc-panel]').forEach(button=>{
    const active=button.dataset.miscPanel===panel;
    button.className='btn '+(active?'':'secondary');button.setAttribute('aria-pressed',String(active));
  });
}
document.querySelectorAll('[data-misc-panel]').forEach(button=>button.onclick=()=>selectMiscPanel(button.dataset.miscPanel));

function renderAll(){
  renderOfzYear();
  bindPlannerFolds();
  renderSavings52();
  renderHouseplants();
  renderWeek();
  renderGoals();
  renderTreasury();
  renderBody();
  applySettings();
  refreshOpenCabinet();
}
