/* Magic Planner build: 60 */
/* Read-only choices for a year goal. Never normalize or assign IDs to user records here. */
(function(root){
  'use strict';
  const cjs=typeof module!=='undefined'&&module.exports&&typeof require==='function';
  const savings=cjs?require('./treasury-table.js'):null;
  const habits=cjs?require('./focus-habits.js'):null;
  const rows=value=>Array.isArray(value)?value.filter(row=>row&&typeof row==='object'):[];
  const name=value=>typeof value==='string'?value.trim():'';
  const idOf=value=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?'n:'+value:
    typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,239}$/.test(value)?'s:'+value:'';

  // An index, a label, or one of two records sharing an ID cannot identify a durable link.
  function unique(items){
    const seen=new Map();
    for(const item of items){
      const key=idOf(item.id);
      if(key)seen.set(key,seen.has(key)?null:item);
    }
    return [...seen].filter(([,item])=>item);
  }
  function list(snapshot,year){
    if(!snapshot||typeof snapshot!=='object'||!/^\d{4}$/.test(String(year))||+year<1900||+year>9998)return [];
    const result=[];
    function add(id,group,label,completed,target=1){
      const title=name(label);
      if(!title||id.length>300||!Number.isFinite(completed)||!(target>0))return;
      const done=completed>=target;
      const percent=done?100:Math.max(0,Math.min(99,Math.round(completed*100/target)));
      result.push({id,title,group,done,percent});
    }
    for(const [key,goal] of unique(rows(snapshot.yearGoals))){
      if(goal.year!=null&&String(goal.year)!==String(year))continue;
      add('goal:'+key,'Годовые цели',goal.text,Number(goal.progress)||0,100);
    }

    // Use the canonical ledger, including legacy cells, withdrawals and balance corrections.
    const money=typeof TreasurySavingsCore!=='undefined'?TreasurySavingsCore:savings;
    if(money){
      const funds=unique(rows(snapshot.treasury?.funds)).map(([,item])=>item);
      const pots=rows(snapshot.savings52?.pots);
      const active=snapshot.savings52?.active;
      if(active&&!pots.some(item=>item.id===active.id))pots.push(active);
      const model={treasury:{funds},savings52:{pots:unique(pots).map(([,item])=>item)}};
      for(const row of money.getRows(model)){
        if(row.targetCents>0)add('saving:'+row.key,'Копилки',row.name,row.totalCents,row.targetCents);
      }
    }
    for(const [key,item] of unique(rows(snapshot.developmentItems))){
      if(item.month&&!String(item.month).startsWith(year+'-'))continue;
      add('course:'+key,'Моё развитие',item.name,Number(item.done===true));
    }

    for(const [board,fallback] of [['molva','МОЛВА'],['lipchanka','Липчанка Онлайн'],['peresvet','Пересвет']]){
      const label=board==='peresvet'?name(snapshot.peresvetBoardName)||fallback:fallback;
      const cards=rows(snapshot[board+'Cards']),visible=cards.filter(card=>!card.archived);
      add('board:'+board,'Проекты',label,visible.filter(card=>card.stage==='done').length,visible.length);
      for(const [key,card] of unique(cards)){
        if(!card.archived)add('card:'+board+':'+key,'Задачи · '+label,card.title,Number(card.stage==='done'));
      }
    }

    // The tracker assigns weekly quotas to the month of the Monday. Sum counts,
    // not monthly percentages. Include the whole year in the denominator.
    const tracker=root.PlannerFocusHabitsCore||habits;
    const named=rows(snapshot.habits).filter(h=>name(h.name));
    if(tracker&&named.length){
      let total=0,done=0;
      const ids=new Map(unique(named).map(([key,row])=>[row,key]));
      for(const habit of named){
        let planned=0,checked=0;
        try{tracker.validateFrequency(habit.frequency);}catch{continue;}
        for(let month=1;month<=12;month++){
          const stats=tracker.readiness(habit,year+'-'+String(month).padStart(2,'0'),year+'-12-31');
          checked+=stats.done;planned+=stats.plannedMonth;
        }
        total+=planned;done+=checked;
        if(ids.has(habit))add('habit:'+ids.get(habit),'Привычки',habit.name,checked,planned);
      }
      add('habits:year','Привычки','Все привычки за '+year+' год',done,total);
    }
    return result;
  }
  root.YearLinks={list};
  if(cjs)module.exports=root.YearLinks;
})(globalThis);
