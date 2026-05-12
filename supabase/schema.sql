-- DayCore Supabase schema
-- Встав цей файл у Supabase SQL Editor і натисни Run.

create extension if not exists "pgcrypto";

create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null default 'custom',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.routine_blocks (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.routines(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  start_time time not null,
  end_time time not null,
  title text not null,
  description text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  task_date date,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done', 'moved', 'cancelled')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  category text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  routine_id uuid references public.routines(id) on delete set null,
  mood integer check (mood between 1 and 10),
  focus_score integer check (focus_score between 1 and 10),
  summary text,
  tomorrow_main text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_tasks_updated_at on public.tasks;
create trigger set_tasks_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

drop trigger if exists set_daily_logs_updated_at on public.daily_logs;
create trigger set_daily_logs_updated_at
before update on public.daily_logs
for each row execute function public.set_updated_at();

alter table public.routines enable row level security;
alter table public.routine_blocks enable row level security;
alter table public.tasks enable row level security;
alter table public.daily_logs enable row level security;

-- Перезапуск політик, якщо запускаєш SQL повторно.
drop policy if exists "Users can read own routines" on public.routines;
drop policy if exists "Users can insert own routines" on public.routines;
drop policy if exists "Users can update own routines" on public.routines;
drop policy if exists "Users can delete own routines" on public.routines;

create policy "Users can read own routines" on public.routines for select using (auth.uid() = user_id);
create policy "Users can insert own routines" on public.routines for insert with check (auth.uid() = user_id);
create policy "Users can update own routines" on public.routines for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own routines" on public.routines for delete using (auth.uid() = user_id);

drop policy if exists "Users can read own routine blocks" on public.routine_blocks;
drop policy if exists "Users can insert own routine blocks" on public.routine_blocks;
drop policy if exists "Users can update own routine blocks" on public.routine_blocks;
drop policy if exists "Users can delete own routine blocks" on public.routine_blocks;

create policy "Users can read own routine blocks" on public.routine_blocks for select using (auth.uid() = user_id);
create policy "Users can insert own routine blocks" on public.routine_blocks for insert with check (auth.uid() = user_id);
create policy "Users can update own routine blocks" on public.routine_blocks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own routine blocks" on public.routine_blocks for delete using (auth.uid() = user_id);

drop policy if exists "Users can read own tasks" on public.tasks;
drop policy if exists "Users can insert own tasks" on public.tasks;
drop policy if exists "Users can update own tasks" on public.tasks;
drop policy if exists "Users can delete own tasks" on public.tasks;

create policy "Users can read own tasks" on public.tasks for select using (auth.uid() = user_id);
create policy "Users can insert own tasks" on public.tasks for insert with check (auth.uid() = user_id);
create policy "Users can update own tasks" on public.tasks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own tasks" on public.tasks for delete using (auth.uid() = user_id);

drop policy if exists "Users can read own daily logs" on public.daily_logs;
drop policy if exists "Users can insert own daily logs" on public.daily_logs;
drop policy if exists "Users can update own daily logs" on public.daily_logs;
drop policy if exists "Users can delete own daily logs" on public.daily_logs;

create policy "Users can read own daily logs" on public.daily_logs for select using (auth.uid() = user_id);
create policy "Users can insert own daily logs" on public.daily_logs for insert with check (auth.uid() = user_id);
create policy "Users can update own daily logs" on public.daily_logs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own daily logs" on public.daily_logs for delete using (auth.uid() = user_id);
