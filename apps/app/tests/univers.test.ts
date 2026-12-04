import { describe, expect, it } from 'vitest';
import { sonsDeLUnivers, universDe } from '../src/lib/univers';

describe('univers d’une soirée (2026-12-04)', () => {
  it('lit le décor et les sons, ignore un rôle inconnu', () => {
    const univers = universDe({
      theme: 'univers',
      reglages: { decor: 'plan' },
      fichiers: {
        ambiance: 'soiree/ambiance.mp3',
        'fond-qcm2': 'soiree/quiz.mp3',
        'son-reussite': 'soiree/reussite.mp3',
        'jingle-enchere2': 'soiree/jingle.mp3',
        'fond-inconnu': 'soiree/x.mp3',
        'son-reussite-bis': '../hors.mp3',
      },
    });
    expect(univers).toEqual({
      theme: 'univers',
      decor: 'plan',
      fichiers: {
        ambiance: 'soiree/ambiance.mp3',
        fonds: { qcm2: 'soiree/quiz.mp3' },
        remplacements: {
          reussite: 'soiree/reussite.mp3',
          'jingle-enchere2': 'soiree/jingle.mp3',
        },
      },
    });
    expect(sonsDeLUnivers(univers!).sort()).toEqual([
      'soiree/ambiance.mp3',
      'soiree/jingle.mp3',
      'soiree/quiz.mp3',
      'soiree/reussite.mp3',
    ]);
  });

  it('n’en voit pas dans un faire-part, ni dans une ligne vide ; un décor inconnu n’en est pas un', () => {
    expect(universDe({ theme: 'faire-part', fichiers: {}, reglages: {} })).toBeNull();
    expect(universDe(null)).toBeNull();
    expect(universDe({ theme: 'univers', reglages: { decor: 'jungle' } })).toMatchObject({
      decor: null,
      fichiers: { fonds: {}, remplacements: {} },
    });
  });
});
