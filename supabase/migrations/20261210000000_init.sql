-- บันทึกสะเก็ดเงิน: initial schema
-- Every table is private to its owner through Row Level Security (auth.uid() = user_id).

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- profile (one row per user) ----------
create table public.profiles (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  nick        text check (char_length(nick) <= 30),
  sex         text check (sex in ('', 'f', 'm')),
  birth_year  integer,
  height      numeric,
  conds       text[] not null default '{}',
  tx          text[] not null default '{}',
  consent     boolean not null default false,
  consent_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- weekly entries ----------
create table public.entries (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id         text not null check (char_length(id) <= 40),
  date       date not null,
  bsa        numeric, weight numeric, waist numeric,
  sbp        numeric, dbp numeric, fbs numeric,
  exercise   numeric, sleep numeric, alcohol numeric,
  red        smallint, thick smallint, scale smallint,
  itch       smallint, pain smallint, qol smallint, stress smallint,
  joint      text not null default '',
  meds       text not null default '',
  note       text not null default '' check (char_length(note) <= 2000),
  wide       boolean not null default false,
  pus        boolean not null default false,
  fever      boolean not null default false,
  smoke      boolean not null default false,
  q2a        boolean not null default false,
  q2b        boolean not null default false,
  trig       text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index entries_user_date on public.entries (user_id, date);

-- ---------- exercise log ----------
create table public.exercise_logs (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id         text not null check (char_length(id) <= 40),
  date       date not null,
  type       text not null,
  intensity  smallint not null check (intensity between 0 and 2),
  total      numeric, brk text, bn numeric, bm numeric, kg numeric,
  act        numeric, met numeric, kcal numeric, aer numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index exercise_logs_user_date on public.exercise_logs (user_id, date);

-- ---------- meal log (photo analysis results) ----------
create table public.meal_logs (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id         text not null check (char_length(id) <= 40),
  date       date not null,
  meal       text not null check (meal in ('b', 'l', 'd', 's')),
  thumb      text check (thumb is null or (thumb like 'data:image/jpeg;base64,%' and char_length(thumb) <= 40000)),
  note       text not null default '',
  food       text not null default '',
  kcal       numeric, score numeric, veg numeric, fruit numeric,
  fatty      boolean not null default false,
  sugary     boolean not null default false,
  processed  boolean not null default false,
  redmeat    boolean not null default false,
  fish       boolean not null default false,
  whole      boolean not null default false,
  alcohol    boolean not null default false,
  good       text not null default '',
  improve    text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index meal_logs_user_date on public.meal_logs (user_id, date);

-- ---------- AI usage counter (daily limit per user) ----------
create table public.ai_usage (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index ai_usage_user_time on public.ai_usage (user_id, created_at);

-- ---------- updated_at triggers ----------
create trigger profiles_updated      before update on public.profiles      for each row execute function public.set_updated_at();
create trigger entries_updated       before update on public.entries       for each row execute function public.set_updated_at();
create trigger exercise_logs_updated before update on public.exercise_logs for each row execute function public.set_updated_at();
create trigger meal_logs_updated     before update on public.meal_logs     for each row execute function public.set_updated_at();

-- ---------- Row Level Security ----------
alter table public.profiles      enable row level security;
alter table public.entries       enable row level security;
alter table public.exercise_logs enable row level security;
alter table public.meal_logs     enable row level security;
alter table public.ai_usage      enable row level security;

create policy "own profile"   on public.profiles      for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own entries"   on public.entries       for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own exercise"  on public.exercise_logs for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own meals"     on public.meal_logs     for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- usage rows can be read and added by their owner, never edited or deleted (keeps the daily limit honest)
create policy "read own usage" on public.ai_usage for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own usage"  on public.ai_usage for insert to authenticated with check ((select auth.uid()) = user_id);

-- ---------- table privileges (RLS above decides which rows) ----------
revoke all on public.profiles, public.entries, public.exercise_logs, public.meal_logs, public.ai_usage from anon;
grant select, insert, update, delete on public.profiles, public.entries, public.exercise_logs, public.meal_logs to authenticated;
grant select, insert on public.ai_usage to authenticated;
