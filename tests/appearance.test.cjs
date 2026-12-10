const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {JSDOM}=require('jsdom');
const source=fs.readFileSync(path.join(__dirname,'..','appearance.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'..','appearance.css'),'utf8');

function fixture(settings={}){
  const dom=new JSDOM(`<!doctype html><meta name="theme-color" content="#fff"><style>
  body{--panel:#FFFFFF;--panel-strong:#FFFFFF;--theme-soft:#F0F5F5;--accent:#087C62;--theme-hero:#EDF3F6;--text:#192834;color-scheme:light}
  body[data-theme="graphite"]{--panel:#1D2B3A;--panel-strong:#202F40;--theme-soft:#263B51;--accent:#78B9FF;--theme-hero:#172332;--text:#F1F6FC;color-scheme:dark}
  body[data-month-art="december"]{--panel:#FFF8ED;--panel-strong:#FFF8ED;--theme-soft:#F0E3D1;--accent:#A72B29;--theme-hero:#15213A}
  </style><body><section id="settings"><div class="setting"><h3>Оформление</h3><div class="theme-chips"></div></div></section><dialog></dialog></body>`,{url:'https://planner.test/',runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window,context=dom.getInternalVMContext();
  const run=code=>vm.runInContext(code,context);
  w.initialSettings={appearance:'emerald',monthlyTheme:false,...settings};
  run(`let state={settings:initialSettings};let saves=0,scopeValue='account:alice';
    window.MagicPlannerPersistence={getScope:()=>scopeValue};
    function save(){saves++;}
    function syncThemeChrome(){const p=getComputedStyle(document.body);document.documentElement.style.colorScheme=p.colorScheme;document.documentElement.style.scrollbarColor=p.getPropertyValue('--accent')+' '+p.getPropertyValue('--theme-soft');document.querySelector('meta').content=p.getPropertyValue('--theme-hero');}
    function applyMonthlyTheme(){if(state.settings.appearance||state.settings.monthlyTheme===false){delete document.body.dataset.monthArt;return;}document.body.dataset.monthArt='december';syncThemeChrome();}
    const capturedMonthly=applyMonthlyTheme;
    window.addEventListener('focus',applyMonthlyTheme);
    function applySettings(){applyMonthlyTheme();document.body.dataset.theme=state.settings.appearance||'autumn';syncThemeChrome();document.body.style.backgroundImage=state.settings.customBg?'url("'+state.settings.customBg+'")':'';}
  `);
  new vm.Script(source,{filename:'appearance.js'}).runInContext(context);run('initPlannerAppearance()');
  const get=selector=>w.document.querySelector(selector);
  const click=(part,color)=>{const button=get(`[data-appearance-part="${part}"][data-appearance-color="${color||''}"]`);assert.ok(button);button.click();};
  const change=(element,value)=>{element.value=value;element.dispatchEvent(new w.Event('change',{bubbles:true}));};
  return {dom,w,run,get,click,change,colors:()=>JSON.parse(run('JSON.stringify(state.settings.customColors||{})')),saves:()=>run('saves'),close:()=>dom.window.close()};
}

test('independent palettes render accessible controls and never write optional legacy settings on read',()=>{
  const f=fixture();try{
    const before=f.run('JSON.stringify(state)');
    assert.equal(f.w.document.querySelectorAll('[data-appearance-part="background"]').length,11);
    assert.equal(f.w.document.querySelectorAll('[data-appearance-part="accent"]').length,13);
    assert.equal(f.get('[data-appearance-part="background"][data-appearance-color=""]').getAttribute('aria-pressed'),'true');
    f.run('applySettings();capturedMonthly();initPlannerAppearance()');
    assert.equal(f.run('JSON.stringify(state)'),before);assert.equal(f.saves(),0);
    assert.equal(f.w.document.querySelectorAll('#plannerCustomColors').length,1);
    f.click('background','#252D38');assert.deepEqual(f.colors(),{background:'#252D38'});
    f.click('accent','#C49A27');assert.deepEqual(f.colors(),{background:'#252D38',accent:'#C49A27'});
    assert.equal(f.saves(),2);
    assert.equal(f.get('[data-appearance-part="accent"][data-appearance-color="#C49A27"]').getAttribute('aria-pressed'),'true');
    assert.equal(f.run('state.settings.appearance'),'emerald');
    f.click('background','');assert.deepEqual(f.colors(),{background:null,accent:'#C49A27'});
    assert.equal(f.w.document.body.dataset.customBackground,undefined);
    assert.equal(f.w.document.body.style.getPropertyValue('--accent-dark'),'#C49A27');
  }finally{f.close();}
});

test('all offered background/accent pairs supply readable text, links and button labels',()=>{
  const f=fixture();try{
    const api=f.w.PlannerAppearance;
    for(const [,background]of api.backgrounds)for(const [,accent]of api.accents){
      const p=api.palette(background,accent);
      for(const token of ['--theme-background','--panel','--panel-strong','--theme-soft','--nav']){
        assert.ok(api.contrast(p['--text'],p[token])>=4.5,`${background} ${token} text`);
        assert.ok(api.contrast(p['--muted'],p[token])>=4.5,`${background} ${token} muted`);
      }
      for(const token of ['--panel','--panel-strong','--theme-soft'])assert.ok(api.contrast(p['--accent'],p[token])>=4.5,`${background} ${accent} link`);
      assert.equal(p['--accent-dark'],accent);
      assert.ok(api.contrast(p['--on-accent'],accent)>=4.5,`${accent} button`);
    }
    for(const arbitrary of ['#777777','#808000','#F0FF00','#000000','#FFFFFF','#876A80']){
      const p=api.palette(arbitrary,arbitrary);
      for(const token of ['--theme-background','--panel','--panel-strong','--theme-soft'])assert.ok(api.contrast(p['--text'],p[token])>=4.5,arbitrary+' '+token);
      assert.ok(api.contrast(p['--on-accent'],arbitrary)>=4.5);
    }
  }finally{f.close();}
});

test('custom colors survive captured monthly focus callbacks and theme settings while reset restores decoration',()=>{
  const f=fixture({appearance:'',monthlyTheme:true,customBg:'https://planner.test/own.jpg',customColors:{background:'#E0E9DF',accent:'#DB2777'}});try{
    const before=f.run('JSON.stringify(state)');
    assert.equal(f.w.document.body.dataset.monthArt,'december');
    assert.equal(f.w.document.body.dataset.customBackground,'true');
    f.run('capturedMonthly()');f.w.dispatchEvent(new f.w.Event('focus'));
    assert.equal(f.w.document.body.style.getPropertyValue('--theme-background'),'#E0E9DF');
    assert.equal(f.w.document.body.style.getPropertyValue('--accent-dark'),'#DB2777');
    assert.equal(f.run('JSON.stringify(state)'),before);assert.equal(f.saves(),0);
    f.run('state.settings.appearance="graphite";applySettings()');
    assert.equal(f.w.document.body.style.getPropertyValue('--theme-background'),'#E0E9DF');
    f.get('#plannerAppearanceReset').click();
    assert.deepEqual(f.colors(),{background:null,accent:null});assert.equal(f.saves(),1);
    assert.equal(f.w.document.body.dataset.customColors,undefined);
    assert.equal(f.w.document.body.style.getPropertyValue('--theme-background'),'');
    assert.equal(f.w.document.body.style.getPropertyValue('--accent-dark'),'');
    assert.equal(f.w.getComputedStyle(f.w.document.body).getPropertyValue('--accent'),'#78B9FF');
    assert.match(f.w.document.body.style.backgroundImage,/own\.jpg/);
    assert.match(css,/body\[data-custom-background\][\s\S]*background-image:none!important/);
    assert.match(css,/data-custom-colors[\s\S]*scrollbar-color/);
  }finally{f.close();}
});

test('hex picker validates and normalizes input without accepting CSS or writing invalid state',()=>{
  const f=fixture();try{
    const field=f.get('[data-appearance-hex="accent"]');field.focus();f.change(field,'#aabbcc');
    assert.deepEqual(f.colors(),{accent:'#AABBCC'});assert.equal(f.saves(),1);
    f.change(field,'#abc');assert.equal(f.saves(),1);assert.equal(field.getAttribute('aria-invalid'),'true');
    assert.match(f.get('#plannerAppearanceStatus').textContent,/#RRGGBB/);
    f.change(field,'red');assert.equal(f.saves(),1);
    f.change(field,'');assert.deepEqual(f.colors(),{accent:null});assert.equal(f.saves(),2);
    const picker=f.get('[data-appearance-picker="background"]');picker.focus();f.change(picker,'#151f2e');
    assert.equal(f.colors().background,'#151F2E');assert.equal(f.w.document.body.style.colorScheme,'dark');
    assert.equal(f.w.document.documentElement.style.colorScheme,'dark');
  }finally{f.close();}
});

test('account replacement clears old inline colors and refuses a late native picker or detached choice',()=>{
  const f=fixture({customColors:{background:'#252D38',accent:'#C53438'}});try{
    const picker=f.get('[data-appearance-picker="background"]');picker.dispatchEvent(new f.w.Event('pointerdown',{bubbles:true}));
    const stale=f.get('[data-appearance-part="accent"][data-appearance-color="#7C3AED"]').cloneNode(true);
    const original=f.get('[data-appearance-part="accent"][data-appearance-color="#7C3AED"]');stale.onclick=original.onclick;original.remove();
    f.run('state={settings:{appearance:"emerald",monthlyTheme:false}};scopeValue="account:bob";document.dispatchEvent(new Event("planner:scope-change"))');
    assert.equal(f.w.document.body.dataset.customColors,undefined);
    assert.equal(f.w.document.body.style.getPropertyValue('--text'),'');
    f.change(picker,'#ECE5F4');stale.click();
    assert.deepEqual(f.colors(),{});assert.equal(f.saves(),0);
    assert.match(f.get('#plannerAppearanceStatus').textContent,/изменились/);
    picker.dispatchEvent(new f.w.Event('pointerdown',{bubbles:true}));f.change(picker,'#e2edf5');
    assert.deepEqual(f.colors(),{background:'#E2EDF5'});assert.equal(f.saves(),1);
    f.run('state={settings:{appearance:"graphite",customColors:{accent:"#087f8c"}}};applySettings()');
    assert.equal(f.w.document.body.dataset.customBackground,undefined);
    assert.equal(f.w.document.body.style.getPropertyValue('--theme-background'),'');
    assert.equal(f.w.document.body.style.getPropertyValue('--accent-dark'),'#087F8C');
    assert.equal(f.saves(),1);
  }finally{f.close();}
});
