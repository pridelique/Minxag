// Details of a to-do or calendar entry: hidden until you click to see them.
// They can be written only on the item's own page (To-do, Calendar); elsewhere they are read-only.
import { useEffect, useRef } from 'react';

/** The small "details" button next to an item's title. Shown only when the item has details. */
export function DetailsButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <button type="button" className={'details-btn' + (open ? ' open' : '')} onClick={onClick} aria-expanded={open} aria-label={open ? 'Hide details' : 'Show details'} title={open ? 'Hide details' : 'Show details'}>
      <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M4 5.5h12M4 10h12M4 14.5h7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
    </button>
  );
}

/** The details under an item. Saves as you type when editable. */
export function DetailsPanel({ text, editable, onChange, onClose }: { text: string; editable: boolean; onChange?: (v: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  // grow with the text
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [text]);
  useEffect(() => { if (editable && !text) ref.current?.focus({ preventScroll: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!editable) return <div className="item-details read">{text}</div>;
  return (
    <div className="item-details">
      <textarea
        ref={ref}
        className="input"
        rows={2}
        placeholder="Details"
        aria-label="Details"
        value={text}
        onChange={(e) => onChange?.(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
      />
    </div>
  );
}
