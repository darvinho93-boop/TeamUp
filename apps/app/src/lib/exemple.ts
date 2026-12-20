/**
 * L'exemple d'un jeu (2026-12-20) : le premier titre du blind test, ou la première question du
 * quiz, montre à la salle comment on joue, sans compter. Réglé à la préparation
 * (`manches.options.exemple`) ; les autres passages se numérotent sans lui.
 * Sans import : le téléphone s'en sert aussi.
 */

type Options = Record<string, unknown> | null | undefined;

/** La préparation a demandé un exemple pour ce jeu. */
export function exempleDemande(options: Options): boolean {
  return options?.['exemple'] === true;
}

/**
 * La place d'un passage (à partir de 1) parmi `total` : l'exemple d'abord, puis 1, 2, 3… Un jeu
 * d'un seul passage n'a pas d'exemple : il n'y aurait plus rien à jouer.
 */
export function placeSansExemple(
  options: Options,
  ordre: number,
  total: number,
): { exemple: boolean; n: number; total: number } {
  if (!exempleDemande(options) || total <= 1) return { exemple: false, n: ordre, total };
  return { exemple: ordre === 1, n: ordre - 1, total: total - 1 };
}
