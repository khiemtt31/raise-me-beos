import assert from 'node:assert/strict';
import { test } from 'node:test';

test('contact client shows the quota message as a warning toast', async t => {
  const status = { textContent: '', hidden: true, dataset: {} };
  const button = { disabled: false };
  let submitHandler;
  let response = Response.json({
    message: 'The weekly message limit has been reached. Please try again next week.',
  }, { status: 429 });

  const form = {
    action: '/api/contact',
    addEventListener: (event, handler) => { if (event === 'submit') submitHandler = handler; },
    querySelector: selector => selector === '[data-contact-status]' ? status : button,
    reportValidity: () => true,
    reset: () => {},
  };
  const previousDocument = globalThis.document;
  const previousFormData = globalThis.FormData;
  const previousFetch = globalThis.fetch;
  globalThis.document = { querySelector: () => form };
  globalThis.FormData = class {
    get(field) {
      return { name: 'Visitor', email: 'visitor@example.com', message: 'Hello' }[field];
    }
  };
  let resolveFetch;
  globalThis.fetch = () => new Promise(resolve => { resolveFetch = () => resolve(response); });
  t.after(() => {
    globalThis.document = previousDocument;
    globalThis.FormData = previousFormData;
    globalThis.fetch = previousFetch;
  });

  await import(`../src/scripts/contact-form.ts?client-test=${Date.now()}`);
  const firstSubmit = submitHandler({ preventDefault: () => {} });
  assert.equal(status.textContent, 'Sending…');
  assert.equal(status.dataset.state, 'info');
  resolveFetch();
  await firstSubmit;

  assert.equal(status.hidden, false);
  assert.equal(status.textContent, 'The weekly message limit has been reached. Please try again next week.');
  assert.equal(status.dataset.state, 'warning');
  assert.equal(button.disabled, false);

  response = Response.json({ message: 'Email delivery is temporarily unavailable. Please try again later.' }, { status: 502 });
  const secondSubmit = submitHandler({ preventDefault: () => {} });
  resolveFetch();
  await secondSubmit;
  assert.equal(status.textContent, 'Email delivery is temporarily unavailable. Please try again later.');
  assert.equal(status.dataset.state, 'error');
});
