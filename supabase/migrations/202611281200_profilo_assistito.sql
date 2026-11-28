-- Profilo esteso dell'assistito (SRS RF-03, RF-04, RF-13, RF-38).
-- Eseguire UNA volta nel SQL Editor, dopo le migrazioni precedenti.
--
-- ATTENZIONE: queste tabelle contengono dati sanitari (art. 9 GDPR). Nella demo
-- si usano SOLO dati inventati. Prima di dati reali servono le misure di
-- docs/SECURITY.md (cifratura applicativa lato server, DPIA, audit degli accessi).
-- L'archivio documenti NON ha ancora una tabella: resta solo in demo finché non
-- esiste la cifratura lato server con chiavi fuori dal database.
--
-- Accesso: oggi solo il caregiver proprietario (RLS caregiver_id = auth.uid()).
-- TODO: estendere le policy ai membri del cerchio attivi in base al permesso.

begin;

create table public.recipient_profiles (
  recipient_id uuid primary key,
  caregiver_id uuid not null references auth.users(id) on delete cascade,
  codice_fiscale text not null default ''
    check (codice_fiscale = '' or codice_fiscale ~ '^[A-Z]{6}[0-9]{2}[A-EHLMPRST][0-9]{2}[A-Z][0-9]{3}[A-Z]$'),
  comune text not null default '' check (char_length(comune) <= 80),
  medico_base text not null default '' check (char_length(medico_base) <= 90),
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

create table public.recipient_conditions (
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
create index idx_conditions_owner on public.recipient_conditions(caregiver_id, recipient_id);

create table public.recipient_therapies (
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
create index idx_therapies_owner on public.recipient_therapies(caregiver_id, recipient_id);

create table public.care_circle_invites (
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
create index idx_circle_owner on public.care_circle_invites(caregiver_id, recipient_id);

alter table public.recipient_profiles enable row level security;
alter table public.recipient_conditions enable row level security;
alter table public.recipient_therapies enable row level security;
alter table public.care_circle_invites enable row level security;

revoke all on public.recipient_profiles, public.recipient_conditions, public.recipient_therapies,
  public.care_circle_invites from public, anon, authenticated;
grant select, insert, update, delete on public.recipient_profiles, public.recipient_conditions,
  public.recipient_therapies, public.care_circle_invites to authenticated;

-- Stesse regole per le quattro tabelle: solo il caregiver proprietario, mai un account paziente.
do $$
declare t text;
begin
  foreach t in array array['recipient_profiles', 'recipient_conditions', 'recipient_therapies', 'care_circle_invites'] loop
    execute format('create policy %1$s_owner on public.%1$s for all to authenticated
      using (caregiver_id = (select auth.uid())) with check (caregiver_id = (select auth.uid()))', t);
    execute format('create policy %1$s_account_role on public.%1$s as restrictive for all to authenticated
      using ((select role from public.profiles where id = (select auth.uid())) <> ''patient'')', t);
  end loop;
end $$;

commit;
