const test=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const code=require('node:fs').readFileSync(require.resolve('../spanish-daily.js'),'utf8');
test('daily lesson, dated Spanish news and isolated progress',async t=>{
 const dom=new JSDOM('<div id="notebookSpanish" hidden><p>5 min</p></div>',{runScripts:'outside-only',url:'https://example.test/'});
 const w=dom.window,d=w.document,q=s=>d.querySelector(s),host=q('#notebookSpanish');
 t.after(()=>w.close());
 let now=Date.parse('2026-03-31T20:59Z'),calls=0,user='one';
 const DateBase=w.Date;
 w.Date=class extends DateBase{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}};
 w.OverviewFloatingWindows={setTitle(){}};
 w.MagicPlannerPersistence={getScope:()=>user};
 w.fetch=async url=>{
  calls++;
  if(url.includes('www.rtve.es'))return {ok:false};
  const post={date_gmt:'2026-03-31T20:30:00',title:{rendered:'A &amp; B'},link:'https://efe.com/example/'};
  return {ok:true,json:async()=>[post,{...post,link:'https://efe.com.fake.org/'},{...post,date_gmt:'2026-04-04T00:00:00'}]};
 };
 w.eval(code);
 assert.equal(calls,0);
 host.hidden=false;
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 await settle();
 const title=()=>q('.es-day h3').textContent;
 const old=title();
 assert.equal(calls,2);
 q('.es-level button:last-child').click();
 q('.es-footer button').click();
 q('.es-steps button:last-child').click();
 assert.equal(d.querySelectorAll('.es-news a').length,1);
 assert.match(q('.es-news a').textContent,/A & B/);
 host.replaceChildren();await settle();
 assert.equal(d.querySelectorAll('.es-day').length,1);
 assert.match(q('.es-day .small').textContent,/1 из 4/);
 user='two';d.dispatchEvent(new w.Event('planner:scope-change'));await settle();
 assert.match(q('.es-day .small').textContent,/0 из 4/);
 user='one';d.dispatchEvent(new w.Event('planner:scope-change'));await settle();
 assert.match(q('.es-day .small').textContent,/1 из 4/);
 now+=60000;host.hidden=true;host.hidden=false;await settle();
 assert.notEqual(title(),old);
 assert.equal(q('.es-level [aria-pressed=true]').textContent,'C2');
 assert.match(q('.es-day .small').textContent,/0 из 4/);
});

test('all daily readings meet length targets and supply vocabulary, comprehension and grammar from the text',async t=>{
 const dom=new JSDOM('<div id="notebookSpanish"></div>',{runScripts:'outside-only',url:'https://example.test/'});
 const w=dom.window,d=w.document,q=s=>d.querySelector(s);
 t.after(()=>w.close());
 let now=Date.parse('2026-03-01T10:00Z');
 const DateBase=w.Date;
 w.Date=class extends DateBase{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}};
 w.OverviewFloatingWindows={setTitle(){}};
 w.fetch=async()=>({ok:false});
 w.eval(code);
 const seen=new Set();
 for(let i=0;i<14;i++){
  const heading=q('.es-day h3').textContent;
  seen.add(heading);
  for(const [n,[min,max]] of [[100,150],[200,300],[350,450],[500,650],[700,1000],[700,1000]].entries()){
   d.querySelectorAll('.es-level button')[n].click();
   d.querySelectorAll('.es-steps button')[1].click();
   const text=Array.from(q('.es-body article').children,p=>p.textContent).join(' ');
   const count=text.trim().split(/\s+/).length;
   assert.ok(count>=min&&count<=max,heading+' '+count);
   assert.ok(d.querySelectorAll('.es-body details').length>=3);
   for(const a of d.querySelectorAll('.es-body details p'))assert.ok(a.textContent);
   d.querySelectorAll('.es-steps button')[2].click();
   const gap=q('.es-body p').textContent;
   assert.match(gap,/___/);
   assert.ok([...q('.es-body div').children].some(b=>text.includes(gap.replace('___',b.textContent))));
  }
  now+=86400000;
  q('#notebookSpanish').hidden=true;q('#notebookSpanish').hidden=false;
  await new Promise(resolve=>setImmediate(resolve));
 }
 assert.equal(seen.size,14);
});
