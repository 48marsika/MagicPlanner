/* Magic Planner build: 53 */
/* Presentation only: preserve the planner's controls, source DOM and stored preferences. */
(function(root){
  'use strict';
  if(typeof document==='undefined')return;
  let ready=false,rendering=false,queued=false,observer=null,sequence=0;
  const managed=new Map(),normal=text=>String(text||'').replace(/\s+/g,' ').trim();
  function attribute(node,name,value){if(value===null)node.removeAttribute(name);else if(node.getAttribute(name)!==value)node.setAttribute(name,value);}
  function restore(record){attribute(record.label,'role',record.role);attribute(record.label,'aria-level',record.level);attribute(record.page,'aria-labelledby',record.labelledby);record.toolbar.classList.remove('compact-section-toolbar');}
  function matchingHeadings(page,label){
    const headings=[...page.children].filter(node=>node.classList.contains('dashboard-heading'));
    const cabinet=[...page.children].find(node=>node.id==='cabinet');if(cabinet)headings.push(...[...cabinet.children].filter(node=>node.classList.contains('dashboard-heading')));
    for(const heading of headings){heading.classList.remove('compact-page-heading','compact-heading-only','compact-control-heading');for(const h1 of heading.querySelectorAll('h1'))h1.classList.remove('compact-duplicate-heading');}
    return headings.filter(heading=>[...heading.querySelectorAll('h1')].some(h=>normal(h.textContent)===normal(label.textContent)));
  }
  function render(){
    if(!ready||rendering)return;rendering=true;observer?.disconnect();
    try{
      document.body.dataset.compactChrome='true';
      const brand=document.getElementById('cabinetHome');if(brand){attribute(brand,'aria-hidden','true');brand.tabIndex=-1;}
      const app=document.querySelector('.app'),pages=new Set(app?[...app.children].filter(node=>node.classList.contains('view')):[]);
      for(const [page,record]of managed)if(!pages.has(page)){restore(record);if(!page.isConnected)managed.delete(page);}
      for(const page of pages){
        const toolbar=[...page.children].find(node=>node.classList.contains('builder-section-toolbar')),label=toolbar?.querySelector(':scope > .builder-section-label');if(!toolbar||!label)continue;
        let record=managed.get(page);if(record&&record.label!==label){restore(record);managed.delete(page);record=null;}
        if(!record){record={page,toolbar,label,role:label.getAttribute('role'),level:label.getAttribute('aria-level'),labelledby:page.getAttribute('aria-labelledby')};managed.set(page,record);}
        if(!label.id){let id='compactSectionTitle-'+page.id;while(document.getElementById(id))id='compactSectionTitle-'+page.id+'-'+(++sequence);label.id=id;}
        toolbar.classList.add('compact-section-toolbar');attribute(label,'role','heading');attribute(label,'aria-level','1');attribute(page,'aria-labelledby',label.id);
        for(const heading of matchingHeadings(page,label)){
          heading.classList.add('compact-page-heading');for(const h1 of heading.querySelectorAll('h1'))if(normal(h1.textContent)===normal(label.textContent))h1.classList.add('compact-duplicate-heading');
          const controls=heading.querySelector('button,input,select,textarea,a,[tabindex],[contenteditable]');
          if(!controls&&heading.matches('.workspace-heading,.development-heading,.builder-custom-heading'))heading.classList.add('compact-heading-only');
          else heading.classList.add('compact-control-heading');
        }
      }
    }finally{rendering=false;observer?.observe(document.body,{childList:true,subtree:true});}
  }
  function relevant(record){
    const target=record.target;if(target instanceof Element&&target.matches('.app,.builder-section-toolbar,.builder-section-label,.dashboard-heading,h1'))return true;
    return [...record.addedNodes,...record.removedNodes].some(node=>node instanceof Element&&(node.matches('.view,.builder-section-toolbar,.dashboard-heading')||node.querySelector('.builder-section-toolbar')));
  }
  function queue(){if(queued)return;queued=true;Promise.resolve().then(()=>{queued=false;render();});}
  function init(){
    if(ready){render();return;}ready=true;
    if(typeof renderAll==='function'){const previous=renderAll;renderAll=function(){const result=previous.apply(this,arguments);render();return result;};}
    if(typeof openPlannerView==='function'){const previous=openPlannerView;openPlannerView=function(){const result=previous.apply(this,arguments);render();return result;};}
    if(typeof refreshOpenCabinet==='function'){const previous=refreshOpenCabinet;refreshOpenCabinet=function(){const result=previous.apply(this,arguments);render();return result;};}
    observer=new MutationObserver(records=>{if(records.some(relevant))queue();});document.addEventListener('planner:scope-change',queue);render();
  }
  root.initPlannerCompactChrome=init;root.PlannerCompactChrome={render};
})(typeof window==='undefined'?globalThis:window);
