import { describe, expect, it } from 'vitest';
import { EXPLICATION_QUIZ } from '@teamup/game';
import { chapitreDe } from '../src/lib/chapitres';
import {
  aUneExplication,
  attenduesDuTheme,
  explicationDe,
  explicationMontreeQuiz,
  explicationMontreeSurenchere,
  noteDe,
  visuelDe,
} from '../src/lib/reponses-expliquees';

describe('réponses expliquées (2026-12-04)', () => {
  const secret = {
    fr: { bonne: 1, explication: 'Dix jours.', visuel: 'calendrier', note: 'À dire' },
    en: { bonne: 1, explication: 'Ten days.' },
  };

  it('lit l’explication dans chaque langue, le pictogramme connu une fois', () => {
    expect(explicationDe(secret, ['fr', 'en'])).toEqual([
      { langue: 'fr', texte: 'Dix jours.' },
      { langue: 'en', texte: 'Ten days.' },
    ]);
    expect(aUneExplication(secret, ['fr'])).toBe(true);
    expect(aUneExplication({ fr: { bonne: 0 } }, ['fr'])).toBe(false);
    expect(aUneExplication(null, ['fr'])).toBe(false);
    expect(visuelDe(secret, ['en', 'fr'])).toBe('calendrier');
    expect(visuelDe({ fr: { visuel: 'licorne' } }, ['fr'])).toBeNull();
  });

  it('donne la note de l’animateur, dans sa langue ou en français', () => {
    expect(noteDe(secret, 'fr')).toBe('À dire');
    expect(noteDe(secret, 'en')).toBe('À dire');
    expect(noteDe({ fr: { note: '  ' } }, 'fr')).toBeNull();
  });

  it('lit les réponses attendues de la première langue qui en a, en écarte une mal formée', () => {
    const attendues = [{ libelle: 'LMNP', variantes: ['lmnp', 'meubl*'] }];
    expect(attenduesDuTheme({ fr: { attendues }, en: {} }, ['en', 'fr'])).toEqual(attendues);
    expect(
      attenduesDuTheme({ fr: { attendues: [{ libelle: 'x' }, ...attendues] } }, ['fr']),
    ).toEqual(attendues);
    expect(attenduesDuTheme({ fr: { attendues: 'LMNP' } }, ['fr'])).toEqual([]);
  });

  it('dit quand l’explication est à l’écran', () => {
    expect(explicationMontreeQuiz('reponse', EXPLICATION_QUIZ)).toBe(true);
    expect(explicationMontreeQuiz('reponse', 4)).toBe(false);
    expect(explicationMontreeQuiz('question', EXPLICATION_QUIZ)).toBe(false);
    expect(explicationMontreeSurenchere('podium', 1)).toBe(true);
    expect(explicationMontreeSurenchere('tenu', 1)).toBe(true);
    expect(explicationMontreeSurenchere('podium', 0)).toBe(false);
    expect(explicationMontreeSurenchere('chrono', 1)).toBe(false);
  });
});

describe('chapitres (2026-12-04)', () => {
  it('garde un titre propre, écarte le reste', () => {
    expect(chapitreDe({ titre: '  Derek & Léa   trouvent leur T2 ' })).toBe(
      'Derek & Léa trouvent leur T2',
    );
    expect(chapitreDe({ titre: '' })).toBeNull();
    expect(chapitreDe({ titre: 'x'.repeat(61) })).toBeNull();
    expect(chapitreDe({ titre: 3 })).toBeNull();
    expect(chapitreDe({})).toBeNull();
    expect(chapitreDe(null)).toBeNull();
  });
});
