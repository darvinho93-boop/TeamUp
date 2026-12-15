'use client';

import { useState, type CSSProperties } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { aleaDepuis, formerGroupesParEquipe } from '@teamup/game';
import { Salle } from '@/ecran/Salle';
import { useEchelleScene } from '@/ecran/useEchelleScene';
import { MESSAGES } from '@/i18n/messages';
import type { EtatJoueur, Langue } from '@/lib/partie';
import type { EtatSalle } from '@/lib/salle';
import { GroupeCine } from '@/joueur/GroupeCine';
import { MontrerCouleur } from '@/joueur/MontrerCouleur';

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
  'Mathéo',
  'Anaïs',
  'Vithusan',
  'Clémence',
  'Bastien',
];

/** Une soirée d'essai : `equipes` équipes de `joueurs`, groupes tirés d'une graine fixe. */
function soiree(equipes: number, joueurs: number) {
  const membres: Record<string, { id: string; prenom: string }[]> = {};
  for (let e = 1; e <= equipes; e++) {
    membres[`e${e}`] = Array.from({ length: joueurs }, (_, i) => ({
      id: `j${e}-${i}`,
      prenom: PRENOMS[(i + e * 3) % PRENOMS.length]!,
    }));
  }
  return { membres, groupes: formerGroupesParEquipe(membres, aleaDepuis('kit-cinemime')) };
}

export function KitCinemime({
  equipes,
  joueurs,
  etape,
  langue,
}: {
  equipes: number;
  joueurs: number;
  etape: string;
  langue: Langue;
}) {
  const [cadre, echelle] = useEchelleScene('contenir', 1);
  const [depart] = useState(() => Date.now());
  const { membres, groupes } = soiree(equipes, joueurs);
  const fini = etape === 'trouve' || etape === 'revue';
  const langues: Langue[] = langue === 'fr' ? ['fr'] : [langue, 'fr'];

  if (etape === 'telephone') {
    const moi = membres['e1']![0]!;
    const joueur: EtatJoueur = {
      joueur: { id: moi.id, prenom: moi.prenom, langue, capitaine: false },
      evenement: {
        id: 'kit',
        code: 'KITCIN',
        statut: 'en_cours',
        langues,
        photos_closes: false,
      },
      equipe: { id: 'e1', numero: 1, nom: 'Équipe 1', points: 0 },
      manche: { jeu: 'cinemime', ordre: 1, options: { groupes_mime: groupes } },
      prochaine: null,
      quiz: null,
      photos: null,
    } as unknown as EtatJoueur;
    return (
      <NextIntlClientProvider locale={langue} messages={MESSAGES[langue]}>
        <div className="tu-player">
          <div className="tu-player__body">
            <GroupeCine etat={joueur} />
            <MontrerCouleur numero={1} nom="Équipe 1" />
          </div>
        </div>
      </NextIntlClientProvider>
    );
  }

  const etat: EtatSalle = {
    serveur_ms: 0,
    evenement: {
      id: 'kit',
      code: 'KITCIN',
      langues,
      statut: 'en_cours',
      client_nom: 'Contrôle',
      creneau_minutes: 60,
      photos_closes: false,
    },
    pilotage: {
      scene: 'jeu',
      manche_id: 'ci',
      passage_id: 'p1',
      etape,
      indices: 0,
      chrono_depart_ms: etape === 'lance' ? depart : null,
      chrono_duree_s: etape === 'lance' ? 150 : null,
      version: 'kit',
    },
    equipes: Array.from({ length: equipes }, (_, i) => ({
      id: `e${i + 1}`,
      numero: i + 1,
      nom: `Équipe ${i + 1}`,
      points: 0,
      joueurs,
      prenoms: membres[`e${i + 1}`]!.map((m) => m.prenom),
    })),
    joueurs: equipes * joueurs,
    connectes: equipes * joueurs,
    programme: [
      {
        id: 'ci',
        jeu: 'cinemime',
        ordre: 1,
        statut: 'en_cours',
        options: { chrono_s: 150, groupes_mime: groupes },
        passages: Array.from({ length: equipes }, (_, i) => ({
          id: `p${i + 1}`,
          ordre: i + 1,
          statut: i === 0 && fini ? ('termine' as const) : ('a_venir' as const),
          equipe_id: `e${i + 1}`,
          points: i === 0 && fini ? 100 : null,
          resultat: {},
          contenu_id: null,
          public: {},
          secret: fini && i === 0 ? { fr: { film: 'Le Fabuleux Destin' } } : null,
          extrait: null,
        })),
      },
    ],
  } as unknown as EtatSalle;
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
