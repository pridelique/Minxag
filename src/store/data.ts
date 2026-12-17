import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { get, set, del } from 'idb-keyval';
import { uid } from '../lib/util';
import { supabase } from '../lib/supabase';
import { cloudChanged, commitLoaded, deleteFromTables, loadFromTables, saveToTables, sessionToken, type Loaded } from './cloud';
import { dayKey, dayOf } from '../lib/date';
import { deleteImage } from '../lib/images';
import type {
  BlockWidth, Category, CalendarEvent, CollectionItem, Countdown, FocusSession, Habit, Letter, Note,
  Importance, Project, ProjectTask, Reward, RewardSettings, Slot, Todo, UserData, VisionBlock,
} from './types';

/** Pictures in each note: note id -> image ids. */
const NO_IMAGES: Record<string, string[]> = {};
export const noteImages = (prefs: Record<string, unknown> | undefined) => (prefs?.noteImages ?? NO_IMAGES) as Record<string, string[]>;
const NO_DETAILS: Record<string, string> = {};
/** Details of to-dos that are not from the calendar: to-do id -> text (kept in prefs, so the todos table needs no new column). */
export const todoDetailsMap = (prefs: Record<string, unknown> | undefined) => (prefs?.todoDetails ?? NO_DETAILS) as Record<string, string>;
/** A to-do's details. One made from a calendar entry shares that entry's note. */
export function todoDetails(d: Pick<UserData, 'events' | 'prefs'>, t: Todo): string {
  const e = t.eventId ? d.events.find((x) => x.id === t.eventId) : undefined;
  return e ? e.note ?? '' : todoDetailsMap(d.prefs)[t.id] ?? '';
}
const NO_CATS: Record<string, Category> = {};
/** Category of each bucket list item: item id -> category (kept in prefs, so the bucket_list table needs no new column). */
export const bucketCategoryMap = (prefs: Record<string, unknown> | undefined) => (prefs?.bucketCategory ?? NO_CATS) as Record<string, Category>;
export const bucketCategory = (prefs: Record<string, unknown> | undefined, id: string): Category => bucketCategoryMap(prefs)[id] ?? 'others';
/** Every image the account uses: photo of the day, vision board, notes, collection. */
export const allImageIds = (d: UserData): string[] => [
  ...Object.values(d.photos),
  ...(d.collection ?? []).map((c) => c.imageId).filter((x): x is string => !!x),
  ...d.vision.map((b) => b.imageId).filter((x): x is string => !!x),
  ...Object.values(noteImages(d.prefs)).flat(),
];

// ---- Where the data is kept ----
// Every user's data is always kept in this browser (IndexedDB), so the app works offline
// and opens instantly. With Supabase configured it is also saved to the cloud about a
// second after the last change: one table per sidebar page (see store/cloud.ts and
// supabase/schema.sql). Until those tables exist, it falls back to the single
// `user_data` row used before. A "dirty" flag marks changes that have not reached the
// cloud yet; they are sent first on the next load, retried on their own until they get
// through, and sent again when the connection comes back. Open tabs share every change.
type SyncStatus = 'local' | 'saved' | 'saving' | 'offline' | 'error';
export const useSync = create<{ status: SyncStatus; message: string | null }>(() => ({ status: supabase ? 'saved' : 'local', message: null }));

const userOf = (name: string) => (name.startsWith('minxag-data:') && name !== 'minxag-data:none' ? name.slice('minxag-data:'.length) : null);
const dirtyKey = (name: string) => `minxag-dirty:${name}`;
const timers = new Map<string, number>();
const needsRow = new Set<string>(); // accounts with nothing saved in the cloud yet
const queue = new Map<string, Promise<void>>(); // one save at a time per account
let tablesReady: boolean | null = null; // null = not checked yet

const missingTable = (e: { code?: string; message?: string }) =>
  // only a table that is really not there (a missing column or any other error must not count)
  e.code === '42P01' || e.code === 'PGRST205' || /could not find the table/i.test(e.message ?? '');

// Saves run one at a time across every tab of this browser (Web Locks), and always send what
// is in this browser's storage right now, so an older tab can never send an out-of-date copy.
const withLock = <T,>(name: string, fn: () => Promise<T>): Promise<T> =>
  typeof navigator !== 'undefined' && navigator.locks ? (navigator.locks.request(`minxag-save:${name}`, fn) as Promise<T>) : fn();

const retries = new Map<string, { timer: number; tries: number }>();
function retryLater(name: string) {
  // try again on its own: after 5 s, 15 s, 30 s, then every minute until it works
  const r = retries.get(name) ?? { timer: 0, tries: 0 };
  window.clearTimeout(r.timer);
  const wait = [5, 15, 30][r.tries] ?? 60;
  r.tries += 1;
  r.timer = window.setTimeout(() => flush(name), wait * 1000);
  retries.set(name, r);
}
function retried(name: string) {
  const r = retries.get(name);
  if (r) window.clearTimeout(r.timer);
  retries.delete(name);
}

async function saveNow(name: string) {
  const userId = userOf(name);
  if (!supabase || !userId) return;
  useSync.setState({ status: 'saving' });
  try {
    await withLock(name, async () => {
      if (!(await get(dirtyKey(name)))) return; // another tab already saved it
      const value = await get<string>(name);
      if (!value) return;
      const parsed = JSON.parse(value) as { state: UserData };
      if (tablesReady !== false) {
        try {
          const takeOver = await saveToTables(userId, { ...initialData(), ...parsed.state });
          tablesReady = true;
          // another device changed some settings meanwhile: show the merged ones here too
          if (takeOver && useData.persist.getOptions().name === name) useData.setState(takeOver);
        } catch (e) {
          // once the page tables have worked, never quietly switch to the old single row
          if (!missingTable(e as { code?: string }) || tablesReady === true) throw e;
          tablesReady = false;
        }
      }
      if (tablesReady === false) {
        const token = await sessionToken(userId);
        const { error } = await supabase!.from('user_data').upsert({ user_id: userId, data: parsed, updated_at: new Date().toISOString() }).setHeader('Authorization', `Bearer ${token}`);
        if (error) throw error;
      }
      // only clear the flag when nothing newer was written while this save ran
      if ((await get<string>(name)) === value) await del(dirtyKey(name));
    });
    retried(name);
    const pending = timers.has(name) || !!(await get(dirtyKey(name)));
    useSync.setState({ status: pending ? 'saving' : 'saved', message: null });
    if (pending && !timers.has(name)) flush(name);
  } catch (e) {
    const msg = (e as { message?: string }).message ?? String(e);
    console.warn('[minxag] Could not save to Supabase:', msg, e);
    useSync.setState({ status: navigator.onLine ? 'error' : 'offline', message: msg });
    // an expired sign-in (common after a few hours, or after the computer slept): renew it before trying again
    const code = String((e as { code?: string }).code ?? '');
    if (/jwt|token|expired|sign-in|not authenticated|row-level security|permission denied/i.test(msg) || code === 'PGRST301' || code === '42501' || code === 'NO_SESSION') {
      try { await supabase.auth.refreshSession(); } catch { /* the retry will report it again */ }
    }
    retryLater(name);
  }
}

function pushRemote(name: string) {
  const run = (queue.get(name) ?? Promise.resolve()).then(() => saveNow(name));
  queue.set(name, run);
  return run;
}

function flush(name: string) {
  window.clearTimeout(timers.get(name));
  timers.delete(name);
  void pushRemote(name);
}

// ---- Several tabs open at once ----
// Every change is announced to the other tabs of this browser, which take it over, so all
// tabs show the same data and none of them keeps working on (and saving) an older copy.
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('minxag-data') : null;
const adopting = new Map<string, string>(); // a value taken from another tab: do not store or announce it again
const storeAdopted = new Set<string>(); // ...except a value taken from the cloud: store it, but do not mark or announce it
function adopt(name: string, value: string, store = false) {
  if (useData.persist.getOptions().name !== name) return;
  try {
    const state = (JSON.parse(value) as { state?: Partial<UserData> }).state;
    if (!state) return;
    adopting.set(name, value);
    if (store) storeAdopted.add(name);
    window.clearTimeout(timers.get(name));
    timers.delete(name);
    useData.setState({ ...initialData(), ...state });
  } catch { /* ignore a broken message */ }
  storeAdopted.delete(name);
}
channel?.addEventListener('message', (e: MessageEvent<{ name: string; value: string }>) => {
  if (e.data?.name && typeof e.data.value === 'string') adopt(e.data.name, e.data.value);
});

// Read the account from the cloud: the page tables first, then the older single row
async function loadRemote(userId: string): Promise<{ state: UserData; saved?: Loaded['saved'] } | null> {
  if (tablesReady !== false) {
    try {
      const localRaw = await get<string>(`minxag-data:${userId}`);
      const local = localRaw ? (JSON.parse(localRaw) as { state?: Partial<UserData> }).state : undefined;
      const d = await loadFromTables(userId, initialData(), local);
      tablesReady = true;
      if (d) return { state: d.data, saved: d.saved };
    } catch (e) {
      if (!missingTable(e as { code?: string })) throw e;
      tablesReady = false;
    }
  }
  const token = await sessionToken(userId);
  const { data, error } = await supabase!.from('user_data').select('data').eq('user_id', userId).maybeSingle().setHeader('Authorization', `Bearer ${token}`);
  if (error) throw error;
  if (!data) return null;
  // Data saved before the page tables existed: copy it into them on the next save
  if (tablesReady) needsRow.add(`minxag-data:${userId}`);
  return data.data as { state: UserData };
}

let lastLocalChange = 0; // when this tab last changed something (set before any waiting)

/** Take over what is in the cloud now (changes made on another device), but only when this
 *  device has nothing waiting to be saved. The data on screen and the record of what the cloud
 *  holds change together, so a later save can never delete what another device added. */
async function pullRemote(name: string) {
  const userId = userOf(name);
  if (!supabase || !userId || !navigator.onLine || !useData.persist.hasHydrated()) return;
  const started = Date.now();
  const busy = async () => timers.has(name) || lastLocalChange >= started || useData.persist.getOptions().name !== name || !!(await get(dirtyKey(name)));
  if (await busy()) return;
  try {
    await withLock(name, async () => {
      if (await busy()) return;
      const remote = await loadRemote(userId);
      if (!remote?.saved || !(await cloudChanged(userId, remote.saved))) return; // nothing new
      // written the way the store writes itself, so taking it over does not count as a change
      const base = initialData() as unknown as Record<string, unknown>;
      const state = Object.fromEntries(Object.keys(base).map((k) => [k, (remote.state as unknown as Record<string, unknown>)[k] ?? base[k]]));
      const str = JSON.stringify({ state, version: 0 });
      if (await busy()) return;
      // nothing may happen between this check and taking over the data
      if (timers.has(name) || lastLocalChange >= started) return;
      // adopt stores the copy in this browser in the same step, before any change typed right
      // after it: storing it later could overwrite that change with the older copy, and the
      // next save would then report "Saved" without it
      adopt(name, str, true);
      await commitLoaded(userId, remote.saved);
      channel?.postMessage({ name, value: str });
    });
  } catch { /* offline or the cloud did not answer: keep what is here */ }
}

const dataStorage: StateStorage = {
  getItem: async (name) => {
    const local = (await get<string>(name)) ?? null;
    const userId = userOf(name);
    if (!supabase || !userId) return local;
    if (local && (await get(dirtyKey(name)))) {
      // changes that never reached the cloud: keep them and send them now, then pick up
      // what other devices changed in the meantime
      void pushRemote(name).then(() => pullRemote(name));
      return local;
    }
    try {
      const remote = await loadRemote(userId);
      if (!remote) { needsRow.add(name); return local; } // nothing in the cloud yet: loadUserData saves it
      const str = JSON.stringify({ version: 0, state: remote.state });
      if (remote.saved) await commitLoaded(userId, remote.saved);
      await set(name, str);
      useSync.setState({ status: 'saved', message: null });
      return str;
    } catch (e) {
      const msg = (e as { message?: string }).message ?? String(e);
      console.warn('[minxag] Could not load from Supabase:', msg, e);
      useSync.setState({ status: navigator.onLine ? 'error' : 'offline', message: msg });
      return local;
    }
  },
  setItem: async (name, value) => {
    const store = storeAdopted.delete(name);
    if (adopting.get(name) === value) { // the tab that made it stored it already (or it came from the cloud: store it here)
      adopting.delete(name);
      if (store) await set(name, value);
      return;
    }
    adopting.delete(name);
    lastLocalChange = Date.now();
    if (supabase && userOf(name)) await set(dirtyKey(name), true); // flag first, so a closed tab still leaves the change marked
    await set(name, value);
    channel?.postMessage({ name, value });
    if (!supabase || !userOf(name)) return;
    useSync.setState({ status: 'saving' });
    window.clearTimeout(timers.get(name));
    timers.set(name, window.setTimeout(() => flush(name), 1000));
  },
  removeItem: async (name) => {
    await del(name);
    await del(dirtyKey(name));
  },
};

if (supabase && typeof window !== 'undefined') {
  const current = () => { const n = useData.persist.getOptions().name; return n && userOf(n) ? n : null; };
  // Send waiting changes when the connection returns or the tab is being hidden or closed
  window.addEventListener('online', () => { const n = current(); if (n) flush(n); });
  // Pick up changes made on another device: when the tab is shown again or the window gets
  // focus, and every minute while it is open (skipped while a change of yours is on its way)
  let lastPull = Date.now();
  const pullSoon = (minGap: number) => {
    const n = current();
    if (!n || document.hidden || Date.now() - lastPull < minGap) return;
    lastPull = Date.now();
    void pullRemote(n);
  };
  document.addEventListener('visibilitychange', () => {
    const n = current();
    if (!n) return;
    if (document.hidden) { if (timers.has(n)) flush(n); return; }
    void (async () => { if (await get(dirtyKey(n))) flush(n); else pullSoon(5_000); })();
  });
  window.addEventListener('focus', () => pullSoon(5_000));
  window.setInterval(() => pullSoon(55_000), 60_000);
  window.addEventListener('pagehide', () => { const n = current(); if (n && timers.has(n)) flush(n); });
  // closing the tab while a change is still on its way: ask first (the change is kept on this device either way)
  window.addEventListener('beforeunload', (e) => {
    const n = current();
    if ((window as { __minxagReloading?: boolean }).__minxagReloading) return; // the app reloading itself (see the end of this file)
    if (n && (timers.has(n) || useSync.getState().status === 'saving')) { flush(n); e.preventDefault(); e.returnValue = ''; }
  });
}

export const initialData = (): UserData => ({
  sessions: [],
  timer: {
    status: 'idle', mode: 'focus', label: '', sessionStart: null,
    runStartedAt: null, elapsedBeforeMs: 0, targetSec: 25 * 60,
  },
  todos: [],
  bucket: [],
  events: [],
  photos: {},
  habits: [],
  defaultFocusMinutes: 120,
  rewards: [],
  redemptions: [],
  rewardSettings: { minutesPerCoin: 30, coinsPerHabit: 1, coinsForFocusGoal: 2 },
  vision: [],
  countdowns: [],
  letters: [],
  notes: [],
  projects: [],
  projectTasks: [],
  dailyLogs: [],
  collection: [],
  prefs: {},
});

const now = () => new Date().toISOString();

export function timerElapsedMs(t: UserData['timer'], at = Date.now()) {
  return t.elapsedBeforeMs + (t.status === 'running' && t.runStartedAt ? at - t.runStartedAt : 0);
}

interface Actions {
  replaceAll: (d: UserData) => void;

  // Focus timer
  setTimerConfig: (p: Partial<Pick<UserData['timer'], 'mode' | 'label' | 'targetSec'>>) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  stopTimer: (save: boolean) => FocusSession | null;
  addSession: (s: Omit<FocusSession, 'id'>) => void;
  updateSession: (id: string, p: Partial<FocusSession>) => void;
  deleteSession: (id: string) => void;

  // To-do
  addTodo: (p: { title: string; category: Category; slot: Slot; date: string; source?: Todo['source']; eventId?: string }) => void;
  updateTodo: (id: string, p: Partial<Todo>) => void;
  setTodoDone: (id: string, done: boolean) => void;
  deleteTodo: (id: string) => void;
  setTodoDetails: (id: string, text: string) => void;
  carryOver: (fromDate: string, toDate: string) => number;
  importEvents: (date: string) => number;
  todoToCalendar: (id: string) => void;
  addBucket: (title: string, category?: Category) => void;
  setBucketCategory: (id: string, category: Category) => void;
  toggleBucket: (id: string) => void;
  deleteBucket: (id: string) => void;
  renameBucket: (id: string, title: string) => void;
  setBucketDetails: (id: string, text: string) => void;
  bucketToToday: (id: string) => void;

  // Calendar
  addEvent: (p: { title: string; date: string; category: Category; time?: string; note?: string }) => string;
  updateEvent: (id: string, p: Partial<CalendarEvent>) => void;
  setEventDone: (id: string, done: boolean) => void;
  deleteEvent: (id: string) => void;
  eventToTodo: (id: string, date: string) => void;
  eventToProject: (id: string) => string | null;
  setPhoto: (date: string, imageId: string | null) => void;

  // Habits
  ensureMonth: (month: string) => void;
  addHabit: (month: string, name: string) => void;
  updateHabit: (id: string, p: Partial<Habit>) => void;
  toggleHabitDay: (id: string, day: string) => void;
  deleteHabit: (id: string) => void;
  setDefaultFocusMinutes: (m: number) => void;

  // Rewards
  addReward: (name: string, price: number) => void;
  updateReward: (id: string, p: Partial<Reward>) => void;
  deleteReward: (id: string) => void;
  redeem: (id: string) => void;
  setRewardSettings: (p: Partial<RewardSettings>) => void;

  // Vision board
  addBlock: (type: VisionBlock['type'], p?: Partial<VisionBlock>) => void;
  updateBlock: (id: string, p: Partial<VisionBlock>) => void;
  moveBlock: (id: string, dir: -1 | 1) => void;
  deleteBlock: (id: string) => void;

  // Countdowns
  addProject: (p: { name: string; deadline: string; note?: string }) => string;
  updateProject: (id: string, p: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  addProjectTask: (projectId: string, p: { title: string; importance?: Importance; minutes?: number; deadline?: string | null }) => void;
  updateProjectTask: (id: string, p: Partial<ProjectTask>) => void;
  deleteProjectTask: (id: string) => void;
  moveProjectTask: (id: string, dir: -1 | 1) => void;
  setSuggestions: (projectId: string, byTask: Record<string, string>) => void;
  approveSuggestions: (projectId: string) => void;
  clearSuggestions: (projectId: string) => void;
  projectToCalendar: (projectId: string) => number;
  addCountdown: (p: { title: string; deadline: string; note?: string }) => void;
  updateCountdown: (id: string, p: Partial<Countdown>) => void;
  deleteCountdown: (id: string) => void;

  // Letters
  addLetter: (p: { title: string; body: string; openAt: string | null }) => void;
  deleteLetter: (id: string) => void;
  renameLetter: (id: string, title: string) => void;
  setLetterOpenAt: (id: string, openAt: string | null) => void;

  // Notes
  addNote: () => string;
  updateNote: (id: string, p: Partial<Pick<Note, 'title' | 'body' | 'archived'>>) => void;
  deleteNote: (id: string) => void;
  addNoteImage: (noteId: string, imageId: string) => void;
  removeNoteImage: (noteId: string, imageId: string) => void;

  // Daily plan
  setDailyLog: (date: string, time: string, text: string) => void;
  moveDailyLog: (id: string, time: string) => void;
  deleteDailyLog: (id: string) => void;

  // Collection
  addCollectionItem: (p: { kind: CollectionItem['kind']; title: string; note?: string; imageId?: string; date?: string }) => string;
  updateCollectionItem: (id: string, p: Partial<Omit<CollectionItem, 'id' | 'kind'>>) => void;
  setCollectionImage: (id: string, imageId: string | null) => void;
  deleteCollectionItem: (id: string) => void;
}

export type DataState = UserData & Actions;

export const useData = create<DataState>()(
  persist(
    (setS, getS) => ({
      ...initialData(),

      replaceAll: (d) => setS({ ...initialData(), ...d }),

      // ---------- Focus timer ----------
      setTimerConfig: (p) => setS((s) => ({ timer: { ...s.timer, ...p } })),
      startTimer: () =>
        setS((s) => ({
          timer: { ...s.timer, status: 'running', sessionStart: now(), runStartedAt: Date.now(), elapsedBeforeMs: 0 },
        })),
      pauseTimer: () =>
        setS((s) =>
          s.timer.status !== 'running'
            ? s
            : { timer: { ...s.timer, status: 'paused', elapsedBeforeMs: timerElapsedMs(s.timer), runStartedAt: null } },
        ),
      resumeTimer: () =>
        setS((s) => (s.timer.status !== 'paused' ? s : { timer: { ...s.timer, status: 'running', runStartedAt: Date.now() } })),
      stopTimer: (save) => {
        const t = getS().timer;
        if (t.status === 'idle' || !t.sessionStart) return null;
        let sec = Math.floor(timerElapsedMs(t) / 1000);
        if (t.mode === 'countdown') sec = Math.min(sec, t.targetSec);
        let session: FocusSession | null = null;
        if (save && sec >= 1) {
          session = {
            id: uid(), date: dayOf(t.sessionStart), start: t.sessionStart,
            durationSec: sec, mode: t.mode, label: t.label || undefined,
          };
        }
        setS((s) => ({
          sessions: session ? [...s.sessions, session] : s.sessions,
          timer: { ...s.timer, status: 'idle', sessionStart: null, runStartedAt: null, elapsedBeforeMs: 0 },
        }));
        return session;
      },
      addSession: (p) => setS((s) => ({ sessions: [...s.sessions, { ...p, id: uid() }] })),
      updateSession: (id, p) => setS((s) => ({ sessions: s.sessions.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
      deleteSession: (id) => setS((s) => ({ sessions: s.sessions.filter((x) => x.id !== id) })),

      // ---------- To-do ----------
      addTodo: (p) =>
        setS((s) => ({
          todos: [...s.todos, { id: uid(), done: false, source: 'manual', createdAt: now(), ...p }],
        })),
      updateTodo: (id, p) => setS((s) => ({ todos: s.todos.map((t) => (t.id === id ? { ...t, ...p } : t)) })),
      setTodoDone: (id, done) =>
        setS((s) => {
          const todo = s.todos.find((t) => t.id === id);
          const evId = todo?.eventId;
          return {
            todos: s.todos.map((t) => (t.id === id || (evId && t.eventId === evId) ? { ...t, done } : t)),
            events: evId ? s.events.map((e) => (e.id === evId ? { ...e, done } : e)) : s.events,
          };
        }),
      deleteTodo: (id) => setS((s) => {
        const all = todoDetailsMap(s.prefs);
        if (!(id in all)) return { todos: s.todos.filter((t) => t.id !== id) };
        const rest = { ...all };
        delete rest[id];
        return { todos: s.todos.filter((t) => t.id !== id), prefs: { ...s.prefs, todoDetails: rest } };
      }),
      setTodoDetails: (id, text) => {
        const s = getS();
        const t = s.todos.find((x) => x.id === id);
        if (!t) return;
        if (t.eventId && s.events.some((e) => e.id === t.eventId)) return s.updateEvent(t.eventId, { note: text || undefined });
        setS((st) => {
          const rest = { ...todoDetailsMap(st.prefs) };
          if (text) rest[id] = text; else delete rest[id];
          return { prefs: { ...st.prefs, todoDetails: rest } };
        });
      },
      carryOver: (from, to) => {
        const pending = getS().todos.filter((t) => t.date === from && !t.done);
        if (!pending.length) return 0;
        const ids = new Set(pending.map((t) => t.id));
        setS((s) => ({ todos: s.todos.map((t) => (ids.has(t.id) ? { ...t, date: to, source: 'carried' } : t)) }));
        return pending.length;
      },
      importEvents: (date) => {
        const s = getS();
        const linked = new Set(s.todos.filter((t) => t.eventId && t.date === date).map((t) => t.eventId));
        const evs = s.events.filter((e) => e.date === date && !linked.has(e.id));
        if (!evs.length) return 0;
        setS({
          todos: [
            ...s.todos,
            ...evs.map<Todo>((e) => ({
              id: uid(), title: e.title, category: e.category, slot: 'later', date, done: e.done,
              source: 'calendar', eventId: e.id, createdAt: now(),
            })),
          ],
        });
        return evs.length;
      },
      todoToCalendar: (id) => {
        const t = getS().todos.find((x) => x.id === id);
        if (!t || t.eventId) return;
        const evId = getS().addEvent({ title: t.title, date: t.date, category: t.category });
        setS((s) => ({
          todos: s.todos.map((x) => (x.id === id ? { ...x, eventId: evId } : x)),
          events: s.events.map((e) => (e.id === evId ? { ...e, done: t.done } : e)),
        }));
      },
      addBucket: (title, category) => setS((s) => {
        const id = uid();
        return {
          bucket: [...s.bucket, { id, title, done: false, createdAt: now() }],
          prefs: category && category !== 'others' ? { ...s.prefs, bucketCategory: { ...bucketCategoryMap(s.prefs), [id]: category } } : s.prefs,
        };
      }),
      setBucketCategory: (id, category) => setS((s) => {
        const rest = { ...bucketCategoryMap(s.prefs) };
        if (category === 'others') delete rest[id]; else rest[id] = category;
        return { prefs: { ...s.prefs, bucketCategory: rest } };
      }),
      toggleBucket: (id) => setS((s) => ({ bucket: s.bucket.map((b) => (b.id === id ? { ...b, done: !b.done } : b)) })),
      deleteBucket: (id) => setS((s) => {
        const rest = { ...todoDetailsMap(s.prefs) };
        delete rest[id];
        const cats = { ...bucketCategoryMap(s.prefs) };
        delete cats[id];
        return { bucket: s.bucket.filter((b) => b.id !== id), prefs: { ...s.prefs, todoDetails: rest, bucketCategory: cats } };
      }),
      renameBucket: (id, title) => setS((s) => ({ bucket: s.bucket.map((b) => (b.id === id ? { ...b, title } : b)) })),
      // bucket list details share the to-do details map (ids never clash), so they follow the item to the to-do list
      setBucketDetails: (id, text) => setS((s) => {
        const rest = { ...todoDetailsMap(s.prefs) };
        if (text) rest[id] = text; else delete rest[id];
        return { prefs: { ...s.prefs, todoDetails: rest } };
      }),
      // moves the item onto today's to-do list, under Later; its details go with it
      bucketToToday: (id) => setS((s) => {
        const b = s.bucket.find((x) => x.id === id);
        if (!b) return s;
        const todoId = uid();
        const all = todoDetailsMap(s.prefs);
        const rest = { ...all };
        if (all[id]) { rest[todoId] = all[id]; delete rest[id]; }
        const cats = { ...bucketCategoryMap(s.prefs) };
        const category: Category = cats[id] ?? 'task';
        delete cats[id];
        return {
          bucket: s.bucket.filter((x) => x.id !== id),
          todos: [...s.todos, { id: todoId, title: b.title, category, slot: 'later' as Slot, date: dayKey(), done: false, source: 'manual' as const, createdAt: now() }],
          prefs: { ...s.prefs, todoDetails: rest, bucketCategory: cats },
        };
      }),

      // ---------- Calendar ----------
      addEvent: (p) => {
        const id = uid();
        setS((s) => ({ events: [...s.events, { id, done: false, createdAt: now(), ...p }] }));
        return id;
      },
      updateEvent: (id, p) =>
        setS((s) => ({
          events: s.events.map((e) => (e.id === id ? { ...e, ...p } : e)),
          todos: p.title || p.category
            ? s.todos.map((t) => (t.eventId === id ? { ...t, title: p.title ?? t.title, category: p.category ?? t.category } : t))
            : s.todos,
        })),
      setEventDone: (id, done) =>
        setS((s) => ({
          events: s.events.map((e) => (e.id === id ? { ...e, done } : e)),
          todos: s.todos.map((t) => (t.eventId === id ? { ...t, done } : t)),
        })),
      deleteEvent: (id) =>
        setS((s) => ({
          events: s.events.filter((e) => e.id !== id),
          todos: s.todos.map((t) => (t.eventId === id ? { ...t, eventId: undefined } : t)),
        })),
      eventToTodo: (id, date) => {
        const s = getS();
        const e = s.events.find((x) => x.id === id);
        if (!e || s.todos.some((t) => t.eventId === id && t.date === date)) return;
        s.addTodo({ title: e.title, category: e.category, slot: 'later', date, source: 'calendar', eventId: id });
        if (e.done) s.setEventDone(id, true);
      },
      // makes a project named after the entry, due on its day (or returns the one already made)
      eventToProject: (id) => {
        const s = getS();
        const e = s.events.find((x) => x.id === id);
        if (!e) return null;
        const have = s.projects.find((p) => p.name === e.title);
        if (have) return have.id;
        return s.addProject({ name: e.title, deadline: e.date, note: e.note });
      },
      setPhoto: (date, imageId) => {
        const prev = getS().photos[date];
        if (prev && prev !== imageId) deleteImage(prev);
        setS((s) => {
          const photos = { ...s.photos };
          if (imageId) photos[date] = imageId;
          else delete photos[date];
          return { photos };
        });
      },

      // ---------- Habits ----------
      ensureMonth: (month) => {
        const s = getS();
        if (s.habits.some((h) => h.month === month && h.kind === 'focus')) return;
        setS({
          habits: [
            { id: uid(), month, name: 'Daily focus', kind: 'focus', targetMinutes: s.defaultFocusMinutes, checks: [] },
            ...s.habits,
          ],
        });
      },
      addHabit: (month, name) =>
        setS((s) => ({ habits: [...s.habits, { id: uid(), month, name, kind: 'manual', checks: [] }] })),
      updateHabit: (id, p) => setS((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, ...p } : h)) })),
      toggleHabitDay: (id, day) =>
        setS((s) => ({
          habits: s.habits.map((h) =>
            h.id !== id || h.kind !== 'manual'
              ? h
              : { ...h, checks: h.checks.includes(day) ? h.checks.filter((d) => d !== day) : [...h.checks, day] },
          ),
        })),
      deleteHabit: (id) => setS((s) => ({ habits: s.habits.filter((h) => h.id !== id) })),
      setDefaultFocusMinutes: (m) => setS({ defaultFocusMinutes: m }),

      // ---------- Rewards ----------
      addReward: (name, price) => setS((s) => ({ rewards: [...s.rewards, { id: uid(), name, price, createdAt: now() }] })),
      updateReward: (id, p) => setS((s) => ({ rewards: s.rewards.map((r) => (r.id === id ? { ...r, ...p } : r)) })),
      deleteReward: (id) => setS((s) => ({ rewards: s.rewards.filter((r) => r.id !== id) })),
      redeem: (id) =>
        setS((s) => {
          const r = s.rewards.find((x) => x.id === id);
          if (!r) return s;
          return { redemptions: [...s.redemptions, { id: uid(), rewardId: r.id, name: r.name, price: r.price, at: now() }] };
        }),
      setRewardSettings: (p) => setS((s) => ({ rewardSettings: { ...s.rewardSettings, ...p } })),

      // ---------- Vision board ----------
      addBlock: (type, p) =>
        setS((s) => ({
          vision: [...s.vision, { id: uid(), type, width: (type === 'image' ? 'half' : 'full') as BlockWidth, text: '', ...p }],
        })),
      updateBlock: (id, p) => setS((s) => ({ vision: s.vision.map((b) => (b.id === id ? { ...b, ...p } : b)) })),
      moveBlock: (id, dir) =>
        setS((s) => {
          const i = s.vision.findIndex((b) => b.id === id);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= s.vision.length) return s;
          const v = [...s.vision];
          [v[i], v[j]] = [v[j], v[i]];
          return { vision: v };
        }),
      deleteBlock: (id) => {
        const b = getS().vision.find((x) => x.id === id);
        if (b?.imageId) deleteImage(b.imageId);
        setS((s) => ({ vision: s.vision.filter((x) => x.id !== id) }));
      },

      // ---------- Projects ----------
      addProject: (p) => {
        const id = uid();
        setS((s) => ({ projects: [...s.projects, { id, createdAt: now(), ...p }] }));
        return id;
      },
      updateProject: (id, p) => setS((s) => ({ projects: s.projects.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
      deleteProject: (id) => setS((s) => ({ projects: s.projects.filter((x) => x.id !== id), projectTasks: s.projectTasks.filter((t) => t.projectId !== id) })),
      addProjectTask: (projectId, p) => setS((s) => ({
        projectTasks: [...s.projectTasks, { id: uid(), projectId, title: p.title, importance: p.importance ?? 'medium', minutes: p.minutes ?? 60, deadline: p.deadline ?? null, suggested: null, done: false, createdAt: now() }],
      })),
      updateProjectTask: (id, p) => setS((s) => {
        const t = s.projectTasks.find((x) => x.id === id);
        const tasks = s.projectTasks.map((x) => (x.id === id ? { ...x, ...p } : x));
        // ticking a step that is on the calendar ticks the calendar entry too
        const events = t?.eventId && p.done !== undefined ? s.events.map((e) => (e.id === t.eventId ? { ...e, done: !!p.done } : e)) : s.events;
        return { projectTasks: tasks, events };
      }),
      deleteProjectTask: (id) => setS((s) => ({ projectTasks: s.projectTasks.filter((t) => t.id !== id) })),
      moveProjectTask: (id, dir) => setS((s) => {
        const list = [...s.projectTasks];
        const i = list.findIndex((t) => t.id === id);
        if (i < 0) return {};
        // swap with the next step of the same project in that direction
        let j = i + dir;
        while (j >= 0 && j < list.length && list[j].projectId !== list[i].projectId) j += dir;
        if (j < 0 || j >= list.length) return {};
        [list[i], list[j]] = [list[j], list[i]];
        return { projectTasks: list };
      }),
      setSuggestions: (projectId, byTask) => setS((s) => ({
        projectTasks: s.projectTasks.map((t) => (t.projectId === projectId && byTask[t.id] ? { ...t, suggested: byTask[t.id] } : t)),
      })),
      approveSuggestions: (projectId) => setS((s) => ({
        projectTasks: s.projectTasks.map((t) => (t.projectId === projectId && t.suggested ? { ...t, deadline: t.suggested, suggested: null } : t)),
      })),
      clearSuggestions: (projectId) => setS((s) => ({
        projectTasks: s.projectTasks.map((t) => (t.projectId === projectId ? { ...t, suggested: null } : t)),
      })),
      projectToCalendar: (projectId) => {
        const st = getS();
        const project = st.projects.find((p) => p.id === projectId);
        if (!project) return 0;
        let n = 0;
        const events = [...st.events];
        const tasks = st.projectTasks.map((t) => {
          if (t.projectId !== projectId || !t.deadline) return t;
          const title = `${project.name}: ${t.title}`;
          if (t.eventId && events.some((e) => e.id === t.eventId)) {
            for (let k = 0; k < events.length; k++) if (events[k].id === t.eventId) events[k] = { ...events[k], title, date: t.deadline, done: t.done };
            return t;
          }
          const id = uid();
          events.push({ id, title, date: t.deadline, category: t.importance === 'high' ? 'very-important' : 'task', done: t.done, createdAt: now() });
          n++;
          return { ...t, eventId: id };
        });
        setS({ events, projectTasks: tasks });
        return n;
      },

      // ---------- Countdowns ----------
      addCountdown: (p) => setS((s) => ({ countdowns: [...s.countdowns, { id: uid(), createdAt: now(), ...p }] })),
      updateCountdown: (id, p) => setS((s) => ({ countdowns: s.countdowns.map((c) => (c.id === id ? { ...c, ...p } : c)) })),
      deleteCountdown: (id) => setS((s) => ({ countdowns: s.countdowns.filter((c) => c.id !== id) })),

      // ---------- Letters ----------
      addLetter: (p) => setS((s) => ({ letters: [{ id: uid(), writtenAt: now(), ...p } as Letter, ...s.letters] })),
      deleteLetter: (id) => setS((s) => ({ letters: s.letters.filter((l) => l.id !== id) })),
      renameLetter: (id, title) => setS((s) => ({ letters: s.letters.map((l) => (l.id === id ? { ...l, title } : l)) })),
      setLetterOpenAt: (id, openAt) => setS((s) => ({ letters: s.letters.map((l) => (l.id === id ? { ...l, openAt } : l)) })),

      // ---------- Notes ----------
      addNote: () => {
        const id = uid();
        const t = now();
        setS((s) => ({ notes: [{ id, title: '', body: '', createdAt: t, updatedAt: t, archived: false }, ...s.notes] }));
        return id;
      },
      updateNote: (id, p) =>
        setS((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...p, updatedAt: now() } : n)) })),
      deleteNote: (id) => {
        noteImages(getS().prefs)[id]?.forEach((img) => deleteImage(img));
        setS((s) => {
          const all = { ...noteImages(s.prefs) };
          delete all[id];
          return { notes: s.notes.filter((n) => n.id !== id), prefs: { ...s.prefs, noteImages: all } };
        });
      },
      // a note's pictures are kept in prefs.noteImages (note id -> image ids), so the notes table needs no new column
      addNoteImage: (noteId, imageId) => setS((s) => {
        const all = noteImages(s.prefs);
        return {
          prefs: { ...s.prefs, noteImages: { ...all, [noteId]: [...(all[noteId] ?? []), imageId] } },
          notes: s.notes.map((n) => (n.id === noteId ? { ...n, updatedAt: now() } : n)),
        };
      }),
      removeNoteImage: (noteId, imageId) => {
        deleteImage(imageId);
        setS((s) => {
          const all = noteImages(s.prefs);
          return { prefs: { ...s.prefs, noteImages: { ...all, [noteId]: (all[noteId] ?? []).filter((x) => x !== imageId) } } };
        });
      },

      // ---------- Daily plan ----------
      // one note per time of a day: writing at a time that has none adds it, clearing the text removes it
      setDailyLog: (date, time, text) => setS((s) => {
        const have = s.dailyLogs.find((l) => l.date === date && l.time === time);
        if (!text) return have ? { dailyLogs: s.dailyLogs.filter((l) => l.id !== have.id) } : s;
        if (have) return { dailyLogs: s.dailyLogs.map((l) => (l.id === have.id ? { ...l, text } : l)) };
        return { dailyLogs: [...s.dailyLogs, { id: uid(), date, time, text, createdAt: now() }] };
      }),
      moveDailyLog: (id, time) => setS((s) => {
        const l = s.dailyLogs.find((x) => x.id === id);
        if (!l || l.time === time) return s;
        // a note already at the new time: join the two
        const other = s.dailyLogs.find((x) => x.date === l.date && x.time === time);
        if (other) return { dailyLogs: s.dailyLogs.filter((x) => x.id !== id).map((x) => (x.id === other.id ? { ...x, text: `${x.text}\n${l.text}` } : x)) };
        return { dailyLogs: s.dailyLogs.map((x) => (x.id === id ? { ...x, time } : x)) };
      }),
      deleteDailyLog: (id) => setS((s) => ({ dailyLogs: s.dailyLogs.filter((l) => l.id !== id) })),

      // ---------- Collection ----------
      addCollectionItem: (p) => {
        const id = uid();
        setS((s) => ({ collection: [...s.collection, { id, done: false, createdAt: now(), date: p.date ?? dayKey(), ...p }] }));
        return id;
      },
      updateCollectionItem: (id, p) => setS((s) => ({ collection: s.collection.map((c) => (c.id === id ? { ...c, ...p } : c)) })),
      setCollectionImage: (id, imageId) => {
        const prev = getS().collection.find((c) => c.id === id)?.imageId;
        if (prev && prev !== imageId) deleteImage(prev);
        setS((s) => ({ collection: s.collection.map((c) => (c.id === id ? { ...c, imageId: imageId ?? undefined } : c)) }));
      },
      deleteCollectionItem: (id) => {
        const img = getS().collection.find((c) => c.id === id)?.imageId;
        if (img) deleteImage(img);
        setS((s) => ({ collection: s.collection.filter((c) => c.id !== id) }));
      },
    }),
    {
      name: 'minxag-data:none',
      storage: createJSONStorage(() => dataStorage),
      skipHydration: true,
      partialize: (s) => {
        const out: Record<string, unknown> = {};
        for (const k of Object.keys(initialData())) out[k] = (s as unknown as Record<string, unknown>)[k];
        return out as unknown as DataState;
      },
      merge: (persisted, current) => {
        const p = { ...(persisted as Partial<UserData>) };
        // the "evening" time of day was renamed "afternoon"
        if (p.todos?.some((t) => (t.slot as string) === 'evening')) p.todos = p.todos.map((t) => ((t.slot as string) === 'evening' ? { ...t, slot: 'afternoon' } : t));
        return { ...current, ...initialData(), ...p };
      },
    },
  ),
);

/** Switch the data store to a given user's storage slot and load it. */
export async function loadUserData(userId: string) {
  clearUserData();
  const name = `minxag-data:${userId}`;
  useData.persist.setOptions({ name });
  await useData.persist.rehydrate();
  // The day now starts at 4 a.m.: focus sessions recorded before that change between midnight and
  // 4 a.m. move to the day before (the change is saved to the account like any other edit)
  const sessions = useData.getState().sessions;
  if (sessions.some((s) => s.start && s.date !== dayOf(s.start))) {
    useData.setState({ sessions: sessions.map((s) => (s.start && s.date !== dayOf(s.start) ? { ...s, date: dayOf(s.start) } : s)) });
  }
  // A new account (or one that has never saved) gets its row in user_data straight away
  if (needsRow.delete(name)) {
    const value = JSON.stringify({ state: snapshot(), version: 0 });
    await set(dirtyKey(name), true);
    await set(name, value);
    await pushRemote(name);
  }
}

/** Detach from any user slot and reset in-memory state (writes go to a scratch slot). */
export function clearUserData() {
  useData.persist.setOptions({ name: 'minxag-data:none' });
  useData.setState(initialData());
}

/** Delete a user's saved data: from this browser, and from the cloud when `cloud` is true. */
export async function forgetUserData(userId: string, cloud: boolean) {
  const name = `minxag-data:${userId}`;
  window.clearTimeout(timers.get(name));
  timers.delete(name);
  retried(name);
  clearUserData();
  await dataStorage.removeItem(name);
  if (cloud && supabase) {
    await supabase.from('user_data').delete().eq('user_id', userId);
    if (tablesReady !== false) await deleteFromTables(userId).catch(() => undefined);
  }
}

export function snapshot(): UserData {
  const s = useData.getState();
  const out = {} as Record<string, unknown>;
  for (const k of Object.keys(initialData())) out[k] = (s as unknown as Record<string, unknown>)[k];
  return out as unknown as UserData;
}

// While the app is being developed: when this file (or the cloud / photo code it uses) changes,
// reload the page. Without this, the open page swapped in a new, empty copy of the data that was
// not linked to the account, so everything done after that was lost. Changes waiting to be sent
// are in this browser's storage with their "not saved" flag, so they are sent after the reload.
if (import.meta.hot) import.meta.hot.accept(() => { (window as { __minxagReloading?: boolean }).__minxagReloading = true; window.location.reload(); });
