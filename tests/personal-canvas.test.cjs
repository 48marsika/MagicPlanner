const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../personal-canvas.js');
const board=()=>C.newBoard('Проверочная доска','board-qa');
const wrapper=board=>({version:1,boards:[board],activeId:board.id});

test('legacy absence and snapshots are pure; text/link JSON Canvas fields roundtrip',()=>{
  assert.equal(C.validate(undefined),undefined);assert.deepEqual(C.snapshot(undefined),{version:1,boards:[],activeId:null});const b=board();C.addNode(b,'text',{text:'Заметка QA',x:10,y:-20,color:'4'},'text-qa');C.addNode(b,'link',{url:'https://example.com/resource',text:'Источник QA'},'link-qa');C.setEdge(b,{fromNode:'text-qa',toNode:'link-qa',label:'Связь'},'edge-qa');const data=wrapper(b),before=JSON.stringify(data);assert.deepEqual(C.validate(JSON.parse(before)),data);const copy=C.snapshot(data);copy.boards[0].nodes[0].text='Изменено';assert.equal(JSON.stringify(data),before);
});
test('unknown attributes, prototypes, unsupported node types and unsafe URLs are rejected before use',()=>{
  const b=board();C.addNode(b,'text',{text:''},'a');const good=wrapper(b);
  for(const mutate of [s=>s.html='<script>',s=>s.boards[0].nodes[0].type='file',s=>s.boards[0].nodes[0].file='C:/private',s=>s.boards[0].nodes[0].width=0,s=>s.boards[0].nodes[0].x=100001,s=>s.boards[0].nodes[0].color='url(x)',s=>s.boards[0].nodes[0].text='x'.repeat(20001)]){const next=C.clone(good);mutate(next);assert.throws(()=>C.validate(next));}
  assert.throws(()=>C.validate(JSON.parse('{"version":1,"boards":[],"activeId":null,"__proto__":{"polluted":true}}')));assert.equal({}.polluted,undefined);
  for(const url of ['javascript:alert(1)','data:text/html,test','file:///C:/test','https://user:password@example.com','//example.com','https://example.com/\nunsafe'])assert.equal(C.safeUrl(url),false,url);
  assert.equal(C.safeUrl('https://example.com/path?q=QA'),true);
});
test('free directed connections allow cycles but reject self, dangling and duplicate edges',()=>{
  const b=board();C.addNode(b,'text',{text:'A'},'a');C.addNode(b,'text',{text:'B'},'b');C.setEdge(b,{fromNode:'a',toNode:'b'},'ab');C.setEdge(b,{fromNode:'b',toNode:'a'},'ba');assert.doesNotThrow(()=>C.validate(wrapper(b)));
  for(const [fromNode,toNode,id]of [['a','a','self'],['a','missing','missing'],['a','b','duplicate']]){const before=C.clone(b);assert.throws(()=>C.setEdge(b,{fromNode,toNode},id));assert.deepEqual(b,before);}
});
test('delete/restore removes only incident edges and preserves later independent changes',()=>{
  const b=board();for(const id of ['a','b','c'])C.addNode(b,'text',{text:id},id);C.setEdge(b,{fromNode:'a',toNode:'b'},'ab');C.setEdge(b,{fromNode:'b',toNode:'c'},'bc');const removed=C.removeNode(b,'a');C.updateNode(b,'c',{text:'Позднее C'});C.restoreNode(b,removed);assert.equal(b.nodes.find(n=>n.id==='c').text,'Позднее C');assert.deepEqual(b.edges.map(e=>e.id),['ab','bc']);assert.throws(()=>C.restoreNode(b,removed));
});
test('stale update/deletion and restore with missing endpoints cannot partially overwrite records',()=>{
  const b=board();C.addNode(b,'text',{text:'A'},'a');C.addNode(b,'text',{text:'B'},'b');const old=C.clone(b.nodes[0]);C.updateNode(b,'a',{text:'Новое'});const before=C.clone(b);assert.throws(()=>C.updateNode(b,'a',{text:'Старое'},old));assert.deepEqual(b,before);
  const snapshot=C.clone(b.nodes[0]);C.setEdge(b,{fromNode:'a',toNode:'b'},'ab');assert.throws(()=>C.removeNode(b,'a',snapshot,[]));const removed=C.removeNode(b,'a');C.removeNode(b,'b');const after=C.clone(b);assert.throws(()=>C.restoreNode(b,removed));assert.deepEqual(b,after);
});
test('exact undo restores optional color and edge label absence instead of merging new attributes',()=>{
  const b=board();C.addNode(b,'text',{text:'A'},'a');C.addNode(b,'text',{text:'B'},'b');const before=C.clone(b.nodes[0]),after=C.clone(C.updateNode(b,'a',{color:'1'}));C.replaceNode(b,'a',before,after);assert.deepEqual(b.nodes[0],before);assert.equal('color' in b.nodes[0],false);
  b.edges.push({id:'ab',fromNode:'a',toNode:'b'});const edge=C.clone(b.edges[0]),changed=C.clone(C.setEdge(b,{...edge,label:'New'},'ab',edge));C.replaceEdge(b,edge,changed);assert.deepEqual(b.edges[0],edge);
});

test('import budgets reject oversized board, card and connection lists',()=>{
  const data={version:1,boards:Array.from({length:30},(_,index)=>C.newBoard('QA '+index,'board-'+index)),activeId:null};assert.doesNotThrow(()=>C.validate(data));data.boards.push(C.newBoard('Overflow','overflow'));assert.throws(()=>C.validate(data));
  const b=board();b.nodes=Array.from({length:500},(_,index)=>({id:'node-'+index,type:'text',x:0,y:0,width:100,height:60,text:''}));assert.doesNotThrow(()=>C.validate(wrapper(b)));b.nodes.push({id:'overflow',type:'text',x:0,y:0,width:100,height:60,text:''});assert.throws(()=>C.validate(wrapper(b)));b.nodes.pop();b.edges=Array.from({length:1001},(_,index)=>({id:'edge-'+index,fromNode:'node-0',toNode:'node-1'}));assert.throws(()=>C.validate(wrapper(b)));
});

test('default placement finds a bounded non-overlapping position without moving any existing card',()=>{
  const b=board();C.addNode(b,'text',{x:0,y:0,text:'A'},'a');C.addNode(b,'text',{x:304,y:0,text:'B'},'b');const before=JSON.stringify(b),point=C.freePosition(b,{x:0,y:0,width:280,height:180});assert.equal(JSON.stringify(b),before);assert.ok(Math.abs(point.x)<=100000&&Math.abs(point.y)<=100000);
  for(const node of b.nodes)assert.ok(point.x+280<=node.x||point.x>=node.x+node.width||point.y+180<=node.y||point.y>=node.y+node.height);
  const huge=board();for(let i=0;i<500;i++)huge.nodes.push({id:'h-'+i,type:'text',x:(i%20-10)*4000,y:(Math.floor(i/20)-12)*4000,width:4000,height:4000,text:''});const saved=JSON.stringify(huge),free=C.freePosition(huge,{x:0,y:0,width:280,height:180});assert.equal(JSON.stringify(huge),saved);assert.ok(Number.isFinite(free.x)&&Number.isFinite(free.y));for(const node of huge.nodes)assert.ok(free.x+280<=node.x||free.x>=node.x+node.width||free.y+180<=node.y||free.y>=node.y+node.height);
});
