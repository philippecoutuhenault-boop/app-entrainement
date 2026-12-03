-- Prévu vs réalisé (étape 2b) : liaison d'une activité à sa séance prévue.
--
-- activities.liaison :
--   null      : jamais décidée; l'activité peut être liée automatiquement.
--   'auto'    : liée automatiquement (même jour à Toronto, même famille de sport).
--   'manuel'  : liée à la main, ou déliée à la main (planned_workout_id vide).
--               L'automatique ne la modifie jamais.
-- Une séance prévue reçoit au plus une activité (index unique).

-- 1. Colonne et unicité.
alter table public.activities
  add column if not exists liaison text check (liaison in ('auto', 'manuel'));

create unique index if not exists activities_planned_workout_unique_idx
  on public.activities (planned_workout_id) where planned_workout_id is not null;

-- 2. Liens automatiques (paires calculées par lib/metrics/liaison.ts).
-- p_liens : [{ "activite": uuid, "seance": uuid }, ...]. Une paire n'est
-- appliquée que si l'activité n'a jamais été liée ni déliée (liaison vide) et
-- que la séance n'a encore aucune activité : les liens existants ne changent
-- jamais. Une paire devenue invalide est ignorée sans erreur. L'activité
-- reprend le type de la séance si elle n'en a pas.
-- security invoker : la RLS limite tout aux lignes du compte connecté; la
-- synchro sans session passe par la clé secrète (service_role).
create or replace function public.appliquer_liaisons_auto_pour(p_user_id uuid, p_liens jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  l record;
  n integer := 0;
  k integer;
begin
  if p_user_id is null then
    raise exception 'utilisateur manquant' using errcode = '22004';
  end if;
  if p_liens is null or jsonb_typeof(p_liens) <> 'array' then
    raise exception 'p_liens : tableau attendu' using errcode = '22023';
  end if;

  for l in select * from jsonb_to_recordset(p_liens) as x(activite uuid, seance uuid) loop
    begin
      update public.activities a
        set planned_workout_id = s.id,
            liaison = 'auto',
            type = coalesce(a.type, s.type)
        from public.planned_workouts s
        where a.id = l.activite
          and a.user_id = p_user_id
          and a.planned_workout_id is null
          and a.liaison is null
          and s.id = l.seance
          and s.user_id = p_user_id
          and not exists (select 1 from public.activities b where b.planned_workout_id = s.id);
      get diagnostics k = row_count;
      n := n + k;
    exception when unique_violation then
      null;  -- séance prise entre-temps : on laisse le lien existant
    end;
  end loop;
  return n;
end;
$$;

revoke all on function public.appliquer_liaisons_auto_pour(uuid, jsonb) from public, anon;
grant execute on function public.appliquer_liaisons_auto_pour(uuid, jsonb) to authenticated, service_role;

-- 3. Liaison manuelle (compte connecté), en une transaction.
-- p_seance non vide : l'activité qui occupait cette séance est déliée (et
-- marquée 'manuel' : l'automatique ne la relie plus), puis p_activite est liée
-- à la main et reprend le type de la séance si elle n'en a pas.
-- p_seance vide : p_activite est déliée à la main.
create or replace function public.lier_activite_seance(p_activite uuid, p_seance uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_type text;
begin
  if v_user is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  perform 1 from public.activities where id = p_activite and user_id = v_user for update;
  if not found then
    raise exception 'activité introuvable' using errcode = 'P0002';
  end if;

  if p_seance is null then
    update public.activities set planned_workout_id = null, liaison = 'manuel' where id = p_activite;
    return;
  end if;

  select type into v_type from public.planned_workouts where id = p_seance and user_id = v_user;
  if not found then
    raise exception 'séance introuvable' using errcode = 'P0002';
  end if;

  update public.activities
    set planned_workout_id = null, liaison = 'manuel'
    where planned_workout_id = p_seance and id <> p_activite and user_id = v_user;

  update public.activities
    set planned_workout_id = p_seance, liaison = 'manuel', type = coalesce(type, v_type)
    where id = p_activite;
end;
$$;

revoke all on function public.lier_activite_seance(uuid, uuid) from public, anon;
grant execute on function public.lier_activite_seance(uuid, uuid) to authenticated;
