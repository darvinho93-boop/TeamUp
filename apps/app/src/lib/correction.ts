/** Les bornes d'une correction manuelle, les mêmes que l'action serveur (`corriger`). */
export const CORRECTION_MAX = 1000;

export interface ApercuCorrection {
  avant: number;
  apres: number;
  /** Les points ajoutés (positifs) ou retirés (négatifs) ; jamais 0. */
  ecart: number;
}

/**
 * L'effet d'une correction avant de l'enregistrer (lot B, 2026-12-15) : le total de l'équipe
 * avant et après. `null` tant que la saisie n'est pas un entier non nul entre −1 000 et 1 000 :
 * l'action serveur la refuserait.
 */
export function apercuCorrection(avant: number, saisie: string): ApercuCorrection | null {
  const texte = saisie.trim().replace('−', '-');
  if (!/^[+-]?\d+$/.test(texte)) return null;
  const ecart = Number(texte);
  if (ecart === 0 || Math.abs(ecart) > CORRECTION_MAX) return null;
  return { avant, apres: avant + ecart, ecart };
}
