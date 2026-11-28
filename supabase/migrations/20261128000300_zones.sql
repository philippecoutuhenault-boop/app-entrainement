-- Bornes des zones d'un seuil. Unités : fc = bpm, allure = km/h, puissance = W.
-- min ou max null = zone ouverte (ex. Z1 allure : < 12,5 km/h).
-- Convention de classement : une valeur est dans la zone n si elle est >= min(n)
-- et < min(n + 1); max sert à l'affichage (bornes entières pour bpm et W).
create table public.zones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  threshold_id uuid not null,
  type text not null check (type in ('fc', 'allure', 'puissance')),
  numero smallint not null check (numero between 1 and 5),
  min numeric(6, 2),
  max numeric(6, 2),
  estimee boolean not null default false,  -- ex. zones FC vélo tirées de la course
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (threshold_id, type, numero),
  -- la zone et son seuil appartiennent au même utilisateur
  foreign key (threshold_id, user_id) references public.thresholds (id, user_id) on delete cascade,
  check (min is null or max is null or min <= max)
);

create index zones_threshold_idx on public.zones (threshold_id);

create trigger zones_set_updated_at
  before update on public.zones
  for each row execute function public.set_updated_at();

-- Sécurité au niveau des lignes : seul l'utilisateur connecté voit et modifie ses lignes.
alter table public.zones enable row level security;

-- Accès par l'API pour les comptes connectés seulement (filtré par les politiques).
revoke all on public.zones from anon;
grant select, insert, update, delete on public.zones to authenticated;

create policy "zones : lecture par le propriétaire"
  on public.zones for select to authenticated
  using (user_id = (select auth.uid()));

create policy "zones : ajout par le propriétaire"
  on public.zones for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "zones : modification par le propriétaire"
  on public.zones for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "zones : suppression par le propriétaire"
  on public.zones for delete to authenticated
  using (user_id = (select auth.uid()));
