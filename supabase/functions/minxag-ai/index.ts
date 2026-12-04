// minxag-ai: a small proxy between the minxag web app and Groq (free tier).
// The Groq key stays here as a Supabase secret (GROQ_API_KEY); only signed-in minxag users
// can call it. The app sends Gemini-style messages; they are translated to Groq's
// OpenAI-style chat format and back.
//   { action: 'generate', contents, system?, tools?, json? }  -> { content }
import { createClient } from 'npm:@supabase/supabase-js@2';

// Keep only the key itself (it starts with "gsk_"), in case extra text was pasted with it
const RAW_KEY = Deno.env.get('GROQ_API_KEY') ?? '';
const KEY = RAW_KEY.match(/gsk_[0-9A-Za-z]+/)?.[0] ?? RAW_KEY.replace(/[^A-Za-z0-9_-]/g, '');
// Models: GROQ_MODEL (optional) is tried first. Otherwise, and whenever a model is retired or
// busy, the function asks Groq which models this key can use and picks the best chat model.
const WANTED = Deno.env.get('GROQ_MODEL') ?? '';
let models: string[] | null = null; // the key's chat models, best first (cached)
let working: string | null = null; // the last model that answered

// best first: big general models, then smaller ones; never speech, guard or embedding models
const RANK = [/gpt-oss-120b/, /llama-3\.3-70b/, /llama-4.*maverick/, /qwen.*(32b|235b)/, /kimi/, /llama-4.*scout/, /70b/, /gpt-oss/, /qwen/, /llama/, /gemma|mistral|deepseek/];
async function chatModels(): Promise<string[]> {
  if (models) return models;
  const r = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(10_000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j?.error?.message ?? `Groq error ${r.status}`), { status: r.status });
  const ids = (j.data ?? []).filter((m: { id: string; active?: boolean }) => m.active !== false).map((m: { id: string }) => m.id)
    .filter((id: string) => !/whisper|tts|guard|embed|playai|orpheus|distil|compound|prompt/i.test(id));
  const score = (id: string) => { const i = RANK.findIndex((re) => re.test(id)); return i < 0 ? RANK.length : i; };
  models = ids.sort((a: string, b: string) => score(a) - score(b));
  console.log('Groq chat models:', models.join(', '));
  return models;
}

const ALLOWED = new Set(['https://minxag.vercel.app', 'http://localhost:5173']);
const corsFor = (origin: string | null) => ({
  'Access-Control-Allow-Origin': origin && ALLOWED.has(origin) ? origin : 'https://minxag.vercel.app',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
});

type GPart = { text?: string; functionCall?: { name: string; args?: unknown; id?: string }; functionResponse?: { name: string; response: unknown } };
type GContent = { role: string; parts: GPart[] };

// Gemini-style messages -> OpenAI-style messages
function toOpenAI(contents: GContent[], system?: string) {
  const msgs: Record<string, unknown>[] = [];
  if (system) msgs.push({ role: 'system', content: system });
  let pending: string[] = []; // ids of tool calls waiting for their results, in order
  let n = 0;
  for (const c of contents) {
    const texts = c.parts.filter((p) => p.text).map((p) => p.text).join('\n');
    if (c.role === 'model') {
      const calls = c.parts.filter((p) => p.functionCall).map((p) => {
        const id = p.functionCall!.id ?? `call_${n++}`;
        return { id, type: 'function', function: { name: p.functionCall!.name, arguments: JSON.stringify(p.functionCall!.args ?? {}) } };
      });
      pending = calls.map((x) => x.id);
      msgs.push({ role: 'assistant', content: texts || (calls.length ? null : ''), ...(calls.length ? { tool_calls: calls } : {}) });
    } else {
      for (const p of c.parts) {
        if (p.functionResponse) msgs.push({ role: 'tool', tool_call_id: pending.shift() ?? `call_${n++}`, content: JSON.stringify(p.functionResponse.response ?? {}) });
      }
      if (texts) msgs.push({ role: 'user', content: texts });
    }
  }
  return msgs;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const busy = (status: number) => status === 429 || status === 498 || status === 500 || status === 502 || status === 503;
const retired = (msg: string) => /decommissioned|does not exist|not found|no longer supported|do not have access/i.test(msg);
// worth trying another model: busy, retired, or this model cannot do tools / JSON
const tryNext = (r: { status: number; msg: string }) => busy(r.status) || retired(r.msg) || /tool|function call|not supported|response_format|json_object/i.test(r.msg);

async function chat(model: string, payload: Record<string, unknown>) {
  let last = { ok: false, status: 0, j: {} as any, msg: '' };
  for (const wait of [0, 1500]) {
    if (wait) await sleep(wait);
    let r: Response;
    try {
      r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
        body: JSON.stringify({ model, ...payload }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (e) {
      last = { ok: false, status: 504, j: {}, msg: (e as Error).name === 'TimeoutError' ? 'The AI took too long to answer.' : `Could not reach Groq: ${(e as Error).message}` };
      continue;
    }
    const j = await r.json().catch(() => ({}));
    last = { ok: r.ok, status: r.status, j, msg: (j?.error?.message ?? `Groq error ${r.status}`) as string };
    console.log(`Groq ${r.status} ${model}`);
    if (r.ok || !busy(r.status)) return last;
  }
  return last;
}

async function generate(body: Record<string, unknown>) {
  const contents = (Array.isArray(body.contents) ? body.contents : []) as GContent[];
  const tools = Array.isArray(body.tools) && body.tools.length
    ? (body.tools as { name: string; description: string; parameters?: unknown }[]).map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters ?? { type: 'object', properties: {} } } }))
    : undefined;
  const payload = {
    messages: toOpenAI(contents.slice(-40), typeof body.system === 'string' ? body.system : undefined),
    temperature: 0.6,
    max_tokens: 2048,
    ...(tools ? { tools, tool_choice: 'auto' } : {}),
    ...(body.json ? { response_format: { type: 'json_object' } } : {}),
  };
  // try the model that worked last time (or GROQ_MODEL), then the key's other chat models, best first
  const first = working ?? (WANTED || null);
  const tried: string[] = [];
  let res = first ? await chat(first, payload) : null;
  if (first) tried.push(first);
  if (!res || (!res.ok && tryNext(res))) {
    for (const m of (await chatModels()).filter((x) => !tried.includes(x)).slice(0, 4)) {
      tried.push(m);
      res = await chat(m, payload);
      if (res.ok || !tryNext(res)) break;
    }
  }
  if (!res) throw Object.assign(new Error('This Groq key has no chat models available.'), { status: 502 });
  if (res.ok) working = tried[tried.length - 1];
  if (!res.ok) {
    const msg = res.status === 401 ? 'Groq did not accept the key. Copy it again from console.groq.com and replace GROQ_API_KEY in Supabase.'
      : res.status === 429 ? 'The free AI limit was reached for now. Try again in a minute.'
      : res.msg;
    throw Object.assign(new Error(msg), { status: res.status });
  }
  const m = res.j?.choices?.[0]?.message ?? {};
  const parts: GPart[] = [];
  if (m.content) parts.push({ text: String(m.content).replace(/<think>[\s\S]*?<\/think>/g, '').trim() });
  for (const tc of m.tool_calls ?? []) {
    let args: unknown = {};
    try { args = JSON.parse(tc.function?.arguments || '{}'); } catch { /* keep empty */ }
    parts.push({ functionCall: { name: tc.function?.name, args, id: tc.id } });
  }
  return { role: 'model', parts };
}

const hits = new Map<string, number[]>();
const RATE_LIMIT = 20;
const RATE_WINDOW = 60_000;
function overLimit(uid: string): boolean {
  const now = Date.now();
  const recent = (hits.get(uid) ?? []).filter((t) => now - t < RATE_WINDOW);
  recent.push(now);
  hits.set(uid, recent);
  return recent.length > RATE_LIMIT;
}

Deno.serve(async (req) => {
  const cors = corsFor(req.headers.get('Origin'));
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405);
  if (!KEY) {
    console.error('GROQ_API_KEY missing or invalid');
    return reply({ error: 'The AI is not configured on the server.' }, 500);
  }

  // Only real signed-in users (not the public anon key)
  const auth = req.headers.get('Authorization') ?? '';
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return reply({ error: 'Please sign in to use the AI.' }, 401);
  if (overLimit(user.id)) return reply({ error: 'Too many requests. Please wait a minute.' }, 429);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: 'The request was not valid JSON.' }, 400); }

  try {
    if (body.action === 'generate') return reply({ content: await generate(body) });
    return reply({ error: 'Unknown action.' }, 400);
  } catch (e) {
    const status = (e as { status?: number }).status ?? 502;
    return reply({ error: (e as Error).message }, status === 429 || status === 503 ? status : 502);
  }
});
