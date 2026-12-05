/**
 * Pilotage du Quiz (spec v3, jeu 02). Mêmes étapes dans les trois modes :
 *
 *   pret ──afficher──▶ question ──révéler──▶ reponse ──suivante──▶ pret      (question suivante)
 *                         └──annuler──▶ pret                        └──fin──▶ survivants ──valider──▶ resultat
 *
 * `question` se déroule en trois temps (2026-10-18) : la question seule, puis les propositions
 * A, B, C et D une à une (`proposition`, une touche chacune), puis `lancer` démarre le chrono de
 * 30 s. Alors seulement on répond : en mode croix, la salle se place ; en mode téléphone, chacun
 * répond sur son écran ; en mode jetons, le capitaine de chaque équipe répartit les jetons.
 * `reponse` : la bonne réponse est révélée, les mauvaises zones (ou les mauvais téléphones) sortent.
 * `expliquer` (2026-12-04) : si la question a une explication, la régie la montre à l'écran, sans
 * changer d'étape (`propositions` passe à 5 : la question, ses quatre réponses, puis l'explication).
 * Les téléphones gardent leur verdict ; on peut aussi passer à la suite sans la montrer.
 * `annuler` : la question ne compte pas (réseau tombé en mode téléphone) ; on passe à la suivante.
 * `survivants` : en mode croix, la régie saisit les survivants par équipe, puis valide.
 * En modes téléphone et jetons, c'est l'app qui compte (les jetons restants valent des
 * survivants) : `fin` emporte ce compte et valide du même geste, sans passer par `survivants`
 * (2026-11-15 : une validation oubliée laissait le classement à zéro). Sans compte, `fin` mène à
 * `survivants`, comme à la croix.
 *
 * Le score se calcule **une seule fois**, à la validation des survivants, par `scoreQuiz` :
 * le mode n'entre pas dans le calcul, c'est ce qui rend les deux modes comparables.
 */

import { FICHES } from '../catalogue';
import { scoreQuiz } from '../quiz';
import type { ScoresParEquipe } from '../scores';
import type { Chrono } from './transition';

export type ModeQuiz = 'croix' | 'telephone' | 'jetons';
export const MODES_QUIZ: readonly ModeQuiz[] = ['croix', 'telephone', 'jetons'];

export const CHRONO_QUESTION_S = FICHES.qcm2.chronoPassageS;
/**
 * Sans repêchage (décision du 2026-09-24), quatre questions par défaut. Jusqu'à dix depuis le
 * 2026-10-18 : l'animateur en prévoit plus et termine le quiz quand il veut (`fin` après chaque
 * réponse révélée).
 */
export const QUESTIONS_QUIZ = [3, 4, 5, 6, 7, 8, 9, 10] as const;
export const QUESTIONS_QUIZ_DEFAUT = 4;

export type EtapeQuiz = 'pret' | 'question' | 'reponse' | 'survivants' | 'resultat';

/** A, B, C, D : affichées une à une avant le chrono. */
export const PROPOSITIONS_QUIZ = 4;
/** L'explication montrée après la révélation : un cran de plus que les quatre réponses. */
export const EXPLICATION_QUIZ = PROPOSITIONS_QUIZ + 1;

export type ActionQuiz =
  | { type: 'afficher' }
  | { type: 'proposition' }
  | { type: 'lancer' }
  | { type: 'reveler' }
  /** Montrer l'explication de la réponse révélée (2026-12-04). */
  | { type: 'expliquer' }
  | { type: 'annuler' }
  | { type: 'suivante' }
  /**
   * `survivants` : le compte de l'app (téléphone, jetons), qui valide du même geste ;
   * `parUnite` : les points de chacun (100 par défaut, 10 par jeton bien placé dans la variante
   * « 10 par question », 2026-12-05).
   */
  | { type: 'fin'; survivants?: ScoresParEquipe; parUnite?: number }
  | { type: 'valider'; survivants: ScoresParEquipe };

export interface EtatQuiz {
  etape: EtapeQuiz;
  /** Reste-t-il une question à jouer après celle-ci ? */
  resteDesQuestions: boolean;
  /** Propositions déjà affichées de la question en cours (0 à 4). */
  propositions?: number;
  /** Le chrono de la question est lancé : on peut répondre, puis révéler. */
  chronoLance?: boolean;
  /** La question a une explication à montrer après la révélation. */
  explication?: boolean;
}

export interface TransitionQuiz {
  etape: EtapeQuiz;
  chrono: Chrono;
  /** Propositions affichées après la transition, quand elle les change. */
  propositions?: number;
  /** Présents à la validation des survivants, qui termine la manche. */
  points?: ScoresParEquipe;
  resultat?: { survivants: ScoresParEquipe };
}

export function actionsQuiz(etat: EtatQuiz): ActionQuiz['type'][] {
  switch (etat.etape) {
    case 'pret':
      return ['afficher'];
    case 'question':
      if (etat.chronoLance) return ['reveler', 'annuler'];
      return (etat.propositions ?? 0) < PROPOSITIONS_QUIZ
        ? ['proposition', 'annuler']
        : ['lancer', 'annuler'];
    case 'reponse': {
      // Terminer avant la dernière question : les questions non jouées ne comptent pas.
      const suite: ActionQuiz['type'][] = etat.resteDesQuestions ? ['suivante', 'fin'] : ['fin'];
      const aMontrer = etat.explication && (etat.propositions ?? 0) < EXPLICATION_QUIZ;
      return aMontrer ? ['expliquer', ...suite] : suite;
    }
    case 'survivants':
      return ['valider'];
    case 'resultat':
      return [];
  }
}

function valide(survivants: ScoresParEquipe, parUnite?: number): TransitionQuiz {
  return {
    etape: 'resultat',
    chrono: 'garder',
    points: scoreQuiz(survivants, parUnite),
    resultat: { survivants: { ...survivants } },
  };
}

export function appliquerQuiz(etat: EtatQuiz, action: ActionQuiz): TransitionQuiz {
  if (!actionsQuiz(etat).includes(action.type)) {
    throw new Error(`Quiz : « ${action.type} » impossible à l'étape « ${etat.etape} ».`);
  }
  switch (action.type) {
    case 'afficher':
      // La question seule : ni proposition, ni chrono.
      return { etape: 'question', chrono: 'arreter', propositions: 0 };
    case 'proposition':
      return { etape: 'question', chrono: 'garder', propositions: (etat.propositions ?? 0) + 1 };
    case 'lancer':
      return {
        etape: 'question',
        chrono: { demarrer: CHRONO_QUESTION_S },
        propositions: PROPOSITIONS_QUIZ,
      };
    case 'reveler':
      return { etape: 'reponse', chrono: 'arreter' };
    case 'expliquer':
      return { etape: 'reponse', chrono: 'garder', propositions: EXPLICATION_QUIZ };
    case 'annuler':
      // Une question annulée n'a plus de suite si c'était la dernière : on va aux survivants.
      return {
        etape: etat.resteDesQuestions ? 'pret' : 'survivants',
        chrono: 'arreter',
        propositions: 0,
      };
    case 'suivante':
      return { etape: 'pret', chrono: 'garder', propositions: 0 };
    case 'fin':
      return action.survivants
        ? valide(action.survivants, action.parUnite)
        : { etape: 'survivants', chrono: 'garder' };
    case 'valider':
      return valide(action.survivants);
  }
}
