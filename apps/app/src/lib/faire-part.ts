/**
 * Le thème « faire-part » de l'écran commun (2026-11-27), fait pour le mariage du 5 décembre : la
 * soirée prend l'univers du faire-part de ses hôtes. Rien des hôtes dans le code : leurs fichiers
 * sont dans le bucket privé « themes », leurs textes dans la ligne `themes_soiree`, posée par la
 * clé de service (`scripts/theme-soiree.mjs`). Règles pures : forme de la ligne, fichiers à
 * télécharger, minutage de l'entrée.
 */
import { BETA_DUELS, SOCLE_GAMES, type GameCode } from '@teamup/game';
import {
  estSonRemplacable,
  INSTANTS_MUSICAUX,
  type InstantMusical,
  type SonRemplacable,
} from './sons';

const CODES_DE_JEU: readonly GameCode[] = [...SOCLE_GAMES, ...BETA_DUELS];

/** Les fichiers d'un thème faire-part, par rôle : des chemins du bucket « themes ». */
export interface FichiersFairePart {
  /** Le monogramme des hôtes (PNG ou WebP, fond transparent). */
  monogramme: string;
  /** Leurs prénoms, écrits (une image : leurs polices ne sont pas libres). */
  prenoms: string;
  /** L'illustration de leur carte, en SVG : elle se dessine trait par trait. */
  illustration: string;
  /** Les rinceaux des bords de l'écran (SVG en motif vertical). */
  rinceau: string;
  /** Le grain du papier (SVG en motif). */
  grain: string;
  /** La musique de l'arrivée : les premières notes, puis l'orchestre (WAV). */
  musique: string;
  /** L'ornement au-dessus du nom d'un jeu (SVG), facultatif : sans lui, le thème tient. */
  arche?: string;
  /** L'ambiance de la soirée, en boucle (WAV ou MP3) ; sans elle, l'ambiance Team Up! reste. */
  ambiance?: string;
  /**
   * Les fonds de la soirée, par instant (2026-11-28), en MP3 : `fond-<instant>` dans ses fichiers
   * (`fond-list2`, `fond-classement`…). Sans fond, l'instant garde le son de Team Up!.
   */
  fonds?: Partial<Record<InstantMusical, string>>;
  /**
   * Ses sons à la place de ceux de Team Up! (2026-11-28) : `son-<son>` (`son-reussite`,
   * `son-jingle`…) et `jingle-<jeu>`, le jingle de la présentation d'un jeu.
   */
  remplacements?: Partial<Record<SonRemplacable | `jingle-${GameCode}`, string>>;
}

export interface ReglagesFairePart {
  /** La date de la fête, telle qu'affichée sous les prénoms. */
  date: string;
  /** Le merci de la clôture. */
  merci?: string;
  /** L'instant (ms) où l'orchestre entre dans la musique de l'arrivée : la bascule y tombe. */
  orchestreMs: number;
  /** La durée d'un temps de cette musique (ms) : l'entrée suit ses mesures, de quatre temps. */
  tempsMs: number;
  /** Les notes des premières mesures (ms depuis le début de la musique) : un éclat sur chacune. */
  notesMs: number[];
  /**
   * Le bonus de la soirée (2026-11-28) : une musique de la bibliothèque, chantée en karaoké quand
   * la régie le décide (scène `bonus`). Facultatif.
   */
  bonus?: { musique: string };
  /**
   * Une annonce écrite à la plume entre le logo Team Up! et la musique des hôtes (2026-11-29) :
   * `cote` à côté du nom, `dessous` en dessous. Facultative.
   */
  annonce?: { cote: string; dessous: string };
}

export interface ThemeFairePart {
  theme: 'faire-part';
  fichiers: FichiersFairePart;
  reglages: ReglagesFairePart;
}

const ROLES_OBLIGATOIRES = [
  'monogramme',
  'prenoms',
  'illustration',
  'rinceau',
  'grain',
  'musique',
] as const;

/** Un chemin du bucket : des segments sages, sans `..` ni barre initiale. */
const CHEMIN = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9._-]*)+$/;
const estChemin = (x: unknown): x is string =>
  typeof x === 'string' && CHEMIN.test(x) && !x.includes('..');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** L'orchestre entre au plus tard 20 s après le début : au-delà, l'attente serait trop longue. */
const ORCHESTRE_MAX_MS = 20_000;

/** Le temps par défaut : 64 temps par minute, celui de la musique du 5 décembre. */
const TEMPS_PAR_DEFAUT_MS = 937;
const TEMPS_MIN_MS = 300;
const TEMPS_MAX_MS = 2000;

/** Une ligne de l'annonce tient sur l'écran, d'un seul trait de plume. */
const LIGNE_ANNONCE_MAX = 30;
const ligneAnnonce = (x: unknown): string | null => {
  const texte = typeof x === 'string' ? x.trim() : '';
  return texte && texte.length <= LIGNE_ANNONCE_MAX ? texte : null;
};

/**
 * Le thème que la base rend, vérifié, ou `null` : une ligne mal formée laisse l'écran Team Up!
 * habituel, jamais un écran à moitié habillé.
 */
export function themeDe(ligne: unknown): ThemeFairePart | null {
  if (!ligne || typeof ligne !== 'object') return null;
  const { theme, fichiers, reglages } = ligne as Record<string, unknown>;
  if (theme !== 'faire-part') return null;
  if (!fichiers || typeof fichiers !== 'object') return null;
  if (!reglages || typeof reglages !== 'object') return null;
  const f = fichiers as Record<string, unknown>;
  if (!ROLES_OBLIGATOIRES.every((role) => estChemin(f[role]))) return null;
  if (f['ambiance'] !== undefined && !estChemin(f['ambiance'])) return null;
  const r = reglages as Record<string, unknown>;
  const date = typeof r['date'] === 'string' ? r['date'].trim() : '';
  const orchestreMs = r['orchestre_ms'];
  const notesMs = Array.isArray(r['notes_ms']) ? r['notes_ms'] : [];
  const tempsMs = r['temps_ms'] ?? TEMPS_PAR_DEFAUT_MS;
  if (!date || date.length > 60) return null;
  if (typeof orchestreMs !== 'number' || !(orchestreMs >= 0 && orchestreMs <= ORCHESTRE_MAX_MS))
    return null;
  if (typeof tempsMs !== 'number' || !(tempsMs >= TEMPS_MIN_MS && tempsMs <= TEMPS_MAX_MS))
    return null;
  const notes = notesMs.filter(
    (n): n is number => typeof n === 'number' && n >= 0 && n < orchestreMs,
  );
  const merci = typeof r['merci'] === 'string' && r['merci'].trim() ? r['merci'].trim() : undefined;
  // Les musiques de chaque instant et les sons remplacés : un rôle inconnu ou mal formé est
  // ignoré, le reste du thème tient.
  const fonds: NonNullable<FichiersFairePart['fonds']> = {};
  const remplacements: NonNullable<FichiersFairePart['remplacements']> = {};
  for (const [role, chemin] of Object.entries(f)) {
    if (!estChemin(chemin)) continue;
    const [genre, ...reste] = role.split('-');
    const nom = reste.join('-');
    if (genre === 'fond' && (INSTANTS_MUSICAUX as readonly string[]).includes(nom))
      fonds[nom as InstantMusical] = chemin;
    else if (genre === 'son' && estSonRemplacable(nom)) remplacements[nom] = chemin;
    else if (genre === 'jingle' && (CODES_DE_JEU as readonly string[]).includes(nom))
      remplacements[`jingle-${nom as GameCode}`] = chemin;
  }
  // Un bonus mal formé est ignoré : le reste du thème tient.
  const bonus = r['bonus'] as Record<string, unknown> | undefined;
  const musiqueBonus =
    bonus && typeof bonus['musique'] === 'string' && UUID.test(bonus['musique'])
      ? bonus['musique']
      : null;
  // L'annonce aussi : il lui faut ses deux lignes.
  const annonce = r['annonce'] as Record<string, unknown> | null | undefined;
  const cote = ligneAnnonce(annonce?.['cote']);
  const dessous = ligneAnnonce(annonce?.['dessous']);
  return {
    theme: 'faire-part',
    fichiers: {
      monogramme: f['monogramme'] as string,
      prenoms: f['prenoms'] as string,
      illustration: f['illustration'] as string,
      rinceau: f['rinceau'] as string,
      grain: f['grain'] as string,
      musique: f['musique'] as string,
      ...(estChemin(f['arche']) ? { arche: f['arche'] } : {}),
      ...(f['ambiance'] ? { ambiance: f['ambiance'] } : {}),
      ...(Object.keys(fonds).length ? { fonds } : {}),
      ...(Object.keys(remplacements).length ? { remplacements } : {}),
    },
    reglages: {
      date,
      ...(merci ? { merci } : {}),
      ...(musiqueBonus ? { bonus: { musique: musiqueBonus } } : {}),
      ...(cote && dessous ? { annonce: { cote, dessous } } : {}),
      orchestreMs,
      tempsMs,
      notesMs: notes.slice(0, 12),
    },
  };
}

/** Les images du thème : l'écran ne s'habille qu'une fois toutes téléchargées. */
export function imagesDuTheme(theme: ThemeFairePart): string[] {
  const { monogramme, prenoms, illustration, rinceau, grain } = theme.fichiers;
  return [monogramme, prenoms, illustration, rinceau, grain];
}

/** Les sons du thème, pour l'écran projeté seulement (l'aperçu de la régie reste muet). */
export function sonsDuTheme(theme: ThemeFairePart): string[] {
  const { musique, ambiance, fonds = {}, remplacements = {} } = theme.fichiers;
  return [
    musique,
    ...(ambiance ? [ambiance] : []),
    ...Object.values(fonds),
    ...Object.values(remplacements),
  ];
}

/**
 * La musique d'arrivée commence quand le reel de la passe finale s'est éteint (il finit vers 7,1 s
 * et n'est plus qu'un souffle dès 6,8 s) : on ne coupe ni la cinématique de Team Up!, ni la musique
 * des hôtes, jouée telle quelle (revu le 2026-11-27, maquette D v6).
 */
export const DEPART_MUSIQUE_MS = 6950;

/** L'annonce attend la toute fin du reel (avant 7,2 s, testé sur le fichier) : rien ne s'y mêle. */
export const APRES_LE_REEL_MS = 250;

/**
 * L'annonce à la plume (2026-11-29), en ms depuis son début : le nom lui fait place, sa première
 * ligne se trace à côté, la seconde dessous ; le temps de la lire, elle s'efface et le nom revient.
 * La musique des hôtes part alors, et toute l'entrée avec elle. Le son de la plume est monté sur
 * ces instants, hors du dépôt : un trait de 1,1 s, 0,3 s de silence, un trait de 1,6 s.
 */
export const ANNONCE = {
  cote: 300,
  coteFin: 1400,
  dessous: 1700,
  dessousFin: 3300,
  efface: 4400,
  fin: 4900,
} as const;

/** Quand part la musique des hôtes, en ms depuis le début de la passe finale. */
function departDeLaMusique({ annonce }: Pick<ReglagesFairePart, 'annonce'>): number {
  return annonce ? DEPART_MUSIQUE_MS + APRES_LE_REEL_MS + ANNONCE.fin : DEPART_MUSIQUE_MS;
}

/** Après la bascule, un élément par temps de l'orchestre : le rythme grimpe. */
export const APRES_BASCULE_TEMPS = { coin: 2, encadre: 3, qr: 4, textes: 5, compte: 6 } as const;

/** Ce que dure la dernière apparition (le compte des joueurs, le bandeau). */
const DERNIERE_APPARITION_MS = 1000;

/**
 * Le minutage de l'entrée, en ms depuis le début de la passe finale (celle de l'ouverture
 * classique, `FINALE`), sur la musique des hôtes :
 * - l'annonce à la plume quand le reel s'est éteint, si la soirée en a une (`null` sinon) ;
 * - les premières notes ensuite ;
 * - un élément de plus au début de chacune des trois mesures qui précèdent l'orchestre (son
 *   intro y répète son motif en montant) ; jamais avant les premières notes ;
 * - la bascule quand l'orchestre entre, puis un élément par temps jusqu'au QR code.
 * La feuille de style (`faire-part.css`) lit ces instants en variables.
 */
export function entreeFairePart(
  reglages: Pick<ReglagesFairePart, 'orchestreMs' | 'tempsMs' | 'annonce'>,
) {
  const notes = departDeLaMusique(reglages);
  const ecrite = DEPART_MUSIQUE_MS + APRES_LE_REEL_MS;
  const bascule = notes + reglages.orchestreMs;
  const temps = reglages.tempsMs;
  const passage = (mesuresAvant: number) => Math.max(notes, bascule - mesuresAvant * 4 * temps);
  const apres = (n: number) => bascule + n * temps;
  return {
    annonce: reglages.annonce
      ? {
          debut: ecrite,
          cote: ecrite + ANNONCE.cote,
          coteFin: ecrite + ANNONCE.coteFin,
          dessous: ecrite + ANNONCE.dessous,
          dessousFin: ecrite + ANNONCE.dessousFin,
          efface: ecrite + ANNONCE.efface,
        }
      : null,
    notes,
    passages: [passage(3), passage(2), passage(1)] as const,
    bascule,
    temps,
    coin: apres(APRES_BASCULE_TEMPS.coin),
    encadre: apres(APRES_BASCULE_TEMPS.encadre),
    qr: apres(APRES_BASCULE_TEMPS.qr),
    textes: apres(APRES_BASCULE_TEMPS.textes),
    compte: apres(APRES_BASCULE_TEMPS.compte),
    fin: apres(APRES_BASCULE_TEMPS.compte) + DERNIERE_APPARITION_MS,
  };
}

/** Les éclats des premières notes, en ms depuis le début de la passe finale. */
export function eclatsDesNotes(reglages: Pick<ReglagesFairePart, 'notesMs' | 'annonce'>): number[] {
  const depart = departDeLaMusique(reglages);
  return reglages.notesMs.map((n) => depart + n);
}
