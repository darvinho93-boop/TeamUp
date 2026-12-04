-- Réponses expliquées et univers d'une soirée (2026-12-04, soirée pédagogique du 6 décembre).
--
-- 1. Quiz : l'explication de la réponse révélée se montre à l'écran sans changer d'étape ;
--    `pilotage.indices` passe à 5 (la question, ses quatre réponses, puis l'explication). La
--    Surenchère, elle, met `indices` à 1 une fois le thème joué.
-- 2. Surenchère : pendant le défi, l'écran ne reçoit que le sujet ; l'explication et les réponses
--    attendues (qui aident la régie à rayer) n'y arrivent qu'une fois le thème joué. La régie voit
--    tout, comme avant ; les téléphones n'ont jamais reçu que le sujet (`surenchere_du_joueur`).
-- 3. Thème d'une soirée : un second genre, « univers » (un décor et des sons de Team Up! choisis
--    pour la soirée), à côté du faire-part.

alter table public.pilotage drop constraint pilotage_indices_check;
alter table public.pilotage add constraint pilotage_indices_check check (indices between 0 and 5);

alter table public.themes_soiree drop constraint themes_soiree_theme_check;
alter table public.themes_soiree
  add constraint themes_soiree_theme_check check (theme in ('faire-part', 'univers'));

create or replace function public.secret_visible(
  p_jeu public.jeu,
  p_passage public.passages,
  p_pilotage public.pilotage,
  p_langues public.langue[],
  p_regie boolean
) returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_secret jsonb := public.contenu_secret(p_passage.contenu_id, p_langues);
  v_courant boolean := p_passage.id is not distinct from p_pilotage.passage_id;
  v_resultat jsonb := '{}'::jsonb;
  v_langue text;
begin
  if p_regie then
    return v_secret;
  end if;

  if p_jeu = 'list2' and v_courant then
    if p_pilotage.etape = 'consigne' then
      for v_langue in select jsonb_object_keys(v_secret) loop
        v_resultat := v_resultat || jsonb_build_object(
          v_langue, jsonb_build_object('reponse', v_secret -> v_langue -> 'reponse'));
      end loop;
      return v_resultat;
    elsif p_pilotage.etape = 'echec' then
      -- Raté (2026-11-29) : la salle découvre le point commun ; les indices donnés restent.
      for v_langue in select jsonb_object_keys(v_secret) loop
        v_resultat := v_resultat || jsonb_build_object(
          v_langue, jsonb_build_object(
            'reponse', v_secret -> v_langue -> 'reponse',
            'indices', (
              select coalesce(jsonb_agg(i.valeur order by i.rang), '[]'::jsonb)
              from jsonb_array_elements(v_secret -> v_langue -> 'indices')
                with ordinality as i (valeur, rang)
              where i.rang <= p_pilotage.indices)));
      end loop;
      return v_resultat;
    elsif p_pilotage.etape in ('lance', 'trouve') and p_pilotage.indices > 0 then
      for v_langue in select jsonb_object_keys(v_secret) loop
        v_resultat := v_resultat || jsonb_build_object(
          v_langue, jsonb_build_object('indices', (
            select coalesce(jsonb_agg(i.valeur order by i.rang), '[]'::jsonb)
            from jsonb_array_elements(v_secret -> v_langue -> 'indices')
              with ordinality as i (valeur, rang)
            where i.rang <= p_pilotage.indices)));
      end loop;
      return v_resultat;
    end if;
  elsif p_jeu = 'enchere2' then
    if p_passage.statut = 'termine'
      or (v_courant and p_pilotage.etape in ('tenu', 'rate', 'podium')) then
      return v_secret;
    elsif v_courant and p_pilotage.etape in ('sujet', 'chrono') then
      -- Le sujet seul pendant le défi (2026-12-04) : l'explication et les réponses attendues
      -- n'arrivent à l'écran qu'une fois le thème joué.
      for v_langue in select jsonb_object_keys(v_secret) loop
        v_resultat := v_resultat || jsonb_build_object(
          v_langue, jsonb_build_object('sujet', v_secret -> v_langue -> 'sujet'));
      end loop;
      return v_resultat;
    end if;
  elsif p_jeu = 'qcm2' then
    if p_passage.statut = 'termine'
      and not coalesce((p_passage.resultat ->> 'annulee')::boolean, false) then
      return v_secret;
    end if;
  elsif p_jeu = 'mime2' then
    -- Le mot paraît à l'écran le temps que le premier de la file le lise (étape « secret »),
    -- disparaît au lancement de la chaîne, revient au verdict (2026-10-18).
    if p_passage.statut = 'termine' or (v_courant and p_pilotage.etape = 'secret') then
      return v_secret;
    end if;
  elsif p_jeu = 'cinemime' then
    -- Ciné-mime (2026-11-20) : le titre du film au verdict seulement. La scène, elle, passe à
    -- l'écran sans le son à l'étape « extrait » ; son titre n'y paraît jamais avant.
    if p_passage.statut = 'termine' then
      return v_secret;
    end if;
  elsif p_jeu = 'portrait' then
    -- Portrait mystère (2026-11-18) : les indices déjà donnés, tous une fois la cible révélée.
    if p_passage.statut = 'termine' then
      return v_secret;
    elsif v_courant and p_pilotage.etape in ('vote', 'tour') and p_pilotage.indices > 0 then
      for v_langue in select jsonb_object_keys(v_secret) loop
        v_resultat := v_resultat || jsonb_build_object(
          v_langue, jsonb_build_object('indices', (
            select coalesce(jsonb_agg(i.valeur order by i.rang), '[]'::jsonb)
            from jsonb_array_elements(v_secret -> v_langue -> 'indices')
              with ordinality as i (valeur, rang)
            where i.rang <= p_pilotage.indices)));
      end loop;
      return v_resultat;
    end if;
  end if;

  return null;
end;
$$;

