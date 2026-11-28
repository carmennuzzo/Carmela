begin;

create table if not exists public.daily_routines (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.care_recipients(id) on delete cascade,
  category text not null default 'task'
    check (category in ('terapia', 'alimentazione', 'igiene', 'visita', 'task')),
  title text not null check (char_length(trim(title)) between 1 and 140),
  dosage_or_details text not null default '' check (char_length(dosage_or_details) <= 240),
  scheduled_time text not null check (scheduled_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  responsible_name text not null check (char_length(trim(responsible_name)) between 1 and 80),
  assigned_to_name text not null check (char_length(trim(assigned_to_name)) between 1 and 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists daily_routines_recipient_idx
  on public.daily_routines(caregiver_id, recipient_id, scheduled_time);

create table if not exists public.daily_activity_logs (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.care_recipients(id) on delete cascade,
  routine_id uuid references public.daily_routines(id) on delete set null,
  log_date date not null,
  category text not null default 'task'
    check (category in ('terapia', 'alimentazione', 'igiene', 'visita', 'task')),
  title text not null check (char_length(trim(title)) between 1 and 140),
  dosage_or_details text not null default '' check (char_length(dosage_or_details) <= 240),
  scheduled_time text not null default '' check (scheduled_time = '' or scheduled_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  responsible_name text not null default '' check (char_length(responsible_name) <= 80),
  assigned_to_name text not null default '' check (char_length(assigned_to_name) <= 80),
  status text not null default 'done'
    check (status in ('pending', 'done', 'missed')),
  completed_by_name text not null default '' check (char_length(completed_by_name) <= 80),
  completed_at timestamptz,
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists daily_activity_logs_recipient_date_idx
  on public.daily_activity_logs(caregiver_id, recipient_id, log_date desc);

create unique index if not exists daily_activity_logs_routine_date_idx
  on public.daily_activity_logs(routine_id, log_date)
  where routine_id is not null;

alter table public.daily_routines enable row level security;
alter table public.daily_activity_logs enable row level security;

create policy daily_routines_owner_all on public.daily_routines
  for all to authenticated
  using (
    caregiver_id = (select auth.uid())
    and exists (
      select 1 from public.care_recipients r
      where r.id = recipient_id and r.caregiver_id = (select auth.uid())
    )
  )
  with check (
    caregiver_id = (select auth.uid())
    and exists (
      select 1 from public.care_recipients r
      where r.id = recipient_id and r.caregiver_id = (select auth.uid())
    )
  );

create policy daily_routines_account_role on public.daily_routines
  as restrictive for all to authenticated
  using ((select role from public.profiles where id = (select auth.uid())) <> 'patient');

create policy daily_logs_owner_all on public.daily_activity_logs
  for all to authenticated
  using (
    caregiver_id = (select auth.uid())
    and exists (
      select 1 from public.care_recipients r
      where r.id = recipient_id and r.caregiver_id = (select auth.uid())
    )
  )
  with check (
    caregiver_id = (select auth.uid())
    and exists (
      select 1 from public.care_recipients r
      where r.id = recipient_id and r.caregiver_id = (select auth.uid())
    )
  );

create policy daily_logs_account_role on public.daily_activity_logs
  as restrictive for all to authenticated
  using ((select role from public.profiles where id = (select auth.uid())) <> 'patient');

commit;
