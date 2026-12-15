import { describe, expect, it } from 'vitest';
import { apercuCorrection } from '../src/lib/correction';

describe('aperçu d’une correction de score', () => {
  it('donne le total avant et après', () => {
    expect(apercuCorrection(220, '-20')).toEqual({ avant: 220, apres: 200, ecart: -20 });
    expect(apercuCorrection(220, ' 30 ')).toEqual({ avant: 220, apres: 250, ecart: 30 });
    expect(apercuCorrection(0, '−50')).toEqual({ avant: 0, apres: -50, ecart: -50 });
  });

  it('ne dit rien d’une saisie que le serveur refuserait', () => {
    for (const saisie of ['', '0', '-0', '12.5', 'abc', '1001', '-1001', '1e3']) {
      expect(apercuCorrection(220, saisie)).toBeNull();
    }
    expect(apercuCorrection(220, '1000')).toEqual({ avant: 220, apres: 1220, ecart: 1000 });
  });
});
