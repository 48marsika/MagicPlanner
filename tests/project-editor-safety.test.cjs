/* Magic Planner build: 45 */
const test=require('node:test'),assert=require('node:assert/strict');
const {createApp,click,change,submit}=require('./app-fixture.cjs');
const form=f=>f.document.getElementById('molvaCardForm');
const card=(f,index=0)=>f.document.querySelector('#molvaColumns [data-molva-card="'+index+'"]');
function edit(f,index=0){card(f,index).querySelector('.molva-title').click();return form(f);}
function validate(f){f.run('PlannerPersistenceCore.validateState(state,defaults)');assert.deepEqual(f.errors,[]);}
async function fixture(){const f=await createApp();f.run(`state.molvaCards=[{id:0,title:'Zero lesson',note:'Keep original',stage:'next',extra:{keep:true}},{id:'0',title:'String zero',note:'Other typed ID',stage:'doing'}];state.lipchankaCards=[{id:0,title:'Other project zero',note:'Different board',stage:'next'}];state.peresvetCards=[];activeProjectBoard='molva';save();renderAll();PlannerSpaces.open('projects','molvaBoard');renderMolvaBoard()`);return f;}
function drag(f,node,type){const event=new f.window.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(event,'dataTransfer',{value:{effectAllowed:'',dropEffect:'',setData(){}}});node.dispatchEvent(event);return event;}

test('reading legacy project cards never assigns IDs; cancel is pure and only explicit save creates an ID',async()=>{
 const f=await fixture();try{f.run(`state.molvaCards=[{title:'Legacy',note:'Keep',stage:'next',extra:{yes:true}}];save();renderMolvaBoard()`);const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;f.run('renderMolvaBoard();renderMolvaBoard()');const existing=edit(f);assert.equal(existing.elements.deadline.type,'date');assert.equal(existing.querySelectorAll('[name=deadline]').length,1);click(f,'#molvaCardClose');assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);edit(f);submit(f,existing);assert.equal(typeof f.state().molvaCards[0].id,'string');assert.deepEqual(f.state().molvaCards[0].extra,{yes:true});assert.equal(f.state().molvaCards[0].planning,undefined);validate(f);
 }finally{f.close();}
});

test('numeric zero and string zero stay distinct on edit and deadline changes preserve all planning metadata',async()=>{
 const f=await fixture();try{f.run(`state.molvaCards[0].planning={milestone:true,deadline:'2026-12-15',dependsOn:[{board:'molva',id:'0'}],extension:{keep:true}};save();renderMolvaBoard()`);const before=f.state().molvaCards[1],editor=edit(f);assert.equal(editor.elements.deadline.value,'2026-12-15');editor.elements.title.value='Edited zero';editor.elements.note.value='Edited note';editor.elements.deadline.value='2026-12-20';submit(f,editor);const s=f.state();assert.equal(s.molvaCards[0].id,0);assert.equal(s.molvaCards[0].title,'Edited zero');assert.deepEqual(s.molvaCards[1],before);assert.deepEqual(s.molvaCards[0].planning,{milestone:true,deadline:'2026-12-20',dependsOn:[{board:'molva',id:'0'}],extension:{keep:true}});assert.deepEqual(s.molvaCards[0].extra,{keep:true});edit(f);editor.elements.deadline.value='';submit(f,editor);assert.equal(f.state().molvaCards[0].planning.deadline,null);assert.equal(f.state().molvaCards[0].planning.extension.keep,true);validate(f);
 }finally{f.close();}
});

test('new-card cancel creates nothing, explicit create uses the captured board, and invalid deadline fails before mutation',async()=>{
 const f=await fixture();try{const before=f.state();click(f,'#molvaAdd');form(f).elements.title.value='Not saved';click(f,'#molvaCardClose');assert.deepEqual(f.state(),before);click(f,'#molvaAdd');const editor=form(f);editor.elements.title.value='Created only here';editor.elements.deadline.value='2026-12-31';submit(f,editor);assert.equal(f.state().molvaCards.length,3);assert.equal(f.state().lipchankaCards.length,1);assert.equal(f.state().molvaCards[0].planning.deadline,'2026-12-31');edit(f);const deadline=editor.elements.deadline;Object.defineProperty(deadline,'value',{value:'2026-02-30',configurable:true});const snapshot=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;editor.elements.title.value='Must not save';submit(f,editor);assert.deepEqual(f.state(),snapshot);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);delete deadline.value;validate(f);
 }finally{f.close();}
});

test('switching project rejects old create and edit drafts including an A to B to A round trip',async()=>{
 const f=await fixture();try{let editor=edit(f);editor.elements.title.value='Wrong destination';f.run(`activeProjectBoard='lipchanka';renderMolvaBoard()`);let before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;submit(f,editor);assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.equal(f.document.getElementById('molvaCardDialog').open,false);f.run(`activeProjectBoard='molva';renderMolvaBoard()`);edit(f);editor.elements.title.value='Round trip stale';f.run(`activeProjectBoard='lipchanka';renderMolvaBoard();activeProjectBoard='molva';renderMolvaBoard()`);before=f.state();submit(f,editor);assert.deepEqual(f.state(),before);click(f,'#molvaAdd');editor.elements.title.value='Old new draft';f.run(`activeProjectBoard='lipchanka';renderMolvaBoard()`);before=f.state();submit(f,editor);assert.deepEqual(f.state(),before);validate(f);
 }finally{f.close();}
});

test('account replacement refuses captured save/delete and old select even when the new account uses matching IDs',async()=>{
 const f=await fixture();try{const editor=edit(f),oldSave=editor.onsubmit,oldDelete=f.document.getElementById('molvaCardDelete').onclick,oldNode=card(f),oldSelect=oldNode.querySelector('select');editor.elements.title.value='Account A draft';await f.window.MagicPlannerPersistence.switchAccount('project-editor-other');f.run(`state.molvaCards=[{id:0,title:'Account B zero',note:'Keep B',stage:'next'}];activeProjectBoard='molva';save();renderMolvaBoard()`);const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;oldSave(new f.window.Event('submit',{cancelable:true}));oldDelete();f.document.getElementById('molvaColumns').append(oldNode);oldSelect.value='done';change(f,oldSelect);assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);validate(f);
 }finally{f.close();}
});

test('full-record CAS rejects a stale edit and delete after metadata changes and never recreates a deleted card',async()=>{
 const f=await fixture();try{let editor=edit(f);editor.elements.title.value='Stale title';const oldDelete=f.document.getElementById('molvaCardDelete').onclick;f.run(`state.molvaCards[0].extra.keep=false;save();renderMolvaBoard()`);let before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;submit(f,editor);oldDelete();assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);click(f,'#molvaCardClose');edit(f);f.run(`state.molvaCards.shift();save();renderMolvaBoard()`);before=f.state();submit(f,editor);assert.deepEqual(f.state(),before);assert.equal(f.state().molvaCards.length,1);assert.equal(f.state().molvaCards[0].id,'0');validate(f);
 }finally{f.close();}
});

test('duplicate typed IDs reject edit, delete and direct move rather than choosing the first record',async()=>{
 const f=await fixture();try{edit(f);const oldDelete=f.document.getElementById('molvaCardDelete').onclick;f.run(`state.molvaCards.push({id:0,title:'Duplicate number zero',note:'Keep both',stage:'next'});save();renderMolvaBoard()`);const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;submit(f,form(f));oldDelete();assert.equal(f.run(`moveMolvaCard(0,'done')`),false);card(f).querySelector('.molva-title').click();const select=card(f).querySelector('select');select.value='done';change(f,select);assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);assert.equal(f.run(`moveMolvaCard('0','done')`),true);assert.equal(f.state().molvaCards[0].id,'0');assert.equal(f.state().molvaCards[0].stage,'done');assert.equal(f.state().molvaCards.filter(c=>c.id===0).every(c=>c.stage==='next'),true);validate(f);
 }finally{f.close();}
});

test('numeric zero native drag and select move the same entity to front without losing unknown properties',async()=>{
 const f=await fixture();try{const other=f.state().molvaCards[1];drag(f,card(f),'dragstart');const target=f.document.querySelector('[data-molva-stage=done]');drag(f,target,'dragover');drag(f,target,'drop');assert.equal(f.state().molvaCards[0].id,0);assert.equal(f.state().molvaCards[0].stage,'done');assert.deepEqual(f.state().molvaCards[0].extra,{keep:true});assert.deepEqual(f.state().molvaCards[1],other);const select=card(f).querySelector('select');select.value='doing';change(f,select);assert.equal(f.state().molvaCards[0].stage,'doing');validate(f);
 }finally{f.close();}
});

test('cross-board drag and edited-card drop reject stale leases with no writes to another card',async()=>{
 const f=await fixture();try{drag(f,card(f),'dragstart');f.run(`activeProjectBoard='lipchanka';renderMolvaBoard()`);let before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;drag(f,f.document.querySelector('[data-molva-stage=done]'),'drop');assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);f.run(`activeProjectBoard='molva';renderMolvaBoard()`);drag(f,card(f),'dragstart');f.run(`state.molvaCards[0].note='Changed while dragging';save();renderMolvaBoard()`);before=f.state();revision=f.window.MagicPlannerPersistence.getRecord().revision;drag(f,f.document.querySelector('[data-molva-stage=done]'),'drop');assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);validate(f);
 }finally{f.close();}
});

test('hidden-board rendering never rebinds an old visible card DOM to another project at the same index',async()=>{
 const f=await fixture();try{const stale=card(f),select=stale.querySelector('select');f.run(`document.getElementById('molvaBoard').hidden=true;activeProjectBoard='lipchanka';renderMolvaBoard()`);const before=f.state(),revision=f.window.MagicPlannerPersistence.getRecord().revision;select.value='done';change(f,select);assert.deepEqual(f.state(),before);assert.equal(f.window.MagicPlannerPersistence.getRecord().revision,revision);validate(f);
 }finally{f.close();}
});

test('fresh deletion and Undo restore the same numeric-ID card and metadata to its original board',async()=>{
 const f=await fixture();try{const original=f.state().molvaCards,other=f.state().lipchankaCards;edit(f);click(f,'#molvaCardDelete');assert.equal(f.state().molvaCards.length,1);assert.equal(f.state().recoveryBin.items.length,1);f.run(`activeProjectBoard='lipchanka';renderMolvaBoard()`);click(f,'#undoDelete');assert.deepEqual(f.state().molvaCards,original);assert.deepEqual(f.state().lipchankaCards,other);validate(f);
 }finally{f.close();}
});
