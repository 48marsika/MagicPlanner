/* Magic Planner build: 60 */
/* Read-only finance dashboards lease the existing editors; the native budget stays in place. */
(function(root){
  'use strict';
  const definitions={
    budget:{title:'Мой бюджет',source:'treasury-budget'},
    savings:{title:'Мои копилки',source:'unifiedSavingsHost',window:'savings'},
    credit:{title:'Кредит',source:'treasury-credit',native:'credit'},
    salary:{title:'Доходы',source:'treasury-income',window:'financeIncome'},
    expenses:{title:'Расходы',source:'treasury-journal',window:'financeExpenses'},
    payments:{title:'Обязательные платежи',source:'treasury-obligations',window:'financePayments'},
    utilities:{title:'Коммунальные платежи',source:'treasury-utilities',window:'financeUtilities'},
    helper:{title:'Помощник по выплатам',source:'salaryPaymentHelper',window:'helper'},
    ofz:{title:'ОФЗ и купоны',source:'treasury-ofz',window:'financeOfz'},
    students:{title:'Баланс учеников',source:'studentBalancePanel',native:'students'},
    analysis:{title:'Аналитика по месяцам',source:'treasury-analysis',window:'financeAnalysis'}
  };
  const aliases={overview:'budget',financeDashboard:'budget','treasury-budget':'budget','treasury-annual':'budget',funds:'savings',savings52:'savings',unifiedSavingsHost:'savings','treasury-credit':'credit','salary-window':'salary','treasury-salary':'salary','treasury-income':'salary','treasury-expenses':'expenses','treasury-journal':'expenses','treasury-payments':'payments','treasury-obligations':'payments','utilities-window':'utilities',utilitiesPanel:'utilities','treasury-utilities':'utilities',salaryPaymentHelper:'helper',savingsOfzPanel:'ofz','treasury-ofz':'ofz',studentBalancePanel:'students',financeStudentAccess:'students','treasury-overview':'analysis','treasury-analysis':'analysis'};
  function resolve(value){const action=typeof value==='string'?(Object.hasOwn(definitions,value)?value:Object.hasOwn(aliases,value)?aliases[value]:null):null;return action?{action,...definitions[action]}:null;}
  root.PlannerFinanceWorkspaceCore={resolve};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.PlannerFinanceWorkspaceCore;
  if(typeof document==='undefined')return;
  const get=id=>document.getElementById(id),sources=new Map();
  let ready=false,navigating=false,active='budget',previousGoTo,previousFloating;
  function reclaimSources(){
    for(const item of Object.values(definitions))if(item.window&&root.OverviewFloatingWindows?.isOpen(item.window))root.OverviewFloatingWindows.close(item.window);
    const dialog=get('cabinetFloating');if(dialog?.open&&dialog.querySelector('#treasury-salary,#utilitiesPanel,#studentBalancePanel,#unifiedSavingsHost,#salaryPaymentHelper'))dialog.close();
  }
  function destination(id,allowAliases=true){
    const known=resolve(id),native=['financeDashboard','treasury-salary','treasury-expenses','treasury-payments','treasury-overview','savings52','savingsOfzPanel','utilitiesPanel','studentBalancePanel','treasury-annual'];
    if(known&&(allowAliases||id===known.source||native.includes(id)))return known;
    const element=get(id);if(!element)return null;
    for(const [action,source]of sources)if(source===element||source.contains(element))return resolve(action);
    return null;
  }
  function goTo(id){
    if(typeof previousGoTo==='function')return previousGoTo(id);
    const node=get(id);if(!node)return;for(let p=node.closest('details');p;p=p.parentElement?.closest('details'))p.open=true;
    node.scrollIntoView?.({block:'start'});if(!node.hasAttribute('tabindex'))node.tabIndex=-1;node.focus({preventScroll:true});
  }
  function money(value){return typeof budgetMoney==='function'?budgetMoney(value):new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'}).format(value/100);}
  function text(node,tag,value,className){const child=document.createElement(tag);child.textContent=value;if(className)child.className=className;node.append(child);return child;}
  function summaries(){
    const now=monthlyFocusPeriod().key;
    const key=typeof dashboardPeriod==='string'&&dashboardPeriod||now;
    const year=key.slice(0,4);
    const date=key.slice(5)+'.'+year;
    const income=state.salaryMonths?.[key]?.sources||[];
    const expenses=state.expenseBudgets?.[key]?.expenses||[];
    const ofz=state.ofzYears?.[year]?.holdings||[];
    const months=new Set([...Object.keys(state.salaryMonths||{}),...Object.keys(state.expenseBudgets||{})].filter(m=>m.slice(0,4)===year));
    const students=get('studentBalanceRows');
    const count=students?.rows.length||0;
    const low=students?.querySelectorAll('.student-balance-low').length||0;
    const rows=root.PlannerFinancePlanning?.monthRows?.(key)||[];
    const status=kind=>{
      const items=rows.filter(r=>r.ref.kind===kind);
      return date+' · '+(items.length?items.filter(r=>r.confirmed).length+' из '+items.length:'нет записей');
    };
    return {
      salary:'Источников за '+date+' · '+income.length,
      expenses:'Записей за '+date+' · '+expenses.length,
      payments:status('payment'),utilities:status('utility'),helper:status('helper'),
      ofz:year+' · выпусков '+ofz.length,
      students:low?'Без остатка · '+low:'Связано · '+count,
      analysis:year+' · месяцев '+months.size
    };
  }
  function renderPlannerFinanceWorkspace(){
    if(!ready)return;
    const stats=summaries();
    for(const [action,definition]of Object.entries(definitions)){
      const button=get('financeDashboard-'+action);if(!button)continue;
      const content=button.querySelector('[data-finance-summary]');content.replaceChildren();
      if(action==='savings'){
        const summary=typeof getUnifiedSavingsSummary==='function'?getUnifiedSavingsSummary():null;
        if(summary){
          text(content,'strong',money(summary.activeTotal),'finance-dashboard-value');
          text(content,'span',summary.activeProgress==null?'Копилок · '+summary.activeRows.length:'Готовность целей · '+Math.floor(summary.activeProgress)+'%','small');
          if(summary.activeProgress!=null){const progress=document.createElement('progress');progress.max=100;progress.value=summary.activeProgress;progress.setAttribute('aria-label','Готовность накоплений');content.append(progress);}
          for(const row of summary.activeRows.slice(0,4))text(content,'span',row.name+(row.progress==null?'':' · '+Math.round(row.progress)+'%'),'finance-savings-label');
        }
      }else if(action==='credit'){
        const totals=typeof debtTotals==='function'?debtTotals():null;
        if(totals&&state.creditTracker.initialCents!=null){text(content,'strong',money(totals.remaining),'finance-dashboard-value');text(content,'span','Осталось погасить · '+Math.round(totals.percent)+'% погашено','small');}
        else text(content,'span','Добавь сумму кредита и отмечай платежи','small');
      }else{
        text(content,'span',stats[action]||definition.title,'small');
      }
    }
  }
  function open(target='budget'){
    if(!ready&&!initPlannerFinanceWorkspace())return false;
    const next=destination(target)||resolve('budget');
    if(!navigating&&document.body.dataset.view!=='treasury'){
      navigating=true;
      try{if(typeof root.PlannerSpaces?.open==='function')root.PlannerSpaces.open('treasury');else root.openPlannerView?.('treasury');}finally{navigating=false;}
    }
    active=next.action;
    if(next.action==='budget'){goTo(next.source);return true;}
    if(next.native==='credit'){
      const opener=get('cabinetDebtOpen');if(!get('cabinetDebtDialog')?.open&&typeof opener?.onclick==='function')opener.onclick.call(opener);
    }else if(next.native==='students'){
      const dialog=get('cabinetFloating');if(!dialog?.open||!dialog.contains(get('studentBalancePanel'))){if(dialog?.open)dialog.close();previousFloating?.('students');}
    }else root.OverviewFloatingWindows?.open(next.window);
    return true;
  }
  function openSavings(key){
    if(typeof key!=='string'||!getUnifiedSavingsSummary().rows.some(row=>row.key===key))return false;
    if(!open('savings'))return false;
    const table=get('unifiedSavingsHost');
    const row=[...table.querySelectorAll('[data-savings-row]')].find(el=>el.dataset.savingsRow===key);
    if(!row)return false;
    const group=row.closest('details');if(group)group.open=true;
    row.tabIndex=-1;row.focus({preventScroll:true});row.scrollIntoView?.({block:'center',inline:'nearest'});
    return true;
  }
  function openExpense(){if(!open('budget'))return false;get('dashExpense')?.click();return true;}
  function card(action){
    const definition=definitions[action],button=document.createElement('button');button.type='button';button.id='financeDashboard-'+action;button.className='card finance-dashboard-card';button.dataset.financeOpen=action;button.dataset.printKeep='';button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-controls',definition.native==='credit'?'cabinetDebtDialog':definition.native==='students'?'cabinetFloating':'overviewWindow-'+definition.window);
    text(button,'span',definition.title,'finance-dashboard-title');const summary=document.createElement('span');summary.className='finance-dashboard-summary';summary.dataset.financeSummary='';button.append(summary);text(button,'span','Открыть ›','finance-dashboard-open');button.onclick=()=>open(action);return button;
  }
  function initPlannerFinanceWorkspace(){
    if(ready)return true;const page=get('treasury');if(!page||!get('treasury-budget')||!get('unifiedSavingsHost')||!root.OverviewFloatingWindows?.isReady())return false;
    reclaimSources();previousGoTo=root.workspaceGoTo;previousFloating=root.openCabinetFloating;
    const host=document.createElement('div');host.id='financeWorkspaceRoot';host.className='finance-workspace';
    const stack=document.createElement('div');stack.className='finance-dashboard-stack';stack.append(card('savings'),card('credit'));
    const grid=document.createElement('div');grid.className='finance-dashboard-grid';for(const action of ['salary','expenses','payments','utilities','helper','ofz','students','analysis'])grid.append(card(action));host.append(stack,grid);
    const home=document.createElement('div');home.id='financeWorkspaceSources';home.hidden=true;home.dataset.printIgnore='';
    for(const [action,definition]of Object.entries(definitions)){
      if(action==='budget'||action==='students')continue;const source=get(definition.source);if(!source)continue;sources.set(action,source);home.append(source);
      if(definition.window&&!['savings','helper'].includes(definition.window))root.OverviewFloatingWindows.register(definition.window,{title:definition.title,source:definition.source});
    }
    sources.set('budget',get('treasury-budget'));sources.set('students',get('studentBalancePanel'));
    const budget=get('treasury-budget');budget.after(host);page.append(home);
    const dashboard=get('financeDashboard'),summary=budget.querySelector(':scope > summary');
    summary.id='financeBudgetSummary';dashboard.setAttribute('aria-labelledby',summary.id);
    const tablePanel=get('dashRows').closest('article');
    get('dashKpis').after(tablePanel);
    tablePanel.classList.add('finance-budget-panel');
    const analytics=get('dashIncome').closest('.budget-dashboard-grid');
    host.after(analytics,get('treasury-annual'));
    analytics.classList.add('finance-budget-charts');
    const links=tablePanel.querySelector('.helper-edit-actions');
    const jump=text(links,'button','Окна финансов','btn ghost');
    jump.type='button';jump.onclick=()=>goTo('financeWorkspaceRoot');
    const students=get('studentBalanceRows');
    if(students&&root.MutationObserver)new root.MutationObserver(renderPlannerFinanceWorkspace).observe(students,{childList:true});
    const oldLinks=page.querySelector(':scope > .workspace-section-links');if(oldLinks){oldLinks.hidden=true;oldLinks.dataset.printIgnore='';}
    const studentButton=get('treasuryStudentBalance');if(studentButton){studentButton.hidden=true;home.append(studentButton);}
    const hint=[...page.children].find(node=>node.matches('p.small[data-print-ignore]'));if(hint)hint.hidden=true;
    const helperHint=[...get('salaryPaymentHelper')?.querySelectorAll('p.small')||[]].find(node=>node.textContent.includes('Сами расходы записывай'));if(helperHint)helperHint.textContent='Это список распределения выплат. Сами расходы записывай в окне «Расходы».';
    const previousOpen=root.openPlannerView,previousSelect=root.selectTreasuryPanel,previousRender=root.renderAll,previousRefresh=root.refreshOpenCabinet,previousSave=root.save;
    root.workspaceGoTo=function(id,...args){const next=destination(id,false);if(next&&!navigating){const result=open(next.action);if(next.action==='budget'&&id!==next.source)goTo(id);return result;}return previousGoTo?.(id,...args);};
    root.openPlannerView=function(view,...args){if(view==='savings52')return open('savings');return previousOpen?.(view,...args);};
    root.selectTreasuryPanel=function(tab,...args){return previousSelect?.(tab,...args);};
    root.openCabinetFloating=function(target,...args){const action=({helper:'helper',savings52:'savings','salary-window':'salary','utilities-window':'utilities'})[target];return action?open(action):previousFloating?.(target,...args);};
    if(typeof previousRender==='function')root.renderAll=function(...args){const result=previousRender(...args);renderPlannerFinanceWorkspace();return result;};
    if(typeof previousRefresh==='function')root.refreshOpenCabinet=function(...args){const result=previousRefresh(...args);renderPlannerFinanceWorkspace();return result;};
    if(typeof previousSave==='function')root.save=function(...args){const result=previousSave(...args);renderPlannerFinanceWorkspace();return result;};
    const previousDashboard=root.renderBudgetDashboard;
    if(typeof previousDashboard==='function')root.renderBudgetDashboard=function(...args){
      const result=previousDashboard(...args);
      renderPlannerFinanceWorkspace();
      return result;
    };
    document.addEventListener('planner:scope-change',()=>{reclaimSources();active='budget';renderPlannerFinanceWorkspace();});
    ready=true;renderPlannerFinanceWorkspace();return true;
  }
  root.initPlannerFinanceWorkspace=initPlannerFinanceWorkspace;root.renderPlannerFinanceWorkspace=renderPlannerFinanceWorkspace;
  root.PlannerFinanceWorkspace={open,openSavings,openExpense,render:renderPlannerFinanceWorkspace,active:()=>active};
})(typeof globalThis!=='undefined'?globalThis:this);
