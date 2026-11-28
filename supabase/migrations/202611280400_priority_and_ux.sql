begin;

alter table public.daily_routines
  add column if not exists priority text not null default 'normal'
  check (priority in ('normal', 'important', 'urgent'));

alter table public.daily_activity_logs
  add column if not exists priority text not null default 'normal'
  check (priority in ('normal', 'important', 'urgent'));

alter table public.care_calendar_events
  add column if not exists priority text not null default 'normal'
  check (priority in ('normal', 'important', 'urgent'));

-- RF-06: consente all'utente autenticato di cancellare il proprio profilo e tutti i dati collegati.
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

revoke execute on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;

commit;
