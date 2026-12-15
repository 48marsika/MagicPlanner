const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const { createApp } = require('./app-fixture.cjs');
const source = fs.readFileSync(require.resolve('../window-back.js'), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

test('mobile floating window goes back through the normal close flow', async () => {
  const app = await createApp();
  try {
    app.run(source);
    app.document.body.dataset.device = 'phone';
    const before = app.state();
    const opener = app.document.querySelector('[aria-label="Годовой обход"]');
    opener.focus();
    opener.click();
    const dialog = app.document.getElementById('overviewWindow-annualHealth');
    const panel = app.document.getElementById('annualHealthSource');
    await tick();
    assert.ok(dialog.contains(panel));
    const back = dialog.querySelector('.overview-window-controls .planner-window-back');
    assert.equal(back.textContent, '← Назад');
    back.click();
    assert.equal(dialog.open, false);
    assert.ok(!dialog.contains(panel));
    assert.equal(app.document.activeElement, opener);
    assert.deepEqual(app.state(), before);
  } finally { app.close(); }
});

test('new dialogs get one Back button, honor cancellation, and never submit forms', async () => {
  const { window } = new JSDOM('<body></body>', { runScripts: 'outside-only' });
  try {
    window.eval(source);
    const parent = window.document.createElement('dialog');
    parent.innerHTML = '<dialog><form><input value="draft"></form></dialog>';
    const nested = parent.querySelector('dialog');
    window.document.body.append(parent);
    for (const dialog of [parent, nested]) {
      dialog.open = true;
      dialog.requestClose = undefined;
      dialog.close = () => { dialog.open = false; };
    }
    const back = dialog => dialog.querySelector(':scope > .planner-window-backbar button');
    await tick();
    assert.equal(nested.querySelectorAll('.planner-window-back').length, 1);
    let submitted = false;
    nested.addEventListener('submit', () => { submitted = true; });
    nested.addEventListener('cancel', event => event.preventDefault(), { once: true });
    back(nested).click();
    assert.equal(nested.open, true);
    back(nested).click();
    await tick();
    assert.equal(nested.open, false);
    assert.equal(parent.open, true);
    assert.equal(submitted, false);
    nested.open = true;
    await tick();
    assert.equal(nested.querySelectorAll('.planner-window-back').length, 1);
    assert.equal(nested.querySelector('input').value, 'draft');
  } finally { window.close(); }
});
