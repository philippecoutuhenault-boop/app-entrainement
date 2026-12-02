-- Sports Garmin : course sur tapis, activités virtuelles (Zwift, etc.) et nom
-- d'origine du sport. Un sport inconnu (ni Garmin ni .FIT) est enregistré « autre » avec son
-- nom d'origine (ex. « pickleball ») : il ne bloque jamais l'enregistrement.

-- 1. Sous-sports : natation (piscine, eau libre), course sur tapis, virtuel.
alter table public.activities drop constraint if exists activities_sous_sport_check;
alter table public.activities
  add constraint activities_sous_sport_check
  check (sous_sport in ('piscine', 'eau_libre', 'tapis', 'virtuel'));

-- 2. Nom d'origine du sport : type d'activité Garmin (ex. « virtual_ride ») ou
-- sport/sous-sport du .FIT (ex. « running/treadmill »), gardé tel quel.
alter table public.activities
  add column if not exists sport_origine text check (char_length(sport_origine) <= 100);

-- 3. Import : enregistre aussi sport_origine (mêmes règles de doublon qu'avant).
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
    (user_id, source, id_externe, debut, sport, sous_sport, sport_origine, duree_s, duree_ecoulee_s,
     distance_m, denivele_pos_m, fc_moy, fc_max, puissance_moy, puissance_norm,
     temps_par_zone, fichier_fit)
  values
    (p_user_id, p_activite ->> 'source', p_activite ->> 'id_externe', v_debut, v_sport,
     p_activite ->> 'sous_sport', left(p_activite ->> 'sport_origine', 100),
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
