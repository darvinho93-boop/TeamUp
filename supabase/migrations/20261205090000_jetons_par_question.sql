-- Quiz aux jetons, variante « 10 par question » (2026-12-05, soirée Prop28 du 06/12).
--
-- Sans élimination : à chaque question, le capitaine reçoit des jetons neufs (`options.jetons`,
-- 10, posé au lancement avec `options.par_question`) et les répartit sur les quatre réponses ;
-- ceux posés sur la bonne réponse sont gagnés, les autres perdus, et la question suivante repart
-- au même nombre. À la fin, 10 points par jeton bien placé ; l'écran montre la moyenne par
-- question. Le mode jetons habituel ne change pas : tout ce qui suit ne vaut que pour une manche
-- dont `options.par_question` est vrai.
--
-- `jetons_quiz` garde sa forme, donc `etat_ecran` n'est pas repris :
--   - `depart` : les jetons de chaque question (ce qu'une équipe peut poser) ;
--   - `restants` : les jetons gagnés depuis le début du quiz (ce que l'équipe garde).

create or replace function public.jetons_quiz(p_manche uuid)
returns table (equipe_id uuid, numero smallint, depart integer, restants integer)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_manche public.manches;
  v_equipe public.equipes;
  v_passage record;
  v_depart integer;
  v_par_question boolean;
  v_jetons integer;
begin
  select * into v_manche from public.manches m where m.id = p_manche;
  if not found then
    return;
  end if;
  v_depart := coalesce((v_manche.options ->> 'jetons')::integer, 0);
  v_par_question := coalesce((v_manche.options ->> 'par_question')::boolean, false);
  for v_equipe in
    select * from public.equipes eq where eq.evenement_id = v_manche.evenement_id order by eq.numero
  loop
    -- Mode habituel : on part des jetons de départ et on garde, question après question, ceux
    -- posés sur la bonne réponse. Variante : on additionne ceux posés sur la bonne réponse.
    v_jetons := case when v_par_question then 0 else v_depart end;
    for v_passage in
      select pa.id, (
        select (s.valeur ->> 'bonne')::smallint
        from public.contenus_secrets s
        where s.contenu_id = pa.contenu_id
        order by (s.langue = 'fr') desc
        limit 1
      ) as bonne
      from public.passages pa
      where pa.manche_id = p_manche
        and pa.statut = 'termine'
        and not coalesce((pa.resultat ->> 'annulee')::boolean, false)
      order by pa.ordre
    loop
      if v_par_question then
        v_jetons := v_jetons + least(v_depart, coalesce((
          select mq.repartition[v_passage.bonne + 1]
          from public.mises_quiz mq
          where mq.passage_id = v_passage.id and mq.equipe_id = v_equipe.id
        ), 0));
      else
        v_jetons := least(v_jetons, coalesce((
          select mq.repartition[v_passage.bonne + 1]
          from public.mises_quiz mq
          where mq.passage_id = v_passage.id and mq.equipe_id = v_equipe.id
        ), 0));
      end if;
    end loop;
    equipe_id := v_equipe.id;
    numero := v_equipe.numero;
    depart := v_depart;
    restants := v_jetons;
    return next;
  end loop;
end;
$$;

-- Reprise de 20261018090000_quiz_jetons.sql : dans la variante, une équipe pose les jetons de la
-- question (`depart`), pas ceux qu'elle a gagnés. Refus et droits inchangés.
create or replace function public.miser_quiz(
  p_jeton_hash text,
  p_repartition smallint[],
  p_valider boolean
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_joueur public.joueurs;
  v_pilotage public.pilotage;
  v_manche public.manches;
  v_mise public.mises_quiz;
  v_dispo integer;
  v_total integer;
begin
  select * into v_joueur from public.joueurs j where j.jeton_hash = p_jeton_hash;
  if not found then
    raise exception 'session inconnue' using errcode = 'no_data_found';
  end if;

  select * into v_pilotage from public.pilotage pi where pi.evenement_id = v_joueur.evenement_id;
  select * into v_manche from public.manches m where m.id = v_pilotage.manche_id;
  if v_manche.jeu is distinct from 'qcm2'
    or v_manche.options ->> 'mode' is distinct from 'jetons'
    or v_pilotage.scene <> 'jeu'
    or v_pilotage.etape is distinct from 'question'
    or v_pilotage.passage_id is null
    or v_pilotage.chrono_depart is null
  then
    raise exception 'question fermée' using errcode = 'check_violation';
  end if;

  if not v_joueur.capitaine or v_joueur.equipe_id is null then
    raise exception 'pas capitaine' using errcode = 'insufficient_privilege';
  end if;

  select * into v_mise from public.mises_quiz mq
  where mq.passage_id = v_pilotage.passage_id and mq.equipe_id = v_joueur.equipe_id
  for update;
  if v_mise.valide then
    raise exception 'déjà validée' using errcode = 'check_violation';
  end if;

  if clock_timestamp() > v_pilotage.chrono_depart
      + make_interval(secs => v_pilotage.chrono_duree_s + 1)
    and not coalesce(v_mise.debloquee, false)
  then
    raise exception 'temps écoulé' using errcode = 'check_violation';
  end if;

  select case
      when coalesce((v_manche.options ->> 'par_question')::boolean, false) then j.depart
      else j.restants
    end
  into v_dispo
  from public.jetons_quiz(v_manche.id) j
  where j.equipe_id = v_joueur.equipe_id;
  select sum(n) into v_total from unnest(p_repartition) as n;
  if coalesce(array_length(p_repartition, 1), 0) <> 4
    or exists (select 1 from unnest(p_repartition) as n where n is null or n < 0)
    or v_total > coalesce(v_dispo, 0)
    or (p_valider and v_total <> coalesce(v_dispo, 0))
  then
    raise exception 'mise invalide' using errcode = 'check_violation';
  end if;

  insert into public.mises_quiz (passage_id, evenement_id, equipe_id, repartition, valide, maj_le)
  values (v_pilotage.passage_id, v_joueur.evenement_id, v_joueur.equipe_id, p_repartition,
    p_valider, now())
  on conflict (passage_id, equipe_id) do update
    set repartition = excluded.repartition, valide = excluded.valide, maj_le = now();

  return jsonb_build_object(
    'repartition', to_jsonb(p_repartition), 'valide', p_valider, 'dispo', v_dispo
  );
end;
$$;

-- Reprise de 20261018090000_quiz_jetons.sql. Dans la variante, `jetons` vaut les jetons de la
-- question pendant qu'elle se joue, puis ceux que l'équipe a posés sur la bonne réponse une fois
-- révélée ; `gagnes` et `questions` donnent sa moyenne en fin de quiz. Mode habituel inchangé.
create or replace function public.quiz_jetons_du_joueur(
  p_joueur public.joueurs,
  p_pilotage public.pilotage,
  p_manche public.manches
) returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_passage public.passages;
  v_mise public.mises_quiz;
  v_question jsonb;
  v_revelee boolean;
  v_bonne smallint;
  v_par_question boolean;
  v_depart integer;
  v_restants integer;
  v_dispo integer;
  v_jetons integer;
  v_ecoule boolean;
begin
  select * into v_passage from public.passages pa where pa.id = p_pilotage.passage_id;
  select * into v_mise from public.mises_quiz mq
  where mq.passage_id = p_pilotage.passage_id and mq.equipe_id = p_joueur.equipe_id;
  select j.depart, j.restants into v_depart, v_restants from public.jetons_quiz(p_manche.id) j
  where j.equipe_id = p_joueur.equipe_id;
  v_par_question := coalesce((p_manche.options ->> 'par_question')::boolean, false);

  v_revelee := p_pilotage.etape = 'reponse' and v_passage.statut = 'termine';
  if v_revelee then
    select (s.valeur ->> 'bonne')::smallint into v_bonne
    from public.contenus_secrets s
    where s.contenu_id = v_passage.contenu_id
    order by (s.langue = 'fr') desc
    limit 1;
  end if;
  v_ecoule := coalesce(clock_timestamp() > p_pilotage.chrono_depart
    + make_interval(secs => p_pilotage.chrono_duree_s + 1), false);
  if p_pilotage.etape in ('question', 'reponse') then
    select t.valeur into v_question
    from public.contenus_traductions t
    where t.contenu_id = v_passage.contenu_id
    order by (t.langue = p_joueur.langue) desc, (t.langue = 'fr') desc
    limit 1;
  end if;

  -- Ce que l'équipe peut poser sur la question ouverte.
  v_dispo := coalesce(case when v_par_question then v_depart else v_restants end, 0);
  v_jetons := case
    when not v_par_question then coalesce(v_restants, 0)
    when v_revelee and p_joueur.equipe_id is not null
      then coalesce(v_mise.repartition[v_bonne + 1], 0)
    else v_dispo
  end;

  return jsonb_build_object(
    'mode', 'jetons',
    'serveur_ms', floor(extract(epoch from clock_timestamp()) * 1000),
    'etape', p_pilotage.etape,
    'passage_id', p_pilotage.passage_id,
    'numero', v_passage.ordre,
    'total', (select count(*) from public.passages pa where pa.manche_id = p_manche.id),
    'chrono_depart_ms', floor(extract(epoch from p_pilotage.chrono_depart) * 1000),
    'chrono_duree_s', p_pilotage.chrono_duree_s,
    'question', v_question,
    'capitaine', p_joueur.capitaine and p_joueur.equipe_id is not null,
    'equipe', p_joueur.equipe_id is not null,
    -- Mode habituel : avant la révélation, ce que l'équipe peut poser ; après, ce qui lui reste.
    -- Variante : ce qu'elle peut poser, puis ce qu'elle a bien placé sur cette question.
    'jetons', v_jetons,
    'par_question', v_par_question,
    'gagnes', case when v_par_question then coalesce(v_restants, 0) end,
    'questions', case when v_par_question then (
      select count(*) from public.passages pa
      where pa.manche_id = p_manche.id
        and pa.statut = 'termine'
        and not coalesce((pa.resultat ->> 'annulee')::boolean, false)
    ) end,
    'repartition', coalesce(to_jsonb(v_mise.repartition), '[0, 0, 0, 0]'::jsonb),
    'valide', coalesce(v_mise.valide, false),
    -- Une équipe sans jeton n'a rien à poser : jamais figée.
    'fige', p_pilotage.etape = 'question' and v_ecoule and v_dispo > 0
      and not coalesce(v_mise.valide, false) and not coalesce(v_mise.debloquee, false),
    'bonne', v_bonne
  );
end;
$$;
