/**
 * Durée d'un programme, face au créneau obtenu (spec v3, « Le budget de minutes »).
 *
 * Les jeux séquentiels coûtent un passage par équipe ; les autres coûtent selon leur
 * contenu (questions, thèmes, duels). Le calcul chiffre, il ne tranche rien : retirer un passage
 * ou un thème reste le choix de l'animateur.
 *
 * Revu le 2026-12-13, après le mariage du 5/12 : l'ancien calcul (le chrono de la fiche, plus
 * 15 %) prévoyait 45 min pour trois jeux qui en ont pris 94, et deux jeux ont sauté. Une unité
 * coûte désormais son chrono **tel que réglé** à la préparation, plus le temps mesuré hors chrono
 * (annonces, verdict, karaoké…) ; chaque jeu ajoute son ouverture (présentation, explication,
 * tirage de l'ordre). L'accueil se chiffre à part : le créneau ne compte que les jeux.
 */

import { FICHES, type GameCode } from './catalogue';
import { verifierEntierPositif } from './scores';
import { dureeTournoiS } from './tournoi';

/**
 * Part des transitions de l'ancien budget : ne sert plus qu'au tournoi du gobelet, dont la
 * séquence n'a pas encore été mesurée en soirée.
 */
export const PART_TRANSITIONS = 0.15;

/**
 * Ce qu'une unité prend autour de son chrono, mesuré en soirée (`commence_le` → `termine_le` des
 * manches, divisé par les passages joués), et le chrono par défaut quand la préparation n'en règle
 * pas. Mesures du 2026-12-13 : Blind test 125 s par titre, Ciné-mime 412 s par passage à 300 s de
 * chaîne et Surenchère à la voix 378 s par thème (mariage du 5/12) ; Surenchère aux téléphones
 * 409 s à 90 s et Quiz aux jetons 72 s à 20 s (Prop28, 6/12) ; Points communs 250 s et Quiz à la
 * croix 109 s (ATT4VU, 7/11). Sans mesure (Mime, Photo, Portrait, duels) : une estimation prudente.
 */
export const TEMPS_DES_JEUX: Readonly<Record<GameCode, { chronoS: number; horsChronoS: number }>> =
  {
    list2: { chronoS: FICHES.list2.chronoPassageS, horsChronoS: 120 },
    qcm2: { chronoS: 30, horsChronoS: 60 },
    enchere2: { chronoS: 60, horsChronoS: 300 },
    mime2: { chronoS: FICHES.mime2.chronoPassageS, horsChronoS: 60 },
    photo2: { chronoS: FICHES.photo2.chronoPassageS, horsChronoS: 45 },
    // L'extrait (30 s par défaut), les réponses, puis le karaoké d'un titre trouvé.
    blind: { chronoS: 30, horsChronoS: 95 },
    // Trois tours de vote (20 s par défaut), les indices et la révélation.
    portrait: { chronoS: 3 * 20, horsChronoS: 60 },
    // La chaîne (150 s par défaut) ; la scène (35 s environ) et le verdict hors chrono.
    cinemime: { chronoS: 150, horsChronoS: 112 },
    grab: { chronoS: FICHES.grab.chronoPassageS, horsChronoS: 30 },
    cup: { chronoS: FICHES.cup.chronoPassageS, horsChronoS: 45 },
  };

/** L'ouverture de chaque jeu : présentation, explication animée (30 à 50 s), tirage de l'ordre. */
export const OUVERTURE_JEU_S = 150;

/**
 * L'accueil, avant le premier jeu : inscription des invités et formation des équipes. Le 5/12,
 * 43 min pour 73 joueurs, inscriptions comprises pendant l'arrivée des invités.
 */
export const ACCUEIL_FIXE_S = 15 * 60;
export const ACCUEIL_PAR_INVITE_S = 20;

export type ElementProgramme = (
  | /** `passages` vaut le nombre d'équipes, sauf à ne faire jouer qu'une partie d'entre elles. */
    { jeu: 'list2' | 'mime2' | 'cinemime'; passages: number }
  | { jeu: 'qcm2'; questions: number }
  | { jeu: 'enchere2'; themes: number }
  /** La prise de vue dure toute la soirée ; seule la diffusion finale prend du créneau. */
  | { jeu: 'photo2' }
  | { jeu: 'grab' | 'cup'; duels: number }
  /** Le tournoi du gobelet (2026-11-21) : sa durée vient du tableau et des gobelets. */
  | { jeu: 'cup'; joueurs: number; gobelets: number }
  | { jeu: 'blind'; titres: number }
  | { jeu: 'portrait'; cibles: number }
) & {
  /** Le chrono d'une unité tel que réglé à la préparation ; à défaut, celui de `TEMPS_DES_JEUX`. */
  chronoS?: number;
};

export interface DureeProgramme {
  parJeu: { jeu: GameCode; secondes: number }[];
  /** Les unités des jeux séquentiels (un passage par équipe). */
  sequentielS: number;
  nonSequentielS: number;
  /** Les unités de tous les jeux : chronos et temps hors chrono. */
  jeuxS: number;
  /** Les ouvertures des jeux (`OUVERTURE_JEU_S` chacun). */
  ouverturesS: number;
  totalS: number;
  /** Total arrondi à la minute, comme les estimations de la spec. */
  totalMin: number;
  /** Présent quand un créneau est fourni et que le total le dépasse. */
  depassement?: { creneauMin: number; ecartMin: number };
}

function unites(element: Exclude<ElementProgramme, { gobelets: number }>): number {
  switch (element.jeu) {
    case 'list2':
    case 'mime2':
    case 'cinemime':
      return element.passages;
    case 'qcm2':
      return element.questions;
    case 'enchere2':
      return element.themes;
    case 'photo2':
      return 1;
    case 'grab':
    case 'cup':
      return element.duels;
    case 'blind':
      return element.titres;
    case 'portrait':
      return element.cibles;
  }
}

/** Le temps d'une unité de jeu : son chrono (réglé, ou par défaut), plus son temps hors chrono. */
export function dureeUniteS(element: ElementProgramme): number {
  const temps = TEMPS_DES_JEUX[element.jeu];
  const chrono =
    element.chronoS !== undefined && Number.isFinite(element.chronoS) && element.chronoS >= 0
      ? element.chronoS
      : temps.chronoS;
  return Math.round(chrono + temps.horsChronoS);
}

/** Le temps de jeu d'un élément, sans son ouverture : ce que mesurent `commence_le` → `termine_le`. */
export function dureeElement(element: ElementProgramme): number {
  if ('gobelets' in element) {
    return Math.round(dureeTournoiS(element.joueurs, element.gobelets) * (1 + PART_TRANSITIONS));
  }
  const n = unites(element);
  verifierEntierPositif(n, `Le nombre d'unités de ${element.jeu}`);
  return n * dureeUniteS(element);
}

/** L'accueil d'une soirée, avant le premier jeu, selon les invités attendus. */
export function dureeAccueilS(invites: number): number {
  return ACCUEIL_FIXE_S + Math.max(0, Math.round(invites)) * ACCUEIL_PAR_INVITE_S;
}

export function dureeProgramme(
  elements: readonly ElementProgramme[],
  options: { creneauMin?: number } = {},
): DureeProgramme {
  const parJeu = elements.map((e) => ({ jeu: e.jeu, secondes: dureeElement(e) }));
  const somme = (sequentiel: boolean) =>
    parJeu
      .filter((l) => FICHES[l.jeu].sequentiel === sequentiel)
      .reduce((t, l) => t + l.secondes, 0);

  const sequentielS = somme(true);
  const nonSequentielS = somme(false);
  const jeuxS = sequentielS + nonSequentielS;
  const ouverturesS = elements.length * OUVERTURE_JEU_S;
  const totalS = jeuxS + ouverturesS;
  const totalMin = Math.round(totalS / 60);

  const resultat: DureeProgramme = {
    parJeu,
    sequentielS,
    nonSequentielS,
    jeuxS,
    ouverturesS,
    totalS,
    totalMin,
  };
  const { creneauMin } = options;
  if (creneauMin !== undefined && totalS > creneauMin * 60) {
    resultat.depassement = { creneauMin, ecartMin: Math.ceil(totalS / 60 - creneauMin) };
  }
  return resultat;
}
