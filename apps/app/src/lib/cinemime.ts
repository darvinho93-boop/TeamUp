/**
 * Groupes du Ciné-mime côté app (2026-12-15) : lus dans les options de la manche, où la régie les
 * écrit au lancement du jeu. Règles du tirage dans `@teamup/game` (`cinemime-groupes.ts`).
 */

import { groupesDe, type GroupesCinemime, type MembreGroupe } from '@teamup/game';
import type { MancheSalle, PassageSalle } from './salle';

/** La clé des groupes dans `manches.options`. */
export const CLE_GROUPES = 'groupes_mime';

export function groupesDuCinemime(
  manche: Pick<MancheSalle, 'options'> | null,
): GroupesCinemime | null {
  return manche ? groupesDe(manche.options[CLE_GROUPES]) : null;
}

/**
 * Les équipes à regrouper par « Refaire les groupes » : celles qui n'ont pas encore joué le tour
 * en cours. Le k-ième passage d'une équipe est son tour k (lot 13) ; une équipe qui a déjà joué ce
 * tour garde ses groupes, ceux que la salle a vus.
 */
export function equipesARegrouper(
  manche: { passages: readonly Pick<PassageSalle, 'id' | 'ordre' | 'equipe_id' | 'statut'>[] },
  passageCourantId: string | null,
): Set<string> {
  const passages = [...manche.passages].sort((a, b) => a.ordre - b.ordre);
  const courant = passages.find((p) => p.id === passageCourantId);
  const tourDe = (id: string) => {
    const p = passages.find((x) => x.id === id)!;
    return passages.filter((x) => x.equipe_id === p.equipe_id && x.ordre <= p.ordre).length;
  };
  const tour = courant ? tourDe(courant.id) : 1;
  const equipes = new Set<string>();
  const ontJoue = new Set<string>();
  for (const p of passages) {
    if (!p.equipe_id) continue;
    equipes.add(p.equipe_id);
    if (tourDe(p.id) === tour && p.statut === 'termine') ontJoue.add(p.equipe_id);
  }
  return new Set([...equipes].filter((e) => !ontJoue.has(e)));
}

/** Les joueurs lus par la régie, rangés par équipe pour le tirage. */
export function membresParEquipe(
  joueurs: readonly { id: string; prenom: string; equipe_id: string | null }[],
  equipes: ReadonlySet<string>,
): Record<string, MembreGroupe[]> {
  const parEquipe: Record<string, MembreGroupe[]> = {};
  for (const j of joueurs) {
    if (!j.equipe_id || !equipes.has(j.equipe_id)) continue;
    (parEquipe[j.equipe_id] ??= []).push({ id: j.id, prenom: j.prenom });
  }
  return parEquipe;
}

/**
 * Les nouveaux groupes posés sur les anciens : les équipes non tirées gardent les leurs, une équipe
 * tirée sans plus personne n'en a plus.
 */
export function groupesFusionnes(
  anciens: GroupesCinemime | null,
  nouveaux: GroupesCinemime,
  tirees: ReadonlySet<string>,
): GroupesCinemime {
  const gardes = Object.entries(anciens ?? {}).filter(([equipe]) => !tirees.has(equipe));
  return { ...Object.fromEntries(gardes), ...nouveaux };
}
