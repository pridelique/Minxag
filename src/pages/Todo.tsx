import { useMemo, useState, type FormEvent } from 'react';
import { bucketCategory, todoDetails, todoDetailsMap, useData } from '../store/data';
import { DetailsButton, DetailsPanel } from '../components/Details';
import { Chevron, CategorySelect, Check, PageHead, SlotSelect } from '../components/ui';
import { MenuItem, RowMenu, TodoMenu } from '../components/RowMenu';
import { useDraft } from '../lib/draft';
import { addDays, dayKey, formatDay } from '../lib/date';
import { CATEGORIES, SLOTS, categoryLabel, type BucketItem, type Category, type Slot, type Todo } from '../store/types';

export function TodoRow({ t, compact }: { t: Todo; compact?: boolean }) {
  const { setTodoDone, updateTodo, setTodoDetails } = useData.getState();
  const details = useData((s) => todoDetails(s, t));
  const [showDetails, setShowDetails] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(t.title);
  // saved as you type; Esc puts the old name back
  const [before, setBefore] = useState(t.title);
  const type = (v: string) => { setDraft(v); if (v.trim()) updateTodo(t.id, { title: v.trim() }); };
  const save = () => { if (!draft.trim()) updateTodo(t.id, { title: before }); setEditing(false); };
  const startEdit = () => { setBefore(t.title); setDraft(t.title); setEditing(true); };
  return (
    <div className="list-item">
      <Check on={t.done} onChange={(v) => setTodoDone(t.id, v)} />
      {editing ? (
        <input className="input grow todo-rename" value={draft} autoFocus aria-label="New name" onChange={(e) => type(e.target.value)} onBlur={save}
          onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { updateTodo(t.id, { title: before }); setEditing(false); } }} onFocus={(e) => e.target.select()} />
      ) : (
        <span className={t.done ? 'grow done-text' : 'grow'} onDoubleClick={() => { if (!compact) startEdit(); }}>{t.title}</span>
      )}
      {details && <DetailsButton open={showDetails} onClick={() => setShowDetails(!showDetails)} />}
      {t.category === 'very-important' ? <span className="chip strong">Very important</span> : <span className={`chip cat-${t.category}`}>{categoryLabel(t.category)}</span>}
      {!compact && t.source === 'carried' && <span className="chip">From yesterday</span>}
      {!compact && t.eventId && <span className="chip">In calendar</span>}
      {!compact && <TodoMenu t={t} onRename={startEdit} onDetails={() => setShowDetails(true)} hasDetails={!!details} />}
      {/* details can be written here on the To-do page; on the Dashboard they are read-only */}
      {showDetails && (details || !compact) && <DetailsPanel text={details} editable={!compact} onChange={(v) => setTodoDetails(t.id, v)} onClose={() => setShowDetails(false)} />}
    </div>
  );
}

const CAT_ORDER: Record<Category, number> = { 'very-important': 0, task: 1, event: 2, others: 3 };

function BucketRow({ b }: { b: BucketItem }) {
  const { toggleBucket, deleteBucket, renameBucket, setBucketDetails, bucketToToday, setBucketCategory } = useData.getState();
  const details = useData((s) => todoDetailsMap(s.prefs)[b.id] ?? '');
  const category = useData((s) => bucketCategory(s.prefs, b.id));
  const [showDetails, setShowDetails] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(b.title);
  const [before, setBefore] = useState(b.title);
  const type = (v: string) => { setDraft(v); if (v.trim()) renameBucket(b.id, v.trim()); };
  const save = () => { if (!draft.trim()) renameBucket(b.id, before); setEditing(false); };
  const startEdit = () => { setBefore(b.title); setDraft(b.title); setEditing(true); };
  return (
    <div className="list-item">
      <Check on={b.done} onChange={() => toggleBucket(b.id)} />
      {editing ? (
        <input className="input grow todo-rename" value={draft} autoFocus aria-label="New name" onChange={(e) => type(e.target.value)} onBlur={save}
          onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { renameBucket(b.id, before); setEditing(false); } }} onFocus={(e) => e.target.select()} />
      ) : (
        <span className={b.done ? 'grow done-text' : 'grow'} onDoubleClick={startEdit}>{b.title}</span>
      )}
      {details && <DetailsButton open={showDetails} onClick={() => setShowDetails(!showDetails)} />}
      {category === 'very-important' ? <span className="chip strong">Very important</span> : <span className={`chip cat-${category}`}>{categoryLabel(category)}</span>}
      <RowMenu label={`Options for ${b.title}`}>
        {(close) => (
          <>
            <div className="row-menu-label">Category</div>
            <div className="row-menu-pills">
              {CATEGORIES.map((c) => (
                <button key={c.value} type="button" role="menuitemradio" aria-checked={category === c.value} className={'tab' + (category === c.value ? ' active' : '')} onClick={() => setBucketCategory(b.id, c.value)}>{c.label}</button>
              ))}
            </div>
            <div className="row-menu-sep" />
            {!b.done && <MenuItem close={close} onClick={() => bucketToToday(b.id)}>Move to today</MenuItem>}
            <MenuItem close={close} onClick={() => setShowDetails(true)}>{details ? 'Details' : 'Add details'}</MenuItem>
            <MenuItem close={close} onClick={startEdit}>Rename</MenuItem>
            <MenuItem close={close} danger onClick={() => deleteBucket(b.id)}>Delete</MenuItem>
          </>
        )}
      </RowMenu>
      {showDetails && <DetailsPanel text={details} editable onChange={(v) => setBucketDetails(b.id, v)} onClose={() => setShowDetails(false)} />}
    </div>
  );
}

type NowFrom = Slot | 'bucket';
interface NowPick { day: string; id: string | null; from: NowFrom[]; kind?: 'todo' | 'bucket' }

/** "Now": empty until you ask it to pick one thing for you, at random, from the boxes you tick. */
function NowCard({ day }: { day: string }) {
  const todos = useData((s) => s.todos);
  const bucket = useData((s) => s.bucket);
  const saved = useData((s) => s.prefs?.now as NowPick | undefined);
  const pick: NowPick = saved && saved.day === day ? saved : { day, id: null, from: saved?.from ?? ['morning', 'afternoon', 'night', 'later'] };
  const save = (p: Partial<NowPick>) => useData.setState((s) => ({ prefs: { ...s.prefs, now: { ...pick, ...p } } }));

  const pool = [
    ...todos.filter((t) => t.date === day && !t.done && pick.from.includes(t.slot)).map((t) => ({ id: t.id, kind: 'todo' as const })),
    ...(pick.from.includes('bucket') ? bucket.filter((b) => !b.done).map((b) => ({ id: b.id, kind: 'bucket' as const })) : []),
  ];
  const current = pick.id
    ? pick.kind === 'bucket' ? bucket.find((b) => b.id === pick.id) : todos.find((t) => t.id === pick.id)
    : undefined;
  const roll = () => {
    const others = pool.filter((x) => x.id !== pick.id);
    const list = others.length ? others : pool;
    if (!list.length) return save({ id: null });
    const next = list[Math.floor(Math.random() * list.length)];
    save({ id: next.id, kind: next.kind });
  };
  const toggle = (f: NowFrom) => save({ from: pick.from.includes(f) ? pick.from.filter((x) => x !== f) : [...pick.from, f] });
  const done = current && 'slot' in current ? current.done : current?.done;

  return (
    <div className="card now-card mt">
      <div className="card-title">
        <h2>Now</h2>
        <button className="btn sm primary" onClick={roll} disabled={!pool.length}>{current ? 'Pick another' : 'Pick for me'}</button>
      </div>
      {current ? (
        <div className={'now-pick' + (done ? ' done' : '')}>
          <span className={done ? 'grow done-text' : 'grow'}>{current.title}</span>
          {'slot' in current && <span className="chip">{SLOTS.find((x) => x.value === current.slot)?.label}</span>}
          {'slot' in current ? null : <span className="chip">Bucket list</span>}
          <button className="btn ghost sm" onClick={() => save({ id: null })}>Clear</button>
        </div>
      ) : (
        <div className="empty">{pool.length ? 'Nothing picked yet.' : 'Nothing to pick.'}</div>
      )}
      <div className="row wrap mt" role="group" aria-label="Pick from">
        <span className="small muted">Pick from</span>
        {[...SLOTS.map((x) => ({ value: x.value as NowFrom, label: x.label })), { value: 'bucket' as NowFrom, label: 'Bucket list' }].map((o) => (
          <button key={o.value} type="button" className={'tab' + (pick.from.includes(o.value) ? ' active' : '')} aria-pressed={pick.from.includes(o.value)} onClick={() => toggle(o.value)}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

export default function TodoPage() {
  const todos = useData((s) => s.todos);
  const events = useData((s) => s.events);
  const bucket = useData((s) => s.bucket);
  const { addTodo, carryOver, importEvents, addBucket } = useData.getState();

  const [day, setDay] = useState(dayKey());
  const [slotFilter, setSlotFilter] = useState<Slot | 'all'>('all');
  const [catFilter, setCatFilter] = useState<Category | 'all'>('all');
  // what is typed in the add boxes is kept until it is added
  const [form, setForm] = useDraft('todo:add', { title: '', category: '' as Category | '', slot: 'later' as Slot, bucket: '', bucketCat: 'others' as Category });
  const { title, category, slot, bucket: bucketTitle } = form;
  const bucketCat = form.bucketCat ?? 'others';
  const prefs = useData((s) => s.prefs);
  const [bucketFilter, setBucketFilter] = useState<Category | 'all'>('all');
  const setTitle = (title: string) => setForm({ title });
  const setCategory = (category: Category | '') => setForm({ category });
  const setSlot = (slot: Slot) => setForm({ slot });
  const setBucketTitle = (bucket: string) => setForm({ bucket });
  const [msg, setMsg] = useState('');

  const dayTodos = todos.filter((t) => t.date === day);
  const filtered = dayTodos.filter((t) => (slotFilter === 'all' || t.slot === slotFilter) && (catFilter === 'all' || t.category === catFilter));
  const yesterdayPending = todos.filter((t) => t.date === addDays(day, -1) && !t.done).length;
  const linked = useMemo(() => new Set(dayTodos.map((t) => t.eventId).filter(Boolean)), [dayTodos]);
  const importable = events.filter((e) => e.date === day && !linked.has(e.id)).length;
  const doneCount = dayTodos.filter((t) => t.done).length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (!category) return setMsg('Please select a category before adding the item.');
    addTodo({ title: title.trim(), category, slot, date: day });
    setTitle('');
    setMsg('');
  };

  const flash = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 3000);
  };

  return (
    <div className="page">
      <PageHead title="To-do" subtitle={`${formatDay(day)} · ${doneCount} of ${dayTodos.length} completed`}>
        <button className="btn ghost icon" onClick={() => setDay(addDays(day, -1))} aria-label="Previous day"><Chevron dir="left" /></button>
        <button className="btn sm" onClick={() => setDay(dayKey())} disabled={day === dayKey()}>Today</button>
        <button className="btn ghost icon" onClick={() => setDay(addDays(day, 1))} aria-label="Next day"><Chevron dir="right" /></button>
      </PageHead>

      <form className="card" onSubmit={submit}>
        <div className="row wrap">
          <input className="input grow" style={{ minWidth: 140 }} placeholder="Add a new item" value={title} onChange={(e) => setTitle(e.target.value)} />
          <CategorySelect className="fit" value={category} onChange={setCategory} />
          <SlotSelect className="fit" value={slot} onChange={setSlot} />
          <button className="btn primary">Add</button>
        </div>
        <div className="row wrap mt">
          <button type="button" className="btn sm" disabled={!yesterdayPending} onClick={() => flash(`${carryOver(addDays(day, -1), day)} item(s) carried over from the previous day.`)}>
            Carry over unfinished ({yesterdayPending})
          </button>
          <button type="button" className="btn sm" disabled={!importable} onClick={() => flash(`${importEvents(day)} item(s) imported from the calendar.`)}>
            Import from calendar ({importable})
          </button>
          {msg && <span className="small muted">{msg}</span>}
        </div>
      </form>

      <NowCard day={day} />

      <div className="row wrap between mt">
        <div className="row wrap">
          <span className="small muted">Time</span>
          <select className="select fit" value={slotFilter} onChange={(e) => setSlotFilter(e.target.value as Slot | 'all')}>
            <option value="all">All</option>
            {SLOTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <span className="small muted">Category</span>
          <select className="select fit" value={catFilter} onChange={(e) => setCatFilter(e.target.value as Category | 'all')}>
            <option value="all">All</option>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-2 mt" style={{ alignItems: 'start' }}>
        <div className="stack" style={{ gap: 16 }}>
          {SLOTS.filter((s) => slotFilter === 'all' || s.value === slotFilter).map((s) => {
            const items = filtered
              .filter((t) => t.slot === s.value)
              .sort((a, b) => Number(a.done) - Number(b.done) || Number(b.category === 'very-important') - Number(a.category === 'very-important'));
            return (
              <div key={s.value} className="card">
                <div className="card-title"><h2>{s.label}</h2><span className="small muted num">{items.length}</span></div>
                {items.length === 0 ? <div className="empty">Nothing planned.</div> : items.map((t) => <TodoRow key={t.id} t={t} />)}
              </div>
            );
          })}
        </div>

        <div className="card">
          <div className="card-title">
            <h2>Bucket list</h2>
          </div>
          <form className="row wrap" onSubmit={(e) => { e.preventDefault(); if (bucketTitle.trim()) { addBucket(bucketTitle.trim(), bucketCat); setBucketTitle(''); } }}>
            <input className="input grow" style={{ minWidth: 160 }} placeholder="Something to do someday" value={bucketTitle} onChange={(e) => setBucketTitle(e.target.value)} />
            <CategorySelect className="fit" value={bucketCat} onChange={(c) => setForm({ bucketCat: c })} />
            <button className="btn">Add</button>
          </form>
          {bucket.length > 0 && (
            <div className="row wrap mt">
              <span className="small muted">Category</span>
              <select className="select fit" value={bucketFilter} onChange={(e) => setBucketFilter(e.target.value as Category | 'all')}>
                <option value="all">All</option>
                {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
          )}
          <div className="mt">
            {bucket.length === 0 && <div className="empty">Your bucket list is empty.</div>}
            {bucket
              .filter((b) => bucketFilter === 'all' || bucketCategory(prefs, b.id) === bucketFilter)
              .sort((a, b) => Number(a.done) - Number(b.done) || CAT_ORDER[bucketCategory(prefs, a.id)] - CAT_ORDER[bucketCategory(prefs, b.id)])
              .map((b) => <BucketRow key={b.id} b={b} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
