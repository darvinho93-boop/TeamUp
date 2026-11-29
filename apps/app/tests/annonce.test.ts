import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ecritureDe, EFFACEMENT_MS, PLACE_MS, tousLesGestes } from '../src/lib/annonce';

/** L'annonce à la plume (2026-11-29) : un minutage par geste, pour l'écran et pour le son. */
const ANNONCE = { cote: 'Oui, mais…', dessous: 'Ce soir, c’est la fête !' };

describe('l’annonce à la plume', () => {
  it('trace chaque mot d’un trait, et chaque point, « ! » ou « ? » à part', () => {
    const { cote, dessous } = ecritureDe(ANNONCE);
    expect(cote.map((g) => [g.type, g.texte])).toEqual([
      ['trait', 'Oui,'],
      ['trait', 'mais'],
      ['point', '.'],
      ['point', '.'],
      ['point', '.'],
    ]);
    expect(dessous.map((g) => g.texte)).toEqual(['Ce', 'soir,', 'c’est', 'la', 'fête', '!']);
    // Collé au mot ou après une espace, « ! » est un geste à lui seul.
    expect(ecritureDe({ ...ANNONCE, dessous: 'Vive nous!' }).dessous.map((g) => g.texte)).toEqual([
      'Vive',
      'nous',
      '!',
    ]);
  });

  it('se relit à l’identique, aux points de suspension près', () => {
    const relire = (gestes: { texte: string; espace: boolean }[]) =>
      gestes.map((g) => g.texte + (g.espace ? ' ' : '')).join('');
    const { cote, dessous } = ecritureDe({ ...ANNONCE, cote: '  Oui,   mais… ' });
    expect(relire(cote)).toBe('Oui, mais...');
    expect(relire(dessous)).toBe(ANNONCE.dessous);
  });

  it('un mot plus long prend plus de temps ; deux gestes ne se chevauchent jamais', () => {
    const ecriture = ecritureDe(ANNONCE);
    const gestes = tousLesGestes(ecriture);
    const duree = (texte: string) => gestes.find((g) => g.texte === texte)!.duree;
    expect(duree('fête')).toBeGreaterThan(duree('la'));
    expect(duree('la')).toBeGreaterThan(0);

    expect(gestes[0]!.debut).toBe(PLACE_MS);
    gestes.slice(1).forEach((geste, i) => {
      const avant = gestes[i]!;
      const pause = geste.debut - (avant.debut + avant.duree);
      // La plume se lève entre deux gestes, et davantage entre deux mots.
      if (avant.type === 'point' && geste.type === 'point') expect(pause).toBe(0);
      else expect(pause).toBeGreaterThanOrEqual(avant.espace ? 100 : 40);
    });
    const dernier = gestes.at(-1)!;
    expect(ecriture.efface - (dernier.debut + dernier.duree)).toBeGreaterThanOrEqual(1000);
    expect(ecriture.fin - ecriture.efface).toBe(EFFACEMENT_MS);
  });

  it('se décale d’un bloc avec son origine', () => {
    const [de0, de7200] = [ecritureDe(ANNONCE), ecritureDe(ANNONCE, 7200)];
    expect(tousLesGestes(de7200)).toEqual(
      tousLesGestes(de0).map((g) => ({ ...g, debut: g.debut + 7200 })),
    );
    expect(de7200.fin).toBe(de0.fin + 7200);
  });

  it('n’importe rien : le montage du son lit ce fichier tel quel', () => {
    const code = readFileSync(new URL('../src/lib/annonce.ts', import.meta.url), 'utf8');
    expect(code).not.toMatch(/^\s*import\s/m);
  });
});
