-- =============================================================================
-- Carmela — schema completo del database Supabase (un file solo).
--
-- Come si usa: SQL Editor → incolla tutto → Run. Gira in un'unica transazione
-- (tutto o niente) ed è rieseguibile: su un database già configurato non cambia
-- nulla, su un progetto nuovo crea tutto.
--
-- Contenuto:
--   1. tabelle: profili e ruoli, assistiti, attività, professionisti, collegamenti
--      caregiver ↔ paziente, profilo esteso dell'assistito, registro quotidiano,
--      calendario
--   2. sicurezza: RLS su ogni tabella, permessi minimi, policy
--   3. funzioni: profilo alla registrazione, inviti e collegamenti, elimina account
--   4. (facoltativo) nome e ruolo degli utenti di prova
--
-- ATTENZIONE: patologie, terapie e profilo esteso sono dati sanitari (art. 9
-- GDPR). Nella demo SOLO dati inventati: prima di dati reali servono cifratura
-- applicativa lato server, DPIA e audit degli accessi (docs/SECURITY.md).
-- I ruoli privilegiati (professional, admin) non si assegnano mai dal browser.
-- =============================================================================

begin;

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Tabelle
-- -----------------------------------------------------------------------------

-- Profilo di ogni utente. Il ruolo lo decide il trigger di registrazione
-- (caregiver o patient) o un'operazione amministrativa; il browser può
-- modificare solo il nome (vedi grant più sotto).
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  role text not null default 'caregiver'
    constraint profiles_role_check check (role in ('caregiver', 'patient', 'professional', 'admin')),
  created_at timestamptz not null default now()
);

-- Persona assistita dal caregiver. regione e anno_nascita sono facoltativi e non
-- clinici: servono a Carmelina (all'LLM arrivano solo regione ed età approssimativa).
create table if not exists public.care_recipients (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 70),
  relationship text not null default '' check (char_length(relationship) <= 70),
  regione text check (regione is null or regione in ('Abruzzo','Basilicata','Calabria','Campania','Emilia-Romagna','Friuli-Venezia Giulia','Lazio','Liguria','Lombardia','Marche','Molise','Piemonte','Puglia','Sardegna','Sicilia','Toscana','Trentino-Alto Adige','Umbria','Valle d''Aosta','Veneto')),
  anno_nascita smallint check (anno_nascita is null or anno_nascita between 1900 and 2100),
  created_at timestamptz not null default now(),
  unique (id, caregiver_id)
);
create index if not exists idx_care_recipients_owner on public.care_recipients(caregiver_id);
comment on column public.care_recipients.regione is 'Regione di residenza (facoltativa): filtra le fonti regionali di Carmelina.';
comment on column public.care_recipients.anno_nascita is 'Anno di nascita (facoltativo): all''LLM arriva solo l''età approssimativa.';

-- Le FK composte (recipient_id, caregiver_id) impediscono di collegare un dato
-- all'assistito di un altro utente, anche se un giorno le policy cambiassero.
create table if not exists public.care_tasks (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null,
  title text not null check (char_length(title) between 1 and 120),
  due_at timestamptz not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  constraint fk_task_recipient_owner foreign key (recipient_id, caregiver_id)
    references public.care_recipients(id, caregiver_id) on delete cascade
);
create index if not exists idx_care_tasks_owner_due on public.care_tasks(caregiver_id, due_at);

create table if not exists public.professionals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete cascade,
  display_name text not null check (char_length(display_name) <= 90),
  specialty text not null check (char_length(specialty) <= 90),
  city text not null default '',
  description text not null default '',
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

-- Collegamento caregiver ↔ paziente tramite invito. Del codice si conserva solo
-- l'hash, cancellato appena l'invito viene usato o chiuso; scade dopo 48 ore.
create table if not exists public.care_connections (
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
create index if not exists care_connections_caregiver_idx on public.care_connections(caregiver_id);
create index if not exists care_connections_patient_idx on public.care_connections(patient_id);
create unique index if not exists care_connections_open_pair_idx
  on public.care_connections(caregiver_id, patient_id)
  where status in ('pending', 'approved');

-- Profilo esteso dell'assistito (dati sanitari: vedi avvertenza in cima).
-- L'archivio documenti non ha una tabella: resta solo in demo finché non c'è la
-- cifratura lato server con chiavi fuori dal database.
create table if not exists public.recipient_profiles (
  recipient_id uuid primary key,
  caregiver_id uuid not null references auth.users(id) on delete cascade,
  codice_fiscale text not null default ''
    check (codice_fiscale = '' or codice_fiscale ~ '^[A-Z]{6}[0-9]{2}[A-EHLMPRST][0-9]{2}[A-Z][0-9]{3}[A-Z]$'),
  comune text not null default '' check (char_length(comune) <= 80),
  medico_base text not null default '' check (char_length(medico_base) <= 90),
  medico_telefono text not null default '' check (medico_telefono = '' or medico_telefono ~ '^\+?[0-9 ]{6,20}$'),
  medico_email text not null default '' check (char_length(medico_email) <= 120),
  convivenza text not null default '' check (convivenza in ('', 'solo', 'caregiver', 'famiglia', 'struttura')),
  capacita text not null default '' check (capacita in ('', 'capace', 'non_autonomo')),
  isee_valore numeric(10,2) check (isee_valore is null or isee_valore between 0 and 1000000),
  isee_anno smallint check (isee_anno is null or isee_anno between 2015 and 2100),
  legge104 text not null default 'no' check (legge104 in ('no', 'in_corso', 'art3c1', 'art3c3')),
  invalidita_percentuale smallint check (invalidita_percentuale is null or invalidita_percentuale between 0 and 100),
  accompagnamento boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint fk_profile_recipient_owner foreign key (recipient_id, caregiver_id)
    references public.care_recipients(id, caregiver_id) on delete cascade
);

-- Contatti del medico di base: aggiunti dopo, per i database già configurati.
alter table public.recipient_profiles
  add column if not exists medico_telefono text not null default ''
    check (medico_telefono = '' or medico_telefono ~ '^\+?[0-9 ]{6,20}$'),
  add column if not exists medico_email text not null default ''
    check (char_length(medico_email) <= 120);

create table if not exists public.recipient_conditions (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null,
  nome text not null check (char_length(nome) between 1 and 120),
  data_diagnosi date,
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  constraint fk_condition_recipient_owner foreign key (recipient_id, caregiver_id)
    references public.care_recipients(id, caregiver_id) on delete cascade
);
create index if not exists idx_conditions_owner on public.recipient_conditions(caregiver_id, recipient_id);

create table if not exists public.recipient_therapies (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null,
  farmaco text not null check (char_length(farmaco) between 1 and 120),
  principio_attivo text not null default '' check (char_length(principio_attivo) <= 120),
  aic text check (aic is null or aic ~ '^[0-9]{9}$'),
  dose text not null check (char_length(dose) between 1 and 60),
  orari text[] not null check (cardinality(orari) between 1 and 12),
  indicazione text not null default '' check (char_length(indicazione) <= 120),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  constraint fk_therapy_recipient_owner foreign key (recipient_id, caregiver_id)
    references public.care_recipients(id, caregiver_id) on delete cascade
);
create index if not exists idx_therapies_owner on public.recipient_therapies(caregiver_id, recipient_id);

create table if not exists public.care_circle_invites (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null,
  nome text not null check (char_length(nome) between 1 and 70),
  contatto text not null check (char_length(contatto) between 3 and 120),
  rapporto text not null default '' check (char_length(rapporto) <= 40),
  permesso text not null check (permesso in ('completo', 'terapie', 'lettura')),
  stato text not null default 'invitato' check (stato in ('invitato', 'attivo', 'revocato')),
  created_at timestamptz not null default now(),
  constraint fk_circle_recipient_owner foreign key (recipient_id, caregiver_id)
    references public.care_recipients(id, caregiver_id) on delete cascade
);
create index if not exists idx_circle_owner on public.care_circle_invites(caregiver_id, recipient_id);

-- Registro quotidiano: le routine fisse (terapia, pasti, igiene…) e, per ogni
-- giorno, cosa è stato fatto, da chi e quando. Lo storico va nell'export medico.
create table if not exists public.daily_routines (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null,
  category text not null default 'task'
    check (category in ('terapia', 'alimentazione', 'igiene', 'visita', 'task')),
  title text not null check (char_length(trim(title)) between 1 and 140),
  dosage_or_details text not null default '' check (char_length(dosage_or_details) <= 240),
  scheduled_time text not null check (scheduled_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  responsible_name text not null check (char_length(trim(responsible_name)) between 1 and 80),
  assigned_to_name text not null check (char_length(trim(assigned_to_name)) between 1 and 80),
  priority text not null default 'normal' check (priority in ('normal', 'important', 'urgent')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint fk_routine_recipient_owner foreign key (recipient_id, caregiver_id)
    references public.care_recipients(id, caregiver_id) on delete cascade
);
create index if not exists daily_routines_recipient_idx
  on public.daily_routines(caregiver_id, recipient_id, scheduled_time);

create table if not exists public.daily_activity_logs (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null,
  routine_id uuid references public.daily_routines(id) on delete set null,
  log_date date not null,
  category text not null default 'task'
    check (category in ('terapia', 'alimentazione', 'igiene', 'visita', 'task')),
  title text not null check (char_length(trim(title)) between 1 and 140),
  dosage_or_details text not null default '' check (char_length(dosage_or_details) <= 240),
  scheduled_time text not null default '' check (scheduled_time = '' or scheduled_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  responsible_name text not null default '' check (char_length(responsible_name) <= 80),
  assigned_to_name text not null default '' check (char_length(assigned_to_name) <= 80),
  priority text not null default 'normal' check (priority in ('normal', 'important', 'urgent')),
  status text not null default 'done' check (status in ('pending', 'done', 'missed')),
  completed_by_name text not null default '' check (char_length(completed_by_name) <= 80),
  completed_at timestamptz,
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  constraint fk_log_recipient_owner foreign key (recipient_id, caregiver_id)
    references public.care_recipients(id, caregiver_id) on delete cascade
);
create index if not exists daily_activity_logs_recipient_date_idx
  on public.daily_activity_logs(caregiver_id, recipient_id, log_date desc);
create unique index if not exists daily_activity_logs_routine_date_idx
  on public.daily_activity_logs(routine_id, log_date)
  where routine_id is not null;

-- Calendario: visite, scadenze e promemoria con data.
create table if not exists public.care_calendar_events (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null,
  event_type text not null default 'visita' check (event_type in ('visita', 'scadenza', 'task')),
  title text not null check (char_length(trim(title)) between 1 and 140),
  event_date date not null,
  event_time text not null default '' check (event_time = '' or event_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  location text not null default '' check (char_length(location) <= 140),
  responsible_name text not null default '' check (char_length(responsible_name) <= 80),
  notes text not null default '' check (char_length(notes) <= 400),
  priority text not null default 'normal' check (priority in ('normal', 'important', 'urgent')),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  constraint fk_event_recipient_owner foreign key (recipient_id, caregiver_id)
    references public.care_recipients(id, caregiver_id) on delete cascade
);
create index if not exists care_calendar_events_recipient_date_idx
  on public.care_calendar_events(caregiver_id, recipient_id, event_date);

-- Database creati con le vecchie migrazioni: lì le tre tabelle hanno solo la FK
-- semplice su recipient_id e il controllo "assistito mio" stava nelle policy.
-- Si aggiunge la FK composta al posto di quella semplice, così le policy restano
-- uguali a quelle delle altre tabelle.
do $$
declare
  coppia text[];
begin
  foreach coppia slice 1 in array array[
    ['daily_routines', 'fk_routine_recipient_owner'],
    ['daily_activity_logs', 'fk_log_recipient_owner'],
    ['care_calendar_events', 'fk_event_recipient_owner']] loop
    if not exists (select 1 from pg_constraint where conname = coppia[2]) then
      execute format('alter table public.%I add constraint %I foreign key (recipient_id, caregiver_id)
        references public.care_recipients(id, caregiver_id) on delete cascade', coppia[1], coppia[2]);
    end if;
    execute format('alter table public.%I drop constraint if exists %I', coppia[1], coppia[1] || '_recipient_id_fkey');
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 2. Sicurezza: RLS, permessi minimi, policy
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.care_recipients enable row level security;
alter table public.care_tasks enable row level security;
alter table public.professionals enable row level security;
alter table public.care_connections enable row level security;
alter table public.recipient_profiles enable row level security;
alter table public.recipient_conditions enable row level security;
alter table public.recipient_therapies enable row level security;
alter table public.care_circle_invites enable row level security;
alter table public.daily_routines enable row level security;
alter table public.daily_activity_logs enable row level security;
alter table public.care_calendar_events enable row level security;

revoke all on public.profiles, public.care_recipients, public.care_tasks, public.professionals,
  public.care_connections, public.recipient_profiles, public.recipient_conditions,
  public.recipient_therapies, public.care_circle_invites, public.daily_routines,
  public.daily_activity_logs, public.care_calendar_events
  from public, anon, authenticated;

-- Sui profili si legge il proprio e si modifica solo il nome: niente escalation di ruolo.
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select on public.professionals to anon, authenticated;
grant select, insert, update, delete on public.care_recipients, public.care_tasks,
  public.recipient_profiles, public.recipient_conditions, public.recipient_therapies,
  public.care_circle_invites, public.daily_routines, public.daily_activity_logs,
  public.care_calendar_events to authenticated;
-- care_connections: nessun accesso diretto, solo tramite le funzioni della sezione 3.

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
drop policy if exists profiles_update_name_only on public.profiles;
create policy profiles_update_name_only on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists professionals_select_published on public.professionals;
create policy professionals_select_published on public.professionals for select to anon, authenticated
  using (is_published = true);

-- Assistiti, attività e profilo esteso: per ogni tabella una policy che dà accesso
-- solo al caregiver proprietario, e una "restrictive" che esclude sempre gli
-- account paziente (si combinano in AND: devono valere entrambe).
do $$
declare t text;
begin
  foreach t in array array['care_recipients', 'care_tasks', 'recipient_profiles',
                           'recipient_conditions', 'recipient_therapies', 'care_circle_invites',
                           'daily_routines', 'daily_activity_logs', 'care_calendar_events'] loop
    execute format('drop policy if exists %1$s_owner on public.%1$s', t);
    execute format('create policy %1$s_owner on public.%1$s for all to authenticated
      using (caregiver_id = (select auth.uid())) with check (caregiver_id = (select auth.uid()))', t);
    execute format('drop policy if exists %1$s_account_role on public.%1$s', t);
    execute format('create policy %1$s_account_role on public.%1$s as restrictive for all to authenticated
      using ((select role from public.profiles where id = (select auth.uid())) <> ''patient'')', t);
  end loop;
end $$;

-- Policy delle versioni precedenti, sostituite da quelle qui sopra: si tolgono così
-- lo script porta allo stesso stato anche un database configurato con i vecchi file.
drop policy if exists recipients_select_own on public.care_recipients;
drop policy if exists recipients_insert_own on public.care_recipients;
drop policy if exists recipients_update_own on public.care_recipients;
drop policy if exists recipients_delete_own on public.care_recipients;
drop policy if exists recipients_account_role on public.care_recipients;
drop policy if exists tasks_select_own on public.care_tasks;
drop policy if exists tasks_insert_own on public.care_tasks;
drop policy if exists tasks_update_own on public.care_tasks;
drop policy if exists tasks_delete_own on public.care_tasks;
drop policy if exists tasks_account_role on public.care_tasks;
drop policy if exists daily_routines_owner_all on public.daily_routines;
drop policy if exists daily_logs_owner_all on public.daily_activity_logs;
drop policy if exists daily_logs_account_role on public.daily_activity_logs;
drop policy if exists care_calendar_events_owner_all on public.care_calendar_events;

-- -----------------------------------------------------------------------------
-- 3. Funzioni
-- -----------------------------------------------------------------------------
-- Tutte "security definer" con search_path vuoto (protezione standard), e tutte
-- verificano chi le chiama con auth.uid().

-- Alla registrazione: profilo con ruolo patient o caregiver, mai altro.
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
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Il caregiver (email confermata) crea un invito: riceve il codice, si salva l'hash.
create or replace function public.create_care_invite()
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

-- Il paziente (email confermata) usa il codice: la richiesta passa in attesa di approvazione.
create or replace function public.claim_care_invite(invite_code uuid)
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

-- Approva / rifiuta (paziente), revoca (entrambi), annulla (caregiver).
create or replace function public.update_care_connection(connection_id uuid, action text)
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

-- Elenco dei propri collegamenti. Il nome dell'altra parte si vede solo dopo
-- l'approvazione (o, al paziente, quando deve decidere).
create or replace function public.list_care_connections()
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

-- RF-06: l'utente cancella il proprio account e tutti i dati collegati.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then
    raise exception 'Accesso richiesto.';
  end if;

  delete from public.care_calendar_events where caregiver_id = actor;
  delete from public.daily_activity_logs where caregiver_id = actor;
  delete from public.daily_routines where caregiver_id = actor;
  delete from public.care_tasks where caregiver_id = actor;
  delete from public.care_recipients where caregiver_id = actor;
  delete from public.care_connections where caregiver_id = actor or patient_id = actor;
  delete from public.profiles where id = actor;
  delete from auth.users where id = actor;
end;
$$;

revoke execute on function public.create_care_invite(), public.claim_care_invite(uuid),
  public.update_care_connection(uuid, text), public.list_care_connections(),
  public.delete_my_account() from public, anon, authenticated;
grant execute on function public.create_care_invite(), public.claim_care_invite(uuid),
  public.update_care_connection(uuid, text), public.list_care_connections(),
  public.delete_my_account() to authenticated;

-- -----------------------------------------------------------------------------
-- 4. (Facoltativo) Utenti di prova: nome e ruolo.
-- Prima crearli da Authentication → Users → Add user → Create new user, con
-- password e "Auto Confirm User": caregiver@carmela.test, paziente@carmela.test.
-- Se non esistono, queste righe non fanno nulla.
-- -----------------------------------------------------------------------------

update public.profiles p set full_name = 'Mario (caregiver)'
  from auth.users u where u.id = p.id and u.email = 'caregiver@carmela.test';
update public.profiles p set role = 'patient', full_name = 'Antonio (paziente)'
  from auth.users u where u.id = p.id and u.email = 'paziente@carmela.test';

commit;

-- Controllo: utenti di prova con ruolo ed email confermata.
select u.email, p.role, p.full_name, u.email_confirmed_at is not null as email_confermata
  from auth.users u join public.profiles p on p.id = u.id
 where u.email like '%@carmela.test';
