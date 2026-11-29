// AI for minxag: Groq (free tier), reached only through the Supabase Edge Function
// "minxag-ai" (supabase/functions/minxag-ai), which keeps the API key on the server and
// only answers signed-in users. Used by the chat assistant, the project planner and the weekly
// review. Messages use a Gemini-style shape; the function translates them for Groq.
import { supabase } from './supabase';
import { addDays, dayKey, formatDay } from './date';
import { averageFocusMinutes, dayLoad } from './planner';
import { snapshot } from '../store/data';
import type { Project, ProjectTask } from '../store/types';

export type Part = { text?: string; functionCall?: { name: string; args?: Record<string, unknown> }; functionResponse?: { name: string; response: unknown }; thoughtSignature?: string };
export type Content = { role: 'user' | 'model'; parts: Part[] };
export interface ToolDecl { name: string; description: string; parameters?: Record<string, unknown> }

const NOT_READY = 'The AI is not connected yet. Deploy the "minxag-ai" Edge Function and add your Groq key in Supabase (see supabase/AI-SETUP.md).';

async function call<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('The AI needs a signed-in account (Supabase is not configured).');
  // give up after 90 seconds so the app never waits forever
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('The AI took too long to answer. Please try again.')), 90_000));
  const { data, error } = await Promise.race([supabase.functions.invoke('minxag-ai', { body }), timeout]);
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status === 404 || /failed to send|not found/i.test(error.message)) throw new Error(NOT_READY);
    if (status === 429) throw new Error('The free AI limit was reached for now. Try again in a minute.');
    let detail = error.message;
    try { const j = await (error as { context?: Response }).context?.json(); if (j?.error) detail = j.error; } catch { /* ignore */ }
    throw new Error(`The AI could not answer: ${detail}`);
  }
  if ((data as { error?: string })?.error) throw new Error(`The AI could not answer: ${(data as { error: string }).error}`);
  return data as T;
}

/** One turn of Gemini: returns the model's reply (text and/or tool calls). */
export async function generate(contents: Content[], opts: { system?: string; tools?: ToolDecl[]; json?: boolean } = {}): Promise<Content> {
  const r = await call<{ content: Content }>({ action: 'generate', contents, system: opts.system, tools: opts.tools, json: opts.json });
  return r.content ?? { role: 'model', parts: [] };
}

const textOf = (c: Content) => c.parts.map((p) => p.text ?? '').join('').trim();

async function askJSON<T>(system: string, prompt: string): Promise<T> {
  const c = await generate([{ role: 'user', parts: [{ text: prompt }] }], { system, json: true });
  const t = textOf(c).replace(/^```(json)?|```$/g, '').trim();
  try { return JSON.parse(t) as T; } catch { throw new Error('The AI gave an answer that could not be read. Please try again.'); }
}

// ---------- Project planner ----------
export async function planWithAI(project: Project, tasks: ProjectTask[]): Promise<{ deadlines: Record<string, string>; reason: string }> {
  const d = snapshot();
  const today = dayKey();
  const end = project.deadline < today ? today : project.deadline;
  const days: string[] = [];
  for (let k = today; k <= end && days.length < 120; k = addDays(k, 1)) days.push(k);
  const calendar = days.map((day) => ({ day, weekday: formatDay(day, { weekday: 'short' }), busy: dayLoad(d, day), items: d.events.filter((e) => e.date === day).map((e) => e.title).slice(0, 5) }));
  const countdowns = d.countdowns.filter((c) => c.deadline.slice(0, 10) >= today).map((c) => ({ title: c.title, day: c.deadline.slice(0, 10) }));
  const steps = tasks.filter((t) => !t.done).map((t, i) => ({ id: t.id, order: i + 1, title: t.title, importance: t.importance, minutes: t.minutes }));
  const r = await askJSON<{ deadlines?: Record<string, string>; reason?: string }>(
    'You are a careful study and project planner. Give every step a deadline between today and the project deadline (inclusive), keeping the steps in order. Put more important steps where there is room first, use free or light days, avoid days with countdown events, and do not plan more per day than the person usually focuses. Reply with JSON only: {"deadlines": {"<step id>": "YYYY-MM-DD"}, "reason": "one or two short sentences in the language of the step titles"}.',
    JSON.stringify({ today, project: { name: project.name, deadline: project.deadline }, usualFocusMinutesPerDay: averageFocusMinutes(d), steps, calendar, countdowns }),
  );
  const out: Record<string, string> = {};
  for (const s of steps) {
    const v = r.deadlines?.[s.id];
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) out[s.id] = v < today ? today : v > end ? end : v;
  }
  if (!Object.keys(out).length) throw new Error('The AI did not return any dates. Please try again.');
  return { deadlines: out, reason: r.reason ?? '' };
}

// ---------- Weekly review ----------
export async function weirdestTask(titles: string[]): Promise<{ title: string; why: string }> {
  const r = await askJSON<{ title?: string; why?: string }>(
    'From this week\'s to-do list, pick the single most random, unusual or funny item. Reply with JSON only: {"title": "<the item exactly as written>", "why": "<one playful sentence, in the language of the item>"}.',
    JSON.stringify([...new Set(titles)].slice(0, 200)),
  );
  if (!r.title) throw new Error('The AI did not pick anything. Please try again.');
  return { title: r.title, why: r.why ?? '' };
}
