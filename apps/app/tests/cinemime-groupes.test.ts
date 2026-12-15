import { describe, expect, it } from 'vitest';
import {
  equipesARegrouper,
  groupesDuCinemime,
  groupesFusionnes,
  membresParEquipe,
} from '../src/lib/cinemime';

const passage = (id: string, ordre: number, equipe_id: string, statut = 'a_venir') => ({
  id,
  ordre,
  equipe_id,
  statut: statut as 'a_venir' | 'en_cours' | 'termine',
});

describe('groupes du Ciné-mime à la régie', () => {
  // Deux tours de trois équipes, dans l'ordre tiré : e2, e1, e3, puis de nouveau.
  const passages = [
    passage('p1', 1, 'e2', 'termine'),
    passage('p2', 2, 'e1', 'en_cours'),
    passage('p3', 3, 'e3'),
    passage('p4', 4, 'e2'),
    passage('p5', 5, 'e1'),
    passage('p6', 6, 'e3'),
  ];

  it('« Refaire » vise les équipes qui n’ont pas encore joué ce tour', () => {
    expect([...equipesARegrouper({ passages }, 'p2')].sort()).toEqual(['e1', 'e3']);
    const tour2 = passages.map((p) => (p.ordre <= 4 ? { ...p, statut: 'termine' as const } : p));
    expect([...equipesARegrouper({ passages: tour2 }, 'p5')].sort()).toEqual(['e1', 'e3']);
  });

  it('range les joueurs lus par équipe, sans les autres', () => {
    const joueurs = [
      { id: 'a', prenom: 'Léa', equipe_id: 'e1' },
      { id: 'b', prenom: 'Hugo', equipe_id: 'e2' },
      { id: 'c', prenom: 'Inès', equipe_id: null },
      { id: 'd', prenom: 'Karim', equipe_id: 'e1' },
    ];
    expect(membresParEquipe(joueurs, new Set(['e1']))).toEqual({
      e1: [
        { id: 'a', prenom: 'Léa' },
        { id: 'd', prenom: 'Karim' },
      ],
    });
  });

  it('les équipes non tirées gardent leurs groupes ; une équipe tirée vide perd les siens', () => {
    const g = (id: string) => [[{ id, prenom: id }]];
    expect(
      groupesFusionnes(
        { e1: g('a'), e2: g('b'), e3: g('c') },
        { e1: g('z') },
        new Set(['e1', 'e3']),
      ),
    ).toEqual({ e1: g('z'), e2: g('b') });
  });

  it('relit les groupes de la manche', () => {
    expect(groupesDuCinemime({ options: {} })).toBeNull();
    expect(groupesDuCinemime(null)).toBeNull();
    expect(
      groupesDuCinemime({ options: { groupes_mime: { e1: [[{ id: 'a', prenom: 'Léa' }]] } } }),
    ).toEqual({ e1: [[{ id: 'a', prenom: 'Léa' }]] });
  });
});
