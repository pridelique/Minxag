import { addDays, dayKey } from '../lib/date';
import type { FocusSession, Habit, Redemption, RewardSettings } from './types';

export function focusByDay(sessions: FocusSession[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sessions) out[s.date] = (out[s.date] ?? 0) + s.durationSec;
  return out;
}

export function isHabitDone(h: Habit, day: string, focus: Record<string, number>): boolean {
  if (h.kind === 'focus') return (focus[day] ?? 0) >= (h.targetMinutes ?? 0) * 60 && (h.targetMinutes ?? 0) > 0;
  return h.checks.includes(day);
}

/** A day counts toward the streak only if every habit of that month is done, including the focus goal. */
export function isPerfectDay(habits: Habit[], day: string, focus: Record<string, number>): boolean {
  const month = day.slice(0, 7);
  const hs = habits.filter((h) => h.month === month);
  if (!hs.some((h) => h.kind === 'focus')) return false;
  return hs.every((h) => isHabitDone(h, day, focus));
}

export function currentStreak(habits: Habit[], focus: Record<string, number>, today = dayKey()): number {
  let day = isPerfectDay(habits, today, focus) ? today : addDays(today, -1);
  let n = 0;
  while (isPerfectDay(habits, day, focus)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function bestStreak(habits: Habit[], focus: Record<string, number>, days: string[]): number {
  let best = 0;
  let run = 0;
  for (const d of days) {
    if (isPerfectDay(habits, d, focus)) best = Math.max(best, ++run);
    else run = 0;
  }
  return best;
}

export interface Earning {
  date: string;
  amount: number;
  reason: string;
}

/** Coins are derived from focus time and habits, so edits to the log are reflected automatically. */
export function earnings(
  sessions: FocusSession[], habits: Habit[], settings: RewardSettings, today = dayKey(),
): Earning[] {
  const focus = focusByDay(sessions);
  const out: Earning[] = [];
  for (const [date, sec] of Object.entries(focus)) {
    if (date > today) continue;
    const coins = settings.minutesPerCoin > 0 ? Math.floor(sec / 60 / settings.minutesPerCoin) : 0;
    if (coins > 0) out.push({ date, amount: coins, reason: `Focused for ${Math.round(sec / 60)} minutes` });
  }
  for (const h of habits) {
    if (h.kind === 'focus') {
      if (!settings.coinsForFocusGoal) continue;
      for (const date of Object.keys(focus)) {
        if (date.startsWith(h.month) && date <= today && isHabitDone(h, date, focus))
          out.push({ date, amount: settings.coinsForFocusGoal, reason: `Reached the daily focus goal (${h.targetMinutes} min)` });
      }
    } else if (settings.coinsPerHabit) {
      for (const date of h.checks) {
        if (date <= today) out.push({ date, amount: settings.coinsPerHabit, reason: `Completed habit: ${h.name}` });
      }
    }
  }
  return out;
}

export function balance(earned: Earning[], redemptions: Redemption[]) {
  return earned.reduce((a, e) => a + e.amount, 0) - redemptions.reduce((a, r) => a + r.price, 0);
}
