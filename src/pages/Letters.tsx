import { useState } from 'react';
import { useData } from '../store/data';
import { Modal, PageHead } from '../components/ui';
import { addDays, dayKey, dayOf, formatDateTime, formatDay } from '../lib/date';
import type { Letter } from '../store/types';
import { useDraft, useHasDraft } from '../lib/draft';
import { MenuItem, RowMenu } from '../components/RowMenu';

export default function Letters() {
  const letters = useData((s) => s.letters);
  const deleteLetter = useData.getState().deleteLetter;
  const [writing, setWriting] = useState(false);
  const [readingId, setReadingId] = useState<string | null>(null);
  const reading = letters.find((l) => l.id === readingId) ?? null;
  const setReading = (l: Letter | null) => setReadingId(l?.id ?? null);
  const [renaming, setRenaming] = useState<Letter | null>(null);
  const [sealing, setSealing] = useState<Letter | null>(null);
  const today = dayKey();
  const sealed = letters.filter((l) => l.openAt && l.openAt > today).length;
  const hasDraft = useHasDraft('letter:new');

  return (
    <div className="page">
      <PageHead title="Letters to my future self" subtitle={`${letters.length} letters written · ${sealed} still sealed`}>
        <button className="btn primary" onClick={() => setWriting(true)}>{hasDraft ? 'Continue your letter' : 'Write a letter'}</button>
      </PageHead>

      {letters.length === 0 && <div className="card empty" style={{ padding: 48 }}>No letters yet. Write one to your future self.</div>}

      <div className="grid grid-3">
        {letters.map((l) => {
          const locked = !!l.openAt && l.openAt > today;
          return (
            <div key={l.id} className="letter-card">
            <button className={locked ? 'letter sealed' : 'letter'} onClick={() => !locked && setReading(l)} aria-disabled={locked}>
              <div className="row between" style={{ marginBottom: 6 }}>
                <span className="chip">{locked ? 'Sealed' : 'Open'}</span>
                <span className="small muted">{formatDay(dayOf(l.writtenAt), { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </div>
              <h3 className="truncate">{l.title || 'Untitled letter'}</h3>
              <p className="small muted" style={{ marginTop: 4 }}>
                {locked ? `Opens ${formatDay(l.openAt!, { day: 'numeric', month: 'long', year: 'numeric' })}` : l.body.slice(0, 80) + (l.body.length > 80 ? '…' : '')}
              </p>
            </button>
            {/* renaming works on sealed letters too: only the title changes, the letter stays sealed */}
            <div className="letter-menu">
              <RowMenu label={`Options for ${l.title || 'Untitled letter'}`}>
                {(close) => (
                  <>
                    <MenuItem close={close} onClick={() => setRenaming(l)}>Rename</MenuItem>
                    <MenuItem close={close} onClick={() => setSealing(l)}>{l.openAt ? 'Change seal date' : 'Seal letter'}</MenuItem>
                    <MenuItem close={close} danger onClick={() => confirm('Delete this letter permanently?') && deleteLetter(l.id)}>Delete</MenuItem>
                  </>
                )}
              </RowMenu>
            </div>
            </div>
          );
        })}
      </div>

      {writing && <LetterWriter onClose={() => setWriting(false)} />}
      {renaming && <RenameLetter letter={renaming} onClose={() => setRenaming(null)} />}
      {sealing && <SealDate letter={sealing} onClose={() => setSealing(null)} />}
      {reading && (
        <Modal
          title={reading.title || 'Untitled letter'}
          onClose={() => setReading(null)}
          wide
          footer={<>
            <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { if (confirm('Delete this letter permanently?')) { deleteLetter(reading.id); setReading(null); } }}>Delete</button>
            <button className="btn" onClick={() => setSealing(reading)}>{reading.openAt ? 'Change seal date' : 'Seal again'}</button>
            <button className="btn" onClick={() => setRenaming(reading)}>Rename</button>
          </>}
        >
          <p className="small muted" style={{ marginBottom: 16 }}>Written on {formatDateTime(reading.writtenAt)}</p>
          <div className="letter-body">{reading.body}</div>
        </Modal>
      )}
    </div>
  );
}

function RenameLetter({ letter, onClose }: { letter: Letter; onClose: () => void }) {
  const renameLetter = useData.getState().renameLetter;
  const [title, setTitle] = useState(letter.title);
  const save = () => { renameLetter(letter.id, title.trim()); onClose(); };
  return (
    <Modal title="Rename letter" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save</button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <input className="input" placeholder="Untitled letter" aria-label="Letter title" value={title} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setTitle(e.target.value)} />
      </form>
    </Modal>
  );
}

/** Change when a letter opens: pick another date, seal an open letter again, or remove the seal. */
function SealDate({ letter, onClose }: { letter: Letter; onClose: () => void }) {
  const setLetterOpenAt = useData.getState().setLetterOpenAt;
  const today = dayKey();
  const [seal, setSeal] = useState(true);
  const [openAt, setOpenAt] = useState(letter.openAt && letter.openAt > today ? letter.openAt : addDays(today, 365));
  const [err, setErr] = useState('');
  const wasSealed = !!letter.openAt && letter.openAt > today;
  const save = () => {
    if (seal && (!openAt || openAt <= dayKey())) return setErr('The opening date must be in the future.');
    if (!seal && wasSealed && !confirm('Remove the seal? You will be able to read this letter right away.')) return;
    setLetterOpenAt(letter.id, seal ? openAt : null);
    onClose();
  };
  return (
    <Modal
      title={letter.openAt ? 'Change seal date' : 'Seal letter'}
      onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save</button></>}
    >
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <p className="small muted" style={{ marginBottom: 12 }}>
          {wasSealed ? `Now sealed until ${formatDay(letter.openAt!, { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'This letter is open now.'}
        </p>
        <div className="row wrap">
          <label className="row"><input type="checkbox" checked={seal} onChange={(e) => { setSeal(e.target.checked); setErr(''); }} /> Seal until</label>
          <input className="input" type="date" aria-label="Opening date" style={{ width: 170 }} disabled={!seal} min={addDays(today, 1)} value={openAt} onChange={(e) => { setOpenAt(e.target.value); setErr(''); }} autoFocus />
        </div>
        {err && <p className="error" style={{ marginTop: 8 }}>{err}</p>}
      </form>
    </Modal>
  );
}

function LetterWriter({ onClose }: { onClose: () => void }) {
  const addLetter = useData.getState().addLetter;
  // the letter is kept as a draft while you write: closing the window or refreshing keeps it
  const [d, setD, clear] = useDraft('letter:new', { title: '', body: '', seal: true, openAt: addDays(dayKey(), 365) });
  const { title, body, seal, openAt } = d;
  const setTitle = (title: string) => setD({ title });
  const setBody = (body: string) => setD({ body });
  const setSeal = (seal: boolean) => setD({ seal });
  const setOpenAt = (openAt: string) => setD({ openAt });
  const [err, setErr] = useState('');
  const discard = () => { if (!(title || body) || confirm('Throw away this letter?')) { clear(); onClose(); } };

  const save = () => {
    if (!body.trim()) return setErr('The letter cannot be empty.');
    if (seal && (!openAt || openAt <= dayKey())) return setErr('The opening date must be in the future.');
    addLetter({ title: title.trim(), body, openAt: seal ? openAt : null });
    clear();
    onClose();
  };

  return (
    <Modal
      title="Write a letter"
      onClose={onClose}
      wide
      footer={<><button className="btn danger" style={{ marginRight: 'auto' }} onClick={discard}>Discard</button><button className="btn" onClick={onClose}>Close</button><button className="btn primary" onClick={save}>{seal ? 'Seal letter' : 'Save letter'}</button></>}
    >
      <div className="field"><input className="input" placeholder="Title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="field"><textarea className="textarea" style={{ minHeight: 260 }} placeholder="Dear future me," value={body} onChange={(e) => setBody(e.target.value)} autoFocus /></div>
      <div className="row wrap">
        <label className="row"><input type="checkbox" checked={seal} onChange={(e) => setSeal(e.target.checked)} /> Seal until</label>
        <input className="input" type="date" style={{ width: 170 }} disabled={!seal} min={addDays(dayKey(), 1)} value={openAt} onChange={(e) => setOpenAt(e.target.value)} />
      </div>
      {err && <p className="error" style={{ marginTop: 8 }}>{err}</p>}
    </Modal>
  );
}
