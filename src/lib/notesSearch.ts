// "Ask my notes": notes are cut into short pieces, turned into embeddings (Gemini) and kept
// in the Supabase table note_chunks (pgvector). A question finds the closest pieces with
// the match_note_chunks function, and Gemini answers from them, citing the notes it used.
import { supabase } from './supabase';
import { embed, generate } from './ai';
import { snapshot } from '../store/data';
import type { Note } from '../store/types';

interface Chunk { note_id: string; chunk: number; content: string; hash: string }

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + s.length.toString(36);
}

function chunksOf(n: Note): Chunk[] {
  const title = n.title.trim() || 'Untitled note';
  const paras = n.body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  let cur = '';
  for (const p of paras.length ? paras : ['']) {
    if (cur && (cur + '\n\n' + p).length > 900) { out.push(cur); cur = p; } else cur = cur ? cur + '\n\n' + p : p;
    while (cur.length > 1400) { out.push(cur.slice(0, 1200)); cur = cur.slice(1200); }
  }
  if (cur || !out.length) out.push(cur);
  return out.map((c, i) => {
    const content = `${title}\n${c}`.trim();
    return { note_id: n.id, chunk: i, content, hash: hash(content) };
  });
}

let syncing: Promise<void> | null = null;

/** Bring note_chunks up to date with the notes (only changed pieces are embedded again). */
export function syncNoteIndex(): Promise<void> {
  syncing ??= (async () => {
    try {
      if (!supabase) return;
      const { data: s } = await supabase.auth.getSession();
      const userId = s.session?.user.id;
      if (!userId) return;
      const notes = snapshot().notes.filter((n) => (n.title + n.body).trim());
      const want = notes.flatMap(chunksOf);
      const { data: have, error } = await supabase.from('note_chunks').select('note_id, chunk, hash').eq('user_id', userId);
      if (error) throw error;
      const haveKey = new Map((have ?? []).map((r) => [`${r.note_id}:${r.chunk}`, r.hash as string]));
      const wantKey = new Set(want.map((c) => `${c.note_id}:${c.chunk}`));
      const changed = want.filter((c) => haveKey.get(`${c.note_id}:${c.chunk}`) !== c.hash);
      for (let i = 0; i < changed.length; i += 50) {
        const part = changed.slice(i, i + 50);
        const vectors = await embed(part.map((c) => c.content), 'document');
        const { error: e2 } = await supabase.from('note_chunks').upsert(part.map((c, k) => ({ user_id: userId, ...c, embedding: JSON.stringify(vectors[k]) })));
        if (e2) throw e2;
      }
      const gone = (have ?? []).filter((r) => !wantKey.has(`${r.note_id}:${r.chunk}`));
      for (const r of gone) await supabase.from('note_chunks').delete().eq('user_id', userId).eq('note_id', r.note_id).eq('chunk', r.chunk);
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

export interface NoteSource { n: number; noteId: string; title: string; snippet: string }

export async function askNotes(question: string): Promise<{ answer: string; sources: NoteSource[] }> {
  if (!supabase) throw new Error('Ask my notes needs a signed-in account.');
  try { await syncNoteIndex(); } catch (e) {
    const msg = (e as Error).message ?? '';
    if (/note_chunks|does not exist|schema cache/i.test(msg)) throw new Error('Ask my notes is not set up yet: run supabase/schema-ai.sql in the Supabase SQL Editor.');
    throw e;
  }
  const [q] = await embed([question], 'query');
  const { data, error } = await supabase.rpc('match_note_chunks', { query_embedding: JSON.stringify(q), match_count: 6 });
  if (error) throw new Error(`Search failed: ${error.message}`);
  const rows = (data ?? []) as { note_id: string; content: string; similarity: number }[];
  const notes = snapshot().notes;
  const sources: NoteSource[] = rows.filter((r) => r.similarity > 0.3).map((r, i) => ({
    n: i + 1, noteId: r.note_id, title: notes.find((x) => x.id === r.note_id)?.title || 'Untitled note', snippet: r.content.split('\n').slice(1).join(' ').slice(0, 220),
  }));
  if (!sources.length) return { answer: 'I could not find anything about that in your notes.', sources: [] };
  const context = sources.map((s, i) => `[${s.n}] (${s.title})\n${rows[i].content}`).join('\n\n');
  const c = await generate([{ role: 'user', parts: [{ text: `Notes:\n${context}\n\nQuestion: ${question}` }] }], {
    system: 'Answer the question using only the notes given. Cite the notes you used with their numbers in square brackets, like [1] or [2][3]. If the notes do not answer it, say so. Answer in the language of the question, briefly.',
  });
  return { answer: c.parts.map((p) => p.text ?? '').join('').trim(), sources };
}
