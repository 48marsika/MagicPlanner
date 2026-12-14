/* Magic Planner build: 60 */
/*
 * Schedule mechanics adapted after a read-only review of the owning Peresvet
 * Current Working source:
 * src/domain/schedule/scheduleGestures.js (snapping, move, two resize edges),
 * src/features/schedule/useScheduleGestures.js (threshold, preview, Escape),
 * src/pages/Schedule/ScheduleCalendarGrid.jsx (overlap lanes and live groups),
 * src/pages/Schedule/ScheduleMobile.jsx (one shared day agenda),
 * src/pages/Schedule/scheduleVisibleRange.js (outward range expansion).
 * This vanilla implementation stores personal planner entries only. It does
 * not import React, classroom permissions, server records, billing or lessons.
 */
const PlannerScheduleCore = (() => {
  const statuses = ['scheduled','done','cancelled'];
  const steps = [5,15,30,60];
  const colors = ['accent','blue','green','purple','orange','pink','red','teal','slate'];
  const kinds = ['work','personal'];
  const recurrences = ['none','weekly'];
  const occurrenceFields = ['title','date','startMinute','durationMinutes','notes','status','kind','color','studentId','studentSource','studentName','categoryId','activityType','actualMinutes'];
  const clone = value => JSON.parse(JSON.stringify(value));
  const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const fail = message => {throw new Error(message);};
  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(value) || value < '1900-01-01' || value > '9998-12-31') return false;
    const date = new Date(value + 'T12:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
  }
  function addDays(value,days) {
    if (!validDate(value) || !Number.isInteger(days)) fail('Проверь дату расписания.');
    const date = new Date(value + 'T12:00:00Z');date.setUTCDate(date.getUTCDate() + days);
    const result = date.toISOString().slice(0,10);if (!validDate(result)) fail('Дата выходит за доступный диапазон.');
    return result;
  }
  function monday(value) {
    if (!validDate(value)) fail('Проверь дату расписания.');
    const day = new Date(value + 'T12:00:00Z').getUTCDay();
    return addDays(value,-((day + 6) % 7));
  }
  function weekDates(start) {
    return Array.from({length:7},(_,index) => {const date = new Date(start + 'T12:00:00Z');date.setUTCDate(date.getUTCDate() + index);return date.toISOString().slice(0,10);});
  }
  function time(minute) {return String(Math.floor(minute / 60)).padStart(2,'0') + ':' + String(minute % 60).padStart(2,'0');}
  function minutes(value,allowEnd = false) {
    if (allowEnd && value === '24:00') return 1440;
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(value))) return null;
    return Number(value.slice(0,2)) * 60 + Number(value.slice(3));
  }
  function values(input) {
    const title = String(input.title || '').trim(),date = String(input.date || '');
    const startMinute = input.startMinute !== undefined ? Number(input.startMinute) : minutes(input.start);
    const durationMinutes = Number(input.durationMinutes ?? input.duration);
    const notes = String(input.notes || ''),status = input.status || 'scheduled';
    const kind = input.kind || 'personal',color = input.color || 'accent',recurrence = input.recurrence || 'none';
    if (!title || title.length > 240) fail('Название должно содержать от 1 до 240 символов.');
    if (!validDate(date)) fail('Укажи существующую дату.');
    if (!Number.isInteger(startMinute) || startMinute < 0 || startMinute > 1435) fail('Время начала должно быть между 00:00 и 23:55.');
    if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 1440 || startMinute + durationMinutes > 1440) fail('Длительность — не менее 5 минут; событие должно закончиться не позже 24:00.');
    if (notes.length > 5000) fail('Заметка не должна превышать 5000 символов.');
    if (!statuses.includes(status)) fail('Выбери состояние события.');
    if (!kinds.includes(kind)) fail('Выбери тип события: урок или личное событие.');
    if (!colors.includes(color)) fail('Выбери цвет из палитры.');
    if (!recurrences.includes(recurrence)) fail('Выбери разовое событие или еженедельный повтор.');
    const result = {title,date,startMinute,durationMinutes,notes,status,kind,color,recurrence};
    if (Object.hasOwn(input,'activityType')) {
      if (input.activityType !== null && !['lesson','work','rest','ignore'].includes(input.activityType)) fail('Выбери вид нагрузки.');
      result.activityType = input.activityType;
    }
    if (Object.hasOwn(input,'actualMinutes')) {
      if (input.actualMinutes !== null && (!Number.isInteger(input.actualMinutes) || input.actualMinutes < 0 || input.actualMinutes > 1440)) fail('Фактическое время — целые минуты от 0 до 1440.');
      result.actualMinutes = input.actualMinutes;
    }
    if (Object.hasOwn(input,'categoryId')) {
      if (input.categoryId !== null && (typeof input.categoryId !== 'string' || input.categoryId.length > 160 || !/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(input.categoryId) || ['__proto__','prototype','constructor'].includes(input.categoryId))) fail('Проверь категорию события.');
      result.categoryId = input.categoryId;
    }
    if (['studentId','studentSource','studentName'].some(key => Object.hasOwn(input,key))) {
      const studentId = input.studentId ?? null,studentSource = input.studentSource ?? null,studentName = input.studentName ?? null;
      if (studentSource !== null && !['journal','planner'].includes(studentSource) || studentId !== null && (typeof studentId !== 'string' || studentId.length > 160 || !/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(studentId) || ['__proto__','prototype','constructor'].includes(studentId)) ||
          (studentId === null) !== (studentSource === null) ||
          studentName !== null && (typeof studentName !== 'string' || studentName.length > 200 || studentId === null && studentName !== '')) fail('Проверь выбранного ученика.');
      Object.assign(result,kind === 'personal' ? {studentId:null,studentSource:null,studentName:null} : {studentId,studentSource,studentName});
    }
    return result;
  }
  function dayDifference(from,to) {return Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000);}
  function isAnchor(series,date) {return series.recurrence === 'weekly' && validDate(date) && date >= series.date && (!series.weeklyUntil || date <= series.weeklyUntil) && dayDifference(series.date,date) % 7 === 0;}
  function baselineAt(series,date) {
    const base = {...values(series),date};
    if (date !== series.date) {
      if (Object.hasOwn(series,'actualMinutes')) base.actualMinutes = null;
      if (base.status === 'done') base.status = 'scheduled';
    }
    return base;
  }
  function seriesToken(series) {
    const base = {...series};delete base.exceptions;delete base.revision;delete base.updatedAt;
    return JSON.stringify(base);
  }
  function exceptionToken(exception) {return JSON.stringify(exception || null);}
  function occurrence(series,anchor) {
    if (!isAnchor(series,anchor)) return null;
    const exception = series.exceptions?.[anchor];
    if (exception?.deleted) return null;
    const effective = baselineAt(series,anchor);
    for (const key of occurrenceFields) if (Object.hasOwn(exception || {},key)) effective[key] = exception[key];
    const clean = values({...effective,recurrence:'weekly'});
    const projected = {...series,...clean,id:series.id + '@' + anchor,seriesId:series.id,occurrenceDate:anchor,seriesRevision:series.revision,
      revision:exception?.revision || 0,_seriesToken:seriesToken(series),_exceptionToken:exceptionToken(exception)};
    delete projected.exceptions;
    return projected;
  }
  function project(entries,visibleDates) {
    const dates = new Set((visibleDates || []).filter(validDate)),result = [],seen = new Set();
    const append = entry => {if (entry && dates.has(entry.date) && !seen.has(entry.id)) {seen.add(entry.id);result.push(entry);}};
    for (const series of entries || []) {
      if (series.recurrence !== 'weekly' || series.seriesId) {append(clone(series));continue;}
      for (const date of dates) if (isAnchor(series,date)) append(occurrence(series,date));
      for (const [anchor,exception] of Object.entries(series.exceptions || {})) if (exception && !exception.deleted && exception.date && dates.has(exception.date)) append(occurrence(series,anchor));
    }
    return result.sort((a,b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute || a.id.localeCompare(b.id));
  }
  function findOccurrence(entries,id) {
    const direct = (entries || []).find(entry => entry.id === id);
    if (direct) return direct.recurrence === 'weekly' ? occurrence(direct,direct.date) : direct;
    const divider = String(id).lastIndexOf('@');if (divider < 0) return null;
    const series = (entries || []).find(entry => entry.id === id.slice(0,divider));
    return series ? occurrence(series,id.slice(divider + 1)) : null;
  }
  function preferences(input = {}) {
    let start = Number(input.start),end = Number(input.end);
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > 1440 || start >= end || start % 30 || end % 30) {start = 480;end = 1320;}
    return {start,end,step:steps.includes(input.step) ? input.step : 15,confirm:typeof input.confirm === 'boolean' ? input.confirm : true,view:input.view === 'agenda' ? 'agenda' : 'week'};
  }
  function proposal(entry,{deltaMinutes = 0,deltaDays = 0,mode = 'move',step = 15} = {}) {
    const snap = Math.round(deltaMinutes / (steps.includes(step) ? step : 15)) * (steps.includes(step) ? step : 15);
    let date = entry.date,startMinute = entry.startMinute,durationMinutes = entry.durationMinutes;
    if (mode === 'resize-start') {
      const shift = Math.max(-startMinute,Math.min(durationMinutes - 5,snap));
      startMinute += shift;durationMinutes -= shift;
    } else if (mode === 'resize-end') durationMinutes = Math.max(5,Math.min(durationMinutes + snap,1440 - startMinute));
    else {date = addDays(date,deltaDays);startMinute = Math.max(0,Math.min(1440 - durationMinutes,startMinute + snap));}
    return {date,startMinute,durationMinutes};
  }
  function overlaps(entries,candidate,excludeId = candidate.id) {
    if (candidate.status === 'cancelled') return [];
    const visible = (entries || []).some(entry => entry.recurrence === 'weekly' && !entry.seriesId) ? project(entries,[candidate.date]) : (entries || []);
    return visible.filter(entry => (!excludeId || entry.id !== excludeId && entry.seriesId !== excludeId) && entry.status !== 'cancelled' && entry.date === candidate.date &&
      candidate.startMinute < entry.startMinute + entry.durationMinutes && candidate.startMinute + candidate.durationMinutes > entry.startMinute)
      .sort((a,b) => a.startMinute - b.startMinute || a.id.localeCompare(b.id));
  }
  function changeConflicts(entries,input,original) {
    const clean = values(input);
    if (clean.recurrence !== 'weekly' || original?.seriesId) return overlaps(entries,{...original,...clean},original?.id);
    // Exceptions are finite; unchanged weekly patterns need just one common
    // anchor without an exception. No arbitrary horizon or stored projections.
    const candidate = original ? update(clone(entries),original,clean).after : {id:'schedule-preview@draft',...clean,revision:0};
    return seriesConflicts(candidate,entries.filter(entry => entry.id !== original?.id));
  }
  function seriesConflicts(candidate,others) {
    const dates = new Set([candidate.date]);
    for (const series of [candidate,...others]) {
      dates.add(series.date);
      for (const [anchor,exception] of Object.entries(series.exceptions || {})) {
        dates.add(anchor);if (exception.date) dates.add(exception.date);
      }
    }
    if (candidate.status !== 'cancelled') for (const series of others) {
      if (series.recurrence !== 'weekly' || series.status === 'cancelled' ||
          dayDifference(candidate.date,series.date) % 7 ||
          candidate.startMinute >= series.startMinute + series.durationMinutes ||
          candidate.startMinute + candidate.durationMinutes <= series.startMinute) continue;
      let anchor = candidate.date > series.date ? candidate.date : series.date;
      while (candidate.exceptions?.[anchor] || series.exceptions?.[anchor]) {
        try {anchor = addDays(anchor,7);} catch {anchor = null;break;}
      }
      if (anchor) dates.add(anchor);
    }
    const proposed = project([candidate],[...dates]),visible = project(others,[...dates]);
    const byDate = new Map(),found = new Map();
    for (const entry of [...visible,...proposed]) {
      if (!byDate.has(entry.date)) byDate.set(entry.date,[]);
      byDate.get(entry.date).push(entry);
    }
    for (const entry of proposed) for (const conflict of overlaps(byDate.get(entry.date),entry,entry.id)) found.set(conflict.id,conflict);
    return [...found.values()].sort((a,b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute || a.id.localeCompare(b.id));
  }
  function conflictToken(entries) {
    return JSON.stringify(entries.map(entry => ({id:entry.id,revision:entry.revision,seriesRevision:entry.seriesRevision,date:entry.date,startMinute:entry.startMinute,durationMinutes:entry.durationMinutes,status:entry.status})));
  }
  function clusters(entries,includeCancelled = false) {
    const sorted = entries.filter(entry => includeCancelled || entry.status !== 'cancelled').slice().sort((a,b) => a.startMinute - b.startMinute || a.durationMinutes - b.durationMinutes || a.id.localeCompare(b.id));
    const groups = [];let group = [],end = -1;
    const finish = () => {
      if (!group.length) return;
      const lanesEnd = [],rows = group.map(entry => {
        let lane = lanesEnd.findIndex(end => end <= entry.startMinute);
        if (lane < 0) {lane = lanesEnd.length;lanesEnd.push(0);}
        lanesEnd[lane] = entry.startMinute + entry.durationMinutes;
        return {entry,lane};
      });
      groups.push({rows:rows.map(row => ({...row,lanes:lanesEnd.length})),from:group[0].startMinute,to:Math.max(...group.map(entry => entry.startMinute + entry.durationMinutes)),lanes:lanesEnd.length});
    };
    for (const entry of sorted) {
      if (group.length && entry.startMinute >= end) {finish();group = [];end = -1;}
      group.push(entry);end = Math.max(end,entry.startMinute + entry.durationMinutes);
    }
    finish();return groups;
  }
  function visibleRange(prefs,entries,includeCancelled = false) {
    let {start,end} = preferences(prefs);
    for (const entry of entries) if (includeCancelled || entry.status !== 'cancelled') {start = Math.min(start,entry.startMinute);end = Math.max(end,entry.startMinute + entry.durationMinutes);}
    return {start:Math.max(0,Math.floor(start / 30) * 30),end:Math.min(1440,Math.ceil(end / 30) * 30)};
  }
  function fresh(entries,original) {
    if (original.seriesId && original.occurrenceDate) {
      const series = entries.find(entry => entry.id === original.seriesId);
      if (!series || !isAnchor(series,original.occurrenceDate) || seriesToken(series) !== original._seriesToken || exceptionToken(series.exceptions?.[original.occurrenceDate]) !== original._exceptionToken) fail('Это вхождение или серия уже изменились. Открой актуальное событие.');
      return series;
    }
    const current = entries.find(entry => entry.id === original.id);
    if (!current || current.revision !== original.revision || !equal(current,original)) fail('Событие уже изменилось или удалено. Закрой окно и открой актуальную запись.');
    return current;
  }
  function create(entries,input,now = new Date().toISOString()) {
    const clean = values(input);
    if (entries.length >= 10000) fail('В расписании можно хранить до 10 000 событий.');
    const entry = {id:crypto.randomUUID(),...clean,revision:0,createdAt:now,updatedAt:now};
    entries.push(entry);return {kind:'create',after:clone(entry),index:entries.length - 1};
  }
  function copyValues(entry,proposal = {}) {
    return values({...entry,...proposal,status:'scheduled',recurrence:'none',actualMinutes:null});
  }
  function copyEntry(entries,original,proposal = {},now = new Date().toISOString()) {
    fresh(entries,original);return create(entries,copyValues(original,proposal),now);
  }
  function update(entries,original,input,now = new Date().toISOString()) {
    if (original.seriesId && original.occurrenceDate) return updateOccurrence(entries,original,input,now);
    const current = fresh(entries,original),clean = values({...current,...input}),index = entries.indexOf(current);
    const after = {...current,...clean,revision:current.revision + 1,updatedAt:now};
    if (after.recurrence === 'weekly' && current.recurrence === 'weekly' && clean.status === 'done' && current.status !== 'done') fail('Отметь выполнение в режиме «Только это событие».');
    if (current.weeklyUntil) {
      if (after.recurrence === 'weekly') after.weeklyUntil = addDays(current.weeklyUntil,dayDifference(current.date,after.date));
      else delete after.weeklyUntil;
    }
    if (after.recurrence === 'weekly' && current.exceptions) {
      const delta = dayDifference(current.date,after.date),exceptions = {};
      for (const [anchor,exception] of Object.entries(current.exceptions)) {
        const key = addDays(anchor,delta);if (!isAnchor(after,key)) fail('Исключение серии не соответствует новой дате.');
        exceptions[key] = clone(exception);
        const effective = {...clean,date:key};
        for (const field of occurrenceFields) if (Object.hasOwn(exception,field)) effective[field] = exception[field];
        values(effective);
      }
      after.exceptions = exceptions;
    } else if (after.recurrence !== 'weekly') delete after.exceptions;
    entries[index] = after;return {kind:'update',before:clone(current),after:clone(after),index};
  }
  function updateOccurrence(entries,original,input,now = new Date().toISOString(),deleted = false) {
    const series = fresh(entries,original),anchor = original.occurrenceDate;
    if (!series.exceptions?.[anchor] && Object.keys(series.exceptions || {}).length >= 10000) fail('В серии слишком много отдельных изменений.');
    if (input.recurrence && input.recurrence !== 'weekly') fail('Повтор меняется в режиме «Вся серия».');
    const baseline = baselineAt(series,anchor),clean = values({...original,...input,recurrence:'weekly'});
    const previous = series.exceptions?.[anchor] ? clone(series.exceptions[anchor]) : null;
    const next = {...(previous || {}),revision:(previous?.revision || 0) + 1,updatedAt:now};
    for (const key of occurrenceFields) {
      delete next[key];
      if (!deleted && clean[key] !== baseline[key]) next[key] = clean[key];
    }
    if (deleted) next.deleted = true;else delete next.deleted;
    series.exceptions ||= {};series.exceptions[anchor] = next;series.revision++;series.updatedAt = now;
    return {kind:'occurrence',seriesId:series.id,anchor,baseToken:seriesToken(series),beforeException:previous,afterException:clone(next)};
  }
  // Split by the original occurrence date, even for an individually moved lesson.
  // The earlier pattern stays bounded; only the later pattern gets a new id.
  function changeFollowing(entries,original,input,now = new Date().toISOString(),newId) {
    const series=fresh(entries,original),anchor=original.occurrenceDate,index=entries.indexOf(series);
    if (!original.seriesId || !isAnchor(series,anchor)) fail('Выбери урок в серии.');
    if (input===null) {
      // A later anchor can carry a completed lesson moved to an earlier date.
      const recorded=x=>x.status==='done'||x.actualMinutes!=null||!!x.lessonReview;
      if ((anchor===series.date && recorded(series)) ||
          Object.entries(series.exceptions||{}).some(([key,x])=>key>=anchor&&!x.deleted&&recorded(x)))
        fail('В этой части серии есть выполненные занятия, фактическое время или итоги. Начни удаление после последней такой записи.');
    }
    if (input === null && anchor === series.date) return remove(entries,series);
    const earlier=anchor===series.date?null:{...series,weeklyUntil:addDays(anchor,-7),revision:series.revision+1,updatedAt:now,exceptions:{}};
    if (earlier) for (const [key,x] of Object.entries(series.exceptions||{})) if (key<anchor) earlier.exceptions[key]=clone(x);
    if (!input) {
      entries[index]=earlier;
      return {kind:'update',before:clone(series),after:clone(earlier),index};
    }
    const clean=values({...original,...input,recurrence:'weekly'});
    if (clean.status==='done') fail('Отметь выполнение в режиме «Только это событие».');
    if (earlier && clean.date<=earlier.weeklyUntil) fail('Укажи дату после предыдущего повтора.');
    if (earlier && entries.length>=10000) fail('В расписании можно хранить до 10 000 событий.');
    const next={...series,...clean,exceptions:{},revision:series.revision+1,updatedAt:now};
    // A one-off cancellation, substitution or note is not a new weekly default.
    // Preserve all unedited one-off fields, keeping the student reference atomic.
    const local={},base=baselineAt(series,anchor),studentFields=['studentId','studentSource','studentName'];
    const retain=(key)=>{
      local[key]=original[key]??null;
      if (Object.hasOwn(base,key)) next[key]=base[key];else delete next[key];
    };
    for (const key of ['notes','title','color','activityType','categoryId','status']) {
      if (original[key]!==base[key] && clean[key]===original[key]) retain(key);
    }
    if (original.kind===clean.kind && original.studentId===clean.studentId && original.studentSource===clean.studentSource &&
        (original.kind!==base.kind || studentFields.some(k=>(original[k]??null)!==(base[k]??null)))) {
      retain('kind');studentFields.forEach(retain);
    }
    if (!earlier && Object.hasOwn(series,'actualMinutes')) next.actualMinutes=series.actualMinutes;
    if (earlier) {
      next.id=newId||crypto.randomUUID();next.createdAt=now;next.revision=0;
      if (entries.some(e=>e.id===next.id)) fail('Не удалось создать продолжение серии.');
      delete next.lessonReview;delete next.actualMinutes;
    }
    const delta=dayDifference(anchor,clean.date);
    if (series.weeklyUntil) next.weeklyUntil=addDays(series.weeklyUntil,delta);
    for (const [key,exception] of Object.entries(series.exceptions||{})) {
      if (key<anchor) continue;
      const newKey=addDays(key,delta),x=clone(exception);
      if (key===anchor) {
        for (const field of occurrenceFields) if (field!=='actualMinutes') delete x[field];
        Object.assign(x,local);
        if (original.status==='done') x.status='done';
      } else if (x.status==='done'||x.lessonReview||x.actualMinutes!=null) {
        // A recorded result must retain its time even when its anchor moves.
        const old=occurrence(series,key);
        if (old) {
          Object.assign(x,values(old));
          // Explicit null prevents an old unlinked lesson inheriting the new pupil.
          for (const field of [...studentFields,'activityType','categoryId']) x[field]=old[field]??null;
        }
        delete x.recurrence;
      }
      values({...next,date:newKey,...x});next.exceptions[newKey]=x;
    }
    if (original.status==='done' && !next.exceptions[clean.date]) {
      if (Object.keys(next.exceptions).length>=10000)fail('В серии слишком много отдельных изменений.');
      next.exceptions[clean.date]={status:'done',revision:1,updatedAt:now};
    }
    entries.splice(index,1,...(earlier?[earlier,next]:[next]));
    return {kind:earlier?'split':'update',before:clone(series),after:clone(next),previous:earlier&&clone(earlier),index};
  }
  function followingConflicts(entries,original,input) {
    const preview=clone(entries),change=changeFollowing(preview,original,input,undefined,'@preview');
    return seriesConflicts(change.after,preview.filter(item=>item.id!==change.after.id));
  }
  function remove(entries,original) {
    if (original.seriesId && original.occurrenceDate) return updateOccurrence(entries,original,{},new Date().toISOString(),true);
    const current = fresh(entries,original),index = entries.indexOf(current);
    entries.splice(index,1);return {kind:'delete',before:clone(current),index};
  }
  function undo(entries,change,now = new Date().toISOString()) {
    if (change.kind === 'split') {
      const previous=fresh(entries,change.previous),after=fresh(entries,change.after);
      entries[entries.indexOf(previous)]={...clone(change.before),revision:previous.revision+1,updatedAt:now};
      entries.splice(entries.indexOf(after),1);return;
    }
    if (change.kind === 'occurrence') {
      const series = entries.find(entry => entry.id === change.seriesId),current = series?.exceptions?.[change.anchor];
      if (!series || !isAnchor(series,change.anchor) || seriesToken(series) !== change.baseToken || !equal(current,change.afterException)) fail('Вхождение или серия уже изменились. Отмена не заменит новые правки.');
      if (occurrence(series,change.anchor)?.status==='cancelled') {
        const restored=occurrence({...series,exceptions:{[change.anchor]:change.beforeException}},change.anchor);
        if (restored && overlaps(entries,restored).length) fail('Это время уже занято. Открой отменённый урок и выбери свободное время.');
      }
      series.exceptions[change.anchor] = {...clone(change.beforeException || {}),revision:(current.revision || 0) + 1,updatedAt:now};
      series.revision++;series.updatedAt = now;return;
    }
    if (change.kind === 'create') {
      const current = fresh(entries,change.after);entries.splice(entries.indexOf(current),1);return;
    }
    if (change.kind === 'update') {
      const current = fresh(entries,change.after);
      if (current.status==='cancelled' && change.before.status!=='cancelled') {
        const conflicts=change.before.recurrence==='weekly'
          ? seriesConflicts(change.before,entries.filter(item=>item!==current))
          : overlaps(entries,change.before);
        if (conflicts.length) fail('Это время уже занято. Открой отменённое событие и выбери свободное время.');
      }
      entries[entries.indexOf(current)] = {...clone(change.before),revision:current.revision + 1,updatedAt:now};return;
    }
    if (entries.some(entry => entry.id === change.before.id)) fail('Событие с таким ID уже существует. Отмена не заменит его данные.');
    entries.splice(Math.min(change.index,entries.length),0,{...clone(change.before),revision:change.before.revision + 1,updatedAt:now});
  }
  return {statuses,steps,colors,kinds,recurrences,clone,equal,validDate,addDays,monday,weekDates,time,minutes,values,isAnchor,occurrence,project,findOccurrence,preferences,proposal,overlaps,changeConflicts,conflictToken,clusters,visibleRange,fresh,create,copyValues,copy:copyEntry,update,updateOccurrence,changeFollowing,followingConflicts,remove,undo};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PlannerScheduleCore;

let plannerScheduleReady = false;
let plannerScheduleDate = '';
let plannerScheduleWeek = '';
let plannerSchedulePreferences = PlannerScheduleCore.preferences();
let plannerScheduleEditor = null;
let plannerSchedulePending = null;
let plannerScheduleGesture = null;
let plannerScheduleNativeDrag = null;
let plannerScheduleIgnoreClick = false;
let plannerScheduleGroup = null;
let plannerScheduleResizeTimer = null;
let plannerScheduleRenderCache = null;
const plannerScheduleRenderedScope = new WeakMap();
const plannerScheduleLabels = {scheduled:'В планах',done:'Выполнено',cancelled:'Отменено'};
const plannerScheduleDays = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const plannerScheduleColorLabels = {accent:'Цвет темы',blue:'Синий',green:'Зелёный',purple:'Фиолетовый',orange:'Золотистый',pink:'Розовый',red:'Красный',teal:'Бирюзовый',slate:'Серый'};
const plannerScheduleKindLabels = {work:'Урок',personal:'Личное событие'};
const scheduleElement = id => document.getElementById(id);
function scheduleEscape(value) {return String(value ?? '').replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
function scheduleToday() {return typeof localPlannerDate === 'function' ? localPlannerDate() : new Date().toISOString().slice(0,10);}
function scheduleScope() {return window.MagicPlannerPersistence?.getScope() || 'local';}
function scheduleEntries() {return Array.isArray(state.scheduleEntries) ? state.scheduleEntries : [];}
function scheduleProjectedEntries(dates = PlannerScheduleCore.weekDates(plannerScheduleWeek || PlannerScheduleCore.monday(scheduleToday()))) {return PlannerScheduleCore.project(scheduleEntries(),dates);}
function scheduleDateLabel(date) {return date.split('-').reverse().join('.');}
function scheduleCurrentEntry(id) {return PlannerScheduleCore.findOccurrence(scheduleEntries(),id);}
function scheduleMessage(text) {const message = scheduleElement('plannerScheduleMessage');if (message) message.textContent = text;}
function scheduleRequireScope(scope,bridge) {
  if (scope !== scheduleScope()) throw new Error('Аккаунт сменился. Открой расписание заново.');
  if (bridge && bridge !== window.MagicPlannerBridge) throw new Error('Планер перезагружен. Открой запись заново.');
}
function scheduleReadPreferences() {
  try {return PlannerScheduleCore.preferences(JSON.parse(localStorage.getItem('magic-planner:schedule:v1:' + scheduleScope()) || '{}'));}
  catch(error) {return PlannerScheduleCore.preferences();}
}
function scheduleWritePreferences(next) {
  plannerSchedulePreferences = PlannerScheduleCore.preferences(next);
  try {localStorage.setItem('magic-planner:schedule:v1:' + scheduleScope(),JSON.stringify(plannerSchedulePreferences));return true;}
  catch(error) {scheduleMessage('Настройки применены к этому окну, но браузер не смог их сохранить.');return false;}
}
function scheduleRenderAll() {
  if (typeof renderAll === 'function') renderAll();
  renderPlannerSchedule();
}
function schedulePersist(label,change,scope) {
  if (typeof undoStack !== 'undefined') {
    undoStack.push({label,restore:() => {
      try {scheduleRequireScope(scope);PlannerScheduleCore.undo(scheduleEntries(),change);scheduleRenderAll();return {ok:true};}
      catch(error) {return {ok:false,message:error.message};}
    }});
    if (undoStack.length > 20) undoStack.shift();
    if (typeof updateUndoBar === 'function') updateUndoBar();
  }
  const stored = save();scheduleRenderAll();
  scheduleMessage(stored === false ? 'Не удалось сохранить запись на устройстве. Проверь статус сохранения в настройках.' : label);
}
function scheduleSave(original,input,scope,label,options = {}) {
  scheduleRequireScope(scope);
  const entries = PlannerScheduleCore.clone(scheduleEntries());
  const applyEvent = () => options.copyOriginal ? PlannerScheduleCore.copy(entries,options.copyOriginal,input) :
    options.following ? PlannerScheduleCore.changeFollowing(entries,original,input) :
    original ? PlannerScheduleCore.update(entries,original,input) : PlannerScheduleCore.create(entries,input);
  const change = options.studentForm && typeof scheduleStudentEditorCommit === 'function' ? scheduleStudentEditorCommit(options.studentForm,input,applyEvent) : applyEvent();
  state.scheduleEntries = entries;
  schedulePersist(label,change,scope);return change;
}
function scheduleShowDialog(dialog) {
  ['plannerScheduleEditorDialog','plannerScheduleConfirmDialog','plannerScheduleGroupDialog'].forEach(id => {const other = scheduleElement(id);if (other !== dialog && other?.open) other.close();});
  if (!dialog.open) dialog.showModal();
}
function openPlannerScheduleEntry(id,date = plannerScheduleDate,minute = 600,focus = 'title') {
  const entry = id ? scheduleCurrentEntry(id) : null;
  if (id && !entry) {scheduleMessage('Событие уже удалено.');return;}
  const series = entry?.seriesId ? scheduleEntries().find(item => item.id === entry.seriesId) : null;
  plannerScheduleEditor = {original:entry ? PlannerScheduleCore.clone(entry) : null,occurrenceOriginal:entry ? PlannerScheduleCore.clone(entry) : null,
    seriesOriginal:series ? PlannerScheduleCore.clone(series) : null,mode:series ? 'occurrence' : 'single',drafts:{},selectedDate:plannerScheduleDate,
    scope:scheduleScope(),bridge:window.MagicPlannerBridge,overlapToken:null};
  const form = scheduleElement('plannerScheduleForm');form.reset();
  scheduleElement('plannerScheduleEditorDialog').removeAttribute('data-quick');
  scheduleElement('plannerScheduleQuick')?.remove();
  form.elements.title.value = entry?.title || '';
  form.elements.date.value = entry?.date || date;
  const start = entry?.startMinute ?? Math.min(1435,Math.max(0,minute));
  form.elements.start.value = PlannerScheduleCore.time(start);
  form.elements.duration.value = entry?.durationMinutes || Math.min(60,1440 - start);
  form.elements.notes.value = entry?.notes || '';
  form.elements.status.value = entry?.status || 'scheduled';
  form.elements.kind.value = entry?.kind || 'personal';
  form.elements.color.value = entry?.color || 'accent';
  form.elements.recurrence.value = entry?.recurrence || 'none';
  form.elements.status.disabled = false;
  form.elements.editScope.value = 'occurrence';
  form.elements.recurrence.disabled = !!series;
  scheduleElement('plannerScheduleSeriesScope').hidden = !series;
  scheduleElement('plannerScheduleEditorTitle').textContent = entry ? 'Изменить событие' : 'Новое событие';
  scheduleElement('plannerScheduleDelete').hidden = !entry;
  scheduleElement('plannerScheduleCopy').hidden = !entry;
  if (typeof scheduleStudentEditorWrite === 'function') scheduleStudentEditorWrite(form,entry || {});
  if (typeof scheduleCategoryEditorWrite === 'function') scheduleCategoryEditorWrite(form,entry || {});
  if (typeof scheduleWorkloadEditorWrite === 'function') scheduleWorkloadEditorWrite(form,entry || {});
  scheduleElement('plannerScheduleEditorError').textContent = '';
  scheduleElement('plannerScheduleEditorOverlap').hidden = true;
  scheduleEditorEnd();scheduleEditorMetadata();scheduleShowDialog(scheduleElement('plannerScheduleEditorDialog'));
  form.elements.namedItem(focus)?.focus();
}
function scheduleEditorEnd() {
  const form = scheduleElement('plannerScheduleForm'),start = PlannerScheduleCore.minutes(form.elements.start.value),duration = Number(form.elements.duration.value);
  scheduleElement('plannerScheduleEditorEnd').textContent = start !== null && Number.isInteger(duration) && start + duration <= 1440 ? 'До ' + PlannerScheduleCore.time(start + duration) : '';
}
function scheduleEditorMetadata() {
  const form = scheduleElement('plannerScheduleForm'),edit = plannerScheduleEditor;if (!form || !edit) return;
  const weekly = form.elements.recurrence.value === 'weekly',seriesMode = edit.mode === 'series';
  const following = edit.mode === 'following',many = weekly && (seriesMode || following || !edit.original);
  form.elements.status.querySelector('[value="done"]').disabled = many;
  scheduleElement('plannerScheduleEditorDateLabel').textContent = weekly && (seriesMode || !edit.original) ? 'Первое событие серии' : 'Дата';
  scheduleElement('plannerScheduleRecurrenceHint').textContent = edit.copyOriginal ? 'Копия будет отдельным разовым событием. Исходная запись и её серия сохранятся.' : edit.seriesOriginal && !seriesMode ? 'Меняется только выбранное вхождение. Повтор серии можно изменить в режиме «Вся серия».' :
    weekly ? 'Повтор каждую неделю начиная с выбранной даты. Отдельные переносы и удаления других вхождений сохраняются.' :
    edit.seriesOriginal ? 'Серия превратится в одно разовое событие. Будущие повторы и исключения будут убраны; действие можно отменить.' : 'Событие появится только в выбранную дату.';
  scheduleElement('plannerScheduleDelete').textContent = edit.seriesOriginal ? seriesMode ? 'Удалить всю серию' : 'Удалить только это событие' : 'Удалить событие';
  if (following) {
    scheduleElement('plannerScheduleRecurrenceHint').textContent = 'С выбранной даты начнётся новая часть серии. Прошлые уроки останутся на месте. Завершай каждый урок отдельно.';
    scheduleElement('plannerScheduleDelete').textContent = 'Удалить это и следующие';
  }
  const preview = scheduleElement('plannerScheduleColorPreview');preview.dataset.scheduleColor = form.elements.color.value;preview.textContent = plannerScheduleKindLabels[form.elements.kind.value] || 'Событие';
  if (typeof scheduleWorkloadEditorMode === 'function') scheduleWorkloadEditorMode(form,edit.mode,!!edit.original,!!edit.copyOriginal);
}
function scheduleEditorMode(mode) {
  const edit = plannerScheduleEditor;if (!edit?.seriesOriginal || !['occurrence','series','following'].includes(mode)) return;
  const form = scheduleElement('plannerScheduleForm'),fields = ['title','date','start','duration','notes','status','kind','color','recurrence'];
  edit.drafts[edit.mode] = Object.fromEntries(fields.map(key => [key,form.elements.namedItem(key).value]));
  if (typeof scheduleStudentEditorRead === 'function') Object.assign(edit.drafts[edit.mode],scheduleStudentEditorRead(form,{draft:true}));
  if (typeof scheduleCategoryEditorRead === 'function') Object.assign(edit.drafts[edit.mode],scheduleCategoryEditorRead(form,{draft:true}));
  if (typeof scheduleWorkloadEditorRead === 'function') Object.assign(edit.drafts[edit.mode],scheduleWorkloadEditorRead(form,{draft:true}));
  edit.mode = mode;edit.original = PlannerScheduleCore.clone(mode === 'series' ? edit.seriesOriginal : edit.occurrenceOriginal);edit.overlapToken = null;
  const source = edit.original,draft = edit.drafts[mode] || {title:source.title,date:source.date,start:PlannerScheduleCore.time(source.startMinute),duration:String(source.durationMinutes),notes:source.notes,status:source.status,kind:source.kind || 'personal',color:source.color || 'accent',recurrence:source.recurrence || 'none'};
  for (const key of fields) form.elements.namedItem(key).value = draft[key];
  if (mode==='following' && source.status==='done') form.elements.status.value='scheduled';
  if (typeof scheduleStudentEditorWrite === 'function') scheduleStudentEditorWrite(form,draft === edit.drafts[mode] ? draft : source);
  if (typeof scheduleCategoryEditorWrite === 'function') scheduleCategoryEditorWrite(form,draft === edit.drafts[mode] ? draft : source);
  if (typeof scheduleWorkloadEditorWrite === 'function') scheduleWorkloadEditorWrite(form,draft === edit.drafts[mode] ? draft : source);
  form.elements.recurrence.disabled = mode !== 'series';form.elements.allowOverlap.checked = false;
  scheduleElement('plannerScheduleEditorOverlap').hidden = true;scheduleElement('plannerScheduleEditorError').textContent = '';
  scheduleEditorEnd();scheduleEditorMetadata();
}
function scheduleStartEditorCopy() {
  const edit = plannerScheduleEditor,source = edit?.occurrenceOriginal || edit?.original;if (!source) return;
  try {
    scheduleRequireScope(edit.scope,edit.bridge);PlannerScheduleCore.fresh(scheduleEntries(),source);
    const clean = PlannerScheduleCore.copyValues(source);
    openPlannerScheduleEntry(null,clean.date,clean.startMinute);
    plannerScheduleEditor.copyOriginal = PlannerScheduleCore.clone(source);
    const form = scheduleElement('plannerScheduleForm');
    for (const key of ['title','date','notes','kind','color','status','recurrence']) form.elements.namedItem(key).value = clean[key];
    form.elements.duration.value = String(clean.durationMinutes);form.elements.status.disabled = true;form.elements.recurrence.disabled = true;
    if (typeof scheduleStudentEditorWrite === 'function') scheduleStudentEditorWrite(form,clean);
    if (typeof scheduleCategoryEditorWrite === 'function') scheduleCategoryEditorWrite(form,clean);
    if (typeof scheduleWorkloadEditorWrite === 'function') scheduleWorkloadEditorWrite(form,clean);
    scheduleElement('plannerScheduleEditorTitle').textContent = 'Копия события';scheduleEditorEnd();scheduleEditorMetadata();form.elements.date.focus();
  } catch(error) {scheduleElement('plannerScheduleEditorError').textContent = error.message;}
}
function scheduleEditorSubmit(event) {
  event.preventDefault();const edit = plannerScheduleEditor;if (!edit) return;
  const form = event.target,error = scheduleElement('plannerScheduleEditorError');
  try {
    scheduleRequireScope(edit.scope,edit.bridge);
    const input = PlannerScheduleCore.values({title:form.elements.title.value,date:form.elements.date.value,start:form.elements.start.value,duration:form.elements.duration.value,notes:form.elements.notes.value,status:form.elements.status.value,kind:form.elements.kind.value,color:form.elements.color.value,recurrence:form.elements.recurrence.value,...(typeof scheduleStudentEditorRead === 'function' ? scheduleStudentEditorRead(form) : {}),...(typeof scheduleCategoryEditorRead === 'function' ? scheduleCategoryEditorRead(form) : {}),...(typeof scheduleWorkloadEditorRead === 'function' ? scheduleWorkloadEditorRead(form) : {})});
    if (edit.original) PlannerScheduleCore.fresh(scheduleEntries(),edit.original);
    if (edit.copyOriginal) PlannerScheduleCore.fresh(scheduleEntries(),edit.copyOriginal);
    const timeChanged = !edit.original || ['date','startMinute','durationMinutes'].some(key => edit.original[key] !== input[key]) || (edit.original.recurrence || 'none') !== input.recurrence || edit.original.status === 'cancelled' && input.status !== 'cancelled';
    if (input.recurrence==='weekly' && input.status==='done' && edit.mode!=='occurrence' && edit.original?.status!=='done') throw new Error('Выполнение можно отметить только для одного занятия. Сохрани повтор в планах.');
    const following=edit.mode==='following';
    if (following) PlannerScheduleCore.fresh(scheduleEntries(),edit.seriesOriginal);
    const conflicts = following ? PlannerScheduleCore.followingConflicts(scheduleEntries(),edit.original,input) : timeChanged ? PlannerScheduleCore.changeConflicts(scheduleEntries(),input,edit.original) : [];
    const overlapToken = JSON.stringify([input.date,input.startMinute,input.durationMinutes,input.recurrence,PlannerScheduleCore.conflictToken(conflicts)]);
    if (conflicts.length && (!form.elements.allowOverlap.checked || edit.overlapToken !== overlapToken)) {
      if (edit.overlapToken !== overlapToken) form.elements.allowOverlap.checked = false;
      edit.overlapToken = overlapToken;
      scheduleElement('plannerScheduleEditorOverlap').hidden = false;
      scheduleElement('plannerScheduleEditorOverlapText').textContent = 'Пересечение: ' + conflicts.map(entry => entry.title + ' (' + scheduleDateLabel(entry.date) + ', ' + PlannerScheduleCore.time(entry.startMinute) + '–' + PlannerScheduleCore.time(entry.startMinute + entry.durationMinutes) + ')').join(', ');
      error.textContent = 'Проверь пересечение и разреши его, если оно запланировано.';return;
    }
    const original = edit.original;
    scheduleSave(original,input,edit.scope,following ? 'Изменены это и следующие события' : edit.copyOriginal ? 'Копия события добавлена' : original ? edit.seriesOriginal ? edit.mode === 'series' ? 'Серия изменена' : 'Изменено только это событие' : 'Событие изменено' : input.recurrence === 'weekly' ? 'Еженедельная серия добавлена' : 'Событие добавлено',{copyOriginal:edit.copyOriginal,studentForm:form,following});
    plannerScheduleEditor = null;scheduleElement('plannerScheduleEditorDialog').close();
    plannerScheduleDate = edit.mode === 'series' && input.date === edit.seriesOriginal.date ? edit.selectedDate : input.date;plannerScheduleWeek = PlannerScheduleCore.monday(plannerScheduleDate);renderPlannerSchedule();
  } catch(problem) {error.textContent = problem.message;}
}
function scheduleOpenGroup(date,ids) {
  plannerScheduleGroup = {date,ids:[...ids],scope:scheduleScope()};scheduleRenderGroup();scheduleShowDialog(scheduleElement('plannerScheduleGroupDialog'));
}
function scheduleRenderGroup() {
  const host = scheduleElement('plannerScheduleGroupContent');if (!host || !plannerScheduleGroup) return;
  const group = plannerScheduleGroup,projected = scheduleProjectedEntries([group.date]),entries = (typeof scheduleCategoryFilter === 'function' ? scheduleCategoryFilter(projected) : projected).filter(entry => group.ids.includes(entry.id)).sort((a,b) => a.startMinute - b.startMinute);
  host.innerHTML = entries.length ? entries.map(entry => '<button class="planner-schedule-group-entry" type="button" data-schedule-color="' + (entry.color || 'accent') + '" data-schedule-edit="' + scheduleEscape(entry.id) + '"><strong>' + PlannerScheduleCore.time(entry.startMinute) + '–' + PlannerScheduleCore.time(entry.startMinute + entry.durationMinutes) + '</strong><span>' + scheduleEscape(entry.title) + '</span><small>' + plannerScheduleLabels[entry.status] + ' · ' + plannerScheduleKindLabels[entry.kind || 'personal'] + (entry.recurrence === 'weekly' ? ' · Каждую неделю' : '') + '</small></button>').join('') : '<p class="small">Список изменился. Открой актуальное событие в расписании.</p>';
  if (typeof scheduleCategoriesDecorate === 'function') scheduleCategoriesDecorate(host);
}
function scheduleProposeChange(original,proposal,scope,operation = 'move',bridge) {
  scheduleRequireScope(scope,bridge);PlannerScheduleCore.fresh(scheduleEntries(),original);
  const copy = operation === 'copy';
  if (!copy && original.status !== 'scheduled') {scheduleMessage('Выполненное или отменённое событие можно скопировать: удерживай Ctrl при перетаскивании.');return;}
  const candidate = copy ? PlannerScheduleCore.copyValues(original,proposal) : {...original,...PlannerScheduleCore.values({...original,...proposal})};
  const conflicts = PlannerScheduleCore.overlaps(scheduleEntries(),candidate,copy ? null : original.id);
  if (!copy && !plannerSchedulePreferences.confirm && !conflicts.length) {scheduleSave(original,proposal,scope,'Время события изменено');return;}
  plannerSchedulePending = {original:PlannerScheduleCore.clone(original),proposal,scope,bridge:bridge || window.MagicPlannerBridge,operation:copy ? 'copy' : 'move',conflictToken:PlannerScheduleCore.conflictToken(conflicts)};
  scheduleRenderConfirmation(conflicts);scheduleShowDialog(scheduleElement('plannerScheduleConfirmDialog'));
}
function scheduleRenderConfirmation(conflicts) {
  const pending = plannerSchedulePending;if (!pending) return;
  const candidate = pending.operation === 'copy' ? PlannerScheduleCore.copyValues(pending.original,pending.proposal) : {...pending.original,...pending.proposal};
  scheduleElement('plannerScheduleConfirmTitle').textContent = pending.operation === 'copy' ? 'Копировать событие?' : 'Изменить время?';
  scheduleElement('plannerScheduleConfirmSave').textContent = pending.operation === 'copy' ? 'Создать копию' : 'Сохранить время';
  scheduleElement('plannerScheduleConfirmText').textContent = candidate.title + ': ' + scheduleDateLabel(candidate.date) + ', ' + PlannerScheduleCore.time(candidate.startMinute) + '–' + PlannerScheduleCore.time(candidate.startMinute + candidate.durationMinutes) + ' (' + candidate.durationMinutes + ' мин).' + (pending.operation === 'copy' ? ' Копия будет разовой. Исходное событие и его серия сохранятся.' : '');
  scheduleElement('plannerScheduleConfirmWarnings').textContent = conflicts.length ? 'Пересечение: ' + conflicts.map(entry => entry.title).join(', ') : 'Пересечений с другими событиями нет.';
  scheduleElement('plannerScheduleConfirmOverlap').hidden = !conflicts.length;
  scheduleElement('plannerScheduleConfirmAllowed').checked = false;
  scheduleElement('plannerScheduleConfirmError').textContent = '';
}
function scheduleConfirmSave() {
  const pending = plannerSchedulePending;if (!pending) return;
  const error = scheduleElement('plannerScheduleConfirmError');
  try {
    scheduleRequireScope(pending.scope,pending.bridge);PlannerScheduleCore.fresh(scheduleEntries(),pending.original);
    const candidate = pending.operation === 'copy' ? PlannerScheduleCore.copyValues(pending.original,pending.proposal) : {...pending.original,...pending.proposal};
    const conflicts = PlannerScheduleCore.overlaps(scheduleEntries(),candidate,pending.operation === 'copy' ? null : pending.original.id);
    const token = PlannerScheduleCore.conflictToken(conflicts);
    if (token !== pending.conflictToken) {pending.conflictToken = token;scheduleRenderConfirmation(conflicts);error.textContent = 'Расписание изменилось. Проверь актуальные пересечения и подтверди ещё раз.';return;}
    if (conflicts.length && !scheduleElement('plannerScheduleConfirmAllowed').checked) {error.textContent = 'Разреши пересечение или выбери другое время.';return;}
    plannerSchedulePending = null;scheduleElement('plannerScheduleConfirmDialog').close();
    scheduleSave(pending.operation === 'copy' ? null : pending.original,pending.proposal,pending.scope,pending.operation === 'copy' ? 'Копия события добавлена' : 'Время события изменено',{copyOriginal:pending.operation === 'copy' ? pending.original : null});
  } catch(problem) {error.textContent = problem.message;}
}
function scheduleEntryMarkup(entry,day,index,lanes,range,pxPerMinute) {
  const top = (entry.startMinute - range.start) * pxPerMinute,height = Math.max(16,entry.durationMinutes * pxPerMinute);
  return '<div class="planner-schedule-event schedule-status-' + entry.status + '" data-schedule-color="' + (entry.color || 'accent') + '" data-schedule-kind="' + (entry.kind || 'personal') + '" data-schedule-entry="' + scheduleEscape(entry.id) + '" draggable="true" style="top:' + top + 'px;height:' + height + 'px;left:calc(' + (index / lanes * 100) + '% + 2px);width:calc(' + (100 / lanes) + '% - 4px)">' +
    '<div class="planner-schedule-event-copy"><time>' + PlannerScheduleCore.time(entry.startMinute) + '–' + PlannerScheduleCore.time(entry.startMinute + entry.durationMinutes) + (entry.recurrence === 'weekly' ? ' ↻' : '') + '</time><strong>' + scheduleEscape(entry.title) + '</strong></div>' +
    '<button class="planner-schedule-event-hit" type="button" data-schedule-edit="' + scheduleEscape(entry.id) + '" data-schedule-gesture="move" data-schedule-day="' + day + '" aria-label="' + scheduleEscape(entry.title + ', ' + scheduleDateLabel(entry.date) + ', ' + PlannerScheduleCore.time(entry.startMinute) + '–' + PlannerScheduleCore.time(entry.startMinute + entry.durationMinutes) + '. ' + plannerScheduleKindLabels[entry.kind || 'personal'] + (entry.recurrence === 'weekly' ? ', каждую неделю. ' : '. ') + plannerScheduleLabels[entry.status] + '. Изменить событие') + '"></button>' +
    (entry.status === 'scheduled' ? '<button class="planner-schedule-resize planner-schedule-resize-start" type="button" data-schedule-edit="' + scheduleEscape(entry.id) + '" data-schedule-gesture="resize-start" data-schedule-day="' + day + '" aria-label="Изменить начало: ' + scheduleEscape(entry.title) + '"></button><button class="planner-schedule-resize planner-schedule-resize-end" type="button" data-schedule-edit="' + scheduleEscape(entry.id) + '" data-schedule-gesture="resize-end" data-schedule-day="' + day + '" aria-label="Изменить длительность: ' + scheduleEscape(entry.title) + '"></button>' : '') + '</div>';
}
function renderPlannerSchedule() {
  const host = scheduleElement('plannerScheduleHost');if (!plannerScheduleReady || !host || plannerScheduleGesture) return;
  const grid = scheduleElement('plannerScheduleGrid'),bridge = window.MagicPlannerBridge,owner = state;
  const width = host.getBoundingClientRect().width || host.clientWidth || 1050;
  if (typeof renderPlannerScheduleCategories === 'function') renderPlannerScheduleCategories();
  scheduleCompactFilters();
  const token = JSON.stringify([scheduleScope(),plannerScheduleWeek,plannerScheduleDate,scheduleToday(),plannerSchedulePreferences,scheduleEntries(),window.innerWidth <= 700,Math.round(width),typeof scheduleCategoriesRenderToken === 'function' ? scheduleCategoriesRenderToken() : null]);
  if (plannerScheduleRenderCache?.host === host && plannerScheduleRenderCache.grid === grid &&
      plannerScheduleRenderCache.bridge === bridge && plannerScheduleRenderCache.owner === owner && plannerScheduleRenderCache.token === token &&
      grid && host.contains(grid)) return;
  const dates = PlannerScheduleCore.weekDates(plannerScheduleWeek),today = scheduleToday(),prefs = plannerSchedulePreferences;
  const projected = scheduleProjectedEntries(dates),weekEntries = typeof scheduleCategoryFilter === 'function' ? scheduleCategoryFilter(projected) : projected;
  const range = PlannerScheduleCore.visibleRange(prefs,weekEntries,true),pxPerMinute = .8,height = (range.end - range.start) * pxPerMinute;
  const dayWidth = (width - 48) / 7;
  host.dataset.scheduleView = prefs.view;
  scheduleElement('plannerScheduleWeekLabel').textContent = scheduleDateLabel(dates[0]) + ' — ' + scheduleDateLabel(dates[6]);
  scheduleElement('plannerScheduleDate').value = plannerScheduleDate;
  scheduleElement('plannerScheduleToday').disabled = plannerScheduleDate === today;
  scheduleElement('plannerSchedulePrev').disabled = plannerScheduleWeek <= '1900-01-01';
  scheduleElement('plannerScheduleNext').disabled = dates[6] >= '9998-12-31';
  scheduleElement('plannerScheduleViewWeek').setAttribute('aria-pressed',String(prefs.view === 'week'));
  scheduleElement('plannerScheduleViewAgenda').setAttribute('aria-pressed',String(prefs.view === 'agenda'));
  scheduleElement('plannerScheduleStrip').innerHTML = dates.map((date,index) => '<button class="btn ' + (date === plannerScheduleDate ? '' : 'secondary') + '" type="button" data-schedule-select-date="' + date + '" aria-pressed="' + String(date === plannerScheduleDate) + '"' + (!PlannerScheduleCore.validDate(date) ? ' disabled' : '') + '><span>' + plannerScheduleDays[index] + '</span><strong>' + date.slice(8) + '</strong>' + (weekEntries.some(entry => entry.date === date && entry.status !== 'cancelled') ? '<i aria-hidden="true"></i>' : '') + '</button>').join('');
  let html = '<div class="planner-schedule-time-heading" aria-hidden="true">Время</div>' + dates.map((date,index) => '<div class="planner-schedule-day-heading' + (date === today ? ' is-today' : '') + '" data-schedule-day-heading><button type="button" data-schedule-select-date="' + date + '"' + (!PlannerScheduleCore.validDate(date) ? ' disabled' : '') + '><span>' + plannerScheduleDays[index] + '</span><strong>' + date.slice(8) + '.' + date.slice(5,7) + '</strong></button></div>').join('');
  html += '<div class="planner-schedule-hours" style="height:' + height + 'px">';
  for (let minute = range.start;minute < range.end;minute += 30) html += '<span style="top:' + ((minute - range.start) * pxPerMinute) + 'px">' + (minute % 60 === 0 || minute === range.start ? PlannerScheduleCore.time(minute) : '') + '</span>';
  html += '<span class="planner-schedule-last-hour" style="top:' + height + 'px">' + PlannerScheduleCore.time(range.end) + '</span></div>';
  dates.forEach((date,day) => {
    html += '<div class="planner-schedule-day-column' + (date === today ? ' is-today' : '') + '" data-schedule-column="' + date + '" data-schedule-day-index="' + day + '" style="height:' + height + 'px">';
    for (let minute = range.start;minute < range.end;minute += 30) html += '<button type="button" tabindex="-1" class="planner-schedule-slot" data-schedule-add-date="' + date + '" data-schedule-minute="' + minute + '" style="top:' + ((minute - range.start) * pxPerMinute) + 'px;height:' + (30 * pxPerMinute) + 'px" aria-label="Добавить событие: ' + scheduleDateLabel(date) + ', ' + PlannerScheduleCore.time(minute) + '"' + (!PlannerScheduleCore.validDate(date) || minute > 1435 ? ' disabled' : '') + '></button>';
    for (const cluster of PlannerScheduleCore.clusters(weekEntries.filter(entry => entry.date === date),true)) {
      if (cluster.rows.length > 1 && dayWidth / cluster.lanes < 74) {
        html += '<button type="button" class="planner-schedule-event-group" data-schedule-group-date="' + date + '" data-schedule-group-ids="' + scheduleEscape(JSON.stringify(cluster.rows.map(row => row.entry.id))) + '" style="top:' + ((cluster.from - range.start) * pxPerMinute) + 'px;height:' + Math.max(28,(cluster.to - cluster.from) * pxPerMinute) + 'px" aria-label="Пересекающиеся события, ' + cluster.rows.length + '. Открыть список"><time>' + PlannerScheduleCore.time(cluster.from) + '–' + PlannerScheduleCore.time(cluster.to) + '</time><strong>' + cluster.rows.length + ' события</strong></button>';
      } else cluster.rows.forEach(row => {html += scheduleEntryMarkup(row.entry,day,row.lane,row.lanes,range,pxPerMinute);});
    }
    html += '</div>';
  });
  grid.innerHTML = html;grid.dataset.start = String(range.start);grid.dataset.px = String(pxPerMinute);
  const entries = weekEntries.filter(entry => entry.date === plannerScheduleDate).slice().sort((a,b) => a.startMinute - b.startMinute || a.title.localeCompare(b.title));
  scheduleElement('plannerScheduleAgendaTitle').textContent = scheduleDateLabel(plannerScheduleDate);
  scheduleElement('plannerScheduleAgendaRows').innerHTML = entries.length ? entries.map(entry => '<li class="planner-schedule-agenda-entry schedule-status-' + entry.status + '" data-schedule-color="' + (entry.color || 'accent') + '"><div><time>' + PlannerScheduleCore.time(entry.startMinute) + '–' + PlannerScheduleCore.time(entry.startMinute + entry.durationMinutes) + '</time><strong>' + scheduleEscape(entry.title) + '</strong><span class="small">' + plannerScheduleLabels[entry.status] + ' · ' + entry.durationMinutes + ' мин · ' + plannerScheduleKindLabels[entry.kind || 'personal'] + (entry.recurrence === 'weekly' ? ' · Каждую неделю' : ' · Разовое') + '</span>' + (entry.notes ? '<p class="small">' + scheduleEscape(entry.notes) + '</p>' : '') + '</div><button class="btn secondary" type="button" data-schedule-edit="' + scheduleEscape(entry.id) + '">Изменить / перенести</button></li>').join('') : '<li class="planner-schedule-empty">В этот день пока нет событий.</li>';
  host.querySelectorAll('button,input,select').forEach(element => plannerScheduleRenderedScope.set(element,scheduleScope()));
  if (typeof scheduleCategoriesDecorate === 'function') scheduleCategoriesDecorate(host);
  if (plannerScheduleGroup && scheduleElement('plannerScheduleGroupDialog')?.open) scheduleRenderGroup();
  plannerScheduleRenderCache = {host,grid,bridge,owner,token};
}
function scheduleCancelGesture() {
  plannerScheduleGesture = null;
  scheduleElement('plannerScheduleHost')?.querySelector('.planner-schedule-gesture-preview')?.remove();
}
function scheduleBeginGesture(button,event) {
  if (event.button !== 0 || event.pointerType === 'touch' || plannerScheduleNativeDrag) return;
  const entry = scheduleCurrentEntry(button.dataset.scheduleEdit);
  if (!entry) return;
  try {scheduleRequireScope(plannerScheduleRenderedScope.get(button) || scheduleScope());}
  catch(error) {scheduleMessage(error.message);return;}
  const grid = scheduleElement('plannerScheduleGrid'),rect = grid.getBoundingClientRect(),width = (rect.width - 48) / 7;
  if (!(width > 0)) return;
  plannerScheduleGesture = {original:PlannerScheduleCore.clone(entry),scope:scheduleScope(),bridge:window.MagicPlannerBridge,mode:button.dataset.scheduleGesture,day:Number(button.dataset.scheduleDay),x:event.clientX,y:event.clientY,gridTop:rect.top,width,px:Number(grid.dataset.px) || .8,pointerId:event.pointerId,moved:false,proposal:null};
  if (button.dataset.scheduleGesture !== 'move') event.stopPropagation();
  try {button.setPointerCapture?.(event.pointerId);} catch(error) {}
}
function scheduleMoveGesture(event) {
  const gesture = plannerScheduleGesture;if (!gesture || event.pointerId !== gesture.pointerId) return;
  if (!gesture.moved && Math.hypot(event.clientX - gesture.x,event.clientY - gesture.y) < 5) return;
  if (gesture.scope !== scheduleScope()) {scheduleCancelGesture();return;}
  gesture.moved = true;plannerScheduleIgnoreClick = true;event.preventDefault();
  const targetDay = Math.max(0,Math.min(6,gesture.day + Math.round((event.clientX - gesture.x) / gesture.width)));
  const grid = scheduleElement('plannerScheduleGrid'),currentTop = grid.getBoundingClientRect().top;
  gesture.proposal = PlannerScheduleCore.proposal(gesture.original,{deltaDays:targetDay - gesture.day,deltaMinutes:(event.clientY - gesture.y + gesture.gridTop - currentTop) / gesture.px,mode:gesture.mode,step:plannerSchedulePreferences.step});
  const day = gesture.mode === 'move' ? targetDay : gesture.day,column = grid.querySelector('[data-schedule-day-index="' + day + '"]');
  let preview = grid.querySelector('.planner-schedule-gesture-preview');
  if (!preview) {preview = document.createElement('div');preview.className = 'planner-schedule-gesture-preview';preview.setAttribute('aria-hidden','true');}
  column.append(preview);
  preview.dataset.scheduleColor = gesture.original.color || 'accent';
  preview.dataset.scheduleOperation = event.ctrlKey && gesture.mode === 'move' ? 'copy' : 'move';
  preview.style.top = ((gesture.proposal.startMinute - Number(grid.dataset.start)) * gesture.px) + 'px';preview.style.height = Math.max(18,gesture.proposal.durationMinutes * gesture.px) + 'px';
  preview.textContent = (preview.dataset.scheduleOperation === 'copy' ? '+ ' : '') + PlannerScheduleCore.time(gesture.proposal.startMinute) + '–' + PlannerScheduleCore.time(gesture.proposal.startMinute + gesture.proposal.durationMinutes);
  scheduleMessage((preview.dataset.scheduleOperation === 'copy' ? 'Копия: ' : 'Новое время: ') + scheduleDateLabel(gesture.proposal.date) + ', ' + preview.textContent + '. Ctrl — копировать, Escape — отменить.');
}
function scheduleEndGesture(event) {
  const gesture = plannerScheduleGesture;if (!gesture || event.pointerId !== gesture.pointerId) return;
  scheduleCancelGesture();
  const copy = event.ctrlKey && gesture.mode === 'move';
  if (gesture.moved && gesture.proposal && (copy || gesture.original.status !== 'scheduled' || ['date','startMinute','durationMinutes'].some(key => gesture.original[key] !== gesture.proposal[key]))) {
    try {scheduleProposeChange(gesture.original,gesture.proposal,gesture.scope,copy ? 'copy' : 'move',gesture.bridge);} catch(error) {scheduleMessage(error.message);renderPlannerSchedule();}
  }
  setTimeout(() => {plannerScheduleIgnoreClick = false;},0);
}
function scheduleNativeDragStart(event) {
  const card = event.target.closest?.('[data-schedule-entry]');if (!card) return;
  const entry = scheduleCurrentEntry(card.dataset.scheduleEntry);
  if (!entry || !event.dataTransfer) {event.preventDefault();return;}
  const button = card.querySelector('[data-schedule-gesture="move"]');
  try {scheduleRequireScope(plannerScheduleRenderedScope.get(button) || scheduleScope());}
  catch(error) {event.preventDefault();return;}
  scheduleCancelGesture();plannerScheduleNativeDrag = {original:PlannerScheduleCore.clone(entry),scope:scheduleScope(),bridge:window.MagicPlannerBridge};
  plannerScheduleIgnoreClick = true;
  event.dataTransfer.setData('application/x-planner-schedule',entry.id);event.dataTransfer.effectAllowed = 'copyMove';
  event.dataTransfer.dropEffect = event.ctrlKey ? 'copy' : entry.status === 'scheduled' ? 'move' : 'none';
}
function scheduleNativeDrop(event) {
  const column = event.target.closest?.('[data-schedule-column]'),drag = plannerScheduleNativeDrag;
  if (!column || !drag) return;
  event.preventDefault();plannerScheduleNativeDrag = null;
  try {
    scheduleRequireScope(drag.scope,drag.bridge);
    const grid = scheduleElement('plannerScheduleGrid'),px = Number(grid.dataset.px) || .8,minute = Number(grid.dataset.start) + (event.clientY - column.getBoundingClientRect().top) / px;
    const startMinute = Math.max(0,Math.min(1440 - drag.original.durationMinutes,Math.round(minute / plannerSchedulePreferences.step) * plannerSchedulePreferences.step));
    const proposal = {date:column.dataset.scheduleColumn,startMinute,durationMinutes:drag.original.durationMinutes};
    if (event.ctrlKey || drag.original.status !== 'scheduled' || proposal.date !== drag.original.date || proposal.startMinute !== drag.original.startMinute) scheduleProposeChange(drag.original,proposal,drag.scope,event.ctrlKey ? 'copy' : 'move',drag.bridge);
  } catch(error) {scheduleMessage(error.message);}
}
function scheduleNavigate(date) {
  if (!PlannerScheduleCore.validDate(date)) {scheduleMessage('Проверь выбранную дату.');return;}
  scheduleCancelGesture();plannerScheduleDate = date;plannerScheduleWeek = PlannerScheduleCore.monday(date);renderPlannerSchedule();
}
function scheduleHoursOptions(end = false) {
  let html = '';for (let minute = 0;minute <= (end ? 1440 : 1410);minute += 30) html += '<option value="' + minute + '">' + PlannerScheduleCore.time(minute) + '</option>';return html;
}
function scheduleCompactFilters() {
  const filters=scheduleElement('plannerScheduleCategoryFilters');if (!filters) return;
  let summary=scheduleElement('plannerScheduleFilterToggle');
  if (!summary) {
    const group=document.createElement('details');group.className='schedule-filter-options';
    summary=document.createElement('summary');summary.id='plannerScheduleFilterToggle';
    filters.before(group);group.append(summary,filters);
  }
  const active=[...filters.querySelectorAll('select')].filter(s=>s.value!=='all');
  const label='Фильтры'+(active.length?' · '+active.length+' · '+active.map(s=>s.selectedOptions[0]?.textContent).join(' / '):'');
  if(summary.textContent!==label)summary.textContent=label;
}
function initPlannerSchedule() {
  if (plannerScheduleReady) {renderPlannerSchedule();return;}
  const host = scheduleElement('plannerScheduleHost');if (!host) return;
  host.classList.add('planner-schedule');host.setAttribute('aria-labelledby','plannerScheduleTitle');
  plannerScheduleDate = scheduleToday();plannerScheduleWeek = PlannerScheduleCore.monday(plannerScheduleDate);plannerSchedulePreferences = scheduleReadPreferences();
  host.innerHTML = '<header class="planner-schedule-heading"><div><h2 id="plannerScheduleTitle">Расписание</h2><p class="small">Перетаскивай события и меняй длительность за края карточки. Ctrl + перетаскивание создаёт разовую копию. На телефоне и с клавиатуры — кнопка «Создать копию» в редакторе.</p></div><button class="btn" type="button" id="plannerScheduleAdd">+ Событие</button></header>' +
    '<div class="planner-schedule-toolbar"><button class="btn secondary" type="button" id="plannerSchedulePrev" aria-label="Предыдущая неделя">‹</button><button class="btn secondary" type="button" id="plannerScheduleToday">Сегодня</button><button class="btn secondary" type="button" id="plannerScheduleNext" aria-label="Следующая неделя">›</button><strong id="plannerScheduleWeekLabel"></strong><label class="sr-only" for="plannerScheduleDate">Дата расписания</label><input id="plannerScheduleDate" type="date" min="1900-01-01" max="9998-12-31"><div class="planner-schedule-view-buttons"><button class="btn ghost" type="button" id="plannerScheduleViewWeek" aria-pressed="true">Неделя</button><button class="btn ghost" type="button" id="plannerScheduleViewAgenda" aria-pressed="false">Список</button></div></div>' +
    '<details class="planner-schedule-settings" data-print-ignore><summary>Настроить расписание</summary><div><label>Показывать с<select id="plannerScheduleStart">' + scheduleHoursOptions() + '</select></label><label>До<select id="plannerScheduleEnd">' + scheduleHoursOptions(true) + '</select></label><label>Шаг перемещения<select id="plannerScheduleStep">' + PlannerScheduleCore.steps.map(step => '<option value="' + step + '">' + step + ' мин</option>').join('') + '</select></label><label class="planner-schedule-confirm-setting"><input id="plannerScheduleConfirmDrag" type="checkbox">Подтверждать перенос</label></div><p class="small">События вне выбранных часов автоматически расширяют сетку, чтобы записи не терялись из вида. Пересечения проверяются отдельно.</p></details>' +
    '<p class="small planner-schedule-message" id="plannerScheduleMessage" role="status" aria-live="polite"></p><div class="planner-schedule-day-strip" id="plannerScheduleStrip" aria-label="Дни недели"></div>' +
    '<div class="planner-schedule-grid-scroll" role="region" aria-label="Недельное расписание" tabindex="0"><div id="plannerScheduleGrid" class="planner-schedule-grid"></div></div><section class="planner-schedule-agenda" aria-labelledby="plannerScheduleAgendaTitle"><div class="row-between"><h3 id="plannerScheduleAgendaTitle"></h3><button class="btn secondary" type="button" data-schedule-add-selected>+ Событие в этот день</button></div><ul id="plannerScheduleAgendaRows"></ul></section>';
  const dialogs = document.createElement('div');dialogs.id = 'plannerScheduleDialogs';dialogs.dataset.printIgnore = '';
  dialogs.innerHTML = '<dialog id="plannerScheduleEditorDialog" class="week-dialog planner-schedule-dialog"><form id="plannerScheduleForm"><div class="row-between"><h2 id="plannerScheduleEditorTitle">Событие</h2><button class="btn ghost" type="button" data-schedule-close aria-label="Закрыть">×</button></div><div id="plannerScheduleSeriesScope" class="planner-schedule-series-scope" hidden><label>Изменить<select name="editScope"><option value="occurrence">Только это событие</option><option value="series">Вся серия</option></select></label></div><label>Название<input name="title" maxlength="240" required></label><div class="planner-schedule-form-grid"><label><span id="plannerScheduleEditorDateLabel">Дата</span><input name="date" type="date" min="1900-01-01" max="9998-12-31" required></label><label>Начало<input name="start" type="time" step="60" required></label><label>Длительность, минут<input name="duration" type="number" min="5" max="1440" step="1" value="60" required></label><label>Состояние<select name="status"><option value="scheduled">В планах</option><option value="done">Выполнено</option><option value="cancelled">Отменено</option></select></label><label>Тип события<select name="kind"><option value="work">Урок</option><option value="personal">Личное событие</option></select></label><label>Повторение<select name="recurrence"><option value="none">Разовое</option><option value="weekly">Каждую неделю</option></select></label><label>Цвет<select name="color">' + PlannerScheduleCore.colors.map(color => '<option value="' + color + '">' + plannerScheduleColorLabels[color] + '</option>').join('') + '</select></label><div class="planner-schedule-color-sample"><span id="plannerScheduleColorPreview" class="planner-schedule-color-preview"></span></div></div><p class="small" id="plannerScheduleEditorEnd"></p><p class="small" id="plannerScheduleRecurrenceHint"></p><label>Заметка<textarea name="notes" rows="3" maxlength="5000"></textarea></label><div id="plannerScheduleEditorOverlap" class="planner-schedule-overlap" hidden><p id="plannerScheduleEditorOverlapText"></p><label><input name="allowOverlap" type="checkbox">Разрешить это пересечение</label></div><p id="plannerScheduleEditorError" class="small" role="status"></p><div class="planner-schedule-dialog-actions"><button class="btn secondary" type="button" id="plannerScheduleCopy">Создать копию</button><button class="btn ghost planner-schedule-delete" type="button" id="plannerScheduleDelete">Удалить событие</button><button class="btn" type="submit">Сохранить</button></div></form></dialog>' +
    '<dialog id="plannerScheduleConfirmDialog" class="week-dialog planner-schedule-dialog"><h2 id="plannerScheduleConfirmTitle">Изменить время?</h2><p id="plannerScheduleConfirmText"></p><p id="plannerScheduleConfirmWarnings" class="small"></p><label id="plannerScheduleConfirmOverlap" class="planner-schedule-overlap" hidden><input id="plannerScheduleConfirmAllowed" type="checkbox">Разрешить пересечение</label><p id="plannerScheduleConfirmError" class="small" role="status"></p><div class="planner-schedule-dialog-actions"><button class="btn ghost" type="button" data-schedule-close>Отмена</button><button class="btn" type="button" id="plannerScheduleConfirmSave">Сохранить время</button></div></dialog>' +
    '<dialog id="plannerScheduleGroupDialog" class="week-dialog planner-schedule-dialog"><div class="row-between"><h2>События в одно время</h2><button class="btn ghost" type="button" data-schedule-close aria-label="Закрыть">×</button></div><div id="plannerScheduleGroupContent"></div></dialog>';
  document.body.append(dialogs);
  const scopeOptions=scheduleElement('plannerScheduleForm').elements.editScope;
  scopeOptions.add(new Option('Это и следующие','following'),1);
  if (typeof scheduleStudentEditorInit === 'function') scheduleStudentEditorInit(scheduleElement('plannerScheduleForm'));
  if (typeof scheduleCategoryEditorInit === 'function') scheduleCategoryEditorInit(scheduleElement('plannerScheduleForm'));
  if (typeof scheduleWorkloadEditorInit === 'function') scheduleWorkloadEditorInit(scheduleElement('plannerScheduleForm'));
  scheduleElement('plannerScheduleStart').value = String(plannerSchedulePreferences.start);scheduleElement('plannerScheduleEnd').value = String(plannerSchedulePreferences.end);scheduleElement('plannerScheduleStep').value = String(plannerSchedulePreferences.step);scheduleElement('plannerScheduleConfirmDrag').checked = plannerSchedulePreferences.confirm;
  scheduleElement('plannerScheduleForm').onsubmit = scheduleEditorSubmit;
  scheduleElement('plannerScheduleForm').elements.editScope.onchange = event => scheduleEditorMode(event.target.value);
  scheduleElement('plannerScheduleForm').addEventListener('input',event => {
    scheduleEditorEnd();scheduleEditorMetadata();if (['date','start','duration','status','recurrence'].includes(event.target.name)) event.currentTarget.elements.allowOverlap.checked = false;
  });
  scheduleElement('plannerScheduleForm').addEventListener('change',event => {scheduleEditorMetadata();if (['date','start','duration','status','recurrence'].includes(event.target.name)) event.currentTarget.elements.allowOverlap.checked = false;});
  scheduleElement('plannerScheduleConfirmSave').onclick = scheduleConfirmSave;
  scheduleElement('plannerScheduleCopy').onclick = scheduleStartEditorCopy;
  scheduleElement('plannerScheduleDelete').onclick = () => {
    const edit = plannerScheduleEditor;if (!edit?.original) return;
    if (edit.mode === 'series' && !confirm('Удалить всю еженедельную серию вместе с отдельными изменениями? Действие можно отменить.')) return;
    const following=edit.mode==='following';
    if (following && !confirm('Удалить это событие и все последующие повторы? Предыдущие останутся в расписании.')) return;
    try {scheduleRequireScope(edit.scope,edit.bridge);if (following) PlannerScheduleCore.fresh(scheduleEntries(),edit.seriesOriginal);
      const change = following ? PlannerScheduleCore.changeFollowing(scheduleEntries(),edit.original,null) : PlannerScheduleCore.remove(scheduleEntries(),edit.original);
      plannerScheduleEditor = null;scheduleElement('plannerScheduleEditorDialog').close();schedulePersist('Событие удалено',change,edit.scope);}
    catch(error) {scheduleElement('plannerScheduleEditorError').textContent = error.message;}
  };
  host.addEventListener('click',event => {
    const target = event.target.closest('button');if (!target) return;
    try {
      if (target.id === 'plannerScheduleAdd' || target.hasAttribute('data-schedule-add-selected')) openPlannerScheduleEntry(null);
      if (target.id === 'plannerSchedulePrev') scheduleNavigate(PlannerScheduleCore.addDays(plannerScheduleDate,-7));
      if (target.id === 'plannerScheduleNext') scheduleNavigate(PlannerScheduleCore.addDays(plannerScheduleDate,7));
      if (target.id === 'plannerScheduleToday') scheduleNavigate(scheduleToday());
      if (target.hasAttribute('data-schedule-select-date')) scheduleNavigate(target.dataset.scheduleSelectDate);
      if (target.hasAttribute('data-schedule-add-date') && !plannerScheduleIgnoreClick) openPlannerScheduleEntry(null,target.dataset.scheduleAddDate,Number(target.dataset.scheduleMinute));
      if (target.hasAttribute('data-schedule-edit') && !plannerScheduleIgnoreClick) openPlannerScheduleEntry(target.dataset.scheduleEdit,plannerScheduleDate,600,target.dataset.scheduleGesture === 'resize-start' ? 'start' : target.dataset.scheduleGesture === 'resize-end' ? 'duration' : 'quick');
      if (target.hasAttribute('data-schedule-group-date')) scheduleOpenGroup(target.dataset.scheduleGroupDate,JSON.parse(target.dataset.scheduleGroupIds));
      if (target.id === 'plannerScheduleViewWeek' || target.id === 'plannerScheduleViewAgenda') {scheduleWritePreferences({...plannerSchedulePreferences,view:target.id === 'plannerScheduleViewAgenda' ? 'agenda' : 'week'});renderPlannerSchedule();}
    } catch(error) {scheduleMessage(error.message);}
  });
  dialogs.addEventListener('click',event => {
    const target = event.target.closest('button');if (!target) return;
    if (target.hasAttribute('data-schedule-close')) target.closest('dialog').close();
    if (target.hasAttribute('data-schedule-edit')) openPlannerScheduleEntry(target.dataset.scheduleEdit);
  });
  scheduleElement('plannerScheduleDate').onchange = event => scheduleNavigate(event.target.value);
  host.querySelector('.planner-schedule-settings').addEventListener('change',() => {
    const start = Number(scheduleElement('plannerScheduleStart').value),end = Number(scheduleElement('plannerScheduleEnd').value);
    if (start >= end) {scheduleMessage('Начало отображаемых часов должно быть раньше окончания. Настройки не изменены.');return;}
    scheduleCancelGesture();scheduleWritePreferences({start,end,step:Number(scheduleElement('plannerScheduleStep').value),confirm:scheduleElement('plannerScheduleConfirmDrag').checked,view:plannerSchedulePreferences.view});renderPlannerSchedule();
  });
  host.addEventListener('pointerdown',event => {const button = event.target.closest('[data-schedule-gesture]');if (button) scheduleBeginGesture(button,event);});
  window.addEventListener('pointermove',scheduleMoveGesture,{passive:false});
  window.addEventListener('pointerup',scheduleEndGesture);
  window.addEventListener('pointercancel',() => {if (plannerScheduleGesture) scheduleMessage('Перенос отменён.');scheduleCancelGesture();plannerScheduleIgnoreClick = false;});
  window.addEventListener('keydown',event => {if (event.key === 'Escape') {if (plannerScheduleGesture || plannerScheduleNativeDrag) scheduleMessage('Перенос отменён.');scheduleCancelGesture();plannerScheduleNativeDrag = null;plannerScheduleIgnoreClick = false;}});
  host.addEventListener('dragstart',scheduleNativeDragStart);
  host.addEventListener('dragover',event => {if (plannerScheduleNativeDrag && event.target.closest('[data-schedule-column]')) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = event.ctrlKey ? 'copy' : plannerScheduleNativeDrag.original.status === 'scheduled' ? 'move' : 'none';
    scheduleMessage(event.ctrlKey ? '+ Копия события. Отпусти в нужном месте.' : plannerScheduleNativeDrag.original.status === 'scheduled' ? 'Перенос события. Ctrl — создать копию.' : 'Удерживай Ctrl, чтобы скопировать событие.');
  }});
  host.addEventListener('drop',scheduleNativeDrop);
  host.addEventListener('dragend',() => {plannerScheduleNativeDrag = null;setTimeout(() => {plannerScheduleIgnoreClick = false;},0);});
  window.addEventListener('resize',() => {clearTimeout(plannerScheduleResizeTimer);plannerScheduleResizeTimer = setTimeout(() => {scheduleCancelGesture();renderPlannerSchedule();},120);});
  scheduleElement('plannerScheduleEditorDialog').addEventListener('close',event => {
    if(event.currentTarget.open)return;
    plannerScheduleEditor = null;scheduleElement('plannerScheduleQuick')?.remove();event.currentTarget.removeAttribute('data-quick');
  });
  scheduleElement('plannerScheduleConfirmDialog').addEventListener('close',() => {plannerSchedulePending = null;});
  document.addEventListener('planner:scope-change',() => {
    scheduleCancelGesture();plannerScheduleNativeDrag = null;plannerSchedulePending = null;plannerScheduleEditor = null;plannerScheduleGroup = null;plannerScheduleIgnoreClick = false;
    ['plannerScheduleEditorDialog','plannerScheduleConfirmDialog','plannerScheduleGroupDialog'].forEach(id => {const dialog = scheduleElement(id);if (dialog.open) dialog.close();});
    scheduleElement('plannerScheduleForm').reset();scheduleElement('plannerScheduleGroupContent').replaceChildren();scheduleMessage('');
    plannerScheduleRenderCache = null;
    plannerSchedulePreferences = scheduleReadPreferences();plannerScheduleDate = scheduleToday();plannerScheduleWeek = PlannerScheduleCore.monday(plannerScheduleDate);
    scheduleElement('plannerScheduleStart').value = String(plannerSchedulePreferences.start);scheduleElement('plannerScheduleEnd').value = String(plannerSchedulePreferences.end);scheduleElement('plannerScheduleStep').value = String(plannerSchedulePreferences.step);scheduleElement('plannerScheduleConfirmDrag').checked = plannerSchedulePreferences.confirm;
    renderPlannerSchedule();
  });
  const previousRender = renderAll;
  renderAll = function(...args) {const result = previousRender(...args);renderPlannerSchedule();return result;};
  plannerScheduleReady = true;renderPlannerSchedule();
}
