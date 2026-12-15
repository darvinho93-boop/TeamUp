/**
 * Ce que le téléphone sait d'une partie. Partagé entre le serveur et les écrans :
 * aucun secret n'a sa place ici, il n'en transite aucun par ces formes.
 */

import type { GameCode } from '@teamup/game';
import type { AvisDuJoueur } from './avis';
import type { CarteDuJoueur } from './cartes';
import type { TournoiJoueur } from './tournoi';

export const LANGUES = ['fr', 'en', 'ta'] as const;
export type Langue = (typeof LANGUES)[number];

/** Langue choisie par le joueur : un cookie lisible par le navigateur, qui la pose lui-même. */
export const COOKIE_LANGUE = 'tu_langue';

export function estLangue(valeur: unknown): valeur is Langue {
  return (LANGUES as readonly unknown[]).includes(valeur);
}

/** Code de salle : 6 caractères, sans I, O, 0 ni 1 (même règle que la base). */
const FORMAT_CODE = /^[A-HJ-NP-Z2-9]{6}$/;

/** Le code tel que tapé ou scanné, en majuscules ; `null` s'il ne peut pas exister. */
export function normaliserCode(brut: string): string | null {
  const code = brut.trim().toUpperCase();
  return FORMAT_CODE.test(code) ? code : null;
}

export interface EvenementPublic {
  code: string;
  langues: Langue[];
  statut: 'preparation' | 'repetition' | 'en_cours';
  /** Groupes à mélanger (lot 11), dans l'ordre de la préparation ; vide sans groupes. */
  groupes: GroupePublic[];
  /**
   * « Je préfère ne pas répondre » proposé au choix du groupe (2026-10-22). Absent (base sans la
   * migration `20261022100000`) : proposé, comme avant.
   */
  groupe_facultatif?: boolean;
}

/** Une soirée de la carte Team Up! (`/soirees`) : rien d'autre ne sort de la base. */
export interface SoireeDuJour {
  code: string;
  /** Titre public, rédigé par l'animateur à la préparation. */
  titre: string;
  langues: Langue[];
  statut: 'preparation' | 'repetition' | 'en_cours';
  /** Jeux des manches non annulées, dans l'ordre du programme. */
  programme: GameCode[];
}

export interface GroupePublic {
  id: string;
  nom: string;
}

/**
 * Le quiz vu par un téléphone, en mode téléphone ou jetons (`null` en mode croix). La bonne
 * réponse n'arrive qu'une fois révélée à la salle : la base ne l'envoie pas avant.
 */
interface QuizCommun {
  serveur_ms: number;
  etape: 'pret' | 'question' | 'reponse' | 'survivants' | 'resultat';
  passage_id: string | null;
  numero: number | null;
  total: number;
  chrono_depart_ms: number | null;
  chrono_duree_s: number | null;
  question: { question: string; propositions: string[] } | null;
  bonne: number | null;
}

export interface QuizTelephone extends QuizCommun {
  mode: 'telephone';
  ma_reponse: number | null;
  /** Arrivé après la première question : il regarde. */
  participant: boolean;
  elimine: boolean;
}

/**
 * Mode jetons (2026-10-18) : le capitaine mise pour son équipe, ses coéquipiers voient la même
 * chose en lecture seule. Les mises sont publiques (l'écran les montre en direct).
 */
export interface QuizJetons extends QuizCommun {
  mode: 'jetons';
  capitaine: boolean;
  /** Sans équipe, le joueur regarde. */
  equipe: boolean;
  /** Pendant la question, les jetons à poser ; une fois révélée, ceux qui restent. */
  jetons: number;
  repartition: [number, number, number, number];
  valide: boolean;
  /** Chrono écoulé sans validation : seule la régie rouvre la mise. */
  fige: boolean;
  /**
   * Variante « 10 par question » (2026-12-05) : `jetons` vaut les jetons de la question, puis,
   * une fois révélée, ceux posés sur la bonne réponse. `gagnes` et `questions` donnent la moyenne
   * de l'équipe. Absents d'une base sans la migration `20261205090000` : le mode habituel.
   */
  par_question?: boolean;
  gagnes?: number | null;
  questions?: number | null;
}

export type QuizJoueur = QuizTelephone | QuizJetons;

/**
 * La Surenchère en mode téléphones vue par un téléphone (2026-11-08) : le capitaine tape les mots
 * de son équipe, ses coéquipiers les voient. Le sujet n'arrive qu'aux étapes où l'écran commun le
 * montre déjà ; rien sur les autres équipes.
 */
export interface SurenchereJoueur {
  mode: 'telephones';
  serveur_ms: number;
  /** `themes`, `sujet`, `chrono` ou `podium` (`packages/game`, pilotage de la Surenchère). */
  etape: string | null;
  passage_id: string | null;
  chrono_depart_ms: number | null;
  chrono_duree_s: number | null;
  theme: string | null;
  sujet: string | null;
  capitaine: boolean;
  /** Sans équipe, le joueur regarde. */
  equipe: boolean;
  mots: MotJoueur[];
  /** Au podium : le rang de l'équipe (absent sans mot validé) et ses points. */
  rang: number | null;
  points: number | null;
}

/**
 * Le blind test vu par un téléphone (2026-11-15) : l'étape, le titre en cours, qui a la main et
 * si l'équipe du joueur peut buzzer. Jamais la musique ni la réponse.
 */
export interface BlindJoueur {
  /** `pret`, `ecoute`, `buzz`, `pause`, `karaoke` ou `revele` (`packages/game`, blind test). */
  etape: string | null;
  titre: number | null;
  /** Le nombre de titres, sans le bonus. */
  titres: number;
  /** Le titre en cours est le bonus (2026-11-29) ; absent sans la migration. */
  bonus?: boolean;
  /** Le numéro de l'équipe du joueur, `null` sans équipe. */
  equipe: number | null;
  /** L'équipe qui a la main, pendant `buzz`. */
  buzz: number | null;
  /**
   * Celui qui a buzzé, pendant `buzz` (2026-12-15) : son prénom, et `moi` si c'est ce joueur.
   * Absents sans la migration, `null` pour un buzz de la régie.
   */
  buzz_prenom?: string | null;
  moi?: boolean;
  trouve_par: number | null;
  /** Le prénom de celui qui a trouvé ; absent sans la migration du 2026-12-15. */
  trouve_prenom?: string | null;
  bloquee: boolean;
  /**
   * Pendant l'écoute, buzzers ouverts : tout joueur d'une équipe qui a encore la main (le
   * capitaine seul avant la migration du 2026-12-15).
   */
  peut_buzzer: boolean;
  /**
   * Pendant l'écoute, l'instant (heure de la base) où les buzzers s'ouvrent, après le temps
   * d'écoute minimal (2026-12-13) ; `null` hors écoute, absent sans la migration.
   */
  buzz_ouvre_ms?: number | null;
}

/** Portrait mystère (2026-11-18), ce que voit un téléphone : jamais la cible ni la carte noire. */
export interface PortraitJoueur {
  mode: 'voix' | 'telephones';
  serveur_ms: number;
  /** `pret`, `vote`, `tour`, `revele` ou `noire` (`packages/game`, pilotage du Portrait mystère). */
  etape: string | null;
  cible: number | null;
  cibles: number;
  /** Le tour en cours (les indices donnés), 0 avant le premier. */
  tour: number;
  chrono_depart_ms: number | null;
  chrono_duree_s: number | null;
  equipe: number | null;
  capitaine: boolean;
  eliminee: boolean;
  /** Le tour où l'équipe a trouvé cette cible, `null` sinon. */
  trouvee: number | null;
  /** La carte votée par l'équipe pour ce tour, `null` sinon. */
  vote: number | null;
  peut_voter: boolean;
  cartes: { nom: string | null; retournee: boolean }[];
}

export interface MotJoueur {
  id: string;
  mot: string;
  refuse: boolean;
}

/**
 * Le photo challenge vu par un téléphone : les thèmes dans sa langue et l'heure d'envoi de la
 * photo de son équipe pour chacun. Aucune image ne descend vers un téléphone.
 */
export interface PhotosJoueur {
  closes: boolean;
  themes: { theme_id: string; theme: string | null; envoyee_le: number | null }[];
}

/**
 * Une ligne du classement au téléphone (2026-11-23), une fois le podium montré par le grand écran :
 * sa place à l'écran, l'équipe, ses points. `ex_aequo` signale une égalité sans changer l'ordre.
 */
export interface LigneClassement {
  rang: number;
  numero: number;
  nom: string;
  points: number;
  ex_aequo: boolean;
  /**
   * Vrai pour le podium, faux pour un classement entre deux jeux (2026-12-13). Absent d'une ligne
   * publiée avant : c'était un podium.
   */
  final?: boolean;
}

export interface EtatJoueur {
  joueur: {
    id: string;
    prenom: string;
    langue: Langue;
    capitaine: boolean;
    /** Autorisé à la régie à ajouter des invités sans téléphone. */
    peut_ajouter: boolean;
    /** S'est proposé comme capitaine à l'inscription (lot 14). */
    volontaire?: boolean;
    /** Nom d'équipe proposé par un volontaire, jusqu'au premier jeu commencé. */
    nom_propose?: string | null;
  };
  evenement: {
    /** Canal du signal temps réel de la salle ; ne donne accès à rien d'autre. */
    id: string;
    code: string;
    statut: 'preparation' | 'repetition' | 'en_cours' | 'termine';
    langues: Langue[];
    photos_closes: boolean;
    /** Le bouton « Message pour le grand écran » ; absent sans la migration du 2026-11-15. */
    messages_ouverts?: boolean;
    /** Le bouton « Donner mon avis » ; absent sans la migration du 2026-11-18. */
    avis_ouverts?: boolean;
    /**
     * Seuls les capitaines sont en direct (2026-12-01, `lib/direct.ts`). Posé par le serveur, pas
     * par la base ; absent d'habitude.
     */
    capitaines_en_direct?: true;
  };
  equipe: {
    id: string;
    numero: number;
    nom: string;
    points: number;
    /** La régie a bloqué le nom : le capitaine ne peut plus le changer. */
    nom_fige?: boolean;
    /** Les prénoms de son équipe (audit du 2026-11-18) ; absents sans la migration. */
    membres?: { prenom: string; capitaine: boolean }[];
  } | null;
  /** `options` : celles de la manche ; le téléphone n'y lit que les groupes du Ciné-mime (2026-12-15). */
  manche: { jeu: GameCode; ordre: number; options?: Record<string, unknown> | null } | null;
  prochaine: { jeu: GameCode; ordre: number } | null;
  /** Les jeux de la soirée, dans l'ordre : la page d'explication de l'inscription (lot 14). */
  programme?: GameCode[];
  quiz: QuizJoueur | null;
  /** Surenchère en mode téléphones ; absent sans la migration du 2026-11-08. */
  surenchere?: SurenchereJoueur | null;
  /** Blind test ; absent sans la migration du 2026-11-16. */
  blind?: BlindJoueur | null;
  /** Portrait mystère ; absent sans la migration du 2026-11-19. */
  portrait?: PortraitJoueur | null;
  /** Tournoi du gobelet : son seul match ; absent sans la migration du 2026-11-23. */
  tournoi?: TournoiJoueur | null;
  /** `null` tant que la soirée n'a pas de manche photo. */
  photos: PhotosJoueur | null;
  /** `null` tant que le podium n'a pas été entièrement montré ; absent sans la migration. */
  classement?: LigneClassement[] | null;
  /** L'avis déjà donné par ce joueur ; absent sans la migration du 2026-11-18. */
  avis?: AvisDuJoueur | null;
  /** Sa carte « Faisons connaissance » (2026-11-18) ; absente sans la migration. */
  carte?: CarteDuJoueur | null;
}

/** Réponses d'erreur des routes de la partie : le client les traduit. */
export type ErreurPartie = 'code_inconnu' | 'complet' | 'langue' | 'prenom' | 'serveur';

/** Refus d'une réponse au quiz, dans l'ordre où la base les vérifie. */
export type RefusQuiz = 'session' | 'fermee' | 'spectateur' | 'elimine' | 'deja';

/** Refus d'une mise en mode jetons, dans l'ordre où la base les vérifie. */
export type RefusMise = 'session' | 'fermee' | 'capitaine' | 'deja' | 'temps' | 'invalide';

/**
 * Refus d'un buzz du blind test : quelqu'un a buzzé avant, l'extrait est fini, l'écoute minimale
 * n'est pas atteinte, l'équipe est bloquée, ou le joueur n'a pas d'équipe.
 */
export type RefusBuzz = 'session' | 'equipe' | 'tard' | 'tot' | 'bloquee';

/** Refus d'un vote du Portrait mystère (2026-11-18), dans l'ordre où la base les vérifie. */
export type RefusPortrait = 'session' | 'capitaine' | 'ferme' | 'eliminee' | 'trouve' | 'carte';

/** Refus d'un mot de la Surenchère, dans l'ordre où la base les vérifie. */
export type RefusMot = 'session' | 'fermee' | 'capitaine' | 'mot' | 'trop' | 'doublon';

/** Refus d'un envoi photo. Tous définitifs, sauf `serveur` : la file d'attente réessaiera. */
export type RefusPhoto = 'session' | 'capitaine' | 'close' | 'theme' | 'fichier';

/** Plafond d'une photo compressée, sous la limite du bucket (5 Mo) et du corps Vercel (4,5 Mo). */
export const TAILLE_MAX_PHOTO = 4 * 1024 * 1024;
