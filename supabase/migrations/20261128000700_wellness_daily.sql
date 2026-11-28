-- Données de récupération quotidiennes (Garmin).
create table public.wellness_daily (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  vfc_rmssd numeric(5, 1) check (vfc_rmssd >= 0),     -- ms
  fc_repos smallint check (fc_repos between 20 and 150),  -- bpm
  sommeil_duree_s integer check (sommeil_duree_s >= 0),
  sommeil_score smallint check (sommeil_score between 0 and 100),
  body_battery_max smallint check (body_battery_max between 0 and 100),
  body_battery_min smallint check (body_battery_min between 0 and 100),
  stress_moy smallint check (stress_moy between 0 and 100),
  source text not null default 'garmin',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

create trigger wellness_daily_set_updated_at
  before update on public.wellness_daily
  for each row execute function public.set_updated_at();

-- Sécurité au niveau des lignes : seul l'utilisateur connecté voit et modifie ses lignes.
alter table public.wellness_daily enable row level security;

-- Accès par l'API pour les comptes connectés seulement (filtré par les politiques).
revoke all on public.wellness_daily from anon;
grant select, insert, update, delete on public.wellness_daily to authenticated;

create policy "wellness_daily : lecture par le propriétaire"
  on public.wellness_daily for select to authenticated
  using (user_id = (select auth.uid()));

create policy "wellness_daily : ajout par le propriétaire"
  on public.wellness_daily for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "wellness_daily : modification par le propriétaire"
  on public.wellness_daily for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "wellness_daily : suppression par le propriétaire"
  on public.wellness_daily for delete to authenticated
  using (user_id = (select auth.uid()));
