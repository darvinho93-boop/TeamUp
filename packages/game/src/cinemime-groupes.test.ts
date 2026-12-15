import { describe, expect, it } from 'vitest';
import {
  formerGroupes,
  formerGroupesParEquipe,
  groupeDuJoueur,
  groupesDe,
  nombreDeGroupes,
  roleDuGroupe,
  type MembreGroupe,
} from './cinemime-groupes';
import { aleaDepuis } from './duels';

const membres = (n: number, prefixe = 'j'): MembreGroupe[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefixe}${i + 1}`, prenom: `Prénom ${i + 1}` }));

describe('nombre de groupes du Ciné-mime', () => {
  it('2 jusqu’à 10 joueurs, 3 jusqu’à 15, 4 au-delà', () => {
    const attendu = (n: number) => (n <= 10 ? 2 : n <= 15 ? 3 : 4);
    for (let n = 2; n <= 30; n++) expect(nombreDeGroupes(n), `${n} joueurs`).toBe(attendu(n));
  });

  it('jamais plus de groupes que de joueurs', () => {
    expect(nombreDeGroupes(0)).toBe(0);
    expect(nombreDeGroupes(1)).toBe(1);
    expect(nombreDeGroupes(2)).toBe(2);
  });

  it('au plus cinq par groupe jusqu’à 20 joueurs', () => {
    for (let n = 1; n <= 20; n++) {
      expect(Math.ceil(n / nombreDeGroupes(n)), `${n} joueurs`).toBeLessThanOrEqual(5);
    }
  });
});

describe('rôles des groupes', () => {
  it('le premier regarde, le dernier devine, ceux du milieu refont', () => {
    expect([0, 1].map((i) => roleDuGroupe(i, 2))).toEqual(['regarde', 'devine']);
    expect([0, 1, 2, 3].map((i) => roleDuGroupe(i, 4))).toEqual([
      'regarde',
      'refait',
      'refait',
      'devine',
    ]);
    expect(roleDuGroupe(0, 1)).toBe('seul');
  });
});

describe('tirage des groupes', () => {
  it('chaque joueur une seule fois, des tailles à une personne près', () => {
    for (let n = 1; n <= 30; n++) {
      const groupes = formerGroupes(membres(n), aleaDepuis(`t${n}`));
      expect(groupes).toHaveLength(nombreDeGroupes(n));
      const ids = groupes.flat().map((m) => m.id);
      expect([...ids].sort()).toEqual(
        membres(n)
          .map((m) => m.id)
          .sort(),
      );
      const tailles = groupes.map((g) => g.length);
      expect(Math.max(...tailles) - Math.min(...tailles)).toBeLessThanOrEqual(1);
    }
  });

  it('même hasard, mêmes groupes ; prénoms rangés dans chaque groupe', () => {
    const a = formerGroupes(membres(13), aleaDepuis('x'));
    expect(a).toEqual(formerGroupes(membres(13), aleaDepuis('x')));
    for (const g of a) {
      expect(g.map((m) => m.prenom)).toEqual(
        [...g.map((m) => m.prenom)].sort((x, y) => x.localeCompare(y, 'fr')),
      );
    }
  });

  it('une équipe vide n’a pas de groupes', () => {
    const groupes = formerGroupesParEquipe({ e1: membres(6), e2: [] }, aleaDepuis('y'));
    expect(Object.keys(groupes)).toEqual(['e1']);
  });
});

describe('relecture et groupe d’un joueur', () => {
  const groupes = formerGroupesParEquipe(
    { e1: membres(12, 'a'), e2: membres(7, 'b') },
    aleaDepuis('z'),
  );

  it('relit ce qui a été écrit, ignore le reste', () => {
    expect(groupesDe(JSON.parse(JSON.stringify(groupes)))).toEqual(groupes);
    expect(groupesDe(null)).toBeNull();
    expect(groupesDe([])).toBeNull();
    expect(groupesDe({ e1: 'n’importe quoi' })).toBeNull();
    expect(groupesDe({ e1: [[{ id: 'x' }]], e2: groupes['e2'] })).toEqual({ e2: groupes['e2'] });
  });

  it('trouve le groupe d’un joueur dans son équipe', () => {
    const premier = groupes['e1']![2]![0]!;
    expect(groupeDuJoueur(groupes, 'e1', premier.id)).toEqual({
      numero: 3,
      total: 3,
      membres: groupes['e1']![2],
    });
    expect(groupeDuJoueur(groupes, 'e2', premier.id)).toBeNull();
    expect(groupeDuJoueur(null, 'e1', premier.id)).toBeNull();
  });
});
