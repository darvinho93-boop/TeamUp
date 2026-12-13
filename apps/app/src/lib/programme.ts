import { bornerGobelets, type ElementProgramme, type GameCode } from '@teamup/game';

/** Une manche telle que la préparation la connaît : son jeu, ses options, ses passages. */
export interface MancheAChiffrer {
  jeu: GameCode;
  options: Record<string, unknown>;
  passages: number;
  /** Tournoi du gobelet, avant son tirage : les joueurs qu'on attend. */
  joueursPrevus?: number;
}

/** Sans invités annoncés ni inscrits, un tournoi se chiffre sur quatre équipes de quatre. */
const JOUEURS_TOURNOI_DEFAUT = 16;

const nombre = (valeur: unknown, defaut: number) =>
  typeof valeur === 'number' && Number.isInteger(valeur) && valeur >= 0 ? valeur : defaut;

const positif = (valeur: unknown): number | undefined =>
  typeof valeur === 'number' && Number.isFinite(valeur) && valeur > 0 ? valeur : undefined;

/**
 * Le chrono d'une unité tel que réglé à la préparation (2026-12-13) ; `undefined` laisse la valeur
 * par défaut de `TEMPS_DES_JEUX`. La Surenchère compte le chrono de son mode, celui de la voix tant
 * qu'elle n'est pas lancée ; le Portrait mystère, ses trois tours de vote.
 */
export function chronoDeLaManche(
  jeu: GameCode,
  options: Record<string, unknown>,
): number | undefined {
  switch (jeu) {
    case 'qcm2':
    case 'cinemime':
      return positif(options['chrono_s']);
    case 'enchere2':
      return positif(
        options[options['mode'] === 'telephones' ? 'chrono_telephones_s' : 'chrono_s'],
      );
    case 'blind':
      return positif(options['extrait_s']);
    case 'portrait': {
      const tour = positif(options['chrono_s']);
      return tour === undefined ? undefined : 3 * tour;
    }
    default:
      return undefined;
  }
}

/** Traduit une manche en élément du budget de minutes (`dureeProgramme`, packages/game). */
export function elementDuProgramme(manche: MancheAChiffrer): ElementProgramme {
  const element = elementSansChrono(manche);
  const chronoS = chronoDeLaManche(manche.jeu, manche.options);
  return chronoS === undefined ? element : { ...element, chronoS };
}

function elementSansChrono({
  jeu,
  options,
  passages,
  joueursPrevus,
}: MancheAChiffrer): ElementProgramme {
  if (jeu === 'cup' && options['format'] === 'tournoi') {
    const joueurs = nombre(options['joueurs'], joueursPrevus || JOUEURS_TOURNOI_DEFAUT);
    return { jeu, joueurs: Math.max(2, joueurs), gobelets: bornerGobelets(options['gobelets']) };
  }
  switch (jeu) {
    case 'list2':
    case 'mime2':
    case 'cinemime':
      return { jeu, passages };
    case 'qcm2':
      return { jeu, questions: nombre(options['questions'], 4) };
    case 'enchere2':
      return { jeu, themes: passages || nombre(options['themes'], 3) };
    case 'photo2':
      return { jeu };
    case 'grab':
    case 'cup':
      return { jeu, duels: nombre(options['duels'], passages) };
    case 'blind':
      return { jeu, titres: passages || nombre(options['titres_n'], 8) };
    case 'portrait':
      return { jeu, cibles: passages || nombre(options['cibles_n'], 5) };
  }
}
