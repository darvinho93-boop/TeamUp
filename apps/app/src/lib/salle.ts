/**
 * L'état de la salle tel que `etat_ecran` le renvoie : ce que l'écran commun affiche et ce
 * que la régie pilote. Les secrets n'y figurent qu'à l'étape qui les montre (sauf en régie).
 */

import type { GameCode, StatutManche, StatutPassage } from '@teamup/game';
import type { MessageSalle } from './messages';
import type { Langue } from './partie';
import type { MatchSalle } from './tournoi';

export type Scene =
  | 'ouverture'
  | 'accueil'
  | 'equipes'
  | 'programme'
  | 'intro'
  | 'jeu'
  | 'scores'
  | 'connaissance'
  | 'bonus'
  | 'podium'
  | 'instagram'
  | 'cloture';

export type Valeurs = Record<string, unknown>;
export type ParLangue = Partial<Record<Langue, Valeurs>>;

export interface PassageSalle {
  id: string;
  ordre: number;
  statut: StatutPassage;
  equipe_id: string | null;
  points: number | null;
  resultat: Valeurs;
  contenu_id: string | null;
  public: ParLangue;
  secret: ParLangue | null;
  /** Quiz : réponses reçues des téléphones pour cette question. */
  reponses?: number | null;
  /** Quiz en mode jetons : la mise de chaque équipe (par numéro), en direct. */
  mises?: Record<string, MiseSalle> | null;
  /** Photo : les photos du thème (régie toujours, écran une fois la diffusion lancée). */
  photos?: PhotoSalle[] | null;
  /** Surenchère en mode téléphones : les mots de chaque équipe (par numéro). */
  mots?: Record<string, MotsEquipeSalle> | null;
  /**
   * Portrait mystère, cible en cours : les votes du tour par numéro d'équipe, la carte (0 à 24)
   * pour la régie, `true` (« a voté ») pour l'écran.
   */
  votes?: Record<string, number | true> | null;
  /** Ciné-mime : la vidéo de la scène (bucket privé « extraits »), lue par `extraitDe`. */
  extrait?: { chemin: string; duree_ms: number } | null;
}

/** La grille d'un Portrait mystère (2026-11-18). */
export interface GrilleSalle {
  /** Les 25 noms, dans les langues de la soirée (`{ fr: { nom } }`). */
  cartes: ParLangue[];
  /** Les contenus des 25 cartes : la régie seulement. */
  ids: string[] | null;
  /** La carte noire : la régie, puis l'écran une fois montrée (étape « noire ») ou le jeu fini. */
  noire: number | null;
  /** Les cibles révélées : id du passage → position de la carte retournée. */
  retournees: Record<string, number>;
}

/**
 * Les mots d'une équipe sur un thème (Surenchère en mode téléphones, 2026-11-08). `valides` (les
 * mots non rayés) toujours ; `liste` à l'écran seulement une fois le chrono écoulé, à la régie
 * toujours. Les mots masqués (rayés pendant le chrono) ne sortent que vers la régie.
 */
export interface MotsEquipeSalle {
  valides: number;
  liste: MotSalle[] | null;
}

export interface MotSalle {
  id: string;
  mot: string;
  refuse: boolean;
  /** Rayé pendant le chrono : jamais montré à l'écran. */
  masque: boolean;
}

export interface MiseSalle {
  /** Les jetons posés sur A, B, C et D. */
  repartition: [number, number, number, number];
  valide: boolean;
  /** Rouverte par la régie après le chrono. */
  debloquee: boolean;
}

export interface PhotoSalle {
  equipe_id: string;
  /** Chemin dans le bucket privé : l'image passe par une URL signée (session animateur). */
  chemin: string;
  envoyee_ms: number;
  gagnante: boolean;
}

export interface MancheSalle {
  id: string;
  jeu: GameCode;
  ordre: number;
  statut: StatutManche;
  options: Valeurs;
  /** Quiz en mode téléphone : survivants par numéro d'équipe, comptés par la base. */
  survivants?: Record<string, number> | null;
  /** Quiz en mode jetons : jetons de départ et restants par numéro d'équipe, comptés par la base. */
  jetons?: Record<string, { depart: number; restants: number }> | null;
  /** La photo de fond du jeu (bucket privé « fonds ») ; absente sans la migration 20261117090000. */
  fond?: string | null;
  /** Portrait mystère : la grille ; absente avant la préparation ou sans la migration. */
  grille?: GrilleSalle | null;
  passages: PassageSalle[];
}

export interface EquipeSalle {
  id: string;
  numero: number;
  nom: string;
  points: number;
  joueurs: number;
  prenoms: string[];
  /** Prénom du capitaine ; absent tant que la base n'a pas la migration du 2026-10-09. */
  capitaine?: string | null;
  /** Le téléphone du capitaine a donné signe de vie (30 s) ; migration du 2026-10-18. */
  capitaine_connecte?: boolean;
}

/** Le dernier tirage d'une carte : l'équipe célébrée, ses points sur ce jeu, et la carte. */
export interface ConnaissanceSalle {
  tirage_id: string;
  manche_id: string | null;
  jeu: GameCode | null;
  equipe: { id: string; numero: number; nom: string };
  points: number;
  /** Nulle : aucune carte autorisée, l'équipe est célébrée seule. */
  carte: {
    joueur_id: string;
    prenom: string;
    age: number | null;
    metier: string | null;
    anecdote: string | null;
  } | null;
  membres: { prenom: string; capitaine: boolean }[];
}

/**
 * Le tournoi du gobelet (2026-11-21), pour la manche à l'écran : la séquence en cours et la fin du
 * tableau (quarts, demi-finales, finale). Avant le tirage, `tours` et `sequence` sont nuls.
 */
export interface TournoiSalle {
  gobelets: number | null;
  joueurs: number | null;
  tours: number | null;
  sequence: number | null;
  /** Le tour de la séquence en cours. */
  tour: number | null;
  /** Il reste au moins un match à appeler. */
  reste: boolean;
  en_lice: number | null;
  matchs: MatchSalle[];
  tableau: MatchSalle[];
}

export interface EtatSalle {
  serveur_ms: number;
  evenement: {
    id: string;
    code: string;
    langues: Langue[];
    statut: 'preparation' | 'repetition' | 'en_cours' | 'termine';
    client_nom: string;
    creneau_minutes: number;
    photos_closes: boolean;
    /**
     * Chemin du logo du partenaire dans le bucket « logos » (`urlLogo`), ou `null`. Absent sans
     * la migration du 2026-11-11 : le haut de l'écran reste comme avant.
     */
    logo_partenaire?: string | null;
  };
  pilotage: {
    scene: Scene;
    manche_id: string | null;
    passage_id: string | null;
    etape: string | null;
    indices: number;
    chrono_depart_ms: number | null;
    chrono_duree_s: number | null;
    version: string;
  };
  /** Réglage du son de la salle ; absent tant que la base n'a pas la migration du 2026-10-10. */
  son?: { actif: boolean; volume: number };
  /** Plateau (2026-11-19) : le dernier son demandé par la régie (boîte à sons), à l'heure de la
   * base. Absent sans la migration 20261121090000. */
  bruitage?: { son: string; a_ms: number } | null;
  /** L'habillage du plateau (halo, ronds en fond) ; actif sans la migration. */
  habillage?: boolean;
  /** Les fonds musicaux pendant les jeux (2026-11-28) ; actifs sans la migration. */
  musique_jeux?: boolean;
  /** Membres des équipes à l'écran ; absent sans la migration du 2026-10-17 (« tous »). */
  membres_mode?: 'tous' | 'carrousel';
  /**
   * Messages sur le grand écran : l'écran, les récents non retirés ; la régie, les derniers,
   * retirés compris. Absents sans la migration du 2026-11-15 : ni bulle, ni panneau.
   */
  messages?: MessageSalle[];
  /** Les joueurs peuvent écrire sur le grand écran ; absent sans la migration (ouverts). */
  messages_ouverts?: boolean;
  /** Avis des joueurs : ouverts par la régie, et combien sont reçus. Absent sans la migration
   * du 2026-11-18 : ni panneau, ni invitation à l'écran. */
  avis?: { ouverts: boolean; recus: number };
  /**
   * Cartes « Faisons connaissance » (2026-11-18) : le dernier tirage. Hors régie, seulement à la
   * scène `connaissance`. Absent sans la migration.
   */
  connaissance?: ConnaissanceSalle | null;
  /** La régie seule : les cartes prêtes à être tirées (autorisées, non écartées). */
  cartes_pretes?: number | null;
  /** Le tournoi du gobelet, si c'est la manche à l'écran. Absent sans la migration. */
  tournoi?: TournoiSalle | null;
  equipes: EquipeSalle[];
  joueurs: number;
  /**
   * Les prénoms de tous les joueurs, équipe ou non, par ordre d'arrivée : la page du QR code les
   * fait défiler. Absent sans la migration du 2026-11-04 : le bandeau ne s'affiche pas.
   */
  prenoms?: string[];
  connectes: number;
  programme: MancheSalle[];
}

export function mancheCourante(etat: EtatSalle): MancheSalle | null {
  return etat.programme.find((m) => m.id === etat.pilotage.manche_id) ?? null;
}

export function passageCourant(etat: EtatSalle): PassageSalle | null {
  const id = etat.pilotage.passage_id;
  return etat.programme.flatMap((m) => m.passages).find((p) => p.id === id) ?? null;
}

export function equipeDe(etat: EtatSalle, id: string | null): EquipeSalle | null {
  return etat.equipes.find((e) => e.id === id) ?? null;
}

/** Classement : points décroissants, numéro d'équipe en cas d'égalité. */
export function classement(etat: EtatSalle): EquipeSalle[] {
  return [...etat.equipes].sort((a, b) => b.points - a.points || a.numero - b.numero);
}

/** Temps écoulé sur le chrono de la salle, à l'horloge de la base (`decalageMs` = base − local). */
export function ecouleMs(etat: EtatSalle, decalageMs: number, maintenant = Date.now()): number {
  const depart = etat.pilotage.chrono_depart_ms;
  return depart === null ? 0 : Math.max(0, maintenant + decalageMs - depart);
}

/**
 * Points communs : l'instant de chaque indice donné (ms depuis le lancement), gardé dans le
 * résultat du passage pendant qu'il se joue. Le temps de jeu s'en déduit (`tempsDeJeu`).
 */
export function indicesMsDe(passage: PassageSalle | null): number[] {
  const instants = passage?.resultat['indices_ms'];
  return Array.isArray(instants) ? instants.filter((i): i is number => typeof i === 'number') : [];
}

/** Un champ texte d'un contenu, dans chaque langue de l'événement qui l'a. */
export function texteParLangue(
  valeurs: ParLangue | null,
  cle: string,
  langues: readonly Langue[],
): { langue: Langue; texte: string }[] {
  if (!valeurs) return [];
  return langues.flatMap((langue) => {
    const texte = valeurs[langue]?.[cle];
    return typeof texte === 'string' && texte ? [{ langue, texte }] : [];
  });
}
