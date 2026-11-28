-- Séances réalisées et leurs métriques calculées.
-- planned_workout_id n'a pas encore de clé étrangère : la table planned_workouts
-- arrive en phase 2, dont la migration ajoutera la contrainte.
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source text not null check (source in ('garmin', 'fit', 'strava', 'excel', 'manuel')),
  id_externe text,
  debut timestamptz not null,
  sport text not null check (sport in (
    'course', 'trail', 'randonnee', 'velo_route', 'home_trainer',
    'natation', 'musculation', 'autre'
  )),
  duree_s integer not null check (duree_s >= 0),
  distance_m numeric(10, 1) check (distance_m >= 0),
  denivele_pos_m numeric(7, 1) check (denivele_pos_m >= 0),
  fc_moy smallint check (fc_moy between 20 and 250),
  puissance_moy smallint check (puissance_moy >= 0),
  temps_par_zone jsonb,          -- secondes par zone, ex. {"fc": {"1": 600, ...}, "sans_signal": 12}
  charge numeric(6, 1),          -- unité équivalente TSS
  decouplage_pct numeric(5, 2),
  fichier_fit text,              -- chemin dans Supabase Storage
  planned_workout_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source, id_externe),
  unique (id, user_id)  -- cible de la clé étrangère composite de activity_streams
);

create index activities_user_debut_idx on public.activities (user_id, debut desc);

create trigger activities_set_updated_at
  before update on public.activities
  for each row execute function public.set_updated_at();

-- Sécurité au niveau des lignes : seul l'utilisateur connecté voit et modifie ses lignes.
alter table public.activities enable row level security;

-- Accès par l'API pour les comptes connectés seulement (filtré par les politiques).
revoke all on public.activities from anon;
grant select, insert, update, delete on public.activities to authenticated;

create policy "activities : lecture par le propriétaire"
  on public.activities for select to authenticated
  using (user_id = (select auth.uid()));

create policy "activities : ajout par le propriétaire"
  on public.activities for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "activities : modification par le propriétaire"
  on public.activities for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "activities : suppression par le propriétaire"
  on public.activities for delete to authenticated
  using (user_id = (select auth.uid()));
