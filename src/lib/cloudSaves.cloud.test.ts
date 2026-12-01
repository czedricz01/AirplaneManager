/**
 * Cloud savegames against a stand-in for Supabase (Zusatzpaket Z4).
 *
 * The stand-in behaves like the real table in supabase/schema.sql as far as
 * cloudSaves.ts can tell: one row per (user_id, slot_id); `updated_at` is the
 * server's clock on every update (trigger `saves_touch_updated_at`) and the
 * sent value on an insert; the payload is stored as JSON text with sorted keys
 * (jsonb keeps no key order); Row Level Security lets a session see and write
 * only rows whose user_id is its own; offline and an expired session come back
 * as `{ error }`, as supabase-js reports them, without throwing.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  deleteSave,
  listSaves,
  readLocalIndex,
  readSave,
  setSaveClientForTests,
  syncPending,
  writeSave
} from './cloudSaves';
import { loadSave, OutdatedSaveError, SAVE_VERSION } from './saveLoad';
import { findNonFinite } from './invariants';
import { play, type Strategy } from '../balance/playtest';

// --- stand-ins ---------------------------------------------------------------

interface Row {
  id: string;
  user_id: string;
  slot_id: string;
  name: string;
  payload: string;
  created_at: string;
  updated_at: string;
}

type Failure = { message: string; code?: string; status?: number } | null;

/** The database: rows, the server clock and a request log. */
class FakeServer {
  rows: Row[] = [];
  now = Date.UTC(2026, 10, 30, 12, 0, 0);
  requests: { op: string; filters: Record<string, unknown>; row?: Record<string, unknown> }[] = [];
  private seq = 0;

  tick(ms = 1000) {
    this.now += ms;
    return new Date(this.now).toISOString();
  }

  nextId() {
    return `row-${++this.seq}`;
  }
}

/** jsonb keeps no key order; sorting them shows the game does not depend on it. */
function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys((v as Record<string, unknown>)[k])]));
  }
  return v;
}

/** One device's Supabase client: who is signed in, and whether the network works. */
class FakeClient {
  /** auth.uid() of the session; null = no valid session (anon key only). */
  uid: string | null;
  offline = false;
  /** A session whose access token has run out: PostgREST answers 401. */
  expired = false;

  constructor(readonly server: FakeServer, uid: string | null) {
    this.uid = uid;
  }

  from(table: string) {
    assert.equal(table, 'saves');
    return new FakeQuery(this);
  }

  asClient(): SupabaseClient {
    return this as unknown as SupabaseClient;
  }
}

class FakeQuery implements PromiseLike<{ data: any; error: Failure }> {
  private op: 'select' | 'upsert' | 'delete' = 'select';
  private columns = '*';
  private returning = false;
  private single = false;
  private row: Record<string, any> | null = null;
  private filters: Record<string, unknown> = {};
  private orderDesc = false;

  constructor(private readonly c: FakeClient) {}

  select(columns = '*') {
    if (this.op === 'upsert') this.returning = true;
    this.columns = columns;
    return this;
  }

  upsert(row: Record<string, any>, opts: { onConflict?: string }) {
    assert.equal(opts.onConflict, 'user_id,slot_id', 'the upsert must hit the unique key of the table');
    this.op = 'upsert';
    this.row = row;
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters[column] = value;
    return this;
  }

  order(column: string, opts: { ascending: boolean }) {
    assert.equal(column, 'updated_at');
    this.orderDesc = !opts.ascending;
    return this;
  }

  maybeSingle() {
    this.single = true;
    return this;
  }

  then<A, B>(ok?: ((v: { data: any; error: Failure }) => A | PromiseLike<A>) | null, fail?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve(this.run()).then(ok, fail);
  }

  private pick(r: Row): Record<string, unknown> {
    const full: Record<string, unknown> = { ...r, payload: JSON.parse(r.payload) };
    if (this.columns === '*') return full;
    return Object.fromEntries(this.columns.split(',').map(c => c.trim()).map(c => [c, full[c]]));
  }

  private run(): { data: any; error: Failure } {
    const { c } = this;
    const server = c.server;
    server.requests.push({ op: this.op, filters: { ...this.filters }, row: this.row ?? undefined });
    if (c.offline) return { data: null, error: { message: 'TypeError: Failed to fetch' } };
    if (c.expired) return { data: null, error: { message: 'JWT expired', code: 'PGRST301', status: 401 } };

    // RLS: `auth.uid() = user_id` on every policy.
    const visible = (r: Row) => c.uid !== null && r.user_id === c.uid;
    const matches = (r: Row) => Object.entries(this.filters).every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v);

    if (this.op === 'select') {
      let rows = server.rows.filter(r => visible(r) && matches(r));
      if (this.orderDesc) rows = [...rows].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      const data = rows.map(r => this.pick(r));
      if (this.single) return { data: data[0] ?? null, error: null };
      return { data, error: null };
    }

    if (this.op === 'delete') {
      server.rows = server.rows.filter(r => !(visible(r) && matches(r)));
      return { data: null, error: null };
    }

    // upsert = INSERT ... ON CONFLICT (user_id, slot_id) DO UPDATE
    const row = this.row!;
    if (c.uid === null || row.user_id !== c.uid) {
      return { data: null, error: { message: 'new row violates row-level security policy for table "saves"', code: '42501' } };
    }
    const payload = JSON.stringify(sortKeys(row.payload));
    const existing = server.rows.find(r => r.user_id === row.user_id && r.slot_id === row.slot_id);
    let stored: Row;
    if (existing) {
      // BEFORE UPDATE trigger: updated_at := now(), whatever the client sent.
      Object.assign(existing, { name: row.name, payload, updated_at: server.tick() });
      stored = existing;
    } else {
      const now = server.tick();
      stored = {
        id: server.nextId(),
        user_id: row.user_id,
        slot_id: row.slot_id,
        name: row.name,
        payload,
        created_at: now,
        updated_at: row.updated_at ?? now
      };
      server.rows.push(stored);
    }
    if (!this.returning) return { data: null, error: null };
    return { data: this.single ? this.pick(stored) : [this.pick(stored)], error: null };
  }
}

/** A browser's localStorage, with a quota counted in characters like the real one (about 5 million). */
class FakeStorage {
  data = new Map<string, string>();
  constructor(readonly quota = 5_000_000) {}
  used() {
    let n = 0;
    for (const [k, v] of this.data) n += k.length + v.length;
    return n;
  }
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    const old = this.data.get(k);
    const after = this.used() - (old === undefined ? 0 : k.length + old.length) + k.length + v.length;
    if (after > this.quota) throw new Error('QuotaExceededError');
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

/** Puts one device in place: its storage, its client, its clock offset to the server. */
function useDevice(device: { storage: FakeStorage; client: FakeClient | null; clockAheadMs?: number }) {
  (globalThis as { localStorage?: unknown }).localStorage = device.storage;
  setSaveClientForTests(device.client?.asClient() ?? null);
  const server = device.client?.server;
  if (server) {
    const ahead = device.clockAheadMs ?? 0;
    Date.now = () => server.now + ahead;
  }
}

const realNow = Date.now;
test.afterEach(() => {
  Date.now = realNow;
  setSaveClientForTests(null);
});

const quiet = () => {
  const warn = console.warn;
  console.warn = () => {};
  return () => { console.warn = warn; };
};

const USER = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';

const small = (capital: number) => ({ saveVersion: SAVE_VERSION, airlineName: 'Test Air', capital, fleet: [], routes: [] });

// --- a real game state --------------------------------------------------------

/** A free game with 24 rivals, a few months in, as App.tsx `saveGameUnsafe` builds it. */
function realSave() {
  const strategy = {
    name: 'z4', fit: true, style: 'lcc', price: 0.85, pick: 'forecast', plane: 'mid', trips: 'fit', cutAfter: 4,
    needPositiveForecast: true, buysPerMonth: 3, pack: true, reserve1960: 1_000_000, maxRoutes: 0
  } as Strategy;
  let g: any;
  // `play` hands out its state only at a year's end, so the game runs one year.
  play({
    label: 'z4', hub: 'FRA', startYear: 1960, years: 1, difficulty: 'Easy', aiDifficulty: 'Hard', aiCount: 24,
    budget1960: 200_000_000, mode: 'free', seed: 7, strategy
  }, (_y, _c, game) => { g = game; });
  assert.ok(g, 'the play test must report a game state');
  return {
    saveVersion: SAVE_VERSION, airlineName: 'Test Air', airlineCode: 'TA', selectedHub: g.selectedHub, difficulty: g.difficulty,
    startingBudget: '$200M', debugMode: false, capital: g.capital, fleet: g.fleet, aiAirlinesCount: g.aiAirlinesCount,
    aiDifficulty: g.aiDifficulty, aiAirlines: g.aiAirlines, rivals: g.rivals, modelWorld: g.modelWorld, ledgerValues: g.ledgerValues,
    overdrawnMonths: g.overdrawnMonths, monthlyCapex: g.monthlyCapex, reportHistory: g.reportHistory, eventChoices: g.eventChoices,
    reputation: g.reputation, milestones: g.milestones, profitStreak: g.profitStreak, annualGoal: g.annualGoal,
    startDateOffset: g.startMonth, currentDateOffset: g.month, airportManagement: g.airportManagement, routes: g.routes,
    messages: [], randomEvents: g.randomEvents, branding: { color: '#123456', icon: 'plane' }, marketing: g.marketing,
    staff: g.staff, disruptions: g.disruptions, pendingDecisions: [], scenario: g.scenario, chronicle: [], career: g.career,
    tutorialStep: null
  };
}

/** What survives JSON: drops `undefined` properties, as both localStorage and jsonb do. */
const asJson = (v: unknown) => JSON.parse(JSON.stringify(v));

/** Values JSON cannot carry: non-finite numbers, `undefined` in arrays, Maps, Sets, Dates. */
function notJsonSafe(v: unknown, path = '', out: string[] = []): string[] {
  if (out.length > 10) return out;
  if (v instanceof Map || v instanceof Set || v instanceof Date || typeof v === 'function' || typeof v === 'bigint') out.push(path);
  else if (Array.isArray(v)) v.forEach((x, i) => (x === undefined ? out.push(`${path}[${i}]`) : notJsonSafe(x, `${path}[${i}]`, out)));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) notJsonSafe(x, `${path}.${k}`, out);
  return out;
}

// --- tests --------------------------------------------------------------------

test('round trip: a real game with 24 rivals comes back from the cloud as it was saved', async () => {
  const server = new FakeServer();
  const save = realSave();
  assert.deepEqual(findNonFinite(save, 80, 5), [], 'NaN or Infinity would turn into null on the way');
  assert.deepEqual(notJsonSafe(save), [], 'the state must be plain JSON');

  const bytes = Buffer.byteLength(JSON.stringify(save));
  assert.ok(bytes > 500_000, `a year with 24 rivals is already large (${bytes} bytes)`);

  // Saved on one device, loaded on another with an empty browser storage.
  useDevice({ storage: new FakeStorage(), client: new FakeClient(server, USER) });
  const { cloudOk } = await writeSave(USER, 'slot1', 'Big game', save);
  assert.equal(cloudOk, true);

  useDevice({ storage: new FakeStorage(), client: new FakeClient(server, USER) });
  const raw = await readSave(USER, 'slot1');
  assert.ok(raw, 'the cloud copy must be found');
  assert.deepEqual(asJson(loadSave(raw)), asJson(loadSave(asJson(save))));
});

test('a save larger than the browser storage still reaches the cloud and loads from there', async () => {
  const server = new FakeServer();
  const storage = new FakeStorage(200_000);
  useDevice({ storage, client: new FakeClient(server, USER) });
  const big = { ...small(1), blob: 'x'.repeat(300_000) };
  const restore = quiet();
  const { cloudOk } = await writeSave(USER, 'slot1', 'Big', big);
  assert.equal(cloudOk, true);
  assert.equal(storage.getItem(`neo_save:${USER}:slot1`), null);
  assert.equal((await readSave(USER, 'slot1')).blob.length, 300_000);
  restore();
});

test('Fund 101: an outdated local mirror is never loaded in place of the newer cloud save', async () => {
  const server = new FakeServer();
  const storage = new FakeStorage(200_000);
  // This device's clock runs ten minutes ahead of the server.
  useDevice({ storage, client: new FakeClient(server, USER), clockAheadMs: 10 * 60_000 });
  await writeSave(USER, 'slot1', 'Game', small(1));
  assert.ok(storage.getItem(`neo_save:${USER}:slot1`), 'the first save fits and is mirrored');

  server.tick(60_000);
  // The game grew: the mirror no longer fits, the cloud takes it.
  const restore = quiet();
  const { cloudOk } = await writeSave(USER, 'slot1', 'Game', { ...small(2), blob: 'x'.repeat(300_000) });
  assert.equal(cloudOk, true);

  const loaded = await readSave(USER, 'slot1');
  restore();
  assert.equal(loaded.capital, 2, 'the old mirror (capital 1) must not win over the cloud copy');
});

test('Fund 101: a newer save from another device wins over this device\'s mirror, whatever its clock says', async () => {
  const server = new FakeServer();
  const laptop = { storage: new FakeStorage(), client: new FakeClient(server, USER), clockAheadMs: 30 * 60_000 };
  const phone = { storage: new FakeStorage(), client: new FakeClient(server, USER) };

  useDevice(laptop);
  await writeSave(USER, 'slot1', 'Game', small(1));
  server.tick(5 * 60_000);

  useDevice(phone);
  await readSave(USER, 'slot1');
  await writeSave(USER, 'slot1', 'Game', small(2));
  server.tick(60_000);

  useDevice(laptop);
  const { saves } = await listSaves(USER);
  const cloudTime = Date.parse(server.rows[0].updated_at);
  assert.equal(saves[0].cloudTime, cloudTime, 'the list must carry the cloud copy\'s time stamp');
  assert.equal((await readSave(USER, 'slot1')).capital, 2);
});

test('offline: the save stays in this browser, is listed and loads; it goes up once the server answers', async () => {
  const server = new FakeServer();
  const client = new FakeClient(server, USER);
  useDevice({ storage: new FakeStorage(), client });
  client.offline = true;

  const restore = quiet();
  const { meta, cloudOk } = await writeSave(USER, 'slot1', 'Offline game', small(7));
  assert.equal(cloudOk, false);
  assert.equal(meta.pendingSync, true);

  const listed = await listSaves(USER);
  assert.equal(listed.cloudOk, false);
  assert.deepEqual(listed.saves.map(s => s.id), ['slot1']);
  assert.equal((await readSave(USER, 'slot1')).capital, 7);
  assert.deepEqual(await syncPending(USER), { pushed: 0, conflicts: 0 }, 'nothing goes up while offline');
  restore();

  client.offline = false;
  assert.deepEqual(await syncPending(USER), { pushed: 1, conflicts: 0 });
  assert.equal(JSON.parse(server.rows[0].payload).capital, 7);
  assert.equal(readLocalIndex(USER)[0].pendingSync, false);
});

test('offline with a full browser storage: the save fails loudly instead of pretending', async () => {
  const server = new FakeServer();
  const client = new FakeClient(server, USER);
  useDevice({ storage: new FakeStorage(1000), client });
  client.offline = true;
  const restore = quiet();
  await assert.rejects(() => writeSave(USER, 'slot1', 'Game', { ...small(1), blob: 'x'.repeat(5000) }), /storage is full/);
  restore();
});

test('an expired session counts as offline: kept locally, uploaded after signing in again', async () => {
  const server = new FakeServer();
  const client = new FakeClient(server, USER);
  useDevice({ storage: new FakeStorage(), client });
  client.expired = true;

  const restore = quiet();
  const { cloudOk } = await writeSave(USER, 'slot1', 'Game', small(3));
  restore();
  assert.equal(cloudOk, false);
  assert.equal(server.rows.length, 0);

  client.expired = false;
  assert.deepEqual(await syncPending(USER), { pushed: 1, conflicts: 0 });
});

test('without a valid session the database refuses the write (RLS), and the save is kept locally', async () => {
  const server = new FakeServer();
  // The app still has the user id, but the client only holds the anon key.
  useDevice({ storage: new FakeStorage(), client: new FakeClient(server, null) });
  const restore = quiet();
  const { cloudOk, meta } = await writeSave(USER, 'slot1', 'Game', small(4));
  restore();
  assert.equal(cloudOk, false);
  assert.equal(meta.pendingSync, true);
  assert.equal(server.rows.length, 0);

  // An empty cloud list must not wipe the local entry.
  const { saves } = await listSaves(USER);
  assert.deepEqual(saves.map(s => s.id), ['slot1']);
});

test('not signed in at all (no cloud project or local play): only this browser is used', async () => {
  useDevice({ storage: new FakeStorage(), client: null });
  const { cloudOk } = await writeSave(null, 'slot1', 'Local', small(5));
  assert.equal(cloudOk, false);
  assert.equal((await readSave(null, 'slot1')).capital, 5);
  assert.deepEqual((await listSaves(null)).saves.map(s => s.id), ['slot1']);
});

test('two devices: an offline save over a slot changed elsewhere is kept as a copy, nothing is lost', async () => {
  const server = new FakeServer();
  const laptop = { storage: new FakeStorage(), client: new FakeClient(server, USER) };
  const phone = { storage: new FakeStorage(), client: new FakeClient(server, USER) };

  useDevice(laptop);
  await writeSave(USER, 'slot1', 'Game', small(1));
  server.tick(60_000);

  // The laptop goes offline and plays on.
  laptop.client.offline = true;
  const restore = quiet();
  await writeSave(USER, 'slot1', 'Game', small(10));
  restore();
  server.tick(60_000);

  // Meanwhile the phone plays the same slot online.
  useDevice(phone);
  await readSave(USER, 'slot1');
  await writeSave(USER, 'slot1', 'Game', small(20));
  server.tick(60_000);

  // The laptop is back online.
  laptop.client.offline = false;
  useDevice(laptop);
  assert.deepEqual(await syncPending(USER), { pushed: 0, conflicts: 1 });

  const bySlot = new Map(server.rows.map(r => [r.slot_id, JSON.parse(r.payload).capital]));
  assert.equal(bySlot.get('slot1'), 20, 'the phone\'s newer game stays in the slot');
  const copy = server.rows.find(r => r.slot_id.startsWith('slot1_conflict_'));
  assert.ok(copy, 'the laptop\'s offline game is kept under its own slot');
  assert.equal(JSON.parse(copy.payload).capital, 10);
  assert.match(copy.name, /offline copy/);
  assert.equal((await readSave(USER, 'slot1')).capital, 20, 'the slot itself now loads the phone\'s game');
});

test('Fund 102 (Z8): two devices online at once: the later save goes into a copy, nothing is lost', async () => {
  const server = new FakeServer();
  const laptop = { storage: new FakeStorage(), client: new FakeClient(server, USER) };
  const phone = { storage: new FakeStorage(), client: new FakeClient(server, USER) };
  useDevice(laptop);
  await writeSave(USER, 'slot1', 'Game', small(1));
  server.tick(60_000);
  useDevice(phone);
  await readSave(USER, 'slot1');
  server.tick(60_000);
  useDevice(laptop);
  await writeSave(USER, 'slot1', 'Game', small(10));
  server.tick(60_000);
  useDevice(phone);
  const result = await writeSave(USER, 'slot1', 'Game', small(20));
  assert.equal(result.cloudOk, true);
  assert.deepEqual(result.conflict, { slotId: 'slot1' });
  assert.match(result.meta.id, /^slot1_other_/);
  assert.equal(result.meta.name, 'Game (other device)');

  const bySlot = new Map(server.rows.map(r => [r.slot_id, JSON.parse(r.payload).capital]));
  assert.equal(bySlot.get('slot1'), 10, 'the laptop\'s game stays in the slot');
  assert.equal(bySlot.get(result.meta.id), 20, 'the phone\'s game is kept as a copy');
  assert.equal((await readSave(USER, 'slot1')).capital, 10, 'the slot loads the laptop\'s game on the phone too');
  assert.equal((await readSave(USER, result.meta.id)).capital, 20);

  // Saving again into the copy is no conflict.
  server.tick(60_000);
  const again = await writeSave(USER, result.meta.id, result.meta.name, small(21));
  assert.equal(again.conflict, undefined);
  assert.equal(server.rows.length, 2);
});

test('Z8: the same device saving over and over is never a conflict', async () => {
  const server = new FakeServer();
  useDevice({ storage: new FakeStorage(), client: new FakeClient(server, USER) });
  for (let i = 1; i <= 3; i++) {
    server.tick(60_000);
    const r = await writeSave(USER, 'slot1', 'Game', small(i));
    assert.equal(r.conflict, undefined);
  }
  assert.equal(server.rows.length, 1);
  assert.equal(JSON.parse(server.rows[0].payload).capital, 3);
});

test('Z8: a device that never loaded or listed the slot writes as before (no known cloud time)', async () => {
  const server = new FakeServer();
  useDevice({ storage: new FakeStorage(), client: new FakeClient(server, USER) });
  await writeSave(USER, 'slot1', 'Game', small(1));
  server.tick(60_000);
  useDevice({ storage: new FakeStorage(), client: new FakeClient(server, USER) });
  const r = await writeSave(USER, 'slot1', 'Game', small(2));
  assert.equal(r.conflict, undefined);
  assert.equal(JSON.parse(server.rows[0].payload).capital, 2);
});

test('Z8: slot deleted on another device: the save simply recreates it', async () => {
  const server = new FakeServer();
  const laptop = { storage: new FakeStorage(), client: new FakeClient(server, USER) };
  const phone = { storage: new FakeStorage(), client: new FakeClient(server, USER) };
  useDevice(laptop);
  await writeSave(USER, 'slot1', 'Game', small(1));
  useDevice(phone);
  await deleteSave(USER, 'slot1');
  useDevice(laptop);
  const r = await writeSave(USER, 'slot1', 'Game', small(2));
  assert.equal(r.conflict, undefined);
  assert.equal(server.rows.length, 1);
});

test('Z8: when the copy cannot be uploaded the other device\'s game is not overwritten; the later sync keeps an offline copy', async () => {
  const server = new FakeServer();
  const laptop = { storage: new FakeStorage(), client: new FakeClient(server, USER) };
  const phone = { storage: new FakeStorage(), client: new FakeClient(server, USER) };
  useDevice(laptop);
  await writeSave(USER, 'slot1', 'Game', small(1));
  server.tick(60_000);
  useDevice(phone);
  await readSave(USER, 'slot1');
  server.tick(60_000);
  useDevice(laptop);
  await writeSave(USER, 'slot1', 'Game', small(10));
  server.tick(60_000);

  useDevice(phone);
  // The check works, the write of the copy fails.
  const real = phone.client.from.bind(phone.client);
  (phone.client as any).from = (t: string) => {
    const q: any = real(t);
    const upsert = q.upsert.bind(q);
    q.upsert = () => { q.then = (ok: any) => Promise.resolve({ data: null, error: { message: 'down' } }).then(ok); return q; };
    void upsert;
    return q;
  };
  const restore = quiet();
  const r = await writeSave(USER, 'slot1', 'Game', small(20));
  restore();
  assert.equal(r.cloudOk, false);
  assert.equal(r.meta.pendingSync, true);
  assert.equal(JSON.parse(server.rows[0].payload).capital, 10, 'the laptop\'s game is untouched');

  (phone.client as any).from = real;
  assert.deepEqual(await syncPending(USER), { pushed: 0, conflicts: 1 });
  assert.equal(JSON.parse(server.rows.find(r2 => r2.slot_id === 'slot1')!.payload).capital, 10);
});

test('every request names the signed-in player, and RLS hides other players\' rows', async () => {
  const server = new FakeServer();
  useDevice({ storage: new FakeStorage(), client: new FakeClient(server, OTHER) });
  await writeSave(OTHER, 'theirs', 'Their game', small(99));

  useDevice({ storage: new FakeStorage(), client: new FakeClient(server, USER) });
  server.requests = [];
  await writeSave(USER, 'mine', 'My game', small(1));
  const { saves } = await listSaves(USER);
  assert.deepEqual(saves.map(s => s.id), ['mine']);
  assert.equal(await readSave(USER, 'theirs'), null);
  await deleteSave(USER, 'theirs');
  assert.ok(server.rows.some(r => r.slot_id === 'theirs'), 'a foreign row cannot be deleted');

  for (const r of server.requests) {
    if (r.op === 'upsert') assert.equal(r.row?.user_id, USER);
    else assert.equal(r.filters.user_id, USER, `${r.op} must filter by user_id`);
  }

  // Even a crafted request for someone else's id is refused by the policy.
  const restore = quiet();
  const forged = await writeSave(OTHER, 'theirs', 'Overwritten', small(0));
  restore();
  assert.equal(forged.cloudOk, false);
  assert.equal(JSON.parse(server.rows.find(r => r.slot_id === 'theirs')!.payload).capital, 99);
});

test('a save of an older version comes back from the cloud and is refused by loadSave (E75)', async () => {
  const server = new FakeServer();
  useDevice({ storage: new FakeStorage(), client: new FakeClient(server, USER) });
  await writeSave(USER, 'old', 'Old game', { ...small(1), saveVersion: SAVE_VERSION - 1 });
  const raw = await readSave(USER, 'old');
  assert.throws(() => loadSave(raw), (e: unknown) => e instanceof OutdatedSaveError);
  // App.tsx then deletes the slot, here and in the cloud.
  assert.equal(await deleteSave(USER, 'old'), true);
  assert.equal(server.rows.length, 0);
});

test('a failed cloud delete is reported, and the slot comes back with the next list', async () => {
  const server = new FakeServer();
  const client = new FakeClient(server, USER);
  useDevice({ storage: new FakeStorage(), client });
  await writeSave(USER, 'slot1', 'Game', small(1));
  client.offline = true;
  const restore = quiet();
  assert.equal(await deleteSave(USER, 'slot1'), false);
  restore();
  client.offline = false;
  assert.deepEqual((await listSaves(USER)).saves.map(s => s.id), ['slot1']);
});
