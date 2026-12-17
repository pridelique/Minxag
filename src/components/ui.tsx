import { useEffect, type ReactNode } from 'react';
import { cx } from '../lib/util';
import { CATEGORIES, SLOTS, type Category, type Slot } from '../store/types';
import { Slots } from '../v3/slots';

export function Modal({ title, onClose, children, footer, wide }: {
  title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx('modal', wide && 'wide')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn ghost icon" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Check({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      className={cx('check', on && 'on')}
      onClick={() => onChange(!on)}
      role="checkbox"
      aria-checked={on}
      aria-label={label ?? 'Mark as complete'}
    >
      {on && (
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M2 6.5 5 9.5 10 3" />
        </svg>
      )}
    </button>
  );
}

export function CategorySelect({ value, onChange, required = true, className }: {
  value: Category | ''; onChange: (v: Category) => void; required?: boolean; className?: string;
}) {
  return (
    <select className={'select' + (className ? ' ' + className : '')} value={value} required={required} onChange={(e) => onChange(e.target.value as Category)}>
      <option value="" disabled>Select a category</option>
      {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
    </select>
  );
}

export function SlotSelect({ value, onChange, className }: { value: Slot; onChange: (v: Slot) => void; className?: string }) {
  return (
    <select className={'select' + (className ? ' ' + className : '')} value={value} onChange={(e) => onChange(e.target.value as Slot)}>
      {SLOTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
    </select>
  );
}

export function Tabs<T extends string>({ value, onChange, options }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string }[];
}) {
  return (
    <div className="tabs" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} className={cx('tab', value === o.value && 'active')} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PageHead({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="row wrap">{children}</div>}
    </div>
  );
}

export function CoinIcon({ size = 14 }: { size?: number }) {
  if (Slots.coinIcon) return <Slots.coinIcon size={size} />;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-2px' }}>
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 4.2 11.2 8 8 11.8 4.8 8Z" fill="currentColor" />
    </svg>
  );
}

/** Arrow for previous / next buttons (the ‹ › characters are missing from the ver.3 fonts). */
export function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ display: 'block' }}>
      <path d={dir === 'left' ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** ‹ Today › stepper used by pages that show one day, week or month at a time. */
export function Stepper({ onPrev, onNext, onReset, resetLabel, atReset, nextDisabled, unit }: {
  onPrev: () => void; onNext: () => void; onReset: () => void; resetLabel: string; atReset: boolean; nextDisabled?: boolean; unit: string;
}) {
  return (
    <div className="row stepper">
      <button type="button" className="btn icon" onClick={onPrev} aria-label={`Previous ${unit}`} title={`Previous ${unit}`}><Chevron dir="left" /></button>
      <button type="button" className="btn sm" onClick={onReset} disabled={atReset}>{resetLabel}</button>
      <button type="button" className="btn icon" onClick={onNext} disabled={nextDisabled} aria-label={`Next ${unit}`} title={`Next ${unit}`}><Chevron dir="right" /></button>
    </div>
  );
}
