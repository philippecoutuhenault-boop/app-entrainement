-- Vérifications après migrations + données initiales (exécutées par scripts/test-db.sh).
\set ON_ERROR_STOP on

-- 1. Comptes des données initiales.
do $$
declare n integer;
begin
  select count(*) into n from public.thresholds;
  if n <> 5 then raise exception 'thresholds : 5 attendus, % trouvés', n; end if;
  select count(*) into n from public.zones;
  if n <> 30 then raise exception 'zones : 30 attendues, % trouvées', n; end if;
  select count(*) into n from public.zones where estimee;
  if n <> 5 then raise exception 'zones estimées : 5 attendues (FC vélo), % trouvées', n; end if;
  select count(*) into n from public.races;
  if n <> 5 then raise exception 'races : 5 attendues, % trouvées', n; end if;
  select count(*) into n from public.races where date_approximative;
  if n <> 3 then raise exception 'races approximatives : 3 attendues, % trouvées', n; end if;
end;
$$;

-- 2. Valeurs clés.
do $$
declare z record;
begin
  select min, max into z from public.zones zo join public.thresholds t on t.id = zo.threshold_id
    where t.sport = 'velo' and zo.type = 'fc' and zo.numero = 5;
  if z.min <> 175 or z.max <> 198 then raise exception 'Z5 FC vélo attendue 175–198'; end if;
  select min, max into z from public.zones zo join public.thresholds t on t.id = zo.threshold_id
    where t.sport = 'course' and zo.type = 'allure' and zo.numero = 4;
  if z.min <> 16.0 or z.max <> 17.5 then raise exception 'Z4 allure attendue 16–17,5 km/h'; end if;
  if (select ftp_w from public.thresholds where sport = 'velo') <> 287 then
    raise exception 'FTP attendue 287 W';
  end if;
  if exists (select 1 from public.zones zo join public.thresholds t on t.id = zo.threshold_id
             where t.sport = 'natation') then
    raise exception 'natation : aucune zone attendue';
  end if;
end;
$$;

-- 3. RLS activée sur les 9 tables, 4 politiques chacune.
do $$
declare n integer;
begin
  select count(*) into n from pg_class c join pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
      and c.relname in ('thresholds', 'zones', 'races', 'activities', 'activity_streams', 'wellness_daily',
                        'workout_templates', 'planned_workouts', 'daily_metrics');
  if n <> 9 then raise exception 'RLS : 9 tables attendues, % trouvées', n; end if;
  select count(*) into n from pg_policies where schemaname = 'public';
  if n <> 36 then raise exception 'politiques : 36 attendues, % trouvées', n; end if;
end;
$$;

-- 4. Propriétaire : voit ses lignes et peut écrire.
select id as proprio from auth.users limit 1 \gset
set request.jwt.claim.sub = :'proprio';
set app.proprio = :'proprio';
set role authenticated;
do $$
declare n integer; v_act uuid;
begin
  select count(*) into n from public.zones;
  if n <> 30 then raise exception 'propriétaire : 30 zones attendues, % vues', n; end if;
  insert into public.activities (source, id_externe, debut, sport, duree_s)
    values ('manuel', 'test-1', '2026-11-28 07:00-05', 'course', 3600) returning id into v_act;
  insert into public.activity_streams (activity_id, nb_echantillons) values (v_act, 0);
  insert into public.wellness_daily (date, fc_repos) values ('2026-11-28', 42);
  update public.races set objectif = objectif where priorite = 'A';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'propriétaire : mise à jour refusée'; end if;
end;
$$;

-- 4b. Nouveau seuil de course daté : course + trail + randonnée, anciens seuils intacts.
do $$
declare n integer; v_id uuid; v_avant text; v_apres text;
begin
  select string_agg(t.sport || t.date_effet || z.type || z.numero || z.min || '-' || z.max, ',' order by t.sport, z.type, z.numero)
    into v_avant from public.thresholds t join public.zones z on z.threshold_id = t.id;

  v_id := public.ajouter_seuil(
    '{"sport": "course", "date_effet": "2027-01-15", "fc_max": 198, "lt1_fc": 164, "lt2_fc": 183,
      "lt1_allure_kmh": 14.3, "lt2_allure_kmh": 17.2, "source": "Test lactate, janvier 2027"}',
    '[{"type": "fc", "numero": 1, "min": 124, "max": 143},
      {"type": "fc", "numero": 2, "min": 144, "max": 164},
      {"type": "fc", "numero": 3, "min": 165, "max": 177},
      {"type": "fc", "numero": 4, "min": 178, "max": 185},
      {"type": "fc", "numero": 5, "min": 186, "max": 198},
      {"type": "allure", "numero": 1, "min": null, "max": 12.8},
      {"type": "allure", "numero": 2, "min": 12.8, "max": 14.3},
      {"type": "allure", "numero": 3, "min": 14.3, "max": 16.2},
      {"type": "allure", "numero": 4, "min": 16.2, "max": 17.7},
      {"type": "allure", "numero": 5, "min": 17.7, "max": null}]');

  if (select sport from public.thresholds where id = v_id) <> 'course' then
    raise exception 'ajouter_seuil : doit renvoyer le seuil de course';
  end if;
  select count(*) into n from public.thresholds where date_effet = '2027-01-15';
  if n <> 3 then raise exception 'ajouter_seuil : 3 seuils attendus (course, trail, randonnée), % créés', n; end if;
  select count(*) into n from public.zones where threshold_id = v_id;
  if n <> 10 then raise exception 'ajouter_seuil : 10 zones de course attendues, % créées', n; end if;
  select count(*) into n from public.zones z join public.thresholds t on t.id = z.threshold_id
    where t.date_effet = '2027-01-15' and t.sport in ('trail', 'randonnee') and z.type = 'fc';
  if n <> 10 then raise exception 'ajouter_seuil : 5 zones FC attendues pour trail et randonnée, % créées', n; end if;
  if exists (select 1 from public.zones z join public.thresholds t on t.id = z.threshold_id
             where t.date_effet = '2027-01-15' and t.sport <> 'course' and z.type <> 'fc') then
    raise exception 'ajouter_seuil : zones d''allure copiées hors de la course';
  end if;

  select string_agg(t.sport || t.date_effet || z.type || z.numero || z.min || '-' || z.max, ',' order by t.sport, z.type, z.numero)
    into v_apres from public.thresholds t join public.zones z on z.threshold_id = t.id
    where t.date_effet <> '2027-01-15';
  if v_avant <> v_apres then raise exception 'ajouter_seuil : un ancien seuil a changé'; end if;

  -- Même sport et même date : refusé en entier (aucune ligne partielle).
  begin
    perform public.ajouter_seuil('{"sport": "course", "date_effet": "2027-01-15", "fc_max": 199}', '[]');
    raise exception 'ajouter_seuil : doublon de date accepté';
  exception when unique_violation then null;
  end;
  select count(*) into n from public.thresholds where date_effet = '2027-01-15';
  if n <> 3 then raise exception 'ajouter_seuil : doublon partiellement enregistré'; end if;

  -- On retire le seuil de test pour ne pas fausser les vérifications suivantes.
  delete from public.thresholds where date_effet = '2027-01-15';
end;
$$;
reset role;

-- 4c. Import .FIT : doublons à 60 s près dans la même famille de sport, flux décodés.
-- (Activité existante de la section 4 : course, 2026-11-28 07:00-05.)
set role authenticated;
do $$
declare r jsonb; v_existante uuid; v_id uuid; n integer;
begin
  select id into v_existante from public.activities where id_externe = 'test-1';

  if public.trouver_doublon('2026-11-28 07:00:59-05', 'course') is distinct from v_existante then
    raise exception 'doublon : même sport à 59 s non détecté';
  end if;
  if public.trouver_doublon('2026-11-28 06:59:01-05', 'trail') is distinct from v_existante then
    raise exception 'doublon : trail et course (même famille) non détectés';
  end if;
  if public.trouver_doublon('2026-11-28 07:01:01-05', 'course') is not null then
    raise exception 'doublon : 61 s d''écart pris pour un doublon';
  end if;
  if public.trouver_doublon('2026-11-28 07:00:00-05', 'home_trainer') is not null then
    raise exception 'doublon : autre sport pris pour un doublon';
  end if;

  r := public.importer_activite(
    '{"source": "fit", "id_externe": "sha-a", "debut": "2026-11-28T12:00:30Z", "sport": "course", "duree_s": 60}',
    null);
  if r ->> 'statut' <> 'doublon' or (r ->> 'id')::uuid <> v_existante then
    raise exception 'importer_activite : doublon attendu, reçu %', r;
  end if;

  r := public.importer_activite(
    '{"source": "fit", "id_externe": "sha-b", "debut": "2026-11-28T12:00:00Z", "sport": "home_trainer",
      "duree_s": 5208, "duree_ecoulee_s": 5207, "distance_m": 47090.34, "denivele_pos_m": 390,
      "fc_moy": 137, "fc_max": 161, "puissance_moy": 188,
      "temps_par_zone": {"fc": {"1": 5000, "2": 208, "3": 0, "4": 0, "5": 0}, "avec_signal": 5208, "sans_signal": 0},
      "fichier_fit": "x/sha-b.fit"}',
    jsonb_build_object('nb_echantillons', 2, 'encodage', 'gzip-json',
      'temps', encode('[0,1]'::bytea, 'base64'), 'fc', null, 'vitesse', null,
      'puissance', encode('[200,210]'::bytea, 'base64'), 'altitude', null));
  if r ->> 'statut' <> 'importe' then raise exception 'importer_activite : import attendu, reçu %', r; end if;
  v_id := (r ->> 'id')::uuid;
  if (select distance_m from public.activities where id = v_id) <> 47090.3
     or (select temps_par_zone #>> '{fc,1}' from public.activities where id = v_id) <> '5000' then
    raise exception 'importer_activite : valeurs mal enregistrées';
  end if;
  select count(*) into n from public.activity_streams
    where activity_id = v_id and convert_from(puissance, 'UTF8') = '[200,210]' and fc is null;
  if n <> 1 then raise exception 'importer_activite : flux mal enregistré'; end if;

  -- Fichiers : seulement dans son propre dossier du bucket privé.
  if (select public from storage.buckets where id = 'fichiers-fit') then
    raise exception 'bucket fichiers-fit : doit être privé';
  end if;
  insert into storage.objects (bucket_id, name)
    values ('fichiers-fit', current_setting('app.proprio') || '/sha-b.fit');
  begin
    insert into storage.objects (bucket_id, name)
      values ('fichiers-fit', '00000000-0000-0000-0000-0000000000aa/piege.fit');
    raise exception 'storage : écriture dans le dossier d''un autre acceptée';
  exception when insufficient_privilege then null;  -- refus RLS attendu
  end;

  delete from public.activities where id = v_id;  -- le flux suit (cascade)
end;
$$;
reset role;

-- 4d. Synchro Garmin (clé secrète, sans session) : même règle de doublon que l'import .FIT,
-- identifiant Garmin déjà connu, santé mise à jour sans doublon.
set request.jwt.claim.sub = '';
set role service_role;
do $$
declare r jsonb; v_existante uuid; v_id uuid; n integer; v_proprio uuid := current_setting('app.proprio')::uuid;
begin
  select id into v_existante from public.activities where id_externe = 'test-1';

  if public.trouver_doublon_pour(v_proprio, '2026-11-28 07:00:30-05', 'trail') is distinct from v_existante then
    raise exception 'synchro : doublon à 30 s (même famille) non détecté';
  end if;

  -- Activité déjà présente (ex. importée par .FIT) : la version Garmin n'est pas ajoutée.
  r := public.importer_activite_pour(v_proprio,
    '{"source": "garmin", "id_externe": "111", "debut": "2026-11-28T12:00:30Z", "sport": "course", "duree_s": 60}',
    null);
  if r ->> 'statut' <> 'doublon' or (r ->> 'id')::uuid <> v_existante then
    raise exception 'synchro : doublon attendu, reçu %', r;
  end if;

  r := public.importer_activite_pour(v_proprio,
    '{"source": "garmin", "id_externe": "222", "debut": "2026-11-29T18:42:34Z", "sport": "course", "duree_s": 3704}',
    jsonb_build_object('nb_echantillons', 1, 'temps', encode('[0]'::bytea, 'base64')));
  if r ->> 'statut' <> 'importe' then raise exception 'synchro : import attendu, reçu %', r; end if;
  v_id := (r ->> 'id')::uuid;
  if (select user_id from public.activities where id = v_id) <> v_proprio
     or (select user_id from public.activity_streams where activity_id = v_id) <> v_proprio then
    raise exception 'synchro : activité ou flux sans le bon propriétaire';
  end if;

  -- Activités virtuelles et sport inconnu : enregistrés, nom d'origine gardé.
  r := public.importer_activite_pour(v_proprio,
    '{"source": "garmin", "id_externe": "333", "debut": "2026-11-20T10:00:00Z", "sport": "home_trainer", "sous_sport": "virtuel", "sport_origine": "virtual_ride", "duree_s": 3600}',
    null);
  if r ->> 'statut' <> 'importe' then raise exception 'virtual_ride : import attendu, reçu %', r; end if;
  if (select sport_origine from public.activities where id = (r ->> 'id')::uuid) <> 'virtual_ride' then
    raise exception 'virtual_ride : nom d''origine non gardé';
  end if;
  delete from public.activities where id = (r ->> 'id')::uuid;
  r := public.importer_activite_pour(v_proprio,
    '{"source": "garmin", "id_externe": "444", "debut": "2026-11-21T10:00:00Z", "sport": "course", "sous_sport": "tapis", "sport_origine": "treadmill_running", "duree_s": 1800}',
    null);
  if r ->> 'statut' <> 'importe' then raise exception 'tapis : import attendu, reçu %', r; end if;
  delete from public.activities where id = (r ->> 'id')::uuid;
  r := public.importer_activite_pour(v_proprio,
    '{"source": "garmin", "id_externe": "555", "debut": "2026-11-22T10:00:00Z", "sport": "autre", "sport_origine": "pickleball", "duree_s": 1800}',
    null);
  if r ->> 'statut' <> 'importe' then raise exception 'sport inconnu : import attendu, reçu %', r; end if;
  delete from public.activities where id = (r ->> 'id')::uuid;

  -- Même identifiant Garmin, début différent : doublon par identifiant externe.
  r := public.importer_activite_pour(v_proprio,
    '{"source": "garmin", "id_externe": "222", "debut": "2026-11-29T20:00:00Z", "sport": "course", "duree_s": 1}',
    null);
  if r ->> 'statut' <> 'doublon' or (r ->> 'id')::uuid <> v_id then
    raise exception 'synchro : doublon par identifiant Garmin attendu, reçu %', r;
  end if;

  begin
    perform public.importer_activite_pour(null, '{"source": "garmin", "debut": "2026-11-29T00:00:00Z", "sport": "course", "duree_s": 1}', null);
    raise exception 'synchro : import sans utilisateur accepté';
  exception when null_value_not_allowed then null;
  end;

  -- Santé : la même journée deux fois = une ligne, mise à jour; une valeur absente n'efface rien.
  insert into public.wellness_daily (user_id, date, fc_repos, sommeil_duree_s)
    values (v_proprio, '2026-11-30', 43, 26580)
    on conflict (user_id, date) do update set fc_repos = excluded.fc_repos, sommeil_duree_s = excluded.sommeil_duree_s;
  insert into public.wellness_daily (user_id, date, fc_repos, vfc_rmssd)
    values (v_proprio, '2026-11-30', 44, 88)
    on conflict (user_id, date) do update set fc_repos = excluded.fc_repos, vfc_rmssd = excluded.vfc_rmssd;
  select count(*) into n from public.wellness_daily
    where date = '2026-11-30' and fc_repos = 44 and vfc_rmssd = 88 and sommeil_duree_s = 26580;
  if n <> 1 then raise exception 'synchro : journée de santé dupliquée ou mal mise à jour'; end if;

  delete from public.activities where id = v_id;
  delete from public.wellness_daily where date = '2026-11-30';
end;
$$;
reset role;

-- 4e. Planification (2a) : modèle, séance prévue, type d'activité, liens qui survivent aux suppressions.
set request.jwt.claim.sub = :'proprio';
set role authenticated;
do $$
declare v_modele uuid; v_seance uuid; v_act uuid; n integer;
begin
  insert into public.workout_templates (nom, sport, type, structure, duree_s, tags)
    values ('5 × 4 min Z4', 'course', 'intervalles', '{"version": 1, "elements": []}', 3000, '{intervalles}')
    returning id into v_modele;
  insert into public.planned_workouts (date, titre, sport, type, template_id, duree_prevue_s, distance_prevue_m, denivele_prevu_m)
    values ('2026-12-07', '5 × 4 min Z4', 'course', 'intervalles', v_modele, 3000, 10500, 40)
    returning id into v_seance;
  select id into v_act from public.activities where id_externe = 'test-1';

  -- Type d'activité vide par défaut, modifiable; lien vers la séance prévue.
  if (select type from public.activities where id = v_act) is not null then
    raise exception 'activities.type : vide attendu par défaut';
  end if;
  update public.activities set type = 'competition', planned_workout_id = v_seance where id = v_act;

  begin
    update public.activities set type = 'course' where id = v_act;
    raise exception 'activities.type : valeur hors liste acceptée';
  exception when check_violation then null;
  end;
  begin
    insert into public.planned_workouts (date, titre, sport, structure) values ('2026-12-08', 'x', 'course', '[]');
    raise exception 'planned_workouts.structure : tableau accepté (objet attendu)';
  exception when check_violation then null;
  end;

  -- Supprimer le modèle garde la séance (template_id vidé); supprimer la séance garde l'activité.
  delete from public.workout_templates where id = v_modele;
  if (select template_id from public.planned_workouts where id = v_seance) is not null then
    raise exception 'planned_workouts : template_id non vidé';
  end if;
  delete from public.planned_workouts where id = v_seance;
  select count(*) into n from public.activities where id = v_act and planned_workout_id is null and type = 'competition';
  if n <> 1 then raise exception 'activities : lien vers la séance non vidé ou activité perdue'; end if;
  update public.activities set type = null where id = v_act;

  -- Une séance et un modèle restent pour le test de l'intrus.
  insert into public.workout_templates (nom, sport) values ('Sortie longue 2 h Z2', 'course');
  insert into public.planned_workouts (date, titre, sport, duree_prevue_s) values ('2026-12-13', 'Sortie longue', 'course', 7200);
end;
$$;
reset role;

-- 4f. Charge (3a) : méthode gardée avec la charge, daily_metrics remplacée en entier.
set request.jwt.claim.sub = :'proprio';
set role authenticated;
do $$
declare n integer; v_id uuid;
begin
  -- Nouvelle activité : charge à calculer (méthode vide).
  select id into v_id from public.activities where id_externe = 'test-1';
  if (select methode_charge from public.activities where id = v_id) is not null then
    raise exception 'charge : méthode remplie avant le calcul';
  end if;
  update public.activities set charge = 72.4, methode_charge = 'fc', charge_source = 'flux' where id = v_id;
  begin
    update public.activities set methode_charge = 'devinee' where id = v_id;
    raise exception 'charge : méthode inconnue acceptée';
  exception when check_violation then null;
  end;
  -- Charge inconnue : vide, jamais 0.
  update public.activities set charge = null, methode_charge = 'inconnue', charge_source = null where id = v_id;

  n := public.remplacer_daily_metrics('[
    {"date": "2026-11-28", "sport": "course", "charge": 100, "nb_inconnues": 0, "ctl": 2.38, "atl": 14.29, "tsb": 0},
    {"date": "2026-11-28", "sport": "total", "charge": 100, "nb_inconnues": 1, "ctl": 2.38, "atl": 14.29, "tsb": 0,
     "acwr": null, "monotonie": null, "contrainte": null}]');
  if n <> 2 then raise exception 'daily_metrics : 2 lignes attendues, % insérées', n; end if;
  -- Deuxième remplacement : l'ancien contenu disparaît.
  n := public.remplacer_daily_metrics('[{"date": "2026-11-29", "sport": "total", "charge": 0, "nb_inconnues": 0, "ctl": 2.32, "atl": 12.24, "tsb": -11.91}]');
  select count(*) into n from public.daily_metrics;
  if n <> 1 then raise exception 'daily_metrics : 1 ligne attendue après remplacement, % vues', n; end if;
  -- Une ligne invalide annule tout le remplacement.
  begin
    perform public.remplacer_daily_metrics('[{"date": "2026-11-30", "sport": "ski", "charge": 0, "ctl": 0, "atl": 0, "tsb": 0}]');
    raise exception 'daily_metrics : sport invalide accepté';
  exception when check_violation then null;
  end;
  select count(*) into n from public.daily_metrics where date = '2026-11-29';
  if n <> 1 then raise exception 'daily_metrics : remplacement partiel après une erreur'; end if;
end;
$$;
reset role;

-- 4g. Synchro sans session (clé secrète) : remplacement pour l'utilisateur donné.
set request.jwt.claim.sub = '';
set role service_role;
do $$
declare n integer; v_proprio uuid := current_setting('app.proprio')::uuid;
begin
  n := public.remplacer_daily_metrics_pour(v_proprio,
    '[{"date": "2026-11-30", "sport": "total", "charge": 50, "nb_inconnues": 0, "ctl": 3.4, "atl": 17.6, "tsb": -9.9}]');
  select count(*) into n from public.daily_metrics where user_id = v_proprio;
  if n <> 1 then raise exception 'synchro : daily_metrics non remplacée (% lignes)', n; end if;
end;
$$;
reset role;

-- 4h. Prévu vs réalisé (2b) : liens automatiques, liens manuels, une activité par séance.
set request.jwt.claim.sub = :'proprio';
set role authenticated;
do $$
declare v_s1 uuid; v_s2 uuid; v_a1 uuid; v_a2 uuid; n integer;
  v_proprio uuid := current_setting('app.proprio')::uuid;
begin
  insert into public.planned_workouts (date, titre, sport, type, duree_prevue_s)
    values ('2026-12-14', 'Endurance 1 h', 'course', 'endurance', 3600) returning id into v_s1;
  insert into public.planned_workouts (date, titre, sport, duree_prevue_s)
    values ('2026-12-14', 'Footing 30 min', 'course', 1800) returning id into v_s2;
  insert into public.activities (source, id_externe, debut, sport, duree_s)
    values ('manuel', 'lien-1', '2026-12-14 07:00-05', 'course', 3500) returning id into v_a1;
  insert into public.activities (source, id_externe, debut, sport, duree_s)
    values ('manuel', 'lien-2', '2026-12-14 18:00-05', 'course', 1700) returning id into v_a2;

  -- Deux activités proposées pour la même séance : une seule est liée.
  n := public.appliquer_liaisons_auto_pour(v_proprio,
    jsonb_build_array(jsonb_build_object('activite', v_a1, 'seance', v_s1),
                      jsonb_build_object('activite', v_a2, 'seance', v_s1)));
  if n <> 1 then raise exception 'liaison auto : 1 lien attendu, % créés', n; end if;
  if (select liaison || ':' || type from public.activities where id = v_a1 and planned_workout_id = v_s1)
     is distinct from 'auto:endurance' then
    raise exception 'liaison auto : lien ou type de la séance manquant';
  end if;
  -- Un lien existant ne change pas.
  n := public.appliquer_liaisons_auto_pour(v_proprio, jsonb_build_array(jsonb_build_object('activite', v_a1, 'seance', v_s2)));
  if n <> 0 or (select planned_workout_id from public.activities where id = v_a1) <> v_s1 then
    raise exception 'liaison auto : un lien existant a été modifié';
  end if;
  -- La base refuse deux activités sur une séance.
  begin
    update public.activities set planned_workout_id = v_s1 where id = v_a2;
    raise exception 'deux activités liées à la même séance';
  exception when unique_violation then null;
  end;

  -- Lien manuel : a2 prend s1, a1 est déliée à la main.
  perform public.lier_activite_seance(v_a2, v_s1);
  if (select planned_workout_id is null and liaison = 'manuel' from public.activities where id = v_a1) is not true
     or (select planned_workout_id = v_s1 and liaison = 'manuel' and type = 'endurance' from public.activities where id = v_a2) is not true then
    raise exception 'liaison manuelle : changement mal appliqué';
  end if;
  -- L'automatique ne touche plus une activité déliée à la main.
  n := public.appliquer_liaisons_auto_pour(v_proprio, jsonb_build_array(jsonb_build_object('activite', v_a1, 'seance', v_s2)));
  if n <> 0 then raise exception 'liaison auto : activité déliée à la main reliée'; end if;
  -- Délier.
  perform public.lier_activite_seance(v_a2, null);
  if (select planned_workout_id is null and liaison = 'manuel' from public.activities where id = v_a2) is not true then
    raise exception 'liaison manuelle : déliaison mal appliquée';
  end if;

  delete from public.activities where id in (v_a1, v_a2);
  delete from public.planned_workouts where id in (v_s1, v_s2);
end;
$$;
reset role;

-- 4i. Synchro sans session : liens automatiques pour l'utilisateur donné.
set request.jwt.claim.sub = '';
set role service_role;
do $$
declare v_s uuid; v_a uuid; n integer; v_proprio uuid := current_setting('app.proprio')::uuid;
begin
  insert into public.planned_workouts (user_id, date, titre, sport) values (v_proprio, '2026-12-15', 'Vélo', 'velo_route') returning id into v_s;
  insert into public.activities (user_id, source, id_externe, debut, sport, duree_s)
    values (v_proprio, 'manuel', 'lien-3', '2026-12-15 12:00-05', 'home_trainer', 3600) returning id into v_a;
  n := public.appliquer_liaisons_auto_pour(v_proprio, jsonb_build_array(jsonb_build_object('activite', v_a, 'seance', v_s)));
  if n <> 1 then raise exception 'synchro : lien automatique non créé'; end if;
  delete from public.activities where id = v_a;
  delete from public.planned_workouts where id = v_s;
end;
$$;
reset role;

-- 5. Un autre utilisateur ne voit rien et ne peut rien écrire chez le propriétaire.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000aa', 'intrus@example.test');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000aa';
set role authenticated;
do $$
declare n integer; v_proprio uuid := current_setting('app.proprio')::uuid;
begin
  select (select count(*) from public.thresholds) + (select count(*) from public.zones)
       + (select count(*) from public.races) + (select count(*) from public.activities)
       + (select count(*) from public.activity_streams) + (select count(*) from public.wellness_daily)
       + (select count(*) from public.workout_templates) + (select count(*) from public.planned_workouts)
       + (select count(*) from public.daily_metrics)
    into n;
  if n <> 0 then raise exception 'intrus : 0 ligne attendue, % vues', n; end if;

  select count(*) into n from storage.objects;
  if n <> 0 then raise exception 'intrus : % fichier(s) .FIT vus', n; end if;
  if public.trouver_doublon('2026-11-28 07:00:00-05', 'course') is not null then
    raise exception 'intrus : doublon trouvé dans les activités du propriétaire';
  end if;

  -- Liens : l'intrus ne voit ni ne relie les activités du propriétaire.
  n := public.appliquer_liaisons_auto_pour(v_proprio, '[]');
  begin
    perform public.lier_activite_seance((select id from public.activities limit 1), null);
  exception when no_data_found then null;
  end;
  begin
    perform public.lier_activite_seance(gen_random_uuid(), null);
    raise exception 'intrus : activité inconnue liée';
  exception when no_data_found then null;
  end;

  if public.trouver_doublon_pour(v_proprio, '2026-11-28 07:00:00-05', 'course') is not null then
    raise exception 'intrus : doublon trouvé chez le propriétaire en passant son identifiant';
  end if;
  begin
    perform public.importer_activite_pour(v_proprio,
      '{"source": "garmin", "id_externe": "999", "debut": "2026-10-01T00:00:00Z", "sport": "course", "duree_s": 1}', null);
    raise exception 'intrus : import chez le propriétaire accepté';
  exception when insufficient_privilege then null;  -- refus RLS attendu
  end;

  update public.races set nom = 'piraté';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'intrus : a modifié % course(s)', n; end if;

  delete from public.zones;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'intrus : a supprimé % zone(s)', n; end if;

  begin
    perform public.remplacer_daily_metrics_pour(v_proprio, '[]');
    -- Rien n'est visible : la suppression ne touche aucune ligne du propriétaire.
    perform public.remplacer_daily_metrics_pour(v_proprio,
      '[{"date": "2026-01-01", "sport": "total", "charge": 0, "nb_inconnues": 0, "ctl": 0, "atl": 0, "tsb": 0}]');
    raise exception 'intrus : daily_metrics écrite chez le propriétaire';
  exception when insufficient_privilege then null;  -- refus RLS attendu
  end;

  update public.planned_workouts set date = '2026-01-01';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'intrus : a déplacé % séance(s) prévue(s)', n; end if;
  delete from public.workout_templates;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'intrus : a supprimé % séance(s) type(s)', n; end if;

  begin
    insert into public.races (user_id, nom, date, sport, priorite)
      values (v_proprio, 'faux', '2027-01-01', 'course', 'C');
    raise exception 'intrus : insertion chez le propriétaire acceptée';
  exception when insufficient_privilege then null;  -- refus RLS attendu
  end;
end;
$$;
reset role;

-- 6b. Séance prévue rattachée au modèle d'un autre utilisateur : refusée par la clé composite.
do $$
begin
  insert into public.planned_workouts (user_id, date, titre, sport, template_id)
    select '00000000-0000-0000-0000-0000000000aa', '2026-12-01', 'x', 'course', id
    from public.workout_templates limit 1;
  raise exception 'séance sur le modèle d''un autre utilisateur acceptée';
exception when foreign_key_violation then null;
end;
$$;

-- 6. Zone rattachée au seuil d'un autre utilisateur : refusée par la clé composite.
do $$
begin
  insert into public.zones (user_id, threshold_id, type, numero, min, max)
    select '00000000-0000-0000-0000-0000000000aa', id, 'fc', 1, 1, 2 from public.thresholds where sport = 'natation';
  raise exception 'zone sur le seuil d''un autre utilisateur acceptée';
exception when foreign_key_violation then null;
end;
$$;

-- 7. anon (non connecté) ne voit rien.
set request.jwt.claim.sub = '';
set role anon;
do $$
begin
  perform 1 from public.races;
  raise exception 'anon : lecture de races permise';
exception when insufficient_privilege then null;  -- droits retirés, attendu
end;
$$;
do $$
begin
  perform 1 from public.planned_workouts;
  raise exception 'anon : lecture de planned_workouts permise';
exception when insufficient_privilege then null;  -- droits retirés, attendu
end;
$$;
do $$
begin
  perform 1 from public.daily_metrics;
  raise exception 'anon : lecture de daily_metrics permise';
exception when insufficient_privilege then null;  -- droits retirés, attendu
end;
$$;
do $$
begin
  perform public.remplacer_daily_metrics('[]');
  raise exception 'anon : remplacer_daily_metrics permis';
exception when insufficient_privilege then null;  -- exécution retirée, attendu
end;
$$;
do $$
begin
  perform public.ajouter_seuil('{"sport": "velo", "date_effet": "2027-01-01"}', '[]');
  raise exception 'anon : ajouter_seuil permis';
exception when insufficient_privilege then null;  -- exécution retirée, attendu
end;
$$;
do $$
begin
  perform public.importer_activite('{"sport": "course"}', null);
  raise exception 'anon : importer_activite permis';
exception when insufficient_privilege then null;  -- exécution retirée, attendu
end;
$$;
do $$
begin
  perform public.importer_activite_pour(gen_random_uuid(), '{"sport": "course"}', null);
  raise exception 'anon : importer_activite_pour permis';
exception when insufficient_privilege then null;  -- exécution retirée, attendu
end;
$$;
do $$
begin
  perform public.lier_activite_seance(gen_random_uuid(), null);
  raise exception 'anon : lier_activite_seance permis';
exception when insufficient_privilege then null;  -- exécution retirée, attendu
end;
$$;
reset role;

\echo 'Vérifications : OK'
