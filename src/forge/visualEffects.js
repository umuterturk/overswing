import {useSyncExternalStore} from 'react';

// Independent of campaign saves, audio and the OS accessibility preference.
// A blocked storage API must still allow changing the setting for this session.
const KEY = 'overswing_light_effects_v1';
const listeners = new Set();
let light = false;

export function loadVisualEffects() {
  try { light = window.localStorage.getItem(KEY) === '1'; } catch {}
  document.documentElement.toggleAttribute('data-light-effects', light);
}

export function setLightEffects(enabled) {
  light = enabled;
  document.documentElement.toggleAttribute('data-light-effects', light);
  try { window.localStorage.setItem(KEY, light ? '1' : '0'); } catch {}
  for (const notify of listeners) notify();
}

function subscribe(notify) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

// One-shot animations sample at launch. Continuous effects subscribe so that
// toggling the switch starts/stops their frame loops on the current screen.
export const lightEffects = () => light;
export function useLightEffects() {
  return useSyncExternalStore(subscribe, lightEffects);
}
