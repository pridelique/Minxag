// Which illustration each page shows. Every scene shares one palette (see illustrations.ts).
import type { SceneName } from './illustrations';

// Pages not listed here (Focus, To-do, Calendar, Habits, Rewards) have no illustration.
export const PAGE_SCENES: Record<string, SceneName> = {
  '/': 'study',
  '/vision': 'meadow',
  '/countdowns': 'seaside',
  '/letters': 'hill',
  '/notes': 'library',
  '/settings': 'living',
};

export const LOGIN_SCENE: SceneName = 'dawn';
