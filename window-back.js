/* Magic Planner build: 62 */
(() => {
  'use strict';
  const controls = new WeakMap();

  function goBack(dialog) {
    if (!dialog.open) return;
    if (typeof dialog.requestClose === 'function') {
      dialog.requestClose();
      return;
    }
    // Older mobile browsers: honor the same cancellation hooks as Escape.
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true })) && dialog.open) {
      dialog.close();
    }
  }

  function sync(dialog) {
    let control = controls.get(dialog);
    if (!dialog.open) {
      control?.remove();
      return;
    }
    if (control?.parentNode) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn secondary planner-window-back';
    button.textContent = '← Назад';
    button.addEventListener('click', () => goBack(dialog));

    const floatingControls = dialog.querySelector(':scope > .overview-window-bar > .overview-window-controls');
    if (floatingControls) {
      floatingControls.prepend(button);
      controls.set(dialog, button);
      return;
    }
    control = document.createElement('div');
    control.className = 'planner-window-backbar';
    control.append(button);
    dialog.prepend(control);
    controls.set(dialog, control);
  }

  const observer = new MutationObserver(changes => {
    const dialogs = new Set();
    for (const change of changes) {
      if (change.type === 'attributes') {
        if (change.target.localName === 'dialog') dialogs.add(change.target);
        continue;
      }
      for (const node of change.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.matches('dialog[open]')) dialogs.add(node);
        for (const dialog of node.querySelectorAll('dialog[open]')) dialogs.add(dialog);
      }
    }
    for (const dialog of dialogs) sync(dialog);
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
  for (const dialog of document.querySelectorAll('dialog[open]')) sync(dialog);
})();
