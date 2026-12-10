const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const {createApp}=require('./app-fixture.cjs');
const repo=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(repo,'index.html'),'utf8');
const css=fs.readFileSync(path.join(repo,'dashboard.css'),'utf8');

test('the initial HTML hides the banner while preserving settings targets and the legacy home control',()=>{
  const dom=new JSDOM(html);try{
    const d=dom.window.document,banner=d.getElementById('plannerBanner');assert.ok(banner);assert.equal(banner.hidden,true);assert.equal(banner.getAttribute('aria-hidden'),'true');
    for(const id of ['plannerTitle','plannerQuote','monthArtImage'])assert.equal(banner.querySelectorAll('#'+id).length,1);
    assert.ok(d.getElementById('cabinetHome'),'the legacy home ID remains available to its original handler');
  }finally{dom.window.close();}
});

test('the removed banner takes no layout space across view, theme and device selectors, including old visible-banner rules',()=>{
  const dom=new JSDOM('<!doctype html><body><header id="plannerBanner" class="hero planner-compact-banner"><h1>Legacy</h1></header></body>');try{
    const d=dom.window.document,style=d.createElement('style');style.textContent=css;d.head.append(style);
    const legacy=d.createElement('style');legacy.textContent='body[data-month-art] .hero,body[data-theme="cozy"] .hero.planner-compact-banner {display:grid;height:240px;min-height:220px;margin:20px;padding:24px}';d.head.append(legacy);
    for(const view of ['overview','work','self','projects','settings'])for(const device of ['auto','laptop','phone'])for(const theme of ['emerald','graphite','cozy','christmas']){
      d.body.dataset.view=view;d.body.dataset.device=device;d.body.dataset.theme=theme;d.body.dataset.monthArt='december';
      const computed=dom.window.getComputedStyle(d.getElementById('plannerBanner'));assert.equal(computed.display,'none',view+'/'+device+'/'+theme);
    }
  }finally{dom.window.close();}
});

test('render, settings, import and account replacement retain old title/quote preferences without restoring the banner',async()=>{
  const f=await createApp();try{
    const banner=f.document.getElementById('plannerBanner'),P=f.window.MagicPlannerPersistence;
    const sidebarHome=f.document.getElementById('plannerShellHome'),legacyHome=f.document.getElementById('cabinetHome');
    assert.ok(sidebarHome);assert.equal(sidebarHome.hidden,false);assert.equal(sidebarHome.closest('[hidden]'),null);assert.notEqual(sidebarHome.getAttribute('aria-hidden'),'true');assert.equal(sidebarHome.tabIndex,0);assert.equal(typeof sidebarHome.onclick,'function');assert.match(sidebarHome.textContent,/Мой планнер/);
    assert.equal(f.document.body.dataset.compactChrome,'true');assert.equal(legacyHome.getAttribute('aria-hidden'),'true');assert.equal(legacyHome.tabIndex,-1);
    f.run(`state.settings.title='Сохранённое название QA';state.settings.quote='Сохранённая фраза QA';state.settings.appearance='cozy';save();applySettings();`);
    const saved=f.state(),revision=P.getRecord().revision;
    for(const view of ['overview','work','self','development','treasury','projects','personal','misc','other','settings']){
      f.run(`openPlannerView('${view}');renderAll();applySettings();`);assert.equal(banner.hidden,true);assert.equal(banner.getAttribute('aria-hidden'),'true');
    }
    assert.deepEqual(f.state(),saved);assert.equal(P.getRecord().revision,revision);
    assert.equal(f.document.getElementById('plannerTitle').textContent,saved.settings.title);assert.equal(f.document.getElementById('plannerQuote').textContent,saved.settings.quote);
    assert.equal(f.document.getElementById('titleInput').value,saved.settings.title);assert.equal(f.document.getElementById('quoteInput').value,saved.settings.quote);
    await P.switchAccount('qa-banner-account');assert.equal(banner.hidden,true);
    assert.equal(await P.importText(JSON.stringify({format:'magic-planner-backup',schemaVersion:5,state:saved})),true);
    assert.deepEqual(f.state().settings,saved.settings);assert.equal(f.document.getElementById('plannerBanner'),banner);assert.equal(banner.hidden,true);assert.equal(banner.classList.contains('planner-compact-banner'),false);
    f.run(`state.settings.appearance='';state.settings.monthlyTheme=true;save();applySettings();renderPlannerDashboard();`);f.window.dispatchEvent(new f.window.Event('focus'));
    assert.equal(banner.hidden,true);assert.equal(f.document.getElementById('monthArtImage').parentElement,banner);assert.equal(f.document.getElementById('plannerShellHome'),sidebarHome);assert.equal(f.document.getElementById('cabinetHome'),legacyHome);assert.equal(legacyHome.getAttribute('aria-hidden'),'true');assert.equal(legacyHome.tabIndex,-1);assert.equal(sidebarHome.hidden,false);
    assert.deepEqual(f.errors,[]);
  }finally{f.close();}
});
