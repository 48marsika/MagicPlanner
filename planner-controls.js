/* Magic Planner build: 61 */
(() => {
  'use strict';
  const weeks = document.getElementById('savingsWeeks');
  const presets = document.getElementById('savingsWeekPresets');
  if (weeks && presets) {
    const refresh = () => {
      for (const button of presets.querySelectorAll('button')) {
        button.setAttribute('aria-pressed',String(button.value === weeks.value));
      }
    };
    presets.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || weeks.value === button.value) return;
      weeks.value = button.value;
      weeks.dispatchEvent(new Event('input',{bubbles:true}));
      weeks.dispatchEvent(new Event('change',{bubbles:true}));
    });
    weeks.addEventListener('input',refresh);
    weeks.addEventListener('change',refresh);
    weeks.form?.addEventListener('reset',() => queueMicrotask(refresh));
    refresh();
  }

  // With customizable select, let the browser own focus, the menu and all events.
  if (window.CSS?.supports('appearance','base-select') &&
      CSS.supports('selector(select::picker(select))')) return;

  // Older engines: keep the original form field, including its value, listeners
  // and focus. Only the open menu is drawn separately, once per interaction.
  let current = null, serial = 0;
  const eligible = el => el instanceof HTMLSelectElement && !el.multiple && el.size <= 1 &&
    !el.matches(':disabled') && !window.matchMedia?.('(forced-colors: active)').matches;
  const disabled = option => option.disabled || option.parentElement?.matches('optgroup:disabled');
  const attrs = ['aria-controls','aria-expanded','aria-activedescendant'];
  function close() {
    if (!current) return;
    const {field,menu,previous,observer} = current;
    current = null;
    observer.disconnect();
    menu.remove();
    attrs.forEach((key,i) => previous[i] === null ? field.removeAttribute(key) : field.setAttribute(key,previous[i]));
  }
  function position() {
    if (!current) return;
    const {field,menu} = current;
    const box = field.getBoundingClientRect();
    const view = window.visualViewport;
    const top = view?.offsetTop || 0, left = view?.offsetLeft || 0;
    const width = view?.width || innerWidth, height = view?.height || innerHeight;
    if (!field.isConnected || !box.width || box.bottom < top || box.top > top + height ||
        box.left > left + width || box.right < left) return close();
    const below = top + height - box.bottom - 13, above = box.top - top - 13;
    const up = below < Math.min(240,menu.scrollHeight + 2) && above > below;
    const w = Math.min(width - 16,Math.max(box.width,160));
    Object.assign(menu.style,{
      width:w + 'px',maxHeight:Math.max(44,Math.min(352,up ? above : below)) + 'px',
      left:Math.max(left + 8,Math.min(box.left,left + width - w - 8)) + 'px',
      top:(up ? box.top - 5 : box.bottom + 5) + 'px',
      transform:up ? 'translateY(-100%)' : 'none'
    });
  }
  function highlight(index) {
    if (!current) return;
    const {rows,field,active,menu} = current;
    const row = rows[index]?.row;
    if (!row) return;
    rows[active]?.row.removeAttribute('data-active');
    current.active = index;
    row.setAttribute('data-active','');
    field.setAttribute('aria-activedescendant',row.id);
    const y = row.getBoundingClientRect(), box = menu.getBoundingClientRect();
    if (y.top < box.top + 5) menu.scrollTop += y.top - box.top - 5;
    if (y.bottom > box.bottom - 5) menu.scrollTop += y.bottom - box.bottom + 5;
  }
  function choose(option) {
    if (!current || !option || disabled(option)) return;
    const {field} = current;
    close();
    if (!field.isConnected || !eligible(field) || option.closest('select') !== field || option.selected) return;
    field.selectedIndex = option.index;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    field.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function open(field) {
    close();
    field.focus({preventScroll:true});
    if (!field.isConnected || !eligible(field)) return;
    const menu = document.createElement('div'), rows = [];
    menu.className = 'planner-picker';
    menu.id = 'planner-picker-' + (++serial);
    menu.setAttribute('role','listbox');
    menu.setAttribute('aria-label',field.getAttribute('aria-label') || field.title || 'Выбор');
    let group;
    for (const option of field.options) {
      if (option.closest('[hidden], [inert]') || option.style.display === 'none') continue;
      const parent = option.parentElement;
      if (parent !== group && parent.tagName === 'OPTGROUP') {
        group = parent;
        const label = document.createElement('div');
        label.className = 'picker-group';
        label.textContent = parent.label;
        menu.append(label);
      }
      const row = document.createElement('div');
      row.id = menu.id + '-' + option.index;
      row.setAttribute('role','option');
      row.setAttribute('aria-selected',String(option.selected));
      row.textContent = option.label;
      if (disabled(option)) row.setAttribute('aria-disabled','true');
      else {
        rows.push({row,option});
        row.addEventListener('click',() => choose(option));
      }
      menu.append(row);
    }
    if (!menu.childElementCount) return;
    const previous = attrs.map(key => field.getAttribute(key));
    field.setAttribute('aria-controls',menu.id);
    field.setAttribute('aria-expanded','true');
    menu.addEventListener('mousedown',event => event.preventDefault());
    menu.addEventListener('click',event => event.stopPropagation());
    const observer = new MutationObserver(changes => {
      if (!field.isConnected || !menu.isConnected || changes.some(change => field.contains(change.target))) close();
    });
    observer.observe(document.body,{subtree:true,childList:true});
    observer.observe(field,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','hidden','label','multiple','size']});
    current = {field,menu,previous,rows,active:-1,observer,search:'',last:0};
    (field.closest('dialog') || document.body).append(menu);
    if (menu.showPopover) {
      menu.setAttribute('popover','manual');
      menu.showPopover();
    }
    position();
    highlight(Math.max(0,rows.findIndex(({option}) => option.selected)));
  }

  let pressed = null;
  document.addEventListener('pointerdown',event => {
    pressed = null;
    if (current && !current.menu.contains(event.target) && current.field !== event.target) close();
  },true);
  document.addEventListener('mousedown',event => {
    const field = event.target;
    if (event.button !== 0 || !eligible(field)) return;
    event.preventDefault();
    pressed = field;
    if (current?.field === field) close();
    else open(field);
  },true);
  document.addEventListener('click',event => {
    const field = event.target;
    if (!eligible(field)) return;
    event.preventDefault();
    if (field !== pressed || event.detail === 0) {
      if (current?.field === field) close();
      else open(field);
    }
    pressed = null;
  },true);
  window.addEventListener('keydown',event => {
    const field = event.target, key = event.key;
    if (!eligible(field) || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (current?.field !== field) {
      if (!['Enter',' ','ArrowDown','ArrowUp','F4'].includes(key)) return;
      event.preventDefault();
      open(field);
      return;
    }
    if (key === 'Tab') return close();
    const {rows,active} = current;
    const move = {ArrowDown:1,ArrowUp:-1,PageDown:6,PageUp:-6,Home:-rows.length,End:rows.length};
    if (key !== 'Escape' && key !== 'Enter' && key !== 'F4' && !(key in move) && key.length !== 1) return;
    event.preventDefault();
    event.stopPropagation();
    if (key === 'Escape' || key === 'F4' || !rows.length) return close();
    if (key === 'Enter' || key === ' ' || (event.altKey && key === 'ArrowUp')) return choose(rows[active]?.option);
    if (key in move) return highlight(Math.max(0,Math.min(rows.length-1,active + move[key])));
    const now = Date.now();
    current.search = (now - current.last > 700 ? '' : current.search) + key.toLocaleLowerCase();
    current.last = now;
    const index = rows.findIndex(({option}) => option.label.toLocaleLowerCase().startsWith(current.search));
    if (index >= 0) highlight(index);
  },true);
  document.addEventListener('focusout',event => { if (current?.field === event.target) close() },true);
  window.addEventListener('blur',close);
  window.addEventListener('resize',position);
  window.addEventListener('scroll',event => { if (current && event.target !== current.menu) position() },true);
  window.visualViewport?.addEventListener('resize',position);
})();
