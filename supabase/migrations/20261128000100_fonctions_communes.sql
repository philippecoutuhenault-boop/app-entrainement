-- Fonctions communes à toutes les tables.

-- Met à jour la colonne updated_at à chaque modification d'une ligne.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
