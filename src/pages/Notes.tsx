import { useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { noteImages, useData } from '../store/data';
import { Modal, PageHead, Tabs } from '../components/ui';
import { saveImage, useImage } from '../lib/images';
import { formatDateTime } from '../lib/date';
import { cx } from '../lib/util';
import { MenuItem, RowMenu } from '../components/RowMenu';

type View = 'active' | 'archived';

const imagesIn = (files: FileList | File[] | null | undefined) => Array.from(files ?? []).filter((f) => f.type.startsWith('image/'));

function NoteImage({ id, onOpen }: { id: string; onOpen: () => void }) {
  const src = useImage(id);
  return (
    <button type="button" className="note-image" onClick={onOpen} aria-label="Open image">
      {src ? <img src={src} alt="" /> : <span className="faint small">Loading…</span>}
    </button>
  );
}

function ImageViewer({ id, onRemove, onClose }: { id: string; onRemove: () => void; onClose: () => void }) {
  const src = useImage(id);
  return (
    <Modal title="Image" onClose={onClose} wide footer={<>
      <button className="btn danger" onClick={() => { if (confirm('Remove this image from the note?')) { onRemove(); onClose(); } }}>Remove</button>
      <button className="btn" onClick={onClose}>Close</button>
    </>}>
      {src ? <img className="note-image-full" src={src} alt="" /> : <div className="empty">Loading…</div>}
    </Modal>
  );
}

export default function Notes() {
  const notes = useData((s) => s.notes);
  const pics = useData((s) => noteImages(s.prefs));
  const { addNote, updateNote, deleteNote, addNoteImage, removeNoteImage } = useData.getState();
  const fileRef = useRef<HTMLInputElement>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [view, setView] = useState<View>('active');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const list = notes
    .filter((n) => n.archived === (view === 'archived'))
    .filter((n) => !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const selected = notes.find((n) => n.id === selectedId && n.archived === (view === 'archived')) ?? list[0] ?? null;

  const addImages = async (files: File[]) => {
    if (!selected || !files.length) return;
    const noteId = selected.id;
    setBusy(true);
    try {
      for (const f of files) addNoteImage(noteId, await saveImage(f));
    } catch (e) {
      alert((e as Error).message);
    }
    setBusy(false);
  };
  const onPaste = (e: ClipboardEvent) => {
    const files = imagesIn(e.clipboardData?.files);
    if (files.length) { e.preventDefault(); void addImages(files); }
  };
  const onDrop = (e: DragEvent) => {
    setDragging(false);
    const files = imagesIn(e.dataTransfer?.files);
    if (files.length) { e.preventDefault(); void addImages(files); }
  };
  const selectedPics = selected ? pics[selected.id] ?? [] : [];

  const create = () => {
    setView('active');
    setQuery('');
    setSelectedId(addNote());
  };

  return (
    <div className="page">
      <PageHead title="Notes">
        <Tabs<View> value={view} onChange={(v) => { setView(v); setSelectedId(null); }} options={[{ value: 'active', label: 'Notes' }, { value: 'archived', label: 'Archive' }]} />
        <button className="btn primary" onClick={create}>New note</button>
      </PageHead>

      <div className="notes">
        <div className="notes-list">
          <div style={{ padding: 8, borderBottom: '1px solid var(--border)' }}>
            <input className="input" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {list.length === 0 && <div className="empty">{view === 'archived' ? 'The archive is empty.' : 'No notes yet.'}</div>}
          {list.map((n) => (
            <button key={n.id} className={cx('note-item', selected?.id === n.id && 'active')} onClick={() => setSelectedId(n.id)}>
              <div className="truncate" style={{ fontWeight: 500 }}>{n.title || 'Untitled'}</div>
              <div className="small muted truncate">{n.body.split('\n')[0] || (pics[n.id]?.length ? 'Image' : 'No content')}</div>
            </button>
          ))}
        </div>

        {selected ? (
          <div className={cx('note-editor', dragging && 'dropping')} onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragging(true); } }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
            <div className="row between" style={{ marginBottom: 12 }}>
              <span className="small faint">Edited {formatDateTime(selected.updatedAt)}</span>
              <div className="row" style={{ gap: 4 }}>
              <button className="btn ghost sm" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'Adding…' : 'Add image'}</button>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void addImages(imagesIn(e.target.files)); e.target.value = ''; }} />
              <RowMenu label="Note options">
                {(close) => (
                  <>
                    <MenuItem close={close} onClick={() => { updateNote(selected.id, { archived: !selected.archived }); setSelectedId(null); }}>{selected.archived ? 'Restore' : 'Archive'}</MenuItem>
                    <MenuItem close={close} danger onClick={() => { if (confirm('Delete this note permanently? This cannot be undone.')) { deleteNote(selected.id); setSelectedId(null); } }}>Delete</MenuItem>
                  </>
                )}
              </RowMenu>
              </div>
            </div>
            <input className="note-title" placeholder="Title" value={selected.title} onChange={(e) => updateNote(selected.id, { title: e.target.value })} />
            <textarea className="note-body" placeholder="Start writing…" value={selected.body} onChange={(e) => updateNote(selected.id, { body: e.target.value })} onPaste={onPaste} />
            {selectedPics.length > 0 && (
              <div className="note-images">
                {selectedPics.map((id) => <NoteImage key={id} id={id} onOpen={() => setViewing(id)} />)}
              </div>
            )}
            {viewing && <ImageViewer id={viewing} onRemove={() => removeNoteImage(selected.id, viewing)} onClose={() => setViewing(null)} />}
          </div>
        ) : (
          <div className="note-editor empty" style={{ justifyContent: 'center' }}>Select a note or create a new one.</div>
        )}
      </div>
    </div>
  );
}
