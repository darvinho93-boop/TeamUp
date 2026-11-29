-- Retours de l'essai du 2026-11-29.
--
-- - Points communs : quand l'équipe n'a pas trouvé, l'écran montre le point commun au verdict
--   (`echec`), et seulement là. Trouvé, rien ne change : il n'y paraît pas.
-- - Blind test : le dernier titre peut être un bonus (`manches.options.bonus`). Les téléphones
--   l'annoncent, et les autres titres se comptent sans lui.
--
-- Les droits ne changent pas (`create or replace` les garde). Le client tient sans cette migration.

-- Reprise de 20261122100000_cinemime.sql, l'étape `echec` de Points communs en plus.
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
      or (v_courant and p_pilotage.etape in ('sujet', 'chrono', 'tenu', 'rate', 'podium')) then
      return v_secret;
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

-- Reprise de 20261116110000_blind_test.sql, `bonus` en plus.
create or replace function public.blind_du_joueur(p_joueur public.joueurs)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_pilotage public.pilotage;
  v_manche public.manches;
  v_passage public.passages;
  v_numero smallint;
  v_bloquee boolean;
  v_ouvert boolean;
  v_titres integer;
  v_dernier smallint;
  v_a_un_bonus boolean;
begin
  select * into v_pilotage from public.pilotage pi where pi.evenement_id = p_joueur.evenement_id;
  select * into v_manche from public.manches m where m.id = v_pilotage.manche_id;
  if v_manche.jeu is distinct from 'blind' or v_pilotage.scene <> 'jeu' then
    return null;
  end if;
  select * into v_passage from public.passages pa
  where pa.id = v_pilotage.passage_id and pa.manche_id = v_manche.id;
  select eq.numero into v_numero from public.equipes eq where eq.id = p_joueur.equipe_id;

  v_bloquee := v_numero is not null
    and coalesce(v_passage.resultat -> 'bloquees', '[]'::jsonb) @> to_jsonb(v_numero);
  v_ouvert := v_pilotage.etape = 'ecoute'
    and v_pilotage.chrono_depart is not null
    and now() < v_pilotage.chrono_depart + make_interval(secs => coalesce(v_pilotage.chrono_duree_s, 0));

  -- Le titre bonus (2026-11-29) : le dernier, quand la préparation le dit ; les autres se
  -- comptent sans lui (`placeDuTitre` côté client).
  select count(*), max(pa.ordre) into v_titres, v_dernier
  from public.passages pa where pa.manche_id = v_manche.id;
  v_a_un_bonus := v_titres > 1 and v_manche.options -> 'bonus' = 'true'::jsonb;
  v_a_un_bonus := coalesce(v_a_un_bonus, false);

  return jsonb_build_object(
    'etape', v_pilotage.etape,
    'titre', v_passage.ordre,
    'titres', v_titres - case when v_a_un_bonus then 1 else 0 end,
    'bonus', v_a_un_bonus and v_passage.ordre is not distinct from v_dernier,
    'equipe', v_numero,
    'buzz', (v_passage.resultat ->> 'buzz')::integer,
    'trouve_par', (v_passage.resultat ->> 'trouve_par')::integer,
    'bloquee', v_bloquee,
    'peut_buzzer', p_joueur.capitaine and v_numero is not null and v_ouvert and not v_bloquee
  );
end;
$$;
