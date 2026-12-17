import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDraft } from '../lib/draft';
import { useData } from '../store/data';
import { focusByDay } from '../store/selectors';
import { CategorySelect, Check, Modal, PageHead, Stepper, Tabs } from '../components/ui';
import { WEEKDAYS, addMonths, dayKey, formatDay, formatDuration, formatMonth, monthGrid, monthKey } from '../lib/date';
import { saveImage, useImage } from '../lib/images';
import { cx } from '../lib/util';
import { categoryLabel, type CalendarEvent, type Category } from '../store/types';
import { MenuItem, RowMenu } from '../components/RowMenu';
import { DetailsButton, DetailsPanel } from '../components/Details';

type Mode = 'events' | 'focus' | 'photos';

// Focus colours in steps of 3 hours: 0 · under 4h · 4–7h · 7–10h · 10–13h · 13–16h · 16h+
const FOCUS_LEVELS = ['0h', 'Under 4h', '4–7h', '7–10h', '10–13h', '13–16h', '16h+'];
function focusLevel(sec: number) {
  const h = sec / 3600;
  if (h <= 0) return 0;
  if (h < 4) return 1;
  return Math.min(FOCUS_LEVELS.length - 1, 2 + Math.floor((h - 4) / 3));
}

function PhotoCell({ day, imageId, today, onClick }: { day: string; imageId?: string; today: boolean; onClick: () => void }) {
  const src = useImage(imageId);
  return (
    <button className={cx('cal-cell photo', today && 'today', src && 'has-img')} onClick={onClick}>
      {src && <img src={src} alt="" />}
      <span className="d">{Number(day.slice(8))}</span>
    </button>
  );
}

export default function CalendarPage() {
  const events = useData((s) => s.events);
  const sessions = useData((s) => s.sessions);
  const photos = useData((s) => s.photos);
  const [month, setMonth] = useState(monthKey());
  const [mode, setMode] = useState<Mode>('events');
  const [selected, setSelected] = useState<string | null>(null);
  const today = dayKey();

  const cells = monthGrid(month);
  // the month picker: a year back and a year ahead of this month (and the month on screen)
  const monthChoices = useMemo(() => {
    const now = monthKey();
    const out = Array.from({ length: 25 }, (_, i) => addMonths(now, i - 12));
    if (!out.includes(month)) out.push(month);
    return out.sort();
  }, [month]);
  const focus = useMemo(() => focusByDay(sessions), [sessions]);
  const monthFocus = cells.reduce((a, d) => a + (d ? focus[d] ?? 0 : 0), 0);
  const byDay = useMemo(() => {
    const m: Record<string, typeof events> = {};
    for (const e of events) (m[e.date] ??= []).push(e);
    for (const k in m) m[k].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
    return m;
  }, [events]);

  return (
    <div className="page">
      <PageHead title="Calendar" subtitle={mode === 'focus' ? `Total focus this month: ${formatDuration(monthFocus)}` : undefined}>
        <Tabs<Mode> value={mode} onChange={setMode} options={[
          { value: 'events', label: 'Tasks & events' },
          { value: 'focus', label: 'Focus time' },
          { value: 'photos', label: 'Photos' },
        ]} />
      </PageHead>

      <div className="row wrap between" style={{ marginBottom: 12 }}>
        <div className="row">
          <h2 style={{ minWidth: 150 }}>{formatMonth(month)}</h2>
          {month !== monthKey() && <span className="chip">{month < monthKey() ? 'Past month' : 'Coming up'}</span>}
        </div>
        <div className="row wrap">
          <select className="select fit" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Pick a month">
            {monthChoices.map((m) => <option key={m} value={m}>{formatMonth(m)}</option>)}
          </select>
          <Stepper unit="month" onPrev={() => setMonth(addMonths(month, -1))} onNext={() => setMonth(addMonths(month, 1))} onReset={() => setMonth(monthKey())} resetLabel="This month" atReset={month === monthKey()} />
        </div>
      </div>

      <div className="cal">
        {WEEKDAYS.map((w) => <div key={w} className="cal-head">{w}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={i} className="cal-cell pad" />;
          const isToday = d === today;
          if (mode === 'photos') return <PhotoCell key={d} day={d} imageId={photos[d]} today={isToday} onClick={() => setSelected(d)} />;
          if (mode === 'focus') {
            const sec = focus[d] ?? 0;
            return (
              <button key={d} className={cx('cal-cell', isToday && 'today', `lvl-${focusLevel(sec)}`)} onClick={() => setSelected(d)}>
                <span className="d">{Number(d.slice(8))}</span>
                {sec > 0 && <span className="cal-focus">{formatDuration(sec)}</span>}
              </button>
            );
          }
          const evs = byDay[d] ?? [];
          return (
            <button key={d} className={cx('cal-cell', isToday && 'today')} onClick={() => setSelected(d)}>
              <span className="d">{Number(d.slice(8))}</span>
              {evs.slice(0, 3).map((e) => (
                <div key={e.id} className={cx('cal-ev', `cat-${e.category}`, e.category === 'very-important' && 'vi', e.done && 'done')}>
                  {e.time && <span className="num">{e.time} </span>}{e.title}
                </div>
              ))}
              {evs.length > 3 && <div className="small muted" style={{ marginTop: 2 }}>+{evs.length - 3} more</div>}
            </button>
          );
        })}
      </div>

      {mode === 'focus' && (
        <div className="row small muted mt">
          <span>Less</span>
          {FOCUS_LEVELS.map((label, l) => (
            <span key={l} className="row" style={{ gap: 4 }}>
              <span className={`lvl-swatch lvl-${l}`} />
              <span>{label}</span>
            </span>
          ))}
          <span>More</span>
        </div>
      )}

      {selected && mode === 'events' && <DayEvents day={selected} onClose={() => setSelected(null)} />}
      {selected && mode === 'focus' && <DayFocus day={selected} onClose={() => setSelected(null)} />}
      {selected && mode === 'photos' && <DayPhoto day={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

/** Opens Projects and brings the given project into view, ready for its first step. */
export function showProject(navigate: (to: string) => void, projectId: string) {
  navigate('/projects');
  window.setTimeout(() => {
    const el = document.getElementById(`project-${projectId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.querySelector<HTMLInputElement>('.project-step-input')?.focus({ preventScroll: true });
  }, 950);
}

function EventRow({ e, inToday, onClose }: { e: CalendarEvent; inToday: boolean; onClose: () => void }) {
  const { setEventDone, deleteEvent, eventToTodo, eventToProject, updateEvent } = useData.getState();
  const inProject = useData((s) => s.projects.some((p) => p.name === e.title));
  const inDay = useData((s) => s.todos.some((t) => t.eventId === e.id && t.date === e.date));
  const navigate = useNavigate();
  const today = dayKey();
  const [edit, setEdit] = useState<{ title: string; date: string; time: string; category: Category } | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  if (edit) {
    const save = (ev: FormEvent) => {
      ev.preventDefault();
      if (!edit.title.trim() || !edit.date) return;
      updateEvent(e.id, { title: edit.title.trim(), date: edit.date, time: edit.time || undefined, category: edit.category });
      setEdit(null);
    };
    return (
      <form className="list-item event-edit" onSubmit={save} onKeyDown={(ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); setEdit(null); } }}>
        <input className="input grow" style={{ minWidth: 160 }} value={edit.title} autoFocus aria-label="Title" onChange={(ev) => setEdit({ ...edit, title: ev.target.value })} />
        <input className="input" type="date" style={{ width: 150, flex: "none" }} value={edit.date} aria-label="Day" onChange={(ev) => setEdit({ ...edit, date: ev.target.value })} />
        <input className="input" type="time" style={{ width: 110 }} value={edit.time} aria-label="Time (optional)" onChange={(ev) => setEdit({ ...edit, time: ev.target.value })} />
        <CategorySelect className="fit" value={edit.category} onChange={(c) => c && setEdit({ ...edit, category: c })} />
        <button className="btn sm primary">Save</button>
        <button type="button" className="btn sm ghost" onClick={() => setEdit(null)}>Cancel</button>
      </form>
    );
  }

  return (
    <div className="list-item">
      <Check on={e.done} onChange={(v) => setEventDone(e.id, v)} />
      {e.time && <span className="num muted">{e.time}</span>}
      <span className={e.done ? 'grow done-text' : 'grow'}>{e.title}</span>
      <span className={cx('chip', `cat-${e.category}`, e.category === 'very-important' && 'strong')}>{categoryLabel(e.category)}</span>
      {inDay && e.date !== today && <span className="chip">In that day’s to-do</span>}
      {inToday && <span className="chip">In today’s to-do</span>}
      {e.note && <DetailsButton open={showDetails} onClick={() => setShowDetails(!showDetails)} />}
      {inProject && <span className="chip">Project</span>}
      <RowMenu label={`Options for ${e.title}`}>
        {(close) => (
          <>
            <MenuItem close={close} onClick={() => setShowDetails(true)}>{e.note ? 'Details' : 'Add details'}</MenuItem>
            <MenuItem close={close} onClick={() => setEdit({ title: e.title, date: e.date, time: e.time ?? '', category: e.category })}>Edit</MenuItem>
            {!inToday && <MenuItem close={close} onClick={() => eventToTodo(e.id, today)}>Add to today’s to-do</MenuItem>}
            {e.date !== today && !inDay && <MenuItem close={close} onClick={() => eventToTodo(e.id, e.date)}>Add to the to-do of {formatDay(e.date, { day: 'numeric', month: 'short' })}</MenuItem>}
            <MenuItem close={close} onClick={() => { const id = eventToProject(e.id); if (id) { onClose(); showProject(navigate, id); } }}>{inProject ? 'Open project' : 'Add to projects'}</MenuItem>
            <MenuItem close={close} danger onClick={() => deleteEvent(e.id)}>Delete</MenuItem>
          </>
        )}
      </RowMenu>
      {showDetails && <DetailsPanel text={e.note ?? ''} editable onChange={(v) => updateEvent(e.id, { note: v || undefined })} onClose={() => setShowDetails(false)} />}
    </div>
  );
}

function DayEvents({ day, onClose }: { day: string; onClose: () => void }) {
  const events = useData((s) => s.events).filter((e) => e.date === day);
  const todos = useData((s) => s.todos);
  const { addEvent } = useData.getState();
  // what is typed in the add box is kept until it is added
  const [form, setForm] = useDraft(`event:add:${day}`, { title: '', category: '' as Category | '', time: '' });
  const { title, category, time } = form;
  const setTitle = (title: string) => setForm({ title });
  const setCategory = (category: Category | '') => setForm({ category });
  const setTime = (time: string) => setForm({ time });
  const [err, setErr] = useState('');
  const today = dayKey();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setErr('Please enter a title.');
    if (!category) return setErr('Please select a category.');
    addEvent({ title: title.trim(), date: day, category, time: time || undefined });
    setTitle('');
    setTime('');
    setErr('');
  };

  return (
    <Modal title={formatDay(day)} onClose={onClose} wide>
      {events.length === 0 && <div className="empty">Nothing on this day.</div>}
      {events.sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99')).map((e) => {
        const inToday = todos.some((t) => t.eventId === e.id && t.date === today);
        return <EventRow key={e.id} e={e} inToday={inToday} onClose={onClose} />;
      })}
      <form className="mt" onSubmit={submit}>
        <div className="row wrap">
          <input className="input grow" style={{ minWidth: 180 }} placeholder="New task or event" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          <CategorySelect className="fit" value={category} onChange={setCategory} />
          <input className="input" type="time" style={{ width: 110 }} value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time (optional)" />
          <button className="btn primary">Add</button>
        </div>
        {err && <p className="error" style={{ marginTop: 8 }}>{err}</p>}
      </form>
    </Modal>
  );
}

function DayFocus({ day, onClose }: { day: string; onClose: () => void }) {
  const sessions = useData((s) => s.sessions).filter((s) => s.date === day);
  const total = sessions.reduce((a, s) => a + s.durationSec, 0);
  return (
    <Modal title={formatDay(day)} onClose={onClose}>
      <div className="stat"><span className="label">Total focus time</span><span className="value">{formatDuration(total)}</span></div>
      <div className="mt">
        {sessions.length === 0 && <div className="empty">No sessions recorded.</div>}
        {sessions.map((s) => (
          <div key={s.id} className="list-item">
            <span className="grow">{s.label || <span className="faint">Untitled session</span>}</span>
            <span className="num">{formatDuration(s.durationSec)}</span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function DayPhoto({ day, onClose }: { day: string; onClose: () => void }) {
  const imageId = useData((s) => s.photos[day]);
  const src = useImage(imageId);
  const setPhoto = useData.getState().setPhoto;
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      setPhoto(day, await saveImage(file, 1200));
    } catch (e) {
      alert((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <Modal
      title={formatDay(day)}
      onClose={onClose}
      footer={
        <>
          {imageId && <button className="btn danger" onClick={() => setPhoto(day, null)}>Remove photo</button>}
          <button className="btn primary" disabled={busy} onClick={() => input.current?.click()}>{imageId ? 'Replace photo' : 'Upload photo'}</button>
        </>
      }
    >
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      {src ? <img src={src} alt="" style={{ borderRadius: 8, width: '100%' }} /> : <div className="empty">No photo.</div>}
    </Modal>
  );
}
