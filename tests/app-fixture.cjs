const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {JSDOM,VirtualConsole}=require('jsdom');
const repo=path.resolve(__dirname,'..');
async function createApp(seed) {
  const errors=[];
  const virtualConsole=new VirtualConsole();
  virtualConsole.on('jsdomError',error=>{if(!/CSS|navigation|canvas/i.test(error.message))errors.push(error)});
  const html=fs.readFileSync(path.join(repo,'index.html'),'utf8').replace(/<style>[\s\S]*?<\/style>/g,'');
  const dom=new JSDOM(html,{url:'https://planner.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole});
  const w=dom.window;
  w.scrollTo=()=>{};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  w.Element.prototype.scrollIntoView=function(){};
  w.Element.prototype.animate=function(){return {finished:Promise.resolve(),cancel(){}}};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.show=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  w.confirm=()=>true;w.alert=message=>errors.push(new Error(message));
  w.fetch=()=>Promise.reject(new Error('Network disabled in app test'));
  w.URL.createObjectURL=()=> 'blob:test';w.URL.revokeObjectURL=()=>{};
  if(seed)w.localStorage.setItem('yuliaPlannerV3',JSON.stringify(seed));
  const context=dom.getInternalVMContext();
  const run=source=>vm.runInContext(source,context);
  for(const name of ['cabinet.js','mindmap.js','goal-links.js','planner-spaces.js','marketing-template-core.js','project-focus.js','marketing-workspace.js','pet-care.js','spanish-practice.js','annual-health.js','molva-launch-core.js','molva-launch.js','year-art.js','year-links.js','year-extras.js','my-year.js','workspace-tools.js','focus-habits.js','personal-canvas.js','record-links.js','planner-safety.js','planner-life.js','planner-ux.js','work-coach.js','project-planning.js','learning-workspace.js','finance-planning.js','home-routines.js','quarterly-budget.js','today-schedule.js','compact-chrome.js','personal-wishes.js','personal-calendar.js','personal-workspace.js','balance-wheel.js','regime-core.js','persistence.js','planner.js','appearance.js','treasury-table.js','development.js','workspace.js','planner-sections.js','overview-floating.js','schedule.js','schedule-categories.js','schedule-lesson-students.js','schedule-students.js','schedule-import.js','builder-blocks.js','sidebar-builder.js','regime.js','print.js','shell-design.js','work-panels.js','dashboard.js','workload.js','finance-workspace.js','overview-compact.js']) {
    new vm.Script(fs.readFileSync(path.join(repo,name),'utf8'),{filename:name}).runInContext(context);
  }
  run('initializeCabinet();initializeBudgetDashboard();initializeWorkspace();initTreasuryTable();initDevelopment();initPlannerSections();initOverviewFloatingWindows();initPlannerSchedule();initPlannerScheduleCategories();initScheduleLessonStudents();initScheduleStudents();initPlannerScheduleImport();initBuilderBlocks();initSidebarBuilder();initPlannerRegime();initPlannerPrint();initPlannerAppearance();initPlannerShellDesign();initPlannerMindmap();initPlannerGoalLinks();initPlannerWorkPanels();initPlannerDashboard();initPlannerWorkload();initPlannerFinanceWorkspace();initPlannerSpaces();initPlannerWorkspaceTools();initPlannerPersonalCanvas();initPlannerRecordLinks();initPlannerSafety();initPlannerLife();initPlannerFinancePlanning();initPlannerHomeRoutines();initPlannerWorkCoach();initPlannerProjectPlanning();initPlannerLearningWorkspace();initPlannerUx();initPlannerQuarterlyBudget();initPlannerTodaySchedule();initPlannerCompactChrome();initPlannerFocusHabits();initPlannerOverviewCompact();renderAll();openPlannerView("overview");');
  run(fs.readFileSync(path.join(repo,'project-week.js'),'utf8'));
  run(fs.readFileSync(path.join(repo,'project-workspace.js'),'utf8'));
  run(fs.readFileSync(path.join(repo,'notebook-additions.js'),'utf8'));
  run('initPlannerProjectWorkspace();initPersonalWorkspace();initNotebookAdditions();initMarketingWorkspace();initPlannerPetCare();initSpanishPractice();initPlannerAnnualHealth();initPlannerMolvaLaunch();initPlannerYear();renderAll();');
  await w.MagicPlannerPersistence.ready;
  await new Promise(resolve=>setTimeout(resolve,0));
  return {dom,window:w,document:w.document,run,errors,state:()=>JSON.parse(JSON.stringify(w.MagicPlannerBridge.getState())),close:()=>dom.window.close()};
}
const click=(f,selector)=>{const element=f.document.querySelector(selector);if(!element)throw new Error('Missing '+selector);element.click();return element;};
const change=(f,element)=>element.dispatchEvent(new f.window.Event('change',{bubbles:true}));
const submit=(f,element)=>element.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));
module.exports={createApp,click,change,submit};
