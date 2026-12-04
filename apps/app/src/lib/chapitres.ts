/**
 * Le chapitre d'un jeu (2026-12-04, soirée pédagogique du 6 décembre) : un titre facultatif qui
 * raconte la soirée (« Derek & Léa trouvent leur T2 »), dans `manches.options.titre`. L'écran le
 * montre à la présentation du jeu, au-dessus de son nom, et au programme. Une seule langue : celle
 * dans laquelle l'animateur l'a écrit.
 */

export const CHAPITRE_MAX = 60;

/** Le chapitre rangé dans les options d'une manche, ou `null`. */
export function chapitreDe(options: Record<string, unknown> | null | undefined): string | null {
  const titre = options?.['titre'];
  if (typeof titre !== 'string') return null;
  const propre = titre.replace(/\s+/g, ' ').trim();
  return propre && propre.length <= CHAPITRE_MAX ? propre : null;
}
