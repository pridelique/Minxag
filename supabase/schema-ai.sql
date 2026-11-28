-- minxag: new features (Projects and "Ask my notes"). Run this whole file once in Supabase > SQL Editor,
-- after schema.sql. Every row belongs to one account and only that account can see it.

-- ---------- Projects ----------
create table if not exists public.projects (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "name" text,
  "deadline" text,
  "note" text,
  "created_at" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create table if not exists public.project_tasks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "project_id" text,
  "title" text,
  "importance" text,
  "minutes" integer,
  "deadline" text,
  "suggested" text,
  "done" boolean,
  "event_id" text,
  "created_at" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- ---------- Ask my notes: note pieces with their embeddings ----------
create extension if not exists vector with schema extensions;
create table if not exists public.note_chunks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  note_id text not null,
  chunk integer not null,
  content text not null,
  hash text not null,
  embedding extensions.vector(768) not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, note_id, chunk)
);
create index if not exists note_chunks_embedding_idx on public.note_chunks using hnsw (embedding extensions.vector_cosine_ops);

-- finds the pieces closest to a question, only among the caller's own notes
create or replace function public.match_note_chunks(query_embedding extensions.vector(768), match_count int default 6)
returns table (note_id text, chunk int, content text, similarity float)
language sql stable security invoker set search_path = public, extensions as $$
  select c.note_id, c.chunk, c.content, 1 - (c.embedding <=> query_embedding) as similarity
  from public.note_chunks c
  where c.user_id = auth.uid()
  order by c.embedding <=> query_embedding
  limit match_count;
$$;
grant execute on function public.match_note_chunks(extensions.vector, int) to authenticated;

-- ---------- access rules ----------
do $$
declare t text;
begin
  foreach t in array array['projects', 'project_tasks', 'note_chunks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows: read" on public.%I', t);
    execute format('drop policy if exists "own rows: add" on public.%I', t);
    execute format('drop policy if exists "own rows: change" on public.%I', t);
    execute format('drop policy if exists "own rows: delete" on public.%I', t);
    execute format('create policy "own rows: read" on public.%I for select to authenticated using (auth.uid() = user_id)', t);
    execute format('create policy "own rows: add" on public.%I for insert to authenticated with check (auth.uid() = user_id)', t);
    execute format('create policy "own rows: change" on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('create policy "own rows: delete" on public.%I for delete to authenticated using (auth.uid() = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop trigger if exists %I on public.%I', t || '_touch', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.minxag_touch()', t || '_touch', t);
  end loop;
end $$;
