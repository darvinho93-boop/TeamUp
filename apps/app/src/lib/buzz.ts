/**
 * La lecture rapide d'un buzz par l'écran commun (Blind test, 2026-12-01). À 100 joueurs, relire
 * toute la soirée (`etat_ecran`) prenait près de 80 % du temps entre un buzz et l'écran : l'écran
 * lit d'abord les deux lignes que `buzzer_blind` écrit d'un bloc, coupe la musique et montre
 * l'équipe, et la relecture complète suit comme d'habitude.
 */

import { mancheCourante, type EtatSalle, type Valeurs } from './salle';

/** Les deux lignes, telles que l'écran les lit sous la session de l'animateur. */
export interface BuzzLu {
  pilotage: {
    scene: string;
    etape: string | null;
    passage_id: string | null;
    chrono_depart: string | null;
    chrono_duree_s: number | null;
    maj_le: string;
  };
  resultat: Valeurs;
}

/** Un buzz peut-il arriver ? La musique d'un titre joue : c'est le seul moment de lecture rapide. */
export function attendUnBuzz(etat: EtatSalle): boolean {
  const { scene, etape, passage_id } = etat.pilotage;
  return (
    scene === 'jeu' &&
    etape === 'ecoute' &&
    passage_id !== null &&
    mancheCourante(etat)?.jeu === 'blind'
  );
}

/**
 * L'état avec ce buzz, ou **le même objet** si la lecture n'en montre pas un pour le titre en
 * cours : toute autre nouveauté attend la relecture complète. Un buzz qui n'est pas plus récent que
 * l'état affiché est ignoré : une réponse lente, arrivée après une relance de la musique, ne doit
 * pas faire réapparaître l'ancien.
 */
export function avecLeBuzz(etat: EtatSalle, lu: BuzzLu): EtatSalle {
  const { pilotage, resultat } = lu;
  if (
    !attendUnBuzz(etat) ||
    pilotage.scene !== 'jeu' ||
    pilotage.etape !== 'buzz' ||
    pilotage.passage_id !== etat.pilotage.passage_id ||
    pilotage.chrono_depart === null ||
    !(Date.parse(pilotage.maj_le) > Date.parse(etat.pilotage.version)) ||
    typeof resultat['buzz'] !== 'number'
  )
    return etat;
  return {
    ...etat,
    pilotage: {
      ...etat.pilotage,
      etape: 'buzz',
      chrono_depart_ms: Date.parse(pilotage.chrono_depart),
      chrono_duree_s: pilotage.chrono_duree_s,
      version: pilotage.maj_le,
    },
    programme: etat.programme.map((manche) =>
      manche.id === etat.pilotage.manche_id
        ? {
            ...manche,
            passages: manche.passages.map((p) =>
              p.id === pilotage.passage_id ? { ...p, resultat } : p,
            ),
          }
        : manche,
    ),
  };
}
