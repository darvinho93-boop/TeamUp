/**
 * Quiz (`qcm2`). Survivants × 100 par équipe, calculé une seule fois en fin de manche.
 *
 * Une seule fonction pour les deux modes : en mode croix la régie saisit les survivants,
 * en mode téléphone l'app les compte. Même entrée, même score.
 */

import { type ScoresParEquipe, verifierEntierPositif } from './scores';

export const POINTS_PAR_SURVIVANT = 100;

/**
 * `parUnite` : 100 par survivant (ou jeton restant) ; 10 par jeton bien placé dans la variante
 * « 10 par question » des jetons (2026-12-05).
 */
export function scoreQuiz(
  survivantsParEquipe: ScoresParEquipe,
  parUnite: number = POINTS_PAR_SURVIVANT,
): ScoresParEquipe {
  const scores: ScoresParEquipe = {};
  for (const [equipe, survivants] of Object.entries(survivantsParEquipe)) {
    verifierEntierPositif(survivants, `Les survivants de l'équipe ${equipe}`);
    scores[Number(equipe)] = survivants * parUnite;
  }
  return scores;
}
