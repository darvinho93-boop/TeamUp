import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ANNONCE,
  APRES_LE_REEL_MS,
  DEPART_MUSIQUE_MS,
  eclatsDesNotes,
  entreeFairePart,
  imagesDuTheme,
  sonsDuTheme,
  themeDe,
} from '../src/lib/faire-part';
import { FINALE } from '../src/lib/ouverture';
import { COUP_FINALE_MS, fondDuTheme } from '../src/lib/sons';

const LIGNE = {
  theme: 'faire-part',
  fichiers: {
    monogramme: 'essai/monogramme.webp',
    prenoms: 'essai/prenoms.webp',
    illustration: 'essai/illustration.svg',
    rinceau: 'essai/rinceau.svg',
    grain: 'essai/grain.svg',
    musique: 'essai/musique.wav',
  },
  reglages: { date: 'Samedi 5 décembre', orchestre_ms: 2215, notes_ms: [50, 370, 9000] },
};

describe('un thème faire-part', () => {
  it('prend une arche, et tient sans elle ou si elle est mal formée', () => {
    const avec = (arche: unknown) =>
      themeDe({ ...LIGNE, fichiers: { ...LIGNE.fichiers, ...(arche ? { arche } : {}) } });
    expect(avec('essai/arche.svg')?.fichiers.arche).toBe('essai/arche.svg');
    expect(avec(undefined)?.fichiers.arche).toBeUndefined();
    expect(avec(42)).not.toBeNull();
    expect(avec(42)?.fichiers.arche).toBeUndefined();
    // Un ornement ne retient pas le thème : il n'est pas dans les images attendues.
    expect(imagesDuTheme(avec('essai/arche.svg')!)).not.toContain('essai/arche.svg');
  });

  it('se lit de la ligne de la base', () => {
    const theme = themeDe(LIGNE);
    expect(theme?.fichiers.musique).toBe('essai/musique.wav');
    expect(theme?.fichiers.ambiance).toBeUndefined();
    expect(theme?.reglages).toEqual({
      date: 'Samedi 5 décembre',
      orchestreMs: 2215,
      // Sans temps donné : 64 temps par minute, la musique du 5 décembre.
      tempsMs: 937,
      // Une note après l'entrée de l'orchestre n'a pas d'éclat.
      notesMs: [50, 370],
    });
    expect(
      themeDe({ ...LIGNE, reglages: { ...LIGNE.reglages, temps_ms: 500 } })?.reglages.tempsMs,
    ).toBe(500);
  });

  it('lit le bonus de la soirée, et ignore un bonus mal formé sans perdre le thème', () => {
    const musique = '72190b56-cc0a-4c76-9c2f-3a91117d0ecd';
    expect(
      themeDe({ ...LIGNE, reglages: { ...LIGNE.reglages, bonus: { musique } } })?.reglages.bonus,
    ).toEqual({ musique });
    const douteux = themeDe({ ...LIGNE, reglages: { ...LIGNE.reglages, bonus: { musique: 'x' } } });
    expect(douteux).not.toBeNull();
    expect(douteux?.reglages.bonus).toBeUndefined();
  });

  it('refuse une ligne incomplète ou douteuse : l’écran reste celui de Team Up!', () => {
    expect(themeDe(null)).toBeNull();
    expect(themeDe({ ...LIGNE, theme: 'autre' })).toBeNull();
    expect(themeDe({ ...LIGNE, fichiers: { ...LIGNE.fichiers, prenoms: undefined } })).toBeNull();
    expect(
      themeDe({ ...LIGNE, fichiers: { ...LIGNE.fichiers, grain: '../evenements/x.svg' } }),
    ).toBeNull();
    expect(
      themeDe({ ...LIGNE, fichiers: { ...LIGNE.fichiers, grain: 'https://ailleurs.fr/x.svg' } }),
    ).toBeNull();
    expect(themeDe({ ...LIGNE, reglages: { ...LIGNE.reglages, date: ' ' } })).toBeNull();
    expect(themeDe({ ...LIGNE, reglages: { ...LIGNE.reglages, orchestre_ms: 25_000 } })).toBeNull();
    expect(themeDe({ ...LIGNE, reglages: { ...LIGNE.reglages, temps_ms: 100 } })).toBeNull();
    expect(themeDe({ ...LIGNE, reglages: { ...LIGNE.reglages, temps_ms: 'lent' } })).toBeNull();
  });

  it('sépare les images (pour habiller) des sons (pour l’écran projeté seulement)', () => {
    const theme = themeDe({
      ...LIGNE,
      fichiers: { ...LIGNE.fichiers, ambiance: 'essai/ambiance.wav' },
    })!;
    expect(imagesDuTheme(theme)).not.toContain('essai/musique.wav');
    expect(sonsDuTheme(theme)).toEqual(['essai/musique.wav', 'essai/ambiance.wav']);
  });

  it('lit les musiques de chaque instant et les sons remplacés, et ignore un rôle douteux', () => {
    const theme = themeDe({
      ...LIGNE,
      fichiers: {
        ...LIGNE.fichiers,
        'fond-list2': 'essai/fond-list2.mp3',
        'fond-classement': 'essai/fond-classement.mp3',
        'son-reussite': 'essai/son-reussite.mp3',
        'son-fin-de-temps': 'essai/fin.mp3',
        'jingle-cinemime': 'essai/jingle-cinemime.mp3',
        // Inconnus, ou pas des sons qu'un thème remplace : ignorés.
        'fond-cuisine': 'essai/x.mp3',
        'son-finale': 'essai/reel.mp3',
        'jingle-belote': 'essai/x.mp3',
        'fond-mime2': '../ailleurs.mp3',
      },
    })!;
    expect(theme).not.toBeNull();
    expect(theme.fichiers.fonds).toEqual({
      list2: 'essai/fond-list2.mp3',
      classement: 'essai/fond-classement.mp3',
    });
    expect(theme.fichiers.remplacements).toEqual({
      reussite: 'essai/son-reussite.mp3',
      'fin-de-temps': 'essai/fin.mp3',
      'jingle-cinemime': 'essai/jingle-cinemime.mp3',
    });
    // Téléchargés pour l'écran projeté, avec la musique d'arrivée.
    expect(sonsDuTheme(theme)).toEqual([
      'essai/musique.wav',
      'essai/fond-list2.mp3',
      'essai/fond-classement.mp3',
      'essai/son-reussite.mp3',
      'essai/fin.mp3',
      'essai/jingle-cinemime.mp3',
    ]);
    // Sans eux, le thème n'en a pas.
    expect(themeDe(LIGNE)?.fichiers.fonds).toBeUndefined();
  });

  it('laisse le reel s’éteindre : la musique part dans ses 250 dernières ms, sans le couper', () => {
    const octets = readFileSync(new URL('../public/sons/finale.wav', import.meta.url));
    const dureeMs = ((octets.length - 44) / 2 / octets.readUInt32LE(24)) * 1000;
    const finDuReel = FINALE.logo - COUP_FINALE_MS + dureeMs;
    expect(DEPART_MUSIQUE_MS).toBeLessThanOrEqual(finDuReel);
    expect(DEPART_MUSIQUE_MS).toBeGreaterThan(finDuReel - 250);
  });

  it('suit la musique : un élément par mesure avant l’orchestre, puis un par temps', () => {
    // La musique du 5 décembre : l'orchestre à 13,47 s, 937 ms le temps (maquette D v6).
    const entree = entreeFairePart({ orchestreMs: 13_470, tempsMs: 937 });
    expect(entree.notes).toBe(DEPART_MUSIQUE_MS);
    expect(entree.bascule).toBe(DEPART_MUSIQUE_MS + 13_470);
    expect(entree.passages).toEqual([
      entree.bascule - 3 * 3748,
      entree.bascule - 2 * 3748,
      entree.bascule - 3748,
    ]);
    // Les instants de la maquette, à 10 ms près.
    const maquette = [9180, 12_930, 16_670, 20_420, 22_290, 23_230, 24_170, 25_100, 26_040];
    const calcul = [
      ...entree.passages,
      entree.bascule,
      entree.coin,
      entree.encadre,
      entree.qr,
      entree.textes,
      entree.compte,
    ];
    calcul.forEach((instant, i) => expect(Math.abs(instant - maquette[i]!)).toBeLessThan(10));
    expect(entree.fin).toBeGreaterThan(entree.compte);
    expect(eclatsDesNotes({ notesMs: [50, 370] })).toEqual([
      DEPART_MUSIQUE_MS + 50,
      DEPART_MUSIQUE_MS + 370,
    ]);
  });

  it('lit l’annonce à la plume, et ignore une annonce incomplète sans perdre le thème', () => {
    const avec = (annonce: unknown) =>
      themeDe({ ...LIGNE, reglages: { ...LIGNE.reglages, annonce } });
    expect(avec({ cote: ' Oui, mais… ', dessous: 'Ce soir !' })?.reglages.annonce).toEqual({
      cote: 'Oui, mais…',
      dessous: 'Ce soir !',
    });
    const douteuses = [
      null,
      'Oui',
      { cote: 'Oui, mais…' },
      { cote: 'Oui, mais…', dessous: '  ' },
      { cote: 'Oui, mais…', dessous: 'x'.repeat(31) },
      { cote: 4, dessous: 'Ce soir !' },
    ];
    for (const annonce of douteuses) {
      expect(avec(annonce), JSON.stringify(annonce)).not.toBeNull();
      expect(avec(annonce)?.reglages.annonce, JSON.stringify(annonce)).toBeUndefined();
    }
  });

  it('écrit l’annonce entre le reel et la musique, puis joue la même entrée plus tard', () => {
    const reglages = { orchestreMs: 13_470, tempsMs: 937 };
    const sans = entreeFairePart(reglages);
    const avec = entreeFairePart({ ...reglages, annonce: { cote: 'Oui', dessous: 'Non' } });
    expect(sans.annonce).toBeNull();
    const plume = avec.annonce!;

    // Le reel est vraiment fini quand elle commence.
    const octets = readFileSync(new URL('../public/sons/finale.wav', import.meta.url));
    const dureeMs = ((octets.length - 44) / 2 / octets.readUInt32LE(24)) * 1000;
    expect(plume.debut).toBeGreaterThanOrEqual(FINALE.logo - COUP_FINALE_MS + dureeMs);

    // Ses instants se suivent ; la musique attend que tout soit effacé.
    const instants = [
      plume.debut,
      plume.cote,
      plume.coteFin,
      plume.dessous,
      plume.dessousFin,
      plume.efface,
      avec.notes,
    ];
    expect([...instants].sort((a, b) => a - b)).toEqual(instants);
    expect(new Set(instants).size).toBe(instants.length);
    // Une bonne seconde pour lire, et le temps de s'effacer (0,45 s dans la feuille de style).
    expect(plume.efface - plume.dessousFin).toBeGreaterThanOrEqual(1000);
    expect(avec.notes - plume.efface).toBeGreaterThanOrEqual(450);
    // Le son de la plume est monté sur ces durées : 1,1 s, 0,3 s de silence, 1,6 s.
    expect(plume.coteFin - plume.cote).toBe(1100);
    expect(plume.dessous - plume.coteFin).toBe(300);
    expect(plume.dessousFin - plume.dessous).toBe(1600);

    // Ensuite, exactement la même entrée, décalée d'autant.
    const decalage = avec.notes - sans.notes;
    expect(decalage).toBe(APRES_LE_REEL_MS + ANNONCE.fin);
    const suite = ({ passages, bascule, coin, encadre, qr, textes, compte, fin }: typeof sans) => [
      ...passages,
      bascule,
      coin,
      encadre,
      qr,
      textes,
      compte,
      fin,
    ];
    expect(suite(avec)).toEqual(suite(sans).map((instant) => instant + decalage));
    expect(avec.temps).toBe(sans.temps);
    const annonce = { cote: 'Oui', dessous: 'Non' };
    expect(eclatsDesNotes({ notesMs: [50], annonce })).toEqual([avec.notes + 50]);
  });

  it('ne fait rien paraître avant les premières notes, même sur une intro courte', () => {
    const entree = entreeFairePart({ orchestreMs: 1000, tempsMs: 937 });
    expect(entree.passages).toEqual([entree.notes, entree.notes, entree.notes]);
    expect(entree.bascule).toBe(entree.notes + 1000);
  });
});

describe('l’ambiance d’une soirée à thème', () => {
  const accueil = { scene: 'accueil', ambianceTheme: true, entreeEnCours: false };
  it('remplace celle de Team Up! hors de l’ouverture', () => {
    expect(fondDuTheme('ambiance', accueil)).toBe('ambiance-theme');
    expect(fondDuTheme('ambiance', { ...accueil, scene: 'ouverture' })).toBe('ambiance');
  });

  it('attend la fin de l’entrée, et ne touche ni à l’explication ni au silence', () => {
    expect(fondDuTheme('ambiance', { ...accueil, entreeEnCours: true })).toBe('ambiance');
    expect(fondDuTheme('ambiance', { ...accueil, ambianceTheme: false })).toBe('ambiance');
    expect(fondDuTheme('explication', accueil)).toBe('explication');
    expect(fondDuTheme(null, accueil)).toBeNull();
  });

  it('continue sur les équipes, le programme et Faisons connaissance, sauf fond propre', () => {
    for (const scene of ['equipes', 'programme', 'connaissance']) {
      expect(fondDuTheme(null, { ...accueil, scene })).toBe('ambiance-theme');
      expect(fondDuTheme(null, { ...accueil, scene, fondPropre: true })).toBeNull();
      expect(fondDuTheme(null, { ...accueil, scene, ambianceTheme: false })).toBeNull();
    }
    expect(fondDuTheme(null, { ...accueil, scene: 'jeu' })).toBeNull();
    expect(fondDuTheme(null, { ...accueil, scene: 'scores' })).toBeNull();
  });
});
