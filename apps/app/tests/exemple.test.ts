import { describe, expect, it } from 'vitest';
import { exempleDemande, placeSansExemple } from '../src/lib/exemple';

describe('l’exemple d’un jeu (2026-12-20)', () => {
  it('ne vaut que si la préparation l’a demandé', () => {
    expect(exempleDemande({ exemple: true })).toBe(true);
    for (const options of [{}, { exemple: false }, { exemple: 'oui' }, null, undefined])
      expect(exempleDemande(options as never)).toBe(false);
  });

  it('numérote les autres passages sans lui', () => {
    const options = { exemple: true };
    expect(placeSansExemple(options, 1, 6)).toMatchObject({ exemple: true, total: 5 });
    expect(placeSansExemple(options, 2, 6)).toEqual({ exemple: false, n: 1, total: 5 });
    expect(placeSansExemple(options, 6, 6)).toEqual({ exemple: false, n: 5, total: 5 });
    expect(placeSansExemple({}, 2, 6)).toEqual({ exemple: false, n: 2, total: 6 });
  });

  it('un jeu d’un seul passage n’a pas d’exemple : il n’y aurait plus rien à jouer', () => {
    expect(placeSansExemple({ exemple: true }, 1, 1)).toEqual({ exemple: false, n: 1, total: 1 });
  });
});
