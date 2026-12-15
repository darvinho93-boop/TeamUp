/**
 * À quel rythme un téléphone suit la partie. D'habitude, tous sont en direct : le signal de la
 * régie, et une relecture toutes les 4 s en secours. Une soirée servie par un petit PC peut ne
 * garder en direct que les capitaines (2026-12-01, `TU_CAPITAINES_EN_DIRECT`) : ce sont les seuls
 * téléphones qui jouent, et chaque téléphone en direct coûte une relecture à chaque touche de régie.
 */

import type { EtatJoueur } from './partie';

/** Rythme de relecture de secours : 150 joueurs donnent environ 40 requêtes par seconde. */
export const INTERVALLE_MS = 4000;

/**
 * Hors direct, une relecture toutes les 15 à 20 s. Le délai est tiré à chaque fois, pour que les
 * téléphones ne relisent pas tous ensemble. Il reste loin des 30 s sans nouvelles au-delà
 * desquelles la Salle et l'écran disent un téléphone déconnecté.
 */
export const PERIODE_MIN_MS = 15_000;
export const PERIODE_MAX_MS = 20_000;

/**
 * Au signal, 150 téléphones relisent en même temps : chacun attend un instant tiré au hasard, pour
 * étaler la rafale sans retarder la question de façon perceptible. Quand seuls les capitaines sont
 * en direct, ils sont huit au plus : ils relisent aussitôt, et leur buzzer s'ouvre plus tôt.
 */
export const ETALEMENT_MS = 250;
export function etalementMs(capitainesEnDirect: boolean): number {
  return capitainesEnDirect ? 0 : ETALEMENT_MS;
}

interface EtatDuRythme {
  evenement: Pick<EtatJoueur['evenement'], 'capitaines_en_direct'>;
  manche?: Pick<NonNullable<EtatJoueur['manche']>, 'jeu'> | null;
}

/**
 * Seuls les capitaines sont-ils en direct, en ce moment ? Dans une soirée qui le demande, sauf
 * pendant un Blind test (2026-12-15) : tout le monde y buzze, et un téléphone qui relit toutes
 * les 15 à 20 s ne verrait la musique partir qu'après coup. Le téléphone d'un non-capitaine passe
 * en direct à sa relecture qui suit la présentation du jeu ; sur un petit PC, à une centaine de
 * téléphones, le ralentissement du 2026-12-01 revient le temps du Blind test.
 */
export function seulsLesCapitaines(etat: EtatDuRythme): boolean {
  return !!etat.evenement.capitaines_en_direct && etat.manche?.jeu !== 'blind';
}

/** Ce téléphone suit-il la partie en direct ? Un capitaine, toujours. */
export function estEnDirect(
  etat: EtatDuRythme & { joueur: Pick<EtatJoueur['joueur'], 'capitaine'> },
): boolean {
  return !seulsLesCapitaines(etat) || etat.joueur.capitaine;
}

/** L'attente avant la prochaine relecture ; `hasard` entre 0 et 1. */
export function prochaineRelectureMs(enDirect: boolean, hasard: number): number {
  return enDirect ? INTERVALLE_MS : PERIODE_MIN_MS + hasard * (PERIODE_MAX_MS - PERIODE_MIN_MS);
}
