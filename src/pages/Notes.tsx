import { useState } from 'react';
import { useData } from '../store/data';
import { PageHead, Tabs } from '../components/ui';
import { formatDateTime } from '../lib/date';
import { cx } from '../lib/util';
import { MenuItem, RowMenu } from '../components/RowMenu';

type View = 'active' | 'archived';

export default function Notes() {
  const notes = useData((s) => s.notes);
  const { addNote, updateNote, deleteNote } = useData.getState();
  const [view, setView] = useState<View>('active');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const list = notes
    .filter((n) => n.archived === (view === 'archived'))
    .filter((n) => !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const selected = notes.find((n) => n.id === selectedId && n.archived === (view === 'archived')) ?? list[0] ?? null;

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
              <div className="small muted truncate">{n.body.split('\n')[0] || 'No content'}</div>
            </button>
          ))}
        </div>

        {selected ? (
          <div className="note-editor">
            <div className="row between" style={{ marginBottom: 12 }}>
              <span className="small faint">Edited {formatDateTime(selected.updatedAt)}</span>
              <RowMenu label="Note options">
                {(close) => (
                  <>
                    <MenuItem close={close} onClick={() => { updateNote(selected.id, { archived: !selected.archived }); setSelectedId(null); }}>{selected.archived ? 'Restore' : 'Archive'}</MenuItem>
                    <MenuItem close={close} danger onClick={() => { if (confirm('Delete this note permanently? This cannot be undone.')) { deleteNote(selected.id); setSelectedId(null); } }}>Delete</MenuItem>
                  </>
                )}
              </RowMenu>
            </div>
            <input className="note-title" placeholder="Title" value={selected.title} onChange={(e) => updateNote(selected.id, { title: e.target.value })} />
            <textarea className="note-body" placeholder="Start writing…" value={selected.body} onChange={(e) => updateNote(selected.id, { body: e.target.value })} />
          </div>
        ) : (
          <div className="note-editor empty" style={{ justifyContent: 'center' }}>Select a note or create a new one.</div>
        )}
      </div>
    </div>
  );
}
