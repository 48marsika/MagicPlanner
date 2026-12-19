const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createApp} = require('./app-fixture.cjs');

test('journal keyboard entry precedes books and both shortcuts reuse one private dialog', async t => {
  const app = await createApp();
  t.after(() => app.close());
  const {document, window} = app;
  app.run(fs.readFileSync(require.resolve('../window-back.js'), 'utf8'));
  app.run(fs.readFileSync(require.resolve('../lesson-journal.js'), 'utf8'));
  const books = document.querySelector('.notebook-icons [aria-label="Мои книги"]');
  const entry = books.previousElementSibling;
  const old = books.parentElement.querySelector('[aria-label="Баланс учеников"]');
  assert.equal(entry.getAttribute('aria-label'), 'Журнал уроков');
  assert.equal(entry.getAttribute('aria-haspopup'), 'dialog');
  assert.equal(entry.textContent.trim(), '');
  assert.equal(entry.tagName, 'BUTTON');
  assert.equal(entry.tabIndex, 0);
  const dialog = document.getElementById('cabinetFloating');
  const panel = document.getElementById('studentBalancePanel');
  let requests = 0;
  window.fetch = () => { requests++; throw Error('Unexpected network access'); };
  const before = app.state();
  for (const button of [entry,old]) {
    button.focus();
    assert.equal(document.activeElement,button);
    button.click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(document.querySelectorAll('dialog[open]').length,1);
    assert.equal(dialog.querySelector('#studentBalancePanel'),panel);
    assert.equal(panel.querySelector('#lessonForm'),null);
    assert.equal(panel.querySelector('#studentBalanceRows').children.length,0);
    dialog.querySelector('.planner-window-back').click();
    assert.equal(dialog.open,false);
  }
  assert.equal(requests,0);
  assert.deepEqual(app.state(),before);
  assert.deepEqual(app.errors,[]);
});
