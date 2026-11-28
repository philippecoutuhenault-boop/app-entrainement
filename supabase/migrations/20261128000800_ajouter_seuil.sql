-- Ajout d'un nouveau seuil daté et de ses zones, en une seule transaction.
-- Les anciens seuils ne sont jamais modifiés : le nouveau s'applique à partir
-- de sa date d'effet. Un seuil de course vaut aussi pour le trail et la
-- randonnée (mêmes FC, zones FC copiées; les zones d'allure restent à la course).
--
-- security invoker : la RLS de thresholds et zones s'applique à l'appelant;
-- user_id prend sa valeur par défaut, auth.uid().
--
-- p_seuil : { sport, date_effet, fc_max, lt1_fc, lt2_fc, lt1_allure_kmh,
--             lt2_allure_kmh, ftp_w, css_s_100m, source, notes }
-- p_zones : [ { type, numero, min, max, estimee }, ... ]
-- Renvoie l'identifiant du seuil du sport demandé.
create or replace function public.ajouter_seuil(p_seuil jsonb, p_zones jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sport text := p_seuil ->> 'sport';
  v_sports text[];
  v_s text;
  v_id uuid;
  v_principal uuid;
begin
  if v_sport = 'course' then
    v_sports := array['course', 'trail', 'randonnee'];
  else
    v_sports := array[v_sport];
  end if;

  foreach v_s in array v_sports loop
    insert into public.thresholds
      (date_effet, sport, fc_max, lt1_fc, lt2_fc, lt1_allure_kmh, lt2_allure_kmh,
       ftp_w, css_s_100m, source, notes)
    values
      ((p_seuil ->> 'date_effet')::date, v_s,
       (p_seuil ->> 'fc_max')::integer, (p_seuil ->> 'lt1_fc')::integer,
       (p_seuil ->> 'lt2_fc')::integer, (p_seuil ->> 'lt1_allure_kmh')::numeric,
       (p_seuil ->> 'lt2_allure_kmh')::numeric, (p_seuil ->> 'ftp_w')::integer,
       (p_seuil ->> 'css_s_100m')::numeric, p_seuil ->> 'source', p_seuil ->> 'notes')
    returning id into v_id;

    insert into public.zones (threshold_id, type, numero, min, max, estimee)
    select v_id, z ->> 'type', (z ->> 'numero')::smallint,
           (z ->> 'min')::numeric, (z ->> 'max')::numeric,
           coalesce((z ->> 'estimee')::boolean, false)
    from jsonb_array_elements(coalesce(p_zones, '[]'::jsonb)) as z
    where v_s = v_sport or z ->> 'type' = 'fc';

    if v_s = v_sport then
      v_principal := v_id;
    end if;
  end loop;

  return v_principal;
end;
$$;

-- Comptes connectés seulement.
revoke all on function public.ajouter_seuil(jsonb, jsonb) from public, anon;
grant execute on function public.ajouter_seuil(jsonb, jsonb) to authenticated;
