// Collection: two kinds of keepsakes on one page.
// "For the plot": one picture and a short line, kept forever. Shuffle brings a random one back.
// Side quests: a quest made for yourself first; when it is done, it gets its picture.
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useData } from '../store/data';
import { Modal, PageHead, Tabs } from '../components/ui';
import { MenuItem, RowMenu } from '../components/RowMenu';
import { dayKey, formatDay } from '../lib/date';
import { saveImage, useImage } from '../lib/images';
import { cx } from '../lib/util';
import type { CollectionItem } from '../store/types';

type View = 'plot' | 'quest';
const shortDay = (d: string) => formatDay(d, { day: 'numeric', month: 'short', year: 'numeric' });

/** Lets the user pick a picture; returns the saved image id. */
function usePicker(onPicked: (imageId: string) => void) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try { onPicked(await saveImage(file, 1400)); } catch (e) { alert((e as Error).message); }
    setBusy(false);
    if (input.current) input.current.value = '';
  };
  const el = <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />;
  return { el, open: () => input.current?.click(), busy };
}

function Picture({ imageId, alt, className }: { imageId?: string; alt: string; className?: string }) {
  const src = useImage(imageId);
  if (!imageId) return <div className={cx('keep-img empty-img', className)}><span>No picture yet</span></div>;
  return <div className={cx('keep-img', className)}>{src ? <img src={src} alt={alt} /> : <span className="faint small">Loading…</span>}</div>;
}

function KeepCard({ item, onOpen }: { item: CollectionItem; onOpen: () => void }) {
  return (
    <button type="button" className={cx('keep-card', item.kind === 'quest' && 'quest')} onClick={onOpen}>
      <Picture imageId={item.imageId} alt={item.title} />
      <span className="keep-caption">{item.title}</span>
      <span className="keep-meta small muted">
        {item.kind === 'quest' && <span className="chip">Side quest</span>}
        {shortDay(item.kind === 'quest' ? item.doneAt ?? item.date : item.date)}
      </span>
    </button>
  );
}

/** A card opened large: read it, change the line, the day or the picture, or delete it. */
function CardModal({ item, onClose, footerExtra }: { item: CollectionItem; onClose: () => void; footerExtra?: ReactNode }) {
  const { updateCollectionItem, setCollectionImage, deleteCollectionItem } = useData.getState();
  const picker = usePicker((id) => setCollectionImage(item.id, id));
  const [edit, setEdit] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [note, setNote] = useState(item.note ?? '');
  const [date, setDate] = useState(item.kind === 'quest' ? item.doneAt ?? item.date : item.date);
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    updateCollectionItem(item.id, item.kind === 'quest'
      ? { title: title.trim(), note: note.trim() || undefined, ...(item.done ? { doneAt: date || undefined } : {}) }
      : { title: title.trim(), date: date || item.date });
    setEdit(false);
  };
  return (
    <Modal title={item.kind === 'quest' ? 'Side quest' : 'For the plot'} onClose={onClose} wide
      footer={<>
        {footerExtra}
        <button className="btn danger" onClick={() => { if (confirm('Delete this card for good?')) { deleteCollectionItem(item.id); onClose(); } }}>Delete</button>
        <button className="btn" disabled={picker.busy} onClick={picker.open}>{item.imageId ? 'Replace picture' : 'Add picture'}</button>
        {!edit && <button className="btn primary" onClick={() => setEdit(true)}>Edit</button>}
      </>}>
      {picker.el}
      <Picture imageId={item.imageId} alt={item.title} className="large" />
      {edit ? (
        <form className="stack mt" onSubmit={save}>
          <input className="input" value={title} autoFocus onChange={(e) => setTitle(e.target.value)} aria-label={item.kind === 'quest' ? 'Quest' : 'Caption'} />
          {item.kind === 'quest' && <textarea className="input" rows={2} placeholder="Details" value={note} onChange={(e) => setNote(e.target.value)} />}
          {(item.kind === 'plot' || item.done) && <input className="input" type="date" style={{ width: 190 }} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Day" />}
          <div className="row"><button className="btn primary sm">Save</button><button type="button" className="btn sm ghost" onClick={() => setEdit(false)}>Cancel</button></div>
        </form>
      ) : (
        <div className="mt">
          <p className="keep-big-caption">{item.title}</p>
          {item.note && <p className="muted" style={{ whiteSpace: 'pre-wrap' }}>{item.note}</p>}
          <p className="small muted">
            {item.kind === 'quest' ? (item.done ? `Done on ${formatDay(item.doneAt ?? item.date)}` : `Started ${formatDay(item.date)}`) : formatDay(item.date)}
          </p>
        </div>
      )}
    </Modal>
  );
}

function PlotTab({ onOpen }: { onOpen: (id: string) => void }) {
  const items = useData((s) => s.collection);
  const addCollectionItem = useData.getState().addCollectionItem;
  const [caption, setCaption] = useState('');
  const [date, setDate] = useState(dayKey());
  const [imageId, setImageId] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const picker = usePicker(setImageId);
  const plots = useMemo(() => items.filter((c) => c.kind === 'plot').sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [items]);

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!imageId) return setErr('Pick a picture first.');
    if (!caption.trim()) return setErr('Write a short line about it.');
    addCollectionItem({ kind: 'plot', title: caption.trim(), imageId, date: date || dayKey() });
    setCaption(''); setImageId(null); setDate(dayKey()); setErr('');
  };

  return (
    <>
      <form className="card keep-add" onSubmit={add}>
        {picker.el}
        <button type="button" className="keep-add-pic" onClick={picker.open} disabled={picker.busy} aria-label="Choose a picture">
          {imageId ? <Picture imageId={imageId} alt="New card" /> : <span>{picker.busy ? 'Saving…' : '+ Picture'}</span>}
        </button>
        <div className="stack grow" style={{ gap: 8 }}>
          <input className="input" placeholder="A short line: what happened, for the plot" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200} />
          <div className="row wrap">
            <input className="input" type="date" style={{ width: 190, flex: 'none' }} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Day" />
            <button className="btn primary">Keep it</button>
            {err && <span className="error small">{err}</span>}
          </div>
        </div>
      </form>
      {plots.length === 0 ? <div className="empty mt">Nothing kept yet. Strange, funny or lovely moments go here.</div> : (
        <div className="keep-grid mt">{plots.map((c) => <KeepCard key={c.id} item={c} onOpen={() => onOpen(c.id)} />)}</div>
      )}
    </>
  );
}

function QuestRow({ q, onOpen, onDone }: { q: CollectionItem; onOpen: () => void; onDone: () => void }) {
  const deleteCollectionItem = useData.getState().deleteCollectionItem;
  return (
    <div className="list-item quest-row">
      <span className="quest-mark" aria-hidden="true">!</span>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="quest-title">{q.title}</div>
        {q.note && <div className="small muted" style={{ whiteSpace: 'pre-wrap' }}>{q.note}</div>}
      </div>
      <span className="small muted num">{shortDay(q.date)}</span>
      <button className="btn sm primary" onClick={onDone}>Done</button>
      <RowMenu label={`Options for ${q.title}`}>
        {(close) => (
          <>
            <MenuItem close={close} onClick={onOpen}>Edit</MenuItem>
            <MenuItem close={close} danger onClick={() => deleteCollectionItem(q.id)}>Delete</MenuItem>
          </>
        )}
      </RowMenu>
    </div>
  );
}

/** Finishing a quest: add its picture (it can also be added later). */
function FinishQuest({ q, onClose }: { q: CollectionItem; onClose: () => void }) {
  const { updateCollectionItem, setCollectionImage } = useData.getState();
  const [imageId, setImageId] = useState<string | null>(null);
  const [date, setDate] = useState(dayKey());
  const picker = usePicker(setImageId);
  const finish = () => {
    if (imageId) setCollectionImage(q.id, imageId);
    updateCollectionItem(q.id, { done: true, doneAt: date || dayKey() });
    onClose();
  };
  return (
    <Modal title="Quest complete" onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={finish} disabled={picker.busy}>{imageId ? 'Save' : 'Save without picture'}</button></>}>
      {picker.el}
      <p><strong>{q.title}</strong></p>
      <button type="button" className="keep-add-pic wide mt" onClick={picker.open} disabled={picker.busy}>
        {imageId ? <Picture imageId={imageId} alt={q.title} /> : <span>{picker.busy ? 'Saving…' : '+ Add the picture'}</span>}
      </button>
      <label className="row mt small muted">Done on <input className="input" type="date" style={{ width: 190 }} value={date} onChange={(e) => setDate(e.target.value)} /></label>
    </Modal>
  );
}

function QuestTab({ onOpen }: { onOpen: (id: string) => void }) {
  const items = useData((s) => s.collection);
  const addCollectionItem = useData.getState().addCollectionItem;
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [finishing, setFinishing] = useState<string | null>(null);
  const open = items.filter((c) => c.kind === 'quest' && !c.done).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const done = items.filter((c) => c.kind === 'quest' && c.done).sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''));
  const finishingItem = items.find((c) => c.id === finishing);

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addCollectionItem({ kind: 'quest', title: title.trim(), note: note.trim() || undefined });
    setTitle(''); setNote('');
  };

  return (
    <>
      <form className="card stack" style={{ gap: 8 }} onSubmit={add}>
        <div className="row wrap">
          <input className="input grow" style={{ minWidth: 200 }} placeholder="New side quest, e.g. Try every bakery on my street" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button className="btn primary">Add quest</button>
        </div>
        <input className="input" placeholder="Details (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      </form>

      <div className="card mt">
        <div className="card-title"><h2>Open quests</h2><span className="small muted num">{open.length}</span></div>
        {open.length === 0 ? <div className="empty">No open quests. Give yourself one.</div>
          : open.map((q) => <QuestRow key={q.id} q={q} onOpen={() => onOpen(q.id)} onDone={() => setFinishing(q.id)} />)}
      </div>

      <h2 className="mt">Completed <span className="small muted num">{done.length}</span></h2>
      {done.length === 0 ? <div className="empty">Finished quests show up here with their picture.</div> : (
        <div className="keep-grid mt">{done.map((c) => <KeepCard key={c.id} item={c} onOpen={() => onOpen(c.id)} />)}</div>
      )}

      {finishingItem && <FinishQuest q={finishingItem} onClose={() => setFinishing(null)} />}
    </>
  );
}

export default function Collection() {
  const items = useData((s) => s.collection);
  const updateCollectionItem = useData.getState().updateCollectionItem;
  const [view, setView] = useState<View>('plot');
  const [openId, setOpenId] = useState<string | null>(null);
  const [shuffleId, setShuffleId] = useState<string | null>(null);
  const opened = items.find((c) => c.id === openId);
  // memories to shuffle through: every plot card, and finished quests with a picture
  const memories = items.filter((c) => c.kind === 'plot' || (c.done && c.imageId));
  const shuffled = items.find((c) => c.id === shuffleId);
  const shuffle = () => {
    if (!memories.length) return;
    const others = memories.length > 1 ? memories.filter((c) => c.id !== shuffleId) : memories;
    setShuffleId(others[Math.floor(Math.random() * others.length)].id);
  };
  const plotCount = items.filter((c) => c.kind === 'plot').length;
  const questDone = items.filter((c) => c.kind === 'quest' && c.done).length;
  const questAll = items.filter((c) => c.kind === 'quest').length;

  return (
    <div className="page">
      <PageHead title="Collection" subtitle={`${plotCount} kept for the plot · ${questDone} of ${questAll} side quests done`}>
        <button className="btn" onClick={shuffle} disabled={!memories.length}>Shuffle a memory</button>
      </PageHead>
      <Tabs<View> value={view} onChange={setView} options={[{ value: 'plot', label: 'For the plot' }, { value: 'quest', label: 'Side quests' }]} />
      <div className="mt">
        {view === 'plot' ? <PlotTab onOpen={setOpenId} /> : <QuestTab onOpen={setOpenId} />}
      </div>

      {opened && <CardModal key={opened.id} item={opened} onClose={() => setOpenId(null)}
        footerExtra={opened.kind === 'quest' && opened.done
          ? <button className="btn ghost" onClick={() => { updateCollectionItem(opened.id, { done: false, doneAt: undefined }); setOpenId(null); }}>Not done yet</button>
          : undefined} />}

      {shuffled && (
        <Modal title="A memory" onClose={() => setShuffleId(null)} wide
          footer={<><button className="btn ghost" onClick={() => { setShuffleId(null); setOpenId(shuffled.id); }}>Open card</button><button className="btn primary" onClick={shuffle} disabled={memories.length < 2}>Another one</button></>}>
          <div className={cx('shuffle-card', shuffled.kind === 'quest' && 'quest')}>
            <Picture imageId={shuffled.imageId} alt={shuffled.title} className="large" />
            <p className="keep-big-caption mt">{shuffled.title}</p>
            <p className="small muted">{shuffled.kind === 'quest' ? 'Side quest · ' : ''}{formatDay(shuffled.kind === 'quest' ? shuffled.doneAt ?? shuffled.date : shuffled.date)}</p>
          </div>
        </Modal>
      )}
    </div>
  );
}
