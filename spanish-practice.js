/* Magic Planner build: 56 */
/* Original A2 pilot. All progress uses the planner's existing account-scoped persistence. */
(function(root){
  'use strict';
  const copy=value=>JSON.parse(JSON.stringify(value));
  const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
  const fail=message=>{throw new Error(message);};
  const safeId=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/.test(value)&&!['constructor','prototype','__proto__'].includes(value);
  const deck={id:'a2-pilot-v1',level:'A2',title:'Испанский на 5 минут',pilot:true,source:'Оригинальный A2-пилот для планнера: повседневные ситуации.',cards:[
    {id:'help',es:'¿Me puede ayudar, por favor?',ru:'Можете мне помочь, пожалуйста?'},
    {id:'coffee',es:'Quería un café con leche, por favor.',ru:'Я бы хотела кофе с молоком, пожалуйста.'},
    {id:'price',es:'¿Cuánto cuestan estas manzanas?',ru:'Сколько стоят эти яблоки?'},
    {id:'bus',es:'¿Dónde está la parada de autobús?',ru:'Где автобусная остановка?'},
    {id:'reservation',es:'Tengo una reserva a nombre de Ana.',ru:'У меня бронь на имя Анны.'},
    {id:'yesterday',es:'Ayer fui al supermercado.',ru:'Вчера я ходила в супермаркет.'},
    {id:'weekend',es:'Este fin de semana voy a visitar a mi hermana.',ru:'В эти выходные я собираюсь навестить сестру.'},
    {id:'gift',es:'Estoy buscando un regalo para una amiga.',ru:'Я ищу подарок для подруги.'},
    {id:'working',es:'No puedo hablar ahora. Estoy trabajando.',ru:'Сейчас я не могу говорить. Я работаю.'},
    {id:'train',es:'Prefiero viajar en tren porque es más cómodo.',ru:'Я предпочитаю путешествовать на поезде, потому что так удобнее.'},
    {id:'meet',es:'¿Podemos quedar mañana a las seis?',ru:'Можем встретиться завтра в шесть?'},
    {id:'repeat',es:'¿Puedes repetirlo más despacio?',ru:'Можешь повторить это помедленнее?'}
  ],quiz:[
    {id:'q1',text:'Ayer ____ al supermercado.',options:[{id:'a',text:'fui'},{id:'b',text:'voy'},{id:'c',text:'ir'}],answer:'a',explanation:'Ayer — вчера. Для законченного действия в прошлом здесь нужна форма fui.'},
    {id:'q2',text:'Mañana ____ a visitar a mi hermana.',options:[{id:'a',text:'fui'},{id:'b',text:'voy'},{id:'c',text:'estoy'}],answer:'b',explanation:'Voy a + инфинитив выражает намерение или ближайшее будущее.'},
    {id:'q3',text:'¿Cuánto ____ estas manzanas?',options:[{id:'a',text:'cuesta'},{id:'b',text:'cuestas'},{id:'c',text:'cuestan'}],answer:'c',explanation:'Estas manzanas — множественное число, поэтому cuestan.'},
    {id:'q4',text:'No puedo salir porque ____ trabajando.',options:[{id:'a',text:'estoy'},{id:'b',text:'soy'},{id:'c',text:'tengo'}],answer:'a',explanation:'Estar + герундий описывает действие, которое происходит сейчас: estoy trabajando.'},
    {id:'q5',text:'Как вежливо заказать кофе?',options:[{id:'a',text:'Yo café.'},{id:'b',text:'Quería un café, por favor.'},{id:'c',text:'Café ayer.'}],answer:'b',explanation:'Quería… — обычный вежливый способ попросить что-либо. Por favor делает просьбу мягче.'},
    {id:'q6',text:'Mi tren sale ____ las ocho.',options:[{id:'a',text:'en'},{id:'b',text:'por'},{id:'c',text:'a'}],answer:'c',explanation:'Для времени отправления используется a: a las ocho — в восемь.'}
  ]};
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function safeJson(value,depth=0,count={value:0}){
    if(++count.value>10000||depth>12)fail('Слишком сложные данные тренировки.');
    if(value===null||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)||typeof value==='string'&&value.length<=20000)return;
    if(Array.isArray(value)){if(value.length>1000)fail('Слишком большой список тренировки.');for(const item of value)safeJson(item,depth+1,count);return;}
    if(!plain(value)||Object.keys(value).some(key=>['constructor','prototype','__proto__'].includes(key)))fail('Некорректные данные тренировки.');
    for(const item of Object.values(value))safeJson(item,depth+1,count);
  }
  function initialProgress(){return {version:1,deckId:deck.id,card:{index:0,translationVisible:false},completedCount:0,bestScore:0,lastResult:null};}
  function answersData(answers){
    if(!plain(answers)||Object.keys(answers).length!==deck.quiz.length)fail('Выбери ответ во всех шести заданиях.');
    for(const question of deck.quiz)if(!question.options.some(option=>option.id===answers[question.id]))fail('Выбери ответ во всех шести заданиях.');
    return answers;
  }
  function score(answers){answersData(answers);return deck.quiz.filter(question=>answers[question.id]===question.answer).length;}
  function validTimestamp(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;}
  function validateProgress(data){
    if(!plain(data)||data.version!==1||data.deckId!==deck.id||!plain(data.card)||!Number.isInteger(data.card.index)||data.card.index<0||data.card.index>=deck.cards.length||typeof data.card.translationVisible!=='boolean'||!Number.isInteger(data.completedCount)||data.completedCount<0||data.completedCount>1000000||!Number.isInteger(data.bestScore)||data.bestScore<0||data.bestScore>deck.quiz.length)fail('Некорректный результат испанского пилота.');
    safeJson(data);if(JSON.stringify(data).length>100000)fail('Слишком большой результат тренировки.');
    const result=data.lastResult;
    if(result!==null){
      if(!plain(result)||!safeId(result.id)||!validTimestamp(result.completedAt)||result.total!==deck.quiz.length||result.score!==score(result.answers)||data.completedCount<1||data.bestScore<result.score)fail('Некорректная самопроверка испанского пилота.');
    }else if(data.completedCount!==0||data.bestScore!==0)fail('В тренировке отсутствует последний результат.');
    return data;
  }
  function progress(value){return value===undefined?initialProgress():copy(validateProgress(value));}
  function validateState(snapshot){const value=snapshot?.notebookAdditions?.spanishPractice;if(value!==undefined)validateProgress(value);return snapshot;}
  function setCard(value,patch){
    const next=progress(value);if(!plain(patch)||Object.keys(patch).some(key=>!['index','translationVisible'].includes(key)))fail('Некорректное действие с карточкой.');
    Object.assign(next.card,copy(patch));validateProgress(next);return next;
  }
  function complete(value,answers,{id,completedAt}={}){
    const next=progress(value),points=score(answers);
    if(!safeId(id)||!validTimestamp(completedAt))fail('Не удалось подготовить результат тренировки.');
    if(next.lastResult?.id===id){if(deck.quiz.some(question=>next.lastResult.answers[question.id]!==answers[question.id]))fail('Эта проверка уже сохранена. Начни новую.');return next;}
    if(next.completedCount>=1000000)fail('Достигнут предел количества проверок.');
    next.lastResult={id,answers:copy(answers),score:points,total:deck.quiz.length,completedAt};next.completedCount++;next.bestScore=Math.max(next.bestScore,points);validateProgress(next);return next;
  }
  const Core={deck:copy(deck),initialProgress,progress,validateProgress,validateState,setCard,complete,score,validTimestamp};
  root.SpanishPracticeCore=Core;if(typeof module!=='undefined'&&module.exports)module.exports=Core;
  if(typeof document==='undefined')return;

  const get=id=>document.getElementById(id),el=(tag,text,className)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;if(className)node.className=className;return node;};
  const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const stored=()=>state.notebookAdditions?.spanishPractice;
  const token=()=>JSON.stringify(stored()??null),owner=()=>({state,scope:scope(),token:token()});
  let ready=false,rendering=false,ui=null,lastRender=null;
  function fresh(context){if(context.state!==state||context.scope!==scope())fail('Аккаунт изменился. Открой тренировку заново.');if(context.token!==token())fail('Результат тренировки уже изменился. Открой её заново.');}
  function newDraft(){return {id:'spanish-'+root.crypto.randomUUID(),answers:{},checked:false,result:null};}
  function currentUi(){
    const context=owner();if(!ui||ui.state!==context.state||ui.scope!==context.scope||ui.token!==context.token)ui={...context,draft:newDraft()};return ui;
  }
  function status(text=''){const node=get('spanishPracticeStatus');if(node)node.textContent=text;}
  function run(context,action){try{fresh(context);return action();}catch(error){status(error.message);return false;}}
  function write(context,edit){
    fresh(context);const target=context.state,previous=target.notebookAdditions,had=Object.hasOwn(target,'notebookAdditions'),next=copy(previous||{});next.spanishPractice=edit(progress(stored()));validateState({notebookAdditions:next});
    if(same(previous?.spanishPractice,next.spanishPractice))return next.spanishPractice;
    root.PlannerPersistenceCore.validateState({...target,notebookAdditions:next},defaults);target.notebookAdditions=next;
    try{if(save()===false)fail('Не удалось сохранить тренировку. Попробуй ещё раз.');if(target!==state||context.scope!==scope())fail('Аккаунт изменился. Открой тренировку заново.');}catch(error){if(had)target.notebookAdditions=previous;else delete target.notebookAdditions;throw error;}
    ui.token=token();return next.spanishPractice;
  }
  function button(text,id,context,action,className='btn secondary'){
    const node=el('button',text,className);node.type='button';if(id)node.id=id;node.onclick=()=>run(context,action);return node;
  }
  function refresh(){lastRender=null;if(typeof renderAll==='function')renderAll();render(true);}
  function cardView(parent,data,context){
    const section=el('section',null,'spanish-practice-card');section.id='spanishPracticeCard';section.setAttribute('aria-label','Карточки испанского A2');
    const heading=el('div',null,'spanish-practice-row');heading.append(el('h3','Карточки'),el('span','Карточка '+(data.card.index+1)+' из '+deck.cards.length,'spanish-practice-count'));section.append(heading);
    const card=deck.cards[data.card.index],phrase=el('p',card.es,'spanish-practice-phrase');phrase.lang='es';phrase.id='spanishPracticePhrase';section.append(phrase);
    const translation=el('p',card.ru,'spanish-practice-translation');translation.lang='ru';translation.id='spanishPracticeTranslation';translation.hidden=!data.card.translationVisible;section.append(translation);
    const actions=el('div',null,'spanish-practice-actions');const previous=button('← Назад','spanishPracticePrev',context,()=>{write(context,p=>setCard(p,{index:p.card.index-1,translationVisible:false}));refresh();});previous.disabled=data.card.index===0;
    const reveal=button(data.card.translationVisible?'Скрыть перевод':'Показать перевод','spanishPracticeReveal',context,()=>{write(context,p=>setCard(p,{translationVisible:!p.card.translationVisible}));refresh();},'btn');reveal.setAttribute('aria-controls',translation.id);reveal.setAttribute('aria-expanded',String(data.card.translationVisible));
    const next=button('Дальше →','spanishPracticeNext',context,()=>{write(context,p=>setCard(p,{index:p.card.index+1,translationVisible:false}));refresh();});next.disabled=data.card.index===deck.cards.length-1;
    actions.append(previous,reveal,next);section.append(actions);parent.append(section);
  }
  function quizView(parent,data,context,draft){
    const section=el('section',null,'spanish-practice-quiz');section.append(el('h3','Короткая самопроверка'),el('p','Выбери по одному ответу. После проверки увидишь правильные ответы и объяснения.','small'));
    const form=el('form');form.id='spanishPracticeQuiz';form.noValidate=true;const grid=el('div',null,'spanish-practice-question-grid');
    for(const question of deck.quiz){
      const box=el('div',null,'spanish-practice-question'),label=el('label',question.text);const select=el('select');select.name=question.id;select.dataset.spanishQuestion=question.id;select.setAttribute('aria-label',question.text);select.required=true;select.append(new Option('Выбери ответ',''));
      for(const option of question.options)select.append(new Option(option.text,option.id));select.value=draft.answers[question.id]||'';select.disabled=draft.checked;
      select.onchange=()=>run(context,()=>{if(currentUi().draft!==draft||draft.checked)fail('Проверка уже закрыта. Начни новую.');if(!question.options.some(option=>option.id===select.value))delete draft.answers[question.id];else draft.answers[question.id]=select.value;status('');});
      label.append(select);box.append(label);
      if(draft.checked){const correct=draft.answers[question.id]===question.answer,feedback=el('p',(correct?'Верно. ':'Правильный ответ: '+question.options.find(option=>option.id===question.answer).text+'. ')+question.explanation,'spanish-practice-feedback');feedback.dataset.correct=String(correct);box.append(feedback);}grid.append(box);
    }
    const actions=el('div',null,'spanish-practice-actions'),check=el('button',draft.checked?'Результат сохранён':'Проверить и сохранить','btn');check.type='submit';check.id='spanishPracticeCheck';check.disabled=draft.checked;actions.append(check,button('Новая проверка','spanishPracticeNewAttempt',context,()=>{ui.draft=newDraft();status('');render(true);}));
    form.append(grid,actions);form.onsubmit=event=>{event.preventDefault();run(context,()=>{if(currentUi().draft!==draft||draft.checked)fail('Эта проверка уже сохранена. Начни новую.');const answers=copy(draft.answers);answersData(answers);const result=write(context,p=>complete(p,answers,{id:draft.id,completedAt:new Date().toISOString()}));draft.checked=true;draft.result=copy(result.lastResult);refresh();});};section.append(form);
    const summary=el('p',null,'spanish-practice-result');summary.id='spanishPracticeResult';summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');
    if(data.lastResult){const date=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}).format(new Date(data.lastResult.completedAt));summary.textContent='Последняя проверка: '+data.lastResult.score+' из '+data.lastResult.total+' · '+date+'. Проверок: '+data.completedCount+'. Лучший результат: '+data.bestScore+' из '+deck.quiz.length+'.';}
    else summary.textContent='Результат появится здесь после самопроверки.';
    section.append(summary);parent.append(section);
  }
  function render(force=false){
    if(!ready||rendering)return;const host=get('notebookSpanish');if(!host)return;rendering=true;
    try{
      const context=currentUi(),data=progress(stored()),signature=JSON.stringify([context.token,context.draft.id,context.draft.checked]);
      if(!force&&lastRender?.state===state&&lastRender.scope===scope()&&lastRender.signature===signature)return;
      if(!force&&host.contains(document.activeElement)&&document.activeElement?.matches('input,textarea,select'))return;
      host.replaceChildren();host.classList.add('spanish-practice');
      const intro=el('div',null,'spanish-practice-intro');intro.append(el('span','Пилот · A2','spanish-practice-badge'),el('p',deck.source,'small'),el('p','Прочитай фразу, попробуй перевести, затем открой перевод. После карточек — шесть коротких заданий.','small'));host.append(intro);
      const contextSnapshot={state:context.state,scope:context.scope,token:context.token};cardView(host,data,contextSnapshot);quizView(host,data,contextSnapshot,context.draft);
      const message=el('p',null,'spanish-practice-status');message.id='spanishPracticeStatus';message.setAttribute('role','status');message.setAttribute('aria-live','polite');host.append(message);
      lastRender={state,scope:scope(),signature};
    }catch(error){status(error.message);}finally{rendering=false;}
  }
  function init(){
    if(ready||!get('notebookSpanish'))return;ready=true;root.OverviewFloatingWindows?.setTitle('notebookSpanish',deck.title);
    const previous=renderAll;renderAll=function(){const result=previous.apply(this,arguments);render();return result;};
    document.addEventListener('planner:scope-change',()=>{ui=null;lastRender=null;root.OverviewFloatingWindows?.close('notebookSpanish');render(true);});render(true);
  }
  root.PlannerSpanishPractice={init,render};root.initSpanishPractice=init;
})(typeof globalThis!=='undefined'?globalThis:this);
