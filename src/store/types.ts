export type Category = 'very-important' | 'task' | 'event' | 'others';
export const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'very-important', label: 'Very important' },
  { value: 'task', label: 'Task' },
  { value: 'event', label: 'Event' },
  { value: 'others', label: 'Others' },
];
export const categoryLabel = (c: Category) => CATEGORIES.find((x) => x.value === c)?.label ?? c;

export type Slot = 'morning' | 'afternoon' | 'night' | 'later';
export const SLOTS: { value: Slot; label: string }[] = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'night', label: 'Night' },
  { value: 'later', label: 'Later' },
];

export type FocusMode = 'focus' | 'countdown';

export interface FocusSession {
  id: string;
  date: string; // day key
  start: string; // ISO
  durationSec: number;
  mode: FocusMode | 'manual';
  label?: string;
}

export interface TimerState {
  status: 'idle' | 'running' | 'paused';
  mode: FocusMode;
  label: string;
  sessionStart: string | null; // ISO, when the session began
  runStartedAt: number | null; // ms, start of current running segment
  elapsedBeforeMs: number; // accumulated before current segment
  targetSec: number; // countdown target
}

export interface Todo {
  id: string;
  title: string;
  category: Category;
  slot: Slot;
  date: string;
  done: boolean;
  source: 'manual' | 'carried' | 'calendar';
  eventId?: string;
  createdAt: string;
}

export interface BucketItem {
  id: string;
  title: string;
  done: boolean;
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time?: string; // HH:MM
  category: Category;
  done: boolean;
  note?: string;
  createdAt: string;
}

export interface Habit {
  id: string;
  month: string; // YYYY-MM
  name: string;
  kind: 'manual' | 'focus';
  targetMinutes?: number; // for kind 'focus'
  checks: string[]; // day keys, for kind 'manual'
}

export interface Reward {
  id: string;
  name: string;
  price: number;
  createdAt: string;
}

export interface Redemption {
  id: string;
  rewardId: string;
  name: string;
  price: number;
  at: string;
}

export interface RewardSettings {
  minutesPerCoin: number;
  coinsPerHabit: number;
  coinsForFocusGoal: number;
}

export type BlockWidth = 'full' | 'half' | 'third';
export interface VisionBlock {
  id: string;
  type: 'heading' | 'text' | 'image';
  text?: string;
  imageId?: string;
  width: BlockWidth;
}

export interface Countdown {
  id: string;
  title: string;
  deadline: string; // ISO
  createdAt: string;
  note?: string;
}

export interface Letter {
  id: string;
  title: string;
  body: string;
  writtenAt: string;
  openAt: string | null; // day key, null = can be opened any time
}

export interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
}

export type Importance = 'high' | 'medium' | 'low';
export interface Project {
  id: string;
  name: string;
  deadline: string; // day key: when the whole project is due
  note?: string;
  createdAt: string;
}
export interface ProjectTask {
  id: string;
  projectId: string;
  title: string;
  importance: Importance;
  minutes: number; // rough effort estimate
  deadline: string | null; // approved deadline (day key)
  suggested: string | null; // proposed deadline waiting for approval
  done: boolean;
  eventId?: string; // calendar event made from this step
  createdAt: string;
}

/** Daily plan: a note written against a time of day. */
export interface DailyLog {
  id: string;
  date: string; // day key
  time: string; // HH:MM
  text: string;
  createdAt: string;
}

/** Collection: "For the plot" cards (a picture and a line, kept forever) and side quests
 *  (made first, finished later with a picture). */
export type CollectionKind = 'plot' | 'quest';
export interface CollectionItem {
  id: string;
  kind: CollectionKind;
  title: string; // the caption of a plot card, the name of a quest
  note?: string; // a quest's longer description
  imageId?: string;
  date: string; // day key: when it happened (plot) or was made (quest)
  done: boolean; // quests only
  doneAt?: string; // day key a quest was finished
  createdAt: string;
}

export interface UserData {
  sessions: FocusSession[];
  timer: TimerState;
  todos: Todo[];
  bucket: BucketItem[];
  events: CalendarEvent[];
  photos: Record<string, string>; // day key -> image id
  habits: Habit[];
  defaultFocusMinutes: number;
  rewards: Reward[];
  redemptions: Redemption[];
  rewardSettings: RewardSettings;
  vision: VisionBlock[];
  countdowns: Countdown[];
  letters: Letter[];
  notes: Note[];
  projects: Project[];
  projectTasks: ProjectTask[];
  dailyLogs: DailyLog[];
  collection: CollectionItem[];
  prefs: Record<string, unknown>; // app look and feel settings (ver.3 keeps its cursor, sounds and animals under prefs.look)
}
