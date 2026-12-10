/* Magic Planner build: 39 */
/* The shell reuses the planner's navigation, theme button and account settings. */
(function(root){
  'use strict';
  let initialized=false,tooltipTarget=null;
  const contexts=new WeakMap(),gestures=new WeakMap();
  const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()});
  const current=context=>!!context&&context.state===state&&context.scope===scope();
  const desktop=()=>root.innerWidth>=900&&document.body.dataset.device!=='phone';
  const collapsed=()=>state.settings?.sidebarCollapsed===true;
  function hideTooltip(){
    if(tooltipTarget)tooltipTarget.removeAttribute('aria-describedby');
    tooltipTarget=null;const tooltip=document.getElementById('plannerShellTooltip');if(tooltip)tooltip.hidden=true;
  }
  function showTooltip(target){
    if(!desktop()||!collapsed()||!target||target.hidden)return hideTooltip();
    const text=target.dataset.shellLabel;if(!text)return hideTooltip();
    hideTooltip();const tooltip=document.getElementById('plannerShellTooltip');tooltipTarget=target;tooltip.textContent=text;tooltip.hidden=false;
    target.setAttribute('aria-describedby',tooltip.id);const rect=target.getBoundingClientRect();
    tooltip.style.left=Math.min(Math.max(8,rect.right+12),Math.max(8,root.innerWidth-220))+'px';
    tooltip.style.top=Math.max(8,Math.min(rect.top+rect.height/2,root.innerHeight-35))+'px';
  }
  function capture(button){
    contexts.set(button,owner());
  }
  function watchInteraction(button){
    button.addEventListener('pointerdown',()=>gestures.set(button,owner()));
    button.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key))gestures.set(button,owner());});
  }
  function guard(button){
    const observed=gestures.get(button)||contexts.get(button);gestures.delete(button);
    if(current(observed))return true;
    refresh();if(typeof toast==='function')toast('Аккаунт или данные изменились. Повтори действие.');return false;
  }
  function change(callback,button){
    if(!guard(button))return false;
    callback();save();applySettings();return true;
  }
  function decorateAction(button,icon,label){
    if(!button)return;
    if(!button.querySelector('.shell-builder-icon')){
      const symbol=document.createElement('span');symbol.className='shell-builder-icon';symbol.textContent=icon;symbol.setAttribute('aria-hidden','true');
      const text=document.createElement('span');text.className='shell-action-label';text.textContent=label;button.replaceChildren(symbol,text);
    }
    button.setAttribute('aria-label',label);button.title=label;button.dataset.shellLabel=label;
  }
  function refresh(){
    if(!initialized)return;
    const nav=document.getElementById('plannerNavSlot');if(!nav)return;
    const compact=collapsed();document.body.dataset.shellDesign='true';document.body.dataset.sidebarCollapsed=String(compact);
    const toggle=document.getElementById('plannerSidebarCollapse');
    toggle.setAttribute('aria-expanded',String(!compact));toggle.setAttribute('aria-label',compact?'Развернуть меню':'Свернуть меню');toggle.title=compact?'Развернуть меню':'Свернуть меню';toggle.dataset.shellLabel=toggle.title;toggle.textContent=compact?'›':'‹';capture(toggle);
    for(const button of nav.querySelectorAll('.navbtn')){
      const text=button.lastElementChild?.textContent?.trim()||button.getAttribute('aria-label')||'Раздел';
      button.dataset.shellLabel=text;button.title=text;button.setAttribute('aria-label',text);
      button.firstElementChild?.setAttribute('aria-hidden','true');
    }
    decorateAction(document.getElementById('builderAddSection'),'+','Добавить раздел');
    decorateAction(document.getElementById('builderConfigureMenu'),'☷','Настроить меню');
    const theme=document.getElementById('cabinetTheme'),themeSlot=document.getElementById('plannerShellThemeSlot');
    if(theme&&theme.parentElement!==themeSlot)themeSlot.prepend(theme);
    if(theme){theme.title=theme.getAttribute('aria-label')||'Сменить тему';theme.dataset.shellLabel=theme.title;capture(theme);}
    const cozy=document.getElementById('plannerCozyTheme');if(cozy){const active=state.settings.appearance==='cozy';cozy.classList.toggle('active',active);cozy.setAttribute('aria-pressed',String(active));capture(cozy);}
    if(tooltipTarget&&(!desktop()||!compact||!tooltipTarget.isConnected))hideTooltip();
  }
  function init(){
    if(initialized)return;const nav=document.getElementById('plannerNavSlot');if(!nav)return;initialized=true;
    const header=document.createElement('div');header.className='shell-sidebar-header';header.dataset.printIgnore='';
    const home=document.createElement('button');home.type='button';home.id='plannerShellHome';home.className='shell-sidebar-brand';home.setAttribute('aria-label','Открыть Обзор');home.title='Обзор';
    const icon=document.createElement('span');icon.className='shell-sidebar-brand-icon';icon.textContent='✦';icon.setAttribute('aria-hidden','true');const title=document.createElement('span');title.className='shell-sidebar-brand-label';title.textContent='Мой планнер';home.append(icon,title);home.onclick=()=>openPlannerView('overview');
    const toggle=document.createElement('button');toggle.type='button';toggle.id='plannerSidebarCollapse';toggle.className='shell-collapse';toggle.setAttribute('aria-controls','plannerNavSlot');toggle.onclick=()=>{hideTooltip();change(()=>{state.settings.sidebarCollapsed=!collapsed();},toggle);};
    watchInteraction(toggle);header.append(home,toggle);nav.prepend(header);
    const footer=document.createElement('div');footer.id='plannerShellThemeSlot';footer.className='shell-theme-slot';footer.dataset.printIgnore='';const themeLabel=document.createElement('span');themeLabel.className='shell-theme-label';themeLabel.textContent='Сменить тему';footer.append(themeLabel);nav.append(footer);
    const tooltip=document.createElement('div');tooltip.id='plannerShellTooltip';tooltip.className='shell-tooltip';tooltip.setAttribute('role','tooltip');tooltip.hidden=true;tooltip.dataset.printIgnore='';document.body.append(tooltip);
    const chips=document.querySelector('#settings .theme-chips');
    if(chips){const cozy=document.createElement('button');cozy.type='button';cozy.className='theme-chip';cozy.id='plannerCozyTheme';cozy.dataset.themeChoice='cozy';cozy.textContent='Барсик и Рысь · уютная';cozy.setAttribute('aria-pressed','false');cozy.onclick=()=>change(()=>{state.settings.appearance='cozy';},cozy);watchInteraction(cozy);chips.append(cozy);}
    const theme=document.getElementById('cabinetTheme');if(theme){const previousTheme=theme.onclick;watchInteraction(theme);theme.onclick=function(event){if(guard(theme))return previousTheme?.call(this,event);};}
    nav.addEventListener('pointerover',event=>showTooltip(event.target.closest('button[data-shell-label]')));
    nav.addEventListener('pointerout',event=>{if(!event.relatedTarget||!event.target.closest('button')?.contains(event.relatedTarget))hideTooltip();});
    nav.addEventListener('focusin',event=>showTooltip(event.target.closest('button[data-shell-label]')));
    nav.addEventListener('focusout',hideTooltip);nav.addEventListener('scroll',hideTooltip,{passive:true});
    root.addEventListener('resize',()=>{hideTooltip();refresh();},{passive:true});
    document.addEventListener('keydown',event=>{if(event.key==='Escape')hideTooltip();});
    document.addEventListener('planner:scope-change',()=>{hideTooltip();refresh();});
    const previousSettings=applySettings;applySettings=function(){const result=previousSettings.apply(this,arguments);refresh();return result;};
    if(typeof renderSidebarBuilder==='function'){const previousRender=renderSidebarBuilder;renderSidebarBuilder=function(){const result=previousRender.apply(this,arguments);refresh();return result;};}
    refresh();
  }
  root.PlannerShellDesign={refresh,hideTooltip,desktop};root.initPlannerShellDesign=init;
})(window);
