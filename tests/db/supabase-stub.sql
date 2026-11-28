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

grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
-- Supabase accorde souvent par défaut tous les droits sur public à anon : on l'imite
-- pour vérifier que les migrations les retirent bien.
alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated;
