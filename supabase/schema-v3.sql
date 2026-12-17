-- minxag: new features (Daily plan, Collection). Run this whole file once in
-- Supabase > SQL Editor, after schema.sql. Every row belongs to one account and only that
-- account can see it. Running it again is safe.
--
-- Until this has been run, the app keeps these pages in this browser only (nothing breaks).
-- Bucket list priorities need nothing here: they are kept in user_settings.prefs.

-- ---------- Daily plan: a note against a time of day ----------
create table if not exists public.daily_logs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "date" text,
  "time" text,
  "body" text,
  "created_at" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- ---------- Collection: "For the plot" cards and side quests ----------
create table if not exists public.collection_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "kind" text,        -- 'plot' or 'quest'
  "title" text,
  "note" text,
  "image_id" text,    -- picture in the "images" storage bucket, at <user id>/<image id>.jpg
  "date" text,
  "done" boolean,
  "done_at" text,
  "created_at" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- ---------- access rules ----------
do $$
declare t text;
begin
  foreach t in array array['daily_logs', 'collection_items'] loop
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
