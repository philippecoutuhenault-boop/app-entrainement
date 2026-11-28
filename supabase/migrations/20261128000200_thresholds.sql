-- Seuils datés, par sport. Un calcul utilise le seuil en vigueur à la date de la séance.
create table public.thresholds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date_effet date not null,
  sport text not null check (sport in ('course', 'trail', 'randonnee', 'velo', 'natation')),
  fc_max integer check (fc_max between 100 and 250),          -- bpm
  lt1_fc integer check (lt1_fc between 60 and 250),           -- bpm
  lt2_fc integer check (lt2_fc between 60 and 250),           -- bpm
  lt1_allure_kmh numeric(5, 2) check (lt1_allure_kmh > 0),    -- vitesse à LT1, km/h
  lt2_allure_kmh numeric(5, 2) check (lt2_allure_kmh > 0),    -- vitesse à LT2, km/h
  ftp_w integer check (ftp_w > 0),                            -- W
  css_s_100m numeric(6, 2) check (css_s_100m > 0),            -- s/100 m; null = à tester
  source text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, sport, date_effet),
  unique (id, user_id)  -- cible de la clé étrangère composite de zones
);

create index thresholds_user_sport_date_idx
  on public.thresholds (user_id, sport, date_effet desc);

create trigger thresholds_set_updated_at
  before update on public.thresholds
  for each row execute function public.set_updated_at();

-- Sécurité au niveau des lignes : seul l'utilisateur connecté voit et modifie ses lignes.
alter table public.thresholds enable row level security;

-- Accès par l'API pour les comptes connectés seulement (filtré par les politiques).
revoke all on public.thresholds from anon;
grant select, insert, update, delete on public.thresholds to authenticated;

create policy "thresholds : lecture par le propriétaire"
  on public.thresholds for select to authenticated
  using (user_id = (select auth.uid()));

create policy "thresholds : ajout par le propriétaire"
  on public.thresholds for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "thresholds : modification par le propriétaire"
  on public.thresholds for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "thresholds : suppression par le propriétaire"
  on public.thresholds for delete to authenticated
  using (user_id = (select auth.uid()));
