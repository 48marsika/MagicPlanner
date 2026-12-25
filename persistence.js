/* Magic Planner build: 80 */
(function (root) {
  'use strict';
  const VERSION=5, PREFIX='magic-planner:v5:', LOCAL='local';
  const copy=value=>JSON.parse(JSON.stringify(value));
  const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
  function canonical(value){
    if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
    if(plain(value))return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
    return JSON.stringify(value);
  }
  const equal=(a,b)=>canonical(a)===canonical(b);
  function validatePlannerExtensions(value){
    const taskExtras=[...Object.values(value.week||{}).flat(),...(value.inbox||[]),...(value.scheduledWeekTasks||[]).map(x=>x.task)],cardExtras=['molvaCards','lipchankaCards','peresvetCards'].flatMap(k=>value[k]||[]),expenseExtras=Object.values(value.expenseBudgets||{}).flatMap(x=>x.expenses||[]);
    const extensionChecks=[['MarketingTemplateCore','marketing-template-core',(value.workspaceBuilder?.blocks||[]).some(b=>b.marketing!==undefined)||Object.values(value.notebookAdditions?.projects||{}).some(p=>p?.marketing!==undefined)],['QuarterlyBudgetCore','quarterly-budget',Object.values(value.expenseBudgets||{}).some(record=>record.quarterlyBudget!==undefined)],['PlannerSafetyCore','planner-safety',value.recoveryBin!==undefined],['PlannerLifeCore','planner-life',value.lifePlan!==undefined||taskExtras.some(x=>x&&(x.plannerSection!==undefined||x.returnOn!==undefined))],['PlannerUxCore','planner-ux',value.settings?.uiDensity!==undefined],['WorkCoachCore','work-coach',value.workCoach!==undefined||(value.scheduleEntries||[]).some(e=>e.lessonReview!==undefined||Object.values(e.exceptions||{}).some(x=>x.lessonReview!==undefined))],['ProjectPlanningCore','project-planning',value.projectPlanning!==undefined||cardExtras.some(c=>c.planning!==undefined)],['LearningWorkspaceCore','learning-workspace',value.learningWorkspace!==undefined],['FinancePlanningCore','finance-planning',value.financePlanning!==undefined||(value.treasury?.payments||[]).some(x=>x.planning!==undefined)||expenseExtras.some(x=>x.review!==undefined)||(value.treasury?.funds||[]).some(x=>x.planning!==undefined)||value.savings52?.active?.planning!==undefined||[...(value.savings52?.pots||[]),...(value.savings52?.history||[])].some(x=>x.planning!==undefined)],['HomeRoutinesCore','home-routines',value.homeRoutines!==undefined],['PlannerFocusHabitsCore','focus-habits',(value.habits||[]).some(x=>x.frequency!==undefined||x.skips!==undefined)]];
    extensionChecks.push(['BalanceWheelCore','balance-wheel',value.balanceWheel!==undefined],['PersonalWishesCore','personal-wishes',value.personalLife!==undefined||taskExtras.some(x=>x&&(x.personalCategoryId!==undefined||x.personalWaiting!==undefined))],['PersonalCalendarCore','personal-calendar',value.settings?.personalCalendar!==undefined]);
    extensionChecks.push(['PetCareCore','pet-care',Array.isArray(value.notebookAdditions?.pets)&&value.notebookAdditions.pets.some(p=>p?.careDates!==undefined||p?.visitCompletedDate!==undefined||p?.visitTitle!==undefined)],['SpanishPracticeCore','spanish-practice',value.notebookAdditions?.spanishPractice!==undefined],['AnnualHealthCore','annual-health',value.notebookAdditions?.annualHealth!==undefined]);
    extensionChecks.push(['MolvaLaunchCore','molva-launch-core',value.notebookAdditions?.molvaLaunchChecklist!==undefined]);
    extensionChecks.push(['ProjectFocusCore','project-focus',value.projectFocus!==undefined]);
    extensionChecks.push(['PlannerCushionCore','cushion',value.safetyCushion!==undefined]);
    extensionChecks.push(['PlannerRegimeCore','regime-core',value.regime!==undefined]);
    extensionChecks.push(['PlannerYearCore','my-year',value.notebookAdditions?.yearPlans!==undefined]);
    for(const [name,file,needed]of extensionChecks){if(!needed)continue;const core=root[name]||(typeof module!=='undefined'&&typeof require==='function'?require('./'+file+'.js'):null);if(!core?.validateState)throw new Error('Не загружена проверка новых разделов: '+file);core.validateState(value);}

    if(value.settings?.customColors!==undefined){
      const colors=value.settings.customColors;
      if(!plain(colors))throw new Error('Некорректные цвета оформления.');
      for(const key of ['background','accent'])if(colors[key]!=null&&(typeof colors[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(colors[key])))throw new Error('Цвет должен быть записан в формате #RRGGBB.');
    }
    const text=(item,max)=>typeof item==='string'&&item.length<=max;
    const id=item=>text(item,160)&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(item)&&!['__proto__','prototype','constructor'].includes(item);
    const month=item=>typeof item==='string'&&/^\d{4}-(?:0[1-9]|1[0-2])$/.test(item)&&item>='1900-01'&&item<='9998-12';
    const date=item=>{
      if(typeof item!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(item)||!month(item.slice(0,7)))return false;
      const parsed=new Date(item+'T12:00:00Z');return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===item;
    };
    function records(items,label){
      if(!Array.isArray(items)||items.length>20000)throw new Error('Некорректный список: '+label);
      const ids=new Set();
      for(const item of items){if(!plain(item)||!id(item.id)||ids.has(item.id))throw new Error('Некорректный или повторяющийся ID: '+label);ids.add(item.id);}
    }
    const scheduleColors=new Set(['accent','blue','green','purple','orange','pink','red','teal','slate']);
    if(value.settings?.workload!==undefined){
      const config=value.settings.workload,hours=item=>typeof item==='number'&&Number.isFinite(item)&&item>=0&&item<=168&&Math.abs(item*100-Math.round(item*100))<0.0000001;
      if(!plain(config)||['regularHours','summerHours'].some(key=>config[key]!==undefined&&!hours(config[key])))throw new Error('Проверь недельный лимит часов.');
      if(config.overrides!==undefined){if(!plain(config.overrides)||Object.keys(config.overrides).length>6000)throw new Error('Некорректные лимиты недель.');for(const [week,limit]of Object.entries(config.overrides))if(!date(week)||new Date(week+'T12:00:00Z').getUTCDay()!==1||limit!==null&&!hours(limit))throw new Error('Проверь неделю и лимит часов.');}
    }
    if(value.settings?.workspaceViews!==undefined){const validate=root.PlannerWorkspaceToolsCore?.validateViews||(typeof module!=='undefined'&&typeof require==='function'?require('./workspace-tools.js').validateViews:null);if(!validate)throw new Error('Не загружены сохранённые виды.');validate(value.settings.workspaceViews);}
    if(value.settings?.workspacePanels!==undefined){const validate=root.PlannerSpacesCore?.validatePanels||(typeof module!=='undefined'&&typeof require==='function'?require('./planner-spaces.js').validatePanels:null);if(!validate)throw new Error('Не загружены секции разделов.');validate(value.settings.workspacePanels);}
    if(value.settings?.focusTimer!==undefined||value.weeklyFocus!==undefined||value.weeklyFocusChecks!==undefined){const core=root.PlannerFocusHabitsCore||(typeof module!=='undefined'&&typeof require==='function'?require('./focus-habits.js'):null);if(!core)throw new Error('Не загружен фокус и привычки.');core.validateSettings(value.settings?.focusTimer);core.validateFocus(value.weeklyFocus,value.weeklyFocusChecks);}
    if(value.personalCanvases!==undefined){const validate=root.PersonalCanvasCore?.validate||(typeof module!=='undefined'&&typeof require==='function'?require('./personal-canvas.js').validate:null);if(!validate)throw new Error('Не загружена свободная доска.');validate(value.personalCanvases);}
    for(const key of ['molvaCards','lipchankaCards','peresvetCards'])for(const card of value[key]||[])if(card.archived!==undefined&&typeof card.archived!=='boolean')throw new Error('Некорректная отметка архива проекта.');
    if(value.goalLinks!==undefined){const validate=root.GoalLinksCore?.validate||(typeof module!=='undefined'&&typeof require==='function'?require('./goal-links.js').validate:null);if(!validate)throw new Error('Не загружен модуль связей целей.');validate(value.goalLinks);}
    if(value.settings?.sidebarCollapsed!==undefined&&typeof value.settings.sidebarCollapsed!=='boolean')throw new Error('Некорректное состояние меню.');
    if(value.settings?.scheduleCategoryFilter!==undefined){const filter=value.settings.scheduleCategoryFilter;if(!plain(filter)||!['all','work','personal'].includes(filter.kind)||!['all','none'].includes(filter.category)&&!id(filter.category))throw new Error('Некорректный фильтр расписания.');}
    if(value.settings?.overviewWidgets!==undefined){
      const widgets=value.settings.overviewWidgets;if(!plain(widgets))throw new Error('Некорректные виджеты Обзора.');
      if(widgets.titles!==undefined&&(!plain(widgets.titles)||Object.entries(widgets.titles).some(([key,label])=>!id(key)||!text(label,120)||!label.trim())))throw new Error('Некорректное название виджета.');
      if(widgets.countdown!=null&&(!plain(widgets.countdown)||!text(widgets.countdown.title,120)||!widgets.countdown.title.trim()||!date(widgets.countdown.date)))throw new Error('Проверь дату обратного отсчёта.');
    }
    if(value.settings?.floatingWindows!==undefined){
      const windows=value.settings.floatingWindows;if(!plain(windows)||Object.keys(windows).length>30)throw new Error('Некорректная раскладка окон.');
      for(const [key,rect]of Object.entries(windows))if(!id(key)||!plain(rect)||['left','top','width','height'].some(field=>typeof rect[field]!=='number'||!Number.isFinite(rect[field])||rect[field]<0||rect[field]>20000))throw new Error('Некорректное положение окна.');
    }
    if(value.scheduleCategories!==undefined){
      records(value.scheduleCategories,'Категории расписания');if(value.scheduleCategories.length>200)throw new Error('Слишком много категорий расписания.');
      for(const category of value.scheduleCategories)if(['all','none'].includes(category.id)||!text(category.name,120)||!category.name.trim()||!scheduleColors.has(category.color)||category.archived!==undefined&&typeof category.archived!=='boolean'||category.revision!==undefined&&(!Number.isSafeInteger(category.revision)||category.revision<0))throw new Error('Некорректная категория расписания.');
    }
    if(value.mindmaps!==undefined){
      const validate=root.PlannerMindmapCore?.validate||(typeof module!=='undefined'&&typeof require==='function'?require('./mindmap.js').validate:null);
      if(!validate)throw new Error('Не загружен модуль карт мыслей.');validate(value.mindmaps);
    }

    function scheduleValues(item){
      if(item.activityType!=null&&!['lesson','work','rest','ignore'].includes(item.activityType))throw new Error('Некорректный вид нагрузки события.');
      if(item.actualMinutes!=null&&(!Number.isInteger(item.actualMinutes)||item.actualMinutes<0||item.actualMinutes>1440))throw new Error('Проверь фактическую длительность события.');
      if(item.categoryId!=null&&!id(item.categoryId))throw new Error('Некорректная категория события.');
      if(!text(item.title,240)||!item.title.trim()||!date(item.date)||!Number.isInteger(item.startMinute)||item.startMinute<0||item.startMinute>1435||!Number.isInteger(item.durationMinutes)||item.durationMinutes<5||item.startMinute+item.durationMinutes>1440||!text(item.notes,5000)||!['scheduled','done','cancelled'].includes(item.status))throw new Error('Проверь дату, время и длительность записи расписания.');
      if(item.kind!==undefined&&!['work','personal'].includes(item.kind)||item.color!==undefined&&!scheduleColors.has(item.color)||item.recurrence!==undefined&&!['none','weekly'].includes(item.recurrence))throw new Error('Проверь тип, повторение и цвет события.');
      const studentId=item.studentId!=null,studentSource=item.studentSource!=null;
      if(studentId!==studentSource||studentId&&(!id(item.studentId)||!['journal','planner'].includes(item.studentSource)))throw new Error('Некорректная ссылка на ученика урока.');
      if(item.studentName!=null&&(!text(item.studentName,200)||!studentId&&item.studentName!==''))throw new Error('Некорректное имя ученика урока.');
      // Older open clients preserve these bounded fields when changing kind.
      // Accept their snapshots; the current schedule editor clears personal refs.
    }
    if(value.scheduleStudents!==undefined){
      records(value.scheduleStudents,'Ученики планнера');
      for(const student of value.scheduleStudents)if(!text(student.name,200)||!student.name.trim())throw new Error('Укажи имя ученика до 200 символов.');
    }
    if(value.developmentItems!==undefined){
      records(value.developmentItems,'Моё развитие');
      for(const item of value.developmentItems){
        let safeUrl=item.url==='';
        if(text(item.url,2048)&&item.url){try{const url=new URL(item.url);safeUrl=['https:','http:'].includes(url.protocol)&&!url.username&&!url.password;}catch{}}
        if(!text(item.name,200)||!item.name.trim()||!safeUrl||!month(item.month)||!Number.isSafeInteger(item.priceCents)||item.priceCents<0||item.priceCents>1e12||!['work','personal'].includes(item.context)||typeof item.done!=='boolean')throw new Error('Проверь поля таблицы «Моё развитие».');
      }
    }
    if(value.scheduleEntries!==undefined){
      records(value.scheduleEntries,'Расписание');
      for(const item of value.scheduleEntries){
        scheduleValues(item);
        if(item.weeklyUntil!==undefined&&(item.recurrence!=='weekly'||!date(item.weeklyUntil)||item.weeklyUntil<item.date||(Date.parse(item.weeklyUntil)-Date.parse(item.date))%604800000!==0))throw new Error('Проверь окончание серии.');
        if(!Number.isSafeInteger(item.revision)||item.revision<0)throw new Error('Некорректная версия события.');
        for(const key of ['createdAt','updatedAt'])if(item[key]!=null&&(!text(item[key],64)||!Number.isFinite(Date.parse(item[key]))))throw new Error('Некорректная дата изменения расписания.');
        for(const key of ['importSource','importKey'])if(item[key]!==undefined&&(!text(item[key],160)||!item[key].trim()))throw new Error('Некорректная метка импорта расписания.');
        if((item.importSource!==undefined)!==(item.importKey!==undefined))throw new Error('У записи импорта должны быть обе метки источника.');
        if(item.importGroup!==undefined&&!text(item.importGroup,240)||item.importStartWeek!==undefined&&(!date(item.importStartWeek)||new Date(item.importStartWeek+'T12:00:00Z').getUTCDay()!==1))throw new Error('Некорректная неделя или группа импорта.');
        if(item.exceptions!==undefined){
          if(!plain(item.exceptions)||Object.keys(item.exceptions).length>10000||Object.keys(item.exceptions).length&&item.recurrence!=='weekly')throw new Error('Исключения допустимы только для еженедельной серии.');
          for(const [anchor,override]of Object.entries(item.exceptions)){
            if(item.weeklyUntil&&anchor>item.weeklyUntil)throw new Error('Исключение после окончания серии.');
            if(!date(anchor)||anchor<item.date||new Date(anchor+'T12:00:00Z').getUTCDay()!==new Date(item.date+'T12:00:00Z').getUTCDay()||!plain(override)||!Number.isSafeInteger(override.revision)||override.revision<0||override.deleted!==undefined&&typeof override.deleted!=='boolean')throw new Error('Некорректное исключение повторяющегося события.');
            scheduleValues({...item,date:anchor,...override});
            if(override.updatedAt!==undefined&&(!text(override.updatedAt,64)||!Number.isFinite(Date.parse(override.updatedAt))))throw new Error('Некорректная дата изменения исключения.');
          }
        }
      }
    }
  }
  function validateWorkspaceBuilder(builder){
    if(builder==null)return;
    const fail=message=>{throw new Error('Некорректный конструктор разделов: '+message);};
    const safeId=value=>typeof value==='string'&&value.length<=160&&/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(value)&&!['__proto__','prototype','constructor'].includes(value);
    const text=(value,max)=>typeof value==='string'&&value.length<=max;
    const builtins=new Set(['overview','regime','myYear','planning','work','self','development','treasury','projects','personal','misc','pets','other','settings','week','month','cabinet']);
    const sources=new Set(['today','goals','monthPlans','savings','credit','development','finance','priorities']);
    const unique=(list,label)=>{const ids=new Set();for(const item of list){if(!plain(item)||!safeId(item.id)||ids.has(item.id))fail(label+' содержит повторяющийся или недопустимый ID.');ids.add(item.id);}return ids;};
    const list=(value,max,label)=>{if(!Array.isArray(value)||value.length>max)fail(label+' должен быть списком допустимого размера.');return value;};
    const date=value=>{
      if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<'1900-01-01'||value>'9998-12-31')return false;
      const parsed=new Date(value+'T12:00:00Z');return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
    };
    if(!plain(builder)||builder.version!==1)fail('версия не поддерживается.');
    const sections=list(builder.sections,200,'Разделы'),blocks=list(builder.blocks,2000,'Блоки');
    unique(sections,'Разделы');const blockIds=unique(blocks,'Блоки');
    for(const section of sections){
      if(!text(section.title,240)||!section.title.trim()||typeof section.builtin!=='boolean'||section.hidden!=null&&typeof section.hidden!=='boolean')fail('проверь название и параметры раздела.');
      if(section.builtin!==builtins.has(section.id))fail('ID встроенного раздела не соответствует его типу.');
      if(!section.builtin&&!/^custom-[A-Za-z0-9][A-Za-z0-9_.:-]{0,152}$/.test(section.id))fail('пользовательский раздел должен иметь собственный ID custom-.');
      const refs=list(section.blocks,2000,'Блоки раздела');
      if(refs.some(id=>!safeId(id)||!blockIds.has(id))||new Set(refs).size!==refs.length)fail('ссылка на блок отсутствует или повторяется.');
    }
    for(const block of blocks){
      if(!['note','table','widget'].includes(block.type)||!text(block.title,240))fail('неизвестный тип блока или некорректное название.');
      if(block.workspaceAreas!==undefined&&(!plain(block.workspaceAreas)||Object.keys(block.workspaceAreas).length>20||Object.entries(block.workspaceAreas).some(([key,value])=>!safeId(key)||!safeId(value))))fail('проверь секции блока.');
      if(block.templateKey!==undefined&&!safeId(block.templateKey))fail('проверь шаблон блока.');
      if(block.body!=null&&!text(block.body,100000))fail('текст заметки слишком большой или имеет неверный тип.');
      if(block.image!=null&&(!text(block.image,1400000)||block.image&&!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/.test(block.image)))fail('картинка должна быть JPEG, PNG или WebP.');
      if(block.source!=null&&block.source!==''&&!sources.has(block.source)||block.type==='widget'&&!sources.has(block.source))fail('неизвестный источник виджета.');
      if(block.type!=='table'&&block.table==null)continue;
      if(!plain(block.table))fail('у таблицы нет данных.');
      const columns=list(block.table.columns,64,'Столбцы таблицы'),rows=list(block.table.rows,20000,'Строки таблицы');
      const columnIds=unique(columns,'Столбцы таблицы');unique(rows,'Строки таблицы');
      for(const column of columns)if(!text(column.label,240)||!['text','number','date','checkbox'].includes(column.type))fail('проверь подпись и тип столбца.');
      const types=new Map(columns.map(column=>[column.id,column.type]));
      for(const row of rows){
        if(!plain(row.cells)||Object.keys(row.cells).some(id=>!columnIds.has(id)))fail('значения строки не соответствуют столбцам.');
        for(const [id,value]of Object.entries(row.cells)){
          if(value===null||value==='')continue;
          const type=types.get(id);
          if(type==='text'&&!text(value,20000)||type==='number'&&(typeof value!=='number'||!Number.isFinite(value))||type==='date'&&!date(value)||type==='checkbox'&&typeof value!=='boolean')fail('значение ячейки не соответствует типу столбца.');
        }
      }
    }
  }
  function validateState(value,template){
    if(!plain(value)||!plain(value.settings)||!plain(value.week))throw new Error('В файле нет структуры планера (настроек и недели).');
    let count=0;
    function walk(node,path,depth){
      if(++count>250000||depth>45)throw new Error('Структура файла слишком большая.');
      if(node===null)return;
      if(typeof node==='number'&&!Number.isFinite(node))throw new Error('Некорректное число: '+path);
      if(typeof node==='string'&&node.length>12000000)throw new Error('Слишком большое поле: '+path);
      if(typeof node!=='object'&&!['string','number','boolean'].includes(typeof node))throw new Error('Некорректное поле: '+path);
      if(typeof node==='object'){
        if(!Array.isArray(node)&&!plain(node))throw new Error('Некорректный объект: '+path);
        for(const [key,item]of Object.entries(node)){
          if(['__proto__','prototype','constructor'].includes(key))throw new Error('Недопустимое поле в файле.');
          walk(item,path+'.'+key,depth+1);
        }
      }
    }
    walk(value,'планер',0);
    function check(node,expected,path){
      // This optional extension owns heterogeneous tables and arrays of block IDs.
      // Validate it explicitly rather than treating every array as a record list.
      if(path==='планер.workspaceBuilder')return;
      if(expected===null)return;
      if((path==='планер.treasury.funds[].current'||path==='планер.treasury.funds[].target')&&typeof node==='string'){
        // Legacy fund inputs stored their .value verbatim; preserve parseNum-compatible money strings.
        if(!Number.isFinite(Number(node.replace(/\s/g,'').replace(',','.'))))throw new Error('Некорректная сумма копилки: '+path);
        return;
      }
      if(Array.isArray(expected)){
        if(path==='планер.cabinetLayout.order'||path==='планер.cabinetLayout.hidden'){
          // Layout stores block keys, whereas the planner's other default arrays store records.
          // The previous normalizer also treated a null layout list as the empty default.
          if(node===null)return;
          if(!Array.isArray(node)||node.some(item=>typeof item!=='string'))throw new Error('Ожидался список названий блоков: '+path);
          return;
        }
        if(!Array.isArray(node)||node.some(item=>!plain(item)))throw new Error('Ожидался список записей: '+path);
        if(expected.length&&plain(expected[0]))node.forEach(item=>check(item,expected[0],path+'[]'));
      }else if(plain(expected)){
        if(!plain(node))throw new Error('Ожидался раздел: '+path);
        for(const key of Object.keys(expected))if(key in node)check(node[key],expected[key],path+'.'+key);
      }else if(typeof node!==typeof expected)throw new Error('Некорректный тип поля: '+path);
    }
    check(value,template,'планер');
    for(const tasks of Object.values(value.week)){
      if(!Array.isArray(tasks)||tasks.some(t=>!plain(t)||typeof t.text!=='string'||typeof t.done!=='boolean'))throw new Error('Некорректные задачи недели.');
    }
    const objectLists=['yearGoals','habits','inbox','recurringTasks','scheduledWeekTasks','weekHistory','molvaCards','lipchankaCards','peresvetCards','utilityObjects','houseplants','monthEvents'];
    for(const key of objectLists)if(value[key]!=null&&(!Array.isArray(value[key])||value[key].some(item=>!plain(item))))throw new Error('Некорректный список: '+key);
    for(const key of ['yearGoals','inbox','molvaCards','lipchankaCards','peresvetCards'])if(Array.isArray(value[key])&&value[key].some(item=>item.text!=null&&typeof item.text!=='string'))throw new Error('Некорректный текст: '+key);
    for(const goal of value.yearGoals||[])if(typeof goal.text!=='string')throw new Error('У цели нет названия.');
    for(const habit of value.habits||[])if(typeof habit.name!=='string'||!plain(habit.checks))throw new Error('Некорректная привычка.');
    for(const rule of value.recurringTasks||[])if(typeof rule.id!=='string'||typeof rule.text!=='string'||!Array.isArray(rule.days)||rule.days.some(day=>typeof day!=='string'))throw new Error('Некорректное правило повторения.');
    for(const event of value.monthEvents||[])if(typeof event.id!=='string'||typeof event.title!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(event.date)||event.note!=null&&typeof event.note!=='string')throw new Error('Некорректная важная дата.');
    if(value.monthPriorities!=null){
      if(!plain(value.monthPriorities))throw new Error('Некорректные приоритеты месяца.');
      for(const [period,items]of Object.entries(value.monthPriorities)){
        if(!/^\d{4}-\d{2}$/.test(period)||!Array.isArray(items)||items.length>4)throw new Error('Ожидалось до четырёх приоритетов месяца.');
        for(const item of items)if(!plain(item)||typeof item.id!=='string'||typeof item.title!=='string'||item.image!=null&&(typeof item.image!=='string'||item.image.length>1400000||item.image&&!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(item.image)))throw new Error('Некорректная картинка приоритета.');
      }
    }
    validateWorkspaceBuilder(value.workspaceBuilder);
    validatePlannerExtensions(value);
    return copy(value);
  }
  function parseBackup(text,template){
    if(typeof text!=='string'||text.length>24000000)throw new Error('Файл слишком большой (максимум 24 МБ).');
    let data;try{data=JSON.parse(text)}catch(error){throw new Error('Файл не является корректным JSON.');}
    if(plain(data)&&data.format==='magic-planner-backup'){
      if(!Number.isInteger(data.schemaVersion)||data.schemaVersion<3||data.schemaVersion>VERSION)throw new Error('Эта версия резервной копии не поддерживается.');
      return validateState(data.state,template);
    }
    return validateState(data,template);
  }
  function summary(state){
    const tasks=Object.values(state.week||{}).flat().filter(t=>t&&String(t.text||'').trim()).length;
    return tasks+' задач недели, '+(state.yearGoals||[]).length+' целей, '+(state.habits||[]).length+' привычек'+(state.developmentItems?.length?', '+state.developmentItems.length+' записей развития':'')+(state.scheduleEntries?.length?', '+state.scheduleEntries.length+' событий расписания':'');
  }
  function decision(record,remote,token){
    if(remote&&equal(record.state,remote))return 'same';
    if(record.dirty){
      if(record.baseToken===token||(!remote&&record.baseToken===null))return 'write';
      return 'conflict';
    }
    return remote?'remote':(record.baseToken===null?'write':'conflict');
  }
  function makeRecord(scope,state,options={}){
    return {format:'magic-planner-state',schemaVersion:VERSION,scope,revision:0,dirty:false,baseToken:null,updatedAt:new Date().toISOString(),state:copy(state),...options};
  }
  // Compare actual values, including edits that leave record counts unchanged.
  // Only surface known field names and formatted dates. Never display raw JSON.
  function compareVersions(local,other){
    const appearance=[],records=[],examples=[];
    const group=(name,keys,output=records)=>{
      for(const key of keys)seen.add(key);
      if(keys.some(key=>!equal(local[key],other[key])))output.push(name);
    };
    const seen=new Set();
    group('Расписание',['scheduleEntries','scheduleStudents','scheduleCategories']);
    group('Недельные задачи',['week','inbox','scheduledWeekTasks','weekStart']);
    group('Бюджет и платежи',[...new Set([...Object.keys(local),...Object.keys(other)])].filter(k=>/^(expense|salary|budget|utilit|credit|debt|ofz|income|finance)/i.test(k)));
    group('Копилки и казна',['treasury','savings52']);
    group('Подушка безопасности',['safetyCushion']);
    group('Развитие',['developmentItems','learningWorkspace','developmentTraining']);
    group('Режим',['regime']);
    group('Привычки и цели',['habits','yearGoals','monthlyGoals']);
    group('Проекты',['peresvetCards','molvaCards','lipchankaCards','projectPlanning','projectFocus']);
    group('Дом',['homeRoutines','houseplants']);
    group('Личное',['personalLife','mindmaps','balanceWheel']);
    group('Расположение окон',['cabinetLayout','dashboardLayout','sidebarCollapsed'],appearance);
    for(const key of ['settings','workspaceBuilder']){
      seen.add(key);
      const a=local[key]||{},b=other[key]||{};
      const changed=[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>!equal(a[k],b[k]));
      if(key==='settings'){
        const view=/^(accent|theme|appearance|background|sidebar|uiDensity|font|settingsTab|palette|workspaceArea|activeView|device)/i;
        if(changed.some(k=>view.test(k)))appearance.push('Цвета, вид или навигация');
        if(changed.some(k=>!view.test(k)))records.push('Другие настройки');
      }else{
        if(changed.includes('sections'))appearance.push('Меню и расположение блоков');
        if(changed.some(k=>k!=='sections'))records.push('Содержимое или настройки блоков');
      }
    }
    if([...new Set([...Object.keys(local),...Object.keys(other)])].some(k=>!seen.has(k)&&!equal(local[k],other[k])))records.push('Другие данные');
    const money=n=>(n/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
    const expenses=s=>new Map(Object.values(s.expenseBudgets||{}).flatMap(m=>(m.expenses||[]).map(e=>[e.id,e])));
    const left=expenses(local),right=expenses(other);
    let count=0;const payments=[];
    for(const id of new Set([...left.keys(),...right.keys()])){
      const a=left.get(id),b=right.get(id);if(equal(a,b))continue;
      count++;
      if(payments.length<3){
        const describe=e=>!e?'нет записи':e.date+' · '+money(e.amountCents);
        payments.push(describe(a)+' → '+describe(b)+(a&&b&&a.amountCents===b.amountCents&&a.date===b.date?' (различаются детали)':''));
      }
    }
    if(count)records.push('Расходы с различиями — '+count);
    const fmt=e=>[e.date,Number.isInteger(e.startMinute)?String(Math.floor(e.startMinute/60)).padStart(2,'0')+':'+String(e.startMinute%60).padStart(2,'0'):''].join(' ');
    const byId=new Map((other.scheduleEntries||[]).map(e=>[e.id,e]));
    for(const a of local.scheduleEntries||[]){
      const b=byId.get(a.id);if(!b)continue;
      if(fmt(a)!==fmt(b))examples.push(fmt(a)+' → '+fmt(b));
      for(const anchor of new Set([...Object.keys(a.exceptions||{}),...Object.keys(b.exceptions||{})])){
        const left={...a,date:anchor,...a.exceptions?.[anchor]},right={...b,date:anchor,...b.exceptions?.[anchor]};
        if(!left.deleted&&!right.deleted&&fmt(left)!==fmt(right))examples.push(fmt(left)+' → '+fmt(right));
        if(examples.length>=3)break;
      }
      if(examples.length>=3)break;
    }
    return {appearance,records,payments,examples:examples.slice(0,3)};
  }
  const core={VERSION,copy,plain,canonical,equal,validateState,parseBackup,summary,decision,makeRecord,compareVersions};
  if(typeof module!=='undefined'&&module.exports)module.exports=core;
  root.PlannerPersistenceCore=core;
  if(typeof document==='undefined')return;

  let template,bridge,record,remoteCandidate=null,initialized=false,dbPromise,queue=Promise.resolve(),ready=Promise.resolve(),lastCheckpoint=0,localWriteError=false;
  let memoryRecords=new Map(),storageConflict=false;
  let scope=LOCAL;
  try{scope=localStorage.getItem(PREFIX+'active')||LOCAL}catch(error){}
  function status(kind,text){
    const el=document.getElementById('cloudStatus');if(el){el.dataset.state=kind;el.textContent=text;}
    const info=document.getElementById('persistenceInfo');if(info)info.textContent=text;
  }
  function key(value=scope){return PREFIX+'state:'+value}
  function read(value){try{const raw=localStorage.getItem(key(value));if(raw){const parsed=JSON.parse(raw);if(parsed.format==='magic-planner-state'&&parsed.scope===value)return parsed;}}catch(error){}return memoryRecords.get(value)||null;}
  function openDb(){
    if(dbPromise)return dbPromise;
    dbPromise=new Promise((resolve,reject)=>{
      if(!root.indexedDB){reject(new Error('IndexedDB недоступна'));return;}
      const request=indexedDB.open('magic-planner-recovery-v5',1);
      request.onupgradeneeded=()=>{const db=request.result;db.createObjectStore('records',{keyPath:'scope'});const history=db.createObjectStore('history',{keyPath:'id'});history.createIndex('scope','scope');};
      request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('Закрой другую вкладку планера и повтори.'));
    });return dbPromise;
  }
  async function dbRecord(candidate){
    const db=await openDb();return new Promise((resolve,reject)=>{
      const tx=db.transaction('records','readwrite'),store=tx.objectStore('records'),request=store.get(candidate.scope);
      request.onsuccess=()=>{if(!request.result||request.result.revision<=candidate.revision)store.put(candidate);};
      tx.oncomplete=()=>resolve(true);tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Не удалось сохранить копию.'));
    });
  }
  async function dbRead(value){const db=await openDb();return new Promise((resolve,reject)=>{const req=db.transaction('records').objectStore('records').get(value);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});}
  function writeRecord(candidate=record){
    memoryRecords.set(candidate.scope,copy(candidate));let ok=false;
    try{
      const existing=read(candidate.scope);
      if(existing&&existing.revision>candidate.revision)throw new Error('В другой вкладке есть более новая копия.');
      localStorage.setItem(key(candidate.scope),JSON.stringify(candidate));ok=true;localWriteError=false;
    }catch(error){localWriteError=true;status('error','Не удалось сохранить в браузере. Создаю запасную копию…');}
    const draft=copy(candidate);
    queue=queue.catch(()=>{}).then(()=>dbRecord(draft)).then(()=>{
      if(!ok&&scope===draft.scope){localWriteError=false;status('offline','Сохранено в запасной памяти устройства');}
      return true;
    }).catch(()=>{if(!ok&&scope===draft.scope){localWriteError=true;showStorageError();}return ok;});
    return ok;
  }
  function showStorageError(){
    status('error','Не удалось сохранить на устройстве — скачай копию');
    const alert=document.getElementById('persistenceAlert');if(alert){alert.hidden=false;alert.textContent='Память браузера недоступна или заполнена. Последние изменения пока в открытой вкладке. Скачай резервную копию перед закрытием.';}
  }
  function load(defaults,migrate){
    template=defaults;
    const cached=read(scope);
    if(cached){try{validateState(cached.state,defaults);record=cached;return copy(cached.state)}catch(error){scope=LOCAL;}}
    let legacy=null;
    try{const raw=localStorage.getItem('yuliaPlannerV3');if(raw)legacy=validateState(JSON.parse(raw),defaults);else{const old=localStorage.getItem('yuliaPlannerV2');if(old)legacy=validateState(migrate(JSON.parse(old)),defaults);}}catch(error){status('error','Старая копия сохранена отдельно; проверь восстановление.');}
    record=makeRecord(scope,legacy||defaults,{dirty:!!legacy,legacyUnassigned:!!legacy});writeRecord();
    return copy(record.state);
  }
  function persist(state,notify=true){
    if(!record)return false;
    // A second tab must not silently overwrite a state it has not observed.
    const latest=read(scope);
    if(storageConflict||latest&&latest.revision>=record.revision&&!equal(latest.state,record.state)){
      storageConflict=true;remoteCandidate={state:latest.state,token:latest.baseToken,localRecord:latest};
      record={...record,state:copy(state),dirty:true,updatedAt:new Date().toISOString()};
      checkpoint('Несогласованные изменения вкладки',state).catch(showStorageError);
      record.conflict={token:latest.baseToken,receivedAt:new Date().toISOString(),localTab:true};
      status('error','Есть изменения в другой вкладке. Выбери версию в настройках.');
      showConflict();return false;
    }
    record={...record,state:copy(state),revision:record.revision+1,dirty:true,updatedAt:new Date().toISOString()};
    const ok=writeRecord();
    if(Date.now()-lastCheckpoint>15*60000){lastCheckpoint=Date.now();checkpoint('Автокопия').catch(()=>{});}
    if(notify)root.MagicPlannerCloud?.queueSave();
    refreshInfo();return ok;
  }
  async function checkpoint(label,state=record.state,value=scope){
    const item={id:value+':'+Date.now()+':'+Math.random().toString(36).slice(2),scope:value,date:new Date().toISOString(),label,state:copy(state)};
    try{
      const db=await openDb();await new Promise((resolve,reject)=>{
        const tx=db.transaction('history','readwrite'),store=tx.objectStore('history');store.put(item);
        const req=store.index('scope').getAll(value);req.onsuccess=()=>{req.result.sort((a,b)=>b.date.localeCompare(a.date)).slice(20).forEach(entry=>store.delete(entry.id));};
        tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);
      });return item;
    }catch(error){
      try{const history=JSON.parse(localStorage.getItem(PREFIX+'history:'+value)||'[]');history.unshift(item);localStorage.setItem(PREFIX+'history:'+value,JSON.stringify(history.slice(0,3)));return item;}catch(inner){throw new Error('Не удалось создать защитную копию. Сначала скачай текущие данные.');}
    }
  }
  async function history(value=scope){
    let items=[];try{const db=await openDb();items=await new Promise((resolve,reject)=>{const req=db.transaction('history').objectStore('history').index('scope').getAll(value);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}catch(error){}
    try{items.push(...JSON.parse(localStorage.getItem(PREFIX+'history:'+value)||'[]'))}catch(error){}
    return items.sort((a,b)=>b.date.localeCompare(a.date));
  }
  function download(state=bridge.getState(),label='planner-backup'){
    const body={format:'magic-planner-backup',schemaVersion:VERSION,createdAt:new Date().toISOString(),state:copy(state)};
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(body,null,2)],{type:'application/json'}));a.download=label+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  function replace(next,{token=record.baseToken,dirty=false}={}){
    validateState(next,template);
    const previous=record,previousState=bridge.getState();
    try{
      bridge.setState(next,{persist:false});
      record={...record,state:copy(bridge.getState()),revision:record.revision+1,baseToken:token,dirty,conflict:null,updatedAt:new Date().toISOString()};
    }catch(error){record=previous;bridge.setState(previousState,{persist:false});throw new Error('Копия не подошла к планеру. Текущие данные сохранены.');}
    writeRecord();refreshInfo();
  }
  async function switchAccount(uid){
    const next=uid?'account:'+uid:LOCAL;if(next===scope)return;
    const previousScope=scope,prior=record,cached=read(next);
    // Authentication can change in another tab while a local editor is open.
    // Close drafts before replacing state; renderers then fill live fields from the new account.
    document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
    document.querySelectorAll('form').forEach(form=>{if(form.id!=='authForm')form.reset();});
    const historyList=document.getElementById('plannerHistoryList');if(historyList){historyList.replaceChildren();historyList.hidden=true;}
    reportCloudLimit(0);
    scope=next;remoteCandidate=null;storageConflict=false;
    try{localStorage.setItem(PREFIX+'active',scope)}catch(error){}
    if(cached){record=cached;bridge.setState(cached.state,{persist:false});}
    else{
      const adopt=!!uid&&prior.scope===LOCAL&&prior.legacyUnassigned;
      record=makeRecord(scope,adopt?prior.state:template,{dirty:adopt,legacyUnassigned:false});writeRecord();bridge.setState(record.state,{persist:false});
      if(adopt){prior.legacyUnassigned=false;writeRecord(prior);}
    }
    document.dispatchEvent(new CustomEvent('planner:scope-change',{bubbles:true,detail:{previousScope,scope}}));
    await recoverLatest();refreshInfo();
  }
  async function recoverLatest(){
    const observed=scope;
    try{const recovered=await dbRead(observed);if(scope===observed&&recovered&&recovered.revision>record.revision){validateState(recovered.state,template);record=recovered;writeRecord();bridge?.setState(record.state,{persist:false});status('offline','Восстановлены последние изменения на устройстве');}}catch(error){}
  }
  async function receive(remote,token){
    if(remote)validateState(remote,template);
    const observed=scope,action=decision(record,remote,token);
    if(action==='same'){record={...record,dirty:false,baseToken:token,conflict:null,lastSyncedAt:new Date().toISOString()};remoteCandidate=null;writeRecord();refreshInfo();return action;}
    if(action==='remote'){
      await checkpoint('Перед обновлением из облака');if(observed!==scope)return 'obsolete';replace(remote,{token});return action;
    }
    if(action==='conflict'){
      remoteCandidate={state:remote||copy(template),token};
      record.conflict={token,receivedAt:new Date().toISOString()};writeRecord();
      checkpoint('Версия облака при конфликте',remoteCandidate.state).catch(()=>{});
      status('error','Версии различаются — выбери, какую сохранить');showConflict();return action;
    }
    if(action==='write'&&!record.dirty){record={...record,dirty:true};writeRecord();}
    return action;
  }
  function acknowledge(snapshot,token,revision){
    if(record.revision===revision&&equal(record.state,snapshot))record={...record,dirty:false,baseToken:token,conflict:null,lastSyncedAt:new Date().toISOString()};
    else record={...record,baseToken:token};
    writeRecord();refreshInfo();
  }
  async function resolveConflict(useLocal){
    if(!remoteCandidate)return;
    const candidate=remoteCandidate,observed=scope;
    try{
      await checkpoint('Перед выбором версии',bridge.getState(),observed);
      if(observed!==scope)throw new Error('Аккаунт изменился. Открой восстановление заново.');
      await checkpoint('Другая версия',candidate.state,observed);
      if(observed!==scope)throw new Error('Аккаунт изменился. Открой восстановление заново.');
      if(storageConflict){
        const latest=read(scope);record={...record,revision:Math.max(record.revision,latest?.revision||0)};
        if(useLocal){storageConflict=false;replace(bridge.getState(),{token:latest?.baseToken||null,dirty:true});}
        else{storageConflict=false;record={...candidate.localRecord};bridge.setState(record.state,{persist:false});writeRecord();}
      }else if(useLocal)replace(bridge.getState(),{token:candidate.token,dirty:true});
      else replace(candidate.state,{token:candidate.token});
      remoteCandidate=null;document.getElementById('plannerConflictDialog')?.close();
      root.MagicPlannerCloud?.queueSave();
    }catch(error){document.getElementById('plannerConflictMessage').textContent=error.message;}
  }
  function showConflict(){
    if(!initialized||!remoteCandidate)return;
    const dialog=document.getElementById('plannerConflictDialog');
    const diff=compareVersions(bridge.getState(),remoteCandidate.state);
    let panel=document.getElementById('plannerConflictDiff');
    if(!panel){panel=document.createElement('div');panel.id='plannerConflictDiff';dialog.querySelector('h2').after(panel);}
    panel.replaceChildren();
    for(const [title,lines]of [['Записи и настройки',diff.records],['Оформление',diff.appearance],['Расписание · здесь → в другой версии',diff.examples],['Расходы · здесь → в другой версии',diff.payments]]){
      if(!lines.length)continue;
      const heading=document.createElement('h3'),description=document.createElement('p');
      heading.textContent=title;description.textContent=lines.join(' · ');panel.append(heading,description);
    }
    document.getElementById('plannerConflictMessage').textContent='Локально: '+summary(bridge.getState())+'. Другая версия: '+summary(remoteCandidate.state)+'. Обе версии сохранятся в истории перед выбором.';
    if(!dialog.open)dialog.showModal();
  }
  async function importText(text){
    const observed=scope,parsed=parseBackup(text,template),next=bridge.normalize(parsed);
    // Render validation is pure: do not touch the live state before approval and backup.
    validateState(next,template);
    if(!confirm('Заменить текущий планер данными из копии?\n\n'+summary(next)+(root.PlannerSafety?'\n\nСейчас → в копии:\n'+root.PlannerSafety.previewText(next):'')+'\n\nТекущая версия останется в истории восстановления.'))return false;
    await checkpoint('Перед импортом',bridge.getState(),observed);
    if(observed!==scope)throw new Error('Аккаунт изменился. Открой импорт заново.');
    replace(next,{dirty:true});root.MagicPlannerCloud?.queueSave();return true;
  }
  async function reset(){
    const observed=scope;
    if(!confirm('Очистить текущий планер? Перед очисткой сохранится версия для восстановления.'))return;
    try{await checkpoint('Перед очисткой',bridge.getState(),observed);if(observed!==scope)throw new Error('Аккаунт изменился. Открой очистку заново.');replace(copy(template),{dirty:true});root.MagicPlannerCloud?.queueSave();}catch(error){alert(error.message);}
  }
  function refreshInfo(){
    const info=document.getElementById('persistenceDetails');
    if(info&&record)info.textContent=(scope===LOCAL?'Локальная копия':'Копия аккаунта на этом устройстве')+' · '+(record.dirty?'ожидает синхронизации':'сохранена')+' · '+new Date(record.updatedAt).toLocaleString('ru-RU');
    const conflict=document.getElementById('showPlannerConflict');if(conflict)conflict.hidden=!remoteCandidate;
  }
  function reportCloudLimit(bytes){
    let alert=document.getElementById('plannerCloudLimit');
    if(!alert){alert=document.createElement('p');alert.id='plannerCloudLimit';alert.setAttribute('role','alert');document.getElementById('plannerRecovery')?.append(alert);}
    alert.hidden=!bytes;
    if(bytes)alert.textContent='Копия планера стала слишком большой для облака ('+Math.ceil(bytes/1024)+' КБ). Все изменения остаются на устройстве. Скачай резервную копию; уменьши или убери часть загруженных изображений, чтобы возобновить синхронизацию.';
  }
  function buildUI(){
    const panel=document.createElement('section');panel.className='setting';panel.id='plannerRecovery';
    panel.innerHTML='<h3>Сохранение и восстановление</h3><p id="persistenceInfo" role="status">Планер доступен локально</p><p id="persistenceDetails" class="small"></p><p id="persistenceAlert" role="alert" hidden></p><div class="helper-edit-actions"><button class="btn secondary" type="button" id="downloadPlannerRecovery">Скачать копию</button><button class="btn secondary" type="button" id="plannerHistoryButton">История версий</button><button class="btn secondary" type="button" id="showPlannerConflict" hidden>Выбрать версию</button><button class="btn ghost" type="button" id="openPlannerLogin">Облачный аккаунт</button></div><div id="plannerHistoryList" hidden></div>';
    (document.querySelector('#settings .settings-grid')||document.getElementById('settings')||document.body).appendChild(panel);
    document.getElementById('downloadPlannerRecovery').onclick=()=>download();
    document.getElementById('openPlannerLogin').onclick=()=>document.getElementById('authOverlay')?.classList.remove('hidden');
    document.getElementById('showPlannerConflict').onclick=showConflict;
    document.getElementById('plannerHistoryButton').onclick=async()=>{
      const observed=scope,list=document.getElementById('plannerHistoryList');list.hidden=false;list.replaceChildren();const entries=await history(observed);if(observed!==scope)return;
      if(!entries.length){list.textContent='История появится после изменений и защитных копий.';return;}
      entries.forEach(entry=>{
        const row=document.createElement('div');row.className='recurring-row';
        const label=document.createElement('span');label.textContent=new Date(entry.date).toLocaleString('ru-RU')+' · '+entry.label;
        const button=document.createElement('button');button.type='button';button.className='btn secondary';button.textContent='Восстановить';
        button.onclick=async()=>{
          const observed=scope;
          if(entry.scope!==observed){alert('Аккаунт изменился. Открой историю заново.');return;}
          if(!confirm('Восстановить эту версию?\n'+summary(entry.state)+(root.PlannerSafety?'\n\nСейчас → в копии:\n'+root.PlannerSafety.previewText(entry.state):'')))return;
          try{await checkpoint('Перед восстановлением',bridge.getState(),observed);if(observed!==scope)throw new Error('Аккаунт изменился. Открой восстановление заново.');replace(bridge.normalize(validateState(entry.state,template)),{dirty:true});root.MagicPlannerCloud?.queueSave();toast('Версия восстановлена');}
          catch(error){alert(error.message);}
        };if(root.PlannerSafety){const preview=document.createElement('button');preview.type='button';preview.className='btn ghost';preview.textContent='Посмотреть';preview.onclick=()=>{if(entry.scope===scope)root.PlannerSafety.showPreview(entry.state);};row.append(label,preview,button);}else row.append(label,button);list.append(row);
      });
    };
    const dialog=document.createElement('dialog');dialog.id='plannerConflictDialog';dialog.className='week-dialog';dialog.innerHTML='<h2>Выбери версию планера</h2><p id="plannerConflictMessage"></p><div class="week-transfer-actions"><button type="button" class="btn" id="keepLocalPlanner">Сохранить мою версию</button><button type="button" class="btn secondary" id="takeRemotePlanner">Принять другую версию</button><button type="button" class="btn ghost" id="laterPlannerConflict">Решить позже</button></div>';
    document.body.append(dialog);document.getElementById('keepLocalPlanner').onclick=()=>resolveConflict(true);document.getElementById('takeRemotePlanner').onclick=()=>resolveConflict(false);document.getElementById('laterPlannerConflict').onclick=()=>dialog.close();
    const overlay=document.getElementById('authOverlay');
    if(overlay){overlay.classList.add('hidden');const button=document.createElement('button');button.type='button';button.className='btn secondary';button.textContent='Работать локально';button.onclick=()=>overlay.classList.add('hidden');overlay.querySelector('.auth-card')?.append(button);}
    const cloudStatus=document.getElementById('cloudStatus');if(cloudStatus){cloudStatus.tabIndex=0;cloudStatus.setAttribute('role','button');cloudStatus.setAttribute('aria-label','Статус синхронизации и аккаунт');}
  }
  function init(){
    if(initialized)return ready;initialized=true;bridge=root.MagicPlannerBridge;buildUI();
    ready=recoverLatest().then(()=>{refreshInfo();showConflict();});
    root.addEventListener('storage',event=>{
      if(event.key!==key()||!event.newValue)return;
      try{const next=JSON.parse(event.newValue);if(next.revision<record.revision||equal(next.state,record.state))return;
        if(record.dirty){storageConflict=true;remoteCandidate={state:next.state,token:next.baseToken,localRecord:next};showConflict();}
        else{record=next;bridge.setState(next.state,{persist:false});refreshInfo();}
      }catch(error){}
    });
    return ready;
  }
  root.MagicPlannerPersistence={load,persist,init,get ready(){return ready},getRecord:()=>copy(record),getScope:()=>scope,hasConflict:()=>!!remoteCandidate||storageConflict,hasLocalWriteError:()=>localWriteError,checkpoint,history,download,importText,reset,switchAccount,receive,acknowledge,status,reportCloudLimit,whenStored:()=>queue};
  root.initPlannerPersistence=init;
})(typeof globalThis!=='undefined'?globalThis:this);
