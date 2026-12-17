import { useMemo, useState } from 'react';
import { useData } from '../store/data';
import { PageHead, Stepper } from '../components/ui';
import { addDays, dayKey, formatDay, formatDuration, parseDay, WEEKDAYS } from '../lib/date';
import { weirdestTask } from '../lib/ai';

const mondayOf = (day: string) => addDays(day, -((parseDay(day).getDay() + 6) % 7));
const short = (day: string) => formatDay(day, { day: 'numeric', month: 'short' });

interface Weird { title: string; why: string }

export default function Review() {
  const [week, setWeek] = useState(mondayOf(dayKey()));
  const sessions = useData((s) => s.sessions);
  const todos = useData((s) => s.todos);
  const habits = useData((s) => s.habits);
  const cacheRaw = useData((s) => s.prefs?.reviewAI as Record<string, Weird> | undefined);
  const cache = cacheRaw ?? {};
  const [busy, setBusy] = useState(false);
  const [aiMsg, setAiMsg] = useState('');

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);
  const end = days[6];
  const inWeek = (d: string) => d >= week && d <= end;

  const stats = useMemo(() => {
    const ws = sessions.filter((s) => inWeek(s.date));
    const perDay = days.map((d) => ws.filter((s) => s.date === d).reduce((a, s) => a + s.durationSec, 0));
    const total = perDay.reduce((a, b) => a + b, 0);
    const longest = ws.reduce<(typeof ws)[number] | null>((m, s) => (!m || s.durationSec > m.durationSec ? s : m), null);
    const byLabel = new Map<string, number>();
    for (const s of ws) { const k = (s.label || '').trim(); if (k) byLabel.set(k, (byLabel.get(k) ?? 0) + s.durationSec); }
    const main = [...byLabel.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;
    const wt = todos.filter((t) => inWeek(t.date));
    const doneByDay = days.map((d) => wt.filter((t) => t.date === d && t.done).length);
    // the hardest-working days: most focus, then most to-dos done
    const podium = days.map((d, i) => ({ d, sec: perDay[i], done: doneByDay[i] }))
      .filter((x) => x.sec > 0 || x.done > 0)
      .sort((a, b) => b.sec - a.sec || b.done - a.done)
      .slice(0, 3);
    // postponed: carried over to the next day again and again (counted by title)
    const carried = new Map<string, number>();
    for (const t of wt) if (t.source === 'carried') carried.set(t.title, (carried.get(t.title) ?? 0) + 1);
    const postponed = [...carried.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;
    const habitDays = habits.filter((h) => h.month === week.slice(0, 7) || h.month === end.slice(0, 7))
      .reduce((a, h) => a + h.checks.filter(inWeek).length, 0);
    return { perDay, total, longest, main, podium, postponed, todosDone: wt.filter((t) => t.done).length, todosAll: wt.length, habitDays, titles: wt.map((t) => t.title) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, todos, habits, week]);

  const max = Math.max(...stats.perDay, 1);
  const weird = cache[week];
  const askWeird = async () => {
    setBusy(true); setAiMsg('');
    try {
      const r = await weirdestTask(stats.titles);
      useData.setState((s) => ({ prefs: { ...s.prefs, reviewAI: { ...(s.prefs?.reviewAI as object ?? {}), [week]: r } } }));
    } catch (e) { setAiMsg((e as Error).message); }
    setBusy(false);
  };
  const thisWeek = mondayOf(dayKey());
  const isThisWeek = week === thisWeek;
  // every week back to the first one with anything in it (at least a year), for the week picker
  const pastWeeks = useMemo(() => {
    const first = [...sessions.map((s) => s.date), ...todos.map((t) => t.date)].filter(Boolean).sort()[0];
    const oldest = mondayOf(first && first < addDays(thisWeek, -364) ? first : addDays(thisWeek, -364));
    const out: string[] = [];
    for (let w = thisWeek; w >= oldest; w = addDays(w, -7)) out.push(w);
    if (!out.includes(week)) out.push(week);
    return out;
  }, [sessions, todos, thisWeek, week]);
  const medals = ['1st', '2nd', '3rd'];
  const order = [1, 0, 2]; // podium: second, first, third

  return (
    <div className="page">
      <PageHead title="Weekly review" subtitle={`${short(week)} - ${short(end)}${isThisWeek ? ' · this week' : ''}`}>
        <select className="select fit" value={week} onChange={(e) => setWeek(e.target.value)} aria-label="Pick a week">
          {pastWeeks.map((w) => <option key={w} value={w}>{short(w)} - {short(addDays(w, 6))}{w === thisWeek ? ' (this week)' : ''}</option>)}
        </select>
        <Stepper unit="week" onPrev={() => setWeek(addDays(week, -7))} onNext={() => setWeek(addDays(week, 7))} onReset={() => setWeek(thisWeek)} resetLabel="This week" atReset={isThisWeek} nextDisabled={isThisWeek} />
      </PageHead>

      <div className="grid grid-4">
        <div className="card stat"><span className="label">Focus time</span><span className="value">{formatDuration(stats.total)}</span></div>
        <div className="card stat"><span className="label">Longest session</span><span className="value">{stats.longest ? formatDuration(stats.longest.durationSec) : '–'}</span>
          {stats.longest && <span className="small muted">{stats.longest.label || 'Untitled'} · {formatDay(stats.longest.date, { weekday: 'short' })}</span>}</div>
        <div className="card stat"><span className="label">Main focus</span><span className="value review-main">{stats.main ? stats.main[0] : '–'}</span>
          {stats.main && <span className="small muted">{formatDuration(stats.main[1])}</span>}</div>
        <div className="card stat"><span className="label">To-dos done</span><span className="value">{stats.todosDone} / {stats.todosAll}</span>
          <span className="small muted">{stats.habitDays} habit tick{stats.habitDays === 1 ? '' : 's'}</span></div>
      </div>

      <div className="card mt">
        <div className="card-title"><h2>Focus by day</h2></div>
        <div className="week-bars">
          {days.map((d, i) => (
            <div key={d} className={'week-bar' + (d === dayKey() ? ' today' : '')}>
              {/* the track is the bar's full height, so the tallest day fills it and the others scale to it */}
              <span className="week-bar-track"><span className="week-bar-area">
                <span className="week-bar-time small" style={{ bottom: `calc(${(stats.perDay[i] / max) * 100}% + 4px)` }}>{stats.perDay[i] ? formatDuration(stats.perDay[i]) : ''}</span>
                <span className="week-bar-fill" style={{ height: `${(stats.perDay[i] / max) * 100}%` }} />
              </span></span>
              <span className="week-bar-day small">{WEEKDAYS[i]}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-2 mt" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-title"><h2>Hardest-working days</h2></div>
          {stats.podium.length === 0 ? <div className="empty">No focus or finished to-dos this week yet.</div> : (
            <div className="podium">
              {order.map((k) => !stats.podium[k] ? <div key={k} /> : (
                <div key={k} className={`podium-step p${k + 1}`}>
                  <span className="podium-day">{formatDay(stats.podium[k].d, { weekday: 'short' })}</span>
                  <span className="small muted">{formatDuration(stats.podium[k].sec)} · {stats.podium[k].done} done</span>
                  <span className="podium-block"><span className="podium-medal">{medals[k]}</span></span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="stack" style={{ gap: 18 }}>
          <div className="card">
            <div className="card-title"><h2>Most postponed</h2></div>
            {stats.postponed ? <p><strong>{stats.postponed[0]}</strong> <span className="muted">carried over {stats.postponed[1]} time{stats.postponed[1] === 1 ? '' : 's'}</span></p>
              : <div className="empty">Nothing was put off this week.</div>}
          </div>
          <div className="card">
            <div className="card-title">
              <h2>Most random task</h2>
              <button className="btn sm" onClick={askWeird} disabled={busy || stats.titles.length === 0}>{busy ? 'Thinking…' : weird ? 'Ask again' : 'Ask AI'}</button>
            </div>
            {weird ? <p><strong>{weird.title}</strong><br /><span className="muted small">{weird.why}</span></p>
              : <div className="empty">{stats.titles.length ? 'Let the AI pick the oddest to-do of the week.' : 'No to-dos this week.'}</div>}
            {aiMsg && <p className="small mt">{aiMsg}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
