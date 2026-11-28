// minxag-ai: a small proxy between the minxag web app and Google Gemini (free tier).
// The Gemini key stays here as a Supabase secret (GEMINI_API_KEY); only signed-in
// minxag users can call it. Actions:
//   { action: 'generate', contents, system?, tools?, json? }  -> { content }
//   { action: 'embed', texts: string[], kind: 'document' | 'query' } -> { vectors }
import { createClient } from 'npm:@supabase/supabase-js@2';

const KEY = Deno.env.get('GEMINI_API_KEY') ?? '';
const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.5-flash';
const EMBED_MODEL = Deno.env.get('GEMINI_EMBED_MODEL') ?? 'gemini-embedding-001';
const API = 'https://generativelanguage.googleapis.com/v1beta/models';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function gemini(path: string, body: unknown) {
  const r = await fetch(`${API}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j?.error?.message ?? `Gemini error ${r.status}`), { status: r.status });
  return j;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405);
  if (!KEY) return reply({ error: 'GEMINI_API_KEY is not set in the Edge Function secrets.' }, 500);

  // Only real signed-in users (not the public anon key)
  const auth = req.headers.get('Authorization') ?? '';
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return reply({ error: 'Please sign in to use the AI.' }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: 'The request was not valid JSON.' }, 400); }

  try {
    if (body.action === 'generate') {
      const contents = Array.isArray(body.contents) ? body.contents.slice(-40) : [];
      const tools = Array.isArray(body.tools) && body.tools.length ? [{ functionDeclarations: body.tools }] : undefined;
      const j = await gemini(`${MODEL}:generateContent`, {
        contents,
        ...(typeof body.system === 'string' ? { systemInstruction: { parts: [{ text: body.system }] } } : {}),
        ...(tools ? { tools } : {}),
        generationConfig: { temperature: 0.6, maxOutputTokens: 2048, ...(body.json ? { responseMimeType: 'application/json' } : {}) },
      });
      return reply({ content: j?.candidates?.[0]?.content ?? { role: 'model', parts: [] } });
    }
    if (body.action === 'embed') {
      const texts = (Array.isArray(body.texts) ? body.texts : []).slice(0, 100).map((t) => String(t).slice(0, 8000));
      if (!texts.length) return reply({ vectors: [] });
      const taskType = body.kind === 'query' ? 'RETRIEVAL_QUERY' : 'RETRIEVAL_DOCUMENT';
      const j = await gemini(`${EMBED_MODEL}:batchEmbedContents`, {
        requests: texts.map((text) => ({ model: `models/${EMBED_MODEL}`, content: { parts: [{ text }] }, taskType, outputDimensionality: 768 })),
      });
      return reply({ vectors: (j.embeddings ?? []).map((e: { values: number[] }) => e.values) });
    }
    return reply({ error: 'Unknown action.' }, 400);
  } catch (e) {
    const status = (e as { status?: number }).status;
    return reply({ error: (e as Error).message }, status === 429 ? 429 : 502);
  }
});
