/* Magic Planner build: 59 */
(function(root){
  'use strict';
  const LIMIT=100000000000, MAX_CATEGORIES=500, bad=['__proto__','prototype','constructor'];
  const fail=message=>{throw new Error(message);};
  const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
  const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
  const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':plain(v)?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
  const same=(a,b)=>canonical(a)===canonical(b);
  const safe=v=>typeof v==='string'&&v.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(v)&&!bad.includes(v);
  const month=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v)&&v>='1900-01'&&v<='9998-12';
  const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&month(v.slice(0,7))&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
  const cents=(v,signed=false)=>Number.isSafeInteger(v)&&v>=(signed?-LIMIT:0)&&v<=LIMIT;
  function parseMoney(value,signed=false){const text=String(value).replace(/\s/g,'').replace(',','.');if(!(signed?/^-?\d+(?:\.\d{1,2})?$/:/^\d+(?:\.\d{1,2})?$/).test(text))return null;const negative=text.startsWith('-'),[whole,fraction='']=text.replace(/^-/,'').split('.'),n=Number(whole)*100+Number(fraction.padEnd(2,'0'));return cents(negative?-n:n,signed)?(negative?-n:n):null;}
  function strictKeys(value,allowed){if(!plain(value)||Object.keys(value).some(k=>bad.includes(k)||!allowed.includes(k)))fail('Некорректные поля сверки бюджета.');}
  function validateState(model){
    for(const [key,record]of Object.entries(model.expenseBudgets||{})){
      if(record?.quarterlyBudget===undefined)continue;
      if(!month(key))fail('Некорректный месяц сверки бюджета.');
      const meta=record.quarterlyBudget;strictKeys(meta,['version','adjustments']);
      if(meta.version!==1||!plain(meta.adjustments)||Object.keys(meta.adjustments).length>MAX_CATEGORIES)fail('Некорректная сверка бюджета.');
      for(const [id,value]of Object.entries(meta.adjustments))if(!safe(id)||!cents(value,true))fail('Сверка должна быть целым числом копеек в допустимых пределах.');
    }
    return model;
  }
  const adjustment=(record,id)=>record?.quarterlyBudget?.adjustments?.[id]??0;
  function quarter(key){if(!month(key))fail('Выбери месяц квартала.');const start=Math.floor((Number(key.slice(5))-1)/3)*3+1;return Array.from({length:3},(_,i)=>key.slice(0,4)+'-'+String(start+i).padStart(2,'0'));}
  function shiftQuarter(key,delta){const first=quarter(key)[0],index=Number(first.slice(0,4))*12+Number(first.slice(5))-1+delta*3,year=Math.floor(index/12),result=String(year).padStart(4,'0')+'-'+String(index%12+1).padStart(2,'0');return month(result)?result:null;}
  function categories(model,defaults=[]){return copy(Array.isArray(model.expenseCategories)?model.expenseCategories:defaults);}
  function checkCategories(items){
    if(!Array.isArray(items)||items.length>MAX_CATEGORIES)fail('Допускается до 500 категорий.');const ids=new Set();
    for(const row of items){if(!plain(row)||!safe(row.id)||ids.has(row.id)||typeof row.name!=='string'||!row.name.trim()||row.name.length>120||row.group!==undefined&&(typeof row.group!=='string'||row.group.length>120)||!cents(row.planCents)||row.archived!==undefined&&typeof row.archived!=='boolean')fail('Проверь названия, группы, суммы и уникальные ID категорий.');ids.add(row.id);}
  }
  function previewRecord(model,key,defaults=[]){
    if(!month(key))fail('Некорректный месяц.');
    const stored=model.expenseBudgets?.[key];if(stored){if(!plain(stored)||!plain(stored.plans)||!Array.isArray(stored.expenses))fail('Проверь структуру месячного бюджета.');return copy(stored);}
    const priorKey=Object.keys(model.expenseBudgets||{}).filter(k=>month(k)&&k<key).sort().at(-1),prior=model.expenseBudgets?.[priorKey];
    return {plans:Object.fromEntries(categories(model,defaults).filter(c=>!c.archived).map(c=>[c.id,prior?.plans?.[c.id]??c.planCents])),expenses:[]};
  }
  function ledger(record,id){const amount=(record.expenses||[]).filter(e=>e.category===id).reduce((sum,e)=>sum+e.amountCents,0);if(!Number.isSafeInteger(amount))fail('Сумма расходов вышла за допустимые пределы.');return amount;}
  function rowValues(record,category){const plan=record.plans[category.id]??(category.archived?0:category.planCents),recorded=ledger(record,category.id),delta=adjustment(record,category.id),actual=recorded+delta;if(!cents(plan)||!Number.isSafeInteger(actual))fail('Проверь суммы бюджета.');return {plan,recorded,adjustment:delta,actual,remaining:plan-actual};}
  function visibleCategories(items,records){return items.filter(c=>!c.archived||Object.values(records).some(r=>Object.hasOwn(r.plans,c.id)||(r.expenses||[]).some(e=>e.category===c.id)||Object.hasOwn(r.quarterlyBudget?.adjustments||{},c.id)));}
  function beginRange(model,months,defaults=[]){validateState(model);const items=categories(model,defaults),records=Object.fromEntries(months.map(m=>[m,previewRecord(model,m,defaults)]));checkCategories(items);return {months,categories:items,records,expected:{categories:copy(model.expenseCategories),records:Object.fromEntries(months.map(m=>[m,copy(model.expenseBudgets?.[m])]))},initial:{categories:copy(items),records:copy(records)}};}
  function begin(model,key,defaults=[]){return beginRange(model,quarter(key),defaults);}
  function beginMonth(model,key,defaults=[]){if(!month(key))fail('Выбери месяц.');return beginRange(model,[key],defaults);}
  function shiftMonth(key,delta){if(!month(key)||!Number.isInteger(delta))return null;const index=Number(key.slice(0,4))*12+Number(key.slice(5))-1+delta,year=Math.floor(index/12),result=String(year).padStart(4,'0')+'-'+String(index%12+1).padStart(2,'0');return month(result)?result:null;}
  function moscowMonth(value=new Date()){const date=new Date(value);if(!Number.isFinite(date.getTime()))fail('Некорректная дата.');const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit'}).formatToParts(date);return parts.find(p=>p.type==='year').value+'-'+parts.find(p=>p.type==='month').value;}
  function totals(draft,key){const rows=visibleCategories(draft.categories,{[key]:draft.records[key]}).map(category=>({...category,...rowValues(draft.records[key],category)}));return {rows,plan:rows.reduce((s,r)=>s+r.plan,0),actual:rows.reduce((s,r)=>s+r.actual,0)};}
  function distribute(total,weights){
    if(!Number.isSafeInteger(total)||total<0)fail('Проверь общий план.');const sum=weights.reduce((s,w)=>s+BigInt(w),0n);if(!weights.length){if(total)fail('Нужна ещё одна категория для перераспределения доли.');return [];}
    const base=weights.map(w=>sum?BigInt(total)*BigInt(w)/sum:BigInt(Math.floor(total/weights.length))),remainders=weights.map((w,i)=>({i,r:sum?BigInt(total)*BigInt(w)%sum:0n}));
    let left=total-base.reduce((s,n)=>s+Number(n),0);remainders.sort((a,b)=>a.r===b.r?a.i-b.i:a.r>b.r?-1:1);for(let n=0;n<left;n++)base[remainders[n%remainders.length].i]++;return base.map(Number);
  }
  function setField(draft,key,id,field,value){
    const category=draft.categories.find(c=>c.id===id)||fail('Категория отсутствует.'),record=draft.records[key]||fail('Месяц отсутствует.'),row=rowValues(record,category);
    if(field==='share'){
      const points=parseMoney(value);if(points===null||points>10000)fail('Доля: число от 0 до 100, до двух знаков после запятой.');
      const result=totals(draft,key);if(!result.plan&&points)fail('Сначала задай план хотя бы одной категории.');
      const desired=Number((BigInt(result.plan)*BigInt(points)+5000n)/10000n),other=result.rows.filter(r=>r.id!==id),parts=distribute(result.plan-desired,other.map(r=>r.plan));
      if(!cents(desired)||parts.some(n=>!cents(n)))fail('После перераспределения план превысит допустимую сумму.');record.plans[id]=desired;other.forEach((r,i)=>record.plans[r.id]=parts[i]);
    }else{
      const n=parseMoney(value,field==='remaining');if(n===null)fail('Введи сумму с точностью до копеек.');
      if(field==='plan')record.plans[id]=n;
      else if(field==='actual'){const delta=n-row.recorded;if(!cents(delta,true))fail('Сверка превысит допустимую сумму.');if(!record.quarterlyBudget)record.quarterlyBudget={version:1,adjustments:{}};if(delta)record.quarterlyBudget.adjustments[id]=delta;else delete record.quarterlyBudget.adjustments[id];}
      else if(field==='remaining'){const plan=row.actual+n;if(!cents(plan))fail('Остаток задаёт план = факт + остаток. Получившийся план должен быть неотрицательным.');record.plans[id]=plan;}
      else fail('Неизвестное поле бюджета.');
    }
    return rowValues(record,category);
  }
  function addCategory(draft,id,name='Новая категория',group=''){if(!safe(id)||draft.categories.some(c=>c.id===id))fail('Некорректный ID категории.');const item={id,name,group,planCents:0};checkCategories([...draft.categories,item]);draft.categories.push(item);return item;}
  function moveCategory(draft,id,to){const index=draft.categories.findIndex(c=>c.id===id);if(index<0||!Number.isInteger(to)||to<0||to>=draft.categories.length)fail('Некорректный порядок категорий.');const [row]=draft.categories.splice(index,1);draft.categories.splice(to,0,row);}
  const ownValue=(object,id)=>({present:Object.hasOwn(object||{},id),value:copy(object?.[id])});
  function setOwn(object,id,entry){if(entry.present)object[id]=copy(entry.value);else delete object[id];}
  function commit(model,draft,defaults=[]){
    checkCategories(draft.categories);validateState({expenseBudgets:draft.records});
    if(!same(model.expenseCategories,draft.expected.categories)||draft.months.some(key=>!same(model.expenseBudgets?.[key],draft.expected.records[key])))fail('Бюджет изменился в другом окне. Отмени черновик и открой редактирование заново.');
    const change={categories:null,months:[]};
    if(!same(draft.categories,draft.initial.categories))change.categories={before:copy(model.expenseCategories),initial:copy(draft.initial.categories),after:copy(draft.categories)};
    for(const key of draft.months){
      const before=draft.initial.records[key],after=draft.records[key];if(!same(before.expenses,after.expenses))fail('История расходов в этом режиме не редактируется.');
      const plans=[],adjustments=[],ids=new Set([...Object.keys(before.plans),...Object.keys(after.plans)]);
      for(const id of ids){const a=ownValue(before.plans,id),b=ownValue(after.plans,id);if(!same(a,b)){if(!safe(id)||!b.present||!cents(b.value))fail('Проверь план категории.');plans.push({id,before:a,after:b});}}
      for(const id of new Set([...Object.keys(before.quarterlyBudget?.adjustments||{}),...Object.keys(after.quarterlyBudget?.adjustments||{})])){const a=ownValue(before.quarterlyBudget?.adjustments,id),b=ownValue(after.quarterlyBudget?.adjustments,id);if(!same(a,b))adjustments.push({id,before:a,after:b});}
      if(plans.length||adjustments.length)change.months.push({key,created:model.expenseBudgets?.[key]===undefined,initial:copy(before),after:copy(after),plans,adjustments});
    }
    if(!change.categories&&!change.months.length)return change;
    if(change.categories)model.expenseCategories=copy(change.categories.after);
    if(change.months.length&&!model.expenseBudgets)model.expenseBudgets={};
    for(const entry of change.months){const record=model.expenseBudgets[entry.key]||(model.expenseBudgets[entry.key]=copy(entry.initial));for(const p of entry.plans)setOwn(record.plans,p.id,p.after);if(entry.adjustments.length){if(!record.quarterlyBudget)record.quarterlyBudget={version:1,adjustments:{}};for(const p of entry.adjustments)setOwn(record.quarterlyBudget.adjustments,p.id,p.after);}entry.after=copy(record);}
    return change;
  }
  function undo(model,change){
    if(change.categories){if(!same(model.expenseCategories,change.categories.after))fail('Категории уже изменились.');const previous=new Set(change.categories.initial.map(c=>c.id)),added=change.categories.after.filter(c=>!previous.has(c.id)).map(c=>c.id);if(Object.values(model.expenseBudgets||{}).some(r=>(r.expenses||[]).some(e=>added.includes(e.category))))fail('В новой категории уже есть расходы. Сначала перенеси их в другую категорию.');
      for(const [key,record]of Object.entries(model.expenseBudgets||{})){const changed=change.months.find(m=>m.key===key);for(const id of added)if((record.plans?.[id]||0)&&!changed?.plans.some(p=>p.id===id)||(adjustment(record,id)!==0&&!changed?.adjustments.some(p=>p.id===id)))fail('У новой категории уже есть другой план или сверка. Сначала убери их.');}
    }
    for(const entry of change.months){const record=model.expenseBudgets?.[entry.key]||fail('Месячный бюджет удалён.');for(const p of entry.plans)if(!same(ownValue(record.plans,p.id),p.after))fail('План уже изменился.');for(const p of entry.adjustments)if(!same(ownValue(record.quarterlyBudget?.adjustments,p.id),p.after))fail('Сверка уже изменилась.');}
    if(change.categories){if(change.categories.before===undefined)delete model.expenseCategories;else model.expenseCategories=copy(change.categories.before);}
    for(const entry of change.months){const record=model.expenseBudgets[entry.key];if(entry.created&&same(record,entry.after)){delete model.expenseBudgets[entry.key];continue;}for(const p of entry.plans)setOwn(record.plans,p.id,p.before);for(const p of entry.adjustments){if(p.before.present&&!record.quarterlyBudget)record.quarterlyBudget={version:1,adjustments:{}};if(record.quarterlyBudget)setOwn(record.quarterlyBudget.adjustments,p.id,p.before);}if(record.quarterlyBudget&&!Object.keys(record.quarterlyBudget.adjustments).length)delete record.quarterlyBudget;}
    return true;
  }
  function addExpense(model,key,values,id,defaults=[],expected){
    if(!month(key)||!validDate(values.date)||values.date.slice(0,7)!==key)fail('Дата расхода должна относиться к выбранному месяцу.');
    if(!safe(id)||Object.values(model.expenseBudgets||{}).some(r=>(r.expenses||[]).some(e=>e.id===id)))fail('Некорректный или повторяющийся ID расхода.');
    const amount=parseMoney(values.amount);if(amount===null||amount<=0)fail('Введи расход больше нуля с точностью до копеек.');if(typeof values.note!=='string'||values.note.length>300)fail('Комментарий — до 300 символов.');
    if(!categories(model,defaults).some(c=>c.id===values.category&&!c.archived))fail('Выбери активную категорию.');if(expected&&!same(ownValue(model.expenseBudgets,key),expected))fail('Месяц изменился. Открой расход заново.');
    const expense={id,date:values.date,category:values.category,amountCents:amount,note:values.note.trim()};if(!model.expenseBudgets)model.expenseBudgets={};if(!model.expenseBudgets[key])model.expenseBudgets[key]=previewRecord(model,key,defaults);model.expenseBudgets[key].expenses.push(expense);return copy(expense);
  }
  function undoExpense(model,key,expense){const rows=model.expenseBudgets?.[key]?.expenses||[],found=rows.map((r,i)=>({r,i})).filter(x=>x.r.id===expense.id);if(found.length!==1||!same(found[0].r,expense))fail('Расход уже изменён или удалён.');rows.splice(found[0].i,1);return true;}
  const Core={LIMIT,validateState,adjustment,quarter,shiftQuarter,shiftMonth,moscowMonth,parseMoney,validDate,month,copy,same,categories,previewRecord,ledger,rowValues,visibleCategories,begin,beginMonth,totals,setField,addCategory,moveCategory,commit,undo,addExpense,undoExpense};
  root.QuarterlyBudgetCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;
  // The stored reconciliation name stays compatible with existing backups.
  const get=id=>document.getElementById(id),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()}),current=o=>o&&o.state===state&&o.scope===scope();
  const defaultsList=()=>typeof defaultExpenseBudgetCategories==='undefined'?[]:defaultExpenseBudgetCategories;
  const currentMonth=()=>moscowMonth(),today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const money=n=>typeof budgetMoney==='function'?budgetMoney(n):String(n/100)+' ₽',numeric=n=>String(n/100);
  const numberFormat=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const monthTitle=key=>new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(key+'-01T12:00:00Z'));
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const button=(text,handler,cls='btn secondary')=>{const b=make('button',cls,text);b.type='button';b.onclick=handler;return b;};
  const input=(value,label)=>{const e=make('input');e.value=value;e.setAttribute('aria-label',label);return e;};
  let ready=false,active=null,manage=false,drag=null,renderToken=null,renderOwner=null,renderTableNode=null,renderGeneration=0,navOwner=null;
  let manualMonth=false,lastCalendarMonth=null,lastRenderedMonth=null;
  const fields={name:'Название категории',group:'Группа',share:'Доля, %',plan:'План, ₽',actual:'Факт, ₽ — добавить расход или исправить итог',remaining:'Остаток, ₽'};
  function message(text){
    if(get('quarterBudgetMessage'))get('quarterBudgetMessage').textContent=text;
    if(get('quarterExpenseError'))get('quarterExpenseError').textContent=text;
  }
  function clearExpense(){
    const area=get('quarterBudgetExpenseArea');if(!area)return;
    if(area.open)area.close();area.replaceChildren();
  }
  function assertOwner(observed){if(!current(observed))fail('Аккаунт или данные изменились. Открой бюджет заново.');}
  function selectedMonth(){return typeof dashboardPeriod!=='undefined'&&month(dashboardPeriod)?dashboardPeriod:currentMonth();}
  function validateCandidate(next){if(root.PlannerPersistenceCore)root.PlannerPersistenceCore.validateState(next,defaults);}
  function assertView(observed,view,key){assertOwner(observed);if(key!==selectedMonth()||!same(state.expenseCategories,view.expected.categories)||!same(state.expenseBudgets?.[key],view.expected.records[key]))fail('Бюджет изменился. Открой ячейку заново.');}
  function remember(label,observed,restore){if(typeof undoStack==='undefined')return;undoStack.push({label,restore:()=>{try{assertOwner(observed);const next=copy(state);restore(next);validateCandidate(next);restore(state);active=null;drag=null;renderToken=null;renderBudgetDashboard();return {ok:true};}catch(error){return {ok:false,message:error.message};}}});if(undoStack.length>20)undoStack.shift();updateUndoBar();}
  function refreshed(){renderToken=null;const saved=save();if(typeof renderAll==='function')renderAll();else renderBudgetDashboard();return saved!==false;}
  function focusAfter(context){if(context?.mode==='expense'&&!context.id)get('dashExpense')?.focus();else{const target=context&&findCell(context.id,context.field)?.querySelector('[data-qb-cell]');(target||get('quarterBudgetCategories'))?.focus();}}
  function closeEditor(text=''){const context=active;active=null;renderToken=null;clearExpense();renderBudgetDashboard();focusAfter(context);message(text);}
  function afterSave(context,saved,label){
    focusAfter(context);
    message(saved?label:'Сохранение не подтверждено. Проверь состояние синхронизации, прежде чем вводить сумму повторно.');
    return saved;
  }
  function applyDraft(view,observed,label){
    const context=active;assertOwner(observed);
    const next=copy(state),change=commit(next,view,defaultsList());validateCandidate(next);commit(state,view,defaultsList());
    active=null;drag=null;clearExpense();
    let saved=true;
    if(change.categories||change.months.length){remember(label,observed,model=>undo(model,change));saved=refreshed();}
    else{renderToken=null;renderBudgetDashboard();}
    return afterSave(context,saved,'Сохранено');
  }
  function saveCell(context=active){
    if(!context)return true;if(context.composing)return false;
    try{assertOwner(context);if(active!==context)fail('Редактирование уже закрыто.');if(context.mode==='expense')return saveExpense(context);if(!context.newCategory&&context.input.value===context.initialInput){closeEditor();return true;}
      if(context.field==='name'||context.field==='group'){const category=context.view.categories.find(c=>c.id===context.id)||fail('Категория удалена.');category[context.field]=context.input.value.trim();}
      else setField(context.view,context.key,context.id,context.field,context.input.value);
      return applyDraft(context.view,context,'Бюджет изменён');
    }catch(error){if(active===context){context.input?.setAttribute('aria-invalid','true');context.input?.focus();}message(error.message);return false;}
  }
  function finishEditor(){return !active||saveCell(active);}
  function navigateMonth(key,observed){try{if(observed)assertOwner(observed);if(!month(key)){get('dashMonth').value=selectedMonth();return;}if(!finishEditor()){get('dashMonth').value=selectedMonth();return;}manualMonth=key!==currentMonth();lastCalendarMonth=currentMonth();dashboardPeriod=key;renderToken=null;renderBudgetDashboard();message('');}catch(error){message(error.message);}}
  function installToolbar(table){
    if(get('quarterBudgetToolbar'))return;
    const toolbar=make('div','quarter-budget-toolbar');toolbar.id='quarterBudgetToolbar';
    const nav=get('dashMonth')?.closest('.cabinet-period')||make('div','cabinet-period');nav.classList.add('quarter-budget-navigation');toolbar.append(nav);
    if(!nav.querySelector('#dashMonth')){const picker=input('','Месяц бюджета');picker.type='month';picker.id='dashMonth';nav.append(picker);}
    for(const [id,text]of [['dashPrev','‹'],['dashNext','›'],['dashNow','Текущий месяц']])if(!nav.querySelector('#'+id)){const b=button(text,()=>{});b.id=id;nav.append(b);}
    const actions=make('div','quarter-budget-actions');actions.id='quarterBudgetActions';toolbar.append(actions);
    const shortcuts=table.closest('article')?.querySelector('.helper-edit-actions');if(shortcuts)toolbar.append(shortcuts);
    const status=make('p','quarter-budget-message');status.id='quarterBudgetMessage';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const expenseArea=make('dialog');expenseArea.id='quarterBudgetExpenseArea';expenseArea.setAttribute('aria-labelledby','quarterExpenseTitle');
    expenseArea.addEventListener('cancel',e=>{e.preventDefault();if(active?.mode==='expense')closeEditor('Изменение отменено');});
    expenseArea.addEventListener('close',()=>{if(!expenseArea.open&&active?.mode==='expense')closeEditor('Изменение отменено');});
    table.closest('.scrollbox').before(toolbar,status,expenseArea);
    const legacyHint=table.closest('article')?.querySelector(':scope > p.small');if(legacyHint)legacyHint.hidden=true;
  }
  function bindToolbar(key,observed){
    if(navOwner&&!current(navOwner)){for(const id of ['dashMonth','dashPrev','dashNext','dashNow','dashExpense']){const node=get(id);node.replaceWith(node.cloneNode(true));}}navOwner=observed;
    const picker=get('dashMonth');picker.value=key;picker.min='1900-01';picker.max='9998-12';picker.setAttribute('aria-label','Месяц бюджета');picker.onchange=()=>navigateMonth(picker.value,observed);
    get('dashPrev').textContent='‹';get('dashPrev').setAttribute('aria-label','Предыдущий месяц');get('dashPrev').disabled=!shiftMonth(key,-1);get('dashPrev').onclick=()=>navigateMonth(shiftMonth(key,-1),observed);
    get('dashNext').textContent='›';get('dashNext').setAttribute('aria-label','Следующий месяц');get('dashNext').disabled=!shiftMonth(key,1);get('dashNext').onclick=()=>navigateMonth(shiftMonth(key,1),observed);
    get('dashNow').textContent='Текущий месяц';get('dashNow').disabled=key===currentMonth();get('dashNow').onclick=()=>navigateMonth(currentMonth(),observed);
    const actions=get('quarterBudgetActions');actions.replaceChildren();const toggle=button(manage?'Готово':'Категории',()=>{try{assertOwner(observed);if(!finishEditor())return;manage=!manage;renderToken=null;renderBudgetDashboard();}catch(e){message(e.message);}},'btn ghost');toggle.id='quarterBudgetCategories';toggle.setAttribute('aria-expanded',String(manage));toggle.title='Добавить, упорядочить или архивировать категории';actions.append(toggle);
    if(manage){const add=button('+ Категория',()=>newCategory(observed));add.id='quarterBudgetAdd';actions.append(add);}
    const expense=get('dashExpense');if(expense){expense.onclick=()=>openExpense(observed);expense.setAttribute('aria-label','Добавить запись о расходе в выбранном месяце');}
  }
  function cellButton(text,id,field,observed,view,key){const b=button(text,()=>openCell(id,field,observed,view,key),'quarter-budget-cell');b.dataset.qbCell=field;b.dataset.printKeep='';b.dataset.qbMonth=key;b.setAttribute('aria-label',fields[field]+': '+text+' · '+(view.categories.find(c=>c.id===id)?.name||'категория')+' · '+monthTitle(key));b.title=fields[field]+' — нажми, чтобы изменить';return b;}
  function findCell(id,field){return [...get('dashRows').querySelectorAll('[data-qb-category]')].find(r=>r.dataset.qbCategory===id)?.querySelector('[data-qb-cell="'+field+'"]')?.parentElement;}
  function openCell(id,field,observed,view,key,newView){
    try{assertOwner(observed);if(active?.id===id&&active.field===field&&active.key===key){active.input.focus();return;}const hadActive=!!active;if(!finishEditor())return;if(!hadActive&&!newView)assertView(observed,view,key);else if(selectedMonth()!==key)fail('Месяц изменился.');
      if(field==='actual'){openExpense(observed,id);return;}
      const draft=newView||beginMonth(state,key,defaultsList()),category=draft.categories.find(c=>c.id===id)||fail('Категория отсутствует.'),result=rowValues(draft.records[key],category),sum=totals(draft,key);
      const cell=findCell(id,field)||fail('Ячейка недоступна.'),value=field==='name'?category.name:field==='group'?(category.group||''):field==='share'?numberFormat.format(sum.plan?result.plan/sum.plan*100:0).replace(',','.'):numeric(result[field]);
      const context={...owner(),mode:'cell',id,field,key,view:draft,newCategory:!!newView};active=context;cell.replaceChildren();cell.classList.add('quarter-budget-active');
      const form=make('form','quarter-budget-cell-editor');form.id='quarterBudgetCellForm';const control=input(newView?'':value,fields[field]+' · '+category.name+' · '+monthTitle(key));control.name='value';control.dataset.qbField=field;control.dataset.qbMonth=key;control.maxLength=field==='name'||field==='group'?120:24;if(field!=='name'&&field!=='group')control.inputMode='decimal';context.input=control;context.initialInput=control.value;control.addEventListener('compositionstart',()=>{context.composing=true;});control.addEventListener('compositionend',()=>{context.composing=false;});
      const save=make('button','quarter-budget-confirm','✓');save.type='submit';save.setAttribute('aria-label','Сохранить ячейку');const cancel=button('×',()=>{if(active===context)closeEditor('Изменение отменено');},'quarter-budget-dismiss');cancel.setAttribute('aria-label','Отменить изменение');form.append(control,save,cancel);
      if(field==='actual'||field==='share'||field==='remaining'){const hint=make('small','quarter-budget-cell-hint',field==='actual'?'Итог через сверку. Записи расходов сохранятся.':field==='share'?'Перераспределит фиксированный план месяца.':'План = факт + остаток.');hint.id='quarterBudgetCellHint';control.setAttribute('aria-describedby',hint.id);form.append(hint);}
      form.onsubmit=e=>{e.preventDefault();if(!context.composing)saveCell(context);};control.onkeydown=e=>{if(e.isComposing||e.keyCode===229){if(e.key==='Enter'||e.key==='Escape')e.preventDefault();return;}if(e.key==='Escape'){e.preventDefault();if(active===context)closeEditor('Изменение отменено');}else if(e.key==='Tab'){const rowIndex=[...get('dashRows').children].findIndex(r=>r.dataset.qbCategory===id),fieldIndex=['name','group','share','plan','actual','remaining'].indexOf(field),targetIndex=rowIndex*6+fieldIndex+(e.shiftKey?-1:1);e.preventDefault();if(saveCell(context)){const fresh=[...get('dashRows').querySelectorAll('[data-qb-cell]')];(fresh[targetIndex]||get('quarterBudgetCategories')).focus();}}};
      cell.append(form);control.focus();control.select();message('');
    }catch(error){message(error.message);}
  }
  function newCategory(observed){try{assertOwner(observed);if(!finishEditor())return;const key=selectedMonth(),view=beginMonth(state,key,defaultsList()),item=addCategory(view,crypto.randomUUID());active={...owner(),mode:'new',key,view};renderToken=null;renderTable(key);active=null;openCell(item.id,'name',observed,view,key,view);}catch(error){message(error.message);}}
  function categoryAction(observed,view,key,mutate){try{assertView(observed,view,key);if(!finishEditor())return;const latest=beginMonth(state,key,defaultsList());mutate(latest);applyDraft(latest,observed,'Категории бюджета изменены');}catch(error){message(error.message);}}
  function openExpense(observed,id){
    try{
      assertOwner(observed);
      if(active?.mode==='expense'){active.input.focus();return;}
      if(!finishEditor())return;
      const key=selectedMonth(),view=beginMonth(state,key,defaultsList());
      const list=view.categories.filter(c=>!c.archived||c.id===id);
      if(!list.length)fail('Сначала добавь категорию расходов.');
      const context={...owner(),mode:'expense',key,id,field:'actual',view,snapshot:ownValue(state.expenseBudgets,key)};
      const area=get('quarterBudgetExpenseArea');area.replaceChildren();
      const form=make('form','quarter-budget-expense-form');form.id='quarterBudgetExpenseForm';
      const title=make('h2','',monthTitle(key));title.id='quarterExpenseTitle';
      const select=make('select');select.name='category';select.setAttribute('aria-label','Категория нового расхода');
      for(const c of list)select.add(new Option(c.name+(c.archived?' · архив':''),c.id));
      if(id)select.value=id;
      const modes=make('div','qb-modes');
      const add=button('Новая трата',()=>choose(false)),correct=button('Исправить итог',()=>choose(true));
      add.id='quarterExpenseAdd';correct.id='quarterExpenseCorrect';modes.append(add,correct);
      const amount=input('','Сумма нового расхода, ₽');amount.name='amount';amount.inputMode='decimal';amount.required=true;amount.maxLength=24;
      const details=make('details','quarter-budget-expense-details');details.append(make('summary','','Дата и комментарий'));
      const date=input(today().slice(0,7)===key?today():key+'-01','Дата расхода');date.type='date';date.name='date';date.min=key+'-01';
      const [year,m]=key.split('-').map(Number);date.max=new Date(Date.UTC(year,m,0)).toISOString().slice(0,10);
      const note=input('','Комментарий к расходу');note.name='note';note.maxLength=300;note.placeholder='Комментарий';
      details.append(date,note);
      const preview=make('output','qb-preview');preview.id='quarterExpensePreview';preview.setAttribute('aria-live','polite');
      const hint=make('small','quarter-budget-expense-hint');
      const submit=make('button','btn');submit.type='submit';
      const cancel=button('Отмена',()=>{if(active===context)closeEditor('Изменение отменено');},'btn ghost');
      const error=make('p','quarter-budget-message');error.id='quarterExpenseError';error.setAttribute('role','alert');
      const actions=make('div','qb-actions');actions.append(cancel,submit);
      form.append(title,select,modes,amount,details,preview,hint,error,actions);
      function category(){return list.find(c=>c.id===select.value);}
      function update(){
        const c=category();if(!c)return;
        const before=rowValues(view.records[key],c).actual,n=parseMoney(amount.value);
        const after=n===null||(!context.correct&&!n)?null:context.correct?n:before+n;
        preview.textContent='Факт за месяц · '+money(before)+' → '+(after===null?'…':money(after));
        amount.removeAttribute('aria-invalid');error.textContent='';
      }
      function choose(correction){
        const c=category();if(!c)return;
        const keepAmount=context.correct===false&&!correction&&!c.archived;
        context.correct=correction||!!c.archived;add.disabled=!!c.archived;
        add.setAttribute('aria-pressed',String(!context.correct));correct.setAttribute('aria-pressed',String(context.correct));
        details.hidden=date.disabled=note.disabled=context.correct;
        amount.placeholder=context.correct?'Новый итог за месяц, ₽':'Сумма покупки, ₽';
        amount.setAttribute('aria-label',amount.placeholder);
        if(context.correct)amount.value=numeric(rowValues(view.records[key],c).actual);
        else if(!keepAmount)amount.value='';
        submit.textContent=context.correct?'Исправить итог':'Добавить расход';
        hint.textContent=context.correct?'Изменится итог за месяц. Все покупки в журнале сохранятся.':'В журнал добавится покупка. Сумма прибавится к текущему факту.';
        update();if(area.open){amount.focus();amount.select();}
      }
      select.onchange=()=>choose(context.correct);amount.oninput=update;
      form.addEventListener('compositionstart',()=>{context.composing=true;});
      form.addEventListener('compositionend',()=>{context.composing=false;});
      form.onsubmit=e=>{e.preventDefault();if(!context.composing)saveExpense(context);};
      form.onkeydown=e=>{
        if(e.isComposing||e.keyCode===229){if(e.key==='Enter'||e.key==='Escape')e.preventDefault();return;}
        if(e.key==='Escape'){e.preventDefault();if(active===context)closeEditor('Изменение отменено');}
      };
      context.form=form;context.input=amount;active=context;area.append(form);choose(false);
      area.showModal();amount.focus();amount.select();message('');
    }catch(error){if(active?.mode==='expense'&&!get('quarterBudgetExpenseArea')?.open){active=null;clearExpense();}message(error.message);}
  }
  function saveExpense(context){
    if(context.composing)return false;
    try{
      assertOwner(context);if(active!==context)fail('Форма уже закрыта.');
      const {key,view}=context;
      if(key!==selectedMonth()||!same(state.expenseCategories,view.expected.categories)||!same(ownValue(state.expenseBudgets,key),context.snapshot))
        fail('Бюджет изменился в другом окне. Отмени черновик и открой расход заново.');
      const fields=context.form.elements;
      const values={date:fields.date.value,amount:fields.amount.value,note:fields.note.value,category:fields.category.value};
      if(context.correct){
        setField(view,key,values.category,'actual',values.amount);
        return applyDraft(view,context,'Итог расходов исправлен');
      }
      const id=crypto.randomUUID(),next=copy(state),expense=addExpense(next,key,values,id,defaultsList(),context.snapshot);
      validateCandidate(next);addExpense(state,key,values,id,defaultsList(),context.snapshot);
      active=null;clearExpense();
      remember('Расход записан',context,model=>undoExpense(model,key,expense));
      return afterSave(context,refreshed(),'Расход записан');
    }catch(error){context.input?.setAttribute('aria-invalid','true');message(error.message);return false;}
  }
  function reconcileMonth(key){const now=currentMonth();if(!manualMonth&&lastCalendarMonth!==now){if(active){key=active.key;dashboardPeriod=key;}else{key=now;dashboardPeriod=key;lastCalendarMonth=now;}}else if(!manualMonth&&lastRenderedMonth&&key!==lastRenderedMonth)manualMonth=key!==now;return key;}
  function renderTable(key){
    if(!ready)return false;const table=get('dashPlanTable')||get('dashRows')?.closest('table');if(!table)return false;table.id='dashPlanTable';installToolbar(table);const scroll=table.closest('.scrollbox');scroll.setAttribute('tabindex','0');scroll.setAttribute('aria-label','Таблица бюджета, горизонтальная прокрутка при необходимости');
    if(active&&!current(active)){active=null;manage=false;drag=null;clearExpense();message('Данные изменились; редактирование закрыто.');}
    key=reconcileMonth(month(key)?key:currentMonth());if(active&&active.key!==key){active=null;clearExpense();message('Месяц изменился; редактирование закрыто.');}
    const observed=owner(),token=JSON.stringify([key,currentMonth(),state.expenseCategories,state.expenseBudgets?.[key],manage]);
    if(renderTableNode===table&&current(renderOwner)&&(active?.mode==='cell'||active?.mode==='expense'||renderToken===token))return true;
    let view;try{view=active?.mode==='new'?active.view:beginMonth(state,key,defaultsList());}catch(error){message(error.message);return false;}
    const generation=++renderGeneration;renderOwner=observed;renderToken=token;renderTableNode=table;lastRenderedMonth=key;bindToolbar(key,observed);if(active?.mode!=='expense')clearExpense();
    table.className='budget-table dashboard-budget-table quarter-budget-table';table.classList.toggle('managing',manage);table.classList.toggle('quarter-budget-current',key===currentMonth());table.setAttribute('aria-label','Бюджет: '+monthTitle(key));table.querySelector('colgroup')?.remove();const columns=make('colgroup');for(const width of ['26%','16%','12%','15%','15%','16%']){const col=make('col');col.style.width=width;columns.append(col);}table.prepend(columns);
    const head=table.tHead||table.createTHead(),header=make('tr');head.replaceChildren();for(const title of ['Категория','Группа','Доля','План, ₽','Факт, ₽','Остаток, ₽']){const th=make('th','',title);th.scope='col';header.append(th);}head.append(header);
    const rows=get('dashRows');rows.replaceChildren();const result=totals(view,key),items=manage?view.categories:visibleCategories(view.categories,view.records);
    const heading=get('financeBudgetSummary');
    if(heading){
      const summary=get('quarterBudgetRemaining')||make('small','quarter-budget-remaining');
      summary.id='quarterBudgetRemaining';summary.textContent='Остаток плана · '+money(result.plan-result.actual);
      if(!summary.parentNode)heading.append(summary);
    }
    for(const category of items){const tr=make('tr',category.archived?'quarter-budget-archived':'');tr.dataset.qbCategory=category.id;const data=rowValues(view.records[key],category);
      for(const field of ['name','group','share','plan','actual','remaining']){const td=make(field==='name'?'th':'td');if(field==='name')td.scope='row';const text=field==='name'?category.name+(category.archived?' · архив':''):field==='group'?(category.group||'—'):field==='share'?numberFormat.format(result.plan?data.plan/result.plan*100:0)+'%':numberFormat.format(data[field]/100),b=cellButton(text,category.id,field,observed,view,key);if(['plan','actual','remaining'].includes(field)){b.title=money(data[field])+' — нажми, чтобы изменить';if(data[field]<0)b.classList.add('budget-over-text');}td.append(b);
        if(field==='actual'&&data.adjustment){const badge=make('small','quarter-budget-reconciliation','Сверка '+(data.adjustment>0?'+':'')+money(data.adjustment));badge.title='Записи расходов: '+money(data.recorded);td.append(badge);if(data.actual<0)td.append(make('small','quarter-budget-warning','После изменений журнала итог отрицательный. Проверь сверку.'));const reset=button('Сбросить',()=>categoryAction(observed,view,key,d=>setField(d,key,category.id,'actual',numeric(ledger(d.records[key],category.id)))),'quarter-budget-reset');reset.dataset.qbReset=key;reset.title='Убрать ручную сверку, сохранив расходы';td.append(reset);}
        if(field==='name'&&manage){const controls=make('div','quarter-budget-row-actions');const handle=button('⠿',()=>{},'quarter-budget-move');handle.draggable=true;handle.dataset.qbDrag='';handle.setAttribute('aria-label','Перетащить: '+category.name);handle.ondragstart=e=>{try{assertView(observed,view,key);if(!finishEditor()){e.preventDefault();return;}drag={id:category.id,owner:observed,generation,key,view};e.dataTransfer?.setData('text/plain',category.id);if(e.dataTransfer)e.dataTransfer.effectAllowed='move';}catch(error){e.preventDefault();message(error.message);}};handle.ondragend=()=>{drag=null;};
          for(const [delta,label]of [[-1,'Выше'],[1,'Ниже']]){const arrow=button(delta<0?'↑':'↓',()=>categoryAction(observed,view,key,d=>moveCategory(d,category.id,d.categories.findIndex(c=>c.id===category.id)+delta)),'quarter-budget-move');arrow.disabled=category===view.categories[delta<0?0:view.categories.length-1];arrow.setAttribute('aria-label',label+': '+category.name);controls.append(arrow);}
          const archive=button(category.archived?'Восстановить':'В архив',()=>categoryAction(observed,view,key,d=>{d.categories.find(c=>c.id===category.id).archived=!category.archived;}),'quarter-budget-archive');archive.dataset.qbArchive='';controls.prepend(handle);controls.append(archive);td.append(controls);}
        tr.append(td);
      }
      if(manage){tr.ondragover=e=>{if(drag&&drag.generation===generation&&current(drag.owner)){e.preventDefault();tr.classList.add('quarter-budget-drop');}};tr.ondragleave=()=>tr.classList.remove('quarter-budget-drop');tr.ondrop=e=>{e.preventDefault();if(!drag||drag.generation!==generation||!current(drag.owner)){message('Перетаскивание уже закрыто.');return;}const moving=drag;drag=null;categoryAction(observed,view,key,d=>moveCategory(d,moving.id,d.categories.findIndex(c=>c.id===category.id)));};}rows.append(tr);
    }
    const foot=table.tFoot||table.createTFoot(),total=make('tr'),label=make('th','','Итого');label.colSpan=2;total.append(label);for(const n of [result.plan?'100%':'0%',numberFormat.format(result.plan/100),numberFormat.format(result.actual/100),numberFormat.format((result.plan-result.actual)/100)])total.append(make('td','',n));foot.replaceChildren(total);return true;
  }
  function init(){if(ready)return;ready=true;lastCalendarMonth=currentMonth();lastRenderedMonth=currentMonth();dashboardPeriod=currentMonth();root.PlannerQuarterlyBudget={renderTable,selectMonth:key=>navigateMonth(key,owner()),cancel:()=>closeEditor('Изменение отменено')};
    const previousDashboard=root.renderBudgetDashboard;if(typeof previousDashboard==='function')root.renderBudgetDashboard=function(){dashboardPeriod=reconcileMonth(selectedMonth());return previousDashboard.apply(this,arguments);};
    for(const name of ['save','renderAll']){const previous=root[name];if(typeof previous!=='function')continue;root[name]=function(){const value=previous.apply(this,arguments);if(ready)renderTable(selectedMonth());return value;};}
    document.addEventListener('planner:scope-change',()=>{active=null;manage=false;drag=null;manualMonth=false;lastCalendarMonth=currentMonth();lastRenderedMonth=currentMonth();dashboardPeriod=currentMonth();renderToken=null;renderOwner=null;clearExpense();message('Аккаунт изменился.');renderTable(selectedMonth());});renderTable(selectedMonth());
  }
  root.initPlannerQuarterlyBudget=init;root.renderPlannerQuarterlyBudget=()=>renderTable(selectedMonth());
})(typeof window!=='undefined'?window:globalThis);
