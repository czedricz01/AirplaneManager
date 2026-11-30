import test from 'node:test';
import assert from 'node:assert/strict';
import { dropPayload, fetchPayload, setPayloadBackendForTests, storePayload, type PayloadBackend } from './localPayloads';
import { readSave, writeSave } from './cloudSaves';

/** A localStorage stand-in with a size limit, as a browser has (about 5 MB). */
function installStorage(limit = Infinity) {
  const data = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (v.length > limit) throw new Error('QuotaExceededError');
      data.set(k, v);
    },
    removeItem: (k: string) => { data.delete(k); },
  };
  return data;
}

function memoryBackend(fail = false) {
  const map = new Map<string, Uint8Array>();
  const backend: PayloadBackend = {
    get: async (k) => map.get(k) ?? null,
    put: async (k, b) => { if (fail) throw new Error('refused'); map.set(k, b); },
    remove: async (k) => { map.delete(k); },
  };
  return { map, backend };
}

/** A save as large as 24 Hard AIs make it after 30 years, built from repeating data like the real one. */
const bigSave = () => ({ rivals: Array.from({ length: 24 }, (_, i) => ({ id: i, rows: Array.from({ length: 12000 }, (_, j) => ({ route: `A${j}-B${i}`, pax: j * 3 })) })) });

test('a save too big for localStorage is stored packed and read back unchanged (E132)', async () => {
  const data = installStorage(5_000_000);
  const { map, backend } = memoryBackend();
  setPayloadBackendForTests(backend);
  const save = bigSave();
  assert.ok(JSON.stringify(save).length > 5_000_000, 'the test save must not fit into localStorage');

  assert.equal(await storePayload('neo_save:local:a', save), true);
  assert.equal(data.size, 0, 'nothing goes to localStorage');
  assert.ok(map.get('neo_save:local:a')!.length < JSON.stringify(save).length / 3, 'packed copy is much smaller');
  assert.deepEqual(await fetchPayload('neo_save:local:a'), save);
});

test('a save from before E132 in localStorage is still read, and replaced when saved again', async () => {
  const data = installStorage();
  const { map, backend } = memoryBackend();
  setPayloadBackendForTests(backend);
  data.set('neo_save:local:old', '{"capital":1}');
  assert.deepEqual(await fetchPayload('neo_save:local:old'), { capital: 1 });

  await storePayload('neo_save:local:old', { capital: 2 });
  assert.equal(data.has('neo_save:local:old'), false, 'the old copy is removed');
  assert.ok(map.has('neo_save:local:old'));
  assert.deepEqual(await fetchPayload('neo_save:local:old'), { capital: 2 });
});

test('when IndexedDB refuses, the copy goes to localStorage', async () => {
  const data = installStorage();
  setPayloadBackendForTests(memoryBackend(true).backend);
  assert.equal(await storePayload('k', { capital: 3 }), true);
  assert.equal(data.get('k'), '{"capital":3}');
  assert.deepEqual(await fetchPayload('k'), { capital: 3 });
});

test('a newer localStorage copy is not hidden by an older IndexedDB copy', async () => {
  const data = installStorage();
  const { map, backend } = memoryBackend();
  setPayloadBackendForTests(backend);
  await storePayload('k', { capital: 1 });
  // IndexedDB now refuses writes; the next save falls back to localStorage and must clear the old packed copy.
  backend.put = async () => { throw new Error('refused'); };
  await storePayload('k', { capital: 2 });
  assert.equal(map.has('k'), false);
  assert.deepEqual(await fetchPayload('k'), { capital: 2 });
  assert.equal(data.get('k'), '{"capital":2}');
});

test('dropPayload removes both copies', async () => {
  const data = installStorage();
  const { map, backend } = memoryBackend();
  setPayloadBackendForTests(backend);
  data.set('k', '{"capital":1}');
  map.set('k', new Uint8Array([1]));
  await dropPayload('k');
  assert.equal(data.has('k'), false);
  assert.equal(map.has('k'), false);
  assert.equal(await fetchPayload('k'), null);
});

test('a big save can be written and read as a slot, which used to fail from 1988', async () => {
  installStorage(5_000_000);
  setPayloadBackendForTests(memoryBackend().backend);
  const save = bigSave();
  await writeSave(null, 'slot1', 'Big', save);
  assert.deepEqual(await readSave(null, 'slot1'), save);
});

test.afterEach(() => setPayloadBackendForTests(undefined));
