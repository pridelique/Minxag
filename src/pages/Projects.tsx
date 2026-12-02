import { useState, type FormEvent } from 'react';
import { useDraft } from '../lib/draft';
import { useData, snapshot } from '../store/data';
import { Check, PageHead } from '../components/ui';
import { addDays, dayKey, formatDay } from '../lib/date';
import { averageFocusMinutes, suggestDeadlines } from '../lib/planner';
import { planWithAI } from '../lib/ai';
import type { Importance, Project, ProjectTask } from '../store/types';
import { MenuItem, RowMenu } from '../components/RowMenu';

const IMPORTANCE: { value: Importance; label: string }[] = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];
const short = (day: string) => formatDay(day, { day: 'numeric', month: 'short' });

function StepRow({ t, index, project }: { t: ProjectTask; index: number; project: Project }) {
  const { updateProjectTask, deleteProjectTask, moveProjectTask } = useData.getState();
  const late = t.deadline && !t.done && t.deadline < dayKey();
  const afterDue = t.deadline && t.deadline > project.deadline;
  return (
    <div className={'list-item step' + (t.done ? ' is-done' : '')}>
      <Check on={t.done} onChange={(v) => updateProjectTask(t.id, { done: v })} />
      <span className="grow">
        <span className="step-n">{index + 1}.</span>{' '}
        <input className="step-title" value={t.title} onChange={(e) => updateProjectTask(t.id, { title: e.target.value })} aria-label="Step" />
      </span>
      <div className="step-fields">
        <select className="select" value={t.importance} onChange={(e) => updateProjectTask(t.id, { importance: e.target.value as Importance })} aria-label="Importance">
          {IMPORTANCE.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
        </select>
        <label className="step-min"><input className="input" type="number" min={5} step={5} value={t.minutes} onChange={(e) => updateProjectTask(t.id, { minutes: Math.max(5, Number(e.target.value) || 5) })} aria-label="Minutes" /> min</label>
        <input className="input step-date" type="date" value={t.deadline ?? ''} max={project.deadline} onChange={(e) => updateProjectTask(t.id, { deadline: e.target.value || null })} aria-label="Deadline" />
        <RowMenu label={`Options for step ${index + 1}`}>
          {(close) => (
            <>
              <MenuItem close={close} onClick={() => moveProjectTask(t.id, -1)}>Move up</MenuItem>
              <MenuItem close={close} onClick={() => moveProjectTask(t.id, 1)}>Move down</MenuItem>
              <MenuItem close={close} danger onClick={() => deleteProjectTask(t.id)}>Delete</MenuItem>
            </>
          )}
        </RowMenu>
      </div>
      {t.suggested && t.suggested !== t.deadline && (
        <div className="step-suggest">
          Suggested: <strong>{short(t.suggested)}</strong>
          <button className="btn ghost sm" onClick={() => updateProjectTask(t.id, { deadline: t.suggested, suggested: null })}>Use</button>
          <button className="btn ghost sm" onClick={() => updateProjectTask(t.id, { suggested: null })}>Skip</button>
        </div>
      )}
      {late && <span className="chip strong">Overdue</span>}
      {afterDue && <span className="chip">After the project deadline</span>}
    </div>
  );
}

function ProjectCard({ p }: { p: Project }) {
  const all = useData((s) => s.projectTasks);
  const tasks = all.filter((t) => t.projectId === p.id);
  const { addProjectTask, updateProject, deleteProject, setSuggestions, approveSuggestions, clearSuggestions, projectToCalendar } = useData.getState();
  const [form, setForm] = useDraft(`step:add:${p.id}`, { title: '', importance: 'medium' as Importance, minutes: 60 });
  const { title, importance, minutes } = form;
  const setTitle = (title: string) => setForm({ title });
  const setImportance = (importance: Importance) => setForm({ importance });
  const setMinutes = (minutes: number) => setForm({ minutes });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState<string | null>(null);

  const done = tasks.filter((t) => t.done).length;
  const pending = tasks.filter((t) => t.suggested && t.suggested !== t.deadline).length;
  const daysLeft = Math.round((new Date(p.deadline).getTime() - new Date(dayKey()).getTime()) / 86_400_000);

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addProjectTask(p.id, { title: title.trim(), importance, minutes });
    setTitle('');
  };
  const planHere = () => {
    setSuggestions(p.id, suggestDeadlines(p, tasks, snapshot()));
    setWhy(`Spread over the days until ${short(p.deadline)}, about ${averageFocusMinutes(snapshot())} minutes of work a day (your usual focus time), with less on busy days.`);
    setMsg('');
  };
  const planAI = async () => {
    setBusy(true); setMsg('');
    try {
      const r = await planWithAI(p, tasks);
      setSuggestions(p.id, r.deadlines);
      setWhy(r.reason || null);
    } catch (err) {
      setMsg((err as Error).message);
    }
    setBusy(false);
  };

  return (
    <div className="card project mt" id={`project-${p.id}`}>
      <div className="card-title">
        <div className="grow">
          <input className="project-name" value={p.name} onChange={(e) => updateProject(p.id, { name: e.target.value })} aria-label="Project name" />
          <div className="small muted">
            Due <input className="input step-date" type="date" value={p.deadline} onChange={(e) => e.target.value && updateProject(p.id, { deadline: e.target.value })} aria-label="Project deadline" />
            {' '}· {daysLeft >= 0 ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : `${-daysLeft} days past due`} · {done} of {tasks.length} steps done
          </div>
        </div>
        <RowMenu label={`Options for ${p.name}`}>
          {(close) => <MenuItem close={close} danger onClick={() => confirm(`Delete the project “${p.name}” and its steps?`) && deleteProject(p.id)}>Delete project</MenuItem>}
        </RowMenu>
      </div>
      <div className="progress"><span style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} /></div>

      <div className="mt">
        {tasks.length === 0 ? <div className="empty">No steps yet.</div>
          : tasks.map((t, i) => <StepRow key={t.id} t={t} index={i} project={p} />)}
      </div>

      <form className="row wrap mt" onSubmit={add}>
        <input className="input grow project-step-input" style={{ minWidth: 180 }} placeholder="Add a step" value={title} onChange={(e) => setTitle(e.target.value)} />
        <select className="select fit" value={importance} onChange={(e) => setImportance(e.target.value as Importance)} aria-label="Importance">
          {IMPORTANCE.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
        </select>
        <label className="row small muted" style={{ gap: 4 }}><input className="input" style={{ width: 74 }} type="number" min={5} step={5} value={minutes} onChange={(e) => setMinutes(Math.max(5, Number(e.target.value) || 5))} aria-label="Minutes" /> min</label>
        <button className="btn">Add step</button>
      </form>

      <div className="planner-bar mt">
        <span className="label">Deadlines for each step</span>
        <div className="row wrap">
          <button className="btn sm primary" onClick={planAI} disabled={busy || !tasks.some((t) => !t.done)}>{busy ? 'Planning…' : 'Plan with AI'}</button>
          <button className="btn sm" onClick={planHere} disabled={!tasks.some((t) => !t.done)}>Spread evenly (no AI)</button>
          {pending > 0 && <>
            <button className="btn sm primary" onClick={() => { approveSuggestions(p.id); setWhy(null); }}>Approve all ({pending})</button>
            <button className="btn sm ghost" onClick={() => { clearSuggestions(p.id); setWhy(null); }}>Discard</button>
          </>}
          <button className="btn sm ghost" disabled={!tasks.some((t) => t.deadline)} onClick={() => setMsg(`${projectToCalendar(p.id)} step(s) added to the calendar; the others were updated.`)}>Put on calendar</button>
        </div>
        {why && <p className="small muted mt">{why}</p>}
        {msg && <p className="small mt">{msg}</p>}
      </div>
    </div>
  );
}

export default function Projects() {
  const projects = useData((s) => s.projects);
  const { addProject } = useData.getState();
  const [form, setForm, clearForm] = useDraft('project:new', { name: '', deadline: addDays(dayKey(), 14) });
  const { name, deadline } = form;
  const setName = (name: string) => setForm({ name });
  const setDeadline = (deadline: string) => setForm({ deadline });

  return (
    <div className="page">
      <PageHead title="Projects" />
      <form className="card" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { addProject({ name: name.trim(), deadline }); clearForm(); } }}>
        <div className="card-title"><h2>New project</h2></div>
        <div className="row wrap">
          <input className="input grow" style={{ minWidth: 200 }} placeholder="e.g. Final report" value={name} onChange={(e) => setName(e.target.value)} />
          <label className="row small muted" style={{ gap: 6 }}>Due <input className="input" type="date" value={deadline} min={dayKey()} onChange={(e) => setDeadline(e.target.value)} /></label>
          <button className="btn primary">Create</button>
        </div>
      </form>
      {projects.length === 0 && <div className="empty mt">No projects yet.</div>}
      {[...projects].reverse().map((p) => <ProjectCard key={p.id} p={p} />)}
    </div>
  );
}
