-- Planification (étape 2a) : bibliothèque de séances types, séances prévues au
-- calendrier, type de séance des activités réalisées.
-- Rien n'est généré par l'app : chaque ligne est créée par Philippe.

-- 1. Bibliothèque de séances types.
create table if not exists public.workout_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nom text not null check (char_length(nom) between 1 and 200),
  sport text not null check (sport in (
    'course', 'trail', 'randonnee', 'velo_route', 'home_trainer',
    'natation', 'musculation', 'autre'
  )),
  sous_sport text check (sous_sport in ('piscine', 'eau_libre', 'tapis', 'virtuel')),
  type text check (type in (
    'recuperation', 'endurance', 'sortie_longue', 'tempo', 'seuil',
    'intervalles', 'vo2max', 'competition', 'technique', 'musculation'
  )),
  structure jsonb check (structure is null or jsonb_typeof(structure) = 'object'),  -- étapes (lib/seances/structure.ts)
  duree_s integer check (duree_s >= 0),
  distance_m numeric(10, 1) check (distance_m >= 0),
  denivele_pos_m numeric(7, 1) check (denivele_pos_m >= 0),
  notes text check (char_length(notes) <= 5000),
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)  -- cible de la clé étrangère composite de planned_workouts
);

create index if not exists workout_templates_user_nom_idx on public.workout_templates (user_id, nom);

drop trigger if exists workout_templates_set_updated_at on public.workout_templates;
create trigger workout_templates_set_updated_at
  before update on public.workout_templates
  for each row execute function public.set_updated_at();

-- 2. Séances prévues au calendrier.
create table if not exists public.planned_workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  ordre integer not null default 0,  -- position dans la journée
  titre text not null check (char_length(titre) between 1 and 200),
  sport text not null check (sport in (
    'course', 'trail', 'randonnee', 'velo_route', 'home_trainer',
    'natation', 'musculation', 'autre'
  )),
  sous_sport text check (sous_sport in ('piscine', 'eau_libre', 'tapis', 'virtuel')),
  type text check (type in (
    'recuperation', 'endurance', 'sortie_longue', 'tempo', 'seuil',
    'intervalles', 'vo2max', 'competition', 'technique', 'musculation'
  )),
  template_id uuid,
  structure jsonb check (structure is null or jsonb_typeof(structure) = 'object'),
  duree_prevue_s integer check (duree_prevue_s >= 0),
  distance_prevue_m numeric(10, 1) check (distance_prevue_m >= 0),
  denivele_prevu_m numeric(7, 1) check (denivele_prevu_m >= 0),
  notes text check (char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),  -- cible de la clé étrangère composite de activities
  -- Modèle du même utilisateur seulement; le supprimer garde la séance.
  foreign key (template_id, user_id) references public.workout_templates (id, user_id)
    on delete set null (template_id)
);

create index if not exists planned_workouts_user_date_idx on public.planned_workouts (user_id, date, ordre);

drop trigger if exists planned_workouts_set_updated_at on public.planned_workouts;
create trigger planned_workouts_set_updated_at
  before update on public.planned_workouts
  for each row execute function public.set_updated_at();

-- 3. Activités : type de séance (modifiable à la main, vide par défaut) et lien
-- vers la séance prévue (clé annoncée dans la migration de activities).
alter table public.activities
  add column if not exists type text check (type in (
    'recuperation', 'endurance', 'sortie_longue', 'tempo', 'seuil',
    'intervalles', 'vo2max', 'competition', 'technique', 'musculation'
  ));

alter table public.activities drop constraint if exists activities_planned_workout_fkey;
alter table public.activities
  add constraint activities_planned_workout_fkey
  foreign key (planned_workout_id, user_id) references public.planned_workouts (id, user_id)
  on delete set null (planned_workout_id);

-- 4. Sécurité au niveau des lignes : seul l'utilisateur connecté voit et modifie ses lignes.
alter table public.workout_templates enable row level security;
alter table public.planned_workouts enable row level security;

revoke all on public.workout_templates from anon;
revoke all on public.planned_workouts from anon;
grant select, insert, update, delete on public.workout_templates to authenticated;
grant select, insert, update, delete on public.planned_workouts to authenticated;

drop policy if exists "workout_templates : lecture par le propriétaire" on public.workout_templates;
create policy "workout_templates : lecture par le propriétaire"
  on public.workout_templates for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "workout_templates : ajout par le propriétaire" on public.workout_templates;
create policy "workout_templates : ajout par le propriétaire"
  on public.workout_templates for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "workout_templates : modification par le propriétaire" on public.workout_templates;
create policy "workout_templates : modification par le propriétaire"
  on public.workout_templates for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "workout_templates : suppression par le propriétaire" on public.workout_templates;
create policy "workout_templates : suppression par le propriétaire"
  on public.workout_templates for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "planned_workouts : lecture par le propriétaire" on public.planned_workouts;
create policy "planned_workouts : lecture par le propriétaire"
  on public.planned_workouts for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "planned_workouts : ajout par le propriétaire" on public.planned_workouts;
create policy "planned_workouts : ajout par le propriétaire"
  on public.planned_workouts for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "planned_workouts : modification par le propriétaire" on public.planned_workouts;
create policy "planned_workouts : modification par le propriétaire"
  on public.planned_workouts for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "planned_workouts : suppression par le propriétaire" on public.planned_workouts;
create policy "planned_workouts : suppression par le propriétaire"
  on public.planned_workouts for delete to authenticated
  using (user_id = (select auth.uid()));
