const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../persistence.js');
const defaults={settings:{title:'Планнер',appearance:'emerald'},week:{Понедельник:[]}};
const saved=()=>JSON.parse(JSON.stringify(defaults));

test('optional custom colors roundtrip with independent theme defaults and preserve legacy appearance',()=>{
  assert.deepEqual(core.validateState(defaults,defaults),defaults);
  assert.equal('customColors' in defaults.settings,false);
  for(const customColors of [{background:'#f3eefb',accent:'#663399'},{background:'#FFFFFF',accent:null},{background:null,accent:'#008080'},{background:null,accent:null},{}]){
    const state=saved();state.settings.customColors=customColors;
    assert.deepEqual(core.validateState(state,defaults),state);
    assert.deepEqual(core.parseBackup(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state}),defaults),state);
    assert.equal(state.settings.appearance,'emerald');
  }
});

test('custom color validation rejects malformed values before import or cloud replacement',()=>{
  for(const customColors of [null,[],true,'#ffffff',{background:'#fff'},{accent:'#xyzxyz'},{background:'url(https://example.com/image)'},{accent:'red;display:none'},{background:42},{accent:{hex:'#ffffff'}}]){
    const state=saved();state.settings.customColors=customColors;
    assert.throws(()=>core.validateState(state,defaults));
    assert.throws(()=>core.parseBackup(JSON.stringify(state),defaults));
  }
});
