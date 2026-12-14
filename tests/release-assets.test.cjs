const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=name=>fs.readFileSync(require.resolve('../'+name),'utf8');

test('offline shell and review request exactly the revisions verified by the service worker',()=>{
  const scope='https://example.test/MagicPlanner/';
  const self={registration:{scope},addEventListener(){}};
  const assets=vm.runInNewContext(read('service-worker.js')+'\nreleaseAssets',{self,URL});
  const urls=new Set();
  for(const [url,marker] of assets){
    const file=url.pathname.slice('/MagicPlanner/'.length);
    assert.ok(read(file).includes(marker),file+' revision');
    assert.ok(marker.includes(url.searchParams.get('planner-build')),file+' URL');
    assert.ok(!urls.has(url.href),'duplicate '+file);
    urls.add(url.href);
  }
  for(const shell of ['index.html','review.html']){
    const used=Array.from(read(shell).matchAll(/(?:src|href)="([^"]+\?planner-build=\d+)"/g),m=>new URL(m[1],scope));
    assert.ok(used.length>50);
    for(const url of used)assert.ok(urls.has(url.href),shell+' '+url.pathname);
    for(const name of ['planner-controls.css','planner-controls.js']){
      assert.equal(used.filter(url=>url.pathname.endsWith('/'+name)).length,1);
    }
  }
});
