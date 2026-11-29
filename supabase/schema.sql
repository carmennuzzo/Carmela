-- =============================================================================
-- Carmela — schema completo del database Supabase (un file solo).
--
-- Come si usa: SQL Editor → incolla tutto → Run. Gira in un'unica transazione
-- (tutto o niente) ed è rieseguibile: su un database già configurato non cambia
-- nulla, su un progetto nuovo crea tutto.
--
-- Contenuto:
--   1. tabelle: profili e ruoli, assistiti, attività, professionisti, collegamenti
--      caregiver ↔ paziente, profilo esteso dell'assistito, cerchio familiare,
--      registro quotidiano, calendario
--   2. aggiornamento dei database creati con le versioni precedenti
--   3. sicurezza: chi accede a quale assistito, RLS, permessi minimi, policy
--   4. funzioni: profilo alla registrazione, firma del registro, richieste di
--      collegamento e inviti al cerchio per email, elimina account
--
-- I dati demo degli account di prova sono in supabase/demo.sql.
--
-- Chi vede cosa (sezione 3):
--   - il caregiver proprietario dell'assistito: tutto;
--   - un familiare del cerchio che ha accettato l'invito: secondo il permesso
--     ('lettura' vede tutto, 'terapie' in più aggiorna terapie, registro e
--     attività, 'completo' legge e scrive tutto); eliminare l'assistito, gestire
--     il cerchio e i collegamenti resta solo al proprietario;
--   - il paziente che ha approvato il collegamento: legge i dati del suo
--     assistito, non modifica nulla.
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
-- caregiver_id è il proprietario: lo stesso valore si ripete su tutte le tabelle
-- figlie, dove lo imposta il trigger imposta_proprietario (sezione 4).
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

-- Collegamento tra un assistito e l'account paziente della stessa persona.
-- Il caregiver scrive l'email del paziente; la richiesta compare nell'area del
-- paziente, che la approva o la rifiuta. Approvata, il paziente legge i dati
-- del suo assistito. Stati e vincoli: sezione 2.
create table if not exists public.care_connections (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references public.profiles(id) on delete cascade,
  patient_id uuid references public.profiles(id) on delete cascade,
  recipient_id uuid,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  closed_at timestamptz,
  check (caregiver_id <> patient_id),
  constraint fk_connection_recipient_owner foreign key (recipient_id, caregiver_id)
    references public.care_recipients(id, caregiver_id) on delete cascade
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

-- Cerchio familiare: il proprietario invita per email un altro account caregiver
-- (member_id) con un permesso; l'accesso parte solo quando il familiare accetta.
-- nome e rapporto sono le etichette scelte dal proprietario; contatto è l'email
-- dell'invito. Stati e vincoli: sezione 2.
create table if not exists public.care_circle_invites (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null,
  member_id uuid references public.profiles(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 70),
  contatto text not null check (char_length(contatto) between 3 and 120),
  rapporto text not null default '' check (char_length(rapporto) <= 40),
  permesso text not null check (permesso in ('completo', 'terapie', 'lettura')),
  stato text not null default 'invitato',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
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

-- Firma di ogni voce (la imposta il trigger firma_registro, mai il browser):
--   created_by        account che ha creato la voce;
--   completed_by      account che l'ha segnata svolta / non svolta;
--   completed_by_name nome di quell'account al momento della firma, così l'export
--                     resta leggibile anche se l'account viene cancellato;
--   completed_at      ora della firma, presa dal server.
-- performed_by_name è invece dichiarato da chi registra: chi ha svolto davvero
-- l'attività, se è un'altra persona (per esempio la badante senza account).
-- Le tre colonne nuove sono aggiunte nella sezione 2.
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

-- Ricerche di account per email (richieste di collegamento e inviti al cerchio).
-- Servono solo a limitarle: chi prova molte email per scoprire chi è iscritto
-- si ferma a 20 ricerche l'ora. Nessun accesso dal browser.
create table if not exists public.email_lookups (
  id bigint generated always as identity primary key,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists email_lookups_actor_idx on public.email_lookups(actor_id, created_at);

-- -----------------------------------------------------------------------------
-- 2. Aggiornamento dei database creati con le versioni precedenti
-- -----------------------------------------------------------------------------
-- Su un progetto nuovo aggiungono solo colonne e vincoli che le tabelle qui sopra
-- non dichiarano. Nessun dato viene cancellato: le righe che il nuovo modello non
-- può usare passano a uno stato chiuso.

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

-- care_connections: prima il collegamento univa due account con un codice da
-- incollare e non indicava l'assistito. Ora parte dall'email e lega un assistito.
alter table public.care_connections add column if not exists recipient_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'fk_connection_recipient_owner') then
    alter table public.care_connections add constraint fk_connection_recipient_owner
      foreign key (recipient_id, caregiver_id) references public.care_recipients(id, caregiver_id) on delete cascade;
  end if;
end $$;
-- Le vecchie richieste senza assistito non darebbero accesso a nulla: si chiudono.
update public.care_connections set status = 'cancelled', closed_at = coalesce(closed_at, now())
 where recipient_id is null and status in ('invited', 'pending');
update public.care_connections set status = 'revoked', closed_at = coalesce(closed_at, now())
 where recipient_id is null and status = 'approved';
alter table public.care_connections
  drop column if exists code_hash,
  drop column if exists expires_at,
  drop column if exists claimed_at,
  alter column status set default 'pending',
  drop constraint if exists care_connections_status_check,
  add constraint care_connections_status_check
    check (status in ('pending', 'approved', 'declined', 'revoked', 'cancelled')),
  drop constraint if exists care_connections_open_complete,
  add constraint care_connections_open_complete
    check (status not in ('pending', 'approved') or (patient_id is not null and recipient_id is not null));
-- Un assistito ha al massimo un account paziente collegato o in attesa.
create unique index if not exists care_connections_open_recipient_idx
  on public.care_connections(recipient_id)
  where status in ('pending', 'approved');

-- care_circle_invites: prima era solo un elenco di nomi, senza accesso reale.
-- I vecchi inviti non hanno un account destinatario: si chiudono.
alter table public.care_circle_invites
  add column if not exists member_id uuid references public.profiles(id) on delete cascade,
  add column if not exists decided_at timestamptz;
update public.care_circle_invites set stato = 'revocato'
 where member_id is null and stato <> 'revocato';
alter table public.care_circle_invites
  drop constraint if exists care_circle_invites_stato_check,
  add constraint care_circle_invites_stato_check
    check (stato in ('invitato', 'attivo', 'rifiutato', 'revocato')),
  drop constraint if exists care_circle_invites_member_check,
  add constraint care_circle_invites_member_check
    check ((stato = 'revocato' or member_id is not null) and member_id is distinct from caregiver_id);
create index if not exists idx_circle_member on public.care_circle_invites(member_id);
-- Per ogni assistito, al massimo un invito aperto o attivo per persona.
create unique index if not exists care_circle_open_member_idx
  on public.care_circle_invites(recipient_id, member_id)
  where stato in ('invitato', 'attivo');

-- daily_activity_logs: firma dell'account (vedi sezione 1). Prima completed_by_name
-- era scritto a mano: quel nome era dichiarato, quindi si sposta in performed_by_name.
alter table public.daily_activity_logs
  add column if not exists created_by uuid references public.profiles(id) on delete set null,
  add column if not exists completed_by uuid references public.profiles(id) on delete set null,
  add column if not exists performed_by_name text not null default ''
    check (char_length(performed_by_name) <= 80);
update public.daily_activity_logs
   set performed_by_name = completed_by_name, completed_by_name = ''
 where created_by is null and completed_by is null
   and performed_by_name = '' and completed_by_name <> '';

-- -----------------------------------------------------------------------------
-- 3. Sicurezza: accesso agli assistiti, RLS, permessi minimi, policy
-- -----------------------------------------------------------------------------

-- Unica fonte di verità su chi accede a quale assistito, e con quale livello:
-- 'proprietario', il permesso del cerchio ('completo', 'terapie', 'lettura')
-- oppure 'paziente'. La usano le policy (tramite my_recipient_ids) e la UI.
create or replace function public.my_recipient_access()
returns table (recipient_id uuid, access text, owner_name text)
language sql stable security definer set search_path = ''
as $$
  select r.id, 'proprietario', p.full_name
    from public.care_recipients r
    join public.profiles p on p.id = r.caregiver_id
   where r.caregiver_id = auth.uid() and p.role <> 'patient'
  union all
  select m.recipient_id, m.permesso, p.full_name
    from public.care_circle_invites m
    join public.profiles p on p.id = m.caregiver_id
   where m.member_id = auth.uid() and m.stato = 'attivo'
  union all
  select c.recipient_id, 'paziente', p.full_name
    from public.care_connections c
    join public.profiles p on p.id = c.caregiver_id
   where c.patient_id = auth.uid() and c.status = 'approved';
$$;

-- Assistiti su cui chi chiama ha almeno il livello richiesto:
--   'lettura'  → tutti quelli che vede (anche come paziente);
--   'terapie'  → proprietario, 'completo' e 'terapie';
--   'completo' → proprietario e 'completo'.
-- Nelle policy si scrive "= any ((select public.my_recipient_ids(...))::uuid[])":
-- il select fa calcolare la lista una volta per query, non una volta per riga;
-- il cast serve perché senza "any ((select …))" sarebbe letto come subquery.
create or replace function public.my_recipient_ids(livello text)
returns uuid[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(distinct a.recipient_id), '{}'::uuid[])
    from public.my_recipient_access() a
   where livello = 'lettura'
      or (livello = 'terapie' and a.access in ('proprietario', 'completo', 'terapie'))
      or (livello = 'completo' and a.access in ('proprietario', 'completo'));
$$;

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
alter table public.email_lookups enable row level security;

revoke all on public.profiles, public.care_recipients, public.care_tasks, public.professionals,
  public.care_connections, public.recipient_profiles, public.recipient_conditions,
  public.recipient_therapies, public.care_circle_invites, public.daily_routines,
  public.daily_activity_logs, public.care_calendar_events, public.email_lookups
  from public, anon, authenticated;

-- Sui profili si legge il proprio e si modifica solo il nome: niente escalation di ruolo.
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select on public.professionals to anon, authenticated;
-- Assistito: si modificano solo i dati descrittivi, mai il proprietario.
grant select, insert, delete on public.care_recipients to authenticated;
grant update (nickname, relationship, regione, anno_nascita) on public.care_recipients to authenticated;
grant select, insert, update, delete on public.care_tasks, public.recipient_profiles,
  public.recipient_conditions, public.recipient_therapies, public.daily_routines,
  public.care_calendar_events to authenticated;
-- Registro: della voce esistente si cambiano solo stato, note e "svolto da";
-- la firma la scrive il trigger.
grant select, insert, delete on public.daily_activity_logs to authenticated;
grant update (status, notes, performed_by_name) on public.daily_activity_logs to authenticated;
-- Cerchio: gli inviti nascono solo da invite_circle_member (serve cercare l'email);
-- il proprietario cambia il permesso o toglie la persona.
grant select, delete on public.care_circle_invites to authenticated;
grant update (permesso) on public.care_circle_invites to authenticated;
-- care_connections ed email_lookups: nessun accesso diretto, solo tramite le funzioni.

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
drop policy if exists profiles_update_name_only on public.profiles;
create policy profiles_update_name_only on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists professionals_select_published on public.professionals;
create policy professionals_select_published on public.professionals for select to anon, authenticated
  using (is_published = true);

-- Assistiti: li crea un account non paziente, per sé; li vede chi ha accesso;
-- li modifica chi ha 'completo'; li elimina solo il proprietario.
-- Nella select il controllo diretto sul proprietario serve a insert … returning:
-- l'assistito appena creato non è ancora nell'elenco di my_recipient_ids.
drop policy if exists care_recipients_select on public.care_recipients;
create policy care_recipients_select on public.care_recipients for select to authenticated
  using (caregiver_id = (select auth.uid())
    or id = any ((select public.my_recipient_ids('lettura'))::uuid[]));
drop policy if exists care_recipients_insert on public.care_recipients;
create policy care_recipients_insert on public.care_recipients for insert to authenticated
  with check (caregiver_id = (select auth.uid())
    and (select role from public.profiles where id = (select auth.uid())) <> 'patient');
drop policy if exists care_recipients_update on public.care_recipients;
create policy care_recipients_update on public.care_recipients for update to authenticated
  using (id = any ((select public.my_recipient_ids('completo'))::uuid[]))
  with check (id = any ((select public.my_recipient_ids('completo'))::uuid[]));
drop policy if exists care_recipients_delete on public.care_recipients;
create policy care_recipients_delete on public.care_recipients for delete to authenticated
  using (caregiver_id = (select auth.uid()));

-- Dati dell'assistito: per ogni tabella il livello minimo per inserire,
-- modificare ed eliminare; leggere richiede sempre 'lettura'.
-- 'terapie' aggiorna terapie, registro e lo stato di attività ed eventi.
do $$
declare
  t record;
begin
  for t in select * from (values
    ('care_tasks',           'completo', 'terapie',  'completo'),
    ('recipient_profiles',   'completo', 'completo', 'completo'),
    ('recipient_conditions', 'completo', 'completo', 'completo'),
    ('recipient_therapies',  'terapie',  'terapie',  'terapie'),
    ('daily_routines',       'completo', 'completo', 'completo'),
    ('daily_activity_logs',  'terapie',  'terapie',  'completo'),
    ('care_calendar_events', 'completo', 'terapie',  'completo')
  ) as v(tabella, inserisci, modifica, elimina) loop
    -- Policy delle versioni precedenti, sostituite da quelle qui sotto.
    execute format('drop policy if exists %1$s_owner on public.%1$s', t.tabella);
    execute format('drop policy if exists %1$s_account_role on public.%1$s', t.tabella);

    execute format('drop policy if exists %1$s_select on public.%1$s', t.tabella);
    execute format('create policy %1$s_select on public.%1$s for select to authenticated
      using (recipient_id = any ((select public.my_recipient_ids(''lettura''))::uuid[]))', t.tabella);
    execute format('drop policy if exists %1$s_insert on public.%1$s', t.tabella);
    execute format('create policy %1$s_insert on public.%1$s for insert to authenticated
      with check (recipient_id = any ((select public.my_recipient_ids(%2$L))::uuid[]))', t.tabella, t.inserisci);
    execute format('drop policy if exists %1$s_update on public.%1$s', t.tabella);
    execute format('create policy %1$s_update on public.%1$s for update to authenticated
      using (recipient_id = any ((select public.my_recipient_ids(%2$L))::uuid[]))
      with check (recipient_id = any ((select public.my_recipient_ids(%2$L))::uuid[]))', t.tabella, t.modifica);
    execute format('drop policy if exists %1$s_delete on public.%1$s', t.tabella);
    execute format('create policy %1$s_delete on public.%1$s for delete to authenticated
      using (recipient_id = any ((select public.my_recipient_ids(%2$L))::uuid[]))', t.tabella, t.elimina);
  end loop;
end $$;

-- Cerchio: le righe le vede e le gestisce solo il proprietario. Il familiare vede
-- i propri inviti con list_circle_invites_for_me.
drop policy if exists care_circle_invites_owner on public.care_circle_invites;
drop policy if exists care_circle_invites_account_role on public.care_circle_invites;
drop policy if exists care_circle_invites_owner_only on public.care_circle_invites;
create policy care_circle_invites_owner_only on public.care_circle_invites for all to authenticated
  using (caregiver_id = (select auth.uid())) with check (caregiver_id = (select auth.uid()));

-- Policy delle versioni precedenti, sostituite da quelle qui sopra: si tolgono così
-- lo script porta allo stesso stato anche un database configurato con i vecchi file.
drop policy if exists care_recipients_owner on public.care_recipients;
drop policy if exists care_recipients_account_role on public.care_recipients;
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
-- 4. Funzioni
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

-- Sulle tabelle figlie caregiver_id è sempre il proprietario dell'assistito: lo
-- prende il database, così un familiare del cerchio può scrivere senza conoscerlo
-- e nessuno può indicarne un altro. Se l'assistito non esiste resta null e
-- l'inserimento fallisce.
create or replace function public.imposta_proprietario()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  select r.caregiver_id into new.caregiver_id
    from public.care_recipients r where r.id = new.recipient_id;
  return new;
end;
$$;
do $$
declare t text;
begin
  foreach t in array array['care_tasks', 'recipient_profiles', 'recipient_conditions',
                           'recipient_therapies', 'daily_routines', 'daily_activity_logs',
                           'care_calendar_events'] loop
    execute format('drop trigger if exists imposta_proprietario on public.%I', t);
    execute format('create trigger imposta_proprietario before insert or update of recipient_id
      on public.%I for each row execute function public.imposta_proprietario()', t);
  end loop;
end $$;

-- Firma del registro: chi crea e chi segna svolta / non svolta lo decide il
-- database con auth.uid(), e l'ora è quella del server. Quello che manda il
-- browser in questi campi viene ignorato. La firma si rinnova solo quando cambia
-- lo stato o "svolto da"; correggere una nota non la cambia. Senza utente
-- (SQL Editor, demo.sql) la voce resta com'è, e così quando la modifica viene
-- da un'altra tabella (pg_trigger_depth() > 1): per esempio "on delete set null"
-- dopo la cancellazione di un account, che deve poter togliere created_by.
create or replace function public.firma_registro()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null or pg_trigger_depth() > 1 then
    return new;
  end if;

  new.performed_by_name := trim(new.performed_by_name);
  if tg_op = 'INSERT' then
    new.created_by := actor;
  else
    new.created_by := old.created_by;
  end if;

  if new.status = 'pending' then
    new.completed_by := null;
    new.completed_by_name := '';
    new.completed_at := null;
    new.performed_by_name := '';
  elsif tg_op = 'INSERT' or new.status <> old.status or new.performed_by_name <> old.performed_by_name then
    new.completed_by := actor;
    new.completed_by_name := coalesce((select left(p.full_name, 80) from public.profiles p where p.id = actor), '');
    new.completed_at := now();
  else
    new.completed_by := old.completed_by;
    new.completed_by_name := old.completed_by_name;
    new.completed_at := old.completed_at;
  end if;
  return new;
end;
$$;
drop trigger if exists firma_registro on public.daily_activity_logs;
create trigger firma_registro before insert or update on public.daily_activity_logs
  for each row execute function public.firma_registro();

-- Interna: account con email confermata e ruolo indicato, oppure null.
create or replace function public.trova_account(email_cercata text, ruolo text)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select p.id
    from auth.users u join public.profiles p on p.id = u.id
   where lower(u.email) = lower(trim(email_cercata))
     and p.role = ruolo and u.email_confirmed_at is not null
   limit 1;
$$;

-- Interna: conta una ricerca per email e blocca oltre 20 l'ora. Le ricerche
-- senza risultato non sollevano errori, così restano contate.
create or replace function public.registra_ricerca_email()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  delete from public.email_lookups where actor_id = actor and created_at < now() - interval '1 day';
  if (select count(*) from public.email_lookups
       where actor_id = actor and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Troppe ricerche in poco tempo: riprova tra un''ora.';
  end if;
  insert into public.email_lookups (actor_id) values (actor);
end;
$$;

-- Interna: l'assistito è di chi chiama, e chi chiama è un caregiver con email confermata.
create or replace function public.e_mio_assistito(assistito uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.care_recipients r
      join public.profiles p on p.id = r.caregiver_id
      join auth.users u on u.id = r.caregiver_id
     where r.id = assistito and r.caregiver_id = auth.uid()
       and p.role = 'caregiver' and u.email_confirmed_at is not null);
$$;

-- Funzioni del flusso a codice, sostituite dalla richiesta per email.
drop function if exists public.create_care_invite();
drop function if exists public.claim_care_invite(uuid);

-- Il caregiver chiede di collegare un suo assistito all'account paziente con
-- quell'email. Restituisce l'id della richiesta, oppure null se non esiste un
-- account paziente con email confermata a quell'indirizzo.
create or replace function public.request_patient_link(target_recipient uuid, patient_email text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  paziente uuid;
  connection_id uuid;
begin
  if not public.e_mio_assistito(target_recipient) then
    raise exception 'Puoi collegare solo i tuoi assistiti, con un account caregiver ed email confermata.';
  end if;

  perform public.registra_ricerca_email();
  paziente := public.trova_account(patient_email, 'patient');
  if paziente is null then
    return null;
  end if;

  insert into public.care_connections (caregiver_id, patient_id, recipient_id, status)
  values (actor, paziente, target_recipient, 'pending')
  returning id into connection_id;
  return connection_id;
exception when unique_violation then
  raise exception 'C''è già una richiesta aperta o un collegamento attivo per questo assistito o con questa persona.';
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
    decided_at = case when action in ('approve', 'decline') then now() else c.decided_at end,
    closed_at = case when action in ('revoke', 'cancel') then now() else c.closed_at end
  where c.id = connection_id and (
    (action in ('approve', 'decline') and c.status = 'pending' and c.patient_id = actor)
    or (action = 'revoke' and c.status = 'approved' and actor in (c.patient_id, c.caregiver_id))
    or (action = 'cancel' and c.status = 'pending' and c.caregiver_id = actor)
  );

  if not found then
    raise exception 'La richiesta non è più disponibile per questa operazione.';
  end if;
end;
$$;

-- Elenco dei propri collegamenti. Il paziente vede sempre il nome del caregiver
-- che gli ha scritto (anche dopo revoca o rifiuto, per sapere di chi si tratta);
-- il caregiver vede il nome del paziente solo mentre il collegamento è attivo.
-- recipient_name è il soprannome dato dal caregiver.
drop function if exists public.list_care_connections();
create function public.list_care_connections()
returns table (id uuid, status text, other_name text, recipient_id uuid, recipient_name text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.id,
    c.status,
    case when c.status = 'approved' or c.patient_id = auth.uid()
      then p.full_name end,
    c.recipient_id,
    r.nickname,
    c.created_at
  from public.care_connections c
  left join public.care_recipients r on r.id = c.recipient_id
  left join public.profiles p on p.id =
    case when c.patient_id = auth.uid() then c.caregiver_id else c.patient_id end
  where auth.uid() in (c.caregiver_id, c.patient_id)
  order by c.created_at desc;
$$;

-- Il proprietario invita nel cerchio l'account caregiver con quell'email.
-- Restituisce l'id dell'invito, oppure null se non esiste un account caregiver
-- con email confermata a quell'indirizzo.
create or replace function public.invite_circle_member(
  target_recipient uuid, member_email text, member_name text, relation text, access_level text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  membro uuid;
  invite_id uuid;
begin
  if not public.e_mio_assistito(target_recipient) then
    raise exception 'Puoi invitare persone solo per i tuoi assistiti, con un account caregiver ed email confermata.';
  end if;
  if access_level is null or access_level not in ('completo', 'terapie', 'lettura') then
    raise exception 'Permesso non valido.';
  end if;

  perform public.registra_ricerca_email();
  membro := public.trova_account(member_email, 'caregiver');
  if membro is null then
    return null;
  end if;
  if membro = actor then
    raise exception 'Questa è la tua email: sei già il caregiver principale.';
  end if;

  insert into public.care_circle_invites
    (caregiver_id, recipient_id, member_id, nome, contatto, rapporto, permesso, stato)
  values (actor, target_recipient, membro, left(trim(member_name), 70),
    lower(trim(member_email)), left(trim(coalesce(relation, '')), 40), access_level, 'invitato')
  returning id into invite_id;
  return invite_id;
exception when unique_violation then
  raise exception 'Questa persona è già nel cerchio o ha un invito in attesa.';
end;
$$;

-- Il familiare accetta o rifiuta un invito, oppure lascia il cerchio.
-- (Il proprietario toglie una persona eliminando la riga.)
create or replace function public.update_circle_invite(invite_id uuid, action text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.care_circle_invites m
  set stato = case action
      when 'accept' then 'attivo'
      when 'decline' then 'rifiutato'
      when 'leave' then 'revocato'
    end,
    decided_at = now()
  where m.id = invite_id and m.member_id = auth.uid() and (
    (action in ('accept', 'decline') and m.stato = 'invitato')
    or (action = 'leave' and m.stato = 'attivo')
  );

  if not found then
    raise exception 'L''invito non è più disponibile per questa operazione.';
  end if;
end;
$$;

-- Inviti ricevuti da chi chiama, aperti o attivi, con chi li ha mandati e per chi.
create or replace function public.list_circle_invites_for_me()
returns table (id uuid, recipient_id uuid, recipient_name text, owner_name text,
  permesso text, stato text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select m.id, m.recipient_id, r.nickname, p.full_name, m.permesso, m.stato, m.created_at
    from public.care_circle_invites m
    join public.care_recipients r on r.id = m.recipient_id
    join public.profiles p on p.id = m.caregiver_id
   where m.member_id = auth.uid() and m.stato in ('invitato', 'attivo')
   order by m.created_at desc;
$$;

-- RF-06: l'utente cancella il proprio account e tutti i dati collegati.
-- Le voci del registro firmate su assistiti di altri restano, con il nome della
-- firma ma senza il collegamento all'account (on delete set null).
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
  -- Gli account di prova hanno le credenziali pubbliche sulla pagina di login:
  -- nessuno deve poterli cancellare durante una demo.
  if exists (select 1 from auth.users where id = actor and email like '%@carmela.test') then
    raise exception 'Gli account demo non si possono eliminare.';
  end if;

  delete from public.care_calendar_events where caregiver_id = actor;
  delete from public.daily_activity_logs where caregiver_id = actor;
  delete from public.daily_routines where caregiver_id = actor;
  delete from public.care_tasks where caregiver_id = actor;
  delete from public.care_recipients where caregiver_id = actor;
  delete from public.care_connections where caregiver_id = actor or patient_id = actor;
  delete from public.care_circle_invites where member_id = actor;
  delete from public.profiles where id = actor;
  delete from auth.users where id = actor;
end;
$$;

-- Le funzioni interne non si chiamano dal browser; le altre solo da utenti autenticati.
revoke execute on function public.trova_account(text, text), public.registra_ricerca_email(),
  public.e_mio_assistito(uuid), public.imposta_proprietario(), public.firma_registro()
  from public, anon, authenticated;
revoke execute on function public.my_recipient_access(), public.my_recipient_ids(text),
  public.request_patient_link(uuid, text), public.update_care_connection(uuid, text),
  public.list_care_connections(), public.invite_circle_member(uuid, text, text, text, text),
  public.update_circle_invite(uuid, text), public.list_circle_invites_for_me(),
  public.delete_my_account() from public, anon, authenticated;
grant execute on function public.my_recipient_access(), public.my_recipient_ids(text),
  public.request_patient_link(uuid, text), public.update_care_connection(uuid, text),
  public.list_care_connections(), public.invite_circle_member(uuid, text, text, text, text),
  public.update_circle_invite(uuid, text), public.list_circle_invites_for_me(),
  public.delete_my_account() to authenticated;

commit;

-- Dati demo (utenti di prova, assistiti, registro, calendario): supabase/demo.sql.
