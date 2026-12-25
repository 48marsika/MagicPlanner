const BUILD='84';
const CACHE='magic-planner-v'+BUILD;
const scope=new URL(self.registration.scope);
const shell=new URL('index.html?planner-build='+BUILD,scope);
// Reuse existing assets verbatim. Each resource must have exactly the
// revision requested by the shell before this cache can take over.
const controlsRelease=new Set(['planner-controls.js','planner-controls.css','pet-care.css','project-workspace.css','quarterly-budget.css']);
function releaseFile(path){
  const revision=['regime.js','regime.css'].includes(path) ? BUILD : ['marketing-workspace.js','marketing-workspace.css'].includes(path) ? '83' : ['project-focus.js','project-focus.css'].includes(path) ? '82' : path==='persistence.js' ? '80' : ['planner.js','development.js','development.css'].includes(path) ? '79' : path==='notebook-additions.js' ? '78' : ['cushion.js','cushion.css','persistence.js'].includes(path) ? '77' : path==='regime-core.js' ? '76' : path==='sidebar-builder.js' ? '75' : ['planner-ux.js','molva-launch.js','molva-materials.js','molva-materials.css'].includes(path) ? '74' : path==='atelier.css' ? '72' : ['notebook-additions.js','notebook-additions.css'].includes(path) ? '73' : ['spanish-daily.js','spanish-daily.css'].includes(path) ? '71' : path==='lesson-journal.js' ? '68' : ['cloud.js','cabinet.js'].includes(path) ? '67' : path==='overview-compact.css' ? '66' : ['focus-habits.js','focus-habits.css'].includes(path) ? '65' :
    ['window-back.js','window-back.css','review-seed.js'].includes(path) ? '62' : controlsRelease.has(path) ? '61' : '60';
  return [new URL(path+'?planner-build='+revision,scope),'/* Magic Planner build: '+revision+' */'];
}
const releaseAssets=[
  [shell,'data-planner-build="'+BUILD+'"'],
  ...['cushion.js','cushion.css'].map(releaseFile),
  ...['regime-core.js','regime.js','regime.css'].map(releaseFile),
  releaseFile('atelier.css'),releaseFile('cabinet.css'),releaseFile('lesson-journal.js'),releaseFile('spanish-daily.js'),releaseFile('spanish-daily.css'),
  ...['cabinet.js','planner.js','appearance.js','persistence.js','cloud.js','treasury-table.js','development.js','workspace.js','planner-sections.js','overview-floating.js','schedule.js','schedule-lesson-students.js','schedule-students.js','schedule-import.js','builder-blocks.js','sidebar-builder.js','review-seed.js','shell-design.js','mindmap.js','schedule-categories.js','work-panels.js','dashboard.js','workload.js','goal-links.js','print.js','appearance.css','treasury-table.css','development.css','workspace.css','planner-sections.css','overview-floating.css','schedule.css','schedule-lesson-students.css','schedule-students.css','schedule-import.css','builder-blocks.css','sidebar-builder.css','shell-design.css','mindmap.css','schedule-categories.css','work-panels.css','dashboard.css','workload.css','goal-links.css','print.css'].map(releaseFile)
];
releaseAssets.push(...['planner-spaces.js','planner-spaces.css','workspace-tools.js','workspace-tools.css','finance-workspace.js','finance-workspace.css','overview-compact.js','overview-compact.css','focus-habits.js','focus-habits.css','personal-canvas.js','personal-canvas.css'].map(releaseFile));
releaseAssets.push(...['molva-launch-core.js','molva-launch.js','molva-launch.css','molva-materials.js','molva-materials.css'].map(releaseFile));
const assets=['manrope-cyrillic-wght-normal.woff2','manrope-latin-wght-normal.woff2','assets/cozy-companions.webp','manifest.webmanifest?v=15','planner-icon.svg','planner-icon-192.png','planner-icon-512.png'].map(path=>new URL(path,scope));
releaseAssets.push(...['record-links.js', 'planner-safety.js', 'planner-life.js', 'planner-ux.js', 'work-coach.js', 'project-planning.js', 'learning-workspace.js', 'finance-planning.js', 'home-routines.js', 'planner-safety.css', 'planner-life.css', 'planner-ux.css', 'work-coach.css', 'project-planning.css', 'learning-workspace.css', 'finance-planning.css', 'home-routines.css'].map(releaseFile));
releaseAssets.push(...['quarterly-budget.js','quarterly-budget.css','today-schedule.js','today-schedule.css','compact-chrome.js','compact-chrome.css'].map(releaseFile));
releaseAssets.push(...['project-week.js','project-workspace.js','project-workspace.css'].map(releaseFile));
releaseAssets.push(...['personal-wishes.js','personal-calendar.js','personal-workspace.js','personal-workspace.css'].map(releaseFile));
releaseAssets.push(...['balance-wheel.js','balance-wheel.css','personal-unified.css'].map(releaseFile));
releaseAssets.push(...['notebook-additions.js','notebook-additions.css','marketing-template-core.js','marketing-workspace.js','marketing-workspace.css','project-focus.js','project-focus.css'].map(releaseFile));
releaseAssets.push(...['pet-care.js','pet-care.css','spanish-practice.js','spanish-practice.css'].map(releaseFile));
releaseAssets.push(...['annual-health.js','annual-health.css'].map(releaseFile));
releaseAssets.push(...["year-art.js","year-links.js","year-extras.js","year-extras.css","my-year.js","my-year.css"].map(releaseFile));
releaseAssets.push(...["planner-controls.js","planner-controls.css"].map(releaseFile));
releaseAssets.push(...['window-back.js','window-back.css'].map(releaseFile));
const releaseUrls=new Set(releaseAssets.map(([url])=>url.href));

self.addEventListener('install', event=>{
  event.waitUntil((async()=>{
    // Activate only after every script and stylesheet belongs to the same complete release.
    const files=await Promise.all(releaseAssets.map(async ([url,marker])=>{
      const response=await fetch(url,{cache:'no-store'});
      if(!response.ok||!(await response.clone().text()).includes(marker)){
        throw new Error('Planner release is not available yet: '+url.pathname);
      }
      return [url,response];
    }));
    const cache=await caches.open(CACHE);
    await Promise.all(files.map(([url,response])=>cache.put(url,response)));
    await cache.addAll(assets);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event=>{
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(name=>name.startsWith('magic-planner-v')&&name!==CACHE).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  const appNavigation=request.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===shell.pathname);
  if(appNavigation){
    event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(shell))||fetch(request)));
    return;
  }
  if(releaseUrls.has(url.href)){
    event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(request))||fetch(request)));
    return;
  }
  if(request.mode==='navigate')return;
  event.respondWith(caches.open(CACHE).then(async cache=>{
    try{
      const response=await fetch(request);
      if(response.ok)await cache.put(request,response.clone());
      return response;
    }catch(error){
      return (await cache.match(request))||Response.error();
    }
  }));
});
