import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { dropPayload, fetchPayload, storePayload } from './localPayloads';

/**
 * Savegame storage with a cloud primary and a local fallback.
 *
 * Every write goes to this browser first, so a save never depends on the network
 * succeeding. It is then pushed to Supabase; if that fails the slot is flagged
 * and retried the next time a connection works. Reads prefer whichever copy is
 * newer, so picking the game up on another device gets the latest state.
 *
 * Local keys are scoped by user id. Two accounts sharing one browser therefore
 * keep separate save lists instead of overwriting each other — which the old
 * flat `neo_saves_index` key did not do.
 */

export interface SaveMetadata {
  id: string;
  name: string;
  timestamp: number;
  /** Written locally but not yet accepted by the server. */
  pendingSync?: boolean;
  /**
   * The server's own time stamp of the cloud copy this slot was last in step
   * with. A save made offline is in conflict when the cloud copy has changed
   * since then. Comparing against `timestamp`, which is this device's clock,
   * called a conflict whenever that clock ran behind the server's.
   */
  cloudTime?: number;
}

export type SaveScope = string | null;

const LEGACY_INDEX_KEY = 'neo_saves_index';
const LEGACY_PAYLOAD_PREFIX = 'amneoSave_';

const scopeKey = (scope: SaveScope) => scope || 'local';
const indexKey = (scope: SaveScope) => `neo_saves_index:${scopeKey(scope)}`;
const payloadKey = (scope: SaveScope, slotId: string) => `neo_save:${scopeKey(scope)}:${slotId}`;

// --- local storage helpers -------------------------------------------------
// Storage can be unavailable or full; none of that may take the game down.

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch (e) {
    console.warn(`[saves] could not read ${key}`, e);
    return fallback;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn(`[saves] could not write ${key}`, e);
    return false;
  }
}

export function readLocalIndex(scope: SaveScope): SaveMetadata[] {
  const list = readJson<SaveMetadata[]>(indexKey(scope), []);
  return Array.isArray(list) ? list : [];
}

function writeLocalIndex(scope: SaveScope, list: SaveMetadata[]) {
  writeJson(indexKey(scope), list);
}

function upsertLocalMeta(scope: SaveScope, meta: SaveMetadata) {
  const list = readLocalIndex(scope).filter(s => s.id !== meta.id);
  list.push(meta);
  writeLocalIndex(scope, list);
}

/** The cloud time stamp the slot was last in step with, if it ever was. */
function knownCloudTime(scope: SaveScope, slotId: string): number | undefined {
  return readLocalIndex(scope).find(s => s.id === slotId)?.cloudTime;
}

/** A pending save's entry: it keeps the cloud time stamp it was based on. */
function pendingMeta(scope: SaveScope, slotId: string, name: string, timestamp: number): SaveMetadata {
  const cloudTime = knownCloudTime(scope, slotId);
  return { id: slotId, name, timestamp, pendingSync: true, ...(cloudTime !== undefined ? { cloudTime } : {}) };
}

/** Milliseconds of the `updated_at` a write returned, or undefined when it returned none. */
function serverTime(row: { updated_at?: string } | null | undefined): number | undefined {
  const time = row?.updated_at ? new Date(row.updated_at).getTime() : NaN;
  return Number.isFinite(time) ? time : undefined;
}

// --- cloud helpers ---------------------------------------------------------

let cloudClient: SupabaseClient | null = supabase;

/**
 * Tests only: puts a stand-in for the Supabase client in place (null = no cloud
 * project). The game itself always uses the client from supabase.ts.
 */
export function setSaveClientForTests(client: SupabaseClient | null): void {
  cloudClient = client;
}

/** True when a signed-in session can actually reach the database. */
function cloudFor(scope: SaveScope) {
  return cloudClient && scope ? cloudClient : null;
}

function toMeta(row: { slot_id: string; name: string; updated_at: string }): SaveMetadata {
  const time = new Date(row.updated_at).getTime();
  return { id: row.slot_id, name: row.name, timestamp: time, cloudTime: time };
}

// --- public API ------------------------------------------------------------

/**
 * The save list for a player: cloud and local merged, newest copy of each slot
 * winning. Falls back to the local list alone if the server cannot be reached.
 */
export async function listSaves(scope: SaveScope): Promise<{ saves: SaveMetadata[]; cloudOk: boolean }> {
  const local = readLocalIndex(scope);
  const client = cloudFor(scope);
  if (!client) return { saves: sortNewestFirst(local), cloudOk: false };

  const { data, error } = await client
    .from('saves')
    .select('slot_id, name, updated_at')
    .eq('user_id', scope)
    .order('updated_at', { ascending: false });

  if (error || !data) {
    console.warn('[saves] cloud list failed, using local copies', error);
    return { saves: sortNewestFirst(local), cloudOk: false };
  }

  const merged = new Map<string, SaveMetadata>();
  for (const row of data) {
    const meta = toMeta(row);
    merged.set(meta.id, meta);
  }
  for (const meta of local) {
    const existing = merged.get(meta.id);
    // A local entry only wins if it was never uploaded. One the cloud accepted
    // is followed by the cloud's entry: comparing `timestamp` (this device's
    // clock) with `updated_at` (the server's) let a device whose clock ran
    // ahead keep an old entry, with an old `cloudTime`, over a newer save made
    // on another device. A slot missing from the cloud list stays: an empty
    // answer is not proof that it was deleted.
    if (!existing || meta.pendingSync) {
      merged.set(meta.id, meta);
    }
  }

  const list = sortNewestFirst([...merged.values()]);
  writeLocalIndex(scope, list);
  return { saves: list, cloudOk: true };
}

function sortNewestFirst(list: SaveMetadata[]): SaveMetadata[] {
  return [...list].sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Reads one savegame. The cloud copy wins, except over a local save that has
 * not been uploaded yet: that one is the player's newest work.
 */
export async function readSave(scope: SaveScope, slotId: string): Promise<any | null> {
  const localMeta = readLocalIndex(scope).find(s => s.id === slotId);
  const localPayload = await fetchPayload(payloadKey(scope, slotId));

  const client = cloudFor(scope);
  if (!client) return localPayload;

  const { data, error } = await client
    .from('saves')
    .select('payload, name, updated_at')
    .eq('user_id', scope)
    .eq('slot_id', slotId)
    .maybeSingle();

  if (error || !data) {
    if (error) console.warn('[saves] cloud read failed, using local copy', error);
    return localPayload;
  }

  // Loading a slot puts this device in step with the cloud copy it just read:
  // the next save is compared against exactly this time stamp (Fund 102).
  if (!(localPayload && localMeta?.pendingSync)) {
    const loadedTime = serverTime(data);
    if (loadedTime !== undefined) {
      upsertLocalMeta(scope, localMeta
        ? { ...localMeta, cloudTime: loadedTime }
        : { id: slotId, name: data.name, timestamp: loadedTime, cloudTime: loadedTime });
    }
  }

  // This used to return the local copy whenever its `timestamp` (this
  // device's clock) was later than the cloud's `updated_at` (the server's
  // clock). A device whose clock ran ahead then loaded an outdated local copy
  // over the newer cloud save, from another device or from a save whose local
  // mirror did not fit into the browser storage.
  if (localPayload && localMeta?.pendingSync) {
    return localPayload;
  }

  // Keep the local mirror in step so the next offline start has the right state.
  // One that does not fit any more is removed rather than left outdated.
  if (!(await storePayload(payloadKey(scope, slotId), data.payload))) await dropPayload(payloadKey(scope, slotId));
  return data.payload;
}

export interface WriteResult {
  /** The entry that now holds this save: the slot itself, or the copy after a conflict. */
  meta: SaveMetadata;
  cloudOk: boolean;
  /**
   * Set when another device had changed the slot in the cloud since this device
   * last loaded or saved it. The save went into a copy of its own (`meta`), and
   * the slot keeps the other device's game. The caller should carry on in the copy.
   */
  conflict?: { slotId: string };
}

/** What the player is told when a save reached neither this browser nor the cloud. */
const NOT_STORED_MESSAGE = 'the browser storage is full or blocked, and the game could not be stored';

/**
 * Writes locally first, then to the cloud. Throws only when the save ended up
 * nowhere: reporting success then would let the player carry on with a game
 * that is not stored.
 */
export async function writeSave(
  scope: SaveScope,
  slotId: string,
  name: string,
  payload: unknown
): Promise<WriteResult> {
  const timestamp = Date.now();
  const storedLocally = await storePayload(payloadKey(scope, slotId), payload);

  const client = cloudFor(scope);
  if (!client) {
    if (!storedLocally) throw new Error(NOT_STORED_MESSAGE);
    const meta: SaveMetadata = scope ? pendingMeta(scope, slotId, name, timestamp) : { id: slotId, name, timestamp, pendingSync: false };
    upsertLocalMeta(scope, meta);
    return { meta, cloudOk: false };
  }

  // Fund 102: a device that knows the cloud time of this slot checks that it is
  // still the same. If another device saved in between, this save must not
  // replace that game: it goes into a copy of its own. (Check, then write: two
  // saves within the same instant could still pass; the window is a few ms.)
  const known = knownCloudTime(scope, slotId);
  if (known !== undefined) {
    const { data: remote, error: checkError } = await client
      .from('saves')
      .select('updated_at')
      .eq('user_id', scope)
      .eq('slot_id', slotId)
      .maybeSingle();
    const remoteTime = serverTime(remote);
    if (!checkError && remoteTime !== undefined && remoteTime !== known) {
      const copyId = `${slotId}_other_${timestamp}`;
      const copyName = `${name} (other device)`;
      const { data: copy, error: copyError } = await client
        .from('saves')
        .upsert(
          { user_id: scope, slot_id: copyId, name: copyName, payload, updated_at: new Date(timestamp).toISOString() },
          { onConflict: 'user_id,slot_id' }
        )
        .select('updated_at')
        .maybeSingle();
      if (!copyError) {
        const meta: SaveMetadata = { id: copyId, name: copyName, timestamp, cloudTime: serverTime(copy) ?? timestamp };
        if (!storedLocally || !(await storePayload(payloadKey(scope, copyId), payload))) {
          await dropPayload(payloadKey(scope, copyId));
        }
        // The slot itself holds the other device's game now; the mirror written
        // above was this device's, so it goes.
        await dropPayload(payloadKey(scope, slotId));
        upsertLocalMeta(scope, meta);
        const slotMeta = readLocalIndex(scope).find(s => s.id === slotId);
        if (slotMeta) upsertLocalMeta(scope, { ...slotMeta, pendingSync: false, cloudTime: remoteTime, timestamp: remoteTime });
        return { meta, cloudOk: true, conflict: { slotId } };
      }
      // Never fall back to the plain write: it would replace the other device's game.
      // The save stays pending; its old cloud time makes the later sync keep it as a copy.
      console.warn('[saves] could not keep the copy for another device', copyError);
      if (!storedLocally) throw new Error(NOT_STORED_MESSAGE);
      const meta = pendingMeta(scope, slotId, name, timestamp);
      upsertLocalMeta(scope, meta);
      return { meta, cloudOk: false };
    }
  }

  const { data: stored, error } = await client
    .from('saves')
    .upsert(
      { user_id: scope, slot_id: slotId, name, payload, updated_at: new Date(timestamp).toISOString() },
      { onConflict: 'user_id,slot_id' }
    )
    .select('updated_at')
    .maybeSingle();

  if (error) {
    if (!storedLocally) throw new Error(NOT_STORED_MESSAGE);
    console.warn('[saves] cloud write failed, kept a local copy', error);
    const meta = pendingMeta(scope, slotId, name, timestamp);
    upsertLocalMeta(scope, meta);
    return { meta, cloudOk: false };
  }

  const meta: SaveMetadata = { id: slotId, name, timestamp, cloudTime: serverTime(stored) ?? timestamp };
  upsertLocalMeta(scope, meta);
  if (!storedLocally) {
    // The cloud copy is safe even though the browser refused the mirror. The
    // mirror of an earlier save of this slot is now outdated: it goes, so
    // that nothing can load it in place of the cloud copy.
    await dropPayload(payloadKey(scope, slotId));
    console.warn('[saves] local mirror could not be written (storage full?)');
  }
  return { meta, cloudOk: true };
}

/**
 * Deletes a savegame here and in the cloud. Returns false when the cloud copy
 * could not be deleted: it then comes back with the next list, and the caller
 * should say so.
 */
export async function deleteSave(scope: SaveScope, slotId: string): Promise<boolean> {
  await dropPayload(payloadKey(scope, slotId));
  writeLocalIndex(scope, readLocalIndex(scope).filter(s => s.id !== slotId));

  const client = cloudFor(scope);
  if (!client) return true;

  const { error } = await client.from('saves').delete().eq('user_id', scope).eq('slot_id', slotId);
  if (error) {
    console.warn('[saves] cloud delete failed', error);
    return false;
  }
  return true;
}

export interface SyncResult {
  /** Slots uploaded as they were. */
  pushed: number;
  /**
   * Slots that another device had saved more recently while this one was
   * offline. The offline copy was uploaded under its own slot instead.
   */
  conflicts: number;
}

/**
 * Uploads anything that was written while the server was unreachable.
 *
 * An offline save used to be pushed unconditionally, so a stale copy from a
 * laptop that had been offline overwrote the newer game played on another
 * device in the meantime. Now the cloud copy is checked first; when it is
 * newer, both are kept and the offline one gets a slot of its own.
 */
export async function syncPending(scope: SaveScope): Promise<SyncResult> {
  const result: SyncResult = { pushed: 0, conflicts: 0 };
  const client = cloudFor(scope);
  if (!client) return result;

  const pending = readLocalIndex(scope).filter(s => s.pendingSync);

  for (const meta of pending) {
    const payload = await fetchPayload(payloadKey(scope, meta.id));
    if (!payload) continue;

    const { data: remote, error: readError } = await client
      .from('saves')
      .select('updated_at')
      .eq('user_id', scope)
      .eq('slot_id', meta.id)
      .maybeSingle();

    if (readError) {
      console.warn('[saves] could not check the cloud copy of', meta.id, readError);
      continue;
    }

    // A conflict is a cloud copy that changed after the one this save was
    // based on. Both stamps are the server's, so the device clock plays no
    // part. Entries from before `cloudTime` existed fall back to comparing
    // against the device's own time, as this always did.
    if (remote && new Date(remote.updated_at).getTime() > (meta.cloudTime ?? meta.timestamp)) {
      const conflictId = `${meta.id}_conflict_${meta.timestamp}`;
      const conflictName = `${meta.name} (offline copy)`;
      const { error: conflictError } = await client
        .from('saves')
        .upsert(
          { user_id: scope, slot_id: conflictId, name: conflictName, payload, updated_at: new Date(meta.timestamp).toISOString() },
          { onConflict: 'user_id,slot_id' }
        );
      if (conflictError) {
        console.warn('[saves] could not keep the offline copy of', meta.id, conflictError);
        continue;
      }
      await storePayload(payloadKey(scope, conflictId), payload);
      upsertLocalMeta(scope, { id: conflictId, name: conflictName, timestamp: meta.timestamp });
      // The original slot now follows the newer cloud copy again.
      await dropPayload(payloadKey(scope, meta.id));
      upsertLocalMeta(scope, { ...meta, pendingSync: false, cloudTime: new Date(remote.updated_at).getTime() });
      result.conflicts++;
      continue;
    }

    const { data: stored, error } = await client
      .from('saves')
      .upsert(
        {
          user_id: scope,
          slot_id: meta.id,
          name: meta.name,
          payload,
          updated_at: new Date(meta.timestamp).toISOString(),
        },
        { onConflict: 'user_id,slot_id' }
      )
      .select('updated_at')
      .maybeSingle();

    if (error) {
      console.warn('[saves] retry failed for', meta.id, error);
      continue;
    }
    upsertLocalMeta(scope, { ...meta, pendingSync: false, cloudTime: serverTime(stored) ?? meta.timestamp });
    result.pushed++;
  }

  return result;
}

/**
 * Savegames from before accounts existed lived under flat, unscoped keys.
 * This copies them into the signed-in player's scope once, then leaves the old
 * keys alone so nothing is destroyed if the import is not what they wanted.
 */
export function findLegacyLocalSaves(): SaveMetadata[] {
  const list = readJson<SaveMetadata[]>(LEGACY_INDEX_KEY, []);
  if (!Array.isArray(list)) return [];
  return list.filter(s => s && typeof s.id === 'string');
}

export async function importLegacyLocalSaves(scope: SaveScope): Promise<number> {
  const legacy = findLegacyLocalSaves();
  if (legacy.length === 0) return 0;

  const existing = new Set(readLocalIndex(scope).map(s => s.id));
  let imported = 0;

  for (const meta of legacy) {
    if (existing.has(meta.id)) continue;
    const payload = readJson<any | null>(`${LEGACY_PAYLOAD_PREFIX}${meta.id}`, null);
    if (!payload) continue;
    try {
      await writeSave(scope, meta.id, meta.name || 'Imported save', payload);
      imported++;
    } catch (e) {
      // Nowhere to put it; the old key is left alone, so nothing is lost.
      console.warn(`[saves] could not import ${meta.id}`, e);
    }
  }

  return imported;
}
