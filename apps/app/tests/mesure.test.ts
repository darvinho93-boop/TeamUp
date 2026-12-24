import { describe, expect, it } from 'vitest';
import {
  dureePrevueS,
  dureeReelleS,
  dureeSoireeS,
  mesureParJeu,
  resteDuProgramme,
  tauxConnexion,
  type MancheMesuree,
} from '../src/lib/mesure';
import { programmeVisible } from '../src/lib/programme';

const manche = (
  jeu: MancheMesuree['jeu'],
  passages: number,
  debut: string | null,
  fin: string | null,
  options: Record<string, unknown> = {},
): MancheMesuree => ({
  jeu,
  options,
  passages,
  commence_le: debut && `2026-10-03T${debut}:00Z`,
  termine_le: fin && `2026-10-03T${fin}:00Z`,
});

describe('durée prévue d’une manche', () => {
  it('compte ses unités au temps mesuré en soirée (2026-12-13)', () => {
    // Points communs : 250 s par passage (130 s de paliers, 120 s autour).
    expect(dureePrevueS(manche('list2', 4, null, null))).toBe(1000);
    // Tête, épaule, gobelet : 45 s de duel et 45 s de tirage et de verdict.
    expect(dureePrevueS(manche('cup', 3, null, null, { duels: 3 }))).toBe(270);
  });

  it('suit le chrono réglé à la préparation', () => {
    // Ciné-mime à 300 s de chaîne : 412 s par passage, comme au mariage du 5/12.
    expect(dureePrevueS(manche('cinemime', 6, null, null, { chrono_s: 300 }))).toBe(6 * 412);
    // Blind test, écoute de 30 s : 125 s par titre.
    expect(dureePrevueS(manche('blind', 10, null, null, { extrait_s: 30 }))).toBe(1250);
    // Surenchère aux téléphones : le chrono de son mode.
    expect(
      dureePrevueS(
        manche('enchere2', 3, null, null, {
          mode: 'telephones',
          chrono_s: 60,
          chrono_telephones_s: 90,
        }),
      ),
    ).toBe(3 * 390);
    // Portrait mystère : trois tours de vote.
    expect(dureePrevueS(manche('portrait', 2, null, null, { chrono_s: 30 }))).toBe(2 * (90 + 60));
  });
});

describe('ce qui reste du programme', () => {
  const p = (statut: 'a_venir' | 'en_cours' | 'termine') => ({ statut });

  it('compte les jeux à venir entiers, ouverture comprise', () => {
    expect(
      resteDuProgramme(
        [
          {
            jeu: 'blind',
            statut: 'a_venir',
            options: { extrait_s: 30 },
            passages: [p('a_venir'), p('a_venir')],
          },
        ],
        4,
      ),
    ).toBe(2 * 125 + 150);
  });

  it('ne compte du jeu en cours que ses passages pas terminés', () => {
    expect(
      resteDuProgramme(
        [
          {
            jeu: 'blind',
            statut: 'en_cours',
            options: { extrait_s: 30 },
            passages: [p('termine'), p('en_cours'), p('a_venir')],
          },
        ],
        4,
      ),
    ).toBe(2 * 125);
  });

  it('oublie les jeux terminés et annulés', () => {
    expect(
      resteDuProgramme(
        [
          { jeu: 'qcm2', statut: 'terminee', options: {}, passages: [p('termine')] },
          { jeu: 'qcm2', statut: 'annulee', options: {}, passages: [p('a_venir')] },
        ],
        4,
      ),
    ).toBe(0);
  });

  it('oublie un jeu bonus caché, jusqu’à son lancement ; la salle ne le voit pas non plus', () => {
    const bonus = {
      jeu: 'enchere2' as const,
      statut: 'a_venir' as const,
      options: { bonus_cache: true },
      passages: [p('a_venir')],
    };
    const lance = { ...bonus, statut: 'en_cours' as const };
    expect(resteDuProgramme([bonus], 4)).toBe(0);
    expect(resteDuProgramme([lance], 4)).toBeGreaterThan(0);
    expect(programmeVisible([bonus])).toEqual([]);
    expect(programmeVisible([lance])).toEqual([lance]);
  });

  it('compte le chrono réglé d’un Mime', () => {
    const mime = (options: Record<string, unknown>) =>
      dureePrevueS(manche('mime2', 1, null, null, options));
    expect(mime({ chrono_s: 210 }) - mime({})).toBe(60);
  });

  it('compte, avant la formation, un passage par équipe prévue', () => {
    expect(
      resteDuProgramme([{ jeu: 'list2', statut: 'a_venir', options: {}, passages: [] }], 6),
    ).toBe(6 * 250 + 150);
  });
});

describe('durée réelle', () => {
  it('se mesure entre le lancement et la fin d’une manche', () => {
    expect(dureeReelleS(manche('qcm2', 4, '21:00', '21:03'))).toBe(180);
    expect(dureeReelleS(manche('qcm2', 4, '21:00', null))).toBeNull();
  });

  it('va, pour la soirée, de la première manche lancée à la dernière terminée', () => {
    expect(
      dureeSoireeS([
        manche('list2', 4, '21:10', '21:20'),
        manche('qcm2', 4, '21:00', '21:04'),
        manche('mime2', 4, '21:25', null),
      ]),
    ).toBe(20 * 60);
    expect(dureeSoireeS([manche('list2', 4, null, null)])).toBeNull();
  });
});

describe('mesure par jeu', () => {
  it('fait la moyenne des manches terminées et l’écart au prévu', () => {
    const [quiz] = mesureParJeu([
      manche('qcm2', 4, '21:00', '21:03', { questions: 4 }),
      manche('qcm2', 4, '22:00', '22:05', { questions: 4 }),
      manche('qcm2', 4, '23:00', null, { questions: 4 }),
    ]);
    expect(quiz).toMatchObject({ jeu: 'qcm2', manches: 2, reelMoyenS: 240 });
    expect(quiz!.ecart).toBeCloseTo((240 - quiz!.prevuMoyenS) / quiz!.prevuMoyenS);
  });

  it('ignore un jeu jamais terminé', () => {
    expect(mesureParJeu([manche('mime2', 4, '21:00', null)])).toEqual([]);
  });
});

describe('taux de connexion des invités', () => {
  it('rapporte les inscrits aux invités attendus, rien sans attendus', () => {
    expect(tauxConnexion(90, 120)).toBe(0.75);
    expect(tauxConnexion(90, null)).toBeNull();
  });
});
