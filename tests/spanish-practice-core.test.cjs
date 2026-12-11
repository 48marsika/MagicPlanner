const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../spanish-practice.js');
const correct=()=>Object.fromEntries(Core.deck.quiz.map(question=>[question.id,question.answer]));
const when='2026-12-11T19:00:00.000Z';

test('the original A2 pilot exposes twelve bilingual cards and six unambiguous supported questions without external resources',()=>{
  assert.equal(Core.deck.level,'A2');assert.equal(Core.deck.pilot,true);assert.match(Core.deck.source,/Оригинальный A2-пилот/);assert.equal(Core.deck.cards.length,12);assert.equal(Core.deck.quiz.length,6);
  assert.equal(new Set(Core.deck.cards.map(card=>card.id)).size,12);assert.equal(new Set(Core.deck.quiz.map(question=>question.id)).size,6);
  for(const card of Core.deck.cards){assert.ok(card.es.trim());assert.ok(card.ru.trim());assert.doesNotMatch(JSON.stringify(card),/https?:|Telegram|Yulia/i);}
  for(const question of Core.deck.quiz){assert.equal(question.options.filter(option=>option.id===question.answer).length,1);assert.equal(new Set(question.options.map(option=>option.id)).size,question.options.length);assert.ok(question.explanation);}
});

test('opening defaults and validation preserve the absence of Spanish data and all existing notebook records',()=>{
  const source={notebookAdditions:{books:[{id:'book',title:'Своя книга'}],daily:{'2026-12-11':true},projects:{molva:{calendar:{'2026-12-11':'Свой план'}}},pets:[{id:'cat',weight:'4,7'}]}};
  const before=JSON.stringify(source);assert.equal(Core.validateState(source),source);assert.equal(JSON.stringify(source),before);assert.equal(source.notebookAdditions.spanishPractice,undefined);
  const defaults=Core.progress();assert.deepEqual(defaults,Core.initialProgress());assert.equal(defaults.card.index,0);assert.equal(defaults.lastResult,null);assert.equal(defaults.completedCount,0);
  defaults.card.index=3;assert.equal(Core.initialProgress().card.index,0);
});

test('card actions are immutable, bounded and retain prior results and unknown safe metadata',()=>{
  const source={...Core.initialProgress(),extension:{owner:'keep'}};const next=Core.setCard(source,{index:11,translationVisible:true});
  assert.equal(source.card.index,0);assert.equal(next.card.index,11);assert.equal(next.card.translationVisible,true);assert.deepEqual(next.extension,{owner:'keep'});
  for(const patch of [{index:12},{index:-1},{index:0.5},{translationVisible:'yes'},{deckId:'other'}])assert.throws(()=>Core.setCard(source,patch));
});

test('scoring checks every answer and records a result exactly once while retaining best score',()=>{
  const answers=correct(),original=Core.initialProgress();assert.equal(Core.score(answers),6);
  const first=Core.complete(original,answers,{id:'attempt-1',completedAt:when});assert.equal(first.completedCount,1);assert.equal(first.bestScore,6);assert.equal(first.lastResult.score,6);assert.equal(original.lastResult,null);
  assert.deepEqual(Core.complete(first,answers,{id:'attempt-1',completedAt:when}),first);
  assert.deepEqual(Core.complete(first,Object.fromEntries(Object.entries(answers).reverse()),{id:'attempt-1',completedAt:when}),first);
  const changed={...answers,q1:'b',q2:'a'};assert.equal(Core.score(changed),4);assert.throws(()=>Core.complete(first,changed,{id:'attempt-1',completedAt:when}),/уже сохранена/);
  const second=Core.complete(first,changed,{id:'attempt-2',completedAt:when});assert.equal(second.completedCount,2);assert.equal(second.bestScore,6);assert.equal(second.lastResult.score,4);assert.equal(first.lastResult.id,'attempt-1');
  for(const bad of [{},{...answers,q1:''},{...answers,q1:'unknown'},{...answers,unexpected:'a'}])assert.throws(()=>Core.score(bad));
});

test('backup validation rejects forged scores, invalid timestamps, unsafe content and incompatible progress without partial writes',()=>{
  const progress=Core.complete(undefined,correct(),{id:'attempt-1',completedAt:when});const source={notebookAdditions:{spanishPractice:progress}};const roundTrip=JSON.parse(JSON.stringify(source));assert.deepEqual(Core.validateState(roundTrip),source);
  for(const mutate of [x=>x.lastResult.score=5,x=>x.bestScore=0,x=>x.lastResult.total=7,x=>x.lastResult.completedAt='2026-02-31T12:00:00.000Z',x=>x.completedCount=-1,x=>x.deckId='telegram-old',x=>x.card.index=Infinity,x=>x.lastResult.id='__proto__',x=>x.extension=JSON.parse('{"__proto__":{}}')]){
    const bad=JSON.parse(JSON.stringify(progress));mutate(bad);assert.throws(()=>Core.validateState({notebookAdditions:{spanishPractice:bad}}));
  }
  assert.deepEqual(source.notebookAdditions.spanishPractice,progress);assert.throws(()=>Core.complete(progress,correct(),{id:'next',completedAt:'invalid'}));
});
