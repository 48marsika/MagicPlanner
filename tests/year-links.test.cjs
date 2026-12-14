const test=require('node:test');
const assert=require('node:assert/strict');
const {list}=require('../year-links.js');
const byId=rows=>Object.fromEntries(rows.map(row=>[row.id,row]));

test('year choices are live projections, not writes, and do not guess by position',()=>{
  const data={
    yearGoals:[{id:'one',text:'Задача',progress:72},{id:1,text:'Цель',progress:100},{text:'Старая цель'}],
    developmentItems:[{id:'one',name:'Курс',month:'2027-01',done:true},{id:'old',name:'Архив',month:'2026-01'}],
    molvaCards:[{id:'one',title:'Готово',stage:'done'},{id:'2',title:'Начато',stage:'doing'},{id:'3',title:'Архив',stage:'done',archived:true}],
    peresvetCards:[{id:'one',title:'Этап',stage:'doing'}],peresvetBoardName:'Название проекта'
  };
  const original=structuredClone(data),choices=list(data,2027),items=byId(choices);
  assert.deepEqual(data,original);
  assert.equal(choices.length,8);
  assert.equal(Object.keys(items).length,choices.length);
  assert.equal(items['goal:s:one'].percent,72);
  assert.equal(items['goal:n:1'].done,true);
  assert.equal(items['course:s:one'].done,true);
  assert.equal(items['board:molva'].percent,50);
  assert.equal(items['board:peresvet'].title,'Название проекта');
  assert.equal(items['card:molva:s:one'].done,true);
  data.molvaCards.reverse();data.molvaCards[1].stage='done';
  assert.equal(byId(list(data,'2027'))['board:molva'].done,true);
  data.yearGoals.push({...data.yearGoals[0]});
  assert.equal(byId(list(data,2027))['goal:s:one'],undefined);
  assert.deepEqual(list({},2027),[]);
});

test('only active targeted pots are counted, using live balances and exact completion',()=>{
  const pot={id:'p',name:'План',targetCents:10000,cells:[{done:true,amountCents:7500}],ledger:[{amountCents:-1000}],balanceAdjustmentCents:500};
  const data={treasury:{funds:[{id:'a',name:'Копилка',target:100,current:'99,99'},{id:'b',name:'Без цели',current:1000},{name:'Без ID',target:1,current:2}]},
    savings52:{pots:[pot],active:structuredClone(pot),history:[{...pot,id:'old'}]}};
  const before=structuredClone(data),choices=list(data,2027),items=byId(choices);
  assert.deepEqual(data,before);
  assert.equal(choices.length,2);
  assert.equal(items['saving:treasury:a'].percent,99);
  assert.equal(items['saving:treasury:a'].done,false);
  assert.equal(items['saving:savings52:p'].percent,70);
  pot.ledger.push({amountCents:3000});
  assert.equal(byId(list(data,2027))['saving:savings52:p'].done,true);
});

test('the annual tracker counts the complete year including leap days and weekly quotas',()=>{
  const habit={name:'Прогулка',checks:{'2028-01-01':true}};
  const data={habits:[habit]};
  assert.equal(list(data,2028)[0].done,false);
  for(let i=1;i<=365;i++)habit.checks[new Date(Date.UTC(2028,0,i)).toISOString().slice(0,10)]=true;
  assert.equal(list(data,2028)[0].percent,99);
  habit.checks['2028-12-31']=true;
  assert.equal(list(data,2028)[0].done,true);
  assert.equal(list(data,2027)[0].percent,0);
  habit.id='daily';habit.frequency={mode:'weekly',times:2};
  delete habit.checks['2028-02-01'];
  assert.equal(byId(list(data,2028))['habit:s:daily'].percent,100);
  habit.frequency={mode:'weekdays',weekdays:[2]};
  assert.equal(byId(list(data,2028))['habit:s:daily'].done,false);
});
