-- minxag: one table per sidebar page. Run this whole file once in Supabase > SQL Editor.
-- Each row belongs to one account (user_id) and only that account can read or change it.

-- keeps updated_at current whenever a row changes
create or replace function public.minxag_touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- Focus
create table if not exists public.focus_sessions (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "date" text,
  "start" text,
  "duration_sec" integer,
  "mode" text,
  "label" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.focus_sessions enable row level security;
create policy "own rows: read" on public.focus_sessions for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.focus_sessions for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.focus_sessions for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.focus_sessions for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.focus_sessions to authenticated;

-- To-do
create table if not exists public.todos (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "title" text,
  "category" text,
  "slot" text,
  "date" text,
  "done" boolean,
  "source" text,
  "event_id" text,
  "created_at" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.todos enable row level security;
create policy "own rows: read" on public.todos for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.todos for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.todos for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.todos for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.todos to authenticated;

-- To-do (bucket list)
create table if not exists public.bucket_list (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "title" text,
  "done" boolean,
  "created_at" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.bucket_list enable row level security;
create policy "own rows: read" on public.bucket_list for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.bucket_list for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.bucket_list for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.bucket_list for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.bucket_list to authenticated;

-- Calendar
create table if not exists public.calendar_events (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "title" text,
  "date" text,
  "time" text,
  "category" text,
  "done" boolean,
  "note" text,
  "created_at" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.calendar_events enable row level security;
create policy "own rows: read" on public.calendar_events for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.calendar_events for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.calendar_events for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.calendar_events for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.calendar_events to authenticated;

-- Habits
create table if not exists public.habits (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "month" text,
  "name" text,
  "kind" text,
  "target_minutes" integer,
  "checks" text[],
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.habits enable row level security;
create policy "own rows: read" on public.habits for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.habits for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.habits for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.habits for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.habits to authenticated;

-- Rewards
create table if not exists public.rewards (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "name" text,
  "price" integer,
  "created_at" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.rewards enable row level security;
create policy "own rows: read" on public.rewards for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.rewards for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.rewards for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.rewards for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.rewards to authenticated;

-- Rewards (history)
create table if not exists public.reward_redemptions (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "reward_id" text,
  "name" text,
  "price" integer,
  "redeemed_at" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.reward_redemptions enable row level security;
create policy "own rows: read" on public.reward_redemptions for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.reward_redemptions for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.reward_redemptions for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.reward_redemptions for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.reward_redemptions to authenticated;

-- Vision board
create table if not exists public.vision_blocks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "block_type" text,
  "body" text,
  "image_id" text,
  "width" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.vision_blocks enable row level security;
create policy "own rows: read" on public.vision_blocks for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.vision_blocks for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.vision_blocks for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.vision_blocks for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.vision_blocks to authenticated;

-- Countdowns
create table if not exists public.countdowns (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "title" text,
  "deadline" text,
  "created_at" text,
  "note" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.countdowns enable row level security;
create policy "own rows: read" on public.countdowns for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.countdowns for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.countdowns for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.countdowns for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.countdowns to authenticated;

-- Letters
create table if not exists public.letters (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "title" text,
  "body" text,
  "written_at" text,
  "open_at" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.letters enable row level security;
create policy "own rows: read" on public.letters for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.letters for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.letters for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.letters for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.letters to authenticated;

-- Notes
create table if not exists public.notes (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "title" text,
  "body" text,
  "created_at" text,
  "updated_at" text,
  "archived" boolean,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.notes enable row level security;
create policy "own rows: read" on public.notes for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.notes for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.notes for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.notes for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.notes to authenticated;

-- Dashboard (photo of the day)
create table if not exists public.daily_photos (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  position integer not null default 0,
  "image_id" text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.daily_photos enable row level security;
create policy "own rows: read" on public.daily_photos for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.daily_photos for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.daily_photos for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.daily_photos for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.daily_photos to authenticated;

-- Focus timer, daily focus goal, Rewards settings and the Settings page look (one row per account)
create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  timer jsonb,
  default_focus_minutes integer,
  reward_settings jsonb,
  prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.user_settings enable row level security;
create policy "own rows: read" on public.user_settings for select to authenticated using (auth.uid() = user_id);
create policy "own rows: add" on public.user_settings for insert to authenticated with check (auth.uid() = user_id);
create policy "own rows: change" on public.user_settings for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.user_settings for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.user_settings to authenticated;

-- updated_at triggers
create trigger focus_sessions_touch before update on public.focus_sessions for each row execute function public.minxag_touch();
create trigger todos_touch before update on public.todos for each row execute function public.minxag_touch();
create trigger bucket_list_touch before update on public.bucket_list for each row execute function public.minxag_touch();
create trigger calendar_events_touch before update on public.calendar_events for each row execute function public.minxag_touch();
create trigger habits_touch before update on public.habits for each row execute function public.minxag_touch();
create trigger rewards_touch before update on public.rewards for each row execute function public.minxag_touch();
create trigger reward_redemptions_touch before update on public.reward_redemptions for each row execute function public.minxag_touch();
create trigger vision_blocks_touch before update on public.vision_blocks for each row execute function public.minxag_touch();
create trigger countdowns_touch before update on public.countdowns for each row execute function public.minxag_touch();
create trigger letters_touch before update on public.letters for each row execute function public.minxag_touch();
create trigger notes_touch before update on public.notes for each row execute function public.minxag_touch();
create trigger daily_photos_touch before update on public.daily_photos for each row execute function public.minxag_touch();
create trigger user_settings_touch before update on public.user_settings for each row execute function public.minxag_touch();
