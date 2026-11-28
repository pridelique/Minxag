// ver.3 search: a button in the sidebar / navbar (and Ctrl+K) that opens a search box.
// "Search" finds things on every page even with typos (Fuse.js, on this device).
// "Ask my notes" answers a question from your notes with the AI, citing the notes used.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Fuse from 'fuse.js';
import { useData } from '../../src/store/data';
import { askNotes, type NoteSource } from '../../src/lib/notesSearch';
import { formatDay } from '../../src/lib/date';

interface Hit { kind: string; title: string; detail?: string; to: string }

const go = (to: string) => { history.pushState({}, '', to); dispatchEvent(new PopStateEvent('popstate')); };

function useItems(): Hit[] {
  const d = useData();
  return useMemo(() => {
    const day = (k: string) => formatDay(k, { day: 'numeric', month: 'short' });
    const today = new Date().toISOString().slice(0, 10);
    return [
      ...d.todos.map((t) => ({ kind: 'To-do', title: t.title, detail: day(t.date), to: '/todo' })),
      ...d.bucket.map((b) => ({ kind: 'Bucket list', title: b.title, to: '/todo' })),
      ...d.events.map((e) => ({ kind: 'Calendar', title: e.title, detail: day(e.date) + (e.note ? ` · ${e.note}` : ''), to: '/calendar' })),
      ...d.habits.map((h) => ({ kind: 'Habit', title: h.name, detail: h.month, to: '/habits' })),
      ...d.rewards.map((r) => ({ kind: 'Reward', title: r.name, detail: `${r.price} coins`, to: '/rewards' })),
      ...d.sessions.filter((s) => s.label).map((s) => ({ kind: 'Focus', title: s.label!, detail: day(s.date), to: '/focus' })),
      ...d.projects.map((p) => ({ kind: 'Project', title: p.name, detail: `Due ${day(p.deadline)}`, to: '/projects' })),
      ...d.projectTasks.map((t) => ({ kind: 'Project step', title: t.title, detail: d.projects.find((p) => p.id === t.projectId)?.name, to: '/projects' })),
      ...d.countdowns.map((c) => ({ kind: 'Countdown', title: c.title, detail: day(c.deadline.slice(0, 10)), to: '/countdowns' })),
      ...d.letters.map((l) => ({ kind: 'Letter', title: l.title, detail: l.openAt && l.openAt > today ? `Opens ${day(l.openAt)}` : undefined, to: '/letters' })),
      ...d.notes.filter((n) => !n.archived).map((n) => ({ kind: 'Note', title: n.title || 'Untitled note', detail: n.body.slice(0, 120), to: '/notes' })),
      ...d.vision.filter((b) => b.text).map((b) => ({ kind: 'Vision board', title: b.text!.slice(0, 80), to: '/vision' })),
    ];
  }, [d]);
}

function SearchBox({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'find' | 'ask'>('find');
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState<{ answer: string; sources: NoteSource[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const items = useItems();
  const fuse = useMemo(() => new Fuse(items, { keys: [{ name: 'title', weight: 3 }, { name: 'detail', weight: 1 }, { name: 'kind', weight: .5 }], threshold: 0.42, ignoreLocation: true, minMatchCharLength: 2 }), [items]);
  const hits = tab === 'find' && q.trim() ? fuse.search(q.trim(), { limit: 30 }).map((r) => r.item) : [];
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, [tab]);

  const ask = async () => {
    if (!q.trim()) return;
    setBusy(true); setErr(''); setAnswer(null);
    try { setAnswer(await askNotes(q.trim())); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const open = (to: string) => { onClose(); go(to); };

  return (
    <div className="search-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="search-box card" role="dialog" aria-label="Search">
        <div className="tabs">
          <button className={'tab' + (tab === 'find' ? ' active' : '')} onClick={() => setTab('find')}>Search</button>
          <button className={'tab' + (tab === 'ask' ? ' active' : '')} onClick={() => setTab('ask')}>Ask my notes</button>
        </div>
        <form className="row mt" onSubmit={(e) => { e.preventDefault(); if (tab === 'ask') void ask(); else if (hits[0]) open(hits[0].to); }}>
          <input ref={input} className="input grow" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={tab === 'find' ? 'Search everything, typos are fine' : 'e.g. What did I write about startups last month?'}
            onKeyDown={(e) => e.key === 'Escape' && onClose()} />
          {tab === 'ask' && <button className="btn primary" disabled={busy || !q.trim()}>{busy ? 'Thinking…' : 'Ask'}</button>}
        </form>

        <div className="search-results">
          {tab === 'find' && (q.trim() ? (hits.length ? hits.map((h, i) => (
            <button key={i} className="search-hit" onClick={() => open(h.to)}>
              <span className="chip">{h.kind}</span>
              <span className="grow"><span className="search-title">{h.title}</span>{h.detail && <span className="small muted"> · {h.detail}</span>}</span>
            </button>
          )) : <div className="empty">Nothing found.</div>) : <div className="empty">Type to search your to-dos, calendar, notes, projects and more.</div>)}

          {tab === 'ask' && (
            <>
              {err && <p className="small mt">{err}</p>}
              {answer && (
                <div className="mt">
                  <p className="ask-answer">{answer.answer}</p>
                  {answer.sources.length > 0 && <div className="label mt">From your notes</div>}
                  {answer.sources.map((s) => (
                    <button key={s.n} className="search-hit" onClick={() => open('/notes')}>
                      <span className="chip">[{s.n}]</span>
                      <span className="grow"><span className="search-title">{s.title}</span><span className="small muted"> · {s.snippet}</span></span>
                    </button>
                  ))}
                </div>
              )}
              {!answer && !err && !busy && <div className="empty">Ask a question and the answer will come from your notes, with the notes it used.</div>}
            </>
          )}
        </div>
        <p className="small muted mt">Ctrl + K opens this anywhere · Esc closes it</p>
      </div>
    </div>
  );
}

export default function SearchButton() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); } };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <button type="button" className="nav-search" onClick={() => setOpen(true)} aria-label="Search">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M15.5 15.5L21 21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        <span>Search</span>
      </button>
      {open && createPortal(<SearchBox onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
