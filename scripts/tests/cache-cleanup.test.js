import { test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const source = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
function setup(fail = false) {
  const handlers = {}, deleted = [], navigated = [];
  let unregistered = false;
  const scope = 'https://glitchgames.lovable.app/';
  const names = ['workbox-precache-v2-' + scope, 'html-navigations', 'static-assets', 'glitch-shell-v1', 'firebase-messaging-cache', 'unrelated-cache'];
  runInNewContext(source, {
    caches: { keys: async () => { if (fail) throw new Error('unavailable'); return names; }, delete: async name => deleted.push(name) },
    self: { registration: { scope, unregister: async () => { unregistered = true; } },
      skipWaiting: () => {}, addEventListener: (type, fn) => { handlers[type] = fn; },
      clients: { claim: async () => {}, matchAll: async () => [{ url: scope, navigate: async url => navigated.push(url) }] } },
  });
  return { activate: () => { let task; handlers.activate({ waitUntil: promise => task = promise }); return task; }, deleted, navigated, unregistered: () => unregistered };
}
test('retired app caches are removed without deleting messaging or unrelated caches', async () => {
  const worker = setup(); await worker.activate();
  expect(worker.deleted).toHaveLength(4);
  expect(worker.deleted).not.toContain('firebase-messaging-cache');
  expect(worker.deleted).not.toContain('unrelated-cache');
  expect(worker.navigated).toEqual(['https://glitchgames.lovable.app/']);
  expect(worker.unregistered()).toBe(true);
});
test('cleanup unregisters even if cache storage is unavailable', async () => {
  const worker = setup(true);
  await expect(worker.activate()).rejects.toThrow('unavailable');
  expect(worker.unregistered()).toBe(true);
});
