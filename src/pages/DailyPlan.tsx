// Daily plan: the day as a list of times, each with a line to write what happens (or happened) then.
// Every hour of the day is listed; times of your own (14:30) can be added in between.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useData } from '../store/data';
import { PageHead, Stepper } from '../components/ui';
import { MenuItem, RowMenu } from '../components/RowMenu';
import { DAY_START_HOUR, addDays, dayKey, formatDay } from '../lib/date';
import { cx } from '../lib/util';
import type { DailyLog } from '../store/types';

const pad = (n: number) => String(n).padStart(2, '0');
// The day starts at 4 a.m., so 01:00 comes after 23:00
const order = (time: string) => {
  const h = Number(time.slice(0, 2));
  return (h < DAY_START_HOUR ? h + 24 : h) * 60 + Number(time.slice(3, 5));
};
const ALL_HOURS = Array.from({ length: 24 }, (_, i) => `${pad((DAY_START_HOUR + i) % 24)}:00`);
const DAY_HOURS = ALL_HOURS.filter((t) => order(t) >= 6 * 60 && order(t) <= 23 * 60); // 06:00 – 23:00

function nowTime() {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function LogLine({ day, time, log, isNow, events }: { day: string; time: string; log?: DailyLog; isNow: boolean; events: { id: string; title: string; time?: string }[] }) {
  const { setDailyLog, moveDailyLog, deleteDailyLog } = useData.getState();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [moving, setMoving] = useState(false);
  const text = log?.text ?? '';
  // grow with the text
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [text]);
  return (
    <div className={cx('log-line', isNow && 'now', text && 'filled')}>
      {moving && log ? (
        <input className="input log-time-edit" type="time" defaultValue={time} autoFocus aria-label="New time"
          onBlur={(e) => { if (e.target.value) moveDailyLog(log.id, e.target.value); setMoving(false); }}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setMoving(false); }} />
      ) : (
        <span className="log-time num">{time}</span>
      )}
      <div className="log-body">
        {events.map((e) => <span key={e.id} className="chip cat-event">{e.time} {e.title}</span>)}
        <textarea
          ref={ref}
          className="log-input"
          rows={1}
          value={text}
          placeholder={isNow ? 'What are you doing now?' : ''}
          aria-label={`Note for ${time}`}
          onChange={(e) => setDailyLog(day, time, e.target.value)}
        />
      </div>
      {log ? (
        <RowMenu label={`Options for ${time}`}>
          {(close) => (
            <>
              <MenuItem close={close} onClick={() => setMoving(true)}>Change time</MenuItem>
              <MenuItem close={close} danger onClick={() => deleteDailyLog(log.id)}>Clear</MenuItem>
            </>
          )}
        </RowMenu>
      ) : <span className="log-menu-space" />}
    </div>
  );
}

export default function DailyPlan() {
  const logs = useData((s) => s.dailyLogs);
  const events = useData((s) => s.events);
  const setDailyLog = useData.getState().setDailyLog;
  const [day, setDay] = useState(dayKey());
  const [allHours, setAllHours] = useState(false);
  const [newTime, setNewTime] = useState('');
  const [newText, setNewText] = useState('');
  const [, tick] = useState(0);
  useEffect(() => { const iv = window.setInterval(() => tick((n) => n + 1), 60_000); return () => window.clearInterval(iv); }, []);

  const today = dayKey();
  const dayLogs = useMemo(() => logs.filter((l) => l.date === day), [logs, day]);
  const byTime = useMemo(() => new Map(dayLogs.map((l) => [l.time, l])), [dayLogs]);
  const dayEvents = events.filter((e) => e.date === day && e.time);

  const times = useMemo(() => {
    const set = new Set(allHours ? ALL_HOURS : DAY_HOURS);
    for (const l of dayLogs) set.add(l.time);
    return [...set].sort((a, b) => order(a) - order(b));
  }, [allHours, dayLogs]);

  // the line for "now": the latest listed time that has started
  const now = day === today ? nowTime() : null;
  const nowLine = now ? [...times].reverse().find((t) => order(t) <= order(now)) ?? null : null;
  // events go on the line of the hour they fall in
  const eventsAt = (t: string, i: number) => dayEvents.filter((e) => {
    const next = times[i + 1];
    const at = order(e.time!);
    if (i === 0 && at < order(t)) return true; // earlier than the first line shown
    return at >= order(t) && (!next || at < order(next));
  });

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!newTime || !newText.trim()) return;
    const have = byTime.get(newTime);
    setDailyLog(day, newTime, have ? `${have.text}\n${newText.trim()}` : newText.trim());
    setNewText('');
    setNewTime('');
  };

  const filled = dayLogs.filter((l) => l.text.trim()).length;

  return (
    <div className="page">
      <PageHead title="Daily plan" subtitle={`${formatDay(day)} · ${filled} note${filled === 1 ? '' : 's'}`}>
        <Stepper unit="day" onPrev={() => setDay(addDays(day, -1))} onNext={() => setDay(addDays(day, 1))} onReset={() => setDay(today)} resetLabel="Today" atReset={day === today} />
      </PageHead>

      <form className="card row wrap" onSubmit={add}>
        <input className="input" type="time" style={{ width: 120, flex: 'none' }} value={newTime} onChange={(e) => setNewTime(e.target.value)} aria-label="Time" required />
        <input className="input grow" style={{ minWidth: 180 }} placeholder="Add a note at a time of your own" value={newText} onChange={(e) => setNewText(e.target.value)} />
        <button className="btn primary">Add</button>
        <button type="button" className="btn sm" onClick={() => { setNewTime(nowTime()); }}>Now</button>
      </form>

      <div className="card mt time-log">
        <div className="card-title">
          <h2>Timeline</h2>
          <button type="button" className="btn sm ghost" onClick={() => setAllHours(!allHours)}>{allHours ? 'Show 06:00–23:00' : 'Show all 24 hours'}</button>
        </div>
        {times.map((t, i) => (
          <LogLine key={t} day={day} time={t} log={byTime.get(t)} isNow={t === nowLine} events={eventsAt(t, i)} />
        ))}
      </div>
    </div>
  );
}
