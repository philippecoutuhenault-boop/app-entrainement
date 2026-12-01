-- Synchro Garmin (sous-étape 1e-2). La tâche Vercel Cron n'a pas de session :
-- elle appelle la base avec la clé secrète (rôle service_role), où auth.uid()
-- est vide. Les fonctions d'import reçoivent donc l'utilisateur en paramètre;
-- celles de 1d deviennent des enveloppes qui passent auth.uid(). Une seule
-- règle de doublon pour l'import .FIT et la synchro : même famille de sport,
-- début à 60 s près. Aucune table ni colonne nouvelle.

-- 1. Doublon pour un utilisateur donné.
-- security invoker : pour un compte connecté, la RLS limite déjà la recherche à
-- ses propres activités (passer l'identifiant d'un autre ne trouve rien).
create or replace function public.trouver_doublon_pour(p_user_id uuid, p_debut timestamptz, p_sport text)
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id
  from public.activities a
  where a.user_id = p_user_id
    and a.debut between p_debut - interval '60 seconds' and p_debut + interval '60 seconds'
    and public.famille_sport(a.sport) = public.famille_sport(p_sport)
  order by abs(extract(epoch from a.debut - p_debut))
  limit 1
$$;

create or replace function public.trouver_doublon(p_debut timestamptz, p_sport text)
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select public.trouver_doublon_pour((select auth.uid()), p_debut, p_sport)
$$;

-- 2. Import d'une activité et de ses flux en une transaction, pour un utilisateur donné.
-- Même contenu de p_activite et p_flux qu'en 1d (source « fit » ou « garmin »).
-- Doublon aussi si la même source a déjà le même identifiant externe
-- (ex. une activité Garmin déjà synchronisée).
-- Pour un compte connecté, la RLS refuse d'écrire chez un autre utilisateur.
create or replace function public.importer_activite_pour(p_user_id uuid, p_activite jsonb, p_flux jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_debut timestamptz := (p_activite ->> 'debut')::timestamptz;
  v_sport text := p_activite ->> 'sport';
  v_id uuid;
begin
  if p_user_id is null then
    raise exception 'importer_activite_pour : utilisateur manquant' using errcode = '22004';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('importer_activite:' || p_user_id::text, 0));

  select a.id into v_id
  from public.activities a
  where a.user_id = p_user_id
    and a.source = p_activite ->> 'source'
    and a.id_externe = p_activite ->> 'id_externe';
  if v_id is null then
    v_id := public.trouver_doublon_pour(p_user_id, v_debut, v_sport);
  end if;
  if v_id is not null then
    return jsonb_build_object('statut', 'doublon', 'id', v_id);
  end if;

  insert into public.activities
    (user_id, source, id_externe, debut, sport, sous_sport, duree_s, duree_ecoulee_s,
     distance_m, denivele_pos_m, fc_moy, fc_max, puissance_moy, puissance_norm,
     temps_par_zone, fichier_fit)
  values
    (p_user_id, p_activite ->> 'source', p_activite ->> 'id_externe', v_debut, v_sport,
     p_activite ->> 'sous_sport',
     (p_activite ->> 'duree_s')::integer, (p_activite ->> 'duree_ecoulee_s')::integer,
     (p_activite ->> 'distance_m')::numeric, (p_activite ->> 'denivele_pos_m')::numeric,
     (p_activite ->> 'fc_moy')::smallint, (p_activite ->> 'fc_max')::smallint,
     (p_activite ->> 'puissance_moy')::smallint, (p_activite ->> 'puissance_norm')::smallint,
     p_activite -> 'temps_par_zone', p_activite ->> 'fichier_fit')
  returning id into v_id;

  if p_flux is not null and jsonb_typeof(p_flux) = 'object' then
    insert into public.activity_streams
      (user_id, activity_id, nb_echantillons, encodage, temps, fc, vitesse, puissance, altitude)
    values
      (p_user_id, v_id, (p_flux ->> 'nb_echantillons')::integer,
       coalesce(p_flux ->> 'encodage', 'gzip-json'),
       decode(p_flux ->> 'temps', 'base64'), decode(p_flux ->> 'fc', 'base64'),
       decode(p_flux ->> 'vitesse', 'base64'), decode(p_flux ->> 'puissance', 'base64'),
       decode(p_flux ->> 'altitude', 'base64'));
  end if;

  return jsonb_build_object('statut', 'importe', 'id', v_id);
end;
$$;

create or replace function public.importer_activite(p_activite jsonb, p_flux jsonb)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select public.importer_activite_pour((select auth.uid()), p_activite, p_flux)
$$;

-- 3. Droits : comptes connectés (soumis à la RLS) et clé secrète (synchro).
revoke all on function public.trouver_doublon_pour(uuid, timestamptz, text) from public, anon;
grant execute on function public.trouver_doublon_pour(uuid, timestamptz, text) to authenticated, service_role;
revoke all on function public.importer_activite_pour(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.importer_activite_pour(uuid, jsonb, jsonb) to authenticated, service_role;
grant execute on function public.famille_sport(text) to service_role;
grant execute on function public.trouver_doublon(timestamptz, text) to service_role;
grant execute on function public.importer_activite(jsonb, jsonb) to service_role;
