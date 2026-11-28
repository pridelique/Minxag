// Project planner without AI: spreads a project's steps between today and the project
// deadline. Each day can take about as much work as your usual daily focus time,
// less on days that already have calendar entries, to-dos or a countdown ending.
import { addDays, dayKey } from './date';
import type { Project, ProjectTask, UserData } from '../store/types';

/** Average focus minutes on the days you focused, over the last four weeks (60 if there is no history). */
export function averageFocusMinutes(d: UserData, today = dayKey()): number {
  const from = addDays(today, -28);
  const perDay = new Map<string, number>();
  for (const s of d.sessions) if (s.date >= from && s.date <= today) perDay.set(s.date, (perDay.get(s.date) ?? 0) + s.durationSec / 60);
  const days = [...perDay.values()].filter((m) => m > 0);
  return days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : 60;
}

/** How full a day already is: calendar entries, open to-dos, and countdowns that end that day. */
export function dayLoad(d: UserData, day: string): number {
  return d.events.filter((e) => e.date === day && !e.done).length
    + d.todos.filter((t) => t.date === day && !t.done).length
    + 2 * d.countdowns.filter((c) => c.deadline.slice(0, 10) === day).length;
}

export function suggestDeadlines(project: Project, tasks: ProjectTask[], d: UserData, today = dayKey()): Record<string, string> {
  const open = tasks.filter((t) => !t.done);
  if (!open.length) return {};
  const end = project.deadline < today ? today : project.deadline;
  const days: string[] = [];
  for (let k = today; k <= end; k = addDays(k, 1)) days.push(k);
  const perDay = averageFocusMinutes(d, today);
  const cap = days.map((day) => perDay / (1 + 0.35 * dayLoad(d, day)));
  const total = open.reduce((a, t) => a + Math.max(15, t.minutes || 60), 0);
  const room = cap.reduce((a, b) => a + b, 0);
  const squeeze = total > room ? room / total : 1; // not enough room: shrink every step to fit before the deadline
  const out: Record<string, string> = {};
  let i = 0;
  let left = cap[0];
  for (const t of open) {
    let need = Math.max(15, t.minutes || 60) * squeeze;
    while (need > left + 0.01 && i < days.length - 1) { need -= left; i++; left = cap[i]; }
    left -= need;
    out[t.id] = days[Math.min(i, days.length - 1)];
  }
  return out;
}
