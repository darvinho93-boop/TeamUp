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

/** Ce téléphone suit-il la partie en direct ? Un capitaine, toujours. */
export function estEnDirect(etat: {
  evenement: Pick<EtatJoueur['evenement'], 'capitaines_en_direct'>;
  joueur: Pick<EtatJoueur['joueur'], 'capitaine'>;
}): boolean {
  return !etat.evenement.capitaines_en_direct || etat.joueur.capitaine;
}

/** L'attente avant la prochaine relecture ; `hasard` entre 0 et 1. */
export function prochaineRelectureMs(enDirect: boolean, hasard: number): number {
  return enDirect ? INTERVALLE_MS : PERIODE_MIN_MS + hasard * (PERIODE_MAX_MS - PERIODE_MIN_MS);
}
