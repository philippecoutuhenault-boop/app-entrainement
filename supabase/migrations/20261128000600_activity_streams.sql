-- Flux seconde par seconde d'une activité, compressés (encodage par défaut :
-- tableau JSON compressé en gzip, un tableau par colonne, aligné sur temps).
create table public.activity_streams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  activity_id uuid not null unique,
  nb_echantillons integer not null check (nb_echantillons >= 0),
  encodage text not null default 'gzip-json',
  temps bytea,      -- s depuis le début
  fc bytea,         -- bpm
  vitesse bytea,    -- m/s
  puissance bytea,  -- W
  altitude bytea,   -- m
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- le flux et son activité appartiennent au même utilisateur
  foreign key (activity_id, user_id) references public.activities (id, user_id) on delete cascade
);

create trigger activity_streams_set_updated_at
  before update on public.activity_streams
  for each row execute function public.set_updated_at();

-- Sécurité au niveau des lignes : seul l'utilisateur connecté voit et modifie ses lignes.
alter table public.activity_streams enable row level security;

-- Accès par l'API pour les comptes connectés seulement (filtré par les politiques).
revoke all on public.activity_streams from anon;
grant select, insert, update, delete on public.activity_streams to authenticated;

create policy "activity_streams : lecture par le propriétaire"
  on public.activity_streams for select to authenticated
  using (user_id = (select auth.uid()));

create policy "activity_streams : ajout par le propriétaire"
  on public.activity_streams for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "activity_streams : modification par le propriétaire"
  on public.activity_streams for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "activity_streams : suppression par le propriétaire"
  on public.activity_streams for delete to authenticated
  using (user_id = (select auth.uid()));
