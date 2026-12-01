-- Imitation minimale de Supabase pour tester les migrations sur un PostgreSQL local.
-- N'est JAMAIS appliqué sur Supabase (qui fournit déjà tout ceci).
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  -- Clé secrète (synchro Garmin par Vercel Cron) : contourne la RLS, comme sur Supabase.
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end;
$$;

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  created_at timestamptz not null default now()
);

-- Comme Supabase : l'identifiant de l'utilisateur vient du jeton JWT de la requête.
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(
    coalesce(
      current_setting('request.jwt.claim.sub', true),
      current_setting('request.jwt.claims', true)::jsonb ->> 'sub'
    ),
    ''
  )::uuid
$$;

-- Supabase Storage, réduit à ce que les migrations utilisent.
create schema if not exists storage;

create table if not exists storage.buckets (
  id text primary key,
  name text not null unique,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text not null,
  owner uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (bucket_id, name)
);
alter table storage.objects enable row level security;

-- Dossiers d'un chemin « a/b/c.fit » → {a, b}.
create or replace function storage.foldername(name text)
returns text[]
language sql
immutable
as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;

grant usage on schema storage to anon, authenticated;
grant select on storage.buckets to authenticated;
grant select, insert, update, delete on storage.objects to authenticated;

grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant usage on schema auth to service_role;
grant execute on function auth.uid() to service_role;
-- Comme Supabase : service_role a tous les droits sur les tables de public.
alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;
-- Supabase accorde souvent par défaut tous les droits sur public à anon : on l'imite
-- pour vérifier que les migrations les retirent bien.
alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated;
