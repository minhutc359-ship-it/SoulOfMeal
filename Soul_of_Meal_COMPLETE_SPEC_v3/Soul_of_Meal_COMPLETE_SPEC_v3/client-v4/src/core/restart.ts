import { BACKUP_KEY, LEGACY_KEY, OLDEST_GUEST_KEY, RESTART_KEY, SAVE_KEY } from './save.ts';
import { prefsKey } from './mix.ts';

const adventureKeys = [
  BACKUP_KEY, SAVE_KEY, prefsKey, 'soul-of-meal.v4.sound-mode',
  'soul-of-meal.v4.music-muted', 'soul-of-meal.tower.keys',
];
const guestKeys = [
  LEGACY_KEY, OLDEST_GUEST_KEY, 'soul-of-meal.v4.chess-manual',
  'soul-of-meal.v4.tcg-speed', 'soul-of-meal.v4.trap-choice',
];
type Device = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function hasGuestData(storage: Device) {
  return guestKeys.some(key => storage.getItem(key) !== null);
}

// Call inside the same Web Lock as saves. Commit the session marker last,
// with room freed for it even when a large save has exhausted local quota.
export function restartLocal(storage: Device, guest: boolean, expected: string | null) {
  if (storage.getItem(RESTART_KEY) !== expected) throw Error('Session restarted');
  const keys = guest ? [...adventureKeys, ...guestKeys] : adventureKeys;
  const saved = keys.map(key => [key, storage.getItem(key)] as const);
  try {
    for (const [key, value] of saved) if (value !== null) storage.removeItem(key);
    const epoch = Number(expected);
    storage.setItem(RESTART_KEY, Number.isSafeInteger(epoch) ? String(epoch + 1) : '1');
  } catch (err) {
    for (const [key, value] of saved) {
      if (value !== null && storage.getItem(key) === null) storage.setItem(key, value);
    }
    throw err;
  }
}

type Offline = {
  caches?: Pick<CacheStorage, 'keys' | 'delete'>;
  workers?: Pick<ServiceWorkerContainer, 'getRegistrations'>;
};

// The preview owns these two packages, not every cache on the current origin.
export async function clearGameCache(page: string, combined: boolean, { caches, workers }: Offline) {
  const base = new URL('./', page);
  const scopes = [base.href];
  if (combined) scopes.push(new URL('strategy/client/', base).href);
  const names = (await caches?.keys() ?? []).filter(name =>
    scopes.some(scope => name.startsWith('soul-of-meal.practice.v1:' + scope + ':')));
  const registrations = (await workers?.getRegistrations() ?? []).filter(reg => {
    if (!scopes.includes(reg.scope)) return false;
    const scripts = [reg.active, reg.waiting, reg.installing].filter(Boolean);
    return scripts.length && scripts.every(worker => worker?.scriptURL === new URL('offline-worker.js', reg.scope).href);
  });
  if (registrations.some(reg => reg.installing)) throw Error('installing');
  for (const worker of registrations) {
    if (!await worker.unregister()) throw Error('unregister');
  }
  for (const name of names) await caches!.delete(name);
  if (names.length && (await caches!.keys()).some(key => names.includes(key))) throw Error('delete');
  return names.length;
}

// Also covers a frozen page returning from the browser back/forward cache.
export function watchRestart(onChange: () => void) {
  let initial: string | null;
  try { initial = localStorage.getItem(RESTART_KEY); } catch { return; }
  const check = () => {
    try { if (initial !== localStorage.getItem(RESTART_KEY)) onChange(); }
    catch { /* Device storage unavailable. */ }
  };
  window.addEventListener('storage', event => { if (event.key === RESTART_KEY) check(); });
  window.addEventListener('pageshow', event => { if (event.persisted) check(); });
}
