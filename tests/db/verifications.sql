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

-- 3. RLS activée sur les 6 tables, 4 politiques chacune.
do $$
declare n integer;
begin
  select count(*) into n from pg_class c join pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
      and c.relname in ('thresholds', 'zones', 'races', 'activities', 'activity_streams', 'wellness_daily');
  if n <> 6 then raise exception 'RLS : 6 tables attendues, % trouvées', n; end if;
  select count(*) into n from pg_policies where schemaname = 'public';
  if n <> 24 then raise exception 'politiques : 24 attendues, % trouvées', n; end if;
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
    into n;
  if n <> 0 then raise exception 'intrus : 0 ligne attendue, % vues', n; end if;

  update public.races set nom = 'piraté';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'intrus : a modifié % course(s)', n; end if;

  delete from public.zones;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'intrus : a supprimé % zone(s)', n; end if;

  begin
    insert into public.races (user_id, nom, date, sport, priorite)
      values (v_proprio, 'faux', '2027-01-01', 'course', 'C');
    raise exception 'intrus : insertion chez le propriétaire acceptée';
  exception when insufficient_privilege then null;  -- refus RLS attendu
  end;
end;
$$;
reset role;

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
reset role;

\echo 'Vérifications : OK'
