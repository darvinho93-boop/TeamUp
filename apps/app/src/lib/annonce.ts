/**
 * L'annonce écrite à la plume d'une soirée à thème (2026-11-29), geste par geste : chaque mot,
 * chaque point et chaque « ! » a son instant. L'écran trace sur ce minutage, et le son de la plume
 * est monté sur le même (hors du dépôt, avec les fichiers des hôtes) : l'un ne peut pas se décaler
 * de l'autre. **Aucun import ici** : le script de montage lit ce fichier tel quel.
 */
export interface Annonce {
  /** La ligne à côté du nom « Team Up! ». */
  cote: string;
  /** La ligne en dessous. */
  dessous: string;
}

/** Un geste : un trait gratte le papier, un point le touche à peine. */
export interface Geste {
  type: 'trait' | 'point';
  texte: string;
  /** En ms. */
  debut: number;
  duree: number;
  /** Une espace le suit : la plume se lève entre deux mots. */
  espace: boolean;
}

const LETTRE_MS = 90;
/** Une virgule, une apostrophe : un petit trait de plus. */
const SIGNE_MS = 40;
const POINT_MS = 110;
/** « ! » et « ? » : un trait appuyé, à part. */
const EXCLAMATION_MS = 160;
/** La plume se lève entre deux gestes d'un même mot, plus longtemps entre deux mots. */
const LEVEE_MS = 40;
const ESPACE_MS = 120;

/** Le nom fait place à l'annonce avant le premier trait. */
export const PLACE_MS = 300;
/** De la fin d'une ligne au début de l'autre. */
const ENTRE_LIGNES_MS = 300;
/** Le temps de lire, puis celui de tout effacer et de remettre le nom (feuille de style). */
const LECTURE_MS = 1100;
export const EFFACEMENT_MS = 500;

/** Les gestes d'un mot : ses lettres d'un trait, puis chaque point, « ! » ou « ? » à part. */
function gestesDuMot(mot: string): Pick<Geste, 'type' | 'texte' | 'duree'>[] {
  const morceaux = mot.replaceAll('…', '...').match(/[.!?]|[^.!?]+/g) ?? [];
  return morceaux.map((texte) => {
    if (texte === '.') return { type: 'point', texte, duree: POINT_MS };
    if (texte === '!' || texte === '?') return { type: 'trait', texte, duree: EXCLAMATION_MS };
    const lettres = texte.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
    const signes = [...texte].length - lettres;
    return { type: 'trait', texte, duree: lettres * LETTRE_MS + signes * SIGNE_MS };
  });
}

/** Une ligne tracée à partir de `debut` ; chaque geste commence quand la plume s'est reposée. */
function ligne(texte: string, debut: number): { gestes: Geste[]; fin: number } {
  const gestes: Geste[] = [];
  const mots = texte.trim().split(/\s+/);
  let t = debut;
  mots.forEach((mot, m) => {
    const duMot = gestesDuMot(mot);
    duMot.forEach((geste, i) => {
      const dernier = i === duMot.length - 1;
      gestes.push({ ...geste, debut: t, espace: dernier && m < mots.length - 1 });
      t += geste.duree;
      // Les trois points se suivent sans pause : leur durée la contient.
      const suivant = duMot[i + 1];
      if (suivant && !(geste.type === 'point' && suivant.type === 'point')) t += LEVEE_MS;
    });
    if (m < mots.length - 1) t += ESPACE_MS;
  });
  return { gestes, fin: t };
}

/**
 * Toute l'annonce, en ms depuis son début (ou depuis `origine`) : les deux lignes, quand elle
 * s'efface, et quand tout est revenu en place (la musique des hôtes part alors).
 */
export function ecritureDe({ cote, dessous }: Annonce, origine = 0) {
  const premiere = ligne(cote, origine + PLACE_MS);
  const seconde = ligne(dessous, premiere.fin + ENTRE_LIGNES_MS);
  const efface = seconde.fin + LECTURE_MS;
  return {
    debut: origine,
    cote: premiere.gestes,
    dessous: seconde.gestes,
    efface,
    fin: efface + EFFACEMENT_MS,
  };
}

/** Les gestes des deux lignes, dans l'ordre où la plume les fait. */
export const tousLesGestes = (
  ecriture: Pick<ReturnType<typeof ecritureDe>, 'cote' | 'dessous'>,
): Geste[] => [...ecriture.cote, ...ecriture.dessous];
