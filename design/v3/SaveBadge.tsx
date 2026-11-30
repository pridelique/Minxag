// A small note in the corner that says whether your changes have reached your account:
// "Saving…" while a change is on its way, "Saved" for a moment after, and a clear warning
// when you are offline or a save failed (it keeps trying on its own).
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { useSync } from '../../src/store/data';
import { useAuth } from '../../src/store/auth';

function SaveBadge() {
  const { status, message } = useSync();
  const signedIn = useSyncExternalStore(useAuth.subscribe, () => !!useAuth.getState().currentId);
  const [show, setShow] = useState<'saving' | 'saved' | null>(null);

  useEffect(() => {
    if (status === 'saving') { const t = window.setTimeout(() => setShow('saving'), 600); return () => window.clearTimeout(t); }
    if (status === 'saved') {
      setShow((s) => (s === 'saving' ? 'saved' : null));
      const t = window.setTimeout(() => setShow(null), 1800);
      return () => window.clearTimeout(t);
    }
    setShow(null);
  }, [status]);

  if (!signedIn || status === 'local') return null;
  const problem = status === 'offline' || status === 'error';
  if (!problem && !show) return null;
  const text = status === 'offline' ? 'Offline · your changes are kept and will be saved when you are back online'
    : status === 'error' ? 'Not saved yet · trying again on its own'
    : show === 'saving' ? 'Saving…' : 'Saved';
  if (status === 'error') {
    // click to see why (the reason the database gave)
    return (
      <details className="save-badge warn" role="status" aria-live="polite">
        <summary><span className="save-dot" aria-hidden="true" />{text}</summary>
        <div className="save-why">Reason: {message ?? 'unknown'}<br />Your changes are kept on this device.</div>
      </details>
    );
  }
  return (
    <div className={'save-badge' + (problem ? ' warn' : '') + (show === 'saved' && !problem ? ' ok' : '')} role="status" aria-live="polite">
      <span className="save-dot" aria-hidden="true" />{text}
    </div>
  );
}

export function installSaveBadge() {
  const host = document.createElement('div');
  host.id = 'minxag-save';
  document.body.appendChild(host);
  createRoot(host).render(<SaveBadge />);
}
