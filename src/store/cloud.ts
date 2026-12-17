// Cloud tables: every sidebar page is saved to its own Supabase table, one row per item,
// so the data can be read and edited in the Supabase Table Editor.
// The SQL that creates these tables is in supabase/schema.sql.
//
// Loading reads all tables and builds the app's data. Saving compares the data with what
// was last saved and only sends the rows that changed (plus deletes for removed items).
import { get, set } from 'idb-keyval';
import { supabase } from '../lib/supabase';
import type { UserData } from './types';

type Kind = 'text' | 'int' | 'bool' | 'array';
interface Col { key: string; col: string; kind: Kind; keepNull?: boolean }
interface Table { table: string; key: keyof UserData; cols: Col[]; optional?: boolean } // optional: made by schema-ai.sql, may not exist yet

const c = (key: string, col = key, kind: Kind = 'text', keepNull = false): Col => ({ key, col, kind, keepNull });

// Which page each table belongs to, and how its fields map to columns
export const TABLES: Table[] = [
  // Focus
  { table: 'focus_sessions', key: 'sessions', cols: [c('date'), c('start'), c('durationSec', 'duration_sec', 'int'), c('mode'), c('label')] },
  // To-do
  { table: 'todos', key: 'todos', cols: [c('title'), c('category'), c('slot'), c('date'), c('done', 'done', 'bool'), c('source'), c('eventId', 'event_id'), c('createdAt', 'created_at')] },
  { table: 'bucket_list', key: 'bucket', cols: [c('title'), c('done', 'done', 'bool'), c('createdAt', 'created_at')] },
  // Calendar
  { table: 'calendar_events', key: 'events', cols: [c('title'), c('date'), c('time'), c('category'), c('done', 'done', 'bool'), c('note'), c('createdAt', 'created_at')] },
  // Habits
  { table: 'habits', key: 'habits', cols: [c('month'), c('name'), c('kind'), c('targetMinutes', 'target_minutes', 'int'), c('checks', 'checks', 'array')] },
  // Rewards
  { table: 'rewards', key: 'rewards', cols: [c('name'), c('price', 'price', 'int'), c('createdAt', 'created_at')] },
  { table: 'reward_redemptions', key: 'redemptions', cols: [c('rewardId', 'reward_id'), c('name'), c('price', 'price', 'int'), c('at', 'redeemed_at')] },
  // Vision board
  { table: 'vision_blocks', key: 'vision', cols: [c('type', 'block_type'), c('text', 'body'), c('imageId', 'image_id'), c('width')] },
  // Countdowns
  { table: 'countdowns', key: 'countdowns', cols: [c('title'), c('deadline'), c('createdAt', 'created_at'), c('note')] },
  // Letters
  { table: 'letters', key: 'letters', cols: [c('title'), c('body'), c('writtenAt', 'written_at'), c('openAt', 'open_at', 'text', true)] },
  // Notes
  { table: 'notes', key: 'notes', cols: [c('title'), c('body'), c('createdAt', 'created_at'), c('updatedAt', 'updated_at'), c('archived', 'archived', 'bool')] },
  // Dashboard: the photo of the day (photos is a day -> image map, stored as one row per day)
  { table: 'daily_photos', key: 'photos', cols: [c('imageId', 'image_id')] },
  // Projects (from supabase/schema-ai.sql)
  { table: 'projects', key: 'projects', cols: [c('name'), c('deadline'), c('note'), c('createdAt', 'created_at')], optional: true },
  { table: 'project_tasks', key: 'projectTasks', cols: [c('projectId', 'project_id'), c('title'), c('importance'), c('minutes', 'minutes', 'int'), c('deadline', 'deadline', 'text', true), c('suggested', 'suggested', 'text', true), c('done', 'done', 'bool'), c('eventId', 'event_id'), c('createdAt', 'created_at')], optional: true },
  // Daily plan and Collection (from supabase/schema-v3.sql)
  { table: 'daily_logs', key: 'dailyLogs', cols: [c('date'), c('time'), c('text', 'body'), c('createdAt', 'created_at')], optional: true },
  { table: 'collection_items', key: 'collection', cols: [c('kind'), c('title'), c('note'), c('imageId', 'image_id'), c('date'), c('done', 'done', 'bool'), c('doneAt', 'done_at'), c('createdAt', 'created_at')], optional: true },
];
const missing = new Set<string>(); // optional tables that are not in the database (yet)
const isMissing = (e: { code?: string; message?: string }) =>
  // only a table that is really not there (a missing column or any other error must not count)
  e.code === '42P01' || e.code === 'PGRST205' || /could not find the table/i.test(e.message ?? '');
// Everything that is not a list (Focus timer, focus goal, Rewards settings, Settings page look) goes in one row
const SETTINGS = 'user_settings';

type Row = Record<string, unknown>;
type Saved = { tables: Record<string, Record<string, string>>; settings: string | null };

const listOf = (t: Table, d: UserData): Row[] =>
  t.key === 'photos'
    ? Object.entries(d.photos).map(([day, imageId]) => ({ id: day, imageId }))
    : (d[t.key] as unknown as Row[]);

function toRow(t: Table, item: Row, i: number, userId: string): Row {
  const r: Row = { user_id: userId, id: String(item.id), position: i };
  for (const col of t.cols) {
    const v = item[col.key];
    r[col.col] = v === undefined ? null : v;
  }
  return r;
}

function fromRow(t: Table, r: Row): Row {
  const o: Row = { id: r.id };
  for (const col of t.cols) {
    const v = r[col.col];
    if (v === null || v === undefined) { if (col.keepNull) o[col.key] = null; else if (col.kind === 'array') o[col.key] = []; continue; }
    o[col.key] = v;
  }
  return o;
}

const settingsOf = (d: UserData, userId: string) => ({
  user_id: userId,
  timer: d.timer,
  default_focus_minutes: d.defaultFocusMinutes,
  reward_settings: d.rewardSettings,
  prefs: d.prefs ?? {},
});

const savedKey = (userId: string) => `minxag-saved:${userId}`;

// ---- The sign-in every request uses ----
// When the sign-in has run out and cannot be renewed (a long time without a save, a computer that
// slept, a connection that came back late), supabase-js quietly sends the next requests with the
// public key instead. The database then does not fail: it answers "no rows" to every read and
// deletes nothing, as if the account were empty. A load would take that for the cloud copy and
// replace the data on screen with it. So every load and save first gets the account's own token
// and sends it with each of its requests: an expired one fails with an error, and is tried again.
export class SignInError extends Error {
  code = 'NO_SESSION';
  constructor() { super('Your sign-in has run out. Renewing it and trying again.'); }
}
export async function sessionToken(userId: string): Promise<string> {
  const ok = (s: { user: { id: string }; expires_at?: number } | null | undefined) =>
    !!s && s.user.id === userId && (!s.expires_at || s.expires_at * 1000 > Date.now() + 10_000);
  let { data: { session } } = await supabase!.auth.getSession();
  if (!ok(session)) {
    try { session = (await supabase!.auth.refreshSession()).data.session; } catch { session = null; }
  }
  if (!session || !ok(session)) throw new SignInError();
  return session.access_token;
}
type WithHeader = { setHeader(name: string, value: string): unknown };
/** Send this request as the signed-in account (never with the public key). */
const as = <T extends WithHeader>(q: T, token: string): T => (q.setHeader('Authorization', `Bearer ${token}`), q);
const rowJson = (r: Row) => JSON.stringify(r);

async function selectAll(table: string, userId: string, token: string): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await as(supabase!.from(table).select('*').eq('user_id', userId).order('position').range(from, from + 999), token);
    if (error) throw error;
    out.push(...(data as Row[]));
    if (!data || data.length < 1000) return out;
  }
}

export type Loaded = { data: UserData; saved: Saved };

/** Remember what the cloud holds, after the app has taken over the loaded data. Saves compare
 *  against this, so it must only change together with the data on screen: otherwise items
 *  added on another device would look deleted here, and the next save would delete them. */
export const commitLoaded = (userId: string, saved: Saved) => set(savedKey(userId), saved);

// the database keeps object keys in its own order, so compare settings by content
const sorted = (v: unknown): unknown => Array.isArray(v) ? v.map(sorted)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted((v as Record<string, unknown>)[k])])) : v;
const sameSettings = (a: string | null, b: string | null) => a === b || (!!a && !!b && JSON.stringify(sorted(JSON.parse(a))) === JSON.stringify(sorted(JSON.parse(b))));

/** True when the cloud holds something other than what this device last loaded or saved. */
export async function cloudChanged(userId: string, loaded: Saved): Promise<boolean> {
  const mine = await get<Saved>(savedKey(userId));
  if (!mine || !sameSettings(mine.settings, loaded.settings)) return true;
  for (const [table, rows] of Object.entries(loaded.tables)) {
    const have = mine.tables[table] ?? {};
    const ids = Object.keys(rows);
    if (ids.length !== Object.keys(have).length || ids.some((id) => have[id] !== rows[id])) return true;
  }
  return false;
}

/** Read the account from the tables. Returns null when the account has nothing in them yet.
 *  `local` (this browser's copy) fills in optional tables that do not exist in the database yet.
 *  Call commitLoaded with the result once the data is used. */
export async function loadFromTables(userId: string, base: UserData, local?: Partial<UserData>): Promise<Loaded | null> {
  const token = await sessionToken(userId);
  const results = await Promise.all(TABLES.map((t) => selectAll(t.table, userId, token).then((rows) => { missing.delete(t.table); return rows; }, (e) => {
    if (t.optional && isMissing(e)) { missing.add(t.table); return null; }
    throw e;
  })));
  const { data: s, error } = await as(supabase!.from(SETTINGS).select('*').eq('user_id', userId).maybeSingle(), token);
  if (error) throw error;
  if (!s && results.every((r) => !r || r.length === 0)) return null;
  const d: UserData = { ...base };
  const saved: Saved = { tables: {}, settings: null };
  TABLES.forEach((t, i) => {
    const rows = results[i];
    if (!rows) { (d as unknown as Record<string, unknown>)[t.key] = local?.[t.key] ?? base[t.key]; return; }
    const items = rows.map((r) => fromRow(t, r));
    if (t.key === 'photos') d.photos = Object.fromEntries(items.map((x) => [x.id as string, x.imageId as string]));
    else (d as unknown as Record<string, unknown>)[t.key] = items;
    saved.tables[t.table] = Object.fromEntries(listOf(t, d).map((it, k) => [String(it.id), rowJson(toRow(t, it, k, userId))]));
  });
  if (s) {
    if (s.timer) d.timer = { ...base.timer, ...s.timer };
    if (typeof s.default_focus_minutes === 'number') d.defaultFocusMinutes = s.default_focus_minutes;
    if (s.reward_settings) d.rewardSettings = { ...base.rewardSettings, ...s.reward_settings };
    d.prefs = s.prefs ?? {};
    saved.settings = JSON.stringify(settingsOf(d, userId));
  }
  return { data: d, saved };
}

// ---- Settings from two devices ----
// Settings (timer, focus goal, reward rules, and prefs: look, drafts, to-do details, note
// pictures) are one row. Instead of the last device overwriting it, each value this device
// did not change since it last loaded keeps what the cloud has now.
type SettingsRow = ReturnType<typeof settingsOf>;
const MAP_PREFS = new Set(['todoDetails', 'noteImages', 'drafts', 'bucketCategory']); // merged entry by entry
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const pick = (base: unknown, local: unknown, remote: unknown) => (same(local, base) ? remote : local);
function mergeMaps(base: Record<string, unknown> = {}, local: Record<string, unknown> = {}, remote: Record<string, unknown> = {}) {
  const out: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote), ...Object.keys(base)])) {
    const v = pick(base[k], local[k], remote[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
function mergeSettings(base: SettingsRow, local: SettingsRow, remote: Partial<SettingsRow>): SettingsRow {
  const bp = (base.prefs ?? {}) as Record<string, unknown>;
  const lp = (local.prefs ?? {}) as Record<string, unknown>;
  const rp = (remote.prefs ?? {}) as Record<string, unknown>;
  const prefs: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(lp), ...Object.keys(rp), ...Object.keys(bp)])) {
    const v = MAP_PREFS.has(k)
      ? mergeMaps(bp[k] as Record<string, unknown>, lp[k] as Record<string, unknown>, rp[k] as Record<string, unknown>)
      : pick(bp[k], lp[k], rp[k]);
    if (v !== undefined) prefs[k] = v;
  }
  return {
    user_id: local.user_id,
    timer: (pick(base.timer, local.timer, remote.timer) ?? local.timer) as SettingsRow['timer'],
    default_focus_minutes: (pick(base.default_focus_minutes, local.default_focus_minutes, remote.default_focus_minutes) ?? local.default_focus_minutes) as number,
    reward_settings: (pick(base.reward_settings, local.reward_settings, remote.reward_settings) ?? local.reward_settings) as SettingsRow['reward_settings'],
    prefs,
  };
}

/** Send what changed since the last save. Throws on failure so the caller keeps the change marked as unsaved.
 *  Returns settings to take over when another device changed some of them in the meantime. */
export async function saveToTables(userId: string, d: UserData): Promise<Partial<UserData> | null> {
  const token = await sessionToken(userId);
  let saved = await get<Saved>(savedKey(userId));
  if (!saved) {
    // First save from this device: find out which rows exist so removed items can be deleted
    saved = { tables: {}, settings: null };
    for (const t of TABLES) {
      if (missing.has(t.table)) continue;
      const { data, error } = await as(supabase!.from(t.table).select('id').eq('user_id', userId), token);
      if (error) { if (t.optional && isMissing(error)) { missing.add(t.table); continue; } throw error; }
      saved.tables[t.table] = Object.fromEntries((data ?? []).map((r) => [String(r.id), '']));
    }
  }
  const next: Saved = { tables: {}, settings: saved.settings };
  for (const t of TABLES) {
    if (missing.has(t.table)) continue;
    const before = saved.tables[t.table] ?? {};
    const now: Record<string, string> = {};
    const changed: Row[] = [];
    listOf(t, d).forEach((item, i) => {
      const r = toRow(t, item, i, userId);
      const j = rowJson(r);
      now[r.id as string] = j;
      if (before[r.id as string] !== j) changed.push(r);
    });
    const removed = Object.keys(before).filter((id) => !(id in now));
    if (changed.length) {
      for (let k = 0; k < changed.length; k += 500) {
        const { error } = await as(supabase!.from(t.table).upsert(changed.slice(k, k + 500)), token);
        if (error) { if (t.optional && isMissing(error)) { missing.add(t.table); break; } throw error; }
      }
    }
    if (removed.length) {
      for (let k = 0; k < removed.length; k += 200) {
        const { error } = await as(supabase!.from(t.table).delete().eq('user_id', userId).in('id', removed.slice(k, k + 200)), token);
        if (error) throw error;
      }
    }
    next.tables[t.table] = now;
  }
  const s = settingsOf(d, userId);
  const sj = JSON.stringify(s);
  let takeOver: Partial<UserData> | null = null;
  if (sj !== saved.settings) {
    let row = s;
    if (saved.settings) {
      const { data: remote, error: readError } = await as(supabase!.from(SETTINGS).select('timer, default_focus_minutes, reward_settings, prefs').eq('user_id', userId).maybeSingle(), token);
      if (readError) throw readError;
      if (remote) row = mergeSettings(JSON.parse(saved.settings) as SettingsRow, s, remote as Partial<SettingsRow>);
    }
    const { error } = await as(supabase!.from(SETTINGS).upsert({ ...row, updated_at: new Date().toISOString() }), token);
    if (error) throw error;
    next.settings = JSON.stringify(row);
    if (next.settings !== sj) takeOver = { timer: row.timer, defaultFocusMinutes: row.default_focus_minutes, rewardSettings: row.reward_settings, prefs: row.prefs };
  }
  await set(savedKey(userId), next);
  return takeOver;
}

/** Delete everything the account has in the tables. */
export async function deleteFromTables(userId: string) {
  const token = await sessionToken(userId);
  for (const t of TABLES) if (!missing.has(t.table)) await as(supabase!.from(t.table).delete().eq('user_id', userId), token);
  await as(supabase!.from(SETTINGS).delete().eq('user_id', userId), token);
  await set(savedKey(userId), { tables: {}, settings: null });
}
