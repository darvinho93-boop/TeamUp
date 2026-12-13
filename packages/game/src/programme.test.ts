import { describe, expect, it } from 'vitest';
import {
  dureeAccueilS,
  dureeElement,
  dureeProgramme,
  dureeUniteS,
  OUVERTURE_JEU_S,
  PART_TRANSITIONS,
  TEMPS_DES_JEUX,
  type ElementProgramme,
} from './programme';
import { dureeTournoiS } from './tournoi';

/** Le programme complet de la spec : quiz 4 questions, surenchère 3 thèmes, diffusion photo. */
function programmeComplet(equipes: number): ElementProgramme[] {
  return [
    { jeu: 'list2', passages: equipes },
    { jeu: 'qcm2', questions: 4 },
    { jeu: 'enchere2', themes: 3 },
    { jeu: 'mime2', passages: equipes },
    { jeu: 'photo2' },
  ];
}

describe('les mesures des soirées jouées (2026-12-13)', () => {
  it('retrouve à 5 % près les 94 min du mariage du 5/12 pour ses trois jeux', () => {
    const duree = dureeProgramme([
      { jeu: 'blind', titres: 10, chronoS: 30 },
      { jeu: 'cinemime', passages: 6, chronoS: 300 },
      { jeu: 'enchere2', themes: 5, chronoS: 60 },
    ]);
    // Blind test 21 min, Ciné-mime 41 min, Surenchère 31,5 min (commence_le → termine_le).
    expect(duree.jeuxS / 60).toBeGreaterThan(94 * 0.95);
    expect(duree.jeuxS / 60).toBeLessThan(94 * 1.05);
    expect(duree.ouverturesS).toBe(3 * OUVERTURE_JEU_S);
  });

  it('retrouve les mesures de Prop28 et d’ATT4VU, par unité', () => {
    // Surenchère aux téléphones, chrono de 90 s : 340 et 478 s par thème.
    expect(dureeUniteS({ jeu: 'enchere2', themes: 1, chronoS: 90 })).toBe(390);
    // Quiz aux jetons, 20 s : 72 s par question ; à la croix, 30 s : 109 s.
    expect(dureeUniteS({ jeu: 'qcm2', questions: 1, chronoS: 20 })).toBe(80);
    expect(dureeUniteS({ jeu: 'qcm2', questions: 1 })).toBe(90);
    // Points communs : 250 s par passage.
    expect(dureeUniteS({ jeu: 'list2', passages: 1 })).toBe(250);
  });
});

describe('le chrono réglé à la préparation', () => {
  it('compte le chrono de la manche, à défaut celui de la table des temps', () => {
    const { chronoS, horsChronoS } = TEMPS_DES_JEUX.cinemime;
    expect(dureeElement({ jeu: 'cinemime', passages: 4 })).toBe(4 * (chronoS + horsChronoS));
    expect(dureeElement({ jeu: 'cinemime', passages: 4, chronoS: 300 })).toBe(
      4 * (300 + horsChronoS),
    );
  });

  it('ignore un chrono absurde', () => {
    expect(dureeUniteS({ jeu: 'blind', titres: 1, chronoS: Number.NaN })).toBe(
      dureeUniteS({ jeu: 'blind', titres: 1 }),
    );
    expect(dureeUniteS({ jeu: 'blind', titres: 1, chronoS: -5 })).toBe(
      dureeUniteS({ jeu: 'blind', titres: 1 }),
    );
  });

  it('chiffre le tournoi du gobelet sur son tableau, transitions comprises', () => {
    expect(dureeElement({ jeu: 'cup', joueurs: 100, gobelets: 16 })).toBe(
      Math.round(dureeTournoiS(100, 16) * (1 + PART_TRANSITIONS)),
    );
  });
});

describe('le total d’un programme', () => {
  it('additionne les unités et une ouverture par jeu', () => {
    const duree = dureeProgramme(programmeComplet(4));
    expect(duree.sequentielS).toBe(4 * 250 + 4 * 210);
    expect(duree.nonSequentielS).toBe(4 * 90 + 3 * 360 + 345);
    expect(duree.jeuxS).toBe(duree.sequentielS + duree.nonSequentielS);
    expect(duree.ouverturesS).toBe(5 * OUVERTURE_JEU_S);
    expect(duree.totalS).toBe(duree.jeuxS + duree.ouverturesS);
    expect(duree.totalMin).toBe(Math.round(duree.totalS / 60));
  });

  it('coûte plus avec plus d’équipes, au rythme des jeux séquentiels', () => {
    const a4 = dureeProgramme(programmeComplet(4)).totalS;
    const a6 = dureeProgramme(programmeComplet(6)).totalS;
    expect(a6 - a4).toBe(2 * (250 + 210));
  });

  it('signale le dépassement du créneau, à la minute supérieure', () => {
    const duree = dureeProgramme(programmeComplet(4), { creneauMin: 60 });
    expect(duree.depassement).toEqual({
      creneauMin: 60,
      ecartMin: Math.ceil(duree.totalS / 60 - 60),
    });
    expect(dureeProgramme(programmeComplet(4), { creneauMin: 120 }).depassement).toBeUndefined();
  });

  it('accepte moins de passages que d’équipes', () => {
    expect(dureeElement({ jeu: 'mime2', passages: 2 })).toBe(2 * 210);
  });

  it('compte le Ciné-mime comme un jeu séquentiel', () => {
    expect(dureeProgramme([{ jeu: 'cinemime', passages: 4 }]).sequentielS).toBe(
      dureeElement({ jeu: 'cinemime', passages: 4 }),
    );
  });
});

describe('l’accueil, hors créneau', () => {
  it('compte 15 min, plus 20 s par invité attendu', () => {
    expect(dureeAccueilS(0)).toBe(15 * 60);
    expect(dureeAccueilS(75)).toBe(40 * 60);
    expect(dureeAccueilS(-3)).toBe(15 * 60);
  });
});

describe('duels en bêta', () => {
  it('comptent leur chrono et le temps du tirage et du verdict', () => {
    expect(dureeElement({ jeu: 'grab', duels: 4 })).toBe(4 * 60);
    expect(dureeElement({ jeu: 'cup', duels: 4 })).toBe(4 * 90);
  });
});

describe('garde-fous', () => {
  it('refuse un nombre négatif ou fractionnaire', () => {
    expect(() => dureeElement({ jeu: 'qcm2', questions: -1 })).toThrow(RangeError);
    expect(() => dureeElement({ jeu: 'list2', passages: 2.5 })).toThrow(RangeError);
  });

  it('vaut zéro pour un programme vide', () => {
    expect(dureeProgramme([]).totalS).toBe(0);
  });
});
