import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { timerElapsedMs, useData } from '../store/data';
import { useCurrentProfile } from '../store/auth';
import { formatClock } from '../lib/date';
import { PAGE_SCENES } from '../scenes/scenes';
import SceneBanner from './SceneBanner';
import { V2 } from '../v2/flag';
import { isTransitioning } from '../v2/store';
import V2Layer from '../v2/V2Layer';
import Dashboard from '../pages/Dashboard';
import Focus from '../pages/Focus';
import TodoPage from '../pages/Todo';
import CalendarPage from '../pages/Calendar';
import Habits from '../pages/Habits';
import Rewards from '../pages/Rewards';
import Vision from '../pages/Vision';
import Countdowns from '../pages/Countdowns';
import Letters from '../pages/Letters';
import Notes from '../pages/Notes';
import Settings from '../pages/Settings';
import Projects from '../pages/Projects';
import Review from '../pages/Review';
import DailyPlan from '../pages/DailyPlan';
import Collection from '../pages/Collection';
import { Slots } from '../v3/slots';

interface Section { to: string; label: string; Page: ComponentType }

// Every page except Settings lives in one continuous scroll, in this order.
const SCROLL_PAGES: Section[] = [
  { to: '/', label: 'Dashboard', Page: Dashboard },
  { to: '/calendar', label: 'Calendar', Page: CalendarPage },
  { to: '/todo', label: 'To-do', Page: TodoPage },
  { to: '/focus', label: 'Focus', Page: Focus },
  { to: '/plan', label: 'Daily plan', Page: DailyPlan },
  { to: '/habits', label: 'Habits', Page: Habits },
  { to: '/vision', label: 'Vision board', Page: Vision },
  { to: '/collection', label: 'Collection', Page: Collection },
  { to: '/letters', label: 'Letters', Page: Letters },
  { to: '/notes', label: 'Notes', Page: Notes },
  { to: '/rewards', label: 'Rewards', Page: Rewards },
  { to: '/review', label: 'Weekly review', Page: Review },
  { to: '/projects', label: 'Projects', Page: Projects },
  { to: '/countdowns', label: 'Countdowns', Page: Countdowns },
];
// Settings opens on its own.
const SINGLE_PAGES: Section[] = [
  { to: '/settings', label: 'Settings', Page: Settings },
];
const SECTIONS = [...SCROLL_PAGES, ...SINGLE_PAGES];
// The menu has four groups: every day, keepsakes, everything else, settings. Each group has its own
// opening animation: keep GROUP in design/v3/pageLoaders.js in step with this.
const SEPARATOR_AFTER = new Set(['/habits', '/notes', '/countdowns']);
const KNOWN = new Set(SCROLL_PAGES.map((s) => s.to));
const SINGLE = new Map(SINGLE_PAGES.map((s) => [s.to, s]));
const sectionId = (path: string) => `page-${path === '/' ? 'dashboard' : path.slice(1)}`;

export function beep() {
  try {
    const ctx = new AudioContext();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.3);
    });
  } catch {
    /* audio unavailable */
  }
}

/** Runs on every page: finishes a countdown session when it reaches zero. */
function useTimerWatcher() {
  const timer = useData((s) => s.timer);
  const [, force] = useState(0);
  useEffect(() => {
    if (timer.status !== 'running') return;
    const iv = setInterval(() => {
      const t = useData.getState().timer;
      if (t.mode === 'countdown' && timerElapsedMs(t) >= t.targetSec * 1000) {
        useData.getState().stopTimer(true);
        beep();
        if ('Notification' in window && Notification.permission === 'granted')
          new Notification('Countdown complete', { body: 'Your focus session has been recorded.' });
      }
      force((n) => n + 1);
    }, 500);
    return () => clearInterval(iv);
  }, [timer.status]);
  if (timer.status === 'idle') return null;
  const el = timerElapsedMs(timer) / 1000;
  return timer.mode === 'countdown' ? Math.max(0, timer.targetSec - el) : el;
}

export default function Layout() {
  const profile = useCurrentProfile();
  const timerSec = useTimerWatcher();
  const status = useData((s) => s.timer.status);
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const navigate = useNavigate();
  const mainRef = useRef<HTMLElement>(null);
  const current = useRef<string | null>(null); // section the URL currently points at
  const programmatic = useRef(false); // true while we are scrolling to a section ourselves
  const timer = useRef<number | undefined>(undefined);
  const navRef = useRef<HTMLDivElement>(null);

  // In the top navbar (tablets and phones) keep the current page's link in view
  useEffect(() => {
    const nav = navRef.current;
    const a = nav?.querySelector<HTMLElement>('.nav-link.active');
    if (!nav || !a || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
  }, [loc.pathname]);

  const scrollToSection = useCallback((path: string, smooth: boolean) => {
    const el = document.getElementById(sectionId(KNOWN.has(path) ? path : '/'));
    if (!el) return;
    current.current = path;
    programmatic.current = true;
    window.clearTimeout(timer.current);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: smooth && !reduce ? 'smooth' : 'auto', block: 'start' });
    timer.current = window.setTimeout(() => (programmatic.current = false), smooth ? 900 : 50);
  }, []);

  const single = SINGLE.get(loc.pathname) ?? null;

  // When the URL changes from somewhere other than scrolling (a link, the first load), go there.
  useEffect(() => {
    setOpen(false);
    if (single) {
      current.current = null; // returning to the scroll later jumps straight to the target
      mainRef.current?.scrollTo(0, 0);
      return;
    }
    const path = KNOWN.has(loc.pathname) ? loc.pathname : '/';
    // Behind the ver.2 loading screen, jump straight there instead of scrolling.
    if (path !== current.current) scrollToSection(path, current.current !== null && !isTransitioning());
    if (!KNOWN.has(loc.pathname)) navigate('/', { replace: true });
  }, [loc.pathname, single, navigate, scrollToSection]);

  useEffect(() => {
    const root = mainRef.current;
    if (!root || single) return;
    // Keep the URL and the sidebar in step with the section in view.
    const io = new IntersectionObserver(
      (entries) => {
        if (programmatic.current) return;
        for (const e of entries) {
          const path = (e.target as HTMLElement).dataset.path;
          if (e.isIntersecting && path && path !== current.current) {
            current.current = path;
            navigate(path, { replace: true });
          }
        }
      },
      { root, rootMargin: '-30% 0px -65% 0px' },
    );
    // Reveal each section once it scrolls into view.
    const rv = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            rv.unobserve(e.target);
          }
        }
      },
      { root, threshold: 0.08 },
    );
    root.querySelectorAll('.page-section').forEach((s) => {
      io.observe(s);
      rv.observe(s);
    });
    return () => {
      io.disconnect();
      rv.disconnect();
    };
  }, [navigate, single]);

  return (
    <div className="app">
      <div className="mobile-bar">
        <span className="brand" style={{ padding: 0 }}>minxag</span>
        <div className="row">
          {timerSec !== null && <span className="timer-pill">{formatClock(timerSec)}</span>}
          <button className="btn sm" onClick={() => setOpen(true)}>Menu</button>
        </div>
      </div>
      <nav className={open ? 'sidebar open' : 'sidebar'}>
        <div className="row between">
          <div className="brand">minxag</div>
          {open && <button className="btn ghost icon" onClick={() => setOpen(false)} aria-label="Close menu">✕</button>}
        </div>
        {Slots.navExtra && <Slots.navExtra />}
        <div className="nav-links" ref={navRef}>
        {SECTIONS.map((n) => (
          <div key={n.to} style={{ display: 'contents' }}>
            <NavLink
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              onClick={() => {
                setOpen(false);
                if (!single && KNOWN.has(n.to)) scrollToSection(n.to, true);
              }}
            >
              <span>{n.label}</span>
              {n.to === '/focus' && timerSec !== null && (
                <span className="timer-pill">{status === 'paused' ? 'Paused' : formatClock(timerSec)}</span>
              )}
            </NavLink>
            {SEPARATOR_AFTER.has(n.to) && <div className="nav-sep" />}
          </div>
        ))}
        </div>
        <div className="sidebar-foot">Signed in as {profile?.name}</div>
      </nav>
      <main ref={mainRef} className="main">
        {single ? (
          <section key={single.to} data-path={single.to} className="page-section single">
            {PAGE_SCENES[single.to] && <SceneBanner scene={PAGE_SCENES[single.to]} />}
            <single.Page />
          </section>
        ) : (
          SCROLL_PAGES.map(({ to, Page }) => {
            const scene = PAGE_SCENES[to];
            return (
              <section key={to} id={sectionId(to)} data-path={to} className="page-section reveal">
                {scene && <SceneBanner scene={scene} />}
                <Page />
              </section>
            );
          })
        )}
      </main>
      {V2.on && <V2Layer />}
    </div>
  );
}
