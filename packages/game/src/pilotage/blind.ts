/**
 * Pilotage du Blind test (2026-11-15), un titre par passage :
 *
 *   pret ──lancer──▶ ecoute ──buzz──▶ buzz ──bonne──▶ karaoke ──couper──▶ revele
 *                      ▲                │
 *                      └──relancer── pause ◀──mauvaise
 *   ecoute, pause ──reveler──▶ revele
 *   ecoute (extrait fini), pause, revele (personne n'a trouvé) ──chanter──▶ karaoke
 *
 * `ecoute` : la musique joue sur l'écran commun, le chrono de la salle montre ce qui reste de
 * l'extrait ; tant qu'il court, tout joueur d'une équipe qui a encore la main peut buzzer (côté
 * base, `buzzer_blind`, qui fait la même transition ; le capitaine seul jusqu'au 2026-12-15) ; la
 * régie peut buzzer pour une équipe (invité sans téléphone, téléphone en panne). `buzz` : la
 * musique s'arrête, celui qui a buzzé a 7 s pour répondre à voix haute, la régie juge. Une
 * mauvaise réponse bloque toute son équipe sur ce titre, et la musique ne reprend que
 * quand la régie la relance, là où elle s'était arrêtée. `karaoke` (2026-11-23) : la bonne réponse
 * donne ses points et la chanson repart là où le buzz l'a coupée, paroles à l'écran, jusqu'à ce que
 * la régie la coupe en fondu. Personne n'a trouvé (2026-11-29) : la régie choisit, révéler le titre
 * ou le faire chanter, sans aucun point.
 */

import type { Chrono } from './transition';

export type EtapeBlind = 'pret' | 'ecoute' | 'buzz' | 'pause' | 'karaoke' | 'revele';

/** Un titre trouvé : le barème du Mime et des survivants du quiz. */
export const POINTS_BLIND = 100;
/** Le temps de réponse de celui qui a buzzé, à voix haute. */
export const REPONSE_BLIND_S = 7;
/** Durée d'écoute d'un titre, réglable à la préparation. */
export const EXTRAIT_BLIND_DEFAUT_S = 30;
export const EXTRAIT_BLIND_MIN_S = 10;
export const EXTRAIT_BLIND_MAX_S = 90;
/**
 * Le temps d'écoute avant que les buzzers s'ouvrent (2026-12-13) : au mariage du 5/12, les
 * capitaines buzzaient avant que la salle ait entendu la musique. Réglable à la préparation ;
 * la base le fait respecter (`buzzer_blind`). Le buzz de secours de la régie n'y est pas soumis.
 */
export const ECOUTE_MIN_DEFAUT_S = 5;
export const ECOUTE_MIN_MIN_S = 0;
export const ECOUTE_MIN_MAX_S = 15;
/** Nombre de titres d'une manche, choisi à la préparation. */
export const TITRES_BLIND_MIN = 3;
export const TITRES_BLIND_MAX = 20;
export const TITRES_BLIND_DEFAUT = 8;
/**
 * Le chrono du karaoké n'est jamais affiché : c'est l'instant de départ qui compte (un second écran
 * ou un rechargement retombe à la même seconde). Sa durée n'est qu'un plafond, la régie coupe avant.
 */
export const KARAOKE_MAX_S = 600;

export type ActionBlind =
  | { type: 'lancer' }
  | { type: 'buzz'; equipe: number }
  | { type: 'bonne' }
  | { type: 'mauvaise' }
  | { type: 'relancer' }
  | { type: 'reveler' }
  | { type: 'chanter' }
  | { type: 'couper' };

/** Ce qu'un titre garde de son déroulé (le résultat du passage). */
export interface ResultatBlind {
  /** L'écoute déjà faite, chrono arrêté : la musique reprend de là. */
  ecouteMs: number;
  /** Les équipes (numéros) qui ont mal répondu sur ce titre : elles ne buzzent plus. */
  bloquees: number[];
  /** L'équipe qui a la main, pendant `buzz`. */
  buzz: number | null;
  /**
   * Le joueur qui a buzzé, pendant `buzz` (2026-12-15) : c'est lui qui répond. Écrit par la base
   * (`buzzer_blind`, prénom recopié au buzz) ; `null` pour un buzz de la régie.
   */
  buzzPar: JoueurBuzz | null;
  /** L'équipe qui a trouvé, une fois révélé. */
  trouvePar: number | null;
  /** Le prénom de celui qui a trouvé ; `null` si c'est la régie qui avait buzzé pour l'équipe. */
  trouvePrenom: string | null;
}

/** Qui a buzzé : son identifiant de joueur et son prénom. */
export interface JoueurBuzz {
  id: string;
  prenom: string;
}

export const RESULTAT_BLIND_VIDE: ResultatBlind = {
  ecouteMs: 0,
  bloquees: [],
  buzz: null,
  buzzPar: null,
  trouvePar: null,
  trouvePrenom: null,
};

export interface EtatBlind {
  etape: EtapeBlind;
  resultat: ResultatBlind;
  extraitS: number;
  /** Les équipes en jeu (numéros), celles qui ont des joueurs. */
  equipes: readonly number[];
  /** Le temps écoulé sur le chrono de la salle au moment de l'appui. */
  ecouleMs: number;
}

export interface TransitionBlind {
  etape: EtapeBlind;
  chrono: Chrono;
  resultat: ResultatBlind;
  /** Les points donnés par cette touche, par numéro d'équipe. */
  points?: Record<number, number>;
}

/** Ce qui reste de l'extrait à écouter, en ms. */
export function resteExtraitMs(extraitS: number, ecouteMs: number): number {
  return Math.max(0, extraitS * 1000 - ecouteMs);
}

/** L'écoute faite à l'instant de l'appui : ce qui était fait, plus le chrono en cours. */
function ecouteA(etat: EtatBlind): number {
  if (etat.etape !== 'ecoute') return etat.resultat.ecouteMs;
  const reste = resteExtraitMs(etat.extraitS, etat.resultat.ecouteMs);
  return etat.resultat.ecouteMs + Math.min(Math.max(0, etat.ecouleMs), reste);
}

/** Une équipe peut-elle buzzer sur ce titre ? Elle est en jeu et n'a pas déjà mal répondu. */
export function peutBuzzer(etat: Pick<EtatBlind, 'resultat' | 'equipes'>, equipe: number): boolean {
  return etat.equipes.includes(equipe) && !etat.resultat.bloquees.includes(equipe);
}

export function actionsBlind(etat: EtatBlind): ActionBlind['type'][] {
  switch (etat.etape) {
    case 'pret':
      return ['lancer'];
    case 'ecoute': {
      const ouvert = ecouteA(etat) < etat.extraitS * 1000;
      return ouvert ? ['buzz', 'reveler'] : ['reveler', 'chanter'];
    }
    case 'buzz':
      return ['bonne', 'mauvaise'];
    case 'pause': {
      const reste = resteExtraitMs(etat.extraitS, etat.resultat.ecouteMs) > 0;
      const quelquUn = etat.equipes.some((e) => peutBuzzer(etat, e));
      return reste && quelquUn ? ['relancer', 'reveler', 'chanter'] : ['reveler', 'chanter'];
    }
    case 'karaoke':
      return ['couper'];
    case 'revele':
      // Un titre trouvé a déjà eu son karaoké.
      return etat.resultat.trouvePar === null ? ['chanter'] : [];
  }
}

/** La durée du chrono d'écoute : ce qui reste de l'extrait, en secondes entières (1 au moins). */
const chronoEcoute = (extraitS: number, ecouteMs: number): Chrono => ({
  demarrer: Math.max(1, Math.ceil(resteExtraitMs(extraitS, ecouteMs) / 1000)),
});

export function appliquerBlind(etat: EtatBlind, action: ActionBlind): TransitionBlind {
  if (!actionsBlind(etat).includes(action.type)) {
    throw new Error(`Blind test : « ${action.type} » impossible à l'étape « ${etat.etape} ».`);
  }
  const r = etat.resultat;
  switch (action.type) {
    case 'lancer':
    case 'relancer':
      return {
        etape: 'ecoute',
        chrono: chronoEcoute(etat.extraitS, r.ecouteMs),
        resultat: { ...r, buzz: null, buzzPar: null },
      };
    case 'buzz':
      if (!peutBuzzer(etat, action.equipe)) {
        throw new Error(`Blind test : l'équipe ${action.equipe} n'a plus la main.`);
      }
      return {
        etape: 'buzz',
        chrono: { demarrer: REPONSE_BLIND_S },
        resultat: { ...r, ecouteMs: ecouteA(etat), buzz: action.equipe, buzzPar: null },
      };
    case 'bonne':
      return r.buzz === null
        ? {
            etape: 'revele',
            chrono: 'arreter',
            resultat: { ...r, trouvePar: null, trouvePrenom: null },
            points: {},
          }
        : {
            etape: 'karaoke',
            chrono: { demarrer: KARAOKE_MAX_S },
            resultat: {
              ...r,
              buzz: null,
              buzzPar: null,
              trouvePar: r.buzz,
              trouvePrenom: r.buzzPar?.prenom ?? null,
            },
            points: { [r.buzz]: POINTS_BLIND },
          };
    case 'couper':
      // Les points sont déjà donnés : cette touche n'en porte aucun.
      return { etape: 'revele', chrono: 'arreter', resultat: r };
    case 'mauvaise':
      return {
        etape: 'pause',
        chrono: 'arreter',
        resultat: {
          ...r,
          buzz: null,
          buzzPar: null,
          bloquees:
            r.buzz === null || r.bloquees.includes(r.buzz) ? r.bloquees : [...r.bloquees, r.buzz],
        },
      };
    case 'reveler':
      return {
        etape: 'revele',
        chrono: 'arreter',
        resultat: {
          ...r,
          ecouteMs: ecouteA(etat),
          buzz: null,
          buzzPar: null,
          trouvePar: null,
          trouvePrenom: null,
        },
      };
    case 'chanter':
      // Personne n'a trouvé : la chanson repart là où l'écoute s'est arrêtée, sans aucun point.
      return {
        etape: 'karaoke',
        chrono: { demarrer: KARAOKE_MAX_S },
        resultat: {
          ...r,
          ecouteMs: ecouteA(etat),
          buzz: null,
          buzzPar: null,
          trouvePar: null,
          trouvePrenom: null,
        },
      };
  }
}

/**
 * Où en est l'extrait, en ms depuis le début du fichier : le début choisi à la préparation, plus
 * l'écoute déjà faite, plus celle en cours. Deux écrans, ou un écran rechargé, reprennent ainsi à
 * la même seconde.
 */
export function positionExtraitMs(
  debutS: number,
  resultat: Pick<ResultatBlind, 'ecouteMs'>,
  etape: EtapeBlind,
  ecouleMs: number,
  extraitS: number,
): number {
  const enCours =
    etape === 'ecoute'
      ? Math.min(Math.max(0, ecouleMs), resteExtraitMs(extraitS, resultat.ecouteMs))
      : 0;
  return Math.max(0, debutS) * 1000 + resultat.ecouteMs + enCours;
}

/** Le temps d'écoute minimal d'une manche (`options.ecoute_min_s`), lu sans confiance. */
export function ecouteMinDe(options: Record<string, unknown>): number {
  const brut = options['ecoute_min_s'];
  return typeof brut === 'number' && Number.isInteger(brut)
    ? Math.min(ECOUTE_MIN_MAX_S, Math.max(ECOUTE_MIN_MIN_S, brut))
    : ECOUTE_MIN_DEFAUT_S;
}

/**
 * L'instant où les buzzers s'ouvrent, pendant l'écoute : le départ du chrono, plus ce qui manque
 * encore d'écoute au minimum. Après une relance, l'écoute déjà faite l'a atteint : tout de suite.
 * La même règle que `buzzer_blind` en base.
 */
export function ouvertureBuzzMs(departMs: number, ecouteMs: number, ecouteMinS: number): number {
  return departMs + Math.max(0, ecouteMinS * 1000 - Math.max(0, ecouteMs));
}

/**
 * Où en est la chanson pendant le karaoké, en ms depuis le début du fichier : là où le buzz l'a
 * coupée, plus le temps écoulé depuis la bonne réponse. Sans le plafond de l'extrait : elle continue.
 */
export function positionKaraokeMs(
  debutS: number,
  resultat: Pick<ResultatBlind, 'ecouteMs'>,
  ecouleMs: number,
): number {
  return Math.max(0, debutS) * 1000 + resultat.ecouteMs + Math.max(0, ecouleMs);
}

/** Le résultat d'un passage tel que la base le garde (clés en snake_case), lu sans confiance. */
export function resultatBlindDe(brut: Record<string, unknown> | null | undefined): ResultatBlind {
  const nombre = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const texte = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v : null);
  const bloquees = Array.isArray(brut?.['bloquees'])
    ? (brut['bloquees'] as unknown[]).flatMap((v) => (nombre(v) === null ? [] : [v as number]))
    : [];
  const par = brut?.['buzz_par'];
  const buzzPar =
    par !== null && typeof par === 'object' && !Array.isArray(par)
      ? (() => {
          const { id, prenom } = par as Record<string, unknown>;
          const i = texte(id);
          const p = texte(prenom);
          return i && p ? { id: i, prenom: p } : null;
        })()
      : null;
  return {
    ecouteMs: Math.max(0, nombre(brut?.['ecoute_ms']) ?? 0),
    bloquees,
    buzz: nombre(brut?.['buzz']),
    buzzPar,
    trouvePar: nombre(brut?.['trouve_par']),
    trouvePrenom: texte(brut?.['trouve_prenom']),
  };
}

/** Le même, prêt à écrire en base. */
export function resultatBlindVers(r: ResultatBlind): Record<string, unknown> {
  return {
    ecoute_ms: r.ecouteMs,
    bloquees: r.bloquees,
    buzz: r.buzz,
    buzz_par: r.buzzPar,
    trouve_par: r.trouvePar,
    trouve_prenom: r.trouvePrenom,
  };
}
