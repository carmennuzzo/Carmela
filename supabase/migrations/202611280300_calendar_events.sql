begin;

create table if not exists public.care_calendar_events (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.care_recipients(id) on delete cascade,
  event_type text not null default 'visita'
    check (event_type in ('visita', 'scadenza', 'task')),
  title text not null check (char_length(trim(title)) between 1 and 140),
  event_date date not null,
  event_time text not null default '' check (event_time = '' or event_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  location text not null default '' check (char_length(location) <= 140),
  responsible_name text not null default '' check (char_length(responsible_name) <= 80),
  notes text not null default '' check (char_length(notes) <= 400),
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists care_calendar_events_recipient_date_idx
  on public.care_calendar_events(caregiver_id, recipient_id, event_date);

alter table public.care_calendar_events enable row level security;

create policy care_calendar_events_owner_all on public.care_calendar_events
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

create policy care_calendar_events_account_role on public.care_calendar_events
  as restrictive for all to authenticated
  using ((select role from public.profiles where id = (select auth.uid())) <> 'patient');

commit;
