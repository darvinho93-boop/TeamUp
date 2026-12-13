-- Le classement entre deux jeux, au téléphone (retours du mariage du 5/12 : « on ne savait pas
-- où on en était »). Jusqu'ici, l'onglet Classement attendait le podium final.
--
-- Il publie désormais aussi, en « provisoire » (`final` faux) :
-- - quand la scène Classement (`scores`) a été montrée 5 s (le temps de son animation), en
--   direct tant qu'elle reste, puis gardé quand elle est quittée ;
-- - quand la scène Programme arrive : l'écran y montre le classement à côté du programme
--   (2026-12-13), sans animation.
-- Rien tant qu'aucune équipe n'a de point : l'écran n'en montre pas non plus. Un podium final déjà
-- publié n'est pas remplacé par un Programme qui montre les mêmes points.
--
-- Chaque ligne gagne `final` (vrai pour le podium). Une ligne publiée avant cette migration ne
-- l'a pas : le client la lit comme finale (c'était un podium). Rien de plus n'est lu par une
-- relecture de téléphone : la même colonne `podium_publie`.

-- Les lignes de `classement_podium`, chacune avec `final`.
create function public.classement_avec(p_lignes jsonb, p_final boolean)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(l.ligne || jsonb_build_object('final', p_final) order by l.i),
    '[]'::jsonb
  )
  from jsonb_array_elements(p_lignes) with ordinality as l(ligne, i);
$$;

revoke execute on function public.classement_avec(jsonb, boolean) from public, anon, authenticated;

-- Une équipe au moins a des points : comme `rangs.some((e) => e.points !== 0)` de l'écran.
create function public.classement_a_des_points(p_lignes jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select exists (
    select 1 from jsonb_array_elements(p_lignes) l where (l ->> 'points')::integer <> 0
  );
$$;

revoke execute on function public.classement_a_des_points(jsonb)
  from public, anon, authenticated;

-- Reprise de 20261125090000_classement_public.sql : la scène Classement et le Programme en plus.
-- `podium_depart` date désormais l'arrivée du podium ou du classement.
create or replace function public.pilotage_suivre_podium()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_maintenant timestamptz := clock_timestamp();
  v_lignes jsonb;
begin
  if tg_op = 'INSERT' then
    new.podium_depart := case when new.scene in ('podium', 'scores') then v_maintenant end;
    new.podium_publie := null;
    return new;
  end if;

  new.podium_depart := old.podium_depart;
  new.podium_publie := old.podium_publie;
  if new.scene is not distinct from old.scene then
    return new;
  end if;

  -- La scène quittée : un podium ou un classement montré assez longtemps se publie.
  if old.scene in ('podium', 'scores')
    and old.podium_depart is not null
    and v_maintenant >= old.podium_depart + interval '5 seconds'
  then
    v_lignes := public.classement_podium(new.evenement_id);
    if old.scene = 'podium' or public.classement_a_des_points(v_lignes) then
      new.podium_publie := public.classement_avec(v_lignes, old.scene = 'podium');
    end if;
  end if;

  -- La scène qui arrive.
  new.podium_depart := case when new.scene in ('podium', 'scores') then v_maintenant end;
  if new.scene = 'programme' then
    v_lignes := public.classement_podium(new.evenement_id);
    if public.classement_a_des_points(v_lignes)
      and new.podium_publie is distinct from public.classement_avec(v_lignes, true)
    then
      new.podium_publie := public.classement_avec(v_lignes, false);
    end if;
  end if;
  return new;
end;
$$;

-- Reprise de 20261125090000_classement_public.sql : podium ou classement à l'écran depuis assez
-- longtemps, les totaux de l'écran en direct ; sinon, le dernier publié, ou rien.
create or replace function public.classement_du_joueur(p_pilotage public.pilotage)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_lignes jsonb;
begin
  if p_pilotage.scene in ('podium', 'scores')
    and p_pilotage.podium_depart is not null
    and clock_timestamp() >= p_pilotage.podium_depart + interval '5 seconds'
  then
    v_lignes := public.classement_podium(p_pilotage.evenement_id);
    if p_pilotage.scene = 'podium' or public.classement_a_des_points(v_lignes) then
      return public.classement_avec(v_lignes, p_pilotage.scene = 'podium');
    end if;
  end if;
  return p_pilotage.podium_publie;
end;
$$;
