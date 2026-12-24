/**
 * Une touche de la régie, traduite en écriture pour `enregistrer_etape`.
 *
 * Fonction pure : la régie l'applique à l'état qu'elle affiche, avec les règles de
 * packages/game, puis écrit directement sous la session de l'animateur. La base garde le
 * dernier mot : RLS (ses événements seulement), version (un état périmé est refusé, donc un
 * double appui ne compte jamais deux fois) et heure de départ des chronos posée par elle.
 * Écrire depuis le navigateur épargne un aller-retour par le serveur de l'app : c'est ce qui
 * tient l'écran projeté à jour en moins d'une seconde.
 */

import {
  appliquerBlind,
  appliquerCinemime,
  appliquerDuel,
  appliquerMime,
  appliquerPhoto,
  appliquerPointsCommuns,
  appliquerPortrait,
  resultatPortraitDe,
  resultatPortraitVers,
  totalPortrait,
  type ActionPortrait,
  type EtapePortrait,
  type ModePortrait,
  appliquerQuiz,
  appliquerSurenchere,
  appliquerTournoi,
  CHRONO_QUESTION_S,
  chronoCinemimeS,
  chronoMimeS,
  CHRONO_SURENCHERE_DEFAUT_S,
  CHRONO_SURENCHERE_TELEPHONES_DEFAUT_S,
  dureeExplicationS,
  DUREE_TIRAGE_S,
  MODES_QUIZ,
  MODES_SURENCHERE,
  passageSuivant,
  resultatBlindDe,
  resultatBlindVers,
  scriptExplication,
  EXTRAIT_BLIND_DEFAUT_S,
  KARAOKE_MAX_S,
  type ActionBlind,
  type ActionCinemime,
  type ActionDuel,
  type ActionMime,
  type ActionPhoto,
  type ActionPointsCommuns,
  type ActionQuiz,
  type ActionSurenchere,
  type ActionTournoi,
  type BetaDuel,
  type Chrono,
  type Duelliste,
  type EtapeBlind,
  type EtapeCinemime,
  type EtapeDuel,
  type EtapeMime,
  type EtapePhoto,
  type EtapePointsCommuns,
  type EtapeQuiz,
  type EtapeSurenchere,
  type EtapeTournoi,
  type GameCode,
  type GroupesCinemime,
  JETONS_PAR_QUESTION,
  type ModeExplication,
  type ModeQuiz,
  POINTS_PAR_JETON_PLACE,
  type ModeSurenchere,
  type ScoresParEquipe,
  type ScriptExplication,
} from '@teamup/game';
import { CONNAISSANCE_DUREE_S } from './cartes';
import { CLE_GROUPES } from './cinemime';
import { DUREE_DEVOILEMENT_MS } from './devoilement';
import { placeSansExemple } from './exemple';
import { extraitDe } from './extraits';
import { capitainesManquants, jetonsDeDepartDe, jetonsParQuestion } from './jetons';
import {
  chronoTourPortrait,
  elimineesDeLaManche,
  grillePrete,
  modeDuPortrait,
  positionsDuPassage,
  votesDuTour,
} from './portrait';
import {
  indicesMsDe,
  mancheCourante,
  passageCourant,
  type EtatSalle,
  type MancheSalle,
  type PassageSalle,
  type Scene,
} from './salle';
import { aUneExplication } from './reponses-expliquees';
import { estTournoi, etapeDeReprise } from './tournoi';

/** Une séquence du tournoi à ouvrir : ses matchs, dans l'ordre des postes. */
export interface SequenceAOuvrir {
  manche_id: string;
  numero: number;
  matchs: string[];
  gobelets: number;
}

export type Commande =
  | { type: 'scene'; scene: Exclude<Scene, 'intro' | 'jeu'> }
  | { type: 'intro'; mancheId: string }
  /**
   * Le Quiz et la Surenchère s'expliquent selon le mode qu'on va lancer ; les autres jeux n'en
   * ont qu'un.
   */
  | { type: 'expliquer'; mode?: ModeExplication }
  | { type: 'arreterExplication' }
  /** L'ordre tiré par la régie (lot 13) : les ids des passages de la manche, dans l'ordre. */
  | { type: 'tirerOrdre'; passages: string[] }
  /** Le mode du Quiz ou de la Surenchère, choisi au lancement de la manche. */
  /** `groupes` : ceux du Ciné-mime, tirés par la régie au lancement (2026-12-15). */
  | {
      type: 'commencer';
      mode?: ModeExplication;
      groupes?: GroupesCinemime;
    }
  | { type: 'pointsCommuns'; action: ActionPointsCommuns }
  | { type: 'quiz'; action: Exclude<ActionQuiz['type'], 'valider'> }
  | { type: 'survivants'; survivants: ScoresParEquipe }
  | { type: 'mime'; action: ActionMime }
  /** Ciné-mime (2026-11-20) : la scène muette, la chaîne, le verdict, la scène avec le son. */
  | { type: 'cinemime'; action: ActionCinemime }
  /** Ciné-mime : « Refaire les groupes », avant la scène ; toutes les équipes, déjà fusionnées. */
  | { type: 'groupesCinemime'; groupes: GroupesCinemime }
  /** Blind test (2026-11-15) ; `buzz` est le secours de la régie, le capitaine buzze en base. */
  | { type: 'blind'; action: ActionBlind }
  /** Portrait mystère (2026-11-18) ; les votes, eux, s'écrivent par leurs fonctions. */
  | { type: 'portrait'; action: ActionPortrait }
  | { type: 'duel'; action: ActionDuel }
  /**
   * Tournoi du gobelet (2026-11-21). `appeler` porte la séquence, `conclure` les points : la régie
   * les calcule sur le tableau relu, que l'état de la salle ne contient pas en entier.
   */
  | { type: 'tournoi'; action: ActionTournoi; sequence?: SequenceAOuvrir; points?: ScoresParEquipe }
  | {
      type: 'photo';
      action:
        Omit<Extract<ActionPhoto, { type: 'gagnante' }>, 'equipesAvecPhoto'> | { type: 'aucune' };
    }
  /** `bonus` : le titre bonus du Blind test tout de suite, avant les titres restants (2026-12-24). */
  | { type: 'suivant'; bonus?: true }
  /** Un passage de Points communs ou de Mime resté sans équipe (panne du 2026-10-31) : 0 point. */
  | { type: 'passer' }
  | { type: 'devoiler'; passageId: string }
  /**
   * À la voix, l'équipe du champion est connue à l'adjudication (2026-11-27) : elle part avec le
   * chrono, l'écran la nomme pendant le défi, et un rechargement de la régie ne la perd plus.
   */
  | { type: 'adjuger'; equipeChampion?: number }
  /** À la voix, pendant le chrono : corriger l'équipe annoncée à l'adjudication. */
  | { type: 'champion'; equipeChampion: number }
  | { type: 'verdict'; tenu: boolean; equipeChampion: number }
  /** Surenchère en mode téléphones : le podium du thème, d'après les mots non rayés. */
  | { type: 'classer' }
  /** Surenchère, un thème joué : son explication à l'écran (2026-12-04). */
  | { type: 'expliquerTheme' }
  | { type: 'retour' }
  | { type: 'terminer' }
  /** Le dévoilement animé des équipes formées (2026-11-04), rejouable. */
  | { type: 'devoilerEquipes' }
  /** Cartes « Faisons connaissance » (2026-11-18) : le dernier tirage, présenté à l'écran. */
  | { type: 'connaissance' }
  /**
   * Le bonus d'une soirée à thème (2026-11-28) : sa chanson en karaoké, quand la régie juge
   * l'ambiance bonne, puis coupée en fondu.
   */
  | { type: 'bonus'; etape: 'karaoke' | 'couper' };

export interface Ecriture {
  pilotage: {
    scene: Scene;
    manche_id: string | null;
    passage_id: string | null;
    etape: string | null;
    indices: number;
    chrono: 'garder' | 'arreter' | 'demarrer';
    chrono_duree_s?: number;
  };
  passage: {
    id: string;
    statut: 'en_cours' | 'termine';
    resultat?: object;
    points?: number;
  } | null;
  manche: { id: string; statut: 'en_cours' | 'terminee'; options?: object } | null;
  scores: { equipe_id: string; points: number; motif: string; manche_id: string }[];
  /** La première manche lancée fait passer la soirée « en cours » (les téléphones le voient). */
  ouvrirLaSoiree: boolean;
  /** Nouvel ordre des passages, écrit par `ordonner_passages` avant l'étape (lot 13). */
  ordre: { manche_id: string; passages: string[] } | null;
  /** Tournoi : la séquence appelée, écrite avec l'étape par `ouvrir_sequence`, d'un bloc. */
  sequence: SequenceAOuvrir | null;
}

/** Libellés du journal des points, dans la langue de la régie. */
export interface Motifs {
  pointsCommuns: (equipe: string) => string;
  tenu: string;
  rate: string;
  /** Surenchère en mode téléphones : le rang de l'équipe et ses mots validés. */
  podiumMots: (rang: number, mots: number) => string;
  quiz: (survivants: number) => string;
  /** Quiz en mode jetons : les jetons restants, comptés comme des survivants. */
  quizJetons: (jetons: number) => string;
  /** Variante « 10 par question » (2026-12-05) : les jetons bien placés sur tout le quiz. */
  quizJetonsPlaces?: (jetons: number) => string;
  mime: (equipe: string) => string;
  cinemime: (equipe: string) => string;
  photo: (equipe: string) => string;
  duel: (prenom: string, equipe: string) => string;
  /** Tournoi du gobelet : une ligne par équipe récompensée. */
  tournoi: (equipe: string) => string;
  /** Blind test : le numéro du titre trouvé. */
  blind: (titre: number) => string;
  /** Portrait mystère : le numéro de la cible et le tour où elle a été trouvée. */
  portrait: (cible: number, tour: number) => string;
}

/**
 * Explication animée (lot 12) : une étape de la scène intro, `explication` ou, pour le Quiz
 * en mode téléphone ou jetons, `explication-telephone` ou `explication-jetons`, pour la
 * Surenchère en mode téléphones, `explication-telephones`. Le chrono de la salle en donne le
 * départ.
 */
const ETAPE_EXPLICATION = 'explication';
type ModeExpliqueAPart = Exclude<ModeExplication, 'croix' | 'voix'>;
const ETAPES_EXPLICATION_MODE: Record<ModeExpliqueAPart, string> = {
  telephone: 'explication-telephone',
  jetons: 'explication-jetons',
  'jetons-question': 'explication-jetons-question',
  telephones: 'explication-telephones',
  tournoi: 'explication-tournoi',
};

/** Le mode qu'une étape d'explication présente (`croix` pour le script de base de chaque jeu). */
export function modeExpliqueDe(etape: string | null): ModeExplication {
  for (const [mode, nom] of Object.entries(ETAPES_EXPLICATION_MODE)) {
    if (etape === nom) return mode as ModeExpliqueAPart;
  }
  return 'croix';
}

/** Le script que l'écran doit jouer, ou `null` hors explication. */
export function scriptEnCours(
  jeu: GameCode | undefined,
  scene: Scene,
  etape: string | null,
): ScriptExplication | null {
  if (!jeu || scene !== 'intro') return null;
  if (etape === ETAPE_EXPLICATION) return scriptExplication(jeu);
  const mode = modeExpliqueDe(etape);
  if (mode === 'croix') return null;
  const script = scriptExplication(jeu, mode);
  // Le mode d'un autre jeu (une étape restée d'une explication du Quiz) : rien à jouer.
  return script === jeu ? null : script;
}

/** Tirage de l'ordre de passage en direct (lot 13) : une étape de l'intro, animée à l'écran. */
export const ETAPE_TIRAGE_ORDRE = 'tirage-ordre';

/**
 * Dévoilement des équipes (2026-11-04) : une étape de la scène Équipes, animée à l'écran tant que
 * le chrono de la salle court (`src/lib/devoilement.ts`). Rien en base ne la distingue d'une autre.
 */
export const ETAPE_FORMATION = 'formation';

/** Les jeux qui se jouent une équipe à la fois : leur ordre de passage se tire. */
export const jeuParEquipe = (jeu: string | undefined): boolean =>
  jeu === 'list2' || jeu === 'mime2' || jeu === 'cinemime';

/** Le chrono d'un passage de Mime : `options.chrono_s` s'il est posé, 2 min 30 sinon. */
export function chronoMime(manche: Pick<MancheSalle, 'options'>): number {
  return chronoMimeS(manche.options['chrono_s']);
}

/** Le chrono de la chaîne d'un Ciné-mime, réglé à la préparation. */
export function chronoCinemime(manche: Pick<MancheSalle, 'options'>): number {
  return chronoCinemimeS(manche.options['chrono_s']);
}

const estDuel = (jeu: string | undefined): jeu is BetaDuel => jeu === 'grab' || jeu === 'cup';

/** Les duellistes tirés pour ce passage, gardés dans son résultat. */
export function duellistesDe(resultat: Record<string, unknown>): [Duelliste, Duelliste] | null {
  const d = resultat['duellistes'];
  return Array.isArray(d) && d.length === 2 ? (d as [Duelliste, Duelliste]) : null;
}

/** Le mode d'un quiz, fixé à son lancement ; `null` avant, ou pour un autre jeu. */
export function modeDuQuiz(manche: MancheSalle): ModeQuiz | null {
  const mode = manche.options['mode'];
  return manche.jeu === 'qcm2' && (MODES_QUIZ as readonly unknown[]).includes(mode)
    ? (mode as ModeQuiz)
    : null;
}

/**
 * Le mode d'une Surenchère, fixé à son lancement : `voix` pour une manche lancée avant le mode
 * téléphones (sans `mode`), `null` avant le lancement ou pour un autre jeu.
 */
export function modeDeLaSurenchere(manche: MancheSalle): ModeSurenchere | null {
  if (manche.jeu !== 'enchere2' || manche.statut === 'a_venir') return null;
  const mode = manche.options['mode'];
  return (MODES_SURENCHERE as readonly unknown[]).includes(mode)
    ? (mode as ModeSurenchere)
    : 'voix';
}

/** Le chrono d'un thème de la Surenchère selon le mode (réglages de la préparation). */
export function chronoSurenchere(manche: MancheSalle, mode: ModeSurenchere | null): number {
  const reglage = manche.options[mode === 'telephones' ? 'chrono_telephones_s' : 'chrono_s'];
  if (typeof reglage === 'number') return reglage;
  return mode === 'telephones' ? CHRONO_SURENCHERE_TELEPHONES_DEFAUT_S : CHRONO_SURENCHERE_DEFAUT_S;
}

/**
 * Le chrono d'une question du Quiz : `options.chrono_s` de la manche s'il est posé (2 min pour le
 * Bar à jeux du 2026-11-14), sinon les 30 s de la spec. La base contrôle les réponses et les mises
 * sur la durée écrite au pilotage : elle suit d'elle-même.
 */
export function chronoQuiz(manche: MancheSalle): number {
  const reglage = manche.options['chrono_s'];
  return typeof reglage === 'number' && Number.isInteger(reglage) && reglage > 0
    ? reglage
    : CHRONO_QUESTION_S;
}

/**
 * Les survivants que l'app compte elle-même, par numéro d'équipe : ceux de la base au téléphone,
 * les jetons restants aux jetons (ils en tiennent lieu). `null` à la croix, que l'animateur
 * saisit, et quand l'état ne porte pas ce compte : on ne valide jamais des zéros par défaut.
 */
export function survivantsComptes(etat: EtatSalle, manche: MancheSalle): ScoresParEquipe | null {
  const mode = modeDuQuiz(manche);
  const { jetons, survivants } = manche;
  if (mode === 'jetons' && jetons) {
    return Object.fromEntries(
      etat.equipes.map((e) => [e.numero, jetons[String(e.numero)]?.restants ?? 0]),
    );
  }
  if (mode === 'telephone' && survivants) {
    return Object.fromEntries(
      etat.equipes.map((e) => [e.numero, survivants[String(e.numero)] ?? 0]),
    );
  }
  return null;
}

/**
 * Ce qu'un quiz attend encore pour donner ses points : `fin` (la dernière réponse est révélée,
 * il ne reste qu’à toucher « Terminer le quiz… ») ou `valider` (les survivants à valider) ;
 * `null` sinon. Tant qu'il en est là, la régie ne change pas de scène : le 2026-11-14, « Scores »
 * touché avant la validation a montré un classement à zéro, et les points du quiz n'ont jamais
 * été écrits. Entre deux questions, on montre les scores librement.
 */
export function quizEnSuspens(etat: EtatSalle): 'fin' | 'valider' | 'juger' | 'tour' | null {
  const manche = mancheCourante(etat);
  const { scene, etape, passage_id } = etat.pilotage;
  // Blind test : une équipe a buzzé, sa réponse attend la régie (2026-11-15).
  if (scene === 'jeu' && manche?.jeu === 'blind' && etape === 'buzz') return 'juger';
  // Portrait mystère : un tour de vote ouvert attend « Fin du tour », qui donne ses points.
  if (scene === 'jeu' && manche?.jeu === 'portrait' && etape === 'vote') return 'tour';
  if (scene !== 'jeu' || manche?.jeu !== 'qcm2') return null;
  if (etape === 'survivants') return 'valider';
  const reste = manche.passages.some((x) => x.id !== passage_id && x.statut !== 'termine');
  return etape === 'reponse' && !reste ? 'fin' : null;
}

/** Les touches qui font quitter le jeu en cours : une scène libre, un autre jeu, le dévoilement. */
export function quitteLeJeu(commande: Commande): boolean {
  return (
    commande.type === 'scene' ||
    commande.type === 'intro' ||
    commande.type === 'devoilerEquipes' ||
    commande.type === 'connaissance' ||
    commande.type === 'bonus'
  );
}

/** La durée d'écoute d'un titre du blind test (préparation), 30 s par défaut. */
export function extraitBlind(manche: Pick<MancheSalle, 'options'>): number {
  const reglage = manche.options['extrait_s'];
  return typeof reglage === 'number' && Number.isInteger(reglage) && reglage > 0
    ? reglage
    : EXTRAIT_BLIND_DEFAUT_S;
}

/** Les titres choisis à la préparation, un par passage dans l'ordre : musique et début (s). */
export function titresBlind(
  manche: Pick<MancheSalle, 'options'>,
): { musique: string | null; debutS: number }[] {
  const brut = manche.options['titres'];
  if (!Array.isArray(brut)) return [];
  return brut.map((t) => {
    const titre = (t ?? {}) as Record<string, unknown>;
    const debut = titre['debut_s'];
    return {
      musique: typeof titre['musique'] === 'string' && titre['musique'] ? titre['musique'] : null,
      debutS: typeof debut === 'number' && Number.isFinite(debut) && debut > 0 ? debut : 0,
    };
  });
}

/** Ce qu'il faut d'une manche pour numéroter ses passages (la préparation n'en lit pas plus). */
type MancheNumerotee = Pick<MancheSalle, 'options'> & {
  passages: readonly Pick<PassageSalle, 'ordre'>[];
};

/**
 * La place d'un titre du blind test. Le titre bonus (2026-11-29) est le dernier, quand la
 * préparation le dit (`options.bonus`) : il se joue comme les autres, qui se comptent sans lui.
 * L'exemple (2026-12-20, `lib/exemple.ts`) est le premier : lui ne rapporte rien.
 */
export function placeDuTitre(
  manche: MancheNumerotee,
  passage: Pick<PassageSalle, 'ordre'>,
): { bonus: boolean; exemple: boolean; n: number; total: number } {
  const aUnBonus = manche.options['bonus'] === true && manche.passages.length > 1;
  const dernier = Math.max(...manche.passages.map((p) => p.ordre));
  return {
    bonus: aUnBonus && passage.ordre === dernier,
    ...placeSansExemple(manche.options, passage.ordre, manche.passages.length - (aUnBonus ? 1 : 0)),
  };
}

/**
 * Le titre bonus, tant qu'il peut se jouer avant son tour (2026-12-24) : pas encore joué, et d'autres
 * titres attendent. `null` quand il vient de toute façon ensuite.
 */
export function bonusAvantSonTour(manche: MancheSalle): PassageSalle | null {
  const bonus = manche.passages.find((p) => placeDuTitre(manche, p).bonus);
  if (!bonus || bonus.statut === 'termine') return null;
  return passageSuivant(manche)?.id === bonus.id ? null : bonus;
}

/** La place d'une question du quiz : l'exemple d'abord s'il y en a un, puis 1, 2, 3… */
export function placeDeLaQuestion(
  manche: MancheNumerotee,
  passage: Pick<PassageSalle, 'ordre'>,
): { exemple: boolean; n: number; total: number } {
  return placeSansExemple(manche.options, passage.ordre, manche.passages.length);
}

/**
 * La question d'exemple du quiz, rayée du compte une fois montrée : la même écriture que
 * « Annuler la question », que la base ignore partout (jetons rendus, personne d'éliminé).
 */
const rayerExemple = (passage: PassageSalle): NonNullable<Ecriture['passage']> => ({
  id: passage.id,
  statut: 'termine',
  resultat: { annulee: true },
});

/** Les mots non rayés de chaque équipe sur ce thème, par numéro (Surenchère en mode téléphones). */
export function comptesDesMots(passage: PassageSalle): Record<number, number> {
  const comptes: Record<number, number> = {};
  for (const [numero, mots] of Object.entries(passage.mots ?? {})) {
    comptes[Number(numero)] = mots.valides;
  }
  return comptes;
}

/**
 * Une manche lancée dont tout est joué, mais pas terminée : la régie l'a quittée par une scène
 * libre (les scores, le programme) avant « Terminer la manche ». Il ne reste qu'à la terminer :
 * la présentation le propose, et « Commencer » n'y rejoue rien (un quiz validé ne se valide pas
 * deux fois). La Surenchère n'en a pas besoin : sa grille des thèmes garde « Terminer ».
 */
export function mancheATerminer(manche: MancheSalle): boolean {
  if (manche.statut !== 'en_cours' || manche.jeu === 'enchere2') return false;
  if (manche.jeu === 'qcm2') return manche.options['survivants'] !== undefined;
  return passageSuivant(manche) === null;
}

function chronoDe(chrono: Chrono): Pick<Ecriture['pilotage'], 'chrono' | 'chrono_duree_s'> {
  return typeof chrono === 'string'
    ? { chrono }
    : { chrono: 'demarrer', chrono_duree_s: chrono.demarrer };
}

/**
 * L'écriture qu'une commande produit sur cet état, ou `null` si elle est impossible ici.
 * `ecouleMs` : temps écoulé sur le chrono de la salle au moment de l'appui.
 */
export function calculerEtape(
  etat: EtatSalle,
  commande: Commande,
  ecouleMs: number,
  motifs: Motifs,
): Ecriture | null {
  const p = etat.pilotage;
  const manche = mancheCourante(etat);
  const passage = passageCourant(etat);
  const ecriture: Ecriture = {
    pilotage: {
      scene: p.scene,
      manche_id: p.manche_id,
      passage_id: p.passage_id,
      etape: p.etape,
      indices: p.indices,
      chrono: 'garder',
    },
    passage: null,
    manche: null,
    scores: [],
    ouvrirLaSoiree: false,
    ordre: null,
    sequence: null,
  };

  try {
    // Les points du quiz d'abord : la régie dit quoi toucher au lieu de changer de scène.
    if (quizEnSuspens(etat) && quitteLeJeu(commande)) return null;
    switch (commande.type) {
      case 'scene':
        ecriture.pilotage.scene = commande.scene;
        return ecriture;

      case 'devoilerEquipes':
        // Rejouer, c'est la même touche : un nouveau départ, posé par la base, relance tout.
        if (etat.equipes.length === 0) return null;
        ecriture.pilotage.scene = 'equipes';
        ecriture.pilotage.etape = ETAPE_FORMATION;
        Object.assign(ecriture.pilotage, chronoDe({ demarrer: DUREE_DEVOILEMENT_MS / 1000 }));
        return ecriture;

      case 'bonus':
        if (commande.etape === 'karaoke') {
          // La chanson part du début à l'heure posée par la base : le chrono (jamais affiché) ne sert
          // qu'à dater le départ, comme le karaoké du Blind test.
          ecriture.pilotage.scene = 'bonus';
          ecriture.pilotage.etape = 'karaoke';
          Object.assign(ecriture.pilotage, chronoDe({ demarrer: KARAOKE_MAX_S }));
          return ecriture;
        }
        // Couper : seulement une chanson qui joue ; le départ reste, l'écran s'efface en fondu.
        if (etat.pilotage.scene !== 'bonus' || etat.pilotage.etape !== 'karaoke') return null;
        ecriture.pilotage.etape = 'couper';
        return ecriture;

      case 'connaissance':
        // Un nouveau départ à chaque présentation : l'écran rejoue célébration et carte.
        ecriture.pilotage.scene = 'connaissance';
        ecriture.pilotage.etape = null;
        Object.assign(ecriture.pilotage, chronoDe({ demarrer: CONNAISSANCE_DUREE_S }));
        return ecriture;

      case 'intro': {
        const choisie = etat.programme.find((m) => m.id === commande.mancheId);
        if (!choisie || choisie.statut === 'terminee' || choisie.statut === 'annulee') return null;
        ecriture.pilotage = {
          scene: 'intro',
          manche_id: choisie.id,
          passage_id: null,
          etape: null,
          indices: 0,
          chrono: 'arreter',
        };
        return ecriture;
      }

      case 'expliquer': {
        if (p.scene !== 'intro' || !manche) return null;
        const voulu = commande.mode ?? 'croix';
        // Un mode qui n'est pas celui de ce jeu : son script de base.
        const aPart =
          voulu !== 'croix' &&
          voulu !== 'voix' &&
          scriptExplication(manche.jeu, voulu) !== manche.jeu
            ? voulu
            : null;
        const mode: ModeExplication = aPart ?? 'croix';
        // Rejouer, c'est la même touche : un nouveau départ, posé par la base.
        ecriture.pilotage.etape = aPart ? ETAPES_EXPLICATION_MODE[aPart] : ETAPE_EXPLICATION;
        Object.assign(
          ecriture.pilotage,
          chronoDe({ demarrer: dureeExplicationS(scriptExplication(manche.jeu, mode)) }),
        );
        return ecriture;
      }

      case 'arreterExplication':
        if (p.scene !== 'intro') return null;
        ecriture.pilotage.etape = null;
        ecriture.pilotage.chrono = 'arreter';
        return ecriture;

      case 'tirerOrdre': {
        if (p.scene !== 'intro' || !manche || !jeuParEquipe(manche.jeu)) return null;
        if (manche.statut !== 'a_venir' || manche.passages.some((pa) => pa.statut !== 'a_venir')) {
          return null;
        }
        const attendus = new Set(manche.passages.map((pa) => pa.id));
        const recus = new Set(commande.passages);
        if (
          recus.size !== commande.passages.length ||
          recus.size !== attendus.size ||
          commande.passages.some((id) => !attendus.has(id))
        ) {
          return null;
        }
        ecriture.pilotage.etape = ETAPE_TIRAGE_ORDRE;
        Object.assign(ecriture.pilotage, chronoDe({ demarrer: DUREE_TIRAGE_S }));
        ecriture.ordre = { manche_id: manche.id, passages: commande.passages };
        return ecriture;
      }

      case 'commencer': {
        if (!manche || manche.statut === 'terminee' || manche.statut === 'annulee') return null;
        if (mancheATerminer(manche)) return null;
        // Une manche reprise (quittée en cours de jeu) garde le mode choisi à son lancement.
        const modeFixe = manche.statut === 'en_cours' ? modeDuQuiz(manche) : null;
        const modeSurenchereFixe = modeDeLaSurenchere(manche);
        const base = {
          ...ecriture.pilotage,
          scene: 'jeu' as const,
          indices: 0,
          chrono: 'arreter' as const,
        };
        if (manche.jeu === 'enchere2') {
          ecriture.pilotage = { ...base, passage_id: null, etape: 'themes' };
        } else if (jeuParEquipe(manche.jeu)) {
          const premier = passageSuivant(manche);
          if (!premier) return null;
          ecriture.pilotage = { ...base, passage_id: premier.id, etape: 'pret' };
          ecriture.passage = { id: premier.id, statut: 'en_cours' };
        } else if (manche.jeu === 'photo2') {
          // La diffusion : le premier thème à l'écran. La base clôt les envois à cet instant.
          const premier = passageSuivant(manche);
          if (!premier) return null;
          ecriture.pilotage = { ...base, passage_id: premier.id, etape: 'theme' };
          ecriture.passage = { id: premier.id, statut: 'en_cours' };
        } else if (manche.jeu === 'blind') {
          // Tout joueur qui a une équipe buzze (2026-12-15) : rien à vérifier avant de lancer. La
          // régie buzze pour une équipe dont un invité n'a pas de téléphone.
          const premier = passageSuivant(manche);
          if (!premier) return null;
          ecriture.pilotage = { ...base, passage_id: premier.id, etape: 'pret' };
          ecriture.passage = { id: premier.id, statut: 'en_cours' };
        } else if (manche.jeu === 'portrait') {
          // La grille d'abord : 25 cartes, chaque cible dedans, une carte noire à part.
          const premier = passageSuivant(manche);
          if (!premier) return null;
          if (manche.statut === 'a_venir' && !grillePrete(manche)) return null;
          ecriture.pilotage = { ...base, passage_id: premier.id, etape: 'pret' };
          ecriture.passage = { id: premier.id, statut: 'en_cours' };
        } else if (estTournoi(manche)) {
          // Un seul passage pour tout le tableau ; une reprise retombe où en était le tournoi.
          const premier = passageSuivant(manche);
          if (!premier) return null;
          ecriture.pilotage = {
            ...base,
            passage_id: premier.id,
            etape: etapeDeReprise(etat.tournoi),
          };
          ecriture.passage = { id: premier.id, statut: 'en_cours' };
        } else if (estDuel(manche.jeu)) {
          // Un passage par duel : on commence par tirer les duellistes.
          const premier = passageSuivant(manche);
          if (!premier) return null;
          ecriture.pilotage = { ...base, passage_id: premier.id, etape: 'tirage' };
          ecriture.passage = { id: premier.id, statut: 'en_cours' };
        } else if (manche.jeu === 'qcm2') {
          // La question attend « Afficher » pour s'ouvrir : elle reste à venir jusque-là.
          const premiere = passageSuivant(manche);
          const derniereJouee = manche.passages
            .filter((x) => x.statut === 'termine')
            .sort((a, b) => b.ordre - a.ordre)[0];
          // « Terminer le quiz ici » déjà demandé : les questions restantes ne se jouent plus.
          const finDemandee = manche.options['fin'] === true;
          if (premiere && !finDemandee) {
            ecriture.pilotage = { ...base, passage_id: premiere.id, etape: 'pret' };
            // Quitté sur l'exemple révélé (les scores, par exemple) : il ne compte pas plus.
            const exemple = manche.passages.find(
              (x) => x.statut === 'termine' && placeDeLaQuestion(manche, x).exemple,
            );
            if (exemple && exemple.resultat['annulee'] !== true) {
              ecriture.passage = rayerExemple(exemple);
            }
          } else if (modeFixe && derniereJouee) {
            // Quitté après sa dernière question, avant la validation : on revient aux
            // survivants, sans quoi les points du quiz seraient perdus.
            ecriture.pilotage = { ...base, passage_id: derniereJouee.id, etape: 'survivants' };
          } else {
            return null;
          }
        } else {
          return null;
        }
        if (manche.jeu === 'enchere2') {
          // Le mode de la Surenchère se choisit au lancement (2026-11-08), la voix d'abord ; une
          // reprise le garde. Mode téléphones : un capitaine par équipe, comme pour les jetons.
          const voulu: ModeSurenchere = commande.mode === 'telephones' ? 'telephones' : 'voix';
          if (
            !modeSurenchereFixe &&
            voulu === 'telephones' &&
            capitainesManquants(etat).length > 0
          ) {
            return null;
          }
          ecriture.manche = {
            id: manche.id,
            statut: 'en_cours',
            ...(modeSurenchereFixe ? {} : { options: { mode: voulu } }),
          };
          ecriture.ouvrirLaSoiree = etat.evenement.statut === 'preparation';
          return ecriture;
        }
        if (manche.jeu === 'portrait') {
          // Le mode se choisit au lancement (2026-11-18), comme la Surenchère : la voix d'abord ;
          // au téléphone, un capitaine par équipe. Une reprise garde le mode choisi.
          const fixe = modeDuPortrait(manche);
          const voulu: ModePortrait = commande.mode === 'telephones' ? 'telephones' : 'voix';
          if (!fixe && voulu === 'telephones' && capitainesManquants(etat).length > 0) return null;
          ecriture.manche = {
            id: manche.id,
            statut: 'en_cours',
            ...(fixe ? {} : { options: { mode: voulu } }),
          };
          ecriture.ouvrirLaSoiree = etat.evenement.statut === 'preparation';
          return ecriture;
        }
        // « Mode jetons (10 par question) » (2026-12-05) : le mode jetons, dans sa variante.
        const parQuestion = commande.mode === 'jetons-question';
        const demande = parQuestion ? 'jetons' : commande.mode;
        const mode: ModeQuiz =
          modeFixe ??
          ((MODES_QUIZ as readonly unknown[]).includes(demande) ? (demande as ModeQuiz) : 'croix');
        // Mode jetons : chaque équipe mise par son capitaine ; toutes partent avec l'effectif de
        // la plus grande (2026-10-18). Une reprise ne refait ni ce contrôle ni ce compte.
        if (
          manche.jeu === 'qcm2' &&
          !modeFixe &&
          mode === 'jetons' &&
          capitainesManquants(etat).length > 0
        ) {
          return null;
        }
        ecriture.manche = {
          id: manche.id,
          statut: 'en_cours',
          // Le mode du quiz se choisit au lancement de la manche (spec v3), la croix d'abord ;
          // une reprise le garde, jetons de départ compris.
          // La variante est toujours écrite : une relance (`recommencer_manche`) garde les options.
          // Ciné-mime : les groupes tirés par la régie, s'il n'en avait pas encore.
          ...(manche.jeu === 'cinemime' && commande.groupes
            ? { options: { [CLE_GROUPES]: commande.groupes } }
            : {}),
          ...(manche.jeu === 'qcm2' && !modeFixe
            ? {
                options:
                  mode === 'jetons'
                    ? {
                        mode,
                        jetons: parQuestion ? JETONS_PAR_QUESTION : jetonsDeDepartDe(etat),
                        par_question: parQuestion,
                      }
                    : { mode },
              }
            : {}),
        };
        ecriture.ouvrirLaSoiree = etat.evenement.statut === 'preparation';
        return ecriture;
      }

      case 'pointsCommuns': {
        if (manche?.jeu !== 'list2' || !passage) return null;
        const suite = appliquerPointsCommuns(
          {
            etape: p.etape as EtapePointsCommuns,
            indices: p.indices,
            indicesMs: indicesMsDe(passage),
          },
          commande.action,
          ecouleMs,
        );
        Object.assign(ecriture.pilotage, {
          etape: suite.etat.etape,
          indices: suite.etat.indices,
          ...chronoDe(suite.chrono),
        });
        if (commande.action === 'lancer') {
          // Un passage relancé repart d'un résultat vide : pas d'indice hérité d'un premier essai.
          ecriture.passage = { id: passage.id, statut: 'en_cours', resultat: {} };
        }
        if (commande.action === 'indice') {
          // L'instant de l'indice : l'écran et la régie en déduisent la reprise du chrono.
          ecriture.passage = {
            id: passage.id,
            statut: 'en_cours',
            resultat: { indices_ms: suite.etat.indicesMs },
          };
        }
        if (suite.points !== undefined && suite.resultat) {
          ecriture.passage = {
            id: passage.id,
            statut: 'termine',
            resultat: suite.resultat,
            points: suite.points,
          };
          const equipe = etat.equipes.find((e) => e.id === passage.equipe_id);
          if (equipe && suite.points > 0) {
            ecriture.scores.push({
              equipe_id: equipe.id,
              points: suite.points,
              motif: motifs.pointsCommuns(equipe.nom),
              manche_id: manche.id,
            });
          }
        }
        return ecriture;
      }

      case 'suivant': {
        const fini =
          (manche?.jeu === 'list2' && (p.etape === 'trouve' || p.etape === 'echec')) ||
          (manche?.jeu === 'mime2' && (p.etape === 'trouve' || p.etape === 'rate')) ||
          (manche?.jeu === 'cinemime' &&
            (p.etape === 'trouve' || p.etape === 'rate' || p.etape === 'revue')) ||
          (manche?.jeu === 'photo2' && (p.etape === 'gagnante' || p.etape === 'aucune')) ||
          (estDuel(manche?.jeu) && p.etape === 'gagne') ||
          (manche?.jeu === 'blind' && p.etape === 'revele') ||
          (manche?.jeu === 'portrait' && p.etape === 'revele');
        // Blind test, un titre pas encore lancé : on peut lui passer devant avec le bonus, ou garder
        // le bonus pour la fin si on vient de l'appeler (2026-12-24).
        const bonus = manche?.jeu === 'blind' ? bonusAvantSonTour(manche) : null;
        const surLeBonus = bonus !== null && bonus.id === passage?.id;
        const enAttente = p.etape === 'pret' && (commande.bonus ? bonus !== null : surLeBonus);
        if (!manche || (!fini && !enAttente)) return null;
        if (commande.bonus && surLeBonus) return null;
        const suivant = commande.bonus ? bonus : passageSuivant(manche);
        if (!suivant) return null;
        Object.assign(ecriture.pilotage, {
          passage_id: suivant.id,
          etape: manche.jeu === 'photo2' ? 'theme' : estDuel(manche.jeu) ? 'tirage' : 'pret',
          indices: 0,
          chrono: 'arreter',
        });
        ecriture.passage = { id: suivant.id, statut: 'en_cours' };
        return ecriture;
      }

      case 'passer': {
        // L'équipe du passage a été supprimée : on le clôt sans points et on revient à l'intro,
        // d'où « Commencer » reprend au passage suivant ; ou, s'il n'en reste pas, la manche finit.
        const courant = passageCourant(etat);
        if (!manche || !courant || !jeuParEquipe(manche.jeu)) return null;
        if (etat.equipes.some((e) => e.id === courant.equipe_id)) return null;
        ecriture.passage = {
          id: courant.id,
          statut: 'termine',
          resultat: { passe: true },
          points: 0,
        };
        const reste = manche.passages.some((pa) => pa.id !== courant.id && pa.statut !== 'termine');
        if (!reste) ecriture.manche = { id: manche.id, statut: 'terminee' };
        ecriture.pilotage = {
          scene: reste ? 'intro' : 'programme',
          manche_id: reste ? manche.id : null,
          passage_id: null,
          etape: null,
          indices: 0,
          chrono: 'arreter',
        };
        return ecriture;
      }

      case 'quiz':
      case 'survivants': {
        if (manche?.jeu !== 'qcm2' || !passage) return null;
        const { exemple } = placeDeLaQuestion(manche, passage);
        // L'exemple ne finit pas un quiz : les vraies questions attendent.
        if (exemple && commande.type === 'quiz' && commande.action === 'fin') return null;
        const suivante = manche.passages
          .filter((x) => x.id !== passage.id && x.statut !== 'termine')
          .sort((a, b) => a.ordre - b.ordre)[0];
        // Au téléphone et aux jetons, l’app compte : « Terminer le quiz et donner les points » emporte ce compte et
        // donne les points du même geste (2026-11-15). À la croix, l'animateur saisit puis valide.
        const comptes =
          commande.type === 'quiz' && commande.action === 'fin'
            ? survivantsComptes(etat, manche)
            : null;
        const action: ActionQuiz =
          commande.type === 'survivants'
            ? { type: 'valider', survivants: commande.survivants }
            : comptes
              ? {
                  type: 'fin',
                  survivants: comptes,
                  // Variante « 10 par question » : 10 points par jeton bien placé (2026-12-05).
                  ...(jetonsParQuestion(manche) ? { parUnite: POINTS_PAR_JETON_PLACE } : {}),
                }
              : { type: commande.action };
        // Les propositions affichées une à une vivent dans `indices` (inutilisé par le quiz
        // jusque-là) ; le chrono lancé, c'est un départ posé par la base (2026-10-18).
        const suite = appliquerQuiz(
          {
            etape: p.etape as EtapeQuiz,
            resteDesQuestions: suivante !== undefined,
            propositions: p.indices,
            chronoLance: p.chrono_depart_ms !== null,
            explication: aUneExplication(passage.secret, etat.evenement.langues),
          },
          action,
        );
        const chronoQ = action.type === 'lancer' ? { demarrer: chronoQuiz(manche) } : suite.chrono;
        Object.assign(ecriture.pilotage, { etape: suite.etape, ...chronoDe(chronoQ) });
        if (suite.propositions !== undefined) ecriture.pilotage.indices = suite.propositions;
        switch (action.type) {
          case 'afficher':
            ecriture.passage = { id: passage.id, statut: 'en_cours' };
            break;
          case 'reveler':
            ecriture.passage = { id: passage.id, statut: 'termine', resultat: {} };
            break;
          case 'annuler':
            ecriture.passage = { id: passage.id, statut: 'termine', resultat: { annulee: true } };
            if (suite.etape === 'pret' && suivante) ecriture.pilotage.passage_id = suivante.id;
            break;
          case 'suivante':
            if (!suivante) return null;
            ecriture.pilotage.passage_id = suivante.id;
            if (exemple) ecriture.passage = rayerExemple(passage);
            break;
          case 'fin':
          case 'valider': {
            // `fin` se garde dans la manche : une reprise revient aux survivants au lieu d'ouvrir
            // la question suivante. Les survivants validés s'y gardent aussi, pour l'écran.
            const valides = suite.resultat?.survivants;
            ecriture.manche = {
              id: manche.id,
              statut: 'en_cours',
              options: {
                ...(action.type === 'fin' ? { fin: true } : {}),
                ...(valides ? { survivants: valides } : {}),
              },
            };
            for (const [numero, points] of Object.entries(suite.points ?? {})) {
              const equipe = etat.equipes.find((e) => e.numero === Number(numero));
              if (!equipe || points <= 0) continue;
              ecriture.scores.push({
                equipe_id: equipe.id,
                points,
                motif: (manche.options['mode'] !== 'jetons'
                  ? motifs.quiz
                  : jetonsParQuestion(manche)
                    ? (motifs.quizJetonsPlaces ?? motifs.quizJetons)
                    : motifs.quizJetons)(valides?.[Number(numero)] ?? 0),
                manche_id: manche.id,
              });
            }
            break;
          }
        }
        return ecriture;
      }

      case 'mime': {
        if (manche?.jeu !== 'mime2' || !passage) return null;
        const suite = appliquerMime(
          p.etape as EtapeMime,
          commande.action,
          ecouleMs,
          chronoMime(manche),
        );
        Object.assign(ecriture.pilotage, { etape: suite.etape, ...chronoDe(suite.chrono) });
        if (suite.points !== undefined && suite.resultat) {
          ecriture.passage = {
            id: passage.id,
            statut: 'termine',
            resultat: suite.resultat,
            points: suite.points,
          };
          const equipe = etat.equipes.find((e) => e.id === passage.equipe_id);
          if (equipe && suite.points > 0) {
            ecriture.scores.push({
              equipe_id: equipe.id,
              points: suite.points,
              motif: motifs.mime(equipe.nom),
              manche_id: manche.id,
            });
          }
        }
        return ecriture;
      }

      case 'cinemime': {
        if (manche?.jeu !== 'cinemime' || !passage) return null;
        // Sans sa vidéo (contenu retiré), la scène ne se montre pas : le verdict reste possible.
        const extrait = extraitDe(passage.extrait);
        if (!extrait && commande.action !== 'trouve' && commande.action !== 'rate') return null;
        const suite = appliquerCinemime(
          {
            etape: p.etape as EtapeCinemime,
            extraitMs: extrait?.dureeMs ?? 0,
            chronoS: chronoCinemime(manche),
            ecouleMs,
          },
          commande.action,
        );
        Object.assign(ecriture.pilotage, { etape: suite.etape, ...chronoDe(suite.chrono) });
        if (suite.points !== undefined && suite.resultat) {
          ecriture.passage = {
            id: passage.id,
            statut: 'termine',
            resultat: suite.resultat,
            points: suite.points,
          };
          const equipe = etat.equipes.find((e) => e.id === passage.equipe_id);
          if (equipe && suite.points > 0) {
            ecriture.scores.push({
              equipe_id: equipe.id,
              points: suite.points,
              motif: motifs.cinemime(equipe.nom),
              manche_id: manche.id,
            });
          }
        }
        return ecriture;
      }

      case 'groupesCinemime': {
        // Avant la scène seulement : les groupes de l'équipe qui joue ne bougent plus ensuite.
        if (manche?.jeu !== 'cinemime' || manche.statut !== 'en_cours') return null;
        if (p.scene !== 'jeu' || p.etape !== 'pret') return null;
        ecriture.manche = {
          id: manche.id,
          statut: 'en_cours',
          options: { [CLE_GROUPES]: commande.groupes },
        };
        return ecriture;
      }

      case 'tournoi': {
        if (!manche || !passage || !estTournoi(manche)) return null;
        const suite = appliquerTournoi(p.etape as EtapeTournoi, commande.action, {
          sequenceJugee: (etat.tournoi?.matchs ?? []).every((m) => m.gagnant !== null),
          resteAJouer: etat.tournoi?.reste ?? false,
        });
        Object.assign(ecriture.pilotage, { etape: suite.etape, ...chronoDe(suite.chrono) });
        if (commande.action === 'appeler') {
          if (!commande.sequence) return null;
          ecriture.sequence = commande.sequence;
        }
        if (commande.action === 'conclure') {
          if (!commande.points) return null;
          ecriture.passage = {
            id: passage.id,
            statut: 'termine',
            points: Object.values(commande.points).reduce((a, b) => a + b, 0),
          };
          for (const [numero, points] of Object.entries(commande.points)) {
            const equipe = etat.equipes.find((e) => e.numero === Number(numero));
            if (!equipe || points <= 0) continue;
            ecriture.scores.push({
              equipe_id: equipe.id,
              points,
              motif: motifs.tournoi(equipe.nom),
              manche_id: manche.id,
            });
          }
        }
        return ecriture;
      }

      case 'duel': {
        if (!estDuel(manche?.jeu) || !manche || !passage) return null;
        const suite = appliquerDuel(
          manche.jeu,
          p.etape as EtapeDuel,
          commande.action,
          duellistesDe(passage.resultat),
        );
        Object.assign(ecriture.pilotage, { etape: suite.etape, ...chronoDe(suite.chrono) });
        if (commande.action.type === 'tirer' && suite.resultat) {
          ecriture.passage = { id: passage.id, statut: 'en_cours', resultat: suite.resultat };
        }
        if (suite.points && suite.resultat && suite.resultat.gagnant !== undefined) {
          const points = suite.points;
          const vainqueur = suite.resultat.duellistes[suite.resultat.gagnant];
          ecriture.passage = {
            id: passage.id,
            statut: 'termine',
            resultat: suite.resultat,
            points: Object.values(points).reduce((a, b) => a + b, 0),
          };
          for (const [numero, gagnes] of Object.entries(points)) {
            const equipe = etat.equipes.find((e) => e.numero === Number(numero));
            if (!equipe) continue;
            ecriture.scores.push({
              equipe_id: equipe.id,
              points: gagnes,
              motif: motifs.duel(vainqueur.prenom, equipe.nom),
              manche_id: manche.id,
            });
          }
        }
        return ecriture;
      }

      case 'blind': {
        if (manche?.jeu !== 'blind' || !passage) return null;
        const suite = appliquerBlind(
          {
            etape: p.etape as EtapeBlind,
            resultat: resultatBlindDe(passage.resultat),
            extraitS: extraitBlind(manche),
            equipes: etat.equipes.filter((e) => e.joueurs > 0).map((e) => e.numero),
            ecouleMs,
          },
          commande.action,
        );
        Object.assign(ecriture.pilotage, { etape: suite.etape, ...chronoDe(suite.chrono) });
        // L'exemple se joue comme un vrai titre, sans aucun point (2026-12-20).
        const place = placeDuTitre(manche, passage);
        const pointsDuTitre = place.exemple ? {} : (suite.points ?? {});
        const gagnes = Object.values(pointsDuTitre).reduce((a, b) => a + b, 0);
        // Le titre est joué dès la bonne réponse (2026-11-23) : le karaoké n'est que sa fête.
        const fini = suite.etape === 'revele' || suite.etape === 'karaoke';
        ecriture.passage = {
          id: passage.id,
          statut: fini ? 'termine' : 'en_cours',
          resultat: resultatBlindVers(suite.resultat),
          // « Couper » ne porte aucun point : ceux de la bonne réponse restent.
          ...(fini && commande.action.type !== 'couper' ? { points: gagnes } : {}),
        };
        for (const [numero, points] of Object.entries(pointsDuTitre)) {
          const equipe = etat.equipes.find((e) => e.numero === Number(numero));
          if (!equipe || points <= 0) continue;
          ecriture.scores.push({
            equipe_id: equipe.id,
            points,
            motif: motifs.blind(place.n),
            manche_id: manche.id,
          });
        }
        return ecriture;
      }

      case 'portrait': {
        if (manche?.jeu !== 'portrait' || !passage) return null;
        const positions = positionsDuPassage(manche, passage);
        if (!positions) return null;
        const reste = manche.passages.some((x) => x.id !== passage.id && x.statut !== 'termine');
        const suite = appliquerPortrait(
          {
            etape: p.etape as EtapePortrait,
            tour: p.indices,
            resultat: resultatPortraitDe(passage.resultat),
            equipes: etat.equipes.filter((e) => e.joueurs > 0).map((e) => e.numero),
            elimineesAvant: elimineesDeLaManche(manche, passage.id),
            cible: positions.cible,
            noire: positions.noire,
            votes: votesDuTour(passage),
            derniere: !reste,
            chronoTourS: chronoTourPortrait(manche),
          },
          commande.action,
        );
        Object.assign(ecriture.pilotage, {
          etape: suite.etape,
          indices: suite.tour,
          ...chronoDe(suite.chrono),
        });
        // La carte noire montrée en fin de jeu ne touche plus à la dernière cible, déjà révélée.
        if (commande.action.type !== 'noire') {
          const revele = suite.etape === 'revele';
          ecriture.passage = {
            id: passage.id,
            statut: revele ? 'termine' : 'en_cours',
            resultat: resultatPortraitVers(suite.resultat),
            ...(revele ? { points: totalPortrait(suite.resultat) } : {}),
          };
        }
        for (const [numero, points] of Object.entries(suite.points ?? {})) {
          const equipe = etat.equipes.find((e) => e.numero === Number(numero));
          if (!equipe || points <= 0) continue;
          ecriture.scores.push({
            equipe_id: equipe.id,
            points,
            motif: motifs.portrait(passage.ordre, suite.tour),
            manche_id: manche.id,
          });
        }
        return ecriture;
      }

      case 'photo': {
        if (manche?.jeu !== 'photo2' || !passage) return null;
        const avecPhoto = (passage.photos ?? []).flatMap((ph) => {
          const equipe = etat.equipes.find((e) => e.id === ph.equipe_id);
          return equipe ? [equipe.numero] : [];
        });
        const suite = appliquerPhoto(
          p.etape as EtapePhoto,
          commande.action.type === 'gagnante'
            ? { ...commande.action, equipesAvecPhoto: avecPhoto }
            : commande.action,
        );
        Object.assign(ecriture.pilotage, { etape: suite.etape, ...chronoDe(suite.chrono) });
        const points = Object.values(suite.points).reduce((a, b) => a + b, 0);
        ecriture.passage = { id: passage.id, statut: 'termine', resultat: suite.resultat, points };
        for (const [numero, gagnes] of Object.entries(suite.points)) {
          const equipe = etat.equipes.find((e) => e.numero === Number(numero));
          if (!equipe) continue;
          ecriture.scores.push({
            equipe_id: equipe.id,
            points: gagnes,
            motif: motifs.photo(equipe.nom),
            manche_id: manche.id,
          });
        }
        return ecriture;
      }

      case 'champion': {
        // Rien ne change que l'équipe gardée sur le passage : l'étape et le chrono restent.
        // Une manche lancée sans mode se joue à la voix.
        if (manche?.jeu !== 'enchere2' || modeDeLaSurenchere(manche) === 'telephones') return null;
        if (p.etape !== 'chrono' || !passage) return null;
        if (!etat.equipes.some((e) => e.numero === commande.equipeChampion)) return null;
        ecriture.passage = {
          id: passage.id,
          statut: 'en_cours',
          resultat: { equipe_champion: commande.equipeChampion },
        };
        return ecriture;
      }

      case 'devoiler':
      case 'adjuger':
      case 'verdict':
      case 'classer':
      case 'expliquerTheme':
      case 'retour': {
        if (manche?.jeu !== 'enchere2') return null;
        const modeS = modeDeLaSurenchere(manche);
        // Chaque mode n'a que ses touches : pas de verdict au téléphone, pas de podium à la voix.
        if (commande.type === 'verdict' && modeS === 'telephones') return null;
        if (commande.type === 'classer' && (modeS !== 'telephones' || !passage)) return null;
        const dejaJoues = manche.passages.filter((x) => x.statut === 'termine').map((x) => x.id);
        // L'équipe du champion joue forcément, même si personne ne l'a rejointe par téléphone.
        const equipesAvecJoueurs = [
          ...new Set([
            ...etat.equipes.filter((e) => e.joueurs > 0).map((e) => e.numero),
            ...(commande.type === 'verdict' ? [commande.equipeChampion] : []),
          ]),
        ];
        const action: ActionSurenchere =
          commande.type === 'devoiler'
            ? { type: 'devoiler', passageId: commande.passageId }
            : commande.type === 'adjuger'
              ? { type: 'adjuger', chronoS: chronoSurenchere(manche, modeS) }
              : commande.type === 'verdict'
                ? {
                    type: 'verdict',
                    tenu: commande.tenu,
                    equipeChampion: commande.equipeChampion,
                    equipesAvecJoueurs,
                  }
                : commande.type === 'classer' && passage
                  ? { type: 'classer', comptes: comptesDesMots(passage) }
                  : commande.type === 'expliquerTheme'
                    ? { type: 'expliquer' }
                    : { type: 'retour' };
        const suite = appliquerSurenchere(
          {
            etape: p.etape as EtapeSurenchere,
            passageId: p.passage_id,
            explication: aUneExplication(passage?.secret ?? null, etat.evenement.langues),
            expliquee: p.indices > 0,
          },
          action,
          dejaJoues,
        );
        Object.assign(ecriture.pilotage, {
          passage_id: suite.etat.passageId,
          etape: suite.etat.etape,
          ...chronoDe(suite.chrono),
          // L'explication montrée vit dans `indices` (inutilisé par la Surenchère) : 1 ou 0.
          indices: suite.etat.expliquee ? 1 : 0,
        });
        if (commande.type === 'devoiler') {
          ecriture.passage = { id: commande.passageId, statut: 'en_cours' };
        }
        if (
          commande.type === 'adjuger' &&
          modeS !== 'telephones' &&
          commande.equipeChampion !== undefined &&
          passage
        ) {
          if (!etat.equipes.some((e) => e.numero === commande.equipeChampion)) return null;
          ecriture.passage = {
            id: passage.id,
            statut: 'en_cours',
            resultat: { equipe_champion: commande.equipeChampion },
          };
        }
        if (suite.points && suite.resultat && passage) {
          const points = suite.points;
          ecriture.passage = {
            id: passage.id,
            statut: 'termine',
            resultat: suite.resultat,
            points: Object.values(points).reduce((a, b) => a + b, 0),
          };
          const resultat = suite.resultat;
          for (const [numero, gagnes] of Object.entries(points)) {
            const equipe = etat.equipes.find((e) => e.numero === Number(numero));
            if (!equipe) continue;
            ecriture.scores.push({
              equipe_id: equipe.id,
              points: gagnes,
              motif:
                'mode' in resultat
                  ? motifs.podiumMots(
                      resultat.rangs[Number(numero)] ?? 0,
                      resultat.comptes[Number(numero)] ?? 0,
                    )
                  : resultat.tenu
                    ? motifs.tenu
                    : motifs.rate,
              manche_id: manche.id,
            });
          }
        }
        return ecriture;
      }

      case 'terminer': {
        if (!manche) return null;
        ecriture.manche = { id: manche.id, statut: 'terminee' };
        // Plus de classement d'office (2026-10-22) : le programme, jeu coché ; la régie montre
        // le classement quand elle le décide.
        ecriture.pilotage = {
          scene: 'programme',
          manche_id: null,
          passage_id: null,
          etape: null,
          indices: 0,
          chrono: 'arreter',
        };
        return ecriture;
      }
    }
  } catch {
    // Les règles de packages/game refusent la touche à cette étape.
    return null;
  }
}
