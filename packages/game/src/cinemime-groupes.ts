/**
 * Groupes du Ciné-mime (tranché le 2026-12-15, après le mariage du 5 décembre : 11 minutes sur 41
 * à former les groupes, et une règle mal comprise). L'app partage chaque équipe en 2 à 4 groupes
 * selon sa taille, au hasard, dès le lancement du jeu :
 *
 *   groupe 1, face à l'écran : regarde la scène muette, puis la mime au groupe suivant ;
 *   groupes du milieu, dos à l'écran : regardent le mime, puis le refont au groupe suivant ;
 *   dernier groupe, dos à l'écran : regarde le mime et donne le titre du film.
 *
 * L'appelant fournit le hasard : rien ici ne dépend d'une horloge.
 */

import type { Alea } from './duels';
import { tirerOrdre } from './ordre';

export const GROUPES_CINEMIME_MIN = 2;
export const GROUPES_CINEMIME_MAX = 4;
/** Au plus cinq personnes par groupe : au-delà, un groupe de plus. */
export const TAILLE_GROUPE_CINEMIME_MAX = 5;

/** `seul` : une équipe d'une seule personne, qui regarde et devine. */
export type RoleGroupe = 'regarde' | 'refait' | 'devine' | 'seul';

export interface MembreGroupe {
  id: string;
  prenom: string;
}

/** Les groupes de chaque équipe, par identifiant d'équipe ; le groupe 1 d'abord. */
export type GroupesCinemime = Record<string, MembreGroupe[][]>;

/** 2 groupes jusqu'à 10 joueurs, 3 jusqu'à 15, 4 au-delà ; jamais plus de groupes que de joueurs. */
export function nombreDeGroupes(joueurs: number): number {
  if (!Number.isFinite(joueurs) || joueurs <= 0) return 0;
  const voulu = Math.max(GROUPES_CINEMIME_MIN, Math.ceil(joueurs / TAILLE_GROUPE_CINEMIME_MAX));
  return Math.min(Math.floor(joueurs), GROUPES_CINEMIME_MAX, voulu);
}

/** Le rôle du groupe `indice` (0 pour le groupe 1) parmi `total`. */
export function roleDuGroupe(indice: number, total: number): RoleGroupe {
  if (total <= 1) return 'seul';
  if (indice === 0) return 'regarde';
  return indice >= total - 1 ? 'devine' : 'refait';
}

/**
 * Partage une équipe en groupes : les membres mélangés, puis distribués un à un, donc des groupes
 * qui ne diffèrent pas de plus d'une personne. Dans un groupe, les prénoms par ordre alphabétique.
 */
export function formerGroupes(membres: readonly MembreGroupe[], alea: Alea): MembreGroupe[][] {
  const total = nombreDeGroupes(membres.length);
  const groupes: MembreGroupe[][] = Array.from({ length: total }, () => []);
  tirerOrdre(membres, alea).forEach((membre, i) => groupes[i % total]!.push(membre));
  for (const groupe of groupes) groupe.sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'));
  return groupes;
}

/** Les groupes tirés pour chaque équipe. */
export function formerGroupesParEquipe(
  equipes: Readonly<Record<string, readonly MembreGroupe[]>>,
  alea: Alea,
): GroupesCinemime {
  const groupes: GroupesCinemime = {};
  for (const [equipe, membres] of Object.entries(equipes)) {
    if (membres.length > 0) groupes[equipe] = formerGroupes(membres, alea);
  }
  return groupes;
}

const estMembre = (m: unknown): m is MembreGroupe =>
  typeof m === 'object' &&
  m !== null &&
  typeof (m as MembreGroupe).id === 'string' &&
  typeof (m as MembreGroupe).prenom === 'string';

/**
 * Les groupes gardés dans les options de la manche (`groupes_mime`), relus sans confiance : une
 * équipe mal formée est ignorée, l'écran retombe alors sur son affichage sans groupes.
 */
export function groupesDe(valeur: unknown): GroupesCinemime | null {
  if (typeof valeur !== 'object' || valeur === null || Array.isArray(valeur)) return null;
  const groupes: GroupesCinemime = {};
  for (const [equipe, brut] of Object.entries(valeur)) {
    if (!Array.isArray(brut) || brut.length === 0) continue;
    if (!brut.every((g) => Array.isArray(g) && g.every(estMembre))) continue;
    groupes[equipe] = (brut as unknown[][]).map((g) =>
      (g as MembreGroupe[]).map(({ id, prenom }) => ({ id, prenom })),
    );
  }
  return Object.keys(groupes).length > 0 ? groupes : null;
}

/** Le groupe d'un joueur dans son équipe : son numéro (1 pour le premier), le total, ses membres. */
export function groupeDuJoueur(
  groupes: GroupesCinemime | null,
  equipe: string,
  joueur: string,
): { numero: number; total: number; membres: MembreGroupe[] } | null {
  const liste = groupes?.[equipe];
  if (!liste) return null;
  const indice = liste.findIndex((g) => g.some((m) => m.id === joueur));
  if (indice < 0) return null;
  return { numero: indice + 1, total: liste.length, membres: liste[indice]! };
}
