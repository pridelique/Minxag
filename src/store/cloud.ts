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
const rowJson = (r: Row) => JSON.stringify(r);

async function selectAll(table: string, userId: string): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase!.from(table).select('*').eq('user_id', userId).order('position').range(from, from + 999);
    if (error) throw error;
    out.push(...(data as Row[]));
    if (!data || data.length < 1000) return out;
  }
}

/** Read the account from the tables. Returns null when the account has nothing in them yet.
 *  `local` (this browser's copy) fills in optional tables that do not exist in the database yet. */
export async function loadFromTables(userId: string, base: UserData, local?: Partial<UserData>): Promise<UserData | null> {
  const results = await Promise.all(TABLES.map((t) => selectAll(t.table, userId).then((rows) => { missing.delete(t.table); return rows; }, (e) => {
    if (t.optional && isMissing(e)) { missing.add(t.table); return null; }
    throw e;
  })));
  const { data: s, error } = await supabase!.from(SETTINGS).select('*').eq('user_id', userId).maybeSingle();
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
  await set(savedKey(userId), saved);
  return d;
}

/** Send what changed since the last save. Throws on failure so the caller keeps the change marked as unsaved. */
export async function saveToTables(userId: string, d: UserData) {
  let saved = await get<Saved>(savedKey(userId));
  if (!saved) {
    // First save from this device: find out which rows exist so removed items can be deleted
    saved = { tables: {}, settings: null };
    for (const t of TABLES) {
      if (missing.has(t.table)) continue;
      const { data, error } = await supabase!.from(t.table).select('id').eq('user_id', userId);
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
        const { error } = await supabase!.from(t.table).upsert(changed.slice(k, k + 500));
        if (error) { if (t.optional && isMissing(error)) { missing.add(t.table); break; } throw error; }
      }
    }
    if (removed.length) {
      for (let k = 0; k < removed.length; k += 200) {
        const { error } = await supabase!.from(t.table).delete().eq('user_id', userId).in('id', removed.slice(k, k + 200));
        if (error) throw error;
      }
    }
    next.tables[t.table] = now;
  }
  const s = settingsOf(d, userId);
  const sj = JSON.stringify(s);
  if (sj !== saved.settings) {
    const { error } = await supabase!.from(SETTINGS).upsert({ ...s, updated_at: new Date().toISOString() });
    if (error) throw error;
    next.settings = sj;
  }
  await set(savedKey(userId), next);
}

/** Delete everything the account has in the tables. */
export async function deleteFromTables(userId: string) {
  for (const t of TABLES) if (!missing.has(t.table)) await supabase!.from(t.table).delete().eq('user_id', userId);
  await supabase!.from(SETTINGS).delete().eq('user_id', userId);
  await set(savedKey(userId), { tables: {}, settings: null });
}
