-- Blind test : un buzzer pour tous (2026-12-15). Jusque-là, seul le capitaine de chaque équipe
-- buzzait ; désormais tout joueur qui a une équipe buzze, et c'est lui qui répond. Une mauvaise
-- réponse bloque toujours toute son équipe sur le titre.
--
-- - `buzzer_blind` ne refuse plus « pas capitaine », seulement un joueur sans équipe (« sans
--   équipe »). Il garde `buzz` (le numéro de l'équipe) et y ajoute `buzz_par` : l'identifiant et
--   le prénom du joueur, recopié au buzz (un joueur retiré ensuite reste lisible). Le verrou du
--   pilotage, « trop tôt », « trop tard », « extrait fini » et « équipe bloquée » ne changent pas.
-- - `blind_du_joueur` met `peut_buzzer` à vrai pour tout joueur qui a une équipe, et donne
--   `buzz_prenom`, `moi` (c'est ce joueur qui a buzzé) et `trouve_prenom`.
--
-- Les droits ne changent pas (`create or replace` les garde). Le client tient sans cette
-- migration : il affiche alors l'équipe sans prénom, et seuls les capitaines peuvent buzzer.

-- Reprise de 20261213090000_blind_ecoute_minimale.sql, sans le refus des non-capitaines.
create or replace function public.buzzer_blind(p_jeton_hash text) returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_joueur public.joueurs;
  v_pilotage public.pilotage;
  v_manche public.manches;
  v_passage public.passages;
  v_numero smallint;
  v_extrait_ms numeric;
  v_ecoute_ms numeric;
  v_ecoule_ms numeric;
begin
  select * into v_joueur from public.joueurs j where j.jeton_hash = p_jeton_hash;
  if not found then
    raise exception 'session inconnue' using errcode = 'no_data_found';
  end if;
  if v_joueur.equipe_id is null then
    raise exception 'sans équipe' using errcode = 'insufficient_privilege';
  end if;

  select * into v_pilotage from public.pilotage pi
  where pi.evenement_id = v_joueur.evenement_id
  for update;
  select * into v_manche from public.manches m where m.id = v_pilotage.manche_id;
  select * into v_passage from public.passages pa
  where pa.id = v_pilotage.passage_id and pa.manche_id = v_manche.id;
  if v_manche.jeu is distinct from 'blind'
    or v_pilotage.scene <> 'jeu'
    or v_passage.id is null
    or v_pilotage.etape is distinct from 'ecoute'
    or v_pilotage.chrono_depart is null
  then
    -- Quelqu'un a buzzé avant, ou la régie a arrêté la musique.
    raise exception 'trop tard' using errcode = 'PT409';
  end if;

  v_ecoule_ms := extract(epoch from (now() - v_pilotage.chrono_depart)) * 1000;
  if v_ecoule_ms >= coalesce(v_pilotage.chrono_duree_s, 0) * 1000 then
    raise exception 'extrait fini' using errcode = 'PT409';
  end if;

  v_ecoute_ms := coalesce((v_passage.resultat ->> 'ecoute_ms')::numeric, 0);
  if v_ecoute_ms + greatest(v_ecoule_ms, 0) < public.ecoute_min_blind(v_manche.options) * 1000 then
    raise exception 'trop tôt' using errcode = 'PT409';
  end if;

  select eq.numero into v_numero from public.equipes eq where eq.id = v_joueur.equipe_id;
  if coalesce(v_passage.resultat -> 'bloquees', '[]'::jsonb) @> to_jsonb(v_numero) then
    raise exception 'équipe bloquée' using errcode = 'PT403';
  end if;

  v_extrait_ms := coalesce((v_manche.options ->> 'extrait_s')::numeric, 30) * 1000;
  v_ecoute_ms := v_ecoute_ms + least(greatest(v_ecoule_ms, 0), greatest(v_extrait_ms - v_ecoute_ms, 0));

  update public.passages pa
  set resultat = pa.resultat || jsonb_build_object(
    'ecoute_ms', round(v_ecoute_ms)::integer,
    'buzz', v_numero,
    'buzz_par', jsonb_build_object('id', v_joueur.id, 'prenom', v_joueur.prenom)
  )
  where pa.id = v_passage.id;

  update public.pilotage pi set
    etape = 'buzz',
    chrono_depart = now(),
    chrono_duree_s = 7,
    maj_le = clock_timestamp()
  where pi.evenement_id = v_joueur.evenement_id;

  return jsonb_build_object(
    'equipe', v_numero,
    'prenom', v_joueur.prenom,
    'evenement', v_joueur.evenement_id
  );
end;
$$;

-- Reprise de 20261213090000_blind_ecoute_minimale.sql : le buzzer à tous, et qui a buzzé.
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
  v_ouvre timestamptz;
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
  -- L'instant où les buzzers s'ouvrent, la même règle que `buzzer_blind`.
  v_ouvre := case when v_pilotage.etape = 'ecoute' and v_pilotage.chrono_depart is not null then
    v_pilotage.chrono_depart + make_interval(secs => greatest(0,
      public.ecoute_min_blind(v_manche.options)
      - coalesce((v_passage.resultat ->> 'ecoute_ms')::numeric, 0) / 1000))
  end;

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
    'buzz_prenom', v_passage.resultat #>> '{buzz_par,prenom}',
    'moi', coalesce(v_passage.resultat #>> '{buzz_par,id}' = p_joueur.id::text, false),
    'trouve_par', (v_passage.resultat ->> 'trouve_par')::integer,
    'trouve_prenom', v_passage.resultat ->> 'trouve_prenom',
    'bloquee', v_bloquee,
    'buzz_ouvre_ms', round(extract(epoch from v_ouvre) * 1000)::bigint,
    'peut_buzzer', coalesce(v_numero is not null and v_ouvert
      and not v_bloquee and now() >= v_ouvre, false)
  );
end;
$$;
