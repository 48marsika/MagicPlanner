const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {JSDOM}=require('jsdom');
const source=fs.readFileSync(path.join(__dirname,'..','shell-design.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'..','shell-design.css'),'utf8');

function fixture(settings={}){
  const dom=new JSDOM(`<!doctype html><body data-device="auto"><div class="app"><div class="planner-masthead"><button id="sidebarToggle" aria-expanded="false">☰</button><div id="plannerNavSlot"><nav class="tabbar"><button class="navbtn active" data-view="overview" aria-current="page"><span>◈</span><span>Обзор</span></button><button class="navbtn" data-view="work"><span>◫</span><span>Работа</span></button><div id="builderSidebarFooter"><button id="builderAddSection">+ Раздел</button><button id="builderConfigureMenu">Настроить меню</button></div></nav></div><div class="planner-toolbar"><button id="cabinetTheme">☾</button></div></div><section id="settings"><div class="theme-chips"></div></section></div></body>`,{url:'https://planner.test/',runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window,context=dom.getInternalVMContext();
  const run=code=>vm.runInContext(code,context);w.initialSettings={appearance:'emerald',device:'auto',...settings};
  run(`let state={settings:initialSettings},scopeValue='account:alice',saves=[],messages=[];window.MagicPlannerPersistence={getScope:()=>scopeValue};
  function save(){saves.push({scope:scopeValue,state:JSON.parse(JSON.stringify(state))});}
  function toast(message){messages.push(message);}
  function applySettings(){document.body.dataset.theme=state.settings.appearance;document.body.dataset.device=state.settings.device||'auto';const b=document.getElementById('cabinetTheme');b.textContent=state.settings.appearance==='graphite'?'☼':'☾';b.setAttribute('aria-label',state.settings.appearance==='graphite'?'Включить изумрудную тему':'Включить синюю тему');}
  function openPlannerView(view){document.body.dataset.view=view;}
  function renderSidebarBuilder(){}
  document.getElementById('cabinetTheme').onclick=()=>{state.settings.appearance=state.settings.appearance==='graphite'?'emerald':'graphite';save();applySettings();};
  document.getElementById('sidebarToggle').onclick=()=>{document.body.classList.toggle('sidebar-open');document.getElementById('sidebarToggle').setAttribute('aria-expanded',String(document.body.classList.contains('sidebar-open')));};
  applySettings();`);
  const theme=w.document.getElementById('cabinetTheme'),burger=w.document.getElementById('sidebarToggle');
  new vm.Script(source,{filename:'shell-design.js'}).runInContext(context);run('initPlannerShellDesign()');
  return {dom,w,run,theme,burger,get:selector=>w.document.querySelector(selector),state:()=>JSON.parse(run('JSON.stringify(state)')),saved:()=>JSON.parse(run('JSON.stringify(saves)')),close:()=>dom.window.close()};
}

test('shell initializes without state writes, reuses controls and preserves native navigation identity',()=>{
  const f=fixture();try{
    const before=f.state(),icons=[...f.w.document.querySelectorAll('.navbtn > span:first-child')].map(node=>node.textContent);
    f.run('initPlannerShellDesign();renderSidebarBuilder();applySettings();');
    assert.deepEqual(f.state(),before);assert.deepEqual(f.saved(),[]);
    assert.equal(f.w.document.querySelectorAll('#plannerSidebarCollapse').length,1);
    assert.equal(f.w.document.querySelectorAll('#cabinetTheme').length,1);
    assert.equal(f.get('#plannerShellThemeSlot #cabinetTheme'),f.theme);
    assert.equal(f.get('#sidebarToggle'),f.burger);
    assert.deepEqual([...f.w.document.querySelectorAll('.navbtn > span:first-child')].map(node=>node.textContent),icons);
    assert.equal(f.get('[data-view="overview"]').getAttribute('aria-current'),'page');
    assert.equal(f.get('#plannerSidebarCollapse').getAttribute('aria-expanded'),'true');
    assert.equal(f.get('[data-view="work"]').title,'Работа');
    assert.equal(f.get('#builderConfigureMenu').getAttribute('aria-label'),'Настроить меню');
  }finally{f.close();}
});

test('collapse persists exactly one account preference per action and keeps all labels accessible',()=>{
  const f=fixture();try{
    const button=f.get('#plannerSidebarCollapse');button.click();
    assert.equal(f.state().settings.sidebarCollapsed,true);assert.equal(f.saved().length,1);assert.equal(f.saved()[0].scope,'account:alice');
    assert.equal(f.w.document.body.dataset.sidebarCollapsed,'true');assert.equal(button.getAttribute('aria-expanded'),'false');
    assert.equal(button.getAttribute('aria-label'),'Развернуть меню');
    f.get('[data-view="work"]').focus();assert.equal(f.get('#plannerShellTooltip').hidden,false);assert.equal(f.get('#plannerShellTooltip').textContent,'Работа');
    assert.equal(f.get('[data-view="work"]').getAttribute('aria-describedby'),'plannerShellTooltip');
    f.w.document.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape'}));assert.equal(f.get('#plannerShellTooltip').hidden,true);
    button.click();assert.equal(f.state().settings.sidebarCollapsed,false);assert.equal(f.saved().length,2);
    assert.equal(f.get('[data-view="work"]').getAttribute('aria-label'),'Работа');
  }finally{f.close();}
});

test('new and renamed sections receive compact labels dynamically without changing their icons or state',()=>{
  const f=fixture({sidebarCollapsed:true});try{
    f.run(`const nav=document.querySelector('.tabbar');for(const [id,title,icon]of [['self','Я','◉'],['custom-test','Мой раздел','▤']]){const button=document.createElement('button');button.className='navbtn';button.dataset.view=id;const symbol=document.createElement('span'),label=document.createElement('span');symbol.textContent=icon;label.textContent=title;button.append(symbol,label);nav.append(button);}renderSidebarBuilder();`);
    assert.equal(f.get('[data-view="self"]').getAttribute('aria-label'),'Я');
    assert.equal(f.get('[data-view="custom-test"]').title,'Мой раздел');
    assert.equal(f.get('[data-view="custom-test"] > span:first-child').textContent,'▤');
    f.get('[data-view="custom-test"] > span:last-child').textContent='Новая подпись';f.run('renderSidebarBuilder()');
    assert.equal(f.get('[data-view="custom-test"]').dataset.shellLabel,'Новая подпись');assert.equal(f.saved().length,0);
  }finally{f.close();}
});

test('cozy is opt-in in the existing theme store and custom colors remain independent',()=>{
  const colors={background:'#172635',accent:'#F2CB75'},f=fixture({appearance:'graphite',customColors:colors});try{
    const button=f.get('#plannerCozyTheme');assert.equal(f.state().settings.appearance,'graphite');assert.equal(button.getAttribute('aria-pressed'),'false');
    button.click();assert.equal(f.state().settings.appearance,'cozy');assert.equal(f.w.document.body.dataset.theme,'cozy');
    assert.deepEqual(f.state().settings.customColors,colors);assert.equal(f.saved().length,1);assert.equal(button.getAttribute('aria-pressed'),'true');
    f.theme.click();assert.equal(f.state().settings.appearance,'graphite');assert.equal(f.saved().length,2);
    assert.equal(button.getAttribute('aria-pressed'),'false');
  }finally{f.close();}
});

test('scope replacement clears compact chrome and refuses late interactions from the former account',()=>{
  const f=fixture({sidebarCollapsed:true,appearance:'cozy'});try{
    const collapse=f.get('#plannerSidebarCollapse'),cozy=f.get('#plannerCozyTheme');
    for(const button of [collapse,cozy,f.theme])button.dispatchEvent(new f.w.Event('pointerdown',{bubbles:true}));
    f.run('state={settings:{appearance:"emerald",device:"auto"}};scopeValue="account:bob";applySettings();document.dispatchEvent(new Event("planner:scope-change"))');
    assert.equal(f.w.document.body.dataset.sidebarCollapsed,'false');assert.equal(cozy.getAttribute('aria-pressed'),'false');
    collapse.click();cozy.click();f.theme.click();assert.equal(f.saved().length,0);assert.equal(f.state().settings.appearance,'emerald');assert.equal(f.state().settings.sidebarCollapsed,undefined);
    collapse.dispatchEvent(new f.w.Event('pointerdown',{bubbles:true}));collapse.click();assert.equal(f.saved().length,1);assert.equal(f.saved()[0].scope,'account:bob');
    assert.equal(f.state().settings.sidebarCollapsed,true);
    f.run('state={settings:{appearance:"emerald",device:"auto"}};applySettings()');assert.equal(f.w.document.body.dataset.sidebarCollapsed,'false');
  }finally{f.close();}
});

test('mobile keeps the same drawer with one bottom safe-area toggle and ignores desktop collapse visually',()=>{
  const f=fixture({sidebarCollapsed:true});try{
    f.w.innerWidth=390;f.w.dispatchEvent(new f.w.Event('resize'));assert.equal(f.w.PlannerShellDesign.desktop(),false);
    f.get('[data-view="work"]').focus();assert.equal(f.get('#plannerShellTooltip').hidden,true);
    f.burger.click();assert.equal(f.w.document.body.classList.contains('sidebar-open'),true);assert.equal(f.burger.getAttribute('aria-expanded'),'true');
    assert.equal(f.w.document.querySelectorAll('#sidebarToggle').length,1);assert.equal(f.saved().length,0);
    f.w.innerWidth=1200;f.run('state.settings.device="phone";applySettings()');assert.equal(f.w.PlannerShellDesign.desktop(),false);
    assert.match(css,/@media\(min-width:900px\)[\s\S]*data-sidebar-collapsed/);
    assert.match(css,/bottom:calc\(16px \+ env\(safe-area-inset-bottom,0px\)\)/);
    assert.match(css,/data-device="phone"\][\s\S]*#sidebarToggle/);
  }finally{f.close();}
});

test('cozy semantic colors keep card, sidebar and primary controls readable',()=>{
  const declaration=css.match(/body\[data-theme="cozy"\]\s*\{([^}]+)\}/)[1];
  const tokens=Object.fromEntries([...declaration.matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map(match=>[match[1],match[2]]));
  function light(color){const c=color.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;}
  function ratio(a,b){const x=light(a),y=light(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
  for(const background of ['--panel','--panel-strong','--theme-soft','--nav','--theme-background']){
    assert.ok(ratio(tokens['--text'],tokens[background])>=4.5,background+' text');
    assert.ok(ratio(tokens['--muted'],tokens[background])>=4.5,background+' muted');
  }
  assert.ok(ratio(tokens['--on-accent'],tokens['--accent-dark'])>=4.5);
  assert.match(css,/body\[data-theme="cozy"\] \*\s*\{ scrollbar-color:/);
});

test('desktop CSS fills Auto beside either sidebar width while explicit laptop/tablet caps and phone breakpoints remain available',()=>{
  const f=fixture();try{
    const sheet=f.w.document.createElement('style');sheet.textContent=css;f.w.document.head.append(sheet);assert.ok(sheet.sheet);
    function rules(list,viewport){return [...list].flatMap(rule=>{
      if(rule.media){const query=rule.media.mediaText;if(/print|prefers-reduced-motion/.test(query))return [];
        const min=query.match(/min-width:\s*(\d+)px/),max=query.match(/max-width:\s*(\d+)px/);
        return (!min||viewport>=Number(min[1]))&&(!max||viewport<=Number(max[1]))?rules(rule.cssRules,viewport):[];}
      return rule.selectorText?[rule]:[];
    });}
    function declarations(node,viewport){const result={};for(const rule of rules(sheet.sheet.cssRules,viewport))if(node.matches(rule.selectorText))for(const property of ['width','margin-left','margin-right','--shell-sidebar-space','--shell-sidebar-width']){
      const value=rule.style.getPropertyValue(property);if(value)result[property]=value;
    }return result;}
    function pixels(expression,viewport,vars){
      const value=expression.replace(/var\((--[\w-]+)\)/g,(_,name)=>{assert.ok(vars[name],name);return vars[name];}).trim();
      if(value.startsWith('min(')){const parts=[];let depth=0,start=4;for(let i=4;i<value.length-1;i++){if(value[i]==='(')depth++;else if(value[i]===')')depth--;else if(value[i]===','&&depth===0){parts.push(value.slice(start,i));start=i+1;}}parts.push(value.slice(start,-1));return Math.min(...parts.map(part=>pixels(part,viewport,vars)));}
      if(value.startsWith('calc('))return pixels(value.slice(5,-1),viewport,vars);
      assert.match(value,/^\s*\d+(?:\.\d+)?(?:px|%)(?:\s*[-+]\s*\d+(?:\.\d+)?(?:px|%))*\s*$/);
      return [...value.matchAll(/([+-]?)\s*(\d+(?:\.\d+)?)(px|%)/g)].reduce((sum,match)=>sum+(match[1]==='-'?-1:1)*Number(match[2])*(match[3]==='%'?viewport/100:1),0);
    }
    const body=f.w.document.body,app=f.get('.app');
    for(const viewport of [899,900,1280,1920])for(const mode of ['auto','laptop','tablet','phone'])for(const compact of [false,true]){
      body.dataset.device=mode;body.dataset.sidebarCollapsed=String(compact);const stateBefore=f.state(),selected=declarations(app,viewport);
      if(viewport<900||mode==='phone'){assert.equal(selected.width,undefined);assert.equal(selected['margin-left'],undefined);continue;}
      const vars={...declarations(body,viewport),'--content-width':mode==='tablet'?'820px':'1180px'},space=compact?104:252;
      const left=pixels(selected['margin-left'],viewport,vars),width=pixels(selected.width,viewport,vars),right=pixels(selected['margin-right'],viewport,vars);
      assert.equal(left,space,`${viewport}/${mode}/${compact}: aligned with sidebar`);
      assert.equal(right,16);assert.equal(width,mode==='auto'?viewport-space-16:Math.min(viewport-space-16,mode==='tablet'?820:1180));
      assert.ok(left+width+right<=viewport);if(mode==='auto')assert.equal(left+width+right,viewport);
      if(mode==='laptop'){vars['--content-width']='960px';assert.equal(pixels(selected.width,viewport,vars),Math.min(viewport-space-16,960));}
      assert.deepEqual(f.state(),stateBefore);
    }
    assert.equal(f.saved().length,0);
  }finally{f.close();}
});
