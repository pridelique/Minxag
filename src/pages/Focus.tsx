import { useEffect, useMemo, useState } from 'react';
import { useDraft } from '../lib/draft';
import { timerElapsedMs, useData } from '../store/data';
import { Chevron, Modal, PageHead, Tabs } from '../components/ui';
import { addDays, dayKey, dayOf, formatClock, formatDay, formatDuration, formatTime, toLocalInput } from '../lib/date';
import { randomQuote } from '../lib/quotes';
import { V2 } from '../v2/flag';
import TimerRing from '../v2/TimerRing';
import type { FocusMode, FocusSession } from '../store/types';
import { MenuItem, RowMenu } from '../components/RowMenu';

const PRESETS = [15, 25, 45, 60, 90];

function useTick(active: boolean) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!active) return;
    const iv = setInterval(() => set((n) => n + 1), 250);
    return () => clearInterval(iv);
  }, [active]);
}

function QuoteBubble() {
  const [q, setQ] = useState(() => randomQuote());
  useEffect(() => {
    const iv = setInterval(() => setQ((cur) => randomQuote(cur.text)), 60_000);
    return () => clearInterval(iv);
  }, []);
  return (
    <div className="bubble" onClick={() => setQ((cur) => randomQuote(cur.text))} title="Show another quote" style={{ cursor: 'pointer' }}>
      “{q.text}”<span className="who">— {q.author}</span>
    </div>
  );
}

export default function Focus() {
  const timer = useData((s) => s.timer);
  const sessions = useData((s) => s.sessions);
  const { setTimerConfig, startTimer, pauseTimer, resumeTimer, stopTimer, deleteSession } = useData.getState();
  const [day, setDay] = useState(dayKey());
  const [editing, setEditing] = useState<FocusSession | 'new' | null>(null);
  const [customMin, setCustomMin] = useState(String(Math.round(timer.targetSec / 60)));

  useTick(timer.status === 'running');
  const active = timer.status !== 'idle';
  const elapsed = timerElapsedMs(timer) / 1000;
  const shown = timer.mode === 'countdown' ? Math.max(0, timer.targetSec - (active ? elapsed : 0)) : active ? elapsed : 0;

  const daySessions = useMemo(
    () => sessions.filter((s) => s.date === day).sort((a, b) => a.start.localeCompare(b.start)),
    [sessions, day],
  );
  const dayTotal = daySessions.reduce((a, s) => a + s.durationSec, 0);
  const liveExtra = active && timer.sessionStart && dayOf(timer.sessionStart) === day ? elapsed : 0;

  const start = () => {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    startTimer();
  };

  return (
    <div className="page">
      <PageHead title="Focus" />

      <div className="card" style={{ padding: '32px 24px' }}>
        <div className="row between wrap" style={{ marginBottom: 28 }}>
          <Tabs<FocusMode>
            value={timer.mode}
            onChange={(m) => !active && setTimerConfig({ mode: m })}
            options={[{ value: 'focus', label: 'Stopwatch' }, { value: 'countdown', label: 'Countdown' }]}
          />
          <input
            className="input"
            style={{ maxWidth: 260 }}
            placeholder="What are you working on?"
            value={timer.label}
            onChange={(e) => setTimerConfig({ label: e.target.value })}
          />
        </div>

        {active && <QuoteBubble />}

        {V2.on ? (
          <TimerRing
            status={timer.status}
            progress={timer.mode === 'countdown' ? (active ? Math.min(1, elapsed / timer.targetSec) : 0) : active ? (elapsed % 60) / 60 : 0}
          >
            <div className="timer-display">{formatClock(shown)}</div>
          </TimerRing>
        ) : (
          <>
            <div className="timer-display">{formatClock(shown)}</div>
            {timer.mode === 'countdown' && active && (
              <div className="progress" style={{ maxWidth: 420, margin: '20px auto 0' }}>
                <div style={{ width: `${Math.min(100, (elapsed / timer.targetSec) * 100)}%` }} />
              </div>
            )}
          </>
        )}

        {timer.mode === 'countdown' && !active && (
          <div className="row wrap" style={{ justifyContent: 'center', marginTop: 20 }}>
            {PRESETS.map((m) => (
              <button key={m} className={timer.targetSec === m * 60 ? 'btn sm primary' : 'btn sm'} onClick={() => { setTimerConfig({ targetSec: m * 60 }); setCustomMin(String(m)); }}>
                {m} min
              </button>
            ))}
            <input
              className="input"
              type="number"
              min={1}
              max={600}
              style={{ width: 80, height: 28 }}
              value={customMin}
              onChange={(e) => {
                setCustomMin(e.target.value);
                const v = Number(e.target.value);
                if (v > 0) setTimerConfig({ targetSec: Math.round(v * 60) });
              }}
              aria-label="Custom minutes"
            />
            <span className="muted small">minutes</span>
          </div>
        )}

        <div className="row" style={{ justifyContent: 'center', marginTop: 28 }}>
          {timer.status === 'idle' && <button className="btn primary lg" onClick={start}>Start</button>}
          {timer.status === 'running' && <button className="btn lg" onClick={pauseTimer}>Pause</button>}
          {timer.status === 'paused' && <button className="btn primary lg" onClick={resumeTimer}>Resume</button>}
          {active && <button className="btn lg" onClick={() => stopTimer(true)}>Finish and save</button>}
          {active && (
            <button className="btn ghost lg danger" onClick={() => confirm('Discard this session? It will not be recorded.') && stopTimer(false)}>
              Discard
            </button>
          )}
        </div>
      </div>

      <div className="card mt">
        <div className="card-title">
          <div className="row">
            <button className="btn ghost icon" onClick={() => setDay(addDays(day, -1))} aria-label="Previous day"><Chevron dir="left" /></button>
            <h2>Time log · {formatDay(day)}</h2>
            <button className="btn ghost icon" onClick={() => setDay(addDays(day, 1))} aria-label="Next day"><Chevron dir="right" /></button>
            {day !== dayKey() && <button className="btn sm" onClick={() => setDay(dayKey())}>Today</button>}
          </div>
          <div className="row">
            <span className="num" style={{ fontWeight: 600 }}>Total {formatDuration(dayTotal + liveExtra)}</span>
            <button className="btn sm" onClick={() => setEditing('new')}>Add entry</button>
          </div>
        </div>
        {daySessions.length === 0 && <div className="empty">No sessions yet.</div>}
        {daySessions.map((s) => (
          <div key={s.id} className="list-item">
            <span className="num muted" style={{ width: 110 }}>
              {formatTime(s.start)} – {formatTime(new Date(new Date(s.start).getTime() + s.durationSec * 1000).toISOString())}
            </span>
            <span className="grow truncate">{s.label || <span className="faint">Untitled session</span>}</span>
            <span className="chip">{s.mode === 'countdown' ? 'Countdown' : s.mode === 'manual' ? 'Manual' : 'Stopwatch'}</span>
            <span className="num" style={{ width: 64, textAlign: 'right' }}>{formatDuration(s.durationSec)}</span>
            <RowMenu label={`Options for ${s.label || 'this session'}`}>
              {(close) => (
                <>
                  <MenuItem close={close} onClick={() => setEditing(s)}>Edit</MenuItem>
                  <MenuItem close={close} danger onClick={() => confirm('Delete this session?') && deleteSession(s.id)}>Delete</MenuItem>
                </>
              )}
            </RowMenu>
          </div>
        ))}
      </div>

      {editing && <SessionEditor session={editing === 'new' ? null : editing} day={day} onClose={() => setEditing(null)} />}
    </div>
  );
}

function SessionEditor({ session, day, onClose }: { session: FocusSession | null; day: string; onClose: () => void }) {
  const { addSession, updateSession } = useData.getState();
  // a new session is kept as a draft; changes to an existing one are saved as you type
  const [draft, setDraft, clearDraft] = useDraft(`session:new:${day}`, { start: `${day}T09:00`, minutes: '30', label: '' });
  const [local, setLocal] = useState({ start: session ? toLocalInput(session.start) : '', minutes: session ? String(Math.round(session.durationSec / 60)) : '', label: session?.label ?? '' });
  const { start, minutes, label } = session ? local : draft;
  const [err, setErr] = useState('');
  const change = (p: Partial<typeof local>) => {
    if (!session) return setDraft(p);
    const n = { ...local, ...p };
    setLocal(n);
    const m = Number(n.minutes);
    const d = new Date(n.start);
    if (m > 0 && !isNaN(d.getTime())) { updateSession(session.id, { start: d.toISOString(), date: dayOf(d), durationSec: Math.round(m * 60), label: n.label.trim() || undefined }); setErr(''); }
  };
  const setStart = (start: string) => change({ start });
  const setMinutes = (minutes: string) => change({ minutes });
  const setLabel = (label: string) => change({ label });

  const save = () => {
    const m = Number(minutes);
    const d = new Date(start);
    if (!(m > 0) || isNaN(d.getTime())) return setErr('Please enter a valid start time and duration.');
    const p = { start: d.toISOString(), date: dayOf(d), durationSec: Math.round(m * 60), label: label.trim() || undefined };
    if (session) updateSession(session.id, p);
    else { addSession({ ...p, mode: 'manual' }); clearDraft(); }
    onClose();
  };

  return (
    <Modal
      title={session ? 'Edit session' : 'Add session'}
      onClose={onClose}
      footer={session
        ? <button className="btn primary" onClick={onClose}>Done</button>
        : <><button className="btn" onClick={() => { clearDraft(); onClose(); }}>Discard</button><button className="btn primary" onClick={save}>Add session</button></>}
    >
      <div className="field">
        <label className="label">Start time</label>
        <input className="input" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
      </div>
      <div className="field">
        <label className="label">Duration (minutes)</label>
        <input className="input" type="number" min={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
      </div>
      <div className="field">
        <label className="label">Label</label>
        <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Optional" />
      </div>
      {err && <p className="error">{err}</p>}
    </Modal>
  );
}
