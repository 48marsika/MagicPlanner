/* Magic Planner build: 40 */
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
  function begin(model,key,defaults=[]){validateState(model);const months=quarter(key),items=categories(model,defaults),records=Object.fromEntries(months.map(m=>[m,previewRecord(model,m,defaults)]));checkCategories(items);return {months,categories:items,records,expected:{categories:copy(model.expenseCategories),records:Object.fromEntries(months.map(m=>[m,copy(model.expenseBudgets?.[m])]))},initial:{categories:copy(items),records:copy(records)}};}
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
  const Core={LIMIT,validateState,adjustment,quarter,shiftQuarter,parseMoney,validDate,month,copy,same,categories,previewRecord,ledger,rowValues,visibleCategories,begin,totals,setField,addCategory,moveCategory,commit,undo,addExpense,undoExpense};
  root.QuarterlyBudgetCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;
  const get=id=>document.getElementById(id),scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()}),current=o=>o&&o.state===state&&o.scope===scope();
  let ready=false,draft=null,draftOwner=null,expenseContext=null,drag=null,renderToken=null,renderOwner=null,renderTableNode=null,invalid=new Map();
  const defaultsList=()=>typeof defaultExpenseBudgetCategories==='undefined'?[]:defaultExpenseBudgetCategories;
  const currentMonth=()=>typeof monthlyFocusPeriod==='function'?monthlyFocusPeriod().key:new Date().toISOString().slice(0,7);
  const today=()=>typeof localPlannerDate==='function'?localPlannerDate():new Date().toISOString().slice(0,10);
  const money=n=>typeof budgetMoney==='function'?budgetMoney(n):String(n/100)+' ₽';
  const displayNumber=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:0,maximumFractionDigits:2});
  const moneyValue=n=>{const value=make('span','quarter-budget-value',displayNumber.format(n/100));value.title=money(n);value.setAttribute('aria-label',money(n));if(value.textContent.replace(/\s/g,'').length>9)value.classList.add('quarter-budget-value-large');return value;};
  const numeric=n=>String(n/100),percent=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n);
  const monthTitle=key=>new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(key+'-01T12:00:00Z'));
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const button=(text,handler,cls='btn secondary')=>{const b=make('button',cls,text);b.type='button';b.onclick=handler;return b;};
  const input=(value,label)=>{const e=make('input');e.value=value;e.setAttribute('aria-label',label);return e;};
  function message(text){if(get('quarterBudgetMessage'))get('quarterBudgetMessage').textContent=text;}
  function assertOwner(observed){if(!current(observed))fail('Аккаунт или данные изменились. Открой таблицу заново.');}
  function selectedMonth(){return typeof dashboardPeriod!=='undefined'&&month(dashboardPeriod)?dashboardPeriod:currentMonth();}
  function remember(label,observed,restore){if(typeof undoStack==='undefined')return;undoStack.push({label,restore:()=>{try{assertOwner(observed);const next=copy(state);restore(next);if(root.PlannerPersistenceCore)root.PlannerPersistenceCore.validateState(next,defaults);restore(state);draft=null;expenseContext=null;renderToken=null;renderBudgetDashboard();return {ok:true};}catch(error){return {ok:false,message:error.message};}}});if(undoStack.length>20)undoStack.shift();updateUndoBar();}
  function refreshed(){renderToken=null;save();if(typeof renderAll==='function')renderAll();else renderBudgetDashboard();}
  function resetDraft(){draft=null;draftOwner=null;expenseContext=null;drag=null;invalid.clear();}
  function startEdit(observed){try{if(observed)assertOwner(observed);draft=begin(state,selectedMonth(),defaultsList());draftOwner=owner();expenseContext=null;invalid.clear();renderToken=null;renderBudgetDashboard();message('Черновик: изменения вступят в силу после «Сохранить».');}catch(error){message(error.message);}}
  function cancelEdit(){resetDraft();renderToken=null;renderBudgetDashboard();message('Изменения отменены.');}
  function persistDraft(){
    try{
      assertOwner(draftOwner);if(!draft)fail('Открой редактирование.');if(invalid.size)fail([...invalid.values()][0].message);
      const observed=draftOwner,next=copy(state),change=commit(next,draft,defaultsList());if(root.PlannerPersistenceCore)root.PlannerPersistenceCore.validateState(next,defaults);
      commit(state,draft,defaultsList());resetDraft();if(!change.categories&&!change.months.length){renderToken=null;renderBudgetDashboard();message('Изменений нет.');return;}
      remember('Квартальный бюджет изменён',observed,model=>undo(model,change));refreshed();message('Квартальный бюджет сохранён. История расходов сохранена.');
    }catch(error){message(error.message);}
  }
  function navigateMonth(key){
    if(!month(key))return;if(draft&&!confirm('Отменить несохранённые изменения квартального бюджета?'))return;
    resetDraft();dashboardPeriod=quarter(key)[0];renderToken=null;renderBudgetDashboard();
  }
  function installToolbar(table){
    if(get('quarterBudgetToolbar'))return;
    const toolbar=make('div','quarter-budget-toolbar');toolbar.id='quarterBudgetToolbar';
    const nav=make('div','quarter-budget-navigation');const prev=button('← Квартал',()=>navigateMonth(shiftQuarter(selectedMonth(),-1)));prev.id='quarterBudgetPrev';const next=button('Квартал →',()=>navigateMonth(shiftQuarter(selectedMonth(),1)));next.id='quarterBudgetNext';
    const label=make('label','','Квартал по месяцу '),picker=input('','Месяц квартала');picker.type='month';picker.min='1900-01';picker.max='9998-12';picker.id='quarterBudgetMonth';picker.onchange=()=>navigateMonth(picker.value);label.append(picker);const title=make('strong');title.id='quarterBudgetTitle';nav.append(prev,label,next,title);
    const actions=make('div','helper-edit-actions');const edit=button('Редактировать таблицу',()=>startEdit(renderOwner),'btn');edit.id='quarterBudgetEdit';const saveButton=button('Сохранить',persistDraft,'btn');saveButton.id='quarterBudgetSave';const cancel=button('Отмена',cancelEdit);cancel.id='quarterBudgetCancel';const add=button('+ Категория',()=>{try{assertOwner(draftOwner);const item=addCategory(draft,crypto.randomUUID());renderToken=null;renderBudgetDashboard();get('dashRows')?.querySelector('[data-qb-category="'+item.id+'"] [data-qb-name]')?.focus();}catch(e){message(e.message);}});add.id='quarterBudgetAdd';actions.append(edit,saveButton,cancel,add);toolbar.append(nav,actions);
    const hint=make('p','small quarter-budget-hint','Доля перераспределяет фиксированный план месяца между категориями. План меняет итог месяца. Остаток задаёт план = факт + остаток. Факт = записанные расходы + отдельная сверка; история расходов не переписывается.');hint.id='quarterBudgetHint';
    const status=make('p','quarter-budget-message');status.id='quarterBudgetMessage';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    table.closest('.scrollbox').before(toolbar,hint,status);
    const legacyHint=table.closest('article')?.querySelector(':scope > p.small');if(legacyHint&&legacyHint!==hint)legacyHint.hidden=true;
  }
  function fieldId(key,id,field){return key+'|'+id+'|'+field;}
  function updateNumbers(key,except){
    const summary=totals(draft,key);for(const row of summary.rows){const tr=[...get('dashRows').children].find(r=>r.dataset.qbCategory===row.id);if(!tr)continue;
      const values={share:percent(summary.plan?row.plan/summary.plan*100:0).replace(',','.'),plan:numeric(row.plan),actual:numeric(row.actual),remaining:numeric(row.remaining)};
      for(const field of Object.keys(values)){const control=[...tr.querySelectorAll('[data-qb-field]')].find(e=>e.dataset.qbMonth===key&&e.dataset.qbField===field);if(control&&control!==except&&!invalid.has(fieldId(key,row.id,field)))control.value=values[field];}
      const badge=[...tr.querySelectorAll('[data-qb-reconciliation]')].find(e=>e.dataset.qbMonth===key);if(badge)badge.textContent=reconciliationText(row);
    }updateFooter(draft);
  }
  function reconciliationText(row){return row.adjustment?'Записи '+money(row.recorded)+'; сверка '+(row.adjustment>0?'+':'')+money(row.adjustment):'';}
  function fieldControl(row,key,field,value){
    const control=input(value,({share:'Доля',plan:'План',actual:'Факт, сверка',remaining:'Остаток'})[field]+' · '+row.name+' · '+monthTitle(key));control.inputMode='decimal';control.dataset.qbField=field;control.dataset.qbMonth=key;control.setAttribute('aria-describedby','quarterBudgetHint');
    const observed=draftOwner,context=draft,identity=fieldId(key,row.id,field);if(invalid.has(identity)){control.value=invalid.get(identity).text;control.setAttribute('aria-invalid','true');}const apply=()=>{try{assertOwner(observed);if(draft!==context)fail('Черновик уже закрыт.');setField(context,key,row.id,field,control.value);invalid.delete(identity);control.removeAttribute('aria-invalid');updateNumbers(key,control);message(field==='share'?'Доля перераспределена; общий план месяца сохранён.':field==='actual'?'Факт изменён через сверку. Записи расходов сохранены.':'Изменение в черновике.');}catch(error){if(current(observed)&&draft===context){invalid.set(identity,{message:error.message,text:control.value});control.setAttribute('aria-invalid','true');}message(error.message);}};
    control.addEventListener('input',apply);control.addEventListener('change',apply);return control;
  }
  function addExpenseEditor(tr,key,category,observed){
    try{assertOwner(observed);if(draft)fail('Сначала сохрани таблицу или отмени изменения.');if(category.archived)fail('Для нового расхода восстанови категорию из архива.');
      get('quarterBudgetExpenseRow')?.remove();const context={...owner(),key,category:category.id,snapshot:ownValue(state.expenseBudgets,key)};expenseContext=context;
      const row=make('tr','quarter-budget-expense-row');row.id='quarterBudgetExpenseRow';const td=make('td');td.colSpan=14;const form=make('form','quarter-budget-expense-form');form.id='quarterBudgetExpenseForm';const heading=make('strong','',category.name+' · '+monthTitle(key));
      const amountLabel=make('label','','Сумма расхода, ₽'),amount=input('','Сумма расхода');amount.name='amount';amount.inputMode='decimal';amount.required=true;amountLabel.append(amount);
      const dateLabel=make('label','','Дата'),date=input(today().slice(0,7)===key?today():key+'-01','Дата расхода');date.type='date';date.name='date';date.min=key+'-01';const [year,m]=key.split('-').map(Number);date.max=new Date(Date.UTC(year,m,0)).toISOString().slice(0,10);date.required=true;dateLabel.append(date);
      const noteLabel=make('label','','Комментарий'),note=input('','Комментарий к расходу');note.name='note';note.maxLength=300;noteLabel.append(note);
      const saveButton=make('button','btn','Записать расход');saveButton.type='submit';const cancel=button('Отмена',()=>{if(expenseContext===context)expenseContext=null;row.remove();});form.append(heading,amountLabel,dateLabel,noteLabel,saveButton,cancel);
      form.onsubmit=event=>{event.preventDefault();try{assertOwner(context);if(expenseContext!==context)fail('Форма уже закрыта.');const values={date:date.value,amount:amount.value,note:note.value,category:context.category},id=crypto.randomUUID(),next=copy(state),expense=addExpense(next,key,values,id,defaultsList(),context.snapshot);if(root.PlannerPersistenceCore)root.PlannerPersistenceCore.validateState(next,defaults);addExpense(state,key,values,id,defaultsList(),context.snapshot);remember('Расход записан',context,model=>undoExpense(model,key,expense));expenseContext=null;refreshed();message('Расход записан один раз в журнал месяца.');}catch(error){message(error.message);}};
      td.append(form);row.append(td);tr.after(row);amount.focus();
    }catch(error){message(error.message);}
  }
  function updateFooter(view){
    const foot=get('dashPlanTable').tFoot||get('dashPlanTable').createTFoot();foot.replaceChildren();const tr=make('tr');const label=make('th','','Итого');label.colSpan=2;tr.append(label);
    for(const key of view.months){const result=totals(view,key);for(const [i,value]of [result.plan?'100%':'0%',result.plan,result.actual,result.plan-result.actual].entries()){const td=make('td');if(i)td.append(moneyValue(value));else td.textContent=value;if(key===currentMonth())td.classList.add('quarter-budget-current');tr.append(td);}}foot.append(tr);
  }
  function renderTable(key){
    if(!ready)return false;const table=get('dashPlanTable')||get('dashRows')?.closest('table');if(!table)return false;table.id='dashPlanTable';installToolbar(table);
    if(draft&&!current(draftOwner))resetDraft();if(draft&&!draft.months.includes(key)){resetDraft();message('Квартал изменился; несохранённый черновик закрыт.');}
    const observed=owner(),token=JSON.stringify([key,currentMonth(),state.expenseCategories,state.expenseBudgets,!!draft]);
    if(renderTableNode===table&&renderToken===token&&current(renderOwner))return true;
    let view;try{view=draft||begin(state,key,defaultsList());}catch(error){message(error.message);return false;}renderOwner=observed;renderToken=token;renderTableNode=table;
    const rows=get('dashRows'),head=table.tHead||table.createTHead();head.replaceChildren();rows.replaceChildren();expenseContext=null;
    if(!table.querySelector('colgroup')){const columns=make('colgroup');for(let i=0;i<14;i++){const col=make('col');col.style.width=i===0?'14%':i===1?'8%':'6.5%';columns.append(col);}table.prepend(columns);}
    table.classList.add('quarter-budget-table');table.classList.toggle('quarter-budget-editing',!!draft);table.setAttribute('aria-label','Бюджет на три месяца календарного квартала');
    const first=make('tr');for(const text of ['Категория','Группа']){const th=make('th','',text);th.rowSpan=2;th.scope='col';first.append(th);}const second=make('tr');
    for(const m of view.months){const th=make('th','',monthTitle(m)+(m===currentMonth()?' · текущий':''));th.colSpan=4;th.scope='colgroup';if(m===currentMonth())th.classList.add('quarter-budget-current');first.append(th);for(const title of ['Доля','План, ₽','Факт, ₽','Остаток, ₽']){const cell=make('th','',title);cell.scope='col';if(m===currentMonth())cell.classList.add('quarter-budget-current');second.append(cell);}}head.append(first,second);
    const items=draft?view.categories:visibleCategories(view.categories,view.records);
    for(const category of items){
      const tr=make('tr',category.archived?'quarter-budget-archived':'');tr.dataset.qbCategory=category.id;const name=make('th');name.scope='row';const group=make('td');
      if(draft){const context=draft,who=draftOwner;const n=input(category.name,'Название категории '+category.name),g=input(category.group||'','Группа категории '+category.name);n.maxLength=120;n.required=true;n.dataset.qbName='';g.maxLength=120;n.oninput=()=>{if(current(who)&&draft===context)category.name=n.value;};g.oninput=()=>{if(current(who)&&draft===context)category.group=g.value;};name.append(n);group.append(g);
        const controls=make('div','quarter-budget-row-actions');const up=button('↑',()=>{try{assertOwner(who);if(draft!==context)fail('Черновик закрыт.');moveCategory(draft,category.id,draft.categories.indexOf(category)-1);renderToken=null;renderBudgetDashboard();}catch(e){message(e.message);}},'icon-btn');up.setAttribute('aria-label','Выше: '+category.name);up.disabled=view.categories.indexOf(category)===0;
        const down=button('↓',()=>{try{assertOwner(who);if(draft!==context)fail('Черновик закрыт.');moveCategory(draft,category.id,draft.categories.indexOf(category)+1);renderToken=null;renderBudgetDashboard();}catch(e){message(e.message);}},'icon-btn');down.setAttribute('aria-label','Ниже: '+category.name);down.disabled=view.categories.indexOf(category)===view.categories.length-1;
        const handle=button('⠿',()=>{},'icon-btn');handle.draggable=true;handle.dataset.qbDrag='';handle.setAttribute('aria-label','Перетащить: '+category.name);handle.title='Перетащи строку или используй стрелки';
        handle.ondragstart=event=>{if(!current(who)||draft!==context){event.preventDefault();return;}drag={id:category.id,context,owner:who};if(event.dataTransfer){event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',category.id);}};handle.ondragend=()=>{drag=null;};
        tr.ondragover=event=>{if(drag&&draft===context&&draft===drag.context&&current(who)&&current(drag.owner)){event.preventDefault();tr.classList.add('quarter-budget-drop');if(event.dataTransfer)event.dataTransfer.dropEffect='move';}};tr.ondragleave=()=>tr.classList.remove('quarter-budget-drop');tr.ondrop=event=>{event.preventDefault();try{if(!drag||draft!==context||draft!==drag.context)fail('Перетаскивание уже закончено.');assertOwner(who);assertOwner(drag.owner);moveCategory(draft,drag.id,draft.categories.findIndex(c=>c.id===category.id));drag=null;renderToken=null;renderBudgetDashboard();}catch(e){message(e.message);}};
        const archive=button(category.archived?'Восстановить':'В архив',()=>{try{assertOwner(who);if(draft!==context)fail('Черновик закрыт.');category.archived=!category.archived;renderToken=null;renderBudgetDashboard();message('Категория '+(category.archived?'перенесена в архив. История сохранится после сохранения.':'восстановлена в черновике.'));}catch(e){message(e.message);}},'btn ghost');archive.dataset.qbArchive='';controls.append(handle,up,down,archive);name.append(controls);
      }else{name.append(make('strong','',category.name),...(category.archived?[make('span','small',' · архив')]:[]));group.textContent=category.group||'—';}
      tr.append(name,group);
      for(const m of view.months){const row={...category,...rowValues(view.records[m],category)},summary=totals(view,m),values={share:percent(summary.plan?row.plan/summary.plan*100:0).replace(',','.'),plan:numeric(row.plan),actual:numeric(row.actual),remaining:numeric(row.remaining)};
        for(const field of ['share','plan','actual','remaining']){const td=make('td');if(m===currentMonth())td.classList.add('quarter-budget-current');if(row.remaining<0&&field==='remaining'||row.actual<0&&field==='actual')td.classList.add('budget-over-text');if(draft)td.append(fieldControl(row,m,field,values[field]));else if(field==='share')td.append(make('span','quarter-budget-value',percent(summary.plan?row.plan/summary.plan*100:0)+'%'));else td.append(moneyValue(row[field]));
          if(field==='actual'){const badge=make('small','quarter-budget-reconciliation',reconciliationText(row));badge.dataset.qbReconciliation='';badge.dataset.qbMonth=m;td.append(badge);if(row.actual<0)td.append(make('small','quarter-budget-warning','После изменений журнала сверка дала отрицательный факт. Проверь или сбрось сверку.'));
            if(!draft&&!category.archived){const plus=button('+',()=>addExpenseEditor(tr,m,category,observed),'btn ghost');plus.title='Добавить расход';plus.dataset.qbExpense=m;plus.setAttribute('aria-label','Добавить расход · '+category.name+' · '+monthTitle(m));td.append(plus);}
            if(row.adjustment){const draftAtRender=draft,clear=button('Сбросить сверку',()=>{try{assertOwner(observed);if(draft!==draftAtRender)fail('Черновик уже изменился. Открой действие заново.');if(!draft)startEdit(observed);assertOwner(draftOwner);setField(draft,m,category.id,'actual',numeric(ledger(draft.records[m],category.id)));renderToken=null;renderBudgetDashboard();message('Сверка сброшена в черновике. Нажми «Сохранить».');}catch(e){message(e.message);}},'btn ghost');clear.dataset.qbReset=m;td.append(clear);}
          }tr.append(td);
        }
      }rows.append(tr);
    }
    updateFooter(view);get('quarterBudgetMonth').value=key;get('quarterBudgetTitle').textContent=(Math.floor((Number(view.months[0].slice(5))-1)/3)+1)+' квартал '+key.slice(0,4);get('quarterBudgetPrev').disabled=!shiftQuarter(key,-1);get('quarterBudgetNext').disabled=!shiftQuarter(key,1);
    get('quarterBudgetEdit').hidden=!!draft;get('quarterBudgetSave').hidden=!draft;get('quarterBudgetCancel').hidden=!draft;get('quarterBudgetAdd').hidden=!draft;get('quarterBudgetHint').hidden=!draft;
    return true;
  }
  function init(){if(ready)return;ready=true;root.PlannerQuarterlyBudget={renderTable,edit:startEdit,cancel:cancelEdit};
    for(const name of ['save','renderAll']){const previous=root[name];if(typeof previous!=='function')continue;root[name]=function(){const value=previous.apply(this,arguments);if(ready)renderTable(selectedMonth());return value;};}
    document.addEventListener('planner:scope-change',()=>{resetDraft();renderToken=null;renderOwner=null;message('Аккаунт изменился.');renderTable(selectedMonth());});renderTable(selectedMonth());
  }
  root.initPlannerQuarterlyBudget=init;root.renderPlannerQuarterlyBudget=()=>renderTable(selectedMonth());
})(typeof window!=='undefined'?window:globalThis);
