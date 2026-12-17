import { PAGE_SCENES } from '../scenes/scenes';
import type { SceneName } from '../scenes/illustrations';

export const PAGES: { to: string; label: string }[] = [
  { to: '/', label: 'Dashboard' },
  { to: '/focus', label: 'Focus' },
  { to: '/todo', label: 'To-do' },
  { to: '/plan', label: 'Daily plan' },
  { to: '/calendar', label: 'Calendar' },
  { to: '/habits', label: 'Habits' },
  { to: '/rewards', label: 'Rewards' },
  { to: '/vision', label: 'Vision board' },
  { to: '/countdowns', label: 'Countdowns' },
  { to: '/letters', label: 'Letters' },
  { to: '/notes', label: 'Notes' },
  { to: '/collection', label: 'Collection' },
  { to: '/settings', label: 'Settings' },
];

// Scene shown behind the loading screen; pages without their own illustration borrow one.
const LOADING_SCENES: Record<string, SceneName> = {
  '/focus': 'study',
  '/todo': 'kitchen',
  '/plan': 'kitchen',
  '/collection': 'attic',
  '/calendar': 'living',
  '/habits': 'garden',
  '/rewards': 'festival',
};

export const pageLabel = (to: string) => PAGES.find((p) => p.to === to)?.label ?? 'minxag';
export const loadingScene = (to: string): SceneName => PAGE_SCENES[to] ?? LOADING_SCENES[to] ?? 'meadow';
