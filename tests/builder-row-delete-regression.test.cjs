const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp,click,change}=require('./app-fixture.cjs');

test('focused cell commit rebases its Delete snapshot, while an unseen change to another cell still blocks row deletion',async()=>{
  const f=await createApp();try{
    f.run('mutateBuilder(config=>{config.blocks.push({id:"row-cas-table",type:"table",title:"Проверочная таблица",table:{columns:[{id:"name",label:"Название",type:"text"},{id:"sum",label:"Сумма",type:"number"}],rows:[{id:"row-one",cells:{name:"Исходное",sum:""},extension:{kept:true}}]}});for(const section of config.sections)if(["work","personal"].includes(section.id))section.blocks.push("row-cas-table")});PlannerSpaces.open("work","row-cas-table")');
    const host=()=>f.document.querySelector('.builder-section-blocks[data-builder-section="work"]'),rows=()=>f.state().workspaceBuilder.blocks.find(block=>block.id==='row-cas-table').table.rows;
    let input=host().querySelector('[data-builder-cell="sum"]'),button=host().querySelector('[data-builder-delete-row]');input.focus();input.value='12,50';change(f,input);
    assert.equal(f.document.activeElement,input);assert.equal(host().querySelector('[data-builder-delete-row]'),button);assert.equal(rows()[0].cells.sum,12.5);
    button.click();assert.equal(rows().length,0,'immediate Delete uses the acknowledged local cell edit');click(f,'#undoDelete');assert.equal(rows().length,1);assert.equal(rows()[0].cells.sum,12.5);assert.deepEqual(rows()[0].extension,{kept:true});
    input.blur();f.run('renderSidebarBuilder()');input=host().querySelector('[data-builder-cell="name"]');button=host().querySelector('[data-builder-delete-row]');input.focus();
    f.run('mutateBuilder(config=>{config.blocks.find(block=>block.id==="row-cas-table").table.rows[0].cells.sum=30})');input.value='Своя правка текста';change(f,input);assert.equal(rows()[0].cells.name,'Своя правка текста');assert.equal(rows()[0].cells.sum,30);
    button.click();assert.equal(rows().length,1,'another-cell change was never acknowledged by this retained row control');assert.match(host().querySelector('.builder-block-message').textContent,/Строка изменилась/);assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
