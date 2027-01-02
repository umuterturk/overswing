import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';

function phone(workers) {
  return Object.assign(new EventTarget(), {
    navigator: {serviceWorker: workers},
    document: {readyState: 'complete'},
    location: {href: 'https://example.org/overswing/?showcase=30'},
    matchMedia: () => Object.assign(new EventTarget(), {matches: false}),
  });
}

test('registration stays inside the game folder and refuses premature or unrelated readiness', async () => {
  const offline = await import('../src/release/registerOffline.js?registration');
  const registration = new EventTarget();
  registration.update = async () => {};
  const worker = registration.installing = new EventTarget();
  const service = new EventTarget();
  let registered, checks = 0;
  service.register = async (script, options) => {
    registered = [script, options.scope, options.updateViaCache];
    return registration;
  };
  const host = phone(service);
  offline.registerOverswingOffline(host);
  await setImmediate();
  assert.deepEqual(registered, ['https://example.org/overswing/sw.js', './', 'none']);
  assert.equal(offline.offlineState().status, 'checking');
  registration.installing = null;
  worker.state = 'redundant';
  worker.dispatchEvent(new Event('statechange'));
  assert.equal(offline.offlineState().status, 'failed');

  registration.active = {state: 'activated', postMessage(message) {
    assert.equal(message, 'check-offline');
    checks++;
  }};
  host.dispatchEvent(new Event('online'));
  await setImmediate();
  assert.equal(checks, 1);
  const report = (source, ready) => service.dispatchEvent(Object.assign(new Event('message'), {
    source, data: {type: 'offline-status', ready},
  }));
  report(worker, true);
  assert.equal(offline.offlineState().status, 'checking');
  report(registration.active, false);
  assert.equal(offline.offlineState().status, 'failed');
  offline.retryOffline();
  assert.equal(checks, 2);
  report(registration.active, true);
  assert.equal(offline.offlineState().status, 'ready');
});

test('offline launch after a worker upgrade can verify an existing registration', async () => {
  const offline = await import('../src/release/registerOffline.js?upgrade');
  const service = new EventTarget();
  const host = phone(service);
  const registration = new EventTarget();
  registration.scope = 'https://example.org/overswing/';
  registration.active = {
    state: 'activated',
    scriptURL: registration.scope + 'sw.js',
    postMessage() {
      service.dispatchEvent(Object.assign(new Event('message'), {
        source: this, data: {type: 'offline-status', ready: true},
      }));
    },
  };
  service.register = async () => { throw Error('offline'); };
  service.getRegistration = async () => registration;
  offline.registerOverswingOffline(host);
  await setImmediate();
  assert.equal(offline.offlineState().status, 'ready');
});

test('a blocked storage API leaves the browser playable with no false offline promise', async () => {
  const offline = await import('../src/release/registerOffline.js?restricted');
  const host = phone();
  Object.defineProperty(host.navigator, 'serviceWorker', {get() { throw Error('blocked'); }});
  offline.registerOverswingOffline(host);
  assert.equal(offline.offlineState().status, 'unsupported');
});

test('the install prompt requires a tap, can be dismissed and is single-use', async () => {
  const offline = await import('../src/release/registerOffline.js?prompt');
  const host = phone();
  offline.registerOverswingOffline(host);
  let prompts = 0;
  const offer = outcome => host.dispatchEvent(Object.assign(
    new Event('beforeinstallprompt', {cancelable: true}),
    {prompt() { prompts++; }, userChoice: Promise.resolve({outcome})},
  ));
  offer('dismissed');
  assert.equal(prompts, 0);
  await offline.installGame();
  assert.equal(offline.offlineState().installed, false);
  await offline.installGame();
  assert.equal(prompts, 1);
  offer('accepted');
  await offline.installGame();
  assert.equal(prompts, 2);
  assert.equal(offline.offlineState().installed, true);
});
