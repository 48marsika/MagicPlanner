/* Magic Planner build: 58 */
/* Account-owned color choices extend the selected theme without changing it. */
(function(root){
  'use strict';
  const backgrounds=[['Снежный','#F4F7FA'],['Сливочный','#F5EFE4'],['Песочный','#E9DFCF'],['Шалфей','#E0E9DF'],['Небесный','#E2EDF5'],['Лавандовый','#ECE5F4'],['Пудровый','#F3E4E7'],['Серый','#DEE3E8'],['Графитовый','#252D38'],['Ночной','#151F2E']];
  const accents=[['Изумрудный','#087C62'],['Бирюзовый','#087F8C'],['Синий','#2563EB'],['Индиго','#4F46E5'],['Фиолетовый','#7C3AED'],['Сливовый','#933C80'],['Розовый','#DB2777'],['Красный','#C53438'],['Терракотовый','#B45337'],['Оранжевый','#EA7A16'],['Золотой','#C49A27'],['Серо-синий','#52677E']];
  const owned=new Map(),interactions=new WeakMap(),drafts=new WeakMap();let initialized=false,applying=false;
  const normalize=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toUpperCase():null;
  const rgb=color=>{const hex=normalize(color);return hex?[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)):null;};
  const hex=values=>'#'+values.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('').toUpperCase();
  function parseColor(value){
    if(normalize(value))return normalize(value);
    const match=typeof value==='string'&&value.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
    return match?hex(match.slice(1,4).map(Number)):null;
  }
  function luminance(color){const values=rgb(color)||[255,255,255];return values.map(value=>{const v=value/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);}).reduce((total,v,i)=>total+v*[.2126,.7152,.0722][i],0);}
  function contrast(first,second){const a=luminance(first),b=luminance(second);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);}
  function mix(first,second,amount){const a=rgb(first),b=rgb(second);return hex(a.map((value,i)=>value+(b[i]-value)*amount));}
  function foreground(background){return contrast('#FFFFFF',background)>=contrast('#000000',background)?'#FFFFFF':'#000000';}
  function readable(color,surfaces){
    if(surfaces.every(surface=>contrast(color,surface)>=4.5))return color;
    const score=value=>Math.min(...surfaces.map(surface=>contrast(value,surface)));
    const target=score('#FFFFFF')>score('#000000')?'#FFFFFF':'#000000';
    for(let i=1;i<=100;i++){const candidate=mix(color,target,i/100);if(score(candidate)>=4.5)return candidate;}
    return target;
  }
  function palette(background,accent,base={}){
    const result={};
    if(background){
      const text=foreground(background),dark=text==='#FFFFFF';
      const surface=amount=>{const candidate=mix(background,'#FFFFFF',amount);return contrast(text,candidate)>=4.5?candidate:mix(background,'#000000',amount);};
      const panel=surface(dark?.075:.68),strong=surface(dark?.105:.84),soft=surface(dark?.13:.36);
      Object.assign(result,{'--theme-background':background,'--panel':panel,'--panel-strong':strong,'--text':text,'--muted':readable(mix(text,background,.25),[background,panel,strong,soft]),'--line':mix(text,strong,.72),'--nav':strong,'--navText':text,'--theme-soft':soft,'--month-soft':soft,'--theme-hero':background,'--theme-hero-fg':text,'--month-hero':strong,'--month-hero-fg':text,'color-scheme':dark?'dark':'light'});
    }
    const chosen=accent||parseColor(base.accent)||'#087C62';
    const surfaces=[result['--panel']||parseColor(base.panel)||'#FFFFFF',result['--panel-strong']||parseColor(base.strong)||'#FFFFFF',result['--theme-soft']||parseColor(base.soft)||'#FFFFFF'];
    Object.assign(result,{'--accent':readable(chosen,surfaces),'--accent-dark':chosen,'--on-accent':foreground(chosen)});
    return result;
  }
  function choices(){const colors=typeof state!=='undefined'?state.settings?.customColors:null;return {background:normalize(colors?.background),accent:normalize(colors?.accent)};}
  const scope=()=>root.MagicPlannerPersistence?.getScope?.()||'local';
  const owner=()=>({state,scope:scope()});
  const current=context=>!!context&&context.state===state&&context.scope===scope();
  function clear(){
    const body=document.body;
    for(const [property,original]of owned){if(original.value)body.style.setProperty(property,original.value,original.priority);else body.style.removeProperty(property);}
    owned.clear();delete body.dataset.customBackground;delete body.dataset.customAccent;delete body.dataset.customColors;
  }
  function apply(){
    if(applying)return;applying=true;
    try{
      clear();const selected=choices();if(!selected.background&&!selected.accent)return;
      const body=document.body,computed=getComputedStyle(body),base={accent:computed.getPropertyValue('--accent').trim(),panel:computed.getPropertyValue('--panel').trim(),strong:computed.getPropertyValue('--panel-strong').trim(),soft:computed.getPropertyValue('--theme-soft').trim()};
      for(const [property,value]of Object.entries(palette(selected.background,selected.accent,base))){owned.set(property,{value:body.style.getPropertyValue(property),priority:body.style.getPropertyPriority(property)});body.style.setProperty(property,value);}
      body.dataset.customColors='true';if(selected.background)body.dataset.customBackground='true';if(selected.accent)body.dataset.customAccent='true';
    }finally{applying=false;}
  }
  function status(message=''){const node=document.getElementById('plannerAppearanceStatus');if(node)node.textContent=message;}
  function refresh(){
    const host=document.getElementById('plannerCustomColors');if(!host)return;const selected=choices();
    for(const button of host.querySelectorAll('[data-appearance-color]')){const active=selected[button.dataset.appearancePart]===(button.dataset.appearanceColor||null);button.setAttribute('aria-pressed',String(active));button.classList.toggle('active',active);}
    for(const part of ['background','accent']){
      const picker=host.querySelector('[data-appearance-picker="'+part+'"]'),field=host.querySelector('[data-appearance-hex="'+part+'"]');
      picker.value=selected[part]||(part==='background'?'#F4F7FA':'#087C62');field.value=selected[part]||'';field.placeholder='Из темы';field.setAttribute('aria-invalid','false');
    }
    for(const element of host.querySelectorAll('button,input'))interactions.set(element,owner());
    status();
  }
  function setColors(change,context){
    if(!current(context)){refresh();status('Аккаунт или данные изменились. Выбери цвет ещё раз.');return false;}
    const previous=state.settings.customColors||{},next={...previous};
    for(const [part,value]of Object.entries(change)){if(!['background','accent'].includes(part))return false;if(value!==null&&!normalize(value)){status('Введи цвет в формате #RRGGBB, например #087C62.');return false;}next[part]=normalize(value);}
    if(['background','accent'].every(part=>(next[part]??null)===(previous[part]??null))){refresh();return true;}
    state.settings.customColors=next;save();applySettings();refresh();return true;
  }
  function makeGroup(part,title,colors){
    const group=document.createElement('fieldset');group.className='appearance-color-group';const legend=document.createElement('legend');legend.textContent=title;group.append(legend);
    const swatches=document.createElement('div');swatches.className='appearance-swatches';swatches.setAttribute('aria-label',title);
    for(const [name,value]of [['Из темы',''],...colors]){
      const button=document.createElement('button');button.type='button';button.className='appearance-swatch';button.dataset.appearancePart=part;button.dataset.appearanceColor=value;button.setAttribute('aria-pressed','false');button.setAttribute('aria-label',title+': '+name);button.title=value?name+' · '+value:name;
      const dot=document.createElement('span');dot.className='appearance-swatch-dot';dot.setAttribute('aria-hidden','true');if(value)dot.style.backgroundColor=value;else dot.classList.add('appearance-theme-dot');const label=document.createElement('span');label.textContent=name;button.append(dot,label);button.onclick=()=>setColors({[part]:value||null},interactions.get(button));swatches.append(button);
    }
    const custom=document.createElement('div');custom.className='appearance-custom';
    const pickerLabel=document.createElement('label');pickerLabel.textContent='Свой цвет';const picker=document.createElement('input');picker.type='color';picker.dataset.appearancePicker=part;picker.setAttribute('aria-label',title+': свой цвет');pickerLabel.append(picker);
    const textLabel=document.createElement('label');textLabel.textContent='Код цвета';const field=document.createElement('input');field.type='text';field.maxLength=7;field.spellcheck=false;field.autocomplete='off';field.dataset.appearanceHex=part;field.setAttribute('aria-label',title+': код цвета');textLabel.append(field);
    const capture=element=>{drafts.set(element,owner());};
    for(const element of [picker,field]){element.addEventListener('pointerdown',()=>capture(element));element.addEventListener('focus',()=>capture(element));}
    picker.onchange=()=>{const context=drafts.get(picker)||interactions.get(picker);drafts.delete(picker);setColors({[part]:picker.value},context);};
    field.onchange=()=>{const context=drafts.get(field)||interactions.get(field);if(!current(context)){drafts.delete(field);setColors({},context);return;}const value=field.value.trim();if(value&&!normalize(value)){field.setAttribute('aria-invalid','true');status('Введи цвет в формате #RRGGBB, например #087C62.');return;}drafts.delete(field);setColors({[part]:value||null},context);};
    field.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();field.dispatchEvent(new Event('change',{bubbles:true}));}});
    custom.append(pickerLabel,textLabel);group.append(swatches,custom);return group;
  }
  function init(){
    if(initialized)return;const chips=document.querySelector('#settings .theme-chips');if(!chips)return;initialized=true;
    const host=document.createElement('div');host.id='plannerCustomColors';host.className='planner-custom-colors';const description=document.createElement('p');description.className='small appearance-description';description.textContent='Фон и акцент выбираются независимо. Текст подстраивается для удобного чтения. «Из темы» возвращает цвет выбранной темы.';
    const palettes=document.createElement('div');palettes.className='planner-presets';
    for(const [name,background,accent] of [['Молочный и изумруд','#F4F4EF','#116454'],['Тёплая терракота','#F6F0E8','#8D472E']]){
      const preset=document.createElement('button');preset.type='button';preset.className='btn ghost';preset.textContent=name;
      preset.style.setProperty('--swatch',accent);
      preset.onclick=()=>setColors({background,accent},interactions.get(preset));palettes.append(preset);
    }
    host.append(description,palettes,makeGroup('background','Цвет фона',backgrounds),makeGroup('accent','Акцентный цвет',accents));
    const reset=document.createElement('button');reset.type='button';reset.className='btn ghost appearance-reset';reset.id='plannerAppearanceReset';reset.textContent='Сбросить оба цвета';reset.onclick=()=>setColors({background:null,accent:null},interactions.get(reset));
    const message=document.createElement('p');message.id='plannerAppearanceStatus';message.className='small appearance-status';message.setAttribute('role','status');message.setAttribute('aria-live','polite');host.append(reset,message);chips.after(host);
    const previousChrome=syncThemeChrome;syncThemeChrome=function(){apply();return previousChrome.apply(this,arguments);};
    const previousSettings=applySettings;applySettings=function(){const result=previousSettings.apply(this,arguments);syncThemeChrome();refresh();return result;};
    document.addEventListener('planner:scope-change',()=>{if(host.contains(document.activeElement))document.activeElement.blur();clear();applySettings();});
    applySettings();
  }
  root.PlannerAppearance={normalize,luminance,contrast,foreground,palette,backgrounds,accents,apply,refresh};
  root.initPlannerAppearance=init;
})(window);
