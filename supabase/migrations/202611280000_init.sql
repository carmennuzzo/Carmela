-- TEAM 2 — Initial schema + RLS. Execute ONCE in Supabase SQL Editor.
-- WARNING: demonstration MVP, does not store real clinical information.
-- No arbitrary user may self-assign the professional or admin role.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  role text not null default 'caregiver' check (role in ('caregiver', 'professional', 'admin')),
  created_at timestamptz not null default now()
);

create table public.care_recipients (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 70),
  relationship text not null default '' check (char_length(relationship) <= 70),
  created_at timestamptz not null default now(),
  unique (id, caregiver_id)
);
create index idx_care_recipients_owner on public.care_recipients(caregiver_id);

create table public.care_tasks (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null,
  title text not null check (char_length(title) between 1 and 120),
  due_at timestamptz not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  -- This COMPOSITE FK prevents cross-owner linking even if RLS changes later.
  constraint fk_task_recipient_owner foreign key (recipient_id, caregiver_id)
    references public.care_recipients(id, caregiver_id) on delete cascade
);
create index idx_care_tasks_owner_due on public.care_tasks(caregiver_id,due_at);

create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete cascade,
  display_name text not null check (char_length(display_name) <= 90),
  specialty text not null check (char_length(specialty) <= 90),
  city text not null default '',
  description text not null default '',
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

-- Always enable RLS in tables exposed to the Data API.
alter table public.profiles enable row level security;
alter table public.care_recipients enable row level security;
alter table public.care_tasks enable row level security;
alter table public.professionals enable row level security;

-- Tighten table grants. Column-level update on profiles prevents role escalation.
revoke all on public.profiles, public.care_recipients, public.care_tasks, public.professionals from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select, insert, update, delete on public.care_recipients to authenticated;
grant select, insert, update, delete on public.care_tasks to authenticated;
grant select on public.professionals to anon, authenticated;

create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update_name_only on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy recipients_select_own on public.care_recipients for select to authenticated
  using (caregiver_id = (select auth.uid()));
create policy recipients_insert_own on public.care_recipients for insert to authenticated
  with check (caregiver_id = (select auth.uid()));
create policy recipients_update_own on public.care_recipients for update to authenticated
  using (caregiver_id = (select auth.uid())) with check (caregiver_id = (select auth.uid()));
create policy recipients_delete_own on public.care_recipients for delete to authenticated
  using (caregiver_id = (select auth.uid()));

create policy tasks_select_own on public.care_tasks for select to authenticated
  using (caregiver_id = (select auth.uid()));
create policy tasks_insert_own on public.care_tasks for insert to authenticated
  with check (caregiver_id = (select auth.uid()));
create policy tasks_update_own on public.care_tasks for update to authenticated
  using (caregiver_id = (select auth.uid())) with check (caregiver_id = (select auth.uid()));
create policy tasks_delete_own on public.care_tasks for delete to authenticated
  using (caregiver_id = (select auth.uid()));

create policy professionals_select_published on public.professionals for select to anon, authenticated
  using (is_published = true);

-- Create an independent profile for every new Auth user with FIXED caregiver role.
-- Security definer used only for this narrow trigger; search_path is pinned.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name',''), 100), 'caregiver');
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- No health-records table: introduction of clinical data requires privacy review,
-- protected server-side encryption & decryption, key rotation and dedicated RLS.
-- TODO TEAM 2: automated RLS tests with two distinct test accounts.
-- TODO TEAM 4: professional verification workflow, subscriptions + webhooks.
