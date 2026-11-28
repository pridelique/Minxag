import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { timerElapsedMs, useData } from '../store/data';
import { useCurrentProfile } from '../store/auth';
import { currentStreak, focusByDay, isHabitDone } from '../store/selectors';
import { Check, CoinIcon } from '../components/ui';
import { dayKey, formatDay, formatDuration, monthKey } from '../lib/date';
import { quoteOfDay } from '../lib/quotes';
import { TodoRow } from './Todo';
import { useBalance } from './Rewards';
import { remaining } from './Countdowns';
import CountUp from '../v2/CountUp';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function Dashboard() {
  const profile = useCurrentProfile();
  const sessions = useData((s) => s.sessions);
  const timer = useData((s) => s.timer);
  const todos = useData((s) => s.todos);
  const habits = useData((s) => s.habits);
  const countdowns = useData((s) => s.countdowns);
  const { ensureMonth, toggleHabitDay } = useData.getState();
  const { balance } = useBalance();
  const today = dayKey();
  const month = monthKey();

  useEffect(() => ensureMonth(month), [month, ensureMonth]);

  const focus = useMemo(() => focusByDay(sessions), [sessions]);
  const live = timer.status !== 'idle' ? timerElapsedMs(timer) / 1000 : 0;
  const todayFocus = (focus[today] ?? 0) + live;
  const focusHabit = habits.find((h) => h.month === month && h.kind === 'focus');
  const goal = (focusHabit?.targetMinutes ?? 0) * 60;
  const todayTodos = todos.filter((t) => t.date === today).sort((a, b) => Number(a.done) - Number(b.done));
  const monthHabits = habits.filter((h) => h.month === month && h.kind === 'manual');
  const streak = currentStreak(habits, focus);
  const upcoming = countdowns
    .filter((c) => new Date(c.deadline).getTime() > Date.now())
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 3);
  const q = quoteOfDay(today);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{greeting()}, {profile?.name}.</h1>
          <p>{formatDay(today)}</p>
        </div>
        <Link to="/focus" className="btn primary">{timer.status === 'idle' ? 'Start focusing' : 'Return to session'}</Link>
      </div>

      <p className="muted" style={{ fontStyle: 'italic', marginBottom: 24 }}>“{q.text}” — {q.author}</p>

      <div className="grid grid-4">
        <div className="card stat">
          <span className="label">Focus today</span>
          <span className="value">{formatDuration(todayFocus)}</span>
          {goal > 0 && (
            <>
              <div className="progress" style={{ marginTop: 8 }}><div style={{ width: `${Math.min(100, (todayFocus / goal) * 100)}%` }} /></div>
              <span className="small muted" style={{ marginTop: 4 }}>Goal {formatDuration(goal)}</span>
            </>
          )}
        </div>
        <div className="card stat"><span className="label">Streak</span><span className="value"><CountUp value={streak} /> {streak === 1 ? 'day' : 'days'}</span></div>
        <div className="card stat">
          <span className="label">To-do completed</span>
          <span className="value"><CountUp value={todayTodos.filter((t) => t.done).length} /> / <CountUp value={todayTodos.length} /></span>
        </div>
        <div className="card stat"><span className="label">Coins</span><span className="value"><CoinIcon size={20} /> <CountUp value={balance} /></span></div>
      </div>

      <div className="grid grid-2 mt" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-title"><h2>Today’s to-do</h2><Link to="/todo" className="btn ghost sm">Open</Link></div>
          {todayTodos.length === 0 && <div className="empty">Nothing planned for today.</div>}
          {todayTodos.slice(0, 8).map((t) => <TodoRow key={t.id} t={t} compact />)}
          {todayTodos.length > 8 && <p className="small muted mt">and {todayTodos.length - 8} more</p>}
        </div>

        <div className="stack" style={{ gap: 16 }}>
          <div className="card">
            <div className="card-title"><h2>Today’s habits</h2><Link to="/habits" className="btn ghost sm">Open</Link></div>
            {focusHabit && (
              <div className="list-item">
                <Check on={isHabitDone(focusHabit, today, focus)} onChange={() => {}} label="Focus goal (automatic)" />
                <span className="grow">Focus for {formatDuration(goal)}</span>
                <span className="small faint">Automatic</span>
              </div>
            )}
            {monthHabits.map((h) => (
              <div key={h.id} className="list-item">
                <Check on={h.checks.includes(today)} onChange={() => toggleHabitDay(h.id, today)} />
                <span className="grow">{h.name}</span>
              </div>
            ))}
            {monthHabits.length === 0 && <p className="small faint" style={{ marginTop: 8 }}>No other habits set for this month.</p>}
          </div>

          <div className="card">
            <div className="card-title"><h2>Upcoming</h2><Link to="/countdowns" className="btn ghost sm">Open</Link></div>
            {upcoming.length === 0 && <div className="empty">No upcoming countdowns.</div>}
            {upcoming.map((c) => {
              const r = remaining(c.deadline);
              return (
                <div key={c.id} className="list-item">
                  <span className="grow truncate">{c.title}</span>
                  <span className="num" style={{ fontWeight: 600 }}>{r.days} {r.days === 1 ? 'day' : 'days'}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
