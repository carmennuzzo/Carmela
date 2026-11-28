-- TEAM 3 (concordato con TEAM 2) — Regione e anno di nascita dell'assistito.
-- Servono a Carmelina per scegliere le fonti della regione giusta e adattare la
-- risposta. Dati NON clinici e facoltativi. All'LLM arrivano solo regione ed età
-- approssimativa, mai il nome né l'anno di nascita.
-- Eseguire UNA volta nel SQL Editor, dopo 202611280000_init.sql.
-- Le policy RLS e i grant esistenti su care_recipients valgono anche per queste colonne.

alter table public.care_recipients
  add column if not exists regione text
    check (regione is null or regione in ('Abruzzo','Basilicata','Calabria','Campania','Emilia-Romagna','Friuli-Venezia Giulia','Lazio','Liguria','Lombardia','Marche','Molise','Piemonte','Puglia','Sardegna','Sicilia','Toscana','Trentino-Alto Adige','Umbria','Valle d''Aosta','Veneto')),
  add column if not exists anno_nascita smallint
    check (anno_nascita is null or anno_nascita between 1900 and 2100);

comment on column public.care_recipients.regione is 'Regione di residenza (facoltativa): filtra le fonti regionali di Carmelina.';
comment on column public.care_recipients.anno_nascita is 'Anno di nascita (facoltativo): all''LLM arriva solo l''età approssimativa.';
