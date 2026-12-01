import { useEffect, useState, type FormEvent } from 'react';
import { useDraft } from '../lib/draft';
import { useData } from '../store/data';
import { Modal, PageHead, Tabs } from '../components/ui';
import { formatDateTime, toLocalInput } from '../lib/date';
import type { Countdown } from '../store/types';
import { MenuItem, RowMenu } from '../components/RowMenu';

type View = 'active' | 'timeline';

export function remaining(deadline: string, now = Date.now()) {
  const ms = new Date(deadline).getTime() - now;
  const abs = Math.abs(ms);
  return {
    past: ms <= 0,
    days: Math.floor(abs / 86_400_000),
    hours: Math.floor((abs % 86_400_000) / 3_600_000),
    minutes: Math.floor((abs % 3_600_000) / 60_000),
    seconds: Math.floor((abs % 60_000) / 1000),
  };
}

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(iv);
  }, [ms]);
  return now;
}

export default function Countdowns() {
  const countdowns = useData((s) => s.countdowns);
  const [view, setView] = useState<View>('active');
  const [editing, setEditing] = useState<Countdown | 'new' | null>(null);
  const now = useNow();

  const sorted = [...countdowns].sort((a, b) => a.deadline.localeCompare(b.deadline));
  const active = sorted.filter((c) => new Date(c.deadline).getTime() > now);
  const nowIdx = sorted.findIndex((c) => new Date(c.deadline).getTime() > now);

  return (
    <div className="page">
      <PageHead title="Countdowns">
        <Tabs<View> value={view} onChange={setView} options={[{ value: 'active', label: 'Active' }, { value: 'timeline', label: 'Timeline' }]} />
        <button className="btn primary" onClick={() => setEditing('new')}>New countdown</button>
      </PageHead>

      {view === 'active' && (
        <div className="grid grid-3">
          {active.length === 0 && <div className="card empty" style={{ gridColumn: '1 / -1' }}>No upcoming events.</div>}
          {active.map((c) => {
            const r = remaining(c.deadline, now);
            const total = new Date(c.deadline).getTime() - new Date(c.createdAt).getTime();
            const pct = total > 0 ? Math.min(100, ((now - new Date(c.createdAt).getTime()) / total) * 100) : 100;
            return (
              <div key={c.id} className="card">
                <div className="card-title">
                  <h2 className="truncate">{c.title}</h2>
                  <RowMenu label={`Options for ${c.title}`}>
                    {(close) => (
                      <>
                        <MenuItem close={close} onClick={() => setEditing(c)}>Edit</MenuItem>
                        <MenuItem close={close} danger onClick={() => confirm('Delete this countdown?') && useData.getState().deleteCountdown(c.id)}>Delete</MenuItem>
                      </>
                    )}
                  </RowMenu>
                </div>
                <div className="row" style={{ alignItems: 'baseline', gap: 6 }}>
                  <span style={{ fontSize: 40, fontWeight: 600, letterSpacing: '-0.03em' }} className="num">{r.days}</span>
                  <span className="muted">{r.days === 1 ? 'day' : 'days'}</span>
                  <span className="num muted" style={{ marginLeft: 'auto' }}>
                    {String(r.hours).padStart(2, '0')}:{String(r.minutes).padStart(2, '0')}:{String(r.seconds).padStart(2, '0')}
                  </span>
                </div>
                <div className="progress" style={{ margin: '12px 0 8px' }}><div style={{ width: `${pct}%` }} /></div>
                <p className="small muted">{formatDateTime(c.deadline)}</p>
                {c.note && <p className="small" style={{ marginTop: 6 }}>{c.note}</p>}
              </div>
            );
          })}
        </div>
      )}

      {view === 'timeline' && (
        <div className="card" style={{ padding: 24 }}>
          {sorted.length === 0 && <div className="empty">No countdowns yet.</div>}
          <div className="timeline">
            {sorted.map((c, i) => {
              const r = remaining(c.deadline, now);
              return (
                <div key={c.id}>
                  {i === nowIdx && <div className="tl-now">Today</div>}
                  <div className={r.past ? 'tl-item past' : 'tl-item'}>
                    <span className="tl-dot" />
                    <div className="row between">
                      <h3>{c.title}</h3>
                      <span className="small muted">{r.past ? `Reached ${r.days} days ago` : `In ${r.days} days`}</span>
                    </div>
                    <p className="small muted">{formatDateTime(c.deadline)}</p>
                    {c.note && <p className="small" style={{ marginTop: 4 }}>{c.note}</p>}
                  </div>
                </div>
              );
            })}
            {sorted.length > 0 && nowIdx === -1 && <div className="tl-now">Today</div>}
          </div>
        </div>
      )}

      {editing && <CountdownEditor item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function CountdownEditor({ item, onClose }: { item: Countdown | null; onClose: () => void }) {
  const { addCountdown, updateCountdown, deleteCountdown } = useData.getState();
  // a new countdown is kept as a draft; changes to an existing one are saved as you type
  const [draft, setDraft, clearDraft] = useDraft('countdown:new', { title: '', deadline: '', note: '' });
  const [local, setLocal] = useState({ title: item?.title ?? '', deadline: item ? toLocalInput(item.deadline) : '', note: item?.note ?? '' });
  const { title, deadline, note } = item ? local : draft;
  const [err, setErr] = useState('');
  const change = (p: Partial<typeof local>) => {
    if (!item) return setDraft(p);
    const n = { ...local, ...p };
    setLocal(n);
    const d = new Date(n.deadline);
    if (n.title.trim() && n.deadline && !isNaN(d.getTime())) { updateCountdown(item.id, { title: n.title.trim(), deadline: d.toISOString(), note: n.note.trim() || undefined }); setErr(''); }
  };
  const setTitle = (title: string) => change({ title });
  const setDeadline = (deadline: string) => change({ deadline });
  const setNote = (note: string) => change({ note });

  const save = (e?: FormEvent) => {
    e?.preventDefault();
    const d = new Date(deadline);
    if (!title.trim()) return setErr('Please enter a title.');
    if (!deadline || isNaN(d.getTime())) return setErr('Please set a deadline.');
    const p = { title: title.trim(), deadline: d.toISOString(), note: note.trim() || undefined };
    if (item) updateCountdown(item.id, p);
    else { addCountdown(p); clearDraft(); }
    onClose();
  };

  return (
    <Modal
      title={item ? 'Edit countdown' : 'New countdown'}
      onClose={onClose}
      footer={
        <>
          {item && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { if (confirm('Delete this countdown?')) { deleteCountdown(item.id); onClose(); } }}>Delete</button>}
          {!item && <button className="btn" onClick={() => { clearDraft(); onClose(); }}>Discard</button>}
          <button className="btn primary" onClick={() => (item ? onClose() : save())}>{item ? 'Done' : 'Add countdown'}</button>
        </>
      }
    >
      <form onSubmit={save}>
        <div className="field"><label className="label">Event</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus placeholder="e.g. Final examination" /></div>
        <div className="field"><label className="label">Deadline</label><input className="input" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></div>
        <div className="field"><label className="label">Note</label><textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" /></div>
        {err && <p className="error">{err}</p>}
      </form>
    </Modal>
  );
}
