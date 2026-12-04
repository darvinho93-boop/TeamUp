/**
 * Reconnaître les mots de la Surenchère au téléphone (2026-12-04) : une aide pour l'animateur,
 * jamais un juge. Chaque thème peut porter ses réponses attendues, chacune avec ses variantes
 * (des mots ou des groupes de mots, `amorti*` pour un début de mot). Un mot tapé par un capitaine
 * est rapproché de ces variantes, accents, majuscules, ponctuation et petits mots oubliés, avec
 * une marge de fautes de frappe selon la longueur (0 jusqu'à 3 lettres, 1 jusqu'à 7, 2 au-delà).
 *
 * À la régie : un mot reconnu passe en vert, un second mot de la même équipe sur la même réponse
 * en orange (sans doute la même idée), le reste reste à juger. Rien n'est rayé tout seul : une
 * bonne réponse dite autrement serait rayée à tort.
 */

import { cleMot } from './surenchere';

export interface ReponseAttendue {
  /** Ce que l'écran affiche à l'explication. */
  libelle: string;
  /** Ce qu'on reconnaît : mots ou groupes de mots, `*` en fin de mot pour un début de mot. */
  variantes: string[];
}

/** Les petits mots qu'on ignore des deux côtés : « l'amortissement » vaut « amortissement ». */
const MOTS_VIDES = new Set([
  'a',
  'au',
  'aux',
  'avec',
  'ce',
  'ces',
  'd',
  'de',
  'des',
  'du',
  'en',
  'et',
  'l',
  'la',
  'le',
  'les',
  'leur',
  'leurs',
  'ou',
  'par',
  'pour',
  'qu',
  'que',
  'sa',
  'se',
  'ses',
  'son',
  'sur',
  'un',
  'une',
]);

/** Les mots d'une saisie, sans accents ni ponctuation, au singulier, sans les petits mots. */
export function motsDe(texte: string): string[] {
  return cleMot(texte)
    .replace(/[^\p{L}\p{N}*]+/gu, ' ')
    .split(' ')
    .filter((m) => m && !MOTS_VIDES.has(m))
    .map(singulier);
}

/** « impôts » vaut « impôt », « frais » reste « frais » (trop court pour qu'on y touche). */
function singulier(mot: string): string {
  if (mot.endsWith('*') || mot.length <= 4) return mot;
  return /[sx]$/u.test(mot) ? mot.slice(0, -1) : mot;
}

/** Fautes de frappe permises selon la longueur du mot attendu. */
export function fautesPermises(longueur: number): number {
  if (longueur <= 3) return 0;
  if (longueur <= 7) return 1;
  return 2;
}

/**
 * Distance d'édition (insertion, suppression, substitution, inversion de deux lettres voisines),
 * arrêtée dès qu'elle dépasse `max` : on ne veut savoir que « assez proche ou non ».
 */
export function distance(a: string, b: string, max: number): number {
  const x = [...a];
  const y = [...b];
  if (Math.abs(x.length - y.length) > max) return max + 1;
  let avant2: number[] = [];
  let avant = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const ligne = [i];
    let mini = i;
    for (let j = 1; j <= y.length; j++) {
      const cout = x[i - 1] === y[j - 1] ? 0 : 1;
      let d = Math.min(avant[j]! + 1, ligne[j - 1]! + 1, avant[j - 1]! + cout);
      if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) {
        d = Math.min(d, avant2[j - 2]! + 1);
      }
      ligne.push(d);
      mini = Math.min(mini, d);
    }
    if (mini > max) return max + 1;
    avant2 = avant;
    avant = ligne;
  }
  return avant[y.length]!;
}

/** Le coût du mot attendu `cible` dans un mot tapé : 0 juste, n fautes, ou `null` s'il n'y est pas. */
function coutDuMot(cible: string, tape: string): number | null {
  if (cible.endsWith('*')) {
    const debut = cible.slice(0, -1);
    if (tape.startsWith(debut)) return 0;
    // Le début du mot tapé, à la longueur du début attendu, avec la même marge.
    const max = fautesPermises(debut.length);
    const d = distance(debut, [...tape].slice(0, [...debut].length).join(''), max);
    return d <= max ? d : null;
  }
  const max = fautesPermises([...cible].length);
  const d = distance(cible, tape, max);
  return d <= max ? d : null;
}

export interface Reconnu {
  /** L'index de la réponse attendue reconnue. */
  reponse: number;
  /** Les fautes de frappe corrigées pour y arriver. */
  fautes: number;
}

/**
 * La réponse attendue que ce mot rappelle, ou `null`. Une variante est reconnue quand chacun de
 * ses mots se retrouve dans le mot tapé ; à égalité, la variante la plus longue l'emporte (la plus
 * précise), puis celle qui demande le moins de corrections.
 */
export function reconnaitre(mot: string, attendues: readonly ReponseAttendue[]): Reconnu | null {
  const tapes = motsDe(mot);
  if (tapes.length === 0) return null;
  let meilleur: (Reconnu & { taille: number }) | null = null;
  attendues.forEach((attendue, reponse) => {
    for (const variante of attendue.variantes) {
      const cibles = motsDe(variante);
      if (cibles.length === 0) continue;
      let fautes = 0;
      let trouve = true;
      for (const cible of cibles) {
        const couts = tapes.map((t) => coutDuMot(cible, t)).filter((c): c is number => c !== null);
        if (couts.length === 0) {
          trouve = false;
          break;
        }
        fautes += Math.min(...couts);
      }
      if (!trouve) continue;
      const taille = cibles.length;
      if (
        !meilleur ||
        taille > meilleur.taille ||
        (taille === meilleur.taille && fautes < meilleur.fautes)
      ) {
        meilleur = { reponse, fautes, taille };
      }
    }
  });
  if (!meilleur) return null;
  const { reponse, fautes } = meilleur as Reconnu & { taille: number };
  return { reponse, fautes };
}

export type AvisMot =
  /** Il rappelle une réponse attendue, la première fois pour son équipe. */
  | { avis: 'reconnu'; reponse: number }
  /** Il rappelle une réponse attendue que son équipe a déjà donnée : sans doute la même idée. */
  | { avis: 'doublon'; reponse: number; premier: string }
  /** Rien de connu : à l'animateur de juger. */
  | { avis: 'a-juger' };

/**
 * L'avis sur chaque mot d'une équipe, dans l'ordre de leur arrivée : le premier mot qui rappelle
 * une réponse est reconnu, les suivants sur la même réponse sont des doublons probables. Les mots
 * déjà rayés n'entrent pas en compte (`rayes`, par leur texte).
 */
export function avisDesMots(
  mots: readonly string[],
  attendues: readonly ReponseAttendue[],
  rayes: ReadonlySet<string> = new Set(),
): AvisMot[] {
  const premiers = new Map<number, string>();
  return mots.map((mot) => {
    const reconnu = rayes.has(mot) ? null : reconnaitre(mot, attendues);
    if (!reconnu) return { avis: 'a-juger' };
    const premier = premiers.get(reconnu.reponse);
    if (premier !== undefined) return { avis: 'doublon', reponse: reconnu.reponse, premier };
    premiers.set(reconnu.reponse, mot);
    return { avis: 'reconnu', reponse: reconnu.reponse };
  });
}

/** Les réponses attendues qu'au moins un mot (non rayé) a rappelées. */
export function reponsesTrouvees(
  mots: readonly string[],
  attendues: readonly ReponseAttendue[],
): Set<number> {
  const trouvees = new Set<number>();
  for (const mot of mots) {
    const reconnu = reconnaitre(mot, attendues);
    if (reconnu) trouvees.add(reconnu.reponse);
  }
  return trouvees;
}

// ---------------------------------------------------------------------------
// La saisie du back-office : « Libellé = variante, variante ; Libellé = … »
// ---------------------------------------------------------------------------

export const ATTENDUES_MAX = 20;
export const LIBELLE_ATTENDU_MAX = 120;

/**
 * Les réponses attendues écrites sur une ligne : séparées par `;`, chacune « libellé = variantes
 * séparées par des virgules ». Sans `=`, le libellé sert aussi de variante. `null` si la saisie
 * est mal formée (trop de réponses, un libellé trop long, une réponse vide).
 */
export function lireAttendues(texte: string): ReponseAttendue[] | null {
  const morceaux = texte
    .split(';')
    .map((m) => m.trim())
    .filter(Boolean);
  if (morceaux.length > ATTENDUES_MAX) return null;
  const attendues: ReponseAttendue[] = [];
  for (const morceau of morceaux) {
    const [libelleBrut, ...reste] = morceau.split('=');
    const libelle = (libelleBrut ?? '').trim();
    if (!libelle || libelle.length > LIBELLE_ATTENDU_MAX) return null;
    const variantes = (reste.length ? reste.join('=') : libelle)
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
    if (variantes.length === 0) return null;
    attendues.push({ libelle, variantes });
  }
  return attendues;
}

/** L'inverse de `lireAttendues`, pour remplir le formulaire. */
export function ecrireAttendues(attendues: readonly ReponseAttendue[]): string {
  return attendues
    .map((a) =>
      a.variantes.length === 1 && a.variantes[0] === a.libelle
        ? a.libelle
        : `${a.libelle} = ${a.variantes.join(', ')}`,
    )
    .join(' ; ');
}

/** Les réponses attendues rangées dans un secret, vérifiées : une forme inconnue n'en donne aucune. */
export function attenduesDe(valeur: unknown): ReponseAttendue[] {
  if (!Array.isArray(valeur)) return [];
  return valeur.flatMap((a) => {
    if (!a || typeof a !== 'object') return [];
    const { libelle, variantes } = a as Record<string, unknown>;
    if (typeof libelle !== 'string' || !libelle.trim() || !Array.isArray(variantes)) return [];
    const vs = variantes.filter((v): v is string => typeof v === 'string' && v.trim() !== '');
    return vs.length ? [{ libelle, variantes: vs }] : [];
  });
}
