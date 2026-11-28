begin;

alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('caregiver', 'patient', 'professional', 'admin'));

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 100),
    case when new.raw_user_meta_data ->> 'account_type' = 'patient' then 'patient' else 'caregiver' end
  );
  return new;
end;
$$;

create table public.care_connections (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references public.profiles(id) on delete cascade,
  patient_id uuid references public.profiles(id) on delete cascade,
  code_hash bytea unique,
  status text not null default 'invited'
    check (status in ('invited', 'pending', 'approved', 'declined', 'revoked', 'cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '48 hours'),
  claimed_at timestamptz,
  decided_at timestamptz,
  closed_at timestamptz,
  check (caregiver_id <> patient_id)
);
create index care_connections_caregiver_idx on public.care_connections(caregiver_id);
create index care_connections_patient_idx on public.care_connections(patient_id);
create unique index care_connections_open_pair_idx
  on public.care_connections(caregiver_id, patient_id)
  where status in ('pending', 'approved');

alter table public.care_connections enable row level security;
revoke all on public.care_connections from public, anon, authenticated;

create function public.create_care_invite()
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  invite_code uuid := gen_random_uuid();
begin
  if not exists (
    select 1 from public.profiles p join auth.users u on u.id = p.id
    where p.id = actor and p.role = 'caregiver' and u.email_confirmed_at is not null
  ) then
    raise exception 'Serve un account caregiver con email confermata.';
  end if;

  insert into public.care_connections (caregiver_id, code_hash)
  values (actor, sha256(convert_to(invite_code::text, 'UTF8')));
  return invite_code;
end;
$$;

create function public.claim_care_invite(invite_code uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  connection_id uuid;
begin
  if not exists (
    select 1 from public.profiles p join auth.users u on u.id = p.id
    where p.id = actor and p.role = 'patient' and u.email_confirmed_at is not null
  ) then
    raise exception 'Serve un account paziente con email confermata.';
  end if;

  update public.care_connections c
  set patient_id = actor, status = 'pending', code_hash = null, claimed_at = now()
  where c.code_hash = sha256(convert_to(invite_code::text, 'UTF8'))
    and c.status = 'invited' and c.expires_at > now() and c.caregiver_id <> actor
  returning c.id into connection_id;

  if connection_id is null then
    raise exception 'Codice non valido, già utilizzato o scaduto.';
  end if;
  return connection_id;
exception when unique_violation then
  raise exception 'Hai già una richiesta aperta o un collegamento con questo caregiver.';
end;
$$;

create function public.update_care_connection(connection_id uuid, action text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  update public.care_connections c
  set status = case action
      when 'approve' then 'approved'
      when 'decline' then 'declined'
      when 'revoke' then 'revoked'
      when 'cancel' then 'cancelled'
    end,
    code_hash = null,
    decided_at = case when action in ('approve', 'decline') then now() else c.decided_at end,
    closed_at = case when action in ('revoke', 'cancel') then now() else c.closed_at end
  where c.id = connection_id and (
    (action in ('approve', 'decline') and c.status = 'pending' and c.patient_id = actor)
    or (action = 'revoke' and c.status = 'approved' and actor in (c.patient_id, c.caregiver_id))
    or (action = 'cancel' and c.status in ('invited', 'pending') and c.caregiver_id = actor)
  );

  if not found then
    raise exception 'La richiesta non è più disponibile per questa operazione.';
  end if;
end;
$$;

create function public.list_care_connections()
returns table (id uuid, status text, other_name text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.id,
    case when c.status = 'invited' and c.expires_at <= now() then 'expired' else c.status end,
    case when c.status = 'approved' or (c.status = 'pending' and c.patient_id = auth.uid())
      then p.full_name end,
    c.created_at
  from public.care_connections c
  left join public.profiles p on p.id =
    case when c.patient_id = auth.uid() then c.caregiver_id else c.patient_id end
  where auth.uid() in (c.caregiver_id, c.patient_id)
  order by c.created_at desc;
$$;

revoke execute on function public.create_care_invite(), public.claim_care_invite(uuid),
  public.update_care_connection(uuid, text), public.list_care_connections() from public, anon, authenticated;
grant execute on function public.create_care_invite(), public.claim_care_invite(uuid),
  public.update_care_connection(uuid, text), public.list_care_connections() to authenticated;

create policy recipients_account_role on public.care_recipients as restrictive for all to authenticated
  using ((select role from public.profiles where id = (select auth.uid())) <> 'patient');
create policy tasks_account_role on public.care_tasks as restrictive for all to authenticated
  using ((select role from public.profiles where id = (select auth.uid())) <> 'patient');

commit;
