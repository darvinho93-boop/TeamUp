'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, cx, teamModifier } from '@teamup/ui/react';
import {
  avisDesMots,
  actionsBlind,
  actionsCinemime,
  actionsMime,
  actionsPointsCommuns,
  actionsQuiz,
  actionsSurenchere,
  chronoExtraitS,
  CHRONO_POINTS_COMMUNS_S,
  CHRONO_QUESTION_S,
  passageSuivant,
  peutBuzzer,
  resultatBlindDe,
  roleDuGroupe,
  type ActionPointsCommuns,
  type EtapeBlind,
  type EtapeCinemime,
  type EtapeMime,
  type EtapePhoto,
  type EtapePointsCommuns,
  type EtapeQuiz,
  type EtapeSurenchere,
  type GameCode,
  ordreDesPassages,
  tirerOrdre,
  tempsDeJeu,
} from '@teamup/game';
import {
  calculerEtape,
  chronoCinemime,
  chronoQuiz,
  chronoSurenchere,
  extraitBlind,
  placeDeLaQuestion,
  placeDuTitre,
  titresBlind,
  jeuParEquipe,
  bonusAvantSonTour,
  mancheATerminer,
  modeDeLaSurenchere,
  modeDuQuiz,
  modeExpliqueDe,
  quitteLeJeu,
  quizEnSuspens,
  scriptEnCours,
  survivantsComptes,
  type Commande,
  chronoMime,
} from '@/lib/pilotage';
import { bonusCache } from '@/lib/programme';
import {
  capitainesManquants,
  jetonsDeDepartDe,
  jetonsParQuestion,
  misesDesEquipes,
  moyenneDe,
  resteAPoser,
  revelationPrete,
} from '@/lib/jetons';
import { extraitDe } from '@/lib/extraits';
import { groupesDuCinemime } from '@/lib/cinemime';
import { membresTries } from '@/lib/membres';
import { classementDuTheme, equipesEnJeu } from '@/lib/mots';
import {
  aUneExplication,
  attenduesDuTheme,
  explicationDe,
  explicationMontreeQuiz,
  explicationMontreeSurenchere,
  noteDe,
} from '@/lib/reponses-expliquees';
import { reglageDe } from '@/lib/sons';
import { useMusiquesDuJeu } from '@/ecran/useMusiquesDuJeu';
import { usePhotosSignees } from '@/ecran/usePhotosSignees';
import { supabaseNavigateur } from '@/lib/supabase-navigateur';
import type { Json } from '@/types/base';
import {
  ecouleMs,
  equipeDe,
  mancheCourante,
  passageCourant,
  texteParLangue,
  type EtatSalle,
  type MancheSalle,
  type ParLangue,
  type PassageSalle,
  type Scene,
  indicesMsDe,
  type EquipeSalle,
} from '@/lib/salle';
import { Chrono, useMaintenant } from '@/ecran/Chrono';
import { SIGNAL_MISES, useEtatSalle } from '@/ecran/useEtatSalle';
import { Apercu } from './Apercu';
import { BoutonConfirme } from './BoutonConfirme';
import { PanneauDuel } from './PanneauDuel';
import { PanneauTournoi } from './PanneauTournoi';
import { estTournoi } from '@/lib/tournoi';
import { PanneauAvis } from './PanneauAvis';
import { PanneauConnaissance } from './PanneauConnaissance';
import { PanneauMessages } from './PanneauMessages';
import { BoiteASons } from './BoiteASons';
import { BonusSoiree } from './BonusSoiree';
import { EtatConnexion } from './EtatConnexion';
import { Repli } from './Repli';
import { PanneauPortrait } from './PanneauPortrait';
import { tirerGroupesCinemime } from './tirageGroupes';
import { FinPrevue } from './FinPrevue';
import { grillePrete, modeDuPortrait } from '@/lib/portrait';

/** Jeux que la régie sait piloter (lots 6 à 8, duels en bêta au lot 10, blind test le 2026-11-15). */
const PILOTABLES: readonly GameCode[] = [
  'list2',
  'enchere2',
  'qcm2',
  'mime2',
  'photo2',
  'blind',
  'portrait',
  'cinemime',
  'grab',
  'cup',
];
const LETTRES = ['A', 'B', 'C', 'D'] as const;

/**
 * Libellé du mode d'un quiz ou d'une Surenchère, fixé au lancement (clé sous `regie.pilotage`) ;
 * rien avant, ni pour un autre jeu.
 */
function libelleMode(
  manche: MancheSalle,
):
  | 'quiz.modeJetons'
  | 'quiz.modeJetonsQuestion'
  | 'quiz.modeTelephone'
  | 'quiz.modeCroix'
  | 'surenchereMots.modeVoix'
  | 'surenchereMots.modeTelephones'
  | 'portrait.modeVoix'
  | 'portrait.modeTelephones'
  | null {
  const mode = manche.options['mode'];
  if (manche.jeu === 'portrait') {
    const fixe = modeDuPortrait(manche);
    return fixe === 'telephones' ? 'portrait.modeTelephones' : fixe ? 'portrait.modeVoix' : null;
  }
  if (manche.jeu === 'enchere2') {
    if (mode === 'telephones') return 'surenchereMots.modeTelephones';
    if (mode === 'voix') return 'surenchereMots.modeVoix';
    return null;
  }
  if (manche.jeu !== 'qcm2') return null;
  if (mode === 'jetons') {
    return jetonsParQuestion(manche) ? 'quiz.modeJetonsQuestion' : 'quiz.modeJetons';
  }
  if (mode === 'telephone') return 'quiz.modeTelephone';
  if (mode === 'croix') return 'quiz.modeCroix';
  return null;
}

const SCENES_LIBRES: Exclude<Scene, 'intro' | 'jeu'>[] = [
  'ouverture',
  'accueil',
  'equipes',
  'programme',
  'scores',
  'podium',
  'instagram',
  'cloture',
];

type Agir = (commande: Commande) => void;

/** La régie en soirée : l'aperçu de l'écran à gauche, les grosses touches à droite. */
export function Pilotage({
  code,
  initial,
  qrSvg,
  adresse,
  commenceLe = null,
  equipesPrevues = 0,
}: {
  code: string;
  initial: EtatSalle;
  qrSvg: string;
  adresse: string;
  /** Le premier jeu lancé : le créneau compte à partir de là (2026-12-13). */
  commenceLe?: string | null;
  equipesPrevues?: number;
}) {
  const t = useTranslations('regie.pilotage');
  const tJeux = useTranslations('jeux');
  const { etat, decalageMs, enDirect, relire, signaler } = useEtatSalle(code, initial, true);
  const [occupe, demarrer] = useTransition();
  const [alerte, setAlerte] = useState<string>();
  const [tirageGroupes, setTirageGroupes] = useState(false);

  /** Ciné-mime : les groupes se tirent au lancement, sur les joueurs lus à l'instant (2026-12-15). */
  const commencerCinemime = async (m: MancheSalle) => {
    let groupes = null;
    if (!groupesDuCinemime(m)) {
      setTirageGroupes(true);
      groupes = await tirerGroupesCinemime(etat.evenement.id, m, null, true);
      setTirageGroupes(false);
      if (!groupes) setAlerte(t('cinemime.groupesRates'));
    }
    agir({ type: 'commencer', ...(groupes ? { groupes } : {}) });
  };

  const agir: Agir = (commande) => {
    // Le temps compté est celui de l'appui, pas celui où la base reçoit l'écriture.
    const ecoule = ecouleMs(etat, decalageMs);
    const calculer = (base: EtatSalle) =>
      calculerEtape(base, commande, ecoule, {
        pointsCommuns: (equipe) => t('motifPointsCommuns', { equipe }),
        tenu: t('motifTenu'),
        rate: t('motifRate'),
        podiumMots: (rang, mots) => t('motifPodiumMots', { rang, mots }),
        quiz: (survivants) => t('motifQuiz', { survivants }),
        quizJetons: (jetons) => t('motifQuizJetons', { jetons }),
        quizJetonsPlaces: (jetons) => t('motifQuizJetonsPlaces', { jetons }),
        mime: (equipe) => t('motifMime', { equipe }),
        cinemime: (equipe) => t('motifCinemime', { equipe }),
        photo: (equipe) => t('motifPhoto', { equipe }),
        duel: (prenom, equipe) => t('motifDuel', { prenom, equipe }),
        tournoi: (equipe) => t('motifTournoi', { equipe }),
        blind: (n) => t('motifBlind', { n }),
        portrait: (cible, tour) => t('motifPortrait', { cible, tour }),
      });
    // Un quiz qui n'a pas encore donné ses points ne se quitte pas : « Scores » montrerait un
    // classement à zéro (vu le 2026-11-14). La régie dit quelle touche il attend.
    const suspens = quizEnSuspens(etat);
    if (suspens && quitteLeJeu(commande)) {
      setAlerte(
        t(
          suspens === 'fin'
            ? 'erreur.finirDAbord'
            : suspens === 'juger'
              ? 'erreur.jugerDAbord'
              : suspens === 'tour'
                ? 'erreur.tourDAbord'
                : 'erreur.validerDAbord',
        ),
      );
      return;
    }
    const affichee = calculer(etat);
    if (!affichee) {
      setAlerte(t('erreur.impossible'));
      return;
    }
    demarrer(async () => {
      const supabase = supabaseNavigateur();
      let ecriture = affichee;
      // Le classement de la Surenchère au téléphone compte les mots de la base au moment de
      // l'appui, relus exprès : une régie en retard d'une relecture (réseau lent) classait sans
      // les derniers mots, que l'écran montrait pourtant (2026-11-09). L'écriture garde la
      // version que l'animateur a vue : une autre régie passée entre-temps la rend périmée.
      // Même précaution pour la fin d'un quiz que l'app compte (téléphone, jetons) : elle donne
      // les points du même geste (2026-11-15).
      // Portrait mystère : la fin d'un tour compte les votes de la base, dont le dernier arrivé
      // juste avant l'appui (vu en e2e le 2026-11-18 : un vote une fraction de seconde trop tôt).
      const compteParLApp =
        commande.type === 'classer' ||
        (commande.type === 'portrait' && commande.action.type === 'cloturer') ||
        (commande.type === 'quiz' &&
          commande.action === 'fin' &&
          affichee.pilotage.etape === 'resultat');
      if (compteParLApp) {
        const { data, error } = await supabase.rpc('etat_ecran', { p_code: code, p_regie: true });
        if (error || !data) {
          setAlerte(t('erreur.relectureScores'));
          return;
        }
        const fraiche = calculer(data as unknown as EtatSalle);
        if (!fraiche) {
          setAlerte(t('erreur.impossible'));
          await relire();
          return;
        }
        ecriture = fraiche;
      }
      // L'ordre tiré s'écrit d'abord : l'écran, réveillé par l'étape, le lira déjà rangé.
      if (ecriture.ordre) {
        const { error: refus } = await supabase.rpc('ordonner_passages', {
          p_manche: ecriture.ordre.manche_id,
          p_passages: ecriture.ordre.passages,
        });
        if (refus) {
          setAlerte(t('erreur.impossible'));
          await relire();
          return;
        }
      }
      // Tournoi : les postes de la séquence et l'étape s'écrivent d'un bloc.
      const { error } = ecriture.sequence
        ? await supabase.rpc('ouvrir_sequence', {
            p_manche: ecriture.sequence.manche_id,
            p_version: etat.pilotage.version,
            p_numero: ecriture.sequence.numero,
            p_matchs: ecriture.sequence.matchs,
            p_gobelets: ecriture.sequence.gobelets,
            p_pilotage: ecriture.pilotage as unknown as Json,
          })
        : await supabase.rpc('enregistrer_etape', {
            p_evenement: etat.evenement.id,
            p_version: etat.pilotage.version,
            p_pilotage: ecriture.pilotage as unknown as Json,
            p_passage: ecriture.passage as unknown as Json,
            p_manche: ecriture.manche as unknown as Json,
            p_scores: ecriture.scores,
          });
      if (error) {
        setAlerte(t(/périmé/.test(error.message) ? 'erreur.perime' : 'erreur.impossible'));
      } else {
        // L'écran commun relit tout de suite, sans attendre la réplication de la base.
        signaler();
        setAlerte(undefined);
        if (ecriture.ouvrirLaSoiree) {
          await supabase
            .from('evenements')
            .update({ statut: 'en_cours', commence_le: new Date().toISOString() })
            .eq('id', etat.evenement.id);
        }
      }
      await relire();
    });
  };

  /** Mode jetons : la régie rouvre la mise d'une équipe figée (chrono écoulé, réseau perdu). */
  const debloquer = (passageId: string, equipeId: string) => {
    demarrer(async () => {
      const { error } = await supabaseNavigateur().rpc('debloquer_mise', {
        p_passage: passageId,
        p_equipe: equipeId,
      });
      if (error) setAlerte(t('erreur.impossible'));
      else signaler();
      await relire();
    });
  };

  /**
   * Relancer un jeu depuis le début (2026-11-15) : la base annule ses points, retire ce qui s'y
   * est joué (mises, réponses, mots) et ramène la salle à sa présentation, d'un bloc.
   */
  const recommencer = (mancheId: string) => {
    const jeu = etat.programme.find((m) => m.id === mancheId)?.jeu;
    if (!jeu) return;
    demarrer(async () => {
      const { error } = await supabaseNavigateur().rpc('recommencer_manche', {
        p_manche: mancheId,
        // Le journal des points ne s'efface pas : les points du jeu sont annulés par une ligne.
        p_motif: t('motifRelance', { jeu: tJeux(jeu) }),
      });
      if (error) {
        setAlerte(t('erreur.impossible'));
      } else {
        signaler();
        setAlerte(undefined);
      }
      await relire();
    });
  };

  /** Portrait mystère : la régie saisit (ou retire) le vote d'une équipe pour le tour en cours. */
  const voterPour = (passageId: string, equipeId: string, carte: number | null) => {
    demarrer(async () => {
      const { error } = await supabaseNavigateur().rpc('voter_portrait_regie', {
        p_passage: passageId,
        p_equipe: equipeId,
        // Le type généré ne connaît pas null : la fonction l'accepte (retirer le vote).
        p_carte: carte as number,
      });
      if (error) setAlerte(t('erreur.impossible'));
      else signaler();
      await relire();
    });
  };

  /** Surenchère en mode téléphones : la régie raye un mot hors sujet (ou le rétablit). */
  const refuser = (motId: string, refuse: boolean) => {
    demarrer(async () => {
      const { error } = await supabaseNavigateur().rpc('refuser_mot', {
        p_mot: motId,
        p_refuse: refuse,
      });
      if (error) setAlerte(t('erreur.impossible'));
      else signaler();
      await relire();
    });
  };

  const manche = mancheCourante(etat);
  const { scene } = etat.pilotage;

  return (
    <div className="tu-regie-pilot" aria-busy={occupe}>
      {/* Le jeu d'abord : sur une tablette en portrait, les touches passent avant l'aperçu et le
          programme ; plus large, la grille le range à droite. */}
      <div className="tu-regie__section tu-regie-pilot__jeu">
        {alerte && (
          <p className="tu-regie__alert" role="alert">
            {alerte}
          </p>
        )}
        {scene === 'intro' &&
          manche &&
          jeuParEquipe(manche.jeu) &&
          manche.passages.length === 0 && (
            // Lot 14 : les passages se tirent à la formation des équipes, à la Salle.
            <p className="tu-regie__alert" role="status" data-testid="former-dabord">
              {t('sansEquipe.former')}{' '}
              <Link href={`/regie/${code}/salle`} className="tu-regie__lien">
                {t('sansEquipe.salle')}
              </Link>
            </p>
          )}
        {scene === 'intro' &&
          manche &&
          jeuParEquipe(manche.jeu) &&
          manche.statut === 'a_venir' &&
          manche.passages.length > 0 && (
            <PanneauTirage
              manche={manche}
              agir={agir}
              echec={() => setAlerte(t('tirage.erreur'))}
            />
          )}
        {scene === 'intro' && manche && (
          <PanneauExplication etat={etat} manche={manche} decalageMs={decalageMs} agir={agir} />
        )}
        {scene === 'intro' && manche && mancheATerminer(manche) && (
          // Jeu joué en entier, quitté par une scène libre avant la fin : il reste à le terminer.
          <Button
            variant="accent"
            size="lg"
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'terminer' })}
          >
            {t('terminer')}
          </Button>
        )}
        {scene === 'intro' &&
          manche &&
          manche.jeu !== 'qcm2' &&
          !(manche.jeu === 'enchere2' && manche.statut === 'a_venir') &&
          !(manche.jeu === 'portrait' && manche.statut === 'a_venir') &&
          !mancheATerminer(manche) &&
          !(jeuParEquipe(manche.jeu) && manche.passages.length === 0) && (
            <Button
              variant="accent"
              size="lg"
              className="tu-regie-keys__wide"
              disabled={tirageGroupes}
              onClick={() =>
                manche.jeu === 'cinemime'
                  ? void commencerCinemime(manche)
                  : agir({ type: 'commencer' })
              }
            >
              {/* Une Surenchère reprise garde le mode choisi à son lancement : on le rappelle. */}
              {[
                t(manche.statut === 'en_cours' ? 'reprendre' : 'commencer', {
                  jeu: tJeux(manche.jeu),
                }),
                ...[libelleMode(manche)].flatMap((mode) => (mode ? [t(mode)] : [])),
              ].join(' · ')}
            </Button>
          )}
        {scene === 'intro' && manche?.jeu === 'enchere2' && manche.statut === 'a_venir' && (
          // Le mode se choisit au lancement (2026-11-08) : la voix d'abord, le jeu de la spec v3.
          <>
            <div className="tu-regie-keys">
              <Button
                variant="accent"
                size="lg"
                className="tu-regie-keys__wide"
                onClick={() => agir({ type: 'commencer', mode: 'voix' })}
              >
                {t('surenchereMots.commencerVoix')}
              </Button>
              <Button
                variant="ghost"
                className="tu-regie-keys__wide"
                disabled={capitainesManquants(etat).length > 0}
                onClick={() => agir({ type: 'commencer', mode: 'telephones' })}
              >
                {t('surenchereMots.commencerTelephones')}
              </Button>
            </div>
            <CapitainesAuTelephone etat={etat} code={code} mode="telephones" />
          </>
        )}
        {scene === 'intro' && manche?.jeu === 'portrait' && manche.statut === 'a_venir' && (
          // Portrait mystère (2026-11-18) : la grille d'abord, puis le mode, la voix d'abord.
          <>
            {!grillePrete(manche) && (
              <p className="tu-regie__alert" role="status" data-testid="portrait-grille-dabord">
                {t('portrait.grilleDAbord')}{' '}
                <Link href={`/regie/${code}/preparation`} className="tu-regie__lien">
                  {t('portrait.preparation')}
                </Link>
              </p>
            )}
            <div className="tu-regie-keys">
              <Button
                variant="accent"
                size="lg"
                className="tu-regie-keys__wide"
                disabled={!grillePrete(manche)}
                onClick={() => agir({ type: 'commencer', mode: 'voix' })}
              >
                {t('portrait.commencerVoix')}
              </Button>
              <Button
                variant="ghost"
                className="tu-regie-keys__wide"
                disabled={!grillePrete(manche) || capitainesManquants(etat).length > 0}
                onClick={() => agir({ type: 'commencer', mode: 'telephones' })}
              >
                {t('portrait.commencerTelephones')}
              </Button>
            </div>
            <CapitainesAuTelephone etat={etat} code={code} mode="portrait" />
          </>
        )}
        {scene === 'intro' &&
          manche?.jeu === 'qcm2' &&
          !mancheATerminer(manche) &&
          modeDuQuiz(manche) !== null &&
          manche.statut === 'en_cours' && (
            // Quiz quitté en cours de route : il reprend au mode choisi à son lancement.
            <Button
              variant="accent"
              size="lg"
              className="tu-regie-keys__wide"
              onClick={() => agir({ type: 'commencer' })}
            >
              {`${t('reprendre', { jeu: tJeux(manche.jeu) })} · ${t(libelleMode(manche)!)}`}
            </Button>
          )}
        {scene === 'intro' &&
          manche?.jeu === 'qcm2' &&
          !mancheATerminer(manche) &&
          !(modeDuQuiz(manche) !== null && manche.statut === 'en_cours') && (
            // Le mode se choisit au lancement de la manche ; la croix d'abord, le téléphone
            // seulement quand la salle ne permet pas de tracer une croix (spec v3).
            <div className="tu-regie-keys">
              <Button
                variant="accent"
                size="lg"
                className="tu-regie-keys__wide"
                onClick={() => agir({ type: 'commencer', mode: 'croix' })}
              >
                {t('quiz.commencerCroix')}
              </Button>
              <Button
                variant="ghost"
                className="tu-regie-keys__wide"
                onClick={() => agir({ type: 'commencer', mode: 'telephone' })}
              >
                {t('quiz.commencerTelephone')}
              </Button>
              <Button
                variant="ghost"
                className="tu-regie-keys__wide"
                disabled={capitainesManquants(etat).length > 0}
                onClick={() => agir({ type: 'commencer', mode: 'jetons' })}
              >
                {t('quiz.commencerJetons')}
              </Button>
              {/* Sans élimination : 10 jetons neufs à chaque question (2026-12-05). */}
              <Button
                variant="ghost"
                className="tu-regie-keys__wide"
                disabled={capitainesManquants(etat).length > 0}
                onClick={() => agir({ type: 'commencer', mode: 'jetons-question' })}
              >
                {t('quiz.commencerJetonsQuestion')}
              </Button>
            </div>
          )}
        {scene === 'intro' && manche?.jeu === 'qcm2' && manche.statut === 'a_venir' && (
          <CapitainesAuTelephone etat={etat} code={code} mode="jetons" />
        )}
        {scene === 'jeu' && manche?.jeu === 'list2' && (
          <PanneauPointsCommuns etat={etat} manche={manche} decalageMs={decalageMs} agir={agir} />
        )}
        {scene === 'jeu' && manche?.jeu === 'enchere2' && (
          <PanneauSurenchere
            etat={etat}
            manche={manche}
            decalageMs={decalageMs}
            agir={agir}
            refuser={refuser}
          />
        )}
        {scene === 'jeu' && manche?.jeu === 'qcm2' && (
          <PanneauQuiz
            etat={etat}
            manche={manche}
            decalageMs={decalageMs}
            agir={agir}
            debloquer={debloquer}
          />
        )}
        {scene === 'jeu' && manche?.jeu === 'mime2' && (
          <PanneauMime etat={etat} manche={manche} decalageMs={decalageMs} agir={agir} />
        )}
        {scene === 'jeu' && manche?.jeu === 'cinemime' && (
          <PanneauCinemime etat={etat} manche={manche} decalageMs={decalageMs} agir={agir} />
        )}
        {scene === 'jeu' && manche?.jeu === 'blind' && (
          <PanneauBlind etat={etat} manche={manche} decalageMs={decalageMs} agir={agir} />
        )}
        {scene === 'jeu' && manche?.jeu === 'portrait' && (
          <PanneauPortrait
            etat={etat}
            manche={manche}
            decalageMs={decalageMs}
            agir={agir}
            voter={voterPour}
          />
        )}
        {scene === 'jeu' && manche?.jeu === 'photo2' && (
          <PanneauPhoto etat={etat} manche={manche} decalageMs={decalageMs} agir={agir} />
        )}
        {scene === 'jeu' && manche && estTournoi(manche) && (
          <PanneauTournoi
            etat={etat}
            manche={manche}
            agir={agir}
            apresTirage={async () => {
              signaler();
              await relire();
            }}
            apresResultat={async () => {
              signaler(SIGNAL_MISES);
              await relire();
            }}
          />
        )}
        {scene === 'jeu' &&
          (manche?.jeu === 'grab' || manche?.jeu === 'cup') &&
          !estTournoi(manche) && (
            <PanneauDuel
              etat={etat}
              manche={manche as MancheSalle & { jeu: 'grab' | 'cup' }}
              decalageMs={decalageMs}
              agir={agir}
            />
          )}
        {(scene === 'jeu' || scene === 'intro') && manche && manche.statut !== 'a_venir' && (
          // Un jeu mal parti se relance d'ici, sans passer par la préparation (2026-11-15).
          <div className="tu-cluster">
            <BoutonConfirme
              variant="ghost"
              confirmation={t('confirmer', { action: t('recommencerAction') })}
              onConfirm={() => recommencer(manche.id)}
              data-testid="recommencer-jeu"
            >
              {t('recommencer')}
            </BoutonConfirme>
          </div>
        )}
        {scene !== 'jeu' && scene !== 'intro' && (
          // Hors jeu, le panneau dit d'abord ce que la salle voit (inventaire du 2026-10-30).
          <>
            <p className="tu-regie__section-title" data-testid="regie-a-l-ecran">
              {t('aLEcran', { scene: t(`scene.${scene}`) })}
            </p>
            {/* Ouvrir les inscriptions d'un geste, en haut de la page (audit du 2026-11-26) : la
                même commande que la touche « Accueil » des scènes, tout en bas sur un portable. */}
            {scene === 'ouverture' && (
              <Button
                variant="accent"
                size="lg"
                className="tu-regie-keys__wide"
                onClick={() => agir({ type: 'scene', scene: 'accueil' })}
                data-testid="ouvrir-inscriptions"
              >
                {t('ouvrirInscriptions')}
              </Button>
            )}
            {scene === 'accueil' && (
              <>
                <p className="tu-regie__muted" role="status" data-testid="qr-a-l-ecran">
                  {t('qrALEcran', { n: etat.joueurs })}
                </p>
                {etat.equipes.length > 0 ? (
                  <Button
                    variant="accent"
                    size="lg"
                    className="tu-regie-keys__wide"
                    onClick={() => agir({ type: 'devoilerEquipes' })}
                  >
                    {t('devoilerEquipes')}
                  </Button>
                ) : (
                  etat.joueurs > 0 && (
                    <Link href={`/regie/${code}/salle`} className="tu-regie__lien">
                      {t('formerALaSalle')}
                    </Link>
                  )
                )}
              </>
            )}
            {scene !== 'ouverture' && scene !== 'accueil' && (
              <p className="tu-regie__muted">{t('choisirJeu')}</p>
            )}
            {/* Cartes « Faisons connaissance » (2026-11-18) ; absent sans la migration. Rien à
                tirer avant la fin d'un premier jeu : le panneau attend jusque-là. */}
            {etat.connaissance !== undefined &&
              etat.programme.some((m) => m.statut === 'terminee') && (
                <PanneauConnaissance
                  etat={etat}
                  agir={agir}
                  apresEcriture={async () => {
                    signaler();
                    await relire();
                  }}
                />
              )}
          </>
        )}
      </div>
      <div className="tu-regie__section tu-regie-pilot__salle">
        <Apercu etat={etat} decalageMs={decalageMs} qrSvg={qrSvg} adresse={adresse} />
        <EtatConnexion enDirect={enDirect} connectes={etat.connectes} code={code} relire={relire} />
        <ReglageSon
          evenementId={etat.evenement.id}
          reglage={reglageDe(etat)}
          apresEcriture={async () => {
            signaler();
            await relire();
          }}
        />
        {/* Boîte à sons et habillage (2026-11-19) ; absents sans la migration 20261121090000. */}
        {etat.habillage !== undefined && (
          <BoiteASons
            evenementId={etat.evenement.id}
            habillage={etat.habillage}
            musiqueJeux={etat.musique_jeux !== false}
            sonActif={reglageDe(etat).actif}
            apresBruitage={() => signaler(SIGNAL_MISES)}
            apresReglage={async () => {
              signaler();
              await relire();
            }}
          />
        )}
        {/* Messages sur le grand écran (2026-11-15) ; absent sans la migration. */}
        {etat.messages && (
          <PanneauMessages
            evenementId={etat.evenement.id}
            messages={etat.messages}
            ouverts={etat.messages_ouverts !== false}
            decalageMs={decalageMs}
            apresEcriture={async () => {
              signaler();
              await relire();
            }}
          />
        )}
        {/* Avis des joueurs (2026-11-18) ; absent sans la migration. */}
        {etat.avis && (
          <PanneauAvis
            code={code}
            evenementId={etat.evenement.id}
            ouverts={etat.avis.ouverts}
            recus={etat.avis.recus}
            apresEcriture={async () => {
              signaler();
              await relire();
            }}
          />
        )}
        {/* Repliées par défaut (lot B) : ce que la salle voit est dit en haut du panneau. */}
        <Repli nom="scenes" titre={t('scenesLibres')}>
          <div className="tu-cluster" role="group" aria-label={t('scenes')}>
            {SCENES_LIBRES.map((s) => (
              <Button
                key={s}
                variant={scene === s ? 'primary' : 'ghost'}
                aria-pressed={scene === s}
                onClick={() => agir({ type: 'scene', scene: s })}
              >
                {t(`scene.${s}`)}
              </Button>
            ))}
          </div>
        </Repli>
        {/* Le bonus d'une soirée à thème (2026-11-28) : absent sans thème ni bonus. */}
        <BonusSoiree etat={etat} agir={agir} />
        {/* Les équipes formées à la Salle se dévoilent ici, quand l'animateur le décide ;
            rejouable (2026-11-04). Une action, pas une scène : hors du groupe des scènes. */}
        {etat.equipes.length > 0 && (
          <div className="tu-cluster">
            <Button
              variant="ghost"
              onClick={() => agir({ type: 'devoilerEquipes' })}
              data-testid="devoiler-equipes"
            >
              {t('devoilerEquipes')}
            </Button>
          </div>
        )}
        <FinPrevue
          etat={etat}
          decalageMs={decalageMs}
          commenceLe={commenceLe}
          equipesPrevues={equipesPrevues}
        />
        <ol className="tu-regie-list" aria-label={t('programme')}>
          {etat.programme.map((m) => (
            <li
              key={m.id}
              className={cx('tu-regie-item', m.id === manche?.id && 'tu-regie-item--courant')}
            >
              <span className="tu-regie-item__title">
                {/* Numéroté comme à la préparation, et le mode d'un quiz une fois choisi : deux
                    quiz au programme ne se confondent plus (inventaire du 2026-10-30). */}
                {[
                  `${m.ordre}. ${tJeux(m.jeu)}`,
                  ...[libelleMode(m)].flatMap((mode) => (mode ? [t(mode)] : [])),
                  ...(bonusCache(m) ? [t('bonusCache')] : []),
                  t(`statut.${m.statut}`),
                ].join(' · ')}
              </span>
              {m.statut !== 'terminee' && m.statut !== 'annulee' && PILOTABLES.includes(m.jeu) && (
                <Button variant="ghost" onClick={() => agir({ type: 'intro', mancheId: m.id })}>
                  {t('presenter')}
                </Button>
              )}
              {m.statut === 'terminee' && PILOTABLES.includes(m.jeu) && (
                // Un jeu terminé ne se présente plus : il se rejoue en repartant de zéro.
                <BoutonConfirme
                  variant="ghost"
                  confirmation={t('confirmer', { action: t('recommencerAction') })}
                  onConfirm={() => recommencer(m.id)}
                  data-testid={`recommencer-${m.ordre}`}
                >
                  {t('recommencerCourt')}
                </BoutonConfirme>
              )}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

interface PanneauProps {
  etat: EtatSalle;
  manche: MancheSalle;
  decalageMs: number;
  agir: Agir;
}

/** Un hasard sûr, celui du navigateur : personne ne peut prévoir le tirage. */
function aleaCrypto(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
}

/**
 * Tirage de l'ordre de passage en direct (lot 13) : la régie tire, l'écran anime. Les équipes
 * sont celles des passages de la manche ; chaque tour reprend l'ordre tiré.
 */
function PanneauTirage({
  manche,
  agir,
  echec,
}: Pick<PanneauProps, 'manche' | 'agir'> & { echec: () => void }) {
  const t = useTranslations('regie.pilotage.tirage');
  const tirer = () => {
    const equipes = [
      ...new Set(manche.passages.flatMap((p) => (p.equipe_id ? [p.equipe_id] : []))),
    ];
    const ordre = tirerOrdre(equipes, aleaCrypto);
    // Le 2026-10-31, une erreur ici restait muette : la régie le dit désormais.
    let passages: string[];
    try {
      passages = ordreDesPassages(manche.passages, ordre);
    } catch {
      echec();
      return;
    }
    agir({ type: 'tirerOrdre', passages });
  };
  return (
    <div className="tu-cluster">
      <Button variant="ghost" onClick={tirer}>
        {manche.options['ordre_tire'] === true ? t('retirer') : t('tirer')}
      </Button>
    </div>
  );
}

/**
 * Explication animée (lot 12) : facultative, lancée à la demande. La salle la voit sur
 * l'écran, la régie dans son aperçu ; ici, seulement les touches et le temps qui reste.
 */
function PanneauExplication({ etat, manche, decalageMs, agir }: PanneauProps) {
  const t = useTranslations('regie.pilotage.explication');
  const { etape, chrono_depart_ms: depart, chrono_duree_s: duree } = etat.pilotage;
  const enCours = scriptEnCours(manche.jeu, 'intro', etape) !== null;
  if (!enCours) {
    if (manche.jeu === 'enchere2') {
      return (
        <div className="tu-cluster">
          <Button variant="ghost" onClick={() => agir({ type: 'expliquer' })}>
            {t('expliquerVoix')}
          </Button>
          <Button variant="ghost" onClick={() => agir({ type: 'expliquer', mode: 'telephones' })}>
            {t('expliquerTelephones')}
          </Button>
        </div>
      );
    }
    return manche.jeu === 'qcm2' ? (
      <div className="tu-cluster">
        <Button variant="ghost" onClick={() => agir({ type: 'expliquer' })}>
          {t('expliquerCroix')}
        </Button>
        <Button variant="ghost" onClick={() => agir({ type: 'expliquer', mode: 'telephone' })}>
          {t('expliquerTelephone')}
        </Button>
        <Button variant="ghost" onClick={() => agir({ type: 'expliquer', mode: 'jetons' })}>
          {t('expliquerJetons')}
        </Button>
        <Button
          variant="ghost"
          onClick={() => agir({ type: 'expliquer', mode: 'jetons-question' })}
        >
          {t('expliquerJetonsQuestion')}
        </Button>
      </div>
    ) : (
      <div className="tu-cluster">
        <Button
          variant="ghost"
          onClick={() =>
            // Le gobelet en tournoi a son propre script (2026-11-21).
            agir(
              estTournoi(manche) ? { type: 'expliquer', mode: 'tournoi' } : { type: 'expliquer' },
            )
          }
        >
          {t('expliquer')}
        </Button>
      </div>
    );
  }
  return (
    <div className="tu-cluster">
      <span className="tu-regie__muted">
        {t('enCours')} <Chrono departMs={depart} dureeS={duree ?? 0} decalageMs={decalageMs} />
      </span>
      <Button
        variant="ghost"
        onClick={() => agir({ type: 'expliquer', mode: modeExpliqueDe(etape) })}
      >
        {t('rejouer')}
      </Button>
      <Button variant="ghost" onClick={() => agir({ type: 'arreterExplication' })}>
        {t('arreter')}
      </Button>
    </div>
  );
}

/** Les membres de l'équipe qui passe, capitaine en tête : de quoi les appeler par leur prénom. */
function MembresEquipe({ equipe }: { equipe: EquipeSalle }) {
  const t = useTranslations('regie.pilotage');
  const membres = membresTries(equipe.prenoms, equipe.capitaine);
  if (membres.length === 0) return null;
  return (
    <ul className="tu-regie-chips" aria-label={t('membres')} data-testid="regie-membres">
      {membres.map((m, i) => (
        <li key={i} className="tu-regie-chip tu-regie-chip--lecture">
          {m.capitaine && <span aria-hidden="true">★</span>}
          {m.prenom}
        </li>
      ))}
    </ul>
  );
}

/**
 * Le son de l'écran commun, coupé ou réglé d'ici. Le réglage s'écrit en base puis le signal
 * habituel prévient l'écran : il l'applique aussitôt, et un écran rouvert le retrouve.
 */
function ReglageSon({
  evenementId,
  reglage,
  apresEcriture,
}: {
  evenementId: string;
  reglage: { actif: boolean; volume: number };
  apresEcriture: () => Promise<void>;
}) {
  const t = useTranslations('regie.pilotage.son');
  // Le curseur suit le doigt ; on n'écrit qu'au relâchement.
  const [volume, setVolume] = useState<number | null>(null);
  const regler = async (actif: boolean, niveau: number) => {
    await supabaseNavigateur().rpc('regler_son', {
      p_evenement: evenementId,
      p_actif: actif,
      p_volume: niveau,
    });
    await apresEcriture();
    setVolume(null);
  };
  const affiche = volume ?? reglage.volume;
  return (
    <div className="tu-regie-son" role="group" aria-label={t('titre')}>
      <Button
        variant={reglage.actif ? 'primary' : 'ghost'}
        aria-pressed={reglage.actif}
        onClick={() => void regler(!reglage.actif, reglage.volume)}
      >
        {reglage.actif ? t('actif') : t('coupe')}
      </Button>
      <label className="tu-regie-son__volume">
        <span>{t('volume', { n: affiche })}</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={affiche}
          disabled={!reglage.actif}
          onChange={(e) => setVolume(Number(e.target.value))}
          onPointerUp={() => volume !== null && void regler(reglage.actif, volume)}
          onKeyUp={() => volume !== null && void regler(reglage.actif, volume)}
        />
      </label>
    </div>
  );
}

/**
 * Un passage de Points communs ou de Mime dont l'équipe a été supprimée (panne du 2026-10-31) :
 * plus une page vide, mais une touche pour le passer, sans points.
 */
function PassageSansEquipe({ agir }: Pick<PanneauProps, 'agir'>) {
  const t = useTranslations('regie.pilotage.sansEquipe');
  return (
    <section
      className="tu-regie__section"
      aria-label={t('titre')}
      data-testid="passage-sans-equipe"
    >
      <p className="tu-regie-item__title">{t('titre')}</p>
      <p className="tu-regie__muted">{t('aide')}</p>
      <div className="tu-regie-keys">
        <Button className="tu-regie-keys__wide" onClick={() => agir({ type: 'passer' })}>
          {t('passer')}
        </Button>
      </div>
    </section>
  );
}

function PanneauPointsCommuns({ etat, manche, decalageMs, agir }: PanneauProps) {
  const t = useTranslations('regie.pilotage');
  const passage = passageCourant(etat);
  const equipe = equipeDe(etat, passage?.equipe_id ?? null);
  const etape = etat.pilotage.etape as EtapePointsCommuns;
  const maintenant = useMaintenant(etape === 'lance');
  if (!passage) return null;
  if (!equipe) return <PassageSansEquipe agir={agir} />;

  const ecoule = ecouleMs(etat, decalageMs, maintenant);
  const indicesMs = indicesMsDe(passage);
  const permises = actionsPointsCommuns(
    { etape, indices: etat.pilotage.indices, indicesMs },
    ecoule,
  );
  const jeu = tempsDeJeu(ecoule, indicesMs);
  const langue = etat.evenement.langues[0] ?? 'fr';
  const reponse = texteParLangue(passage.secret, 'reponse', [langue])[0]?.texte;
  const indices = passage.secret?.[langue]?.['indices'];
  const fini = etape === 'trouve' || etape === 'echec';
  const suivant = passageSuivant(manche);
  const equipeSuivante = equipeDe(
    etat,
    manche.passages.find((x) => x.id === suivant?.id)?.equipe_id ?? null,
  );

  const touche = (action: ActionPointsCommuns, libelle: string) => (
    <Button
      key={action}
      disabled={!permises.includes(action)}
      onClick={() => agir({ type: 'pointsCommuns', action })}
    >
      {libelle}
    </Button>
  );

  return (
    <section className="tu-regie__section" aria-label={t('pointsCommuns')}>
      <p className={cx('tu-team tu-team--badge tu-team--lg', teamModifier(equipe.numero))}>
        {equipe.nom}
      </p>
      <div className="tu-regie-secret">
        <p className="tu-regie__muted">{t('reponse')}</p>
        <p className="tu-regie-item__title" data-testid="regie-reponse">
          {reponse ?? '—'}
        </p>
        {Array.isArray(indices) && (
          <p className="tu-regie__muted">
            {t('indices')} : {(indices as string[]).join(' · ')}
          </p>
        )}
        {noteDe(passage.secret, langue) && (
          // La note de l'animateur (2026-12-04) : à dire, jamais à l'écran.
          <p className="tu-regie__muted" data-testid="regie-note">
            <strong>{t('note')}</strong> {noteDe(passage.secret, langue)}
          </p>
        )}
      </div>
      <Chrono
        departMs={etat.pilotage.chrono_depart_ms}
        dureeS={CHRONO_POINTS_COMMUNS_S}
        decalageMs={decalageMs}
        className="tu-regie-timer"
        arret={
          etape === 'lance'
            ? jeu.jeuMs
            : typeof passage.resultat['ecoule_ms'] === 'number'
              ? passage.resultat['ecoule_ms']
              : 0
        }
      />
      {etape === 'lance' && jeu.arret && (
        <p className="tu-regie__muted" data-testid="regie-arret" role="status">
          {jeu.arret.repriseDansMs === null
            ? t('arretIndice', { n: Math.min(etat.pilotage.indices + 1, 2) })
            : t('reprise', { s: Math.ceil(jeu.arret.repriseDansMs / 1000) })}
        </p>
      )}
      <div className="tu-regie-keys">
        {/* Chaque touche dit ce que la salle verra (audit du 2026-11-26). */}
        {touche('afficher', t('pcMontrer'))}
        {touche('masquer', t('pcCacher'))}
        {touche('lancer', t('pcDemarrer'))}
        <Button
          variant={permises.includes('indice') ? 'accent' : 'primary'}
          disabled={!permises.includes('indice')}
          onClick={() => agir({ type: 'pointsCommuns', action: 'indice' })}
        >
          {t('pcIndice', { n: Math.min(etat.pilotage.indices + 1, 2) })}
        </Button>
        <BoutonConfirme
          disabled={!permises.includes('valider')}
          confirmation={t('confirmer', { action: t('valider') })}
          onConfirm={() => agir({ type: 'pointsCommuns', action: 'valider' })}
        >
          {t('valider')}
        </BoutonConfirme>
        <BoutonConfirme
          variant="ghost"
          disabled={!permises.includes('echec')}
          confirmation={t('confirmer', { action: t('echec') })}
          onConfirm={() => agir({ type: 'pointsCommuns', action: 'echec' })}
        >
          {t('echec')}
        </BoutonConfirme>
        {fini && suivant && (
          <Button
            variant="accent"
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'suivant' })}
          >
            {t('suivant', { equipe: equipeSuivante?.nom ?? t('sansEquipe.titre') })}
          </Button>
        )}
        {fini && (
          <Button
            variant={suivant ? 'ghost' : 'accent'}
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'terminer' })}
          >
            {t('terminer')}
          </Button>
        )}
      </div>
      <MembresEquipe equipe={equipe} />
    </section>
  );
}

function PanneauSurenchere({
  etat,
  manche,
  decalageMs,
  agir,
  refuser,
}: PanneauProps & { refuser: (motId: string, refuse: boolean) => void }) {
  const t = useTranslations('regie.pilotage');
  const [champion, setChampion] = useState<number | null>(null);
  const etape = etat.pilotage.etape as EtapeSurenchere;
  const permises = actionsSurenchere({ etape, passageId: etat.pilotage.passage_id });
  const passage = passageCourant(etat);
  const langue = etat.evenement.langues[0] ?? 'fr';
  const telephones = modeDeLaSurenchere(manche) === 'telephones';
  const chronoS = chronoSurenchere(manche, modeDeLaSurenchere(manche));
  const texte = (valeurs: ParLangue | null, cle: string) =>
    texteParLangue(valeurs, cle, [langue])[0]?.texte ?? '—';
  // Le choix de ce poste d'abord, sinon celui gardé sur le passage à l'adjudication : un
  // rechargement de la régie retombe sur la même équipe.
  const championGarde = passage?.resultat['equipe_champion'];
  const championChoisi =
    champion ?? (etape === 'chrono' && typeof championGarde === 'number' ? championGarde : null);
  const championEquipe = etat.equipes.find((e) => e.numero === championChoisi) ?? null;

  if (etape === 'themes' || !passage) {
    return (
      <section className="tu-regie__section" aria-label={t('surenchere')}>
        <ul className="tu-regie-list">
          {manche.passages.map((p) => (
            <li key={p.id} className="tu-regie-item">
              <div className="tu-regie-item__main">
                <span className="tu-regie-item__title">{texte(p.public, 'theme')}</span>
                <span className="tu-regie-item__meta">{texte(p.secret, 'sujet')}</span>
              </div>
              {p.statut === 'termine' ? (
                <span className="tu-regie__muted">{t('joue')}</span>
              ) : (
                <Button
                  disabled={!permises.includes('devoiler')}
                  onClick={() => agir({ type: 'devoiler', passageId: p.id })}
                >
                  {t('devoiler')}
                </Button>
              )}
            </li>
          ))}
        </ul>
        <Button
          variant={manche.passages.every((p) => p.statut === 'termine') ? 'accent' : 'ghost'}
          onClick={() => agir({ type: 'terminer' })}
        >
          {t('terminer')}
        </Button>
      </section>
    );
  }

  if (telephones) {
    return (
      <PanneauMots
        etat={etat}
        passage={passage}
        theme={texte(passage.public, 'theme')}
        sujet={texte(passage.secret, 'sujet')}
        chronoS={chronoS}
        decalageMs={decalageMs}
        agir={agir}
        refuser={refuser}
      />
    );
  }

  return (
    <section className="tu-regie__section" aria-label={t('surenchere')}>
      <div className="tu-regie-secret">
        <p className="tu-regie__muted">{texte(passage.public, 'theme')}</p>
        <p className="tu-regie-item__title">{texte(passage.secret, 'sujet')}</p>
      </div>
      {/* L'équipe du champion se touche avant l'adjudication (2026-11-27) : elle part avec le
          chrono, l'écran la nomme pendant le défi. Pendant le chrono, elle se corrige encore. */}
      {(etape === 'sujet' || etape === 'chrono') && (
        <fieldset className="tu-regie__choices" data-testid="regie-champion">
          <legend className="tu-field__label">{t('champion')}</legend>
          {etat.equipes.map((e) => (
            <Button
              key={e.id}
              variant={championChoisi === e.numero ? 'primary' : 'ghost'}
              aria-pressed={championChoisi === e.numero}
              onClick={() => {
                setChampion(e.numero);
                if (etape === 'chrono' && e.numero !== championChoisi) {
                  agir({ type: 'champion', equipeChampion: e.numero });
                }
              }}
            >
              {e.nom}
            </Button>
          ))}
        </fieldset>
      )}
      {/* Sans équipe choisie, les touches restent grisées : on dit pourquoi. */}
      {(etape === 'sujet' || etape === 'chrono') && championChoisi === null && (
        <p className="tu-regie__muted" role="status" data-testid="regie-champion-avant">
          {t(etape === 'sujet' ? 'championAvantAdjuger' : 'championAvant')}
        </p>
      )}
      {etape === 'sujet' && (
        <Button
          variant="accent"
          size="lg"
          disabled={championChoisi === null}
          onClick={() =>
            championChoisi !== null && agir({ type: 'adjuger', equipeChampion: championChoisi })
          }
        >
          {championEquipe
            ? t('adjugerA', { equipe: championEquipe.nom, secondes: chronoS })
            : t('adjuger', { secondes: chronoS })}
        </Button>
      )}
      {etape === 'chrono' && (
        <>
          <Chrono
            departMs={etat.pilotage.chrono_depart_ms}
            dureeS={etat.pilotage.chrono_duree_s ?? chronoS}
            decalageMs={decalageMs}
            className="tu-regie-timer"
          />
          <div className="tu-regie-keys">
            <BoutonConfirme
              disabled={championChoisi === null}
              confirmation={t('confirmer', { action: t('tenu') })}
              onConfirm={() =>
                agir({ type: 'verdict', tenu: true, equipeChampion: championChoisi! })
              }
            >
              {t('tenu')}
            </BoutonConfirme>
            <BoutonConfirme
              variant="ghost"
              disabled={championChoisi === null}
              confirmation={t('confirmer', { action: t('rate') })}
              onConfirm={() =>
                agir({ type: 'verdict', tenu: false, equipeChampion: championChoisi! })
              }
            >
              {t('rate')}
            </BoutonConfirme>
          </div>
        </>
      )}
      {(etape === 'tenu' || etape === 'rate') && (
        <div className="tu-regie-keys">
          <ToucheExplicationTheme etat={etat} passage={passage} agir={agir} />
          <Button
            variant="accent"
            size="lg"
            onClick={() => {
              setChampion(null);
              agir({ type: 'retour' });
            }}
          >
            {t('retour')}
          </Button>
        </div>
      )}
    </section>
  );
}

/**
 * Une fois le thème joué (2026-12-04) : son explication et ses réponses attendues à l'écran, d'une
 * touche, s'il en a une. L'animateur la lit d'abord ici.
 */
function ToucheExplicationTheme({
  etat,
  passage,
  agir,
}: {
  etat: EtatSalle;
  passage: PassageSalle | null;
  agir: Agir;
}) {
  const ts = useTranslations('regie.pilotage.surenchereMots');
  const langues = etat.evenement.langues;
  if (!passage || !aUneExplication(passage.secret, langues)) return null;
  const montree = explicationMontreeSurenchere(etat.pilotage.etape, etat.pilotage.indices);
  return (
    <Button
      variant={montree ? 'ghost' : 'accent'}
      size="lg"
      disabled={montree}
      onClick={() => agir({ type: 'expliquerTheme' })}
      data-testid="expliquer-theme"
    >
      {ts(montree ? 'explicationALEcran' : 'expliquer')}
    </Button>
  );
}

/**
 * Avant le quiz en mode jetons ou la Surenchère en mode téléphones : un capitaine par équipe, son
 * téléphone en ligne. Le lancement attend qu'aucune équipe qui a des joueurs n'en manque ; un
 * capitaine hors ligne se remplace à la Salle.
 */
function CapitainesAuTelephone({
  etat,
  code,
  mode,
}: {
  etat: EtatSalle;
  code: string;
  mode: 'jetons' | 'telephones' | 'portrait';
}) {
  const tq = useTranslations('regie.pilotage.quiz');
  const ts = useTranslations('regie.pilotage.surenchereMots');
  const tp = useTranslations('regie.pilotage.portrait');
  const manquants = capitainesManquants(etat);
  const titre =
    mode === 'jetons'
      ? tq('capitainesTitre')
      : mode === 'portrait'
        ? tp('capitainesTitre')
        : ts('capitainesTitre');
  return (
    <section className="tu-regie-secret" aria-label={titre} data-testid={`capitaines-${mode}`}>
      <p className="tu-regie-item__title">{titre}</p>
      {mode === 'jetons' && (
        <p className="tu-regie__muted">{tq('jetonsDeDepart', { n: jetonsDeDepartDe(etat) })}</p>
      )}
      <ul className="tu-regie-list">
        {etat.equipes
          .filter((e) => e.joueurs > 0)
          .map((e) => (
            <li key={e.id} className="tu-regie-item tu-regie-item--capitaine">
              <span className={cx('tu-team tu-team--badge', teamModifier(e.numero))}>{e.nom}</span>
              {e.capitaine ? (
                <span className="tu-regie-item__main">
                  <span className="tu-regie-item__title">{e.capitaine}</span>
                  <span
                    className={cx(
                      'tu-regie-player__state',
                      e.capitaine_connecte && 'tu-regie-player__state--on',
                    )}
                  >
                    {e.capitaine_connecte ? tq('capitaineConnecte') : tq('capitaineHorsLigne')}
                  </span>
                </span>
              ) : (
                <span className="tu-regie-player__state tu-regie-player__state--alerte">
                  {tq('sansCapitaine')}
                </span>
              )}
            </li>
          ))}
      </ul>
      {manquants.length > 0 && (
        <p className="tu-regie__alert" role="alert">
          {tq('capitainesManquants', { n: manquants.length })}
        </p>
      )}
      <Link href={`/regie/${code}/salle`} className="tu-regie__lien">
        {tq('nommerALaSalle')}
      </Link>
    </section>
  );
}

/**
 * Blind test (2026-11-15) : la réponse pour l'animateur seul, les touches du déroulé, et un
 * buzz de secours pour une équipe (invité sans téléphone, téléphone en panne). Les joueurs, eux,
 * buzzent en base : tous depuis le 2026-12-15, le capitaine seul avant.
 */
function PanneauBlind({ etat, manche, decalageMs, agir }: PanneauProps) {
  const t = useTranslations('regie.pilotage');
  const tb = useTranslations('regie.pilotage.blind');
  const passage = passageCourant(etat);
  const titres = titresBlind(manche);
  const musiques = useMusiquesDuJeu(titres.flatMap((x) => (x.musique ? [x.musique] : [])));
  const maintenant = useMaintenant(etat.pilotage.etape === 'ecoute');
  if (!passage) return null;

  const etape = etat.pilotage.etape as EtapeBlind;
  const resultat = resultatBlindDe(passage.resultat);
  const extraitS = extraitBlind(manche);
  const equipes = etat.equipes.filter((e) => e.joueurs > 0);
  const etatBlind = {
    etape,
    resultat,
    extraitS,
    equipes: equipes.map((e) => e.numero),
    ecouleMs: ecouleMs(etat, decalageMs, maintenant),
  };
  const permises = actionsBlind(etatBlind);
  const titre = titres[passage.ordre - 1];
  const musique = titre?.musique ? musiques.get(titre.musique) : undefined;
  const nom = (numero: number | null) => etat.equipes.find((e) => e.numero === numero)?.nom ?? '—';
  const suivant = passageSuivant(manche);
  const place = placeDuTitre(manche, passage);
  // Le titre bonus (2026-11-29) se propose après les autres : on peut toujours finir sans lui.
  const bonusSuit = suivant !== null && placeDuTitre(manche, suivant).bonus;
  // Ou avant son tour, si l'animateur le veut : les titres restants reprennent ensuite (2026-12-24).
  const bonusEnReserve = bonusAvantSonTour(manche);
  const bonusMaintenant = bonusEnReserve !== null && bonusEnReserve.id !== passage.id && (
    <Button
      variant="ghost"
      className="tu-regie-keys__wide"
      onClick={() => agir({ type: 'suivant', bonus: true })}
      data-testid="blind-bonus-maintenant"
    >
      {tb('bonusMaintenant')}
    </Button>
  );
  const sansBonus = (
    <BoutonConfirme
      variant="ghost"
      className="tu-regie-keys__wide"
      confirmation={t('confirmer', { action: tb('sansBonusAction') })}
      onConfirm={() => agir({ type: 'terminer' })}
      data-testid="blind-sans-bonus"
    >
      {tb('sansBonus')}
    </BoutonConfirme>
  );
  const bloquees = resultat.bloquees.map((n) => nom(n));

  return (
    <section className="tu-regie__section" aria-label={tb('titre')} data-testid="panneau-blind">
      <p className="tu-regie__muted">
        {place.bonus
          ? tb('titreBonus')
          : place.exemple
            ? t('exemple')
            : tb('numero', { n: place.n, total: place.total })}
      </p>
      <div className="tu-regie-secret">
        <p className="tu-regie__muted">{tb('reponse')}</p>
        {musique ? (
          <p className="tu-regie-item__title" data-testid="blind-reponse">
            {musique.artiste ? `${musique.titre} — ${musique.artiste}` : musique.titre}
          </p>
        ) : (
          <p className="tu-regie__alert" role="status">
            {tb('sansMusique')}
          </p>
        )}
      </div>

      {(etape === 'ecoute' || etape === 'buzz') && (
        <Chrono
          departMs={etat.pilotage.chrono_depart_ms}
          dureeS={etat.pilotage.chrono_duree_s ?? extraitS}
          decalageMs={decalageMs}
          className="tu-regie-timer"
        />
      )}
      {etape === 'buzz' && (
        <p
          className={cx('tu-team tu-team--badge tu-team--lg', teamModifier(resultat.buzz ?? 1))}
          data-testid="blind-a-la-main"
        >
          {resultat.buzzPar
            ? tb('aLaMainJoueur', { prenom: resultat.buzzPar.prenom, equipe: nom(resultat.buzz) })
            : tb('aLaMain', { equipe: nom(resultat.buzz) })}
        </p>
      )}
      {bloquees.length > 0 && etape !== 'revele' && etape !== 'karaoke' && (
        <p className="tu-regie__muted" data-testid="blind-bloquees">
          {tb('bloquees', { equipes: bloquees.join(', ') })}
        </p>
      )}
      {etape === 'karaoke' && <p className="tu-regie__muted">{tb('karaoke')}</p>}
      {(etape === 'revele' || etape === 'karaoke') && (
        <p className="tu-regie-item__title" data-testid="blind-trouve">
          {resultat.trouvePar === null
            ? tb('personne')
            : resultat.trouvePrenom
              ? tb('trouveParJoueur', {
                  prenom: resultat.trouvePrenom,
                  equipe: nom(resultat.trouvePar),
                })
              : tb('trouvePar', { equipe: nom(resultat.trouvePar) })}
        </p>
      )}
      {(etape === 'ecoute' || etape === 'pause') &&
        !permises.includes('buzz') &&
        !permises.includes('relancer') && <p className="tu-regie__muted">{tb('extraitFini')}</p>}

      <div className="tu-regie-keys">
        {etape === 'pret' && (
          <Button
            variant="accent"
            size="lg"
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'blind', action: { type: 'lancer' } })}
          >
            {tb('lancer')}
          </Button>
        )}
        {etape === 'pret' && bonusMaintenant}
        {etape === 'pret' &&
          place.bonus &&
          (bonusEnReserve ? (
            <Button
              variant="ghost"
              className="tu-regie-keys__wide"
              onClick={() => agir({ type: 'suivant' })}
              data-testid="blind-bonus-plus-tard"
            >
              {tb('bonusPlusTard')}
            </Button>
          ) : (
            sansBonus
          ))}
        {etape === 'buzz' && (
          <>
            <Button
              variant="accent"
              size="lg"
              onClick={() => agir({ type: 'blind', action: { type: 'bonne' } })}
            >
              {place.exemple ? tb('bonneExemple') : tb('bonne', { equipe: nom(resultat.buzz) })}
            </Button>
            <Button size="lg" onClick={() => agir({ type: 'blind', action: { type: 'mauvaise' } })}>
              {tb('mauvaise')}
            </Button>
          </>
        )}
        {etape === 'karaoke' && (
          <Button
            variant="accent"
            size="lg"
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'blind', action: { type: 'couper' } })}
          >
            {tb('couper')}
          </Button>
        )}
        {etape === 'pause' && permises.includes('relancer') && (
          <Button
            variant="accent"
            size="lg"
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'blind', action: { type: 'relancer' } })}
          >
            {tb('relancer')}
          </Button>
        )}
        {(etape === 'ecoute' || etape === 'pause') && (
          <Button
            variant="ghost"
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'blind', action: { type: 'reveler' } })}
          >
            {tb('reveler')}
          </Button>
        )}
        {/* Personne n'a trouvé (2026-11-29) : la salle peut chanter quand même, sans aucun point. */}
        {permises.includes('chanter') && (
          <Button
            variant="ghost"
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'blind', action: { type: 'chanter' } })}
            data-testid="blind-chanter"
          >
            {etape === 'revele' ? tb('chanter') : tb('revelerEtChanter')}
          </Button>
        )}
        {etape === 'revele' &&
          (suivant ? (
            <>
              <Button
                variant="accent"
                size="lg"
                className="tu-regie-keys__wide"
                onClick={() => agir({ type: 'suivant' })}
              >
                {bonusSuit ? tb('jouerBonus') : tb(place.exemple ? 'suivantExemple' : 'suivant')}
              </Button>
              {bonusMaintenant}
              {bonusSuit && sansBonus}
            </>
          ) : (
            <Button
              variant="accent"
              size="lg"
              className="tu-regie-keys__wide"
              onClick={() => agir({ type: 'terminer' })}
            >
              {t('terminer')}
            </Button>
          ))}
      </div>

      {etape === 'ecoute' && permises.includes('buzz') && (
        <div className="tu-regie__section">
          <p className="tu-regie__muted">{tb('secours')}</p>
          <div className="tu-cluster">
            {equipes
              .filter((e) => peutBuzzer(etatBlind, e.numero))
              .map((e) => (
                <Button
                  key={e.id}
                  variant="ghost"
                  onClick={() =>
                    agir({ type: 'blind', action: { type: 'buzz', equipe: e.numero } })
                  }
                >
                  {tb('buzzerPour', { equipe: e.nom })}
                </Button>
              ))}
          </div>
        </div>
      )}
    </section>
  );
}

/** Au-delà, les réponses attendues d'un thème se replient. */
const ATTENDUES_OUVERTES_MAX = 20;

/**
 * Surenchère en mode téléphones (2026-11-08), un thème : « Lancer le chrono », puis les mots de
 * chaque équipe en étiquettes, à toucher pour rayer un mot hors sujet (rayé pendant le chrono, il
 * ne paraîtra jamais à l'écran), « Valider le classement » (confirmé), et le podium du thème.
 */
function PanneauMots({
  etat,
  passage,
  theme,
  sujet,
  chronoS,
  decalageMs,
  agir,
  refuser,
}: {
  etat: EtatSalle;
  passage: PassageSalle;
  theme: string;
  sujet: string;
  chronoS: number;
  decalageMs: number;
  agir: Agir;
  refuser: (motId: string, refuse: boolean) => void;
}) {
  const t = useTranslations('regie.pilotage');
  const ts = useTranslations('regie.pilotage.surenchereMots');
  const { etape, chrono_depart_ms: depart, chrono_duree_s: duree } = etat.pilotage;
  const maintenant = useMaintenant(etape === 'chrono') + decalageMs;
  const fini = depart !== null && maintenant >= depart + (duree ?? chronoS) * 1000;
  const classement = classementDuTheme(passage);
  const mots = passage.mots ?? {};
  // Les réponses attendues du thème (2026-12-04) : une aide pour rayer, jamais un juge.
  const attendues = attenduesDuTheme(passage.secret, etat.evenement.langues);
  const explication = explicationDe(passage.secret, etat.evenement.langues)[0]?.texte ?? null;

  return (
    <section className="tu-regie__section" aria-label={t('surenchere')} data-testid="panneau-mots">
      <div className="tu-regie-secret">
        <p className="tu-regie__muted">{theme}</p>
        <p className="tu-regie-item__title">{sujet}</p>
        {attendues.length > 0 && (
          // Une longue liste (les pays d'un continent) se replie : elle chasserait les touches.
          <details
            className="tu-regie__muted"
            data-testid="regie-attendues"
            open={attendues.length <= ATTENDUES_OUVERTES_MAX}
          >
            <summary>
              <strong>{ts('attendues')}</strong> ({attendues.length})
            </summary>
            {attendues.map((a) => a.libelle).join(' · ')}
          </details>
        )}
        {explication && (
          <p className="tu-regie__muted">
            <strong>{ts('explication')}</strong> {explication}
          </p>
        )}
      </div>
      {attendues.length > 0 && etape === 'chrono' && (
        <p className="tu-regie__muted">{ts('aideCouleurs')}</p>
      )}
      {etape === 'sujet' && (
        <Button variant="accent" size="lg" onClick={() => agir({ type: 'adjuger' })}>
          {ts('lancer', { secondes: chronoS })}
        </Button>
      )}
      {etape === 'chrono' && (
        <>
          {!fini && (
            <Chrono
              departMs={depart}
              dureeS={duree ?? chronoS}
              decalageMs={decalageMs}
              className="tu-regie-timer"
            />
          )}
          <p className="tu-regie__muted">
            {fini ? ts('aide') : `${ts('finDuChrono')} ${ts('aide')}`}
          </p>
        </>
      )}
      <ul className="tu-regie-list" data-testid="regie-mots">
        {equipesEnJeu(etat).map((e) => {
          const leurs = mots[String(e.numero)];
          const rang = classement?.rangs[e.numero];
          const liste = leurs?.liste ?? [];
          const avis = avisDesMots(
            liste.map((m) => m.mot),
            attendues,
            new Set(liste.filter((m) => m.refuse).map((m) => m.mot)),
          );
          return (
            <li key={e.id} className="tu-regie-item tu-regie-item--mots">
              <span className={cx('tu-team tu-team--badge', teamModifier(e.numero))}>{e.nom}</span>
              <span className="tu-regie-item__meta" data-testid={`regie-compte-${e.numero}`}>
                {[
                  ts('mots', { n: leurs?.valides ?? 0 }),
                  ...(classement
                    ? [ts('place', { rang: rang ?? 0 }), `+${classement.points[e.numero] ?? 0}`]
                    : []),
                ].join(' · ')}
              </span>
              {liste.length > 0 && (
                <ul className="tu-regie-chips">
                  {liste.map((m, i) => {
                    const a = avis[i];
                    const reponse = a && a.avis !== 'a-juger' ? attendues[a.reponse] : undefined;
                    return (
                      <li key={m.id}>
                        <button
                          type="button"
                          className={cx(
                            'tu-regie-chip',
                            m.refuse && 'tu-regie-chip--raye',
                            !m.refuse && a?.avis === 'reconnu' && 'tu-regie-chip--reconnu',
                            !m.refuse && a?.avis === 'doublon' && 'tu-regie-chip--doublon',
                          )}
                          aria-pressed={m.refuse}
                          aria-label={ts(m.refuse ? 'retablir' : 'rayer', { mot: m.mot })}
                          title={
                            a?.avis === 'doublon'
                              ? ts('doublon', {
                                  premier: a.premier,
                                  reponse: reponse?.libelle ?? '',
                                })
                              : reponse?.libelle
                          }
                          data-avis={m.refuse ? 'raye' : (a?.avis ?? 'a-juger')}
                          disabled={etape !== 'chrono'}
                          onClick={() => refuser(m.id, !m.refuse)}
                        >
                          {m.mot}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {etape === 'chrono' && (
        <BoutonConfirme
          variant={fini ? 'accent' : 'ghost'}
          confirmation={t('confirmer', { action: ts('classer') })}
          onConfirm={() => agir({ type: 'classer' })}
        >
          {ts('classer')}
        </BoutonConfirme>
      )}
      {etape === 'podium' && (
        <div className="tu-regie-keys">
          <ToucheExplicationTheme etat={etat} passage={passage} agir={agir} />
          <Button variant="accent" size="lg" onClick={() => agir({ type: 'retour' })}>
            {t('retour')}
          </Button>
        </div>
      )}
    </section>
  );
}

function PanneauQuiz({
  etat,
  manche,
  decalageMs,
  agir,
  debloquer,
}: PanneauProps & { debloquer: (passageId: string, equipeId: string) => void }) {
  const t = useTranslations('regie.pilotage');
  const tq = useTranslations('regie.pilotage.quiz');
  const [saisie, setSaisie] = useState<Record<number, string>>({});
  const etape = etat.pilotage.etape as EtapeQuiz;
  const passage = passageCourant(etat);
  const telephone = manche.options['mode'] === 'telephone';
  const jetons = manche.options['mode'] === 'jetons';
  // Variante « 10 par question » (2026-12-05) : les jetons bien placés, pas ceux qui restent.
  const parQuestion = jetons && jetonsParQuestion(manche);
  // Le statut « figée » suit le chrono : la liste se redessine chaque seconde de la question.
  const maintenant = useMaintenant(jetons && etape === 'question');
  const langue = etat.evenement.langues[0] ?? 'fr';
  const reste = manche.passages.some((x) => x.id !== passage?.id && x.statut !== 'termine');
  // Les mêmes entrées que `calculerEtape` : réponses déjà affichées, chrono lancé ou non.
  const permises = actionsQuiz({
    etape,
    resteDesQuestions: reste,
    propositions: etat.pilotage.indices,
    chronoLance: etat.pilotage.chrono_depart_ms !== null,
    explication: aUneExplication(passage?.secret ?? null, etat.evenement.langues),
  });
  // L'explication, pour l'animateur dès la question (2026-12-04) ; à l'écran sur sa touche.
  const explication = explicationDe(passage?.secret ?? null, [langue])[0]?.texte ?? null;
  const expliquee = explicationMontreeQuiz(etape, etat.pilotage.indices);

  const question = passage?.public[langue];
  const propositions = Array.isArray(question?.['propositions'])
    ? (question['propositions'] as string[])
    : [];
  const bonne = passage?.secret?.[langue]?.['bonne'];

  // Survivants : comptés par la base en mode téléphone, saisis par l'animateur en mode croix.
  // En mode jetons, les jetons restants, comptés par la base, en tiennent lieu.
  const survivants: Record<number, number> =
    survivantsComptes(etat, manche) ??
    Object.fromEntries(
      etat.equipes.map((e) => [
        e.numero,
        telephone || jetons ? 0 : Math.max(0, Math.trunc(Number(saisie[e.numero] ?? '0')) || 0),
      ]),
    );

  const mises =
    jetons && passage
      ? misesDesEquipes(etat, manche, passage, ecouleMs(etat, decalageMs, maintenant))
      : [];
  // « Révéler » attend toutes les mises ; « Révéler quand même » coûte leurs jetons non posés
  // aux équipes en retard.
  const attendLesMises = jetons && etape === 'question' && !revelationPrete(mises);

  const touche = (
    action: 'afficher' | 'proposition' | 'lancer' | 'reveler' | 'expliquer' | 'suivante' | 'fin',
    libelle: string,
  ) => (
    <Button
      key={action}
      {...(action === 'expliquer' ? { variant: 'accent' as const } : {})}
      disabled={!permises.includes(action) || (action === 'reveler' && attendLesMises)}
      onClick={() => agir({ type: 'quiz', action })}
    >
      {libelle}
    </Button>
  );

  if (etape === 'survivants' || etape === 'resultat') {
    const fini = etape === 'resultat';
    // Validés, les survivants sont ceux gardés dans la manche : la saisie à la croix, elle, ne
    // survit pas à un rechargement de la régie (elle affichait alors 0 partout).
    const valides = manche.options['survivants'];
    const affiches = (numero: number): number =>
      fini && valides && typeof valides === 'object'
        ? Number((valides as Record<string, unknown>)[String(numero)] ?? 0) || 0
        : (survivants[numero] ?? 0);
    return (
      <section className="tu-regie__section" aria-label={tq('titre')}>
        <p className="tu-regie-item__title">
          {tq(
            parQuestion
              ? 'survivantsJetonsPlaces'
              : jetons
                ? 'survivantsJetons'
                : telephone
                  ? 'survivantsTelephone'
                  : 'survivantsCroix',
          )}
        </p>
        <ul className="tu-regie-list">
          {etat.equipes.map((e) => (
            <li key={e.id} className="tu-regie-item">
              <span className={cx('tu-team tu-team--badge', teamModifier(e.numero))}>{e.nom}</span>
              {telephone || jetons || fini ? (
                <span className="tu-regie-item__title" data-testid={`survivants-${e.numero}`}>
                  {parQuestion
                    ? tq('jetonsMoyenne', {
                        n: affiches(e.numero),
                        moyenne: moyenneDe(manche, affiches(e.numero)),
                      })
                    : tq(jetons ? 'jetons' : 'survivants', { n: affiches(e.numero) })}
                </span>
              ) : (
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={150}
                  className="tu-field__control tu-regie-survivants"
                  aria-label={tq('survivantsDe', { equipe: e.nom })}
                  value={saisie[e.numero] ?? '0'}
                  onChange={(ev) => setSaisie((s) => ({ ...s, [e.numero]: ev.target.value }))}
                />
              )}
            </li>
          ))}
        </ul>
        {!fini && (
          <BoutonConfirme
            size="lg"
            confirmation={t('confirmer', { action: tq(jetons ? 'validerJetons' : 'valider') })}
            onConfirm={() => agir({ type: 'survivants', survivants })}
          >
            {tq(jetons ? 'validerJetons' : 'valider')}
          </BoutonConfirme>
        )}
        {fini && (
          <Button variant="accent" size="lg" onClick={() => agir({ type: 'terminer' })}>
            {t('terminer')}
          </Button>
        )}
      </section>
    );
  }

  if (!passage) return null;
  const place = placeDeLaQuestion(manche, passage);

  return (
    <section className="tu-regie__section" aria-label={tq('titre')}>
      <p className="tu-regie__muted">
        {place.exemple ? t('exemple') : tq('numero', { n: place.n, total: place.total })}
        {' · '}
        {tq(
          parQuestion
            ? 'modeJetonsQuestion'
            : jetons
              ? 'modeJetons'
              : telephone
                ? 'modeTelephone'
                : 'modeCroix',
        )}
      </p>
      <div className="tu-regie-secret">
        <p className="tu-regie-item__title">
          {typeof question?.['question'] === 'string' ? question['question'] : '—'}
        </p>
        <ol className="tu-regie-quiz">
          {propositions.map((texte, i) => (
            <li
              key={LETTRES[i]}
              className={cx('tu-regie-quiz__choix', i === bonne && 'tu-regie-quiz__choix--bonne')}
            >
              <span className="tu-regie-quiz__lettre">{LETTRES[i]}</span>
              <span>{texte}</span>
              {i === bonne && <span className="tu-regie-quiz__bonne">{tq('bonne')}</span>}
            </li>
          ))}
        </ol>
        {explication && (
          <p className="tu-regie__muted" data-testid="regie-explication">
            <strong>{tq(expliquee ? 'explicationALEcran' : 'explication')}</strong> {explication}
          </p>
        )}
      </div>
      {etape === 'question' && (
        <Chrono
          departMs={etat.pilotage.chrono_depart_ms}
          dureeS={etat.pilotage.chrono_duree_s ?? CHRONO_QUESTION_S}
          decalageMs={decalageMs}
          className="tu-regie-timer"
        />
      )}
      {telephone && etape !== 'pret' && (
        <p className="tu-regie__muted" role="status" data-testid="regie-reponses">
          {tq('reponses', { n: passage.reponses ?? 0 })}
        </p>
      )}
      {jetons && (etape === 'question' || etape === 'reponse') && (
        <ul
          className="tu-regie-list tu-regie-mises"
          aria-label={tq('mises')}
          data-testid="regie-mises"
        >
          {mises.map((m) => (
            <li
              key={m.equipe.id}
              className="tu-regie-item tu-regie-item--mise"
              data-testid={`regie-mise-${m.equipe.numero}`}
              data-statut={m.statut}
            >
              <span
                className={cx('tu-team tu-team--badge', teamModifier(m.equipe.numero))}
                title={m.equipe.nom}
              >
                {m.equipe.nom}
              </span>
              <span className="tu-regie-mise">
                {LETTRES.map((lettre, i) => (
                  <span
                    key={lettre}
                    className={cx(
                      'tu-regie-mise__case',
                      etape === 'reponse' && i === bonne && 'tu-regie-mise__case--bonne',
                    )}
                  >
                    <span className="tu-regie-quiz__lettre">{lettre}</span> {m.repartition[i]}
                  </span>
                ))}
              </span>
              <span className={cx('tu-regie-mise__statut', `tu-regie-mise__statut--${m.statut}`)}>
                {etape === 'reponse'
                  ? parQuestion
                    ? tq('bienPlaces', {
                        n: typeof bonne === 'number' ? (m.repartition[bonne] ?? 0) : 0,
                      })
                    : tq('jetonsRestants', { n: m.dispo })
                  : tq(`statutMise.${m.statut}`, { n: resteAPoser(m) })}
              </span>
              {etape === 'question' && m.statut === 'figee' && (
                <Button variant="ghost" onClick={() => debloquer(passage.id, m.equipe.id)}>
                  {tq('debloquer')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {attendLesMises && (
        <p className="tu-regie__muted" role="status" data-testid="regie-mises-attendues">
          {tq('revelerAttend')}{' '}
          {tq('enAttente', {
            equipes: mises
              .filter((m) => m.statut !== 'validee' && m.statut !== 'sans_jetons')
              .map((m) => m.equipe.nom)
              .join(', '),
          })}
        </p>
      )}
      <div className="tu-regie-keys">
        {touche('afficher', tq('afficher'))}
        {/* La question seule, puis A, B, C, D une à une, puis le chrono (2026-10-18). */}
        {permises.includes('proposition') &&
          touche(
            'proposition',
            tq('proposition', { lettre: LETTRES[etat.pilotage.indices] ?? 'A' }),
          )}
        {/* Une touche dit ce qu'elle ouvre et ce qu'elle donne (lot B, 2026-12-15). */}
        {permises.includes('lancer') &&
          touche('lancer', tq('lancer', { secondes: chronoQuiz(manche) }))}
        {touche('reveler', tq('reveler'))}
        {attendLesMises && permises.includes('reveler') && (
          <BoutonConfirme
            variant="ghost"
            confirmation={t('confirmer', { action: tq('revelerQuandMeme') })}
            onConfirm={() => agir({ type: 'quiz', action: 'reveler' })}
          >
            {tq('revelerQuandMeme')}
          </BoutonConfirme>
        )}
        {permises.includes('expliquer') && touche('expliquer', tq('expliquer'))}
        {permises.includes('suivante') &&
          touche('suivante', tq(place.exemple ? 'suivanteExemple' : 'suivante'))}
        {permises.includes('fin') &&
          !reste &&
          touche('fin', tq(telephone || jetons ? 'finPoints' : 'finSurvivants'))}
        {permises.includes('fin') && reste && !place.exemple && (
          // Avant la dernière question : les questions restantes ne seront pas jouées.
          <BoutonConfirme
            variant="ghost"
            confirmation={t('confirmer', { action: tq('terminerIci') })}
            onConfirm={() => agir({ type: 'quiz', action: 'fin' })}
          >
            {tq('terminerIci')}
          </BoutonConfirme>
        )}
        <BoutonConfirme
          variant="ghost"
          disabled={!permises.includes('annuler')}
          confirmation={t('confirmer', { action: tq('annuler') })}
          onConfirm={() => agir({ type: 'quiz', action: 'annuler' })}
        >
          {tq('annuler')}
        </BoutonConfirme>
      </div>
    </section>
  );
}

function PanneauMime({ etat, manche, decalageMs, agir }: PanneauProps) {
  const t = useTranslations('regie.pilotage');
  const tm = useTranslations('regie.pilotage.mime');
  const [motOuvert, setMotOuvert] = useState(false);
  const passage = passageCourant(etat);
  const equipe = equipeDe(etat, passage?.equipe_id ?? null);
  const etape = etat.pilotage.etape as EtapeMime;
  if (!passage) return null;
  if (!equipe) return <PassageSansEquipe agir={agir} />;

  const permises = actionsMime(etape);
  const mots = texteParLangue(passage.secret, 'mot', etat.evenement.langues);
  const fini = etape === 'trouve' || etape === 'rate';
  const suivant = passageSuivant(manche);
  const equipeSuivante = equipeDe(
    etat,
    manche.passages.find((x) => x.id === suivant?.id)?.equipe_id ?? null,
  );

  return (
    <section className="tu-regie__section" aria-label={tm('titre')}>
      <p className={cx('tu-team tu-team--badge tu-team--lg', teamModifier(equipe.numero))}>
        {equipe.nom}
      </p>

      {etape === 'secret' && (
        // Ce que voit la salle se déduit de l'étape partagée : fermer le mot ici (« motOuvert »)
        // ne le retire que de ce poste (audit du 2026-11-26).
        <p className="tu-regie__alert" role="status" data-testid="mot-visible-salle">
          {tm('visible')}
        </p>
      )}

      {motOuvert && (
        // Le mot, pour J1 seul : il vient le lire sur l'écran de régie (spec v3, jeu 04).
        <button
          type="button"
          className="tu-regie-mot"
          onClick={() => setMotOuvert(false)}
          data-testid="regie-mot"
        >
          <span className="tu-regie__muted">{tm('pourJ1')}</span>
          {mots.map(({ langue, texte }) => (
            <span key={langue} lang={langue} className="tu-regie-mot__texte">
              {texte}
            </span>
          ))}
          <span className="tu-regie__muted">{tm('fermer')}</span>
        </button>
      )}

      {(etape === 'lance' || fini) && (
        <div className="tu-regie-secret">
          <p className="tu-regie__muted">{tm('mot')}</p>
          <p className="tu-regie-item__title">{mots[0]?.texte ?? '—'}</p>
        </div>
      )}

      <Chrono
        departMs={etat.pilotage.chrono_depart_ms}
        dureeS={chronoMime(manche)}
        decalageMs={decalageMs}
        className="tu-regie-timer"
        {...(etape === 'lance'
          ? {}
          : {
              arret:
                typeof passage.resultat['ecoule_ms'] === 'number'
                  ? passage.resultat['ecoule_ms']
                  : 0,
            })}
      />

      <div className="tu-regie-keys">
        {etape === 'pret' && (
          <Button
            className="tu-regie-keys__wide"
            onClick={() => {
              setMotOuvert(true);
              agir({ type: 'mime', action: 'montrer' });
            }}
          >
            {tm('montrer')}
          </Button>
        )}
        {etape === 'secret' && (
          <>
            <Button variant="ghost" onClick={() => setMotOuvert(true)}>
              {tm('revoir')}
            </Button>
            <Button
              onClick={() => {
                setMotOuvert(false);
                agir({ type: 'mime', action: 'lancer' });
              }}
            >
              {tm('lancer')}
            </Button>
          </>
        )}
        <BoutonConfirme
          disabled={!permises.includes('trouve')}
          confirmation={t('confirmer', { action: tm('trouve') })}
          onConfirm={() => agir({ type: 'mime', action: 'trouve' })}
        >
          {tm('trouve')}
        </BoutonConfirme>
        <BoutonConfirme
          variant="ghost"
          disabled={!permises.includes('rate')}
          confirmation={t('confirmer', { action: tm('rate') })}
          onConfirm={() => agir({ type: 'mime', action: 'rate' })}
        >
          {tm('rate')}
        </BoutonConfirme>
        {fini && suivant && (
          <Button
            variant="accent"
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'suivant' })}
          >
            {t('suivant', { equipe: equipeSuivante?.nom ?? t('sansEquipe.titre') })}
          </Button>
        )}
        {fini && (
          <Button
            variant={suivant ? 'ghost' : 'accent'}
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'terminer' })}
          >
            {t('terminer')}
          </Button>
        )}
      </div>
      <MembresEquipe equipe={equipe} />
    </section>
  );
}

/**
 * Ciné-mime (2026-11-20) : la scène passe muette à l'écran pour le groupe 1, la chaîne de mimes
 * court sous un seul chrono, la régie tranche, puis la scène rejoue avec le son. Le titre du film
 * est pour l'animateur seul, à toutes les étapes.
 */
function PanneauCinemime({ etat, manche, decalageMs, agir }: PanneauProps) {
  const t = useTranslations('regie.pilotage');
  const tc = useTranslations('regie.pilotage.cinemime');
  const [regroupement, setRegroupement] = useState<'non' | 'enCours' | 'rate'>('non');
  const passage = passageCourant(etat);
  const equipe = equipeDe(etat, passage?.equipe_id ?? null);
  const etape = etat.pilotage.etape as EtapeCinemime;
  if (!passage) return null;
  if (!equipe) return <PassageSansEquipe agir={agir} />;

  const extrait = extraitDe(passage.extrait);
  const permises = actionsCinemime(etape);
  const films = texteParLangue(passage.secret, 'film', etat.evenement.langues);
  const fini = etape === 'trouve' || etape === 'rate' || etape === 'revue';
  // Le chrono court pendant la scène muette, puis pendant la chaîne ; ensuite, le temps de la
  // chaîne reste affiché (la revue ne le relance pas à la régie).
  const enCours = etape === 'extrait' || etape === 'lance';
  const suivant = passageSuivant(manche);
  const equipeSuivante = equipeDe(
    etat,
    manche.passages.find((x) => x.id === suivant?.id)?.equipe_id ?? null,
  );
  const sansVideo = !extrait && !fini;
  const groupes = groupesDuCinemime(manche)?.[equipe.id] ?? null;
  const refaire = async () => {
    setRegroupement('enCours');
    const nouveaux = await tirerGroupesCinemime(etat.evenement.id, manche, passage.id, false);
    setRegroupement(nouveaux ? 'non' : 'rate');
    if (nouveaux) agir({ type: 'groupesCinemime', groupes: nouveaux });
  };

  return (
    <section className="tu-regie__section" aria-label={tc('titre')}>
      <p className={cx('tu-team tu-team--badge tu-team--lg', teamModifier(equipe.numero))}>
        {equipe.nom}
      </p>

      <div className="tu-regie-secret" data-testid="regie-film">
        <p className="tu-regie__muted">{tc('film')}</p>
        {films.map(({ langue, texte }) => (
          <p key={langue} lang={langue} className="tu-regie-item__title">
            {texte}
          </p>
        ))}
      </div>
      {etape === 'pret' && <p className="tu-regie__muted">{tc('consigne')}</p>}
      {/* Les groupes tirés au lancement (2026-12-15) : ceux que l'écran montre à la salle. */}
      {groupes ? (
        <ol className="tu-regie-list" data-testid="regie-groupes">
          {groupes.map((groupe, i) => (
            <li key={i} className="tu-regie-item">
              <div className="tu-regie-item__main">
                <p className="tu-regie-item__title">
                  {tc('groupe', { numero: i + 1, total: groupes.length })} ·{' '}
                  {tc(`role.${roleDuGroupe(i, groupes.length)}`)}
                </p>
                <p className="tu-regie-item__meta">{groupe.map((m) => m.prenom).join(', ')}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="tu-regie__muted">{tc('sansGroupes')}</p>
      )}
      {etape === 'pret' && (
        <Button
          variant="ghost"
          className="tu-regie-keys__wide"
          disabled={regroupement === 'enCours'}
          onClick={() => void refaire()}
        >
          {groupes ? tc('refaireGroupes') : tc('formerGroupes')}
        </Button>
      )}
      {regroupement === 'rate' && (
        <p className="tu-regie__alert" role="alert">
          {t('cinemime.groupesRates')}
        </p>
      )}
      {sansVideo && (
        <p className="tu-regie__alert" role="alert">
          {tc('sansVideo')}
        </p>
      )}

      <Chrono
        departMs={etat.pilotage.chrono_depart_ms}
        dureeS={
          etape === 'extrait' && extrait ? chronoExtraitS(extrait.dureeMs) : chronoCinemime(manche)
        }
        decalageMs={decalageMs}
        className="tu-regie-timer"
        {...(enCours
          ? {}
          : {
              arret:
                typeof passage.resultat['ecoule_ms'] === 'number'
                  ? passage.resultat['ecoule_ms']
                  : 0,
            })}
      />

      <div className="tu-regie-keys">
        {etape === 'pret' && (
          <Button
            className="tu-regie-keys__wide"
            disabled={!extrait}
            onClick={() => agir({ type: 'cinemime', action: 'montrer' })}
          >
            {tc('montrer')}
          </Button>
        )}
        {etape === 'extrait' && (
          <>
            <Button variant="ghost" onClick={() => agir({ type: 'cinemime', action: 'revoir' })}>
              {tc('revoir')}
            </Button>
            <Button onClick={() => agir({ type: 'cinemime', action: 'lancer' })}>
              {tc('lancer')}
            </Button>
          </>
        )}
        {!fini && (
          <>
            <BoutonConfirme
              disabled={!permises.includes('trouve')}
              confirmation={t('confirmer', { action: tc('trouve') })}
              onConfirm={() => agir({ type: 'cinemime', action: 'trouve' })}
            >
              {tc('trouve')}
            </BoutonConfirme>
            <BoutonConfirme
              variant="ghost"
              disabled={!permises.includes('rate')}
              confirmation={t('confirmer', { action: tc('rate') })}
              onConfirm={() => agir({ type: 'cinemime', action: 'rate' })}
            >
              {tc('rate')}
            </BoutonConfirme>
          </>
        )}
        {fini && extrait && (
          <Button
            className="tu-regie-keys__wide"
            variant={etape === 'revue' ? 'ghost' : 'primary'}
            onClick={() => agir({ type: 'cinemime', action: 'rejouer' })}
          >
            {tc('rejouer')}
          </Button>
        )}
        {fini && suivant && (
          <Button
            variant="accent"
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'suivant' })}
          >
            {t('suivant', { equipe: equipeSuivante?.nom ?? t('sansEquipe.titre') })}
          </Button>
        )}
        {fini && (
          <Button
            variant={suivant ? 'ghost' : 'accent'}
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'terminer' })}
          >
            {t('terminer')}
          </Button>
        )}
      </div>
      <MembresEquipe equipe={equipe} />
    </section>
  );
}

function PanneauPhoto({ etat, manche, agir }: PanneauProps) {
  const t = useTranslations('regie.pilotage');
  const tp = useTranslations('regie.pilotage.photo');
  const passage = passageCourant(etat);
  const urls = usePhotosSignees((passage?.photos ?? []).map((ph) => ph.chemin));
  if (!passage) return null;

  const etape = etat.pilotage.etape as EtapePhoto;
  const langue = etat.evenement.langues[0] ?? 'fr';
  const theme = texteParLangue(passage.public, 'theme', [langue])[0]?.texte ?? '—';
  // Chaque photo avec son équipe : l'animateur choisit la photo, pas un nom (lot B, 2026-12-15).
  const envoyeuses = (passage.photos ?? []).flatMap((ph) => {
    const equipe = equipeDe(etat, ph.equipe_id);
    return equipe ? [{ equipe, chemin: ph.chemin }] : [];
  });
  const gagnante = etat.equipes.find((e) => e.numero === passage.resultat['equipe_gagnante']);
  const fini = etape === 'gagnante' || etape === 'aucune';
  const suivant = passageSuivant(manche);

  return (
    <section className="tu-regie__section" aria-label={tp('titre')}>
      <p className="tu-regie__muted">
        {tp('theme', { n: passage.ordre, total: manche.passages.length })}
      </p>
      <p className="tu-regie-item__title">{theme}</p>
      <p className="tu-regie__muted">{tp('envois', { n: envoyeuses.length })}</p>

      {etape === 'theme' && (
        <fieldset className="tu-regie__choices">
          <legend className="tu-field__label">{tp('designer')}</legend>
          <ul className="tu-regie-photos" data-testid="regie-photos">
            {envoyeuses.map(({ equipe: e, chemin }) => (
              <li key={e.id} className="tu-regie-photo">
                {urls[chemin] ? (
                  // Miniature d'une URL signée (session de l'animateur), comme au suivi des photos.
                  <img className="tu-regie-photo__image" src={urls[chemin]} alt="" />
                ) : (
                  <span className="tu-regie-photo__image tu-regie-photo__image--vide" />
                )}
                <BoutonConfirme
                  variant="ghost"
                  confirmation={t('confirmer', { action: tp('gagnante', { equipe: e.nom }) })}
                  onConfirm={() =>
                    agir({ type: 'photo', action: { type: 'gagnante', equipe: e.numero } })
                  }
                >
                  {e.nom}
                </BoutonConfirme>
              </li>
            ))}
          </ul>
          <BoutonConfirme
            variant="ghost"
            confirmation={t('confirmer', { action: tp('aucune') })}
            onConfirm={() => agir({ type: 'photo', action: { type: 'aucune' } })}
          >
            {tp('aucune')}
          </BoutonConfirme>
        </fieldset>
      )}

      {fini && (
        <p className="tu-regie-item__title" role="status">
          {gagnante ? tp('gagnante', { equipe: gagnante.nom }) : tp('sansGagnante')}
        </p>
      )}

      <div className="tu-regie-keys">
        {fini && suivant && (
          <Button
            variant="accent"
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'suivant' })}
          >
            {tp('suivant')}
          </Button>
        )}
        {fini && (
          <Button
            variant={suivant ? 'ghost' : 'accent'}
            className="tu-regie-keys__wide"
            onClick={() => agir({ type: 'terminer' })}
          >
            {t('terminer')}
          </Button>
        )}
      </div>
    </section>
  );
}
