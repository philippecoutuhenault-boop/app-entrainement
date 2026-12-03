-- Charge (étape 3a) : méthode de calcul gardée avec la charge de chaque
-- activité, et table cache daily_metrics (charge du jour par sport et au
-- total, CTL, ATL, TSB, ACWR, monotonie, contrainte). daily_metrics se
-- reconstruit entièrement à partir des activités (lib/metrics/charge/).

-- 1. Activités : méthode et source de la charge.
-- methode_charge null = charge à (re)calculer (nouvelle activité, seuil changé).
-- « inconnue » : ni données ni RPE; la charge reste vide, jamais 0.
alter table public.activities
  add column if not exists methode_charge text check (methode_charge in (
    'puissance', 'allure', 'fc', 'natation', 'rpe', 'inconnue'
  )),
  add column if not exists charge_source text check (charge_source in ('flux', 'resume'));

create index if not exists activities_charge_a_calculer_idx
  on public.activities (user_id, debut) where methode_charge is null;

-- 2. Résultats calculés chaque jour (cache).
create table if not exists public.daily_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  sport text not null check (sport in (
    'course', 'trail', 'randonnee', 'velo', 'natation', 'musculation', 'autre', 'total'
  )),
  charge numeric(7, 1) not null default 0 check (charge >= 0),   -- charges connues du jour
  nb_inconnues smallint not null default 0 check (nb_inconnues >= 0),  -- activités à charge inconnue
  ctl numeric(7, 2) not null,
  atl numeric(7, 2) not null,
  tsb numeric(7, 2) not null,
  acwr numeric(6, 2),          -- null : moins de 28 jours ou aucune charge
  monotonie numeric(6, 2),     -- null : non calculable (écart-type nul)
  contrainte numeric(8, 1),
  created_at timestamptz not null default now(),
  unique (user_id, date, sport)
);

-- 3. Remplacement complet en une transaction, pour un utilisateur donné.
-- security invoker : pour un compte connecté, la RLS limite tout à ses lignes
-- (passer l'identifiant d'un autre est refusé). La synchro sans session passe
-- par la clé secrète (service_role).
create or replace function public.remplacer_daily_metrics_pour(p_user_id uuid, p_lignes jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  n integer;
begin
  if p_user_id is null then
    raise exception 'utilisateur manquant' using errcode = '22004';
  end if;
  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array' then
    raise exception 'p_lignes : tableau attendu' using errcode = '22023';
  end if;

  delete from public.daily_metrics where user_id = p_user_id;

  insert into public.daily_metrics
    (user_id, date, sport, charge, nb_inconnues, ctl, atl, tsb, acwr, monotonie, contrainte)
  select p_user_id, l.date, l.sport, coalesce(l.charge, 0), coalesce(l.nb_inconnues, 0), l.ctl, l.atl, l.tsb, l.acwr, l.monotonie, l.contrainte
  from jsonb_to_recordset(p_lignes) as l(
    date date, sport text, charge numeric, nb_inconnues smallint, ctl numeric, atl numeric, tsb numeric,
    acwr numeric, monotonie numeric, contrainte numeric);
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.remplacer_daily_metrics(p_lignes jsonb)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select public.remplacer_daily_metrics_pour((select auth.uid()), p_lignes)
$$;

revoke all on function public.remplacer_daily_metrics_pour(uuid, jsonb) from public, anon;
grant execute on function public.remplacer_daily_metrics_pour(uuid, jsonb) to authenticated, service_role;
revoke all on function public.remplacer_daily_metrics(jsonb) from public, anon;
grant execute on function public.remplacer_daily_metrics(jsonb) to authenticated, service_role;

-- 4. Sécurité au niveau des lignes : seul l'utilisateur connecté voit et modifie ses lignes.
alter table public.daily_metrics enable row level security;

revoke all on public.daily_metrics from anon;
grant select, insert, update, delete on public.daily_metrics to authenticated;
grant select, insert, update, delete on public.daily_metrics to service_role;

drop policy if exists "daily_metrics : lecture par le propriétaire" on public.daily_metrics;
create policy "daily_metrics : lecture par le propriétaire"
  on public.daily_metrics for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "daily_metrics : ajout par le propriétaire" on public.daily_metrics;
create policy "daily_metrics : ajout par le propriétaire"
  on public.daily_metrics for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "daily_metrics : modification par le propriétaire" on public.daily_metrics;
create policy "daily_metrics : modification par le propriétaire"
  on public.daily_metrics for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "daily_metrics : suppression par le propriétaire" on public.daily_metrics;
create policy "daily_metrics : suppression par le propriétaire"
  on public.daily_metrics for delete to authenticated
  using (user_id = (select auth.uid()));
