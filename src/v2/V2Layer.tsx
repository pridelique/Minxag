// Everything ver.2 adds on top of the normal app (loading screen, toasts, sliding
// sidebar highlight). Rendered by Layout only when V2.on.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useData } from '../store/data';
import { dayKey, formatDuration } from '../lib/date';
import { randomQuote } from '../lib/quotes';
import { PAGES, loadingScene, pageLabel } from './pages';
import { pageTransition, toast, useFx, type ToastTone } from './store';

/* ---------------- Loading screen between pages ---------------- */

/**
 * "Ink logo": dotted paper fades in, the minxag name is drawn by hand and filled
 * with ink, a quote appears beneath, then everything floats away.
 */
function TransitionOverlay() {
  const t = useFx((s) => s.transition);
  const quote = useMemo(() => randomQuote(), [t?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [shown, setShown] = useState(false);

  // Start from the hidden state, then switch on so the CSS transitions run.
  useEffect(() => {
    setShown(false);
    if (!t) return;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setShown(true)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [t?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!t) return null;
  const cls = ['v2-ink', shown ? 'show' : '', t.phase === 'out' ? 'out' : ''].join(' ');
  return (
    <div className={cls} role="status" aria-live="polite">
      <span className="v2-sr">Opening {t.label}</span>
      <div className="v2-ink-paper" aria-hidden="true" />
      <svg className="v2-ink-word" viewBox="0 0 520 140" aria-hidden="true">
        <text x="260" y="110" textAnchor="middle">minxag</text>
      </svg>
      <p className="v2-ink-quote">“{quote.text}”</p>
    </div>
  );
}

/** Internal links anywhere in the app go through the loading screen. */
function useLinkTransitions() {
  const navigate = useNavigate();
  const loc = useLocation();
  const path = useRef(loc.pathname);
  path.current = loc.pathname;
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank') return;
      const base = document.querySelector('base')?.getAttribute('href') ?? '';
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const prefix = (window as unknown as { __MINXAG_BASE__?: string }).__MINXAG_BASE__ ?? base;
      let to = url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) || '/' : url.pathname;
      if (!to.startsWith('/')) to = '/' + to;
      if (to === path.current || !PAGES.some((p) => p.to === to)) return; // same page: let the normal scroll happen
      e.preventDefault();
      e.stopPropagation();
      pageTransition({ label: pageLabel(to), scene: loadingScene(to), x: e.clientX, y: e.clientY }, () => navigate(to));
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [navigate]);
}

/* ---------------- Toasts ---------------- */

const TOAST_ICON: Record<ToastTone, string> = {
  default: '✦',
  done: '✓',
  celebrate: '★',
  coin: '◆',
  letter: '✉',
};

function Toaster() {
  const toasts = useFx((s) => s.toasts);
  return (
    <div className="v2-toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`v2-toast ${t.tone}`}>
          <span className="v2-toast-icon" aria-hidden="true">{TOAST_ICON[t.tone]}</span>
          {t.text}
        </div>
      ))}
    </div>
  );
}

/* ---------------- Reactions to what the person does ---------------- */

function useReactions() {
  useEffect(() =>
    useData.subscribe((s, prev) => {
      const today = dayKey();

      // To-do completed
      const newlyDone = s.todos.filter((t) => t.done && prev.todos.some((p) => p.id === t.id && !p.done));
      if (newlyDone.length) {
        const mine = s.todos.filter((t) => t.date === today);
        const before = prev.todos.filter((t) => t.date === today);
        const allNow = mine.length > 0 && mine.every((t) => t.done);
        const allBefore = before.length > 0 && before.every((t) => t.done);
        if (allNow && !allBefore) {
          toast('Everything on today’s list is done. Well played.', 'celebrate');
        } else {
          toast(`Completed: ${newlyDone[0].title}`, 'done');
        }
      } else if (s.todos.length > prev.todos.length) {
        toast(s.todos.length - prev.todos.length > 1 ? `${s.todos.length - prev.todos.length} items added to your list` : 'Added to your list');
      }

      // Habit ticked
      for (const h of s.habits) {
        const p = prev.habits.find((x) => x.id === h.id);
        if (p && h.checks.length > p.checks.length) {
          toast(`Habit done: ${h.name}`, 'done');
        }
      }

      // Focus session saved
      if (s.sessions.length > prev.sessions.length) {
        const last = s.sessions[s.sessions.length - 1];
        toast(`Session saved: ${formatDuration(last.durationSec)} of focus`, 'done');
      }

      // Reward redeemed
      if (s.redemptions.length > prev.redemptions.length) {
        const r = s.redemptions[s.redemptions.length - 1];
        toast(`Enjoy it: ${r.name}`, 'coin');
      }

      if (s.letters.length > prev.letters.length) toast('Your letter is sealed and safe.', 'letter');
      if (s.countdowns.length > prev.countdowns.length) toast('Countdown started.');
      if (s.rewards.length > prev.rewards.length) toast('Added to the reward menu.');
    }),
  []);
}

/* ---------------- Sidebar: sliding highlight ---------------- */

function SidebarExtras() {
  const loc = useLocation();
  const [nav, setNav] = useState<HTMLElement | null>(null);
  const [pill, setPill] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => setNav(document.querySelector('.sidebar') as HTMLElement | null), []);
  useEffect(() => {
    if (!nav) return;
    const place = () => {
      const a = nav.querySelector('.nav-link.active') as HTMLElement | null;
      setPill(a ? { top: a.offsetTop, height: a.offsetHeight } : null);
    };
    place();
    const id = window.setTimeout(place, 60);
    window.addEventListener('resize', place);
    return () => { window.clearTimeout(id); window.removeEventListener('resize', place); };
  }, [nav, loc.pathname]);

  if (!nav) return null;
  return createPortal(
    <>
      {pill && <span className="v2-nav-pill" style={{ transform: `translateY(${pill.top}px)`, height: pill.height }} aria-hidden="true" />}
    </>,
    nav,
  );
}

export default function V2Layer() {
  useLinkTransitions();
  useReactions();
  return (
    <>
      <SidebarExtras />
      <TransitionOverlay />
      <Toaster />
    </>
  );
}
