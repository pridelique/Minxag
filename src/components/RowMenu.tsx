// The "..." button on a to-do: one small menu with the time of day, the category,
// Rename, "Add to calendar" and Delete, so each row only needs one button.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../store/data';
import { CATEGORIES, SLOTS, type Todo } from '../store/types';

export function TodoMenu({ t, onRename }: { t: Todo; onRename?: () => void }) {
  const { deleteTodo, todoToCalendar, updateTodo } = useData.getState();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  // place the menu under the button, kept inside the window (above it when there is no room below)
  useLayoutEffect(() => {
    if (!open || !btn.current || !menu.current) return;
    const b = btn.current.getBoundingClientRect();
    const m = menu.current.getBoundingClientRect();
    const gap = 6, pad = 8;
    let top = b.bottom + gap;
    if (top + m.height > window.innerHeight - pad) top = Math.max(pad, b.top - gap - m.height);
    const left = Math.min(Math.max(pad, b.right - m.width), window.innerWidth - m.width - pad);
    setPos({ top, left });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); btn.current?.focus(); } };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    menu.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  const toggle = () => { setPos(null); setOpen((v) => !v); };

  return (
    <>
      <button ref={btn} type="button" className={'row-menu-btn' + (open ? ' open' : '')} aria-label={`Options for ${t.title}`} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="4" cy="10" r="1.9" /><circle cx="10" cy="10" r="1.9" /><circle cx="16" cy="10" r="1.9" /></svg>
      </button>
      {open && createPortal(
        <div ref={menu} className="row-menu" role="menu" aria-label={`Options for ${t.title}`} style={pos ? { top: pos.top, left: pos.left } : { top: -9999, left: -9999 }}>
          <div className="row-menu-label">Time of day</div>
          <div className="row-menu-pills">
            {SLOTS.map((s) => (
              <button key={s.value} type="button" role="menuitemradio" aria-checked={t.slot === s.value} className={'tab' + (t.slot === s.value ? ' active' : '')} onClick={() => updateTodo(t.id, { slot: s.value })}>{s.label}</button>
            ))}
          </div>
          <div className="row-menu-label">Category</div>
          <div className="row-menu-pills">
            {CATEGORIES.map((c) => (
              <button key={c.value} type="button" role="menuitemradio" aria-checked={t.category === c.value} className={'tab' + (t.category === c.value ? ' active' : '')} onClick={() => updateTodo(t.id, { category: c.value })}>{c.label}</button>
            ))}
          </div>
          <div className="row-menu-sep" />
          {onRename && <button type="button" role="menuitem" className="row-menu-item" onClick={() => { setOpen(false); onRename(); }}>Rename</button>}
          {!t.eventId && <button type="button" role="menuitem" className="row-menu-item" onClick={() => { todoToCalendar(t.id); setOpen(false); }}>Add to calendar</button>}
          <button type="button" role="menuitem" className="row-menu-item danger" onClick={() => { setOpen(false); deleteTodo(t.id); }}>Delete</button>
        </div>,
        document.body,
      )}
    </>
  );
}
