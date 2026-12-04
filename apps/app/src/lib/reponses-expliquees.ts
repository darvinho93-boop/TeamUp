/**
 * Les réponses expliquées (2026-12-04, soirée pédagogique du 6 décembre) : après la révélation
 * d'une question du quiz, ou une fois un thème de la Surenchère joué, la régie peut montrer à
 * l'écran l'explication de la réponse. Elle vit dans le secret du contenu, avec un pictogramme
 * facultatif (`visuel`) et, pour la Surenchère, les réponses attendues (`attendues`) qui aident
 * l'animateur à rayer les mots hors sujet. Points communs a une note pour l'animateur seul
 * (`note`) : elle donnerait d'avance la réponse d'une question à venir.
 *
 * La base ne sort le secret vers l'écran qu'une fois la réponse révélée (`secret_visible`) : rien
 * de tout cela n'y paraît plus tôt, ni sur un téléphone.
 */

import { attenduesDe, EXPLICATION_QUIZ, type ReponseAttendue } from '@teamup/game';
import type { Langue } from './partie';
import { texteParLangue, type ParLangue } from './salle';

/** Les pictogrammes d'explication dessinés (`src/ecran/Pictogrammes.tsx`), par leur nom. */
export const VISUELS = [
  'calendrier',
  'bouclier',
  'calculatrice',
  'camembert',
  'ticket',
  'gateau',
  'maison-seul',
  'maison-mains',
  'balance',
  'testament',
  'danger',
  'alliances',
  'cadeau',
  'maison-coupee',
  'ciseaux',
  'pret-barre',
  'tableau',
  'pieces',
  'cles',
] as const;
export type Visuel = (typeof VISUELS)[number];

export const estVisuel = (x: unknown): x is Visuel => (VISUELS as readonly unknown[]).includes(x);

/** L'explication dans chaque langue de la soirée qui l'a. */
export function explicationDe(secret: ParLangue | null, langues: readonly Langue[]) {
  return texteParLangue(secret, 'explication', langues);
}

/** Le contenu a-t-il une explication, dans au moins une de ces langues ? */
export function aUneExplication(secret: ParLangue | null, langues: readonly Langue[]): boolean {
  return explicationDe(secret, langues).length > 0;
}

/** Le pictogramme de l'explication, s'il en a un connu (le même dans toutes les langues). */
export function visuelDe(secret: ParLangue | null, langues: readonly Langue[]): Visuel | null {
  for (const langue of langues) {
    const visuel = secret?.[langue]?.['visuel'];
    if (estVisuel(visuel)) return visuel;
  }
  return null;
}

/** Les réponses attendues d'un thème de la Surenchère, dans la première langue qui en a. */
export function attenduesDuTheme(
  secret: ParLangue | null,
  langues: readonly Langue[],
): ReponseAttendue[] {
  for (const langue of langues) {
    const attendues = attenduesDe(secret?.[langue]?.['attendues']);
    if (attendues.length > 0) return attendues;
  }
  return [];
}

/** La note de l'animateur d'un contenu de Points communs. */
export function noteDe(secret: ParLangue | null, langue: Langue): string | null {
  const note = secret?.[langue]?.['note'] ?? secret?.['fr']?.['note'];
  return typeof note === 'string' && note.trim() ? note : null;
}

/** Quiz : l'explication est-elle à l'écran ? (`pilotage.indices` passe à 5 à l'étape `reponse`.) */
export const explicationMontreeQuiz = (etape: string | null, indices: number) =>
  etape === 'reponse' && indices >= EXPLICATION_QUIZ;

/** Surenchère : l'explication est-elle à l'écran ? (`pilotage.indices` à 1 une fois le thème joué.) */
export const explicationMontreeSurenchere = (etape: string | null, indices: number) =>
  (etape === 'tenu' || etape === 'rate' || etape === 'podium') && indices >= 1;
