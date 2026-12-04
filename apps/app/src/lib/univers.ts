/**
 * L'univers d'une soirée (2026-12-04, soirée pédagogique sur l'immobilier du 6 décembre) : un
 * second genre de thème, à côté du faire-part. Il ne change ni l'ouverture ni la charte : il pose
 * un décor discret derrière les scènes (avec l'habillage du plateau, que la régie peut retirer) et
 * des sons choisis pour la soirée, rangés comme ceux du faire-part (`fond-<instant>`,
 * `son-<son>`, `jingle-<jeu>`, `ambiance`), dans le bucket privé `themes`.
 *
 * Une ligne mal formée ne donne pas d'univers : l'écran reste l'écran Team Up! habituel.
 */

import { estChemin, rolesSonores } from './faire-part';

/** Les décors dessinés (`src/ecran/univers/DecorUnivers.tsx`). */
export const DECORS = ['plan'] as const;
export type Decor = (typeof DECORS)[number];

export const estDecor = (x: unknown): x is Decor => (DECORS as readonly unknown[]).includes(x);

export interface UniversSoiree {
  theme: 'univers';
  /** Le décor derrière les scènes ; `null` : des sons seulement. */
  decor: Decor | null;
  fichiers: {
    ambiance?: string;
    fonds: ReturnType<typeof rolesSonores>['fonds'];
    remplacements: ReturnType<typeof rolesSonores>['remplacements'];
  };
}

/** L'univers rangé dans `themes_soiree`, ou `null`. */
export function universDe(ligne: unknown): UniversSoiree | null {
  if (!ligne || typeof ligne !== 'object') return null;
  const { theme, fichiers, reglages } = ligne as Record<string, unknown>;
  if (theme !== 'univers') return null;
  const f = fichiers && typeof fichiers === 'object' ? (fichiers as Record<string, unknown>) : {};
  const r = reglages && typeof reglages === 'object' ? (reglages as Record<string, unknown>) : {};
  const { fonds, remplacements } = rolesSonores(f);
  return {
    theme: 'univers',
    decor: estDecor(r['decor']) ? r['decor'] : null,
    fichiers: {
      ...(estChemin(f['ambiance']) ? { ambiance: f['ambiance'] } : {}),
      fonds,
      remplacements,
    },
  };
}

/** Les chemins des sons d'un univers, à télécharger. */
export function sonsDeLUnivers(univers: UniversSoiree): string[] {
  const { ambiance, fonds, remplacements } = univers.fichiers;
  return [
    ...(ambiance ? [ambiance] : []),
    ...Object.values(fonds),
    ...Object.values(remplacements),
  ].filter((c): c is string => typeof c === 'string');
}
