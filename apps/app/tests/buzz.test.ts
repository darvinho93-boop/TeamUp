import { describe, expect, it } from 'vitest';
import { attendUnBuzz, avecLeBuzz, type BuzzLu } from '../src/lib/buzz';
import type { EtatSalle, MancheSalle, PassageSalle } from '../src/lib/salle';

const passage = (id: string, resultat = {}): PassageSalle => ({
  id,
  ordre: 1,
  statut: 'en_cours',
  equipe_id: null,
  points: null,
  resultat,
  contenu_id: null,
  public: {},
  secret: null,
});

const manche = (id: string, jeu: MancheSalle['jeu'], passages: PassageSalle[]): MancheSalle => ({
  id,
  jeu,
  ordre: 1,
  statut: 'en_cours',
  options: {},
  survivants: null,
  passages,
});

/** Un Blind test en pleine écoute : le titre « t2 », relancé après une mauvaise réponse. */
function ecoute(pilotage: Partial<EtatSalle['pilotage']> = {}, jeu: MancheSalle['jeu'] = 'blind') {
  return {
    programme: [
      manche('autre', 'list2', [passage('p1')]),
      manche('m', jeu, [passage('t1'), passage('t2', { ecoute_ms: 4000, bloquees: [3] })]),
    ],
    pilotage: {
      scene: 'jeu',
      manche_id: 'm',
      passage_id: 't2',
      etape: 'ecoute',
      indices: 0,
      chrono_depart_ms: 1000,
      chrono_duree_s: 26,
      version: '2026-12-05T20:00:00.100000+00:00',
      ...pilotage,
    },
  } as unknown as EtatSalle;
}

const lu = (pilotage: Partial<BuzzLu['pilotage']> = {}, resultat: BuzzLu['resultat'] = {}) => ({
  pilotage: {
    scene: 'jeu',
    etape: 'buzz',
    passage_id: 't2',
    chrono_depart: '2026-12-05T20:00:05.678901+00:00',
    chrono_duree_s: 7,
    maj_le: '2026-12-05T20:00:05.679500+00:00',
    ...pilotage,
  },
  resultat: { ecoute_ms: 9500, bloquees: [3], buzz: 5, ...resultat },
});

describe('quand un buzz peut arriver', () => {
  it('pendant l’écoute d’un titre du Blind test, et jamais ailleurs', () => {
    expect(attendUnBuzz(ecoute())).toBe(true);
    for (const etape of ['pret', 'buzz', 'pause', 'karaoke', 'revele'])
      expect(attendUnBuzz(ecoute({ etape }))).toBe(false);
    expect(attendUnBuzz(ecoute({ scene: 'scores' }))).toBe(false);
    expect(attendUnBuzz(ecoute({ passage_id: null }))).toBe(false);
    expect(attendUnBuzz(ecoute({}, 'cinemime'))).toBe(false);
  });
});

describe('le buzz lu par l’écran', () => {
  it('passe au buzz, avec ses 7 s et l’équipe, sans toucher au reste', () => {
    const etat = ecoute();
    const suivant = avecLeBuzz(etat, lu());
    expect(suivant.pilotage).toEqual({
      ...etat.pilotage,
      etape: 'buzz',
      // La milliseconde inférieure, comme `etat_ecran` : la relecture complète ne change rien.
      chrono_depart_ms: Date.UTC(2026, 11, 5, 20, 0, 5, 678),
      chrono_duree_s: 7,
      version: '2026-12-05T20:00:05.679500+00:00',
    });
    expect(suivant.programme[1]!.passages[1]!.resultat).toEqual({
      ecoute_ms: 9500,
      bloquees: [3],
      buzz: 5,
    });
    expect(suivant.programme[1]!.passages[0]).toBe(etat.programme[1]!.passages[0]);
    expect(suivant.programme[0]).toBe(etat.programme[0]);
    // L'état de départ n'a pas bougé.
    expect(etat.pilotage.etape).toBe('ecoute');
  });

  it('rend le même objet pour tout ce qui n’est pas un buzz sur ce titre', () => {
    const etat = ecoute();
    for (const autre of [
      lu({ etape: 'ecoute' }),
      lu({ etape: 'revele' }),
      lu({ scene: 'scores' }),
      lu({ passage_id: 't1' }),
      lu({ passage_id: null }),
      lu({ chrono_depart: null }),
      lu({}, { buzz: null }),
    ])
      expect(avecLeBuzz(etat, autre)).toBe(etat);
    for (const ailleurs of [ecoute({ etape: 'pause' }), ecoute({ etape: 'buzz' })])
      expect(avecLeBuzz(ailleurs, lu())).toBe(ailleurs);
  });

  it('ignore un buzz qui n’est pas plus récent que l’état affiché', () => {
    // La musique a été relancée : la réponse, lente, montre encore le buzz d'avant.
    const relance = ecoute({ version: '2026-12-05T20:00:20.000000+00:00' });
    expect(avecLeBuzz(relance, lu())).toBe(relance);
    const meme = ecoute({ version: '2026-12-05T20:00:05.679500+00:00' });
    expect(avecLeBuzz(meme, lu())).toBe(meme);
    const illisible = ecoute();
    expect(avecLeBuzz(illisible, lu({ maj_le: '' }))).toBe(illisible);
  });
});
