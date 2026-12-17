import { useEffect, useMemo, useState } from 'react';
import { useData } from '../store/data';
import { bestStreak, currentStreak, focusByDay, isHabitDone } from '../store/selectors';
import { Chevron, PageHead } from '../components/ui';
import { addMonths, dayKey, daysInMonth, formatDuration, formatMonth, monthGrid, monthKey } from '../lib/date';
import { cx } from '../lib/util';
import type { Habit } from '../store/types';
import { MenuItem, RowMenu } from '../components/RowMenu';

export default function Habits() {
  const habits = useData((s) => s.habits);
  const sessions = useData((s) => s.sessions);
  const defaultFocus = useData((s) => s.defaultFocusMinutes);
  const { ensureMonth, addHabit } = useData.getState();
  const [month, setMonth] = useState(monthKey());
  const [name, setName] = useState('');

  useEffect(() => ensureMonth(month), [month, ensureMonth]);

  const focus = useMemo(() => focusByDay(sessions), [sessions]);
  const monthHabits = habits.filter((h) => h.month === month).sort((a, b) => (a.kind === 'focus' ? -1 : b.kind === 'focus' ? 1 : 0));
  const streak = currentStreak(habits, focus);
  const best = bestStreak(habits, focus, daysInMonth(month).filter((d) => d <= dayKey()));

  return (
    <div className="page">
      <PageHead title="Habits">
        <button className="btn ghost icon" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month"><Chevron dir="left" /></button>
        <h2 style={{ minWidth: 140, textAlign: 'center' }}>{formatMonth(month)}</h2>
        <button className="btn ghost icon" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month"><Chevron dir="right" /></button>
      </PageHead>

      <div className="grid grid-3">
        <div className="card stat"><span className="label">Current streak</span><span className="value">{streak} {streak === 1 ? 'day' : 'days'}</span></div>
        <div className="card stat"><span className="label">Best streak this month</span><span className="value">{best} {best === 1 ? 'day' : 'days'}</span></div>
        <form className="card" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { addHabit(month, name.trim()); setName(''); } }}>
          <label className="label">New habit for {formatMonth(month)}</label>
          <div className="row">
            <input className="input" placeholder="e.g. Exercise for 30 minutes" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn primary">Add</button>
          </div>
        </form>
      </div>

      <div className="grid grid-3 mt">
        {monthHabits.map((h) => <HabitCard key={h.id} habit={h} focus={focus} defaultFocus={defaultFocus} />)}
      </div>
    </div>
  );
}

function HabitCard({ habit, focus, defaultFocus }: { habit: Habit; focus: Record<string, number>; defaultFocus: number }) {
  const { toggleHabitDay, updateHabit, deleteHabit, setDefaultFocusMinutes } = useData.getState();
  const today = dayKey();
  const cells = monthGrid(habit.month);
  const days = daysInMonth(habit.month);
  const done = days.filter((d) => isHabitDone(habit, d, focus)).length;
  const [editing, setEditing] = useState(false);
  const [hours, setHours] = useState(String((habit.targetMinutes ?? defaultFocus) / 60));
  const [name, setName] = useState(habit.name);

  // saved as you type; Done (or Enter) just closes the field
  const changeHours = (v: string) => {
    setHours(v);
    const m = Math.round(Number(v) * 60);
    if (m > 0) { updateHabit(habit.id, { targetMinutes: m }); setDefaultFocusMinutes(m); }
  };
  const changeName = (v: string) => { setName(v); if (v.trim()) updateHabit(habit.id, { name: v.trim() }); };
  const saveEdit = () => { if (!name.trim()) setName(habit.name); setEditing(false); };

  return (
    <div className="card">
      <div className="card-title">
        <div className="grow">
          {editing ? (
            habit.kind === 'focus' ? (
              <div className="row">
                <span className="small">Focus for</span>
                <input className="input" type="number" step="0.5" min="0.5" style={{ width: 70, height: 28 }} value={hours} onChange={(e) => changeHours(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveEdit()} autoFocus />
                <span className="small">hours</span>
              </div>
            ) : (
              <input className="input" style={{ height: 28 }} value={name} onChange={(e) => changeName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveEdit()} autoFocus />
            )
          ) : (
            <h2 className="truncate">{habit.kind === 'focus' ? `Focus for ${formatDuration((habit.targetMinutes ?? 0) * 60)}` : habit.name}</h2>
          )}
          <span className="small muted num">{done} / {days.length} days</span>
        </div>
        <div className="row" style={{ gap: 2 }}>
          {editing ? (
            <button className="btn sm primary" onClick={saveEdit}>Done</button>
          ) : (
            <RowMenu label={`Options for ${habit.kind === 'focus' ? 'the focus goal' : habit.name}`}>
              {(close) => (
                <>
                  <MenuItem close={close} onClick={() => setEditing(true)}>Edit</MenuItem>
                  {habit.kind === 'manual' && <MenuItem close={close} danger onClick={() => confirm(`Delete the habit “${habit.name}”?`) && deleteHabit(habit.id)}>Delete</MenuItem>}
                </>
              )}
            </RowMenu>
          )}
        </div>
      </div>
      <div className="mini-cal">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, i) => <span key={i} className="h">{w}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={i} className="mini-day pad" />;
          const on = isHabitDone(habit, d, focus);
          const future = d > today;
          return (
            <button
              key={d}
              className={cx('mini-day', on && 'on', d === today && 'today', future && 'future', habit.kind === 'focus' && 'locked')}
              disabled={future || habit.kind === 'focus'}
              onClick={() => toggleHabitDay(habit.id, d)}
              title={habit.kind === 'focus' ? `${formatDuration(focus[d] ?? 0)} focused` : undefined}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      {habit.kind === 'focus' && <p className="small faint" style={{ marginTop: 8 }}>Fills in from your focus time.</p>}
    </div>
  );
}
