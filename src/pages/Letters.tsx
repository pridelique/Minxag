import { useState } from 'react';
import { useData } from '../store/data';
import { Modal, PageHead } from '../components/ui';
import { addDays, dayKey, formatDateTime, formatDay } from '../lib/date';
import type { Letter } from '../store/types';
import { useDraft, useHasDraft } from '../lib/draft';

export default function Letters() {
  const letters = useData((s) => s.letters);
  const deleteLetter = useData.getState().deleteLetter;
  const [writing, setWriting] = useState(false);
  const [reading, setReading] = useState<Letter | null>(null);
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
            <button key={l.id} className={locked ? 'letter sealed' : 'letter'} onClick={() => !locked && setReading(l)} aria-disabled={locked}>
              <div className="row between" style={{ marginBottom: 6 }}>
                <span className="chip">{locked ? 'Sealed' : 'Open'}</span>
                <span className="small muted">{formatDay(dayKey(new Date(l.writtenAt)), { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </div>
              <h3 className="truncate">{l.title || 'Untitled letter'}</h3>
              <p className="small muted" style={{ marginTop: 4 }}>
                {locked ? `Can be opened on ${formatDay(l.openAt!, { day: 'numeric', month: 'long', year: 'numeric' })}` : l.body.slice(0, 80) + (l.body.length > 80 ? '…' : '')}
              </p>
            </button>
          );
        })}
      </div>

      {writing && <LetterWriter onClose={() => setWriting(false)} />}
      {reading && (
        <Modal
          title={reading.title || 'Untitled letter'}
          onClose={() => setReading(null)}
          wide
          footer={<button className="btn danger" onClick={() => { if (confirm('Delete this letter permanently?')) { deleteLetter(reading.id); setReading(null); } }}>Delete</button>}
        >
          <p className="small muted" style={{ marginBottom: 16 }}>Written on {formatDateTime(reading.writtenAt)}</p>
          <div className="letter-body">{reading.body}</div>
        </Modal>
      )}
    </div>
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
      footer={<><span className="small muted autosave-note" style={{ marginRight: 'auto' }}>{title || body ? 'Draft saved automatically' : ''}</span><button className="btn danger" onClick={discard}>Discard</button><button className="btn" onClick={onClose}>Close</button><button className="btn primary" onClick={save}>{seal ? 'Seal letter' : 'Save letter'}</button></>}
    >
      <div className="field"><input className="input" placeholder="Title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="field"><textarea className="textarea" style={{ minHeight: 260 }} placeholder="Dear future me," value={body} onChange={(e) => setBody(e.target.value)} autoFocus /></div>
      <div className="row wrap">
        <label className="row"><input type="checkbox" checked={seal} onChange={(e) => setSeal(e.target.checked)} /> Seal until</label>
        <input className="input" type="date" style={{ width: 170 }} disabled={!seal} min={addDays(dayKey(), 1)} value={openAt} onChange={(e) => setOpenAt(e.target.value)} />
      </div>
      <p className="small faint" style={{ marginTop: 6 }}>A sealed letter cannot be read before its opening date.</p>
      {err && <p className="error" style={{ marginTop: 8 }}>{err}</p>}
    </Modal>
  );
}
