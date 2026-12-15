'use client';

import { useState, type CSSProperties } from 'react';
import { Salle } from '@/ecran/Salle';
import { useEchelleScene } from '@/ecran/useEchelleScene';
import type { Langue } from '@/lib/partie';
import type { EtatSalle } from '@/lib/salle';
import type { SceneConsignes } from './scenes';

const PRENOMS = [
  'Camille',
  'Inès',
  'Kumar',
  'Priya',
  'Malik',
  'Léa',
  'Hugo',
  'Fatou',
  'Oscar',
  'Nora',
  'Élias',
  'Jade',
  'Balasubramaniam',
  'Marie-Alexandrine',
  'Gaspard',
  'Dina',
  'Tharshika',
  'Yanis',
  'Aurélien',
  'Sofia',
];

/** Un texte dans chaque langue de la soirée (le même, suffixé hors du français). */
function partout(langues: readonly Langue[], cle: string, texte: string) {
  return Object.fromEntries(
    langues.map((l) => [l, { [cle]: l === 'fr' ? texte : `${texte} (${l})` }]),
  );
}

/**
 * Une soirée d'essai pour la scène voulue, sans base : `equipes` équipes de `joueurs`. Les
 * contenus sont factices ; seuls comptent les consignes et la mise en page.
 */
function soiree(
  scene: SceneConsignes,
  equipes: number,
  joueurs: number,
  langue: Langue,
  depart: number,
) {
  const langues: Langue[] = langue === 'fr' ? ['fr'] : [langue, 'fr'];
  const liste = Array.from({ length: equipes }, (_, i) => ({
    id: `e${i + 1}`,
    numero: i + 1,
    nom: `Équipe ${i + 1}`,
    points: 0,
    joueurs,
    prenoms: Array.from({ length: joueurs }, (_, j) => PRENOMS[(j + i * 3) % PRENOMS.length]!),
    capitaine: PRENOMS[(i * 3) % PRENOMS.length]!,
  }));
  const pilotage = (etape: string | null, extra: object = {}) => ({
    scene: 'jeu',
    manche_id: 'm',
    passage_id: 'p1',
    etape,
    indices: 0,
    chrono_depart_ms: null,
    chrono_duree_s: null,
    version: 'kit',
    ...extra,
  });
  const passage = (extra: object = {}) => ({
    id: 'p1',
    ordre: 1,
    statut: 'en_cours' as const,
    equipe_id: null,
    points: null,
    resultat: {},
    contenu_id: null,
    public: {},
    secret: null,
    ...extra,
  });
  const base = {
    serveur_ms: 0,
    evenement: {
      id: 'kit',
      code: 'KITLOB',
      langues,
      statut: 'en_cours',
      client_nom: 'Contrôle',
      creneau_minutes: 90,
      photos_closes: true,
    },
    equipes: liste,
    joueurs: equipes * joueurs,
    connectes: equipes * joueurs,
  };
  const chrono = { chrono_depart_ms: depart, chrono_duree_s: 3600 };

  if (scene.startsWith('quiz')) {
    const mode = scene.slice('quiz-'.length);
    const question = Object.fromEntries(
      langues.map((l) => [
        l,
        {
          question: 'Quel pays a remporté la première Coupe du monde de football, en 1930 ?',
          propositions: ['Uruguay', 'Argentine', 'Brésil', 'Italie'],
        },
      ]),
    );
    const mises =
      mode === 'jetons'
        ? Object.fromEntries(
            liste.map((e) => [
              String(e.numero),
              { repartition: [e.numero % 4, 2, 1, 0], valide: e.numero % 2 === 0 },
            ]),
          )
        : null;
    return {
      ...base,
      pilotage: pilotage('question', { indices: 4, ...chrono }),
      programme: [
        {
          id: 'm',
          jeu: 'qcm2',
          ordre: 1,
          statut: 'en_cours',
          options: { mode, ...(mode === 'jetons' ? { jetons: joueurs } : {}) },
          jetons:
            mode === 'jetons'
              ? Object.fromEntries(
                  liste.map((e) => [String(e.numero), { depart: joueurs, restants: joueurs }]),
                )
              : null,
          passages: [passage({ public: question, mises, reponses: 12 })],
        },
      ],
    };
  }
  if (scene === 'formation' || scene === 'equipes') {
    return {
      ...base,
      equipes: scene === 'formation' ? [] : liste,
      pilotage: { ...pilotage(null), scene: 'equipes', manche_id: null, passage_id: null },
      programme: [],
    };
  }
  if (scene.startsWith('portrait')) {
    const cartes = Array.from({ length: 25 }, (_, i) =>
      partout(langues, 'nom', `${PRENOMS[i % PRENOMS.length]} ${i + 1}`),
    );
    const indices = Object.fromEntries(
      langues.map((l) => [
        l,
        {
          indices: [
            'Elle a chanté sur les plus grandes scènes du monde.',
            'Son surnom évoque un oiseau.',
          ],
        },
      ]),
    );
    return {
      ...base,
      pilotage: pilotage('vote', { indices: 2, ...chrono }),
      programme: [
        {
          id: 'm',
          jeu: 'portrait',
          ordre: 1,
          statut: 'en_cours',
          options: { mode: scene === 'portrait-voix' ? 'voix' : 'telephones' },
          grille: { cartes, ids: null, noire: null, retournees: {} },
          passages: [passage({ secret: indices, votes: { '2': true, '4': true } })],
        },
      ],
    };
  }
  if (scene.startsWith('photo')) {
    const photos =
      scene === 'photo'
        ? liste.map((e) => ({ equipe_id: e.id, chemin: `kit/${e.id}.jpg`, envoyee_ms: 0 }))
        : [];
    return {
      ...base,
      pilotage: pilotage('theme'),
      programme: [
        {
          id: 'm',
          jeu: 'photo2',
          ordre: 1,
          statut: 'en_cours',
          options: {},
          passages: [
            passage({ public: partout(langues, 'theme', 'La plus belle grimace'), photos }),
            passage({ id: 'p2', ordre: 2, statut: 'a_venir' }),
          ],
        },
      ],
    };
  }
  if (scene === 'duel') {
    return {
      ...base,
      pilotage: pilotage('face_a_face'),
      programme: [
        {
          id: 'm',
          jeu: 'grab',
          ordre: 1,
          statut: 'en_cours',
          options: {},
          passages: [
            passage({
              resultat: {
                duellistes: [
                  { joueur_id: 'a', prenom: 'Marie-Alexandrine', equipe: 1 },
                  { joueur_id: 'b', prenom: 'Balasubramaniam', equipe: 2 },
                ],
              },
            }),
          ],
        },
      ],
    };
  }
  // Surenchère au téléphone : le chrono qui court, puis les mots affichés avant le classement.
  const affiches = scene === 'surenchere-mots';
  const mots = Object.fromEntries(
    liste.map((e) => [
      String(e.numero),
      {
        valides: 6,
        liste: affiches
          ? Array.from({ length: 6 }, (_, i) => ({
              id: `${e.id}-${i}`,
              mot: ['cannelle', 'cumin', 'safran', 'muscade', 'paprika', 'curcuma'][i]!,
              refuse: false,
              masque: false,
            }))
          : null,
      },
    ]),
  );
  return {
    ...base,
    pilotage: pilotage(
      'chrono',
      affiches ? { chrono_depart_ms: depart - 120_000, chrono_duree_s: 60 } : chrono,
    ),
    programme: [
      {
        id: 'm',
        jeu: 'enchere2',
        ordre: 1,
        statut: 'en_cours',
        options: { mode: 'telephones', chrono_telephones_s: 60 },
        passages: [
          passage({
            public: partout(langues, 'theme', 'En cuisine'),
            secret: partout(langues, 'sujet', 'Citer des épices'),
            mots,
          }),
        ],
      },
    ],
  };
}

export function KitConsignes({
  scene,
  equipes,
  joueurs,
  langue,
}: {
  scene: SceneConsignes;
  equipes: number;
  joueurs: number;
  langue: Langue;
}) {
  const [cadre, echelle] = useEchelleScene('contenir', 1);
  const [depart] = useState(() => Date.now());
  const etat = soiree(scene, equipes, joueurs, langue, depart) as unknown as EtatSalle;
  return (
    <div
      ref={cadre}
      className="tu-stage-cadre"
      style={{ '--tu-stage-echelle': echelle } as CSSProperties}
    >
      <Salle etat={etat} decalageMs={0} qrSvg="" adresse="" projete />
    </div>
  );
}
