-- minxag: new features (Projects). Run this whole file once in Supabase > SQL Editor,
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

-- ---------- access rules ----------
do $$
declare t text;
begin
  foreach t in array array['projects', 'project_tasks'] loop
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
