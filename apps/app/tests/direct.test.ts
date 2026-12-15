import { describe, expect, it } from 'vitest';
import {
  estEnDirect,
  ETALEMENT_MS,
  etalementMs,
  INTERVALLE_MS,
  PERIODE_MAX_MS,
  PERIODE_MIN_MS,
  prochaineRelectureMs,
  seulsLesCapitaines,
} from '../src/lib/direct';

const etat = (capitaine: boolean, capitaines_en_direct?: true, jeu?: 'blind' | 'qcm2') => ({
  evenement: capitaines_en_direct ? { capitaines_en_direct } : {},
  joueur: { capitaine },
  manche: jeu ? { jeu } : null,
});

describe('qui suit la partie en direct', () => {
  it('tout le monde, dans une soirée ordinaire', () => {
    expect(estEnDirect(etat(true))).toBe(true);
    expect(estEnDirect(etat(false))).toBe(true);
  });

  it('les capitaines seulement, dans une soirée qui le demande', () => {
    expect(estEnDirect(etat(true, true))).toBe(true);
    expect(estEnDirect(etat(false, true))).toBe(false);
    expect(estEnDirect(etat(false, true, 'qcm2'))).toBe(false);
  });

  it('tout le monde pendant un Blind test, où chacun buzze (2026-12-15)', () => {
    expect(estEnDirect(etat(false, true, 'blind'))).toBe(true);
    expect(seulsLesCapitaines(etat(false, true, 'blind'))).toBe(false);
    // La rafale de relectures s'étale alors comme dans une soirée ordinaire.
    expect(etalementMs(seulsLesCapitaines(etat(true, true, 'blind')))).toBe(ETALEMENT_MS);
    expect(etalementMs(seulsLesCapitaines(etat(true, true, 'qcm2')))).toBe(0);
  });
});

describe('la relecture sur un signal', () => {
  it('s’étale quand toute la salle relit, jamais entre quelques capitaines', () => {
    expect(etalementMs(false)).toBe(ETALEMENT_MS);
    expect(etalementMs(true)).toBe(0);
  });
});

describe('la relecture suivante', () => {
  it('toutes les 4 s en direct, quel que soit le tirage', () => {
    expect(prochaineRelectureMs(true, 0)).toBe(INTERVALLE_MS);
    expect(prochaineRelectureMs(true, 0.99)).toBe(INTERVALLE_MS);
  });

  it('entre 15 et 20 s hors direct, selon le tirage', () => {
    expect(prochaineRelectureMs(false, 0)).toBe(PERIODE_MIN_MS);
    expect(prochaineRelectureMs(false, 0.5)).toBe(17_500);
    expect(prochaineRelectureMs(false, 0.999)).toBeLessThanOrEqual(PERIODE_MAX_MS);
  });

  it('assez souvent pour que la Salle et l’écran ne croient pas le téléphone déconnecté', () => {
    // 30 s sans nouvelles (`CONNECTE_MS`, `etat_ecran`), avec de la marge pour une lecture lente.
    expect(PERIODE_MAX_MS).toBeLessThanOrEqual(22_000);
  });
});
