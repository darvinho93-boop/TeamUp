-- Blind test : un temps d'écoute avant que les buzzers s'ouvrent (retours du mariage du 5/12 :
-- les capitaines buzzaient avant que la salle ait entendu la musique).
--
-- - `manches.options.ecoute_min_s` : de 0 à 15 s, 5 s quand la préparation n'a rien réglé
--   (`ecoute_min_blind`, la même lecture que `ecouteMinDe` de packages/game).
-- - `buzzer_blind` refuse « trop tôt » (PT409, jamais 40001) tant que l'écoute cumulée du titre
--   n'a pas atteint ce minimum. Après une relance, elle l'a déjà atteint : rien ne change.
-- - `blind_du_joueur` donne `buzz_ouvre_ms` (heure de la base), pour le compte à rebours du
--   téléphone, et ne met `peut_buzzer` à vrai qu'une fois les buzzers ouverts.
--
-- Le buzz de secours de la régie (`enregistrer_etape`) n'y est pas soumis. Les droits ne changent
-- pas (`create or replace` les garde). Le client tient sans cette migration : pas de compte à
-- rebours, et la base accepte le buzz comme avant.

create function public.ecoute_min_blind(p_options jsonb)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(p_options -> 'ecoute_min_s') = 'number'
      and (p_options ->> 'ecoute_min_s')::numeric = trunc((p_options ->> 'ecoute_min_s')::numeric)
      then least(15, greatest(0, (p_options ->> 'ecoute_min_s')::numeric))::integer
    else 5
  end;
$$;

revoke execute on function public.ecoute_min_blind(jsonb) from public, anon, authenticated;

-- Reprise de 20261116110000_blind_test.sql, le temps d'écoute minimal en plus.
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
  if not v_joueur.capitaine or v_joueur.equipe_id is null then
    raise exception 'pas capitaine' using errcode = 'insufficient_privilege';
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
    -- Un autre capitaine a buzzé avant, ou la régie a arrêté la musique.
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
  set resultat = pa.resultat
    || jsonb_build_object('ecoute_ms', round(v_ecoute_ms)::integer, 'buzz', v_numero)
  where pa.id = v_passage.id;

  update public.pilotage pi set
    etape = 'buzz',
    chrono_depart = now(),
    chrono_duree_s = 7,
    maj_le = clock_timestamp()
  where pi.evenement_id = v_joueur.evenement_id;

  return jsonb_build_object('equipe', v_numero, 'evenement', v_joueur.evenement_id);
end;
$$;

-- Reprise de 20261129090000_retours_du_29_11.sql, `buzz_ouvre_ms` en plus.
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
    'trouve_par', (v_passage.resultat ->> 'trouve_par')::integer,
    'bloquee', v_bloquee,
    'buzz_ouvre_ms', round(extract(epoch from v_ouvre) * 1000)::bigint,
    'peut_buzzer', coalesce(p_joueur.capitaine and v_numero is not null and v_ouvert
      and not v_bloquee and now() >= v_ouvre, false)
  );
end;
$$;
