import { describe, expect, it } from 'vitest';
import {
  JETONS_PAR_QUESTION,
  jetonsApres,
  jetonsDeDepart,
  miseValide,
  moyenneParQuestion,
  POINTS_PAR_JETON_PLACE,
  totalMise,
} from './jetons';
import { scoreQuiz } from './quiz';

describe('les jetons de départ', () => {
  it('valent l’effectif de la plus grande équipe, pour toutes', () => {
    expect(jetonsDeDepart([12, 13, 9])).toBe(13);
    expect(jetonsDeDepart([5])).toBe(5);
  });

  it('valent zéro sans équipe, et ignorent un effectif négatif', () => {
    expect(jetonsDeDepart([])).toBe(0);
    expect(jetonsDeDepart([-2, 3])).toBe(3);
  });
});

describe('une mise', () => {
  it('peut se poser en plusieurs fois, sans dépasser les jetons disponibles', () => {
    expect(miseValide([2, 0, 1, 0], 13, false)).toBe(true);
    expect(miseValide([0, 0, 0, 0], 13, false)).toBe(true);
    expect(miseValide([10, 4, 0, 0], 13, false)).toBe(false);
  });

  it('ne se valide qu’avec tous les jetons posés', () => {
    expect(miseValide([8, 0, 1, 4], 13, true)).toBe(true);
    expect(miseValide([8, 0, 1, 3], 13, true)).toBe(false);
  });

  it('refuse un nombre négatif, décimal, ou une réponse de trop ou de moins', () => {
    expect(miseValide([-1, 14, 0, 0], 13, true)).toBe(false);
    expect(miseValide([1.5, 11.5, 0, 0], 13, true)).toBe(false);
    expect(miseValide([13, 0, 0], 13, true)).toBe(false);
    expect(miseValide([13, 0, 0, 0, 0], 13, true)).toBe(false);
  });

  it('se totalise', () => {
    expect(totalMise([8, 0, 1, 4])).toBe(13);
  });
});

describe('après une question', () => {
  it('l’équipe garde les jetons posés sur la bonne réponse', () => {
    expect(jetonsApres([8, 0, 1, 4], 0)).toBe(8);
    expect(jetonsApres([8, 0, 1, 4], 3)).toBe(4);
    expect(jetonsApres([8, 0, 1, 4], 1)).toBe(0);
  });

  it('les jetons restants se comptent comme des survivants : × 100', () => {
    expect(scoreQuiz({ 1: jetonsApres([8, 0, 1, 4], 0), 2: 0 })).toEqual({ 1: 800, 2: 0 });
  });
});

describe('la variante « 10 par question »', () => {
  it('donne 10 jetons à chaque question, à poser tous pour valider', () => {
    expect(JETONS_PAR_QUESTION).toBe(10);
    expect(miseValide([6, 4, 0, 0], JETONS_PAR_QUESTION, true)).toBe(true);
    expect(miseValide([6, 3, 0, 0], JETONS_PAR_QUESTION, true)).toBe(false);
  });

  it('fait la moyenne des jetons bien placés sur les questions jouées', () => {
    expect(moyenneParQuestion(32, 5)).toBe(6.4);
    expect(moyenneParQuestion(10, 3)).toBe(3.3);
    expect(moyenneParQuestion(50, 5)).toBe(10);
    expect(moyenneParQuestion(0, 0)).toBe(0);
  });

  it('vaut 10 points par jeton bien placé : 500 au plus sur 5 questions', () => {
    expect(scoreQuiz({ 1: 32, 2: 0, 3: 50 }, POINTS_PAR_JETON_PLACE)).toEqual({
      1: 320,
      2: 0,
      3: 500,
    });
  });
});
