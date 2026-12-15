/**
 * Le classement qui monte (2026-11-19, audit « jeu télé ») : l'écran part des totaux d'avant le
 * dernier jeu, fait pousser les barres jusqu'aux totaux d'aujourd'hui, puis range les équipes à
 * leur nouvelle place. Le dernier jeu est celui de la ligne de score la plus récente ; une
 * correction faite hors jeu (sans manche) reste dans « avant ».
 */

/** Une ligne du journal des scores, telle que l'écran la lit. */
export interface LigneScore {
  equipe_id: string;
  manche_id: string | null;
  points: number;
  cree_le: string;
}

interface EquipeClassee {
  id: string;
  numero: number;
  points: number;
}

/** La pousse des barres, puis le moment où les équipes changent de place (`--tu-dur-classement`). */
export const POUSSE_CLASSEMENT_MS = 1300;
export const DEPART_POUSSE_MS = 300;
export const CHANGEMENT_DE_PLACE_MS = DEPART_POUSSE_MS + POUSSE_CLASSEMENT_MS;

/**
 * Les points de chaque équipe au dernier jeu (0 pour une équipe qui n'y a rien marqué), et la
 * manche de ce jeu ; `null` sans jeu dans le journal. L'écran les affiche à côté des totaux,
 * même une fois l'animation finie (lot B, 2026-12-15).
 */
export function gainsDuDernierJeu(
  lignes: readonly LigneScore[],
  equipes: readonly EquipeClassee[],
): { manche: string; gains: Map<string, number> } | null {
  let derniere: LigneScore | null = null;
  for (const l of lignes) {
    if (l.manche_id !== null && (!derniere || l.cree_le > derniere.cree_le)) derniere = l;
  }
  if (!derniere?.manche_id) return null;
  const gains = new Map(equipes.map((e) => [e.id, 0]));
  for (const l of lignes) {
    if (l.manche_id === derniere.manche_id && gains.has(l.equipe_id))
      gains.set(l.equipe_id, (gains.get(l.equipe_id) ?? 0) + l.points);
  }
  return { manche: derniere.manche_id, gains };
}

/** Le total de chaque équipe avant le dernier jeu ; sans jeu dans le journal, tout part de 0. */
export function totauxAvant(
  lignes: readonly LigneScore[],
  equipes: readonly EquipeClassee[],
): Map<string, number> {
  const dernier = gainsDuDernierJeu(lignes, equipes);
  return new Map(
    equipes.map((e) => [e.id, dernier ? e.points - (dernier.gains.get(e.id) ?? 0) : 0]),
  );
}

/**
 * Les équipes à égalité en tête, par numéro : au moins deux, et des points marqués (à zéro
 * partout, personne n'est « en tête »). Vide sinon (lot B, 2026-12-15).
 */
export function egaliteEnTete<E extends EquipeClassee>(equipes: readonly E[]): E[] {
  const max = Math.max(0, ...equipes.map((e) => e.points));
  if (max <= 0) return [];
  const tete = equipes.filter((e) => e.points === max).sort((a, b) => a.numero - b.numero);
  return tete.length >= 2 ? tete : [];
}

/** Le rang de chaque équipe (0 en tête) selon des totaux, à égalité par numéro d'équipe. */
export function rangs(
  equipes: readonly EquipeClassee[],
  totaux: ReadonlyMap<string, number>,
): Map<string, number> {
  const ordre = [...equipes].sort(
    (a, b) => (totaux.get(b.id) ?? 0) - (totaux.get(a.id) ?? 0) || a.numero - b.numero,
  );
  return new Map(ordre.map((e, i) => [e.id, i]));
}
