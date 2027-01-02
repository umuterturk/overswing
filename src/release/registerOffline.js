// One subscription for all settings dialogs, independent of game saves.
let state = {status: 'checking', prompt: null, installed: false};
const listeners = new Set();
export const offlineState = () => state;
export function subscribeOffline(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function publish(changes) {
  state = {...state, ...changes};
  for (const listener of listeners) listener();
}

export async function installGame() {
  const prompt = state.prompt;
  if (!prompt) return;
  publish({prompt: null});
  try {
    await prompt.prompt();
    if ((await prompt.userChoice).outcome === 'accepted') publish({installed: true});
  } catch { /* The browser may have withdrawn the prompt. Keep manual help. */ }
}

let retry;
export const retryOffline = () => retry?.();

export function registerOverswingOffline(host = window) {
  const standalone = host.matchMedia('(display-mode: standalone)');
  const detect = () => publish({installed: standalone.matches || !!host.navigator.standalone});
  detect();
  standalone.addEventListener?.('change', detect);
  host.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    publish({prompt: event});
  });
  host.addEventListener('appinstalled', () => publish({installed: true, prompt: null}));

  // Restricted frames can throw on access. Keep online play independent.
  let workers;
  try { workers = host.navigator.serviceWorker; } catch {}
  if (!workers || import.meta.env?.DEV) {
    publish({status: 'unsupported'});
    return;
  }
  const script = new URL('./sw.js', host.location.href).href;
  let registration;
  const watched = new WeakSet();
  function check() {
    if (registration?.waiting) {
      publish({status: 'update'});
    } else if (registration?.active?.state === 'activated') {
      registration.active.postMessage('check-offline');
    } else if (!registration?.installing && !registration?.active) {
      publish({status: 'failed'});
    }
  }
  function watch() {
    const worker = registration.installing;
    if (!worker || watched.has(worker)) return;
    watched.add(worker);
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && registration.active) publish({status: 'update'});
      if (worker.state === 'activated') check();
      // A legacy controller cannot answer inventory checks after an
      // interrupted upgrade. Keep retry available in that case too.
      if (worker.state === 'redundant' && state.status === 'checking') publish({status: 'failed'});
    });
  }
  workers.addEventListener('message', event => {
    if (event.source !== registration?.active || event.data?.type !== 'offline-status') return;
    if (!registration.waiting) publish({status: event.data.ready ? 'ready' : 'failed'});
  });
  workers.addEventListener('controllerchange', check);

  async function register() {
    publish({status: 'checking'});
    try {
      // An offline launch after upgrading can reject a registration refresh
      // even though the installed worker just served the complete game.
      registration = await workers.register(script, {scope: './', updateViaCache: 'none'})
        .catch(async error => {
          const installed = await workers.getRegistration(script);
          if (installed?.active?.scriptURL !== script || installed.scope !== new URL('./', script).href)
            throw error;
          return installed;
        });
      registration.addEventListener('updatefound', watch);
      watch();
      check();
    } catch {
      publish({status: 'failed'});
    }
  }
  retry = () => {
    if (!registration?.active) return register();
    publish({status: 'checking'});
    check();
    registration.update().catch(() => {
      if (state.status === 'checking') publish({status: 'failed'});
    });
  };
  host.addEventListener('online', retry);
  host.addEventListener('pageshow', event => { if (event.persisted) check(); });
  if (host.document.readyState === 'complete') register();
  else host.addEventListener('load', register, {once: true});
}
