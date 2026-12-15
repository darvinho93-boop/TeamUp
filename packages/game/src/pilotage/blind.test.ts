import { describe, expect, it } from 'vitest';
import {
  ECOUTE_MIN_DEFAUT_S,
  ecouteMinDe,
  ouvertureBuzzMs,
  actionsBlind,
  appliquerBlind,
  KARAOKE_MAX_S,
  peutBuzzer,
  POINTS_BLIND,
  positionExtraitMs,
  positionKaraokeMs,
  REPONSE_BLIND_S,
  RESULTAT_BLIND_VIDE,
  resultatBlindDe,
  resultatBlindVers,
  type EtatBlind,
} from './blind';

const etat = (extra: Partial<EtatBlind> = {}): EtatBlind => ({
  etape: 'pret',
  resultat: RESULTAT_BLIND_VIDE,
  extraitS: 30,
  equipes: [1, 2, 3],
  ecouleMs: 0,
  ...extra,
});

describe('le blind test, titre par titre', () => {
  it('lance la musique avec le chrono de l’extrait', () => {
    expect(actionsBlind(etat())).toEqual(['lancer']);
    expect(appliquerBlind(etat(), { type: 'lancer' })).toEqual({
      etape: 'ecoute',
      chrono: { demarrer: 30 },
      resultat: RESULTAT_BLIND_VIDE,
    });
  });

  it('un buzz arrête la musique là où elle en est, et donne 7 s à l’équipe', () => {
    const ecoute = etat({ etape: 'ecoute', ecouleMs: 8_400 });
    expect(actionsBlind(ecoute)).toEqual(['buzz', 'reveler']);
    expect(appliquerBlind(ecoute, { type: 'buzz', equipe: 2 })).toEqual({
      etape: 'buzz',
      chrono: { demarrer: REPONSE_BLIND_S },
      resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 8_400, buzz: 2 },
    });
    // Une équipe qui n'est pas en jeu ne buzze pas.
    expect(() => appliquerBlind(ecoute, { type: 'buzz', equipe: 9 })).toThrow(/plus la main/);
  });

  it('bonne réponse : +100 à l’équipe, puis le karaoké jusqu’à la coupure de la régie', () => {
    const buzz = etat({
      etape: 'buzz',
      resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 8_400, buzz: 2 },
    });
    expect(actionsBlind(buzz)).toEqual(['bonne', 'mauvaise']);
    const karaoke = appliquerBlind(buzz, { type: 'bonne' });
    expect(karaoke).toEqual({
      etape: 'karaoke',
      chrono: { demarrer: KARAOKE_MAX_S },
      resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 8_400, trouvePar: 2 },
      points: { 2: POINTS_BLIND },
    });
    expect(POINTS_BLIND).toBe(100);

    // Pendant le karaoké, une seule touche ; elle ne redonne aucun point.
    const enKaraoke = etat({ etape: 'karaoke', resultat: karaoke.resultat });
    expect(actionsBlind(enKaraoke)).toEqual(['couper']);
    const coupe = appliquerBlind(enKaraoke, { type: 'couper' });
    expect(coupe).toEqual({ etape: 'revele', chrono: 'arreter', resultat: karaoke.resultat });
    expect(coupe.points).toBeUndefined();
    expect(() => appliquerBlind(enKaraoke, { type: 'reveler' })).toThrow(/impossible/);
  });

  it('une bonne réponse sans équipe qui a la main ne lance pas de karaoké', () => {
    const sansMain = etat({ etape: 'buzz', resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 1_000 } });
    expect(appliquerBlind(sansMain, { type: 'bonne' })).toMatchObject({
      etape: 'revele',
      chrono: 'arreter',
      points: {},
    });
  });

  it('mauvaise réponse : l’équipe est bloquée, la musique attend la régie, puis reprend', () => {
    const buzz = etat({
      etape: 'buzz',
      resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 8_400, buzz: 2 },
    });
    const pause = appliquerBlind(buzz, { type: 'mauvaise' });
    expect(pause).toEqual({
      etape: 'pause',
      chrono: 'arreter',
      resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 8_400, bloquees: [2] },
    });
    const enPause = etat({ etape: 'pause', resultat: pause.resultat });
    expect(peutBuzzer(enPause, 2)).toBe(false);
    expect(peutBuzzer(enPause, 1)).toBe(true);
    expect(actionsBlind(enPause)).toEqual(['relancer', 'reveler', 'chanter']);
    // Le chrono reprend sur ce qui reste de l'extrait : 30 − 8,4 = 21,6, arrondi à 22 s.
    const relance = appliquerBlind(enPause, { type: 'relancer' });
    expect(relance.etape).toBe('ecoute');
    expect(relance.chrono).toEqual({ demarrer: 22 });
    // L'équipe bloquée ne buzze plus, même à l'écoute.
    const ecoute = etat({ etape: 'ecoute', resultat: relance.resultat });
    expect(() => appliquerBlind(ecoute, { type: 'buzz', equipe: 2 })).toThrow(/plus la main/);
  });

  it('toutes les équipes bloquées, ou l’extrait fini : il reste à révéler ou à faire chanter', () => {
    const toutes = { ...RESULTAT_BLIND_VIDE, ecouteMs: 5_000, bloquees: [1, 2, 3] };
    expect(actionsBlind(etat({ etape: 'pause', resultat: toutes }))).toEqual([
      'reveler',
      'chanter',
    ]);
    const fini = { ...RESULTAT_BLIND_VIDE, ecouteMs: 30_000, bloquees: [1] };
    expect(actionsBlind(etat({ etape: 'pause', resultat: fini }))).toEqual(['reveler', 'chanter']);
    // À l'écoute, une fois le chrono écoulé, plus de buzz.
    expect(actionsBlind(etat({ etape: 'ecoute', ecouleMs: 31_000 }))).toEqual([
      'reveler',
      'chanter',
    ]);
  });

  it('révéler sans gagnant : 0 point, l’écoute faite est gardée', () => {
    const revele = appliquerBlind(etat({ etape: 'ecoute', ecouleMs: 40_000 }), { type: 'reveler' });
    expect(revele).toEqual({
      etape: 'revele',
      chrono: 'arreter',
      resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 30_000 },
    });
    expect(revele.points).toBeUndefined();
    expect(actionsBlind(etat({ etape: 'revele' }))).toEqual(['chanter']);
    // Pas de révélation pendant qu'une équipe répond : on juge d'abord.
    expect(() =>
      appliquerBlind(etat({ etape: 'buzz', resultat: { ...RESULTAT_BLIND_VIDE, buzz: 1 } }), {
        type: 'reveler',
      }),
    ).toThrow(/impossible/);
  });
});

describe('le karaoké quand personne n’a trouvé (2026-11-29)', () => {
  it('après une mauvaise réponse : la chanson repart de là, sans aucun point', () => {
    const pause = etat({
      etape: 'pause',
      resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 8_400, bloquees: [2] },
    });
    const chante = appliquerBlind(pause, { type: 'chanter' });
    expect(chante).toEqual({
      etape: 'karaoke',
      chrono: { demarrer: KARAOKE_MAX_S },
      resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 8_400, bloquees: [2] },
    });
    expect(chante.points).toBeUndefined();
    expect(positionKaraokeMs(10, chante.resultat, 2_000)).toBe(20_400);
  });

  it('extrait fini : elle repart de la fin de l’extrait, quel que soit le temps attendu', () => {
    const fini = etat({ etape: 'ecoute', ecouleMs: 95_000 });
    expect(appliquerBlind(fini, { type: 'chanter' }).resultat.ecouteMs).toBe(30_000);
  });

  it('déjà révélé : permis si personne n’a trouvé, même après une coupure, jamais sinon', () => {
    const sans = etat({ etape: 'revele', resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 30_000 } });
    const chante = appliquerBlind(sans, { type: 'chanter' });
    const enKaraoke = etat({ etape: 'karaoke', resultat: chante.resultat });
    const coupe = appliquerBlind(enKaraoke, { type: 'couper' });
    expect(coupe.etape).toBe('revele');
    expect(actionsBlind(etat({ etape: 'revele', resultat: coupe.resultat }))).toEqual(['chanter']);
    const trouve = etat({ etape: 'revele', resultat: { ...RESULTAT_BLIND_VIDE, trouvePar: 1 } });
    expect(actionsBlind(trouve)).toEqual([]);
    expect(() => appliquerBlind(trouve, { type: 'chanter' })).toThrow(/impossible/);
  });

  it('jamais pendant l’écoute ni pendant qu’une équipe répond', () => {
    const ecoute = etat({ etape: 'ecoute', ecouleMs: 5_000 });
    expect(() => appliquerBlind(ecoute, { type: 'chanter' })).toThrow(/impossible/);
    const buzz = etat({ etape: 'buzz', resultat: { ...RESULTAT_BLIND_VIDE, buzz: 1 } });
    expect(() => appliquerBlind(buzz, { type: 'chanter' })).toThrow(/impossible/);
  });
});

describe('la position de l’extrait', () => {
  it('part du début choisi, ajoute l’écoute faite et celle en cours', () => {
    expect(positionExtraitMs(45, { ecouteMs: 0 }, 'pret', 0, 30)).toBe(45_000);
    expect(positionExtraitMs(45, { ecouteMs: 8_000 }, 'ecoute', 2_500, 30)).toBe(55_500);
    // En pause, l'horloge ne compte plus.
    expect(positionExtraitMs(45, { ecouteMs: 8_000 }, 'pause', 2_500, 30)).toBe(53_000);
    // Jamais au-delà de l'extrait.
    expect(positionExtraitMs(0, { ecouteMs: 25_000 }, 'ecoute', 60_000, 30)).toBe(30_000);
  });

  it('au karaoké, repart du buzz et continue au-delà de l’extrait', () => {
    expect(positionKaraokeMs(45, { ecouteMs: 8_000 }, 0)).toBe(53_000);
    expect(positionKaraokeMs(45, { ecouteMs: 8_000 }, 60_000)).toBe(113_000);
    // Une horloge en avance sur la base ne fait pas reculer la chanson.
    expect(positionKaraokeMs(0, { ecouteMs: 8_000 }, -500)).toBe(8_000);
  });
});

describe('le résultat gardé en base', () => {
  it('se lit sans confiance et se réécrit à l’identique', () => {
    expect(resultatBlindDe(undefined)).toEqual(RESULTAT_BLIND_VIDE);
    expect(resultatBlindDe({ ecoute_ms: 'x', bloquees: [1, 'a', 3], buzz: 2 })).toEqual({
      ...RESULTAT_BLIND_VIDE,
      bloquees: [1, 3],
      buzz: 2,
    });
    const r = {
      ...RESULTAT_BLIND_VIDE,
      ecouteMs: 1200,
      bloquees: [2],
      buzz: 1,
      buzzPar: { id: 'j1', prenom: 'Léa' },
      trouvePar: 3,
      trouvePrenom: 'Hugo',
    };
    expect(resultatBlindDe(resultatBlindVers(r))).toEqual(r);
  });

  it('ignore un joueur du buzz mal formé', () => {
    for (const buzz_par of [
      null,
      'Léa',
      [],
      { id: 'j1' },
      { id: 'j1', prenom: '  ' },
      { prenom: 'Léa' },
    ])
      expect(resultatBlindDe({ buzz: 2, buzz_par }).buzzPar).toBeNull();
    expect(resultatBlindDe({ trouve_prenom: 4 }).trouvePrenom).toBeNull();
  });
});

describe('celui qui buzze (2026-12-15)', () => {
  const lea = { id: 'j1', prenom: 'Léa' };

  it('trouve : son prénom reste avec le titre, et le buzz se vide', () => {
    const buzz = etat({
      etape: 'buzz',
      resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 8_400, buzz: 2, buzzPar: lea },
    });
    const bonne = appliquerBlind(buzz, { type: 'bonne' });
    expect(bonne.resultat).toMatchObject({
      buzz: null,
      buzzPar: null,
      trouvePar: 2,
      trouvePrenom: 'Léa',
    });
    expect(bonne.points).toEqual({ 2: POINTS_BLIND });
  });

  it('se trompe : toute son équipe est bloquée, et la relance n’a plus de main', () => {
    const buzz = etat({
      etape: 'buzz',
      resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 8_400, buzz: 2, buzzPar: lea },
    });
    const mauvaise = appliquerBlind(buzz, { type: 'mauvaise' });
    expect(mauvaise.resultat).toMatchObject({ buzz: null, buzzPar: null, bloquees: [2] });
    const relance = appliquerBlind(etat({ etape: 'pause', resultat: mauvaise.resultat }), {
      type: 'relancer',
    });
    expect(relance.resultat.buzzPar).toBeNull();
  });

  it('le buzz de la régie n’a pas de prénom, ni le titre qu’il fait trouver', () => {
    const ecoute = etat({ etape: 'ecoute', ecouleMs: 9_000 });
    const buzz = appliquerBlind(ecoute, { type: 'buzz', equipe: 3 });
    expect(buzz.resultat).toMatchObject({ buzz: 3, buzzPar: null });
    const bonne = appliquerBlind(etat({ etape: 'buzz', resultat: buzz.resultat }), {
      type: 'bonne',
    });
    expect(bonne.resultat).toMatchObject({ trouvePar: 3, trouvePrenom: null });
  });

  it('révéler ou chanter sans gagnant n’attribue le titre à personne', () => {
    const pause = etat({
      etape: 'pause',
      resultat: { ...RESULTAT_BLIND_VIDE, ecouteMs: 8_400, bloquees: [2] },
    });
    for (const type of ['reveler', 'chanter'] as const)
      expect(appliquerBlind(pause, { type }).resultat).toMatchObject({
        buzzPar: null,
        trouvePar: null,
        trouvePrenom: null,
      });
  });
});

describe('le temps d’écoute avant le buzz (2026-12-13)', () => {
  it('ouvre les buzzers après le minimum d’écoute', () => {
    expect(ouvertureBuzzMs(10_000, 0, 5)).toBe(15_000);
    expect(ouvertureBuzzMs(10_000, 2_000, 5)).toBe(13_000);
  });

  it('les ouvre tout de suite après une relance qui a déjà assez écouté', () => {
    expect(ouvertureBuzzMs(10_000, 8_000, 5)).toBe(10_000);
    expect(ouvertureBuzzMs(10_000, 0, 0)).toBe(10_000);
  });

  it('lit le réglage de la manche, borné, 5 s par défaut', () => {
    expect(ecouteMinDe({})).toBe(ECOUTE_MIN_DEFAUT_S);
    expect(ecouteMinDe({ ecoute_min_s: 0 })).toBe(0);
    expect(ecouteMinDe({ ecoute_min_s: 8 })).toBe(8);
    expect(ecouteMinDe({ ecoute_min_s: 40 })).toBe(15);
    expect(ecouteMinDe({ ecoute_min_s: -2 })).toBe(0);
    expect(ecouteMinDe({ ecoute_min_s: '8' })).toBe(ECOUTE_MIN_DEFAUT_S);
  });
});
