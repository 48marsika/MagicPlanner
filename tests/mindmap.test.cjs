const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../mindmap.js');
const map=()=>C.newMap('Проверочная карта','map-test','node-root');
const data=map=>({version:1,maps:[map],activeId:map.id});

test('absent legacy maps remain absent and reading a normalized snapshot is pure',()=>{
  assert.equal(C.validate(undefined),undefined);assert.deepEqual(C.snapshot(undefined),{version:1,maps:[],activeId:null});
  const saved=data(map()),before=JSON.stringify(saved),copy=C.snapshot(saved);copy.maps[0].title='Другая';assert.equal(JSON.stringify(saved),before);
});
test('tree nodes and directed crosslinks roundtrip without materialized runtime state',()=>{
  const m=map();C.addNode(m,'node-root','Ветка A','node-a');C.addNode(m,'node-a','Ветка B','node-b');C.setLink(m,{from:'node-b',to:'node-root',label:'Связь'},'link-one');
  assert.deepEqual(C.validate(JSON.parse(JSON.stringify(data(m)))),data(m));assert.equal(m.nodes[2].parentId,'node-a');
});
test('invalid roots, missing parents, cycles, duplicate links and nonfinite coordinates are rejected',()=>{
  const valid=map();C.addNode(valid,'node-root','Ветка','node-a');
  const mutations=[m=>m.nodes[1].parentId=null,m=>m.nodes[1].parentId='missing',m=>{m.nodes[0].parentId='node-a';m.nodes[1].parentId='node-root';},m=>m.nodes[0].x=Infinity,m=>m.nodes[0].x=100001,m=>m.nodes[0].text='',m=>m.links.push({id:'loop',from:'node-root',to:'node-root'}),m=>m.links.push({id:'missing',from:'node-root',to:'missing'})];
  for(const mutation of mutations){const m=C.clone(valid);mutation(m);assert.throws(()=>C.validate(data(m)));}
  const m=C.clone(valid);C.setLink(m,{from:'node-root',to:'node-a'},'one');assert.throws(()=>C.setLink(m,{from:'node-root',to:'node-a'},'two'));
  assert.throws(()=>C.validate({...data(valid),activeId:'missing'}));
});
test('a failed reparent or link edit preserves the original graph',()=>{
  const m=map();C.addNode(m,'node-root','A','a');C.addNode(m,'a','B','b');const before=C.clone(m);
  assert.throws(()=>C.updateNode(m,'a',{parentId:'b'}));assert.deepEqual(m,before);
  assert.throws(()=>C.setLink(m,{from:'a',to:'missing'},'bad'));assert.deepEqual(m,before);
});
test('deleting a branch removes only its descendants and incident crosslinks',()=>{
  const m=map();C.addNode(m,'node-root','A','a');C.addNode(m,'a','B','b');C.addNode(m,'node-root','C','c');
  C.setLink(m,{from:'a',to:'c'},'incident');C.setLink(m,{from:'c',to:'node-root'},'preserved');
  const kept=C.clone(m.nodes.find(node=>node.id==='c'));assert.equal(C.removeNode(m,'a'),2);
  assert.deepEqual(m.nodes.map(node=>node.id),['node-root','c']);assert.deepEqual(m.nodes[1],kept);assert.deepEqual(m.links.map(link=>link.id),['preserved']);C.validate(data(m));
  assert.throws(()=>C.removeNode(m,'node-root'));
});
test('arranging branches changes coordinates while preserving text, relations and extensions',()=>{
  const m=map();C.addNode(m,'node-root','A','a');C.addNode(m,'a','B','b');C.setLink(m,{from:'b',to:'node-root',label:'Другая связь'},'one');m.nodes[1].extension={kept:true};
  const withoutCoordinates=value=>value.nodes.map(({x,y,...node})=>node),before=withoutCoordinates(C.clone(m)),links=C.clone(m.links);C.arrange(m);
  assert.deepEqual(withoutCoordinates(m),before);assert.deepEqual(m.links,links);assert.equal(m.nodes[2].x,520);C.validate(data(m));
});
