// ver.3 AI assistant: a chat bubble that floats on every page. It can answer questions about
// your data and do things for you (add to-dos and events, tick things off, write notes, start
// the focus timer, open a page). Voice input uses the browser's own speech recognition.
// The conversation lives only in memory: closing or refreshing the page clears it.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { useAuth } from '../../src/store/auth';
import { snapshot, useData } from '../../src/store/data';
import { generate, type Content, type ToolDecl } from '../../src/lib/ai';
import { addDays, dayKey, formatDay } from '../../src/lib/date';
import { CATEGORIES, SLOTS, type Category, type Slot } from '../../src/store/types';
import { averageFocusMinutes } from '../../src/lib/planner';

const PAGES: Record<string, string> = { dashboard: '/', focus: '/focus', todo: '/todo', calendar: '/calendar', habits: '/habits', rewards: '/rewards', projects: '/projects', review: '/review', vision: '/vision', countdowns: '/countdowns', letters: '/letters', notes: '/notes', settings: '/settings' };
const cats = CATEGORIES.map((c) => c.value);
const slots = SLOTS.map((s) => s.value);
const str = (description: string, extra: Record<string, unknown> = {}) => ({ type: 'string', description, ...extra });

const TOOLS: ToolDecl[] = [
  { name: 'get_data', description: 'Read the user\'s data for a date range. Use it before answering any question about their to-dos, calendar, focus time, habits, coins, countdowns, projects, notes or letters.',
    parameters: { type: 'object', properties: { section: str('Which data', { enum: ['todos', 'calendar', 'focus', 'habits', 'rewards', 'countdowns', 'projects', 'notes', 'letters', 'bucket'] }), from: str('First day, YYYY-MM-DD (optional)'), to: str('Last day, YYYY-MM-DD (optional)') }, required: ['section'] } },
  { name: 'add_todo', description: 'Add a to-do. Always choose a category; if the user did not say, pick the best fit.',
    parameters: { type: 'object', properties: { title: str('What to do'), category: str('Category', { enum: cats }), slot: str('Time of day', { enum: slots }), date: str('Day, YYYY-MM-DD; today if not given') }, required: ['title', 'category'] } },
  { name: 'complete_todo', description: 'Tick off (or untick) a to-do by its id from get_data.', parameters: { type: 'object', properties: { id: str('To-do id'), done: { type: 'boolean' } }, required: ['id'] } },
  { name: 'delete_todo', description: 'Delete one or more to-dos by their ids from get_data. Only when the user asks to delete or remove them.', parameters: { type: 'object', properties: { ids: { type: 'array', items: { type: 'string' }, description: 'To-do ids' } }, required: ['ids'] } },
  { name: 'add_event', description: 'Add an entry to the calendar.', parameters: { type: 'object', properties: { title: str('Title'), date: str('YYYY-MM-DD'), time: str('HH:MM, optional'), category: str('Category', { enum: cats }), note: str('Optional note') }, required: ['title', 'date', 'category'] } },
  { name: 'delete_event', description: 'Delete one or more calendar entries by their ids from get_data (section calendar). Only when the user asks to delete or remove them. To-dos made from an entry are kept.', parameters: { type: 'object', properties: { ids: { type: 'array', items: { type: 'string' }, description: 'Calendar entry ids' } }, required: ['ids'] } },
  { name: 'add_note', description: 'Write a new note.', parameters: { type: 'object', properties: { title: str('Title'), body: str('Text') }, required: ['title', 'body'] } },
  { name: 'add_countdown', description: 'Add a countdown to a big event.', parameters: { type: 'object', properties: { title: str('Event'), deadline: str('YYYY-MM-DD or YYYY-MM-DDTHH:MM') }, required: ['title', 'deadline'] } },
  { name: 'start_focus', description: 'Start the focus timer, counting up, or counting down from some minutes.', parameters: { type: 'object', properties: { label: str('What the user is focusing on'), countdown_minutes: { type: 'number', description: 'Optional: count down from this many minutes' } } } },
  { name: 'open_page', description: 'Open a page of the app.', parameters: { type: 'object', properties: { page: str('Page', { enum: Object.keys(PAGES) }) }, required: ['page'] } },
];

function runTool(name: string, a: Record<string, unknown>): unknown {
  const d = snapshot();
  const s = useData.getState();
  const today = dayKey();
  const from = typeof a.from === 'string' ? a.from : addDays(today, -30);
  const to = typeof a.to === 'string' ? a.to : addDays(today, 60);
  const inRange = (k: string) => k >= from && k <= to;
  switch (name) {
    case 'get_data':
      switch (a.section) {
        case 'todos': return d.todos.filter((t) => inRange(t.date)).map(({ id, title, date, slot, category, done }) => ({ id, title, date, slot, category, done }));
        case 'bucket': return d.bucket.map(({ id, title, done }) => ({ id, title, done }));
        case 'calendar': return d.events.filter((e) => inRange(e.date)).map(({ id, title, date, time, category, done, note }) => ({ id, title, date, time, category, done, note }));
        case 'focus': {
          const ss = d.sessions.filter((x) => inRange(x.date));
          const perDay: Record<string, number> = {};
          for (const x of ss) perDay[x.date] = (perDay[x.date] ?? 0) + Math.round(x.durationSec / 60);
          return { minutesPerDay: perDay, sessions: ss.slice(-60).map((x) => ({ date: x.date, minutes: Math.round(x.durationSec / 60), label: x.label })), dailyGoalMinutes: d.defaultFocusMinutes, usualMinutesPerDay: averageFocusMinutes(d) };
        }
        case 'habits': return d.habits.map((h) => ({ month: h.month, name: h.name, daysDone: h.checks.filter(inRange) }));
        case 'rewards': return { rewards: d.rewards.map((r) => ({ name: r.name, price: r.price })), redeemed: d.redemptions.slice(-30), settings: d.rewardSettings };
        case 'countdowns': return d.countdowns.map(({ title, deadline, note }) => ({ title, deadline, note }));
        case 'projects': return d.projects.map((p) => ({ name: p.name, deadline: p.deadline, steps: d.projectTasks.filter((t) => t.projectId === p.id).map(({ title, deadline, done, importance }) => ({ title, deadline, done, importance })) }));
        case 'notes': return d.notes.filter((n) => !n.archived).slice(0, 40).map((n) => ({ title: n.title, text: n.body.slice(0, 600), updated: n.updatedAt.slice(0, 10) }));
        case 'letters': return d.letters.map((l) => ({ title: l.title, writtenAt: l.writtenAt.slice(0, 10), opensOn: l.openAt, text: !l.openAt || l.openAt <= today ? l.body.slice(0, 400) : '(sealed until it opens)' }));
        default: return { error: 'Unknown section' };
      }
    case 'add_todo': {
      const category = (cats.includes(a.category as Category) ? a.category : 'task') as Category;
      const slot = (slots.includes(a.slot as Slot) ? a.slot : 'later') as Slot;
      s.addTodo({ title: String(a.title), category, slot, date: typeof a.date === 'string' ? a.date : today });
      return { ok: true };
    }
    case 'complete_todo': {
      if (!d.todos.some((t) => t.id === a.id)) return { error: 'No to-do with that id' };
      s.setTodoDone(String(a.id), a.done !== false);
      return { ok: true };
    }
    case 'delete_todo': {
      const ids = (Array.isArray(a.ids) ? a.ids : [a.ids ?? a.id]).map(String);
      const found = d.todos.filter((t) => ids.includes(t.id));
      if (!found.length) return { error: 'No to-do with those ids. Call get_data first.' };
      found.forEach((t) => s.deleteTodo(t.id));
      return { ok: true, deleted: found.map((t) => ({ title: t.title, date: t.date })) };
    }
    case 'delete_event': {
      const ids = (Array.isArray(a.ids) ? a.ids : [a.ids ?? a.id]).map(String);
      const found = d.events.filter((e) => ids.includes(e.id));
      if (!found.length) return { error: 'No calendar entry with those ids. Call get_data first.' };
      found.forEach((e) => s.deleteEvent(e.id));
      return { ok: true, deleted: found.map((e) => ({ title: e.title, date: e.date })) };
    }
    case 'add_event': {
      const category = (cats.includes(a.category as Category) ? a.category : 'event') as Category;
      s.addEvent({ title: String(a.title), date: String(a.date), category, time: typeof a.time === 'string' ? a.time : undefined, note: typeof a.note === 'string' ? a.note : undefined });
      return { ok: true };
    }
    case 'add_note': {
      const id = s.addNote();
      s.updateNote(id, { title: String(a.title ?? ''), body: String(a.body ?? '') });
      return { ok: true };
    }
    case 'add_countdown': {
      const t = String(a.deadline);
      const iso = new Date(t.length <= 10 ? `${t}T09:00` : t).toISOString();
      s.addCountdown({ title: String(a.title), deadline: iso });
      return { ok: true };
    }
    case 'start_focus': {
      if (d.timer.status !== 'idle') return { error: 'A timer is already running' };
      const m = Number(a.countdown_minutes);
      s.setTimerConfig({ label: String(a.label ?? ''), mode: m > 0 ? 'countdown' : 'focus', ...(m > 0 ? { targetSec: Math.round(m * 60) } : {}) });
      s.startTimer();
      return { ok: true };
    }
    case 'open_page': {
      const p = PAGES[String(a.page)];
      if (!p) return { error: 'Unknown page' };
      history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate'));
      return { ok: true };
    }
  }
  return { error: 'Unknown tool' };
}

const systemPrompt = (name: string) => {
  const today = dayKey();
  return `You are the friendly assistant inside minxag, ${name}'s personal productivity scrapbook app (focus timer, to-do, calendar, habits, coins and rewards, projects, vision board, countdowns, letters to the future, notes).
Today is ${formatDay(today)} (${today}). Times of day for to-dos: ${slots.join(', ')}. Categories: ${cats.join(', ')}.
Reply in the same language the user writes in, short and warm. Use the tools: read data with get_data before answering questions about it, and do what the user asks with the other tools. After changing something, say briefly what you did. Never invent data. Work out relative dates ("tomorrow", "next Monday") from today.
Deleting: only delete when the user clearly asks. Find the items with get_data first and use their ids. If more than one item could match and it is not clear which the user means, ask before deleting. Afterwards, name what you deleted.`;
};

type Msg = { who: 'me' | 'ai'; text: string; actions?: string[] };
const LABEL: Record<string, string> = { add_todo: 'Added a to-do', complete_todo: 'Updated a to-do', add_event: 'Added to the calendar', delete_todo: 'Deleted a to-do', delete_event: 'Deleted from the calendar', add_note: 'Wrote a note', add_countdown: 'Added a countdown', start_focus: 'Started the timer', open_page: 'Opened a page' };

// ---- speech to text (Web Speech API) ----
type Rec = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
const SpeechRec = (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition
  ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition;

function Chat() {
  const signedIn = useSyncExternalStore(useAuth.subscribe, () => !!useAuth.getState().currentId);
  const name = useSyncExternalStore(useAuth.subscribe, () => (useAuth.getState().account?.name ?? useAuth.getState().profiles.find((p) => p.id === useAuth.getState().currentId)?.name ?? 'you'));
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState<'th-TH' | 'en-US'>('th-TH');
  const [listening, setListening] = useState(false);
  const history = useRef<Content[]>([]);
  const rec = useRef<Rec | null>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' }); }, [msgs, busy]);
  useEffect(() => { if (!signedIn) { setMsgs([]); history.current = []; setOpen(false); } }, [signedIn]);
  if (!signedIn) return null;

  const send = async (raw: string) => {
    const q = raw.trim();
    if (!q || busy) return;
    setText('');
    setMsgs((m) => [...m, { who: 'me', text: q }]);
    history.current.push({ role: 'user', parts: [{ text: q }] });
    setBusy(true);
    const done: string[] = [];
    try {
      for (let step = 0; step < 6; step++) {
        const reply = await generate(history.current, { system: systemPrompt(name), tools: TOOLS });
        history.current.push({ role: 'model', parts: reply.parts.length ? reply.parts : [{ text: '' }] });
        const calls = reply.parts.filter((p) => p.functionCall);
        if (!calls.length) {
          const t = reply.parts.map((p) => p.text ?? '').join('').trim();
          setMsgs((m) => [...m, { who: 'ai', text: t || 'Done.', actions: done }]);
          break;
        }
        const responses = calls.map((p) => {
          const { name: n, args } = p.functionCall!;
          let result: unknown;
          try { result = runTool(n, args ?? {}); } catch (e) { result = { error: (e as Error).message }; }
          if (LABEL[n] && (result as { ok?: boolean })?.ok) done.push(LABEL[n]);
          return { functionResponse: { name: n, response: { result } } };
        });
        history.current.push({ role: 'user', parts: responses });
      }
    } catch (e) {
      history.current.pop();
      setMsgs((m) => [...m, { who: 'ai', text: (e as Error).message, actions: done }]);
    }
    setBusy(false);
  };

  const listen = () => {
    if (!SpeechRec) return;
    if (listening) { rec.current?.stop(); return; }
    const r = new SpeechRec();
    r.lang = lang; r.interimResults = true; r.continuous = false;
    let final = '';
    r.onresult = (e) => {
      let interim = '';
      for (let i = 0; i < e.results.length; i++) { const res = e.results[i]; if (res.isFinal) final += res[0].transcript; else interim += res[0].transcript; }
      setText((final + interim).trim());
    };
    r.onend = () => { setListening(false); if (final.trim()) void send(final); };
    r.onerror = (e) => { setListening(false); if (e.error === 'not-allowed') setMsgs((m) => [...m, { who: 'ai', text: 'Microphone access was blocked. Allow it in the browser to talk to me.' }]); };
    rec.current = r;
    setListening(true);
    r.start();
  };

  return (
    <div className={'chatbot' + (open ? ' open' : '')}>
      {open && (
        <div className="chat-panel card" role="dialog" aria-label="AI assistant">
          <div className="chat-head">
            <h2>Assistant</h2>
            <div className="row">
              {msgs.length > 0 && <button className="btn ghost sm" onClick={() => { setMsgs([]); history.current = []; }}>New chat</button>}
              <button className="btn ghost icon" onClick={() => setOpen(false)} aria-label="Close">✕</button>
            </div>
          </div>
          <div className="chat-list" ref={list}>
            {msgs.length === 0 && (
              <div className="chat-hello">
                <p>Hi {name}! Ask me about your week, or tell me what to add.</p>
                {['How much did I focus this week?', 'Add "Buy flowers" to my to-do tomorrow morning', 'What is on my calendar next week?'].map((s) => (
                  <button key={s} className="chip chat-suggest" onClick={() => void send(s)}>{s}</button>
                ))}
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={'chat-msg ' + m.who}>
                {m.actions && m.actions.length > 0 && <div className="chat-actions">{[...new Set(m.actions)].map((a) => <span key={a} className="chip">{a}</span>)}</div>}
                <div className="chat-bubble">{m.text}</div>
              </div>
            ))}
            {busy && <div className="chat-msg ai"><div className="chat-bubble chat-typing"><i /><i /><i /></div></div>}
          </div>
          <form className="chat-input" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
            {SpeechRec && (
              <>
                <button type="button" className={'btn icon chat-mic' + (listening ? ' on' : '')} onClick={listen} aria-label={listening ? 'Stop listening' : 'Speak'} title={listening ? 'Listening… click to stop' : 'Speak'}>
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                </button>
                <button type="button" className="btn ghost sm chat-lang" onClick={() => setLang(lang === 'th-TH' ? 'en-US' : 'th-TH')} title="Language you speak">{lang === 'th-TH' ? 'TH' : 'EN'}</button>
              </>
            )}
            <input className="input grow" value={text} onChange={(e) => setText(e.target.value)} placeholder={listening ? 'Listening…' : 'Type or talk to me'} />
            <button className="btn primary" disabled={busy || !text.trim()}>Send</button>
          </form>
        </div>
      )}
      <button className="chat-fab" onClick={() => setOpen(!open)} aria-label={open ? 'Close the assistant' : 'Open the assistant'}>
        <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M5 8.5C5 6 7 4 9.5 4h13C25 4 27 6 27 8.5v9c0 2.5-2 4.5-4.5 4.5H14l-6 5v-5.2c-1.8-.6-3-2.3-3-4.3z" fill="#FFFDF8" stroke="#3E2620" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="11.5" cy="13" r="1.6" fill="#3E2620" /><circle cx="16" cy="13" r="1.6" fill="#D94A86" /><circle cx="20.5" cy="13" r="1.6" fill="#3E2620" />
        </svg>
      </button>
    </div>
  );
}

export function installChatBot() {
  const host = document.createElement('div');
  host.id = 'minxag-chat';
  document.body.appendChild(host);
  createRoot(host).render(<Chat />);
}
