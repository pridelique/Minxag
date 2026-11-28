import { useRef, useState } from 'react';
import { useData } from '../store/data';
import { PageHead, Tabs } from '../components/ui';
import { saveImage, useImage } from '../lib/images';
import { cx } from '../lib/util';
import type { BlockWidth, VisionBlock } from '../store/types';

type Mode = 'view' | 'edit';

export default function Vision() {
  const blocks = useData((s) => s.vision);
  const addBlock = useData.getState().addBlock;
  const [mode, setMode] = useState<Mode>('view');
  const fileRef = useRef<HTMLInputElement>(null);

  const addImages = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) {
      try {
        addBlock('image', { imageId: await saveImage(f) });
      } catch (e) {
        alert((e as Error).message);
      }
    }
  };

  return (
    <div className="page">
      <PageHead title="Vision board" subtitle={mode === 'edit' ? 'Add, arrange and resize items. Spacing follows a fixed grid.' : undefined}>
        <Tabs<Mode> value={mode} onChange={setMode} options={[{ value: 'view', label: 'Scroll mode' }, { value: 'edit', label: 'Edit mode' }]} />
      </PageHead>

      {mode === 'edit' && (
        <div className="row wrap" style={{ marginBottom: 24 }}>
          <button className="btn" onClick={() => addBlock('heading')}>Add heading</button>
          <button className="btn" onClick={() => addBlock('text')}>Add text</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Add images</button>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addImages(e.target.files); e.target.value = ''; }} />
        </div>
      )}

      {blocks.length === 0 && (
        <div className="card empty" style={{ padding: 48 }}>
          Your vision board is empty.{' '}
          {mode === 'view' && <button className="btn sm" onClick={() => setMode('edit')}>Start editing</button>}
        </div>
      )}

      <div className="vb">
        {blocks.map((b, i) => (
          <Block key={b.id} block={b} editing={mode === 'edit'} first={i === 0} last={i === blocks.length - 1} />
        ))}
      </div>
    </div>
  );
}

const WIDTHS: { value: BlockWidth; label: string }[] = [
  { value: 'third', label: '1/3' },
  { value: 'half', label: '1/2' },
  { value: 'full', label: 'Full' },
];

function Block({ block, editing, first, last }: { block: VisionBlock; editing: boolean; first: boolean; last: boolean }) {
  const { updateBlock, moveBlock, deleteBlock } = useData.getState();
  const src = useImage(block.imageId);

  let content;
  if (block.type === 'image') content = src ? <img src={src} alt="" /> : <div className="vb-placeholder">Loading image…</div>;
  else if (editing)
    content = block.type === 'heading' ? (
      <input className="input vb-heading" style={{ height: 'auto' }} placeholder="Heading" value={block.text ?? ''} onChange={(e) => updateBlock(block.id, { text: e.target.value })} />
    ) : (
      <textarea className="textarea vb-text" placeholder="Write something" value={block.text ?? ''} onChange={(e) => updateBlock(block.id, { text: e.target.value })} />
    );
  else content = block.type === 'heading' ? <h2 className="vb-heading">{block.text}</h2> : <p className="vb-text">{block.text}</p>;

  return (
    <div className={cx('vb-block', block.width, editing && 'editing')}>
      {content}
      {editing && (
        <div className="vb-tools">
          {WIDTHS.map((w) => (
            <button key={w.value} className={block.width === w.value ? 'btn sm primary' : 'btn sm'} onClick={() => updateBlock(block.id, { width: w.value })}>{w.label}</button>
          ))}
          <button className="btn sm" disabled={first} onClick={() => moveBlock(block.id, -1)} aria-label="Move earlier">↑</button>
          <button className="btn sm" disabled={last} onClick={() => moveBlock(block.id, 1)} aria-label="Move later">↓</button>
          <button className="btn sm danger" onClick={() => confirm('Remove this item?') && deleteBlock(block.id)}>Remove</button>
        </div>
      )}
    </div>
  );
}
