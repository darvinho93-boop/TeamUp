import { describe, expect, it } from 'vitest';
import {
  attenduesDe,
  avisDesMots,
  distance,
  ecrireAttendues,
  lireAttendues,
  motsDe,
  reconnaitre,
  reponsesTrouvees,
  type ReponseAttendue,
} from './reconnaissance';

const NOM_PROPRE: ReponseAttendue[] = [
  { libelle: 'Simplicité', variantes: ['simpl*', 'facile', 'moins de paperasse'] },
  { libelle: 'Pas de comptabilité de SCI', variantes: ['compta*', 'bilan'] },
  { libelle: 'Statut LMNP en meublé', variantes: ['lmnp', 'meubl*'] },
  {
    libelle: 'Exonération de plus-value pour la résidence principale',
    variantes: ['plus value', 'plusvalue', 'residence principale'],
  },
];

describe('motsDe', () => {
  it('ôte accents, ponctuation, petits mots et pluriels', () => {
    expect(motsDe("L'Exonération des Impôts !")).toEqual(['exoneration', 'impot']);
    expect(motsDe('Pas de compta')).toEqual(['pas', 'compta']);
    // Les deux côtés passent par la même règle : « frais » et « frai » se valent.
    expect(motsDe('frais')).toEqual(motsDe('frai'));
    expect(motsDe('bus')).toEqual(['bus']);
  });
});

describe('distance', () => {
  it('compte une inversion de deux lettres comme une faute', () => {
    expect(distance('simple', 'simlpe', 2)).toBe(1);
    expect(distance('meuble', 'meuble', 2)).toBe(0);
    expect(distance('amortissement', 'amortisement', 2)).toBe(1);
  });
  it("s'arrête au-delà du maximum", () => {
    expect(distance('chat', 'hippopotame', 1)).toBe(2);
  });
});

describe('reconnaitre', () => {
  it('reconnaît un mot, un début de mot et une expression', () => {
    expect(reconnaitre('Simple', NOM_PROPRE)?.reponse).toBe(0);
    expect(reconnaitre('simplicité', NOM_PROPRE)?.reponse).toBe(0);
    expect(reconnaitre('pas de comptabilité', NOM_PROPRE)?.reponse).toBe(1);
    expect(reconnaitre('LMNP', NOM_PROPRE)?.reponse).toBe(2);
    expect(reconnaitre('location meublée', NOM_PROPRE)?.reponse).toBe(2);
    expect(reconnaitre('pas de plus-value sur la RP', NOM_PROPRE)?.reponse).toBe(3);
    expect(reconnaitre('moins de paperasses', NOM_PROPRE)?.reponse).toBe(0);
  });
  it('pardonne les fautes de frappe selon la longueur', () => {
    expect(reconnaitre('simlpe', NOM_PROPRE)).toEqual({ reponse: 0, fautes: 1 });
    expect(reconnaitre('compatbilité', NOM_PROPRE)?.reponse).toBe(1);
    expect(reconnaitre('residance principal', NOM_PROPRE)?.reponse).toBe(3);
    // « lmnp » a quatre lettres : une faute, pas deux.
    expect(reconnaitre('lmpn', NOM_PROPRE)?.reponse).toBe(2);
    expect(reconnaitre('lnpq', NOM_PROPRE)).toBeNull();
  });
  it('ne reconnaît pas un mot hors sujet, ni une expression à moitié donnée', () => {
    expect(reconnaitre('chaussette', NOM_PROPRE)).toBeNull();
    expect(reconnaitre('résidence secondaire', NOM_PROPRE)).toBeNull();
    expect(reconnaitre('', NOM_PROPRE)).toBeNull();
    expect(reconnaitre('!!', NOM_PROPRE)).toBeNull();
  });
  it('préfère la variante la plus précise', () => {
    const attendues: ReponseAttendue[] = [
      { libelle: 'Impôt', variantes: ['impot'] },
      { libelle: 'Impôt sur les sociétés', variantes: ['impot societe'] },
    ];
    expect(reconnaitre('impôt sur les sociétés', attendues)?.reponse).toBe(1);
    expect(reconnaitre('impôts', attendues)?.reponse).toBe(0);
  });
});

describe('avisDesMots', () => {
  it('reconnu, puis doublon pour la même idée, le reste à juger', () => {
    expect(avisDesMots(['simple', 'facile', 'LMNP', 'chaussette', 'compta'], NOM_PROPRE)).toEqual([
      { avis: 'reconnu', reponse: 0 },
      { avis: 'doublon', reponse: 0, premier: 'simple' },
      { avis: 'reconnu', reponse: 2 },
      { avis: 'a-juger' },
      { avis: 'reconnu', reponse: 1 },
    ]);
  });
  it('ignore un mot rayé : le suivant sur la même idée devient le reconnu', () => {
    expect(avisDesMots(['simple', 'facile'], NOM_PROPRE, new Set(['simple']))).toEqual([
      { avis: 'a-juger' },
      { avis: 'reconnu', reponse: 0 },
    ]);
  });
});

describe('reponsesTrouvees', () => {
  it('les réponses rappelées par au moins un mot', () => {
    expect([...reponsesTrouvees(['facile', 'meublé', 'vélo'], NOM_PROPRE)].sort()).toEqual([0, 2]);
  });
});

describe('saisie des réponses attendues', () => {
  it('lit « libellé = variantes ; … » et la réécrit à l’identique', () => {
    const texte = 'Simplicité = simpl*, facile ; LMNP';
    const lues = lireAttendues(texte);
    expect(lues).toEqual([
      { libelle: 'Simplicité', variantes: ['simpl*', 'facile'] },
      { libelle: 'LMNP', variantes: ['LMNP'] },
    ]);
    expect(ecrireAttendues(lues!)).toBe(texte);
    expect(lireAttendues('')).toEqual([]);
  });
  it('refuse une saisie mal formée', () => {
    expect(lireAttendues(' = facile')).toBeNull();
    expect(lireAttendues('Simplicité = , ')).toBeNull();
    expect(lireAttendues(Array.from({ length: 21 }, (_, i) => `r${i}`).join(';'))).toBeNull();
  });
  it('ne garde que les réponses bien formées d’un secret', () => {
    expect(attenduesDe([{ libelle: 'A', variantes: ['a', 3] }, { libelle: '' }, 'x'])).toEqual([
      { libelle: 'A', variantes: ['a'] },
    ]);
    expect(attenduesDe(undefined)).toEqual([]);
  });
});
