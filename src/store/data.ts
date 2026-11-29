import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { get, set, del } from 'idb-keyval';
import { uid } from '../lib/util';
import { supabase } from '../lib/supabase';
import { deleteFromTables, loadFromTables, saveToTables } from './cloud';
import { dayKey } from '../lib/date';
import { deleteImage } from '../lib/images';
import type {
  BlockWidth, Category, CalendarEvent, Countdown, FocusSession, Habit, Letter, Note,
  Importance, Project, ProjectTask, Reward, RewardSettings, Slot, Todo, UserData, VisionBlock,
} from './types';

// ---- Where the data is kept ----
// Every user's data is always kept in this browser (IndexedDB), so the app works offline
// and opens instantly. With Supabase configured it is also saved to the cloud about a
// second after the last change: one table per sidebar page (see store/cloud.ts and
// supabase/schema.sql). Until those tables exist, it falls back to the single
// `user_data` row used before. A "dirty" flag marks changes that have not reached the
// cloud yet; they are sent first on the next load or when the connection comes back.
type SyncStatus = 'local' | 'saved' | 'saving' | 'offline' | 'error';
export const useSync = create<{ status: SyncStatus; message: string | null }>(() => ({ status: supabase ? 'saved' : 'local', message: null }));

const userOf = (name: string) => (name.startsWith('minxag-data:') && name !== 'minxag-data:none' ? name.slice('minxag-data:'.length) : null);
const dirtyKey = (name: string) => `minxag-dirty:${name}`;
const timers = new Map<string, number>();
const latest = new Map<string, string>();
const needsRow = new Set<string>(); // accounts with nothing saved in the cloud yet
const queue = new Map<string, Promise<void>>(); // one save at a time per account
let tablesReady: boolean | null = null; // null = not checked yet

const missingTable = (e: { code?: string; message?: string }) =>
  // only a table that is really not there (a missing column or any other error must not count)
  e.code === '42P01' || e.code === 'PGRST205' || /could not find the table/i.test(e.message ?? '');

async function saveNow(name: string, value: string) {
  const userId = userOf(name);
  if (!supabase || !userId) return;
  useSync.setState({ status: 'saving' });
  try {
    const parsed = JSON.parse(value) as { state: UserData };
    if (tablesReady !== false) {
      try {
        await saveToTables(userId, { ...initialData(), ...parsed.state });
        tablesReady = true;
      } catch (e) {
        // once the page tables have worked, never quietly switch to the old single row
        if (!missingTable(e as { code?: string }) || tablesReady === true) throw e;
        tablesReady = false;
      }
    }
    if (tablesReady === false) {
      const { error } = await supabase.from('user_data').upsert({ user_id: userId, data: parsed, updated_at: new Date().toISOString() });
      if (error) throw error;
    }
    if (latest.get(name) === value) await del(dirtyKey(name));
    useSync.setState({ status: 'saved', message: null });
  } catch (e) {
    const msg = (e as { message?: string }).message ?? String(e);
    console.warn('[minxag] Could not save to Supabase:', msg, e);
    await set(dirtyKey(name), true);
    useSync.setState({ status: navigator.onLine ? 'error' : 'offline', message: msg });
  }
}

function pushRemote(name: string, value: string) {
  const run = (queue.get(name) ?? Promise.resolve()).then(() => saveNow(name, value));
  queue.set(name, run);
  return run;
}

function flush(name: string) {
  const v = latest.get(name);
  window.clearTimeout(timers.get(name));
  timers.delete(name);
  if (v) void pushRemote(name, v);
}

// Read the account from the cloud: the page tables first, then the older single row
async function loadRemote(userId: string): Promise<{ state: UserData } | null> {
  if (tablesReady !== false) {
    try {
      const localRaw = await get<string>(`minxag-data:${userId}`);
      const local = localRaw ? (JSON.parse(localRaw) as { state?: Partial<UserData> }).state : undefined;
      const d = await loadFromTables(userId, initialData(), local);
      tablesReady = true;
      if (d) return { state: d };
    } catch (e) {
      if (!missingTable(e as { code?: string })) throw e;
      tablesReady = false;
    }
  }
  const { data, error } = await supabase!.from('user_data').select('data').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  // Data saved before the page tables existed: copy it into them on the next save
  if (tablesReady) needsRow.add(`minxag-data:${userId}`);
  return data.data as { state: UserData };
}

const dataStorage: StateStorage = {
  getItem: async (name) => {
    const local = (await get<string>(name)) ?? null;
    const userId = userOf(name);
    if (!supabase || !userId) return local;
    if (local && (await get(dirtyKey(name)))) {
      latest.set(name, local);
      void pushRemote(name, local);
      return local;
    }
    try {
      const remote = await loadRemote(userId);
      if (!remote) { needsRow.add(name); return local; } // nothing in the cloud yet: loadUserData saves it
      const str = JSON.stringify({ version: 0, ...remote });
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
    await set(name, value);
    if (!supabase || !userOf(name)) return;
    latest.set(name, value);
    await set(dirtyKey(name), true);
    window.clearTimeout(timers.get(name));
    timers.set(name, window.setTimeout(() => flush(name), 1000));
  },
  removeItem: async (name) => {
    await del(name);
    await del(dirtyKey(name));
  },
};

if (supabase && typeof window !== 'undefined') {
  // Send waiting changes when the connection returns or the tab is being hidden or closed
  window.addEventListener('online', () => { for (const name of latest.keys()) flush(name); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) for (const name of timers.keys()) flush(name); });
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
  carryOver: (fromDate: string, toDate: string) => number;
  importEvents: (date: string) => number;
  todoToCalendar: (id: string) => void;
  addBucket: (title: string) => void;
  toggleBucket: (id: string) => void;
  deleteBucket: (id: string) => void;

  // Calendar
  addEvent: (p: { title: string; date: string; category: Category; time?: string; note?: string }) => string;
  updateEvent: (id: string, p: Partial<CalendarEvent>) => void;
  setEventDone: (id: string, done: boolean) => void;
  deleteEvent: (id: string) => void;
  eventToTodo: (id: string, date: string) => void;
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

  // Notes
  addNote: () => string;
  updateNote: (id: string, p: Partial<Pick<Note, 'title' | 'body' | 'archived'>>) => void;
  deleteNote: (id: string) => void;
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
            id: uid(), date: dayKey(new Date(t.sessionStart)), start: t.sessionStart,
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
      deleteTodo: (id) => setS((s) => ({ todos: s.todos.filter((t) => t.id !== id) })),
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
      addBucket: (title) => setS((s) => ({ bucket: [...s.bucket, { id: uid(), title, done: false, createdAt: now() }] })),
      toggleBucket: (id) => setS((s) => ({ bucket: s.bucket.map((b) => (b.id === id ? { ...b, done: !b.done } : b)) })),
      deleteBucket: (id) => setS((s) => ({ bucket: s.bucket.filter((b) => b.id !== id) })),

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

      // ---------- Notes ----------
      addNote: () => {
        const id = uid();
        const t = now();
        setS((s) => ({ notes: [{ id, title: '', body: '', createdAt: t, updatedAt: t, archived: false }, ...s.notes] }));
        return id;
      },
      updateNote: (id, p) =>
        setS((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...p, updatedAt: now() } : n)) })),
      deleteNote: (id) => setS((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),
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
  // A new account (or one that has never saved) gets its row in user_data straight away
  if (needsRow.delete(name)) {
    const value = JSON.stringify({ state: snapshot(), version: 0 });
    await set(name, value);
    latest.set(name, value);
    await pushRemote(name, value);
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
  latest.delete(name);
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
