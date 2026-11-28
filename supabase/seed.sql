-- Données initiales (docs/SPEC.md) : seuils, zones FC / allure / puissance, courses.
-- Prérequis : l'utilisateur existe déjà dans Supabase Auth (un seul compte).
-- Aucun courriel ici : le bloc prend l'unique utilisateur de auth.users.
-- Idempotent : peut être rejoué sans créer de doublons.
do $$
declare
  v_user uuid;
  v_nb integer;
  v_seuil uuid;
  v_sport text;
begin
  select count(*) into v_nb from auth.users;
  if v_nb <> 1 then
    raise exception 'Données initiales : il faut exactement 1 utilisateur dans auth.users (trouvé : %). Crée ton compte dans Supabase Auth, puis relance.', v_nb;
  end if;
  select id into v_user from auth.users;

  -- Course, trail et randonnée : test lactate d'avril 2026.
  foreach v_sport in array array['course', 'trail', 'randonnee'] loop
    insert into public.thresholds
      (user_id, date_effet, sport, fc_max, lt1_fc, lt2_fc, lt1_allure_kmh, lt2_allure_kmh, source)
    values
      (v_user, '2026-04-01', v_sport, 198, 160, 180, 14, 17, 'Test lactate, avril 2026')
    on conflict (user_id, sport, date_effet) do nothing;

    select id into v_seuil from public.thresholds
      where user_id = v_user and sport = v_sport and date_effet = '2026-04-01';

    insert into public.zones (user_id, threshold_id, type, numero, min, max) values
      (v_user, v_seuil, 'fc', 1, 120, 139),
      (v_user, v_seuil, 'fc', 2, 140, 160),
      (v_user, v_seuil, 'fc', 3, 161, 174),
      (v_user, v_seuil, 'fc', 4, 175, 182),
      (v_user, v_seuil, 'fc', 5, 183, 198)
    on conflict (threshold_id, type, numero) do nothing;
  end loop;

  -- Zones d'allure (course seulement), en km/h.
  select id into v_seuil from public.thresholds
    where user_id = v_user and sport = 'course' and date_effet = '2026-04-01';
  insert into public.zones (user_id, threshold_id, type, numero, min, max) values
    (v_user, v_seuil, 'allure', 1, null, 12.5),
    (v_user, v_seuil, 'allure', 2, 12.5, 14.0),
    (v_user, v_seuil, 'allure', 3, 14.0, 16.0),
    (v_user, v_seuil, 'allure', 4, 16.0, 17.5),
    (v_user, v_seuil, 'allure', 5, 17.5, null)
  on conflict (threshold_id, type, numero) do nothing;

  -- Vélo : FTP 287 W; FC = zones de course moins 8 bpm (FC max inchangée), estimées.
  insert into public.thresholds
    (user_id, date_effet, sport, fc_max, lt1_fc, lt2_fc, ftp_w, source, notes)
  values
    (v_user, '2026-04-01', 'velo', 198, 152, 172, 287, 'FTP printemps 2026',
     'Zones FC estimées (course moins 8 bpm) jusqu''à un test vélo.')
  on conflict (user_id, sport, date_effet) do nothing;

  select id into v_seuil from public.thresholds
    where user_id = v_user and sport = 'velo' and date_effet = '2026-04-01';
  insert into public.zones (user_id, threshold_id, type, numero, min, max, estimee) values
    (v_user, v_seuil, 'fc', 1, 112, 131, true),
    (v_user, v_seuil, 'fc', 2, 132, 152, true),
    (v_user, v_seuil, 'fc', 3, 153, 166, true),
    (v_user, v_seuil, 'fc', 4, 167, 174, true),
    (v_user, v_seuil, 'fc', 5, 175, 198, true),
    (v_user, v_seuil, 'puissance', 1, null, 159, false),
    (v_user, v_seuil, 'puissance', 2, 160, 215, false),
    (v_user, v_seuil, 'puissance', 3, 216, 258, false),
    (v_user, v_seuil, 'puissance', 4, 259, 301, false),
    (v_user, v_seuil, 'puissance', 5, 302, null, false)
  on conflict (threshold_id, type, numero) do nothing;

  -- Natation : CSS à tester, pas de zones FC (charge par session-RPE en attendant).
  insert into public.thresholds (user_id, date_effet, sport, css_s_100m, notes)
  values (v_user, '2026-04-01', 'natation', null, 'CSS à tester.')
  on conflict (user_id, sport, date_effet) do nothing;

  -- Calendrier de courses. Dates approximatives à préciser dans Paramètres.
  insert into public.races (user_id, nom, date, date_approximative, sport, distance_km, priorite, objectif) values
    (v_user, '15 km des Pichous', '2027-03-06', false, 'course', 15, 'C', 'Course test'),
    (v_user, 'Demi-marathon', '2027-05-01', false, 'course', 21.0975, 'B', '1 h 12–1 h 13'),
    (v_user, 'Ironman 70.3', '2027-06-27', true, 'triathlon', 113, 'B', null),
    (v_user, 'Trail 40–65 km', '2027-09-15', true, 'trail', null, 'A', 'Distance à choisir : 40 à 65 km'),
    (v_user, 'Marathon de Montréal', '2027-10-15', true, 'course', 42.195, 'B', null)
  on conflict (user_id, nom, date) do nothing;
end;
$$;
