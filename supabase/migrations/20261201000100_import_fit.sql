-- Import de fichiers .FIT (sous-étape 1d) : colonnes lues dans le message
-- « session », règle de doublon commune (import .FIT et synchro Garmin),
-- import en une transaction et bucket privé pour les fichiers bruts.

-- 1. Colonnes supplémentaires des activités.
alter table public.activities
  add column sous_sport text check (sous_sport in ('piscine', 'eau_libre')),
  add column duree_ecoulee_s integer check (duree_ecoulee_s >= 0),  -- pauses comprises
  add column fc_max smallint check (fc_max between 20 and 250),
  add column puissance_norm smallint check (puissance_norm >= 0);

-- 2. Famille de sport pour les doublons : course et trail, vélo route et
-- home-trainer sont comparés ensemble (une source peut ignorer le sous-type).
create or replace function public.famille_sport(p_sport text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_sport in ('course', 'trail') then 'course'
    when p_sport in ('velo_route', 'home_trainer') then 'velo'
    else p_sport
  end
$$;

-- 3. Doublon : une activité de l'utilisateur connecté qui commence à 60 s près,
-- de la même famille de sport. Renvoie la plus proche, ou null.
-- security invoker : la RLS limite la recherche aux activités de l'appelant.
create or replace function public.trouver_doublon(p_debut timestamptz, p_sport text)
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id
  from public.activities a
  where a.user_id = (select auth.uid())
    and a.debut between p_debut - interval '60 seconds' and p_debut + interval '60 seconds'
    and public.famille_sport(a.sport) = public.famille_sport(p_sport)
  order by abs(extract(epoch from a.debut - p_debut))
  limit 1
$$;

-- 4. Import d'une activité et de ses flux en une seule transaction.
-- Le doublon est revérifié sous verrou : deux imports simultanés du même
-- fichier ne créent qu'une activité.
--
-- p_activite : { source, id_externe, debut, sport, sous_sport, duree_s,
--   duree_ecoulee_s, distance_m, denivele_pos_m, fc_moy, fc_max,
--   puissance_moy, puissance_norm, temps_par_zone, fichier_fit }
-- p_flux : { nb_echantillons, encodage, temps, fc, vitesse, puissance,
--   altitude } (colonnes en base64), ou null.
-- Renvoie { "statut": "importe" | "doublon", "id": <activité> }.
create or replace function public.importer_activite(p_activite jsonb, p_flux jsonb)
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
  perform pg_advisory_xact_lock(
    hashtextextended('importer_activite:' || coalesce((select auth.uid())::text, ''), 0));

  v_id := public.trouver_doublon(v_debut, v_sport);
  if v_id is not null then
    return jsonb_build_object('statut', 'doublon', 'id', v_id);
  end if;

  insert into public.activities
    (source, id_externe, debut, sport, sous_sport, duree_s, duree_ecoulee_s,
     distance_m, denivele_pos_m, fc_moy, fc_max, puissance_moy, puissance_norm,
     temps_par_zone, fichier_fit)
  values
    (p_activite ->> 'source', p_activite ->> 'id_externe', v_debut, v_sport,
     p_activite ->> 'sous_sport',
     (p_activite ->> 'duree_s')::integer, (p_activite ->> 'duree_ecoulee_s')::integer,
     (p_activite ->> 'distance_m')::numeric, (p_activite ->> 'denivele_pos_m')::numeric,
     (p_activite ->> 'fc_moy')::smallint, (p_activite ->> 'fc_max')::smallint,
     (p_activite ->> 'puissance_moy')::smallint, (p_activite ->> 'puissance_norm')::smallint,
     p_activite -> 'temps_par_zone', p_activite ->> 'fichier_fit')
  returning id into v_id;

  if p_flux is not null and jsonb_typeof(p_flux) = 'object' then
    insert into public.activity_streams
      (activity_id, nb_echantillons, encodage, temps, fc, vitesse, puissance, altitude)
    values
      (v_id, (p_flux ->> 'nb_echantillons')::integer,
       coalesce(p_flux ->> 'encodage', 'gzip-json'),
       decode(p_flux ->> 'temps', 'base64'), decode(p_flux ->> 'fc', 'base64'),
       decode(p_flux ->> 'vitesse', 'base64'), decode(p_flux ->> 'puissance', 'base64'),
       decode(p_flux ->> 'altitude', 'base64'));
  end if;

  return jsonb_build_object('statut', 'importe', 'id', v_id);
end;
$$;

-- Comptes connectés seulement.
revoke all on function public.famille_sport(text) from public, anon;
grant execute on function public.famille_sport(text) to authenticated;
revoke all on function public.trouver_doublon(timestamptz, text) from public, anon;
grant execute on function public.trouver_doublon(timestamptz, text) to authenticated;
revoke all on function public.importer_activite(jsonb, jsonb) from public, anon;
grant execute on function public.importer_activite(jsonb, jsonb) to authenticated;

-- 5. Bucket privé des fichiers .FIT bruts (limite 20 Mo par fichier).
-- Chemin : <id de l'utilisateur>/<sha-256 du fichier>.fit
insert into storage.buckets (id, name, public, file_size_limit)
values ('fichiers-fit', 'fichiers-fit', false, 20971520)
on conflict (id) do nothing;

-- Chacun ne voit et n'écrit que dans son propre dossier.
create policy "fichiers-fit : lecture par le propriétaire"
  on storage.objects for select to authenticated
  using (bucket_id = 'fichiers-fit' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "fichiers-fit : ajout par le propriétaire"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'fichiers-fit' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "fichiers-fit : remplacement par le propriétaire"
  on storage.objects for update to authenticated
  using (bucket_id = 'fichiers-fit' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'fichiers-fit' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "fichiers-fit : suppression par le propriétaire"
  on storage.objects for delete to authenticated
  using (bucket_id = 'fichiers-fit' and (storage.foldername(name))[1] = (select auth.uid())::text);
