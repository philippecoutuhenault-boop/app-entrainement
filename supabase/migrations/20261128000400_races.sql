-- Calendrier de courses et comptes à rebours.
create table public.races (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nom text not null,
  date date not null,
  date_approximative boolean not null default false,  -- date provisoire à préciser
  sport text not null check (sport in ('course', 'trail', 'triathlon', 'velo', 'natation', 'autre')),
  distance_km numeric(7, 3) check (distance_km > 0),
  priorite char(1) not null check (priorite in ('A', 'B', 'C')),
  objectif text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, nom, date)
);

create index races_user_date_idx on public.races (user_id, date);

create trigger races_set_updated_at
  before update on public.races
  for each row execute function public.set_updated_at();

-- Sécurité au niveau des lignes : seul l'utilisateur connecté voit et modifie ses lignes.
alter table public.races enable row level security;

-- Accès par l'API pour les comptes connectés seulement (filtré par les politiques).
revoke all on public.races from anon;
grant select, insert, update, delete on public.races to authenticated;

create policy "races : lecture par le propriétaire"
  on public.races for select to authenticated
  using (user_id = (select auth.uid()));

create policy "races : ajout par le propriétaire"
  on public.races for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "races : modification par le propriétaire"
  on public.races for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "races : suppression par le propriétaire"
  on public.races for delete to authenticated
  using (user_id = (select auth.uid()));
