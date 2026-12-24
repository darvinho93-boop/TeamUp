'use client';

import { useContext, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { cx, teamModifier, Wordmark } from '@teamup/ui/react';
import { AnneauChrono } from './faire-part/AnneauChrono';
import { CachetCire } from './faire-part/CachetCire';
import { ClotureFairePart } from './faire-part/ClotureFairePart';
import {
  CHRONO_MIME_S,
  CHRONO_POINTS_COMMUNS_S,
  CHRONO_QUESTION_S,
  chronoDuelS,
  etatPaliers,
  formatChrono,
  type MembreGroupe,
  PALIERS,
  passageSuivant,
  POINTS_PAR_JETON_PLACE,
  POINTS_PAR_SURVIVANT,
  POINTS_RATE_PAR_AUTRE_EQUIPE,
  POINTS_TENU,
  reponsesTrouvees,
  roleDuGroupe,
  tempsDeJeu,
} from '@teamup/game';
import { groupesDuCinemime } from '@/lib/cinemime';
import {
  classement,
  equipeDe,
  mancheCourante,
  passageCourant,
  texteParLangue,
  type EquipeSalle,
  type EtatSalle,
  type MancheSalle,
  type PassageSalle,
  indicesMsDe,
} from '@/lib/salle';
import {
  chronoCinemime,
  chronoSurenchere,
  duellistesDe,
  ETAPE_FORMATION,
  ETAPE_TIRAGE_ORDRE,
  modeDeLaSurenchere,
  placeDeLaQuestion,
  scriptEnCours,
} from '@/lib/pilotage';
import { enTeteDuTheme } from '@/lib/mots';
import { jetonsAPoser, jetonsParQuestion, moyenneDe } from '@/lib/jetons';
import {
  arretDe,
  bandeDuRouleau,
  chuteDe,
  compteA,
  DUREE_DEVOILEMENT_MS,
  FIN_DEVOILEMENT_MS,
} from '@/lib/devoilement';
import { MESSAGES } from '@/i18n/messages';
import type { Langue } from '@/lib/partie';
import { IconeInstagram } from '@/marque/IconeInstagram';
import { INSTAGRAM } from '@/marque/instagram';
import { Pictogramme } from '@/marque/Pictogramme';
import { Ronds } from '@/marque/Ronds';
import {
  dispositionDesMembres,
  grilleDesEquipes,
  membresTries,
  pageA,
  pagesDe,
} from '@/lib/membres';
import { BandeauPrenoms, MessageBienvenue, useArrivees } from './BandeauPrenoms';
import { Celebration, useArrivee, type Force } from './Celebration';
import { Chrono, useMaintenant, useMonte } from './Chrono';
import { Recompense } from './Recompense';
import { SonsContexte } from './sons/useSons';
import { BlindTest } from './BlindTest';
import { Portrait } from './Portrait';
import { Explication } from './Explication';
import { SurenchereTelephones } from './SurenchereTelephones';
import { Tournoi } from './Tournoi';
import { estTournoi } from '@/lib/tournoi';
import { chapitreDe } from '@/lib/chapitres';
import { programmeVisible } from '@/lib/programme';
import {
  explicationDe,
  explicationMontreeQuiz,
  explicationMontreeSurenchere,
  attenduesDuTheme,
  visuelDe,
} from '@/lib/reponses-expliquees';
import { useAjusterQuiz } from './useAjusterQuiz';
import { useAjusterTexte } from './useAjusterTexte';
import { useTenirEnLargeur } from './useTenirEnLargeur';
import { OrdreTire, ordreDesEquipes, TirageOrdre, useMouvementReduit } from './TirageOrdre';
import { Multilingue } from './Multilingue';
import { ReponseExpliquee } from './ReponseExpliquee';
import { usePhotosSignees } from './usePhotosSignees';
import { Connaissance } from './Connaissance';
import { useCompteur } from './useCompteur';
import { Verdict } from './Verdict';
import { SalleContexte } from './SalleContexte';
import { rangsDExtinction, SUSPENSE_MS } from '@/lib/suspense';
import { INTERLUDE_MS, reglageDe } from '@/lib/sons';
import { extraitDe } from '@/lib/extraits';
import { VideoDeScene } from './VideoDeScene';
import { AccueilFairePart } from './faire-part/AccueilFairePart';
import { BonusFairePart } from './faire-part/BonusFairePart';
import { ThemeContexte } from './faire-part/useThemeSoiree';

/** L'entrée du nom d'un jeu, après l'interlude (`--tu-dur-verdict`). */
const ENTREE_TITRE_MS = 700;
import {
  CHANGEMENT_DE_PLACE_MS,
  DEPART_POUSSE_MS,
  egaliteEnTete,
  gainsDuDernierJeu,
  POUSSE_CLASSEMENT_MS,
  rangs,
  totauxAvant,
} from '@/lib/classement';
import { supabaseNavigateur } from '@/lib/supabase-navigateur';

interface Props {
  etat: EtatSalle;
  decalageMs: number;
  /** QR code de l'adresse de la partie, en SVG (rendu côté serveur). */
  qrSvg: string;
  adresse: string;
}

/** La scène que la régie a choisie : c'est tout ce que l'écran commun montre. */
export function Scene(props: Props) {
  const { etat } = props;
  // Une soirée à thème (2026-11-27) a son accueil, aux couleurs de ses hôtes.
  const theme = useContext(ThemeContexte);
  switch (etat.pilotage.scene) {
    case 'ouverture':
      return <Ouverture />;
    case 'accueil':
      return theme ? (
        <AccueilFairePart etat={etat} qrSvg={props.qrSvg} adresse={props.adresse} />
      ) : (
        <Accueil {...props} />
      );
    case 'equipes':
      // Lot 14 : avant la formation par la régie, les inscrits attendent leurs équipes.
      return etat.equipes.length === 0 ? (
        <EquipesAVenir etat={etat} />
      ) : (
        <EquipesDevoilees etat={etat} decalageMs={props.decalageMs} />
      );
    case 'programme':
      return <Programme etat={etat} />;
    case 'intro':
      return <Intro etat={etat} decalageMs={props.decalageMs} />;
    case 'jeu':
      return <Jeu {...props} />;
    case 'scores':
      return <Scores etat={etat} />;
    case 'connaissance':
      return <Connaissance etat={etat} decalageMs={props.decalageMs} />;
    case 'bonus':
      return <BonusFairePart etat={etat} decalageMs={props.decalageMs} />;
    case 'podium':
      return <Podium etat={etat} />;
    case 'instagram':
      return <Instagram etat={etat} />;
    case 'cloture':
      // Une soirée à thème finit sur leur carte (T2, 2026-11-28).
      return theme ? <ClotureFairePart etat={etat} /> : <Cloture etat={etat} />;
  }
}

function Pastille({ equipe, grande }: { equipe: EquipeSalle; grande?: boolean }) {
  return (
    <span
      className={cx(
        'tu-team tu-team--badge',
        teamModifier(equipe.numero),
        grande && 'tu-stage-badge--grand',
      )}
    >
      {equipe.nom}
    </span>
  );
}

/** Avant la page du QR code : les quatre ronds du teaser, en boucle, jusqu'à « Accueil ». */
function Ouverture() {
  return (
    <div className="tu-stage__body tu-stage-ouverture" data-scene="ouverture">
      <Ronds mode="boucle" />
    </div>
  );
}

function Accueil({ etat, qrSvg, adresse }: Props) {
  const t = useTranslations('ecran');
  // Sans la migration du 2026-11-04, pas de prénoms : ni bandeau, ni message d'accueil.
  const prenoms = etat.prenoms;
  const arrivees = useArrivees(prenoms ?? []);
  return (
    <div className="tu-stage__body tu-stage-accueil" data-scene="accueil">
      <div className="tu-stage-accueil__haut">
        <div className="tu-stage-qr" dangerouslySetInnerHTML={{ __html: qrSvg }} />
        <div className="tu-stage-accueil__texte">
          <span className="tu-marque">
            <Pictogramme taille="coin" />
            <Wordmark className="tu-stage-accueil__logo" />
          </span>
          {/* Le geste d'abord, puis l'étape suivante (audit du 2026-11-26). */}
          <p className="tu-stage__l" data-testid="scannez">
            {t('scannez')}
          </p>
          <p className="tu-stage__m">
            {process.env.NEXT_PUBLIC_WIFI_SALLE
              ? t('wifiAvantScan', { reseau: process.env.NEXT_PUBLIC_WIFI_SALLE })
              : t('puisPrenom')}
          </p>
          <p className="tu-stage-code" data-testid="code">
            {etat.evenement.code}
          </p>
          <p className="tu-stage__m tu-stage__muted">{t('ouLien')}</p>
          <p className="tu-stage-lien" data-testid="lien">
            {adresse}/{etat.evenement.code}
          </p>
          <p className="tu-stage__m" data-testid="joueurs">
            {t('joueurs', { n: etat.joueurs })}
          </p>
          {prenoms && <MessageBienvenue arrivees={arrivees} />}
        </div>
      </div>
      {/* Les joueurs déjà arrivés glissent sous le QR code (2026-11-04). */}
      {prenoms && prenoms.length > 0 && (
        <BandeauPrenoms prenoms={prenoms} nouveaux={arrivees?.nouveaux ?? []} />
      )}
    </div>
  );
}

/**
 * Toutes les équipes et tous leurs membres, capitaine en tête. Selon le réglage de la Salle,
 * tous les prénoms d'un coup (la police s'ajuste à la plus grande équipe), ou des pages en 2 rem.
 * Les pages tournent seules et toutes ensemble : la page se déduit de l'heure de la base, donc
 * deux écrans montrent la même.
 */
/** Scène « Équipes » avant la formation : le nombre d'inscrits, les équipes arrivent. */
function EquipesAVenir({ etat }: { etat: EtatSalle }) {
  const t = useTranslations('ecran');
  return (
    <div className="tu-stage__body" data-testid="equipes-a-venir">
      <p className="tu-stage__xl tu-stage-centre">{t('joueurs', { n: etat.joueurs })}</p>
      <p className="tu-stage__m tu-stage-centre tu-stage__muted">{t('equipesAVenir')}</p>
      {/* Ce que l'invité peut faire en attendant (lot B, 2026-12-15). */}
      <p className="tu-stage__m tu-stage-centre" data-testid="equipes-a-venir-consigne">
        {t('equipesTelephone')}
      </p>
    </div>
  );
}

/**
 * La scène Équipes, et son dévoilement en machine à sous (2026-11-04). À l'étape « formation »,
 * la grille est remontée (sa clé : l'instant du départ) et note l'heure de son montage ; tout le
 * reste se joue en CSS, délais calculés une fois pour toutes depuis le départ posé par la base :
 * deux écrans, ou un écran rechargé, montrent la même image. Sous `prefers-reduced-motion`, la
 * grille d'emblée.
 */
function EquipesDevoilees({ etat, decalageMs }: { etat: EtatSalle; decalageMs: number }) {
  const reduit = useMouvementReduit();
  const monte = useMonte();
  const { etape, chrono_depart_ms: departMs } = etat.pilotage;
  const depart = monte && !reduit && etape === ETAPE_FORMATION ? departMs : null;
  return (
    <Equipes
      key={depart ?? 'grille'}
      etat={etat}
      decalageMs={decalageMs}
      departDevoilement={depart}
    />
  );
}

/** Les animations CSS du dévoilement, comptées depuis son départ (`stage.css`, `celebration.css`). */
const ANIMATIONS_DU_DEVOILEMENT = new Set([
  'tu-carte-arret',
  'tu-clac',
  'tu-rouleaux-arret',
  'tu-confetti-chute',
  'tu-feu-eclat',
]);

/** Le compteur d'une carte pendant le dévoilement : il suit les prénoms qui tombent. */
function CompteurAnime({
  textes,
  arret,
  affiches,
  effectif,
  ecouleMs,
}: {
  /** Le libellé pour chaque compte, de 0 à l'effectif (« 3 joueurs »). */
  textes: string[];
  arret: number;
  affiches: number;
  effectif: number;
  /** Le temps écoulé depuis le départ du dévoilement, au montage. */
  ecouleMs: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [montage] = useState(() => performance.now());
  useEffect(() => {
    let id = 0;
    const pas = () => {
      const n = compteA(ecouleMs + performance.now() - montage, arret, affiches, effectif);
      if (ref.current) ref.current.textContent = textes[n] ?? '';
      if (n < effectif) id = requestAnimationFrame(pas);
    };
    pas();
    return () => cancelAnimationFrame(id);
  }, [textes, arret, affiches, effectif, ecouleMs, montage]);
  return (
    <span ref={ref} className="tu-stage-team__nombre">
      {textes[compteA(ecouleMs, arret, affiches, effectif)]}
    </span>
  );
}

/** Les rouleaux d'une carte pendant le dévoilement : une bande de prénoms par colonne. */
function Rouleaux({
  salle,
  graine,
  colonnes,
  longueur,
}: {
  salle: readonly string[];
  graine: string;
  colonnes: number;
  longueur: number;
}) {
  return (
    <li className="tu-rouleaux" aria-hidden="true">
      {Array.from({ length: colonnes }, (_, c) => {
        const bande = bandeDuRouleau(salle, `${graine}-${c}`, longueur);
        return (
          <div
            key={c}
            className="tu-rouleau"
            style={{ '--tu-rouleau-n': longueur, '--tu-rouleau-decale': c } as CSSProperties}
          >
            <div className="tu-rouleau__bande">
              {[...bande, ...bande].map((p, i) => (
                <span key={i} className="tu-stage-membre tu-rouleau__prenom">
                  {p}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </li>
  );
}

function Equipes({
  etat,
  decalageMs,
  departDevoilement,
}: {
  etat: EtatSalle;
  decalageMs: number;
  /** Le départ du dévoilement en cours, posé par la base ; `null` hors dévoilement. */
  departDevoilement: number | null;
}) {
  const t = useTranslations('ecran');
  const grille = grilleDesEquipes(etat.equipes.length);
  const { colonnes, rangees } = grille;
  const disposition = dispositionDesMembres(
    grille,
    Math.max(0, ...etat.equipes.map((e) => e.prenoms.length)),
    etat.membres_mode ?? 'tous',
  );
  const { parPage, ajuste } = disposition;
  // La scène donne ses rangs et ses colonnes à la liste (des nombres) ; en mode « tous », la
  // feuille de style en tire aussi la taille des prénoms.
  const reglage = {
    '--tu-stage-membres-rangs': disposition.rangs,
    '--tu-stage-membres-colonnes': disposition.colonnes,
  } as CSSProperties;
  const equipes = etat.equipes.map((e) => ({
    ...e,
    pages: pagesDe(membresTries(e.prenoms, e.capitaine), parPage),
  }));

  // Le dévoilement : le temps écoulé depuis son départ, au montage de la grille (sa clé).
  const [montageMs] = useState(() => Date.now());
  const ecouleMs = departDevoilement === null ? null : montageMs + decalageMs - departDevoilement;
  const enDirect = ecouleMs !== null && ecouleMs < DUREE_DEVOILEMENT_MS;
  const [fini, setFini] = useState(false);
  const machine = enDirect && !fini;
  // Le décalage d'horloge se remesure à chaque relecture : les minuteurs visent le temps qui reste
  // vraiment (sinon une relecture toutes les quelques secondes repoussait la fin sans cesse).
  const decalageRef = useRef(decalageMs);
  useEffect(() => {
    decalageRef.current = decalageMs;
  }, [decalageMs]);
  useEffect(() => {
    if (!enDirect || departDevoilement === null) return;
    const reste = FIN_DEVOILEMENT_MS - (Date.now() + decalageRef.current - departDevoilement);
    const fin = setTimeout(() => setFini(true), Math.max(0, reste));
    return () => clearTimeout(fin);
  }, [enDirect, departDevoilement]);
  // Les animations du dévoilement (délais comptés depuis le départ) se calent sur l'heure de la
  // base, une fois la première image peinte : une scène lourde (huit cartes de rouleaux flous)
  // met du temps à paraître, et les animations CSS ne partent qu'à ce moment-là ; elles
  // retarderaient sur le roulement et sur la cymbale.
  const corpsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!machine || departDevoilement === null) return;
    const id = requestAnimationFrame(() => {
      const corps = corpsRef.current;
      const maintenant = document.timeline.currentTime;
      if (!corps || typeof maintenant !== 'number') return;
      const depart = maintenant - (Date.now() + decalageMs - departDevoilement);
      for (const a of corps.getAnimations({ subtree: true })) {
        if (a instanceof CSSAnimation && ANIMATIONS_DU_DEVOILEMENT.has(a.animationName)) {
          a.startTime = depart;
        }
      }
    });
    return () => cancelAnimationFrame(id);
  }, [machine, departDevoilement, decalageMs]);
  // Un « tic » à chaque carte qui s'arrête (un battement : il se pose sur le roulement), programmé
  // une fois (ou à l'activation du son), jamais à chaque relecture.
  const jouer = useContext(SonsContexte);
  const nbEquipes = equipes.length;
  useEffect(() => {
    if (!jouer || departDevoilement === null) return;
    const maintenant = Date.now() + decalageRef.current - departDevoilement;
    for (let k = 0; k < nbEquipes; k++) {
      const reste = arretDe(k, nbEquipes) - maintenant;
      if (reste > 0) jouer('tic', reste);
    }
  }, [jouer, departDevoilement, nbEquipes]);

  const maintenant =
    useMaintenant(!machine && equipes.some((e) => e.pages.length > 1)) + decalageMs;
  // Au premier rendu, la première page : le serveur et le navigateur n'ont pas la même heure.
  // Pendant un dévoilement aussi : les prénoms tombent à des places qui ne bougent pas.
  const monte = useMonte();
  const pages = equipes.map((e) => (monte && !machine ? pageA(maintenant, e.pages.length) : 0));
  // Un nom d'équipe ou un prénom trop long pour sa ligne se réduit, lui seul.
  const grilleRef = useRef<HTMLUListElement>(null);
  const cleGrille = `${pages.join()}:${equipes.map((e) => `${e.nom}:${e.prenoms.length}`).join()}:${ajuste}`;
  useTenirEnLargeur(grilleRef, cleGrille, '.tu-stage-membre');
  // Le nom partage sa ligne avec l'effectif : il peut descendre plus bas (24 caractères au plus
  // depuis un téléphone).
  useTenirEnLargeur(grilleRef, cleGrille, '.tu-stage-team__nom', 0.5);
  const salle = etat.equipes.flatMap((e) => e.prenoms);
  return (
    <div
      className="tu-stage__body tu-stage-equipes"
      data-scene="equipes"
      ref={corpsRef}
      data-devoilement={machine ? 'en-cours' : undefined}
    >
      {/* Le titre dit quoi faire ; le rappel du téléphone, sur la même ligne (lot B, 2026-12-15). */}
      <div className="tu-stage-titre-ligne">
        <h1 className="tu-stage__xl">{t('equipes')}</h1>
        <p className="tu-stage__m tu-stage__muted">{t('equipesSurTelephone')}</p>
      </div>
      <ul
        ref={grilleRef}
        className={cx(
          'tu-stage-teams tu-stage-teams--scene',
          `tu-stage-teams--${colonnes}`,
          rangees === 2 && 'tu-stage-teams--2-rangees',
        )}
      >
        {equipes.map((e, n) => {
          const page = pages[n] ?? 0;
          const membres = e.pages[page] ?? [];
          const arret = arretDe(n, equipes.length);
          return (
            <li
              key={e.id}
              className={cx(
                'tu-stage-team',
                teamModifier(e.numero),
                machine && 'tu-stage-team--machine',
              )}
              style={
                machine && ecouleMs !== null
                  ? ({ '--tu-arret': `${arret}ms` } as CSSProperties)
                  : undefined
              }
            >
              <CachetCire numero={e.numero} />
              <span className="tu-stage-team__tete">
                <span className="tu-stage-team__nom">{e.nom}</span>
                {machine && ecouleMs !== null ? (
                  <CompteurAnime
                    textes={Array.from({ length: e.joueurs + 1 }, (_, i) =>
                      i === 0 ? '' : t('joueurs', { n: i }),
                    )}
                    arret={arret}
                    affiches={membres.length}
                    effectif={e.joueurs}
                    ecouleMs={ecouleMs}
                  />
                ) : (
                  <span className="tu-stage-team__nombre">{t('joueurs', { n: e.joueurs })}</span>
                )}
              </span>
              <ul
                key={page}
                className={cx(
                  'tu-stage-membres tu-stage-reveal',
                  ajuste ? 'tu-stage-membres--ajuste' : 'tu-stage-membres--carrousel',
                  machine && 'tu-stage-membres--machine',
                )}
                style={reglage}
                data-testid={`membres-${e.numero}`}
                data-page={page}
              >
                {membres.map((m, i) => (
                  <li
                    key={i}
                    className="tu-stage-membre"
                    style={
                      machine && ecouleMs !== null
                        ? ({
                            '--tu-chute': `${chuteDe(arret, i, membres.length)}ms`,
                          } as CSSProperties)
                        : undefined
                    }
                  >
                    {m.capitaine && (
                      <>
                        <span className="tu-stage-membre__capitaine" aria-hidden="true">
                          ★
                        </span>
                        <span className="tu-visually-hidden">{t('capitaine')} : </span>
                      </>
                    )}
                    {m.prenom}
                  </li>
                ))}
                {machine && (
                  <Rouleaux
                    salle={salle}
                    graine={`${etat.evenement.id}-${departDevoilement}-${e.numero}`}
                    colonnes={disposition.colonnes}
                    longueur={Math.max(disposition.rangs, 6) + 4}
                  />
                )}
              </ul>
              {e.pages.length > 1 && (
                <span className="tu-stage-points" aria-hidden="true">
                  {e.pages.map((_, i) => (
                    <span
                      key={i}
                      className={cx('tu-stage-point', i === page && 'tu-stage-point--actif')}
                    />
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {/* La fête à la cymbale, programmée dès le départ (5 s), si l'écran voit le dévoilement. */}
      {enDirect && ecouleMs !== null && (
        <div
          className="tu-stage-equipes__fete"
          style={
            {
              '--tu-celebration-depart': `${DUREE_DEVOILEMENT_MS}ms`,
            } as CSSProperties
          }
        >
          <Celebration force={2} />
        </div>
      )}
    </div>
  );
}

function Programme({ etat }: { etat: EtatSalle }) {
  const t = useTranslations();
  const jeux = programmeVisible(etat.programme);
  // Le classement à côté du programme, dès qu'une équipe a des points (2026-12-13) : au mariage du
  // 5/12, la salle ne savait pas où elle en était entre deux jeux.
  const rangs = classement(etat);
  const avecClassement = rangs.some((e) => e.points !== 0);
  const listeRangs = useRef<HTMLOListElement>(null);
  useTenirEnLargeur(
    listeRangs,
    `${avecClassement}:${rangs.map((e) => e.nom).join()}`,
    '.tu-stage-programme__nom',
  );
  // Au-delà de quatre jeux, deux colonnes (2026-10-30) : une seule laissait la moitié droite vide.
  // Avec le classement, une seule : il prend la place de la seconde.
  const colonnes = jeux.length > 4 && !avecClassement ? 2 : 1;
  // Une soirée racontée en chapitres (2026-12-04) : le chapitre, puis le nom du jeu dessous.
  const chapitres = jeux.some((m) => chapitreDe(m.options));
  return (
    <div className="tu-stage__body" data-scene="programme">
      <h1 className="tu-stage__xl">{t('ecran.programme')}</h1>
      <div className="tu-stage-programme" data-classement={avecClassement || undefined}>
        <ol
          className={cx(
            'tu-stage-list tu-stage-list--programme',
            colonnes === 2 && 'tu-stage-list--2-colonnes',
            chapitres && 'tu-stage-list--chapitres',
          )}
          style={
            {
              '--tu-programme-n': Math.max(1, Math.ceil(jeux.length / colonnes)),
            } as CSSProperties
          }
        >
          {jeux.map((m) => (
            <li
              key={m.id}
              className={cx(
                'tu-stage-list__item',
                (m.statut === 'en_cours' || m.id === etat.pilotage.manche_id) &&
                  'tu-stage-list__item--courant',
                m.statut === 'terminee' && 'tu-stage-list__item--fait',
              )}
            >
              {chapitreDe(m.options) ? (
                <span className="tu-stage-list__libelle">
                  <span>{chapitreDe(m.options)}</span>
                  <span className="tu-stage-list__jeu">{t(`jeux.${m.jeu}`)}</span>
                </span>
              ) : (
                t(`jeux.${m.jeu}`)
              )}
            </li>
          ))}
        </ol>
        {avecClassement && (
          <section className="tu-stage-programme__classement" data-testid="programme-classement">
            <h2 className="tu-stage-programme__titre">{t('ecran.scores')}</h2>
            <ol
              ref={listeRangs}
              className="tu-stage-programme__rangs"
              style={{ '--tu-rangs-n': Math.max(1, rangs.length) } as CSSProperties}
            >
              {rangs.map((e, i) => (
                <li key={e.id} className={cx('tu-stage-programme__rang', teamModifier(e.numero))}>
                  <span className="tu-stage-programme__place">{i + 1}</span>
                  <span className="tu-stage-programme__nom">{e.nom}</span>
                  <span className="tu-stage-programme__points">{e.points}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}

function Intro({ etat, decalageMs }: { etat: EtatSalle; decalageMs: number }) {
  const t = useTranslations();
  const theme = useContext(ThemeContexte);
  const manche = mancheCourante(etat);
  // Le nom du jeu entre en rebond quand le logo de l'interlude s'efface, sur le jingle
  // (2026-11-19) : seulement à la présentation vue en direct. Ni au chargement, ni dans l'aperçu,
  // ni sans mouvement, ni au retour d'une explication (le marqueur tombe après l'entrée).
  const { apercu, premiere } = useContext(SalleContexte);
  const monte = useMonte();
  const reduit = useMouvementReduit();
  const [entree, setEntree] = useState(() => monte && !apercu && !premiere && !reduit);
  useEffect(() => {
    if (!entree) return;
    const fin = setTimeout(() => setEntree(false), INTERLUDE_MS + ENTREE_TITRE_MS);
    return () => clearTimeout(fin);
  }, [entree]);
  if (!manche) return null;
  const script = scriptEnCours(manche.jeu, 'intro', etat.pilotage.etape);
  if (script) {
    return (
      <Explication
        jeu={manche.jeu}
        script={script}
        langues={etat.evenement.langues}
        departMs={etat.pilotage.chrono_depart_ms}
        decalageMs={decalageMs}
      />
    );
  }
  if (etat.pilotage.etape === ETAPE_TIRAGE_ORDRE) {
    return (
      <TirageOrdre
        jeu={manche.jeu}
        mancheId={manche.id}
        ordre={ordreDesEquipes(etat, manche)}
        departMs={etat.pilotage.chrono_depart_ms}
        decalageMs={decalageMs}
      />
    );
  }
  // Sa place au programme, numérotée comme sur la scène Programme.
  // Un jeu bonus caché n'y est pas encore : présenté avant d'être lancé, il n'a pas de numéro.
  const place = programmeVisible(etat.programme).findIndex((m) => m.id === manche.id) + 1;
  // La règle encadrée en haut, dans toutes les langues de la soirée (2026-10-22), puis le nom.
  // Au thème (T2), la feuille de style la range sous le nom, sans cadre.
  return (
    <div className="tu-stage__body tu-stage-intro tu-stage-reveal" data-scene="intro">
      <section className="tu-stage-regle tu-stage-regle--sous-marques" data-testid="regle">
        <p className="tu-stage-regle__titre">{t('ecran.commentJouer')}</p>
        <Multilingue
          textes={etat.evenement.langues.map((langue) => ({
            langue,
            texte: MESSAGES[langue].ecran.regles[manche.jeu],
          }))}
        />
      </section>
      <div className="tu-stage-centre">
        {theme?.theme.fichiers.arche && <span className="tu-fp-arche" aria-hidden="true" />}
        {theme && place > 0 && (
          <p className="tu-fp-rang" data-testid="rang-du-jeu">
            {t('ecran.rangDuJeu', { n: place })}
          </p>
        )}
        {chapitreDe(manche.options) && (
          <p className="tu-stage-intro__chapitre" data-testid="chapitre">
            {chapitreDe(manche.options)}
          </p>
        )}
        <h1
          className={cx(
            'tu-stage__giant tu-stage-intro__jeu',
            entree && 'tu-stage-intro__jeu--entree',
          )}
        >
          {t(`jeux.${manche.jeu}`)}
        </h1>
        {manche.options['ordre_tire'] === true && (
          <OrdreTire ordre={ordreDesEquipes(etat, manche)} />
        )}
      </div>
    </div>
  );
}

function Jeu(props: Props) {
  const manche = mancheCourante(props.etat);
  if (manche?.jeu === 'list2') return <PointsCommuns {...props} />;
  if (manche?.jeu === 'enchere2') return <Surenchere {...props} manche={manche} />;
  if (manche?.jeu === 'qcm2') return <Quiz {...props} manche={manche} />;
  if (manche?.jeu === 'mime2') return <Mime {...props} />;
  if (manche?.jeu === 'cinemime') return <CineMime {...props} />;
  if (manche?.jeu === 'photo2') return <Photo {...props} manche={manche} />;
  if (estTournoi(manche)) return <Tournoi etat={props.etat} />;
  if (manche?.jeu === 'grab' || manche?.jeu === 'cup') return <Duel {...props} jeu={manche.jeu} />;
  if (manche?.jeu === 'blind') return <BlindTest {...props} manche={manche} />;
  if (manche?.jeu === 'portrait') return <Portrait {...props} manche={manche} />;
  return null;
}

/** Le chrono vient de s'arrêter à un palier : un carillon appelle l'indice. */
function SonDeLArret({ palier }: { palier: number | null }) {
  const jouer = useContext(SonsContexte);
  const dernier = useRef(palier);
  useEffect(() => {
    const avant = dernier.current;
    dernier.current = palier;
    if (jouer && palier !== null && palier !== avant) jouer('indice');
  }, [jouer, palier]);
  return null;
}

/** Ce que voit la salle pendant que la régie passe un passage resté sans équipe. */
function UnInstant() {
  const t = useTranslations('ecran');
  return (
    <div className="tu-stage__body" data-testid="un-instant">
      <p className="tu-stage__xl tu-stage-centre">{t('unInstant')}</p>
    </div>
  );
}

function PointsCommuns({ etat, decalageMs }: Props) {
  const t = useTranslations('ecran');
  const passage = passageCourant(etat);
  const equipe = equipeDe(etat, passage?.equipe_id ?? null);
  const { etape, chrono_depart_ms: depart } = etat.pilotage;
  const langues = etat.evenement.langues;
  const maintenant = useMaintenant(etape === 'lance');
  // Verdict vu par cet écran : la fête (d'autant plus grande que le palier est tôt) et les points
  // qui défilent ; au rechargement, le verdict posé d'emblée.
  const verdictVu = useArrivee(etape === 'trouve' || etape === 'echec');
  const ecouleFige = passage?.resultat['ecoule_ms'];
  const fini = typeof ecouleFige === 'number';
  const ecoule = fini
    ? ecouleFige
    : depart === null
      ? 0
      : Math.max(0, maintenant + decalageMs - depart);
  // Le temps de jeu : figé à la fin de chaque palier, jusqu'à l'indice et un peu après.
  const jeu =
    fini || !passage ? { jeuMs: ecoule, arret: null } : tempsDeJeu(ecoule, indicesMsDe(passage));
  // Chrono, paliers, jusqu'à trois indices en trois langues, verdict : réduits ensemble jusqu'à
  // tenir dans la scène. L'arrêt au palier ajoute une ligne, il compte dans la clé.
  const jeuRef = useRef<HTMLDivElement>(null);
  useAjusterTexte(
    jeuRef,
    `${passage?.id}:${etape}:${etat.pilotage.indices}:${langues.join()}:${jeu.arret !== null}`,
    '--tu-pc-echelle',
  );
  // Le point commun montré à la salle, en taille plateau, réduit jusqu'à tenir (2026-11-19).
  const lectureRef = useRef<HTMLDivElement>(null);
  useAjusterTexte(lectureRef, `${passage?.id}:${etape}:${langues.join()}`, '--tu-lecture-echelle');
  if (!passage) return null;
  // Équipe supprimée (panne du 2026-10-31) : plus une scène vide ; la régie peut passer.
  if (!equipe) return <UnInstant />;

  const { palier, restesS } = etatPaliers(jeu.jeuMs);

  // Le verdict commun (2026-11-19) : plein écran, le palier, les points qui défilent.
  if (etape === 'trouve' || etape === 'echec') {
    const trouve = etape === 'trouve';
    const multiplicateur = PALIERS[palier]?.multiplicateur;
    // Sans la migration du 2026-11-29, la base ne le donne pas : le verdict reste tel quel.
    const pointCommun = texteParLangue(passage.secret, 'reponse', langues);
    return (
      <Verdict
        scene="list2"
        etape={etape}
        ton={trouve ? 'vert' : 'rouge'}
        equipe={equipe}
        titre={trouve ? t('trouve') : t('rate')}
        detail={
          trouve && multiplicateur ? (
            <p className="tu-verdict__detail">
              {t('palierVerdict', { n: palier + 1, mult: multiplicateur })}
            </p>
          ) : !trouve && pointCommun.length > 0 ? (
            // Raté : la salle découvre enfin le point commun (2026-11-29).
            <div className="tu-verdict__reponse">
              <p className="tu-stage__m">{t('pointCommun')}</p>
              <Multilingue
                testId="point-commun"
                className="tu-stage-multi--geant"
                textes={pointCommun}
              />
            </div>
          ) : undefined
        }
        points={trouve ? (passage.points ?? 0) : null}
        fete={trouve ? ((palier + 1) as Force) : null}
        enDirect={verdictVu}
      />
    );
  }

  const palierArrete = etape === 'lance' ? (jeu.arret?.palier ?? null) : null;
  const indices = langues.flatMap((langue) => {
    const liste = passage.secret?.[langue]?.['indices'];
    // La régie reçoit tous les indices : l'aperçu n'en montre pas plus que l'écran.
    return Array.isArray(liste)
      ? [{ langue, liste: (liste as string[]).slice(0, etat.pilotage.indices) }]
      : [];
  });

  return (
    <div className="tu-stage__body" data-scene="list2" data-etape={etape ?? ''}>
      <SonDeLArret palier={palierArrete} />
      <p className="tu-stage__head-line">
        <Pastille equipe={equipe} grande />
      </p>

      {etape === 'pret' && (
        <p className="tu-stage__xl tu-stage-centre">{t('yeuxFermes', { equipe: equipe.nom })}</p>
      )}

      {etape === 'consigne' && (
        <div ref={lectureRef} className="tu-stage-centre tu-stage-lecture tu-stage-reveal">
          <p className="tu-stage__m tu-stage__muted">{t('pointCommun')}</p>
          <Multilingue
            testId="point-commun"
            className="tu-stage-multi--plateau"
            textes={texteParLangue(passage.secret, 'reponse', langues)}
          />
        </div>
      )}

      {etape === 'masque' && (
        <div className="tu-stage-centre">
          {/* Rien du point commun : l'équipe rouvre les yeux et ne doit pas le lire. */}
          <p className="tu-stage__xl">{t('ouvrezLesYeux', { equipe: equipe.nom })}</p>
          <p className="tu-stage__l" data-testid="qui-est-debout">
            {t('quiEstDebout')}
          </p>
        </div>
      )}

      {etape === 'lance' && (
        <div className="tu-stage-jeu" ref={jeuRef}>
          <Chrono
            departMs={depart}
            dureeS={CHRONO_POINTS_COMMUNS_S}
            decalageMs={decalageMs}
            className={cx('tu-stage__giant', jeu.arret && 'tu-stage__muted')}
            arret={jeu.jeuMs}
          />
          {/* Une couleur par palier, son temps restant dessous (il descend pendant le palier, puis
              reste à 0:00) ; l'indice qu'il ouvre prend sa couleur. */}
          <ol className="tu-stage-paliers">
            {PALIERS.map((p, i) => (
              <li
                key={i}
                className={cx(
                  'tu-stage-palier',
                  `tu-stage-palier--${i + 1}`,
                  i === palier && 'tu-stage-palier--actif',
                )}
              >
                <span>{t('palier', { n: i + 1 })}</span>
                <span className="tu-stage-palier__mult">×{p.multiplicateur}</span>
                <span className="tu-stage-palier__duree">
                  {formatChrono(restesS[i] ?? p.dureeS)}
                </span>
              </li>
            ))}
          </ol>
          {jeu.arret && (
            <p className="tu-stage__l" data-testid="arret" role="status">
              {jeu.arret.repriseDansMs === null
                ? t('arretIndice')
                : t('reprise', { s: Math.ceil(jeu.arret.repriseDansMs / 1000) })}
            </p>
          )}
          {etat.pilotage.indices > 0 && indices.length > 0 && (
            <div className="tu-stage-indices" data-testid="indices">
              {indices[0]!.liste.map((_, i) => (
                // L'indice n s'ouvre au palier n + 1.
                <Multilingue
                  key={i}
                  className={cx('tu-stage-indice', `tu-stage-palier--${i + 2}`)}
                  textes={indices.flatMap(({ langue, liste }) =>
                    liste[i] ? [{ langue, texte: liste[i] }] : [],
                  )}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Surenchere({ etat, decalageMs, manche }: Props & { manche: MancheSalle }) {
  const t = useTranslations('ecran');
  const tJeux = useTranslations('jeux');
  const theme = useContext(ThemeContexte) !== null;
  const { etape, chrono_depart_ms: depart, chrono_duree_s: duree } = etat.pilotage;
  const langues = etat.evenement.langues;
  const passage = passageCourant(etat);
  const mode = modeDeLaSurenchere(manche);
  const chronoS = chronoSurenchere(manche, mode);
  // Thèmes, sujets et verdicts, parfois en trois langues : le texte se réduit jusqu'à tenir,
  // dans chaque carte de la grille comme sur l'écran du sujet.
  const grille = useRef<HTMLUListElement>(null);
  const corps = useRef<HTMLDivElement>(null);
  const joues = manche.passages.filter((p) => p.statut === 'termine').length;
  const cle = `${passage?.id}:${etape}:${joues}:${langues.join()}`;
  useAjusterTexte(grille, cle, '--tu-themes-echelle');
  useAjusterTexte(corps, cle, '--tu-surenchere-echelle');
  // Trois colonnes au plus (six thèmes : deux rangées), deux pour quatre thèmes.
  const nombre = manche.passages.length;
  const colonnes = nombre === 4 ? 2 : Math.min(3, Math.max(1, nombre));
  const verdictVu = useArrivee(etape === 'tenu' || etape === 'rate');

  if (etape === 'themes' || !passage) {
    return (
      <div className="tu-stage__body" data-scene="enchere2" data-etape="themes">
        <h1 className="tu-stage__xl">{t('themes')}</h1>
        <ul
          ref={grille}
          className="tu-stage-themes"
          style={{ '--tu-themes-colonnes': colonnes } as CSSProperties}
        >
          {manche.passages.map((p) => {
            const champion = etat.equipes.find((e) => e.numero === p.resultat['equipe_champion']);
            // Mode téléphones : l'équipe (ou les équipes) en tête et son nombre de mots.
            const enTete = enTeteDuTheme(p, etat.equipes);
            return (
              <li
                key={p.id}
                className={cx('tu-stage-theme', p.statut === 'termine' && 'tu-stage-theme--joue')}
              >
                <Multilingue textes={texteParLangue(p.public, 'theme', langues)} />
                {p.statut === 'termine' && (
                  <>
                    <Multilingue textes={texteParLangue(p.secret, 'sujet', langues)} />
                    {champion && (
                      <p className="tu-stage__m">
                        {p.resultat['tenu'] ? t('tenu') : t('perdu')} ·{' '}
                        <span className="tu-stage-theme__equipe">{champion.nom}</span>
                      </p>
                    )}
                    {p.resultat['mode'] === 'telephones' && (
                      <p className="tu-stage__m">
                        {enTete
                          ? t('surenchereMots.enTete', {
                              equipes: enTete.equipes.map((e) => e.nom).join(' · '),
                              n: enTete.mots,
                            })
                          : t('surenchereMots.aucunMot')}
                      </p>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  // L'explication du thème joué (2026-12-04), quand la régie la montre. Au téléphone, les réponses
  // attendues que les mots non rayés rappellent sont cochées.
  if (explicationMontreeSurenchere(etape, etat.pilotage.indices)) {
    const attendues = attenduesDuTheme(passage.secret, langues);
    const mots = Object.values(passage.mots ?? {}).flatMap((m) =>
      (m.liste ?? []).filter((x) => !x.refuse && !x.masque).map((x) => x.mot),
    );
    const trouvees = reponsesTrouvees(mots, attendues);
    return (
      <ReponseExpliquee
        tete={texteParLangue(passage.public, 'theme', langues)[0]?.texte ?? t('themes')}
        explication={explicationDe(passage.secret, langues)}
        visuel={visuelDe(passage.secret, langues)}
        attendues={attendues.map((a, i) => ({ libelle: a.libelle, trouvee: trouvees.has(i) }))}
        compter={mode === 'telephones'}
        cle={`${passage.id}:${langues.join()}`}
      />
    );
  }

  if (mode === 'telephones') {
    return (
      <SurenchereTelephones
        etat={etat}
        decalageMs={decalageMs}
        passage={passage}
        chronoS={chronoS}
      />
    );
  }

  const champion = etat.equipes.find((e) => e.numero === passage.resultat['equipe_champion']);
  // Le verdict commun (2026-11-19) : le pari tenu rapporte à l'équipe du champion ; raté, aux
  // autres équipes.
  if (etape === 'tenu' || etape === 'rate') {
    const tenu = etape === 'tenu';
    return (
      <Verdict
        scene="enchere2"
        etape={etape}
        ton={tenu ? 'vert' : 'rouge'}
        equipe={champion ?? null}
        titre={tenu ? t('tenu') : t('perdu')}
        detail={
          <Multilingue testId="sujet" textes={texteParLangue(passage.secret, 'sujet', langues)} />
        }
        points={tenu ? POINTS_TENU : POINTS_RATE_PAR_AUTRE_EQUIPE}
        textePoints={tenu ? undefined : (n) => t('pointsAutres', { points: n })}
        fete={tenu ? 2 : null}
        enDirect={verdictVu}
      />
    );
  }

  return (
    <div
      ref={corps}
      className="tu-stage__body tu-stage-surenchere"
      data-scene="enchere2"
      data-etape={etape ?? ''}
    >
      {theme ? (
        // « Surenchère · Cinéma · திரைப்படம் » : une ligne, un même texte une seule fois.
        <p className="tu-fp-lib">
          <span>{tJeux('enchere2')}</span>
          {texteParLangue(passage.public, 'theme', langues)
            .filter((x, i, tous) => tous.findIndex((y) => y.texte === x.texte) === i)
            .map(({ langue, texte }) => (
              <span key={langue} lang={langue}>
                {texte}
              </span>
            ))}
        </p>
      ) : (
        <Multilingue
          className="tu-stage-multi--titre"
          textes={texteParLangue(passage.public, 'theme', langues)}
        />
      )}
      <div className="tu-stage-centre tu-stage-reveal">
        {/* À la voix, l'équipe adjugée est nommée pendant le défi (2026-11-27). */}
        {etape === 'chrono' && champion && (
          <p className="tu-stage__l tu-stage-defi" data-testid="defi">
            <CachetCire numero={champion.numero} />
            {t.rich('releveLeDefi', {
              nom: champion.nom,
              // La virgule tient au nom : l'écart de la ligne laissait un espace devant (2026-11-29).
              equipe: (morceaux) => (
                <span className="tu-stage-defi__equipe">
                  <span
                    className={cx(
                      'tu-team tu-team--badge tu-stage-badge--grand',
                      teamModifier(champion.numero),
                    )}
                  >
                    {morceaux}
                  </span>
                  ,
                </span>
              ),
            })}
          </p>
        )}
        <p className="tu-stage__m tu-stage__muted">{t('sujet')}</p>
        <Multilingue
          testId="sujet"
          className="tu-stage-multi--plateau"
          textes={texteParLangue(passage.secret, 'sujet', langues)}
        />
        {theme && <i className="tu-fp-filet" aria-hidden="true" />}
        {/* Sous le sujet, au milieu : en bas à gauche, il passait inaperçu. */}
        {etape === 'chrono' && (
          <AnneauChrono departMs={depart} dureeS={duree ?? chronoS} decalageMs={decalageMs}>
            <Chrono
              departMs={depart}
              dureeS={duree ?? chronoS}
              decalageMs={decalageMs}
              className="tu-stage__giant"
            />
          </AnneauChrono>
        )}
      </div>
    </div>
  );
}

function Scores({ etat }: { etat: EtatSalle }) {
  const t = useTranslations('ecran');
  const tJeux = useTranslations('jeux');
  const format = useFormatter();
  const rang = classement(etat);
  const max = Math.max(1, ...rang.map((e) => e.points));
  const liste = useRef<HTMLOListElement>(null);
  useTenirEnLargeur(liste, rang.map((e) => e.nom).join(), '.tu-stage-rank__nom');

  // Le classement qui monte (2026-11-19) : vue sous les yeux de cet écran, la scène part des
  // totaux d'avant le dernier jeu, lus dans le journal des scores (session de l'animateur, comme
  // la régie). Au chargement, dans l'aperçu, sans mouvement ou si la lecture échoue : d'emblée.
  const { apercu, premiere } = useContext(SalleContexte);
  const reduit = useMouvementReduit();
  const jouer = useContext(SonsContexte);
  const voulu = !apercu && !premiere && !reduit;
  const [avant, setAvant] = useState<Map<string, number> | 'aucun' | null>(voulu ? null : 'aucun');
  // Les points du dernier jeu, lus à chaque fois, rechargement compris : la colonne reste une
  // fois l'animation finie (lot B, 2026-12-15).
  const [dernier, setDernier] = useState<ReturnType<typeof gainsDuDernierJeu>>(null);
  const evenementId = etat.evenement.id;
  useEffect(() => {
    let actif = true;
    const equipes = etat.equipes;
    void supabaseNavigateur()
      .from('scores')
      .select('equipe_id, manche_id, points, cree_le')
      .eq('evenement_id', evenementId)
      .then(({ data, error }) => {
        if (!actif) return;
        setDernier(error || !data ? null : gainsDuDernierJeu(data, equipes));
        if (!voulu) return;
        const totaux = error || !data ? null : totauxAvant(data, equipes);
        setAvant(totaux ?? 'aucun');
        const avantRangs = totaux && rangs(equipes, totaux);
        const bouge = avantRangs && classement(etat).some((e, i) => avantRangs.get(e.id) !== i);
        if (bouge) jouer?.('revelation', CHANGEMENT_DE_PLACE_MS);
      });
    if (!voulu)
      return () => {
        actif = false;
      };
    // Une base qui tarde ne retient pas la scène : le classement final.
    const secours = setTimeout(() => {
      if (actif) setAvant((a) => a ?? 'aucun');
    }, 1500);
    return () => {
      actif = false;
      clearTimeout(secours);
    };
    // Une fois, au montage : la scène est remontée à chaque passage par le classement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const anime = avant instanceof Map;
  const rangsAvant = anime ? rangs(rang, avant) : null;
  const leaderAvant = rangsAvant ? [...rangsAvant].find(([, r]) => r === 0)?.[0] : undefined;
  const jeuDernier = dernier && etat.programme.find((m) => m.id === dernier.manche)?.jeu;
  const egalite = egaliteEnTete(rang);

  return (
    <div className="tu-stage__body" data-scene="scores">
      <div className="tu-stage-titre-ligne">
        <h1 className="tu-stage__xl">{t('scores')}</h1>
        {dernier && (
          <p className="tu-stage__m tu-stage__muted" data-testid="dernier-jeu">
            {jeuDernier ? t('dernierJeu', { jeu: tJeux(jeuDernier) }) : t('dernierJeuSansNom')}
          </p>
        )}
        {egalite.length > 0 && (
          <p className="tu-stage__m" data-testid="egalite">
            {t('egaliteEnTete', { equipes: format.list(egalite.map((e) => e.nom)) })}
          </p>
        )}
      </div>
      <ol
        ref={liste}
        className={cx('tu-stage-rank', dernier && 'tu-stage-rank--gains')}
        style={{ '--tu-rank-n': Math.max(1, rang.length) } as CSSProperties}
        data-classement={avant === null ? 'attente' : anime ? 'anime' : undefined}
      >
        {rang.map((e, i) => (
          <LigneClassement
            key={e.id}
            equipe={e}
            max={max}
            avant={anime ? (avant.get(e.id) ?? 0) : null}
            gain={dernier ? (dernier.gains.get(e.id) ?? 0) : null}
            decalage={rangsAvant ? (rangsAvant.get(e.id) ?? i) - i : 0}
            nouveauLeader={anime && i === 0 && leaderAvant !== undefined && leaderAvant !== e.id}
          />
        ))}
      </ol>
    </div>
  );
}

/**
 * Une ligne du classement : sans `avant`, le total d'emblée ; avec, la barre pousse depuis le total
 * d'avant le dernier jeu, le chiffre défile, puis la ligne glisse de son rang d'avant à sa place.
 */
function LigneClassement({
  equipe,
  max,
  avant,
  gain,
  decalage,
  nouveauLeader,
}: {
  equipe: EquipeSalle;
  max: number;
  avant: number | null;
  gain: number | null;
  decalage: number;
  nouveauLeader: boolean;
}) {
  const points = useCompteur(equipe.points, {
    actif: avant !== null,
    depuis: avant ?? equipe.points,
    delaiMs: DEPART_POUSSE_MS,
    dureeMs: POUSSE_CLASSEMENT_MS,
  });
  const largeur = (n: number) => `${(Math.max(0, n) / max) * 100}%`;
  return (
    <li
      className={cx(
        'tu-stage-rank__ligne',
        teamModifier(equipe.numero),
        nouveauLeader && 'tu-stage-rank__ligne--leader',
      )}
      style={avant === null ? undefined : ({ '--tu-rank-decalage': decalage } as CSSProperties)}
    >
      <span className="tu-stage-rank__nom">{equipe.nom}</span>
      <span className="tu-stage-rank__barre">
        <span
          className="tu-stage-rank__remplie"
          style={{
            inlineSize: largeur(equipe.points),
            ...(avant === null ? {} : { '--tu-rank-avant': largeur(avant) }),
          }}
        />
      </span>
      {gain !== null && (
        <span
          className="tu-stage-rank__gain"
          data-testid={`gain-${equipe.numero}`}
          data-zero={gain === 0 || undefined}
        >
          {gain > 0 ? `+${gain}` : gain < 0 ? `−${-gain}` : '0'}
        </span>
      )}
      <span className="tu-stage-rank__points" data-testid={`points-${equipe.numero}`}>
        {points}
      </span>
    </li>
  );
}

/**
 * Le podium (revu le 2026-10-22) : le troisième paraît, puis le deuxième, puis le premier, chacun
 * avec sa médaille ou sa coupe ; la fête part avec le premier. L'ordre d'apparition vient de la
 * feuille de style (`--tu-podium-rang`) ; sans mouvement, tout est là d'emblée.
 */
function Podium({ etat }: { etat: EtatSalle }) {
  const t = useTranslations('ecran');
  const theme = useContext(ThemeContexte);
  const [premier, deuxieme, troisieme, ...suite] = classement(etat);
  const marche = (equipe: EquipeSalle | undefined, place: 1 | 2 | 3) =>
    equipe && (
      <li
        className={cx('tu-stage-podium__marche', `tu-stage-podium__marche--${place}`)}
        style={{ '--tu-podium-rang': 3 - place } as CSSProperties}
        data-testid={`podium-${place}`}
      >
        <Recompense place={place} className="tu-stage-podium__recompense" />
        <CachetCire numero={equipe.numero} />
        <Pastille equipe={equipe} grande />
        <span className="tu-stage-podium__points">{equipe.points}</span>
        <span className="tu-stage-podium__socle">
          {theme ? (
            <span className={`tu-fp-medaille tu-fp-medaille--${place}`}>
              <span>{t.rich('podiumRang', { place, sup: (texte) => <sup>{texte}</sup> })}</span>
            </span>
          ) : (
            place
          )}
        </span>
      </li>
    );
  const marches = useRef<HTMLOListElement>(null);
  useTenirEnLargeur(
    marches,
    [premier, deuxieme, troisieme].map((e) => e?.nom).join(),
    '.tu-team--badge',
  );
  return (
    <div className="tu-stage__body" data-scene="podium">
      {/* Le titre ne se lit plus (2026-10-30) : la coupe parle d'elle-même, le podium gagne sa
          place. */}
      <h1 className="tu-visually-hidden">{t('podium')}</h1>
      {theme && (
        <div className="tu-fp-podium-tete" aria-hidden="true">
          {/* Fichier du thème, déjà téléchargé (`blob:`) : rien à optimiser côté Next. */}
          <img src={theme.url(theme.theme.fichiers.monogramme)} alt="" />
          <p className="tu-fp-lib">{t('lePodium')}</p>
        </div>
      )}
      <ol ref={marches} className="tu-stage-podium">
        {marche(deuxieme, 2)}
        {marche(premier, 1)}
        {marche(troisieme, 3)}
      </ol>
      {suite.length > 0 && (
        // Les équipes après la troisième, en petit : aucune n'est oubliée (2026-10-30).
        <ol
          className="tu-stage__m tu-stage__muted tu-stage-podium-suite"
          data-testid="podium-suite"
        >
          {suite.map((e, i) => (
            <li key={e.id}>
              {i + 4}. {e.nom} · {e.points}
            </li>
          ))}
        </ol>
      )}
      <p className="tu-stage__l tu-stage-podium-merci">{t('merci')}</p>
      {premier && <Celebration force={1} className="tu-celebration--podium" />}
    </div>
  );
}

/**
 * L'invitation à suivre le compte Instagram : le QR code, le pseudo, l'appel. `compact` (à la
 * clôture, sous « Merci ! ») : le QR, le pseudo et la consigne, dans la première langue.
 */
function BlocInstagram({ langues, compact = false }: { langues: Langue[]; compact?: boolean }) {
  const t = useTranslations('ecran.instagram');
  return (
    <div className="tu-stage-insta" data-testid="bloc-instagram">
      {/* QR fixe, fabriqué par scripts/qr-instagram.mjs : rien à optimiser côté Next. */}
      <img className="tu-stage-insta__qr" src="/qr-instagram.svg" alt={t('scanner')} />
      <div className="tu-stage-insta__texte">
        <p className="tu-stage-insta__pseudo">
          <IconeInstagram className="tu-stage-insta__icone" />
          {INSTAGRAM.pseudo}
        </p>
        {compact ? (
          <p className="tu-stage__l">{t('titre')}</p>
        ) : (
          <>
            <Multilingue
              className="tu-stage-multi--titre"
              textes={langues.map((langue) => ({
                langue,
                texte: MESSAGES[langue].ecran.instagram.titre,
              }))}
            />
            <p className="tu-stage__m tu-stage__muted">{t('appel')}</p>
          </>
        )}
        <p className="tu-stage__m">{t('scanner')}</p>
      </div>
    </div>
  );
}

/** La page Instagram (2026-10-22), lancée par la régie quand elle veut : les ronds en fond. */
function Instagram({ etat }: { etat: EtatSalle }) {
  return (
    <div className="tu-stage__body tu-stage-page-insta" data-scene="instagram">
      <div className="tu-stage-page-insta__fond">
        <Ronds mode="boucle" />
      </div>
      <BlocInstagram langues={etat.evenement.langues} />
    </div>
  );
}

/**
 * La clôture (2026-10-22) : les ronds forment le logo Team Up! comme à l'ouverture, puis
 * « Merci ! », puis l'invitation Instagram, qui reste. Les temps viennent de la feuille de style ;
 * sans mouvement, tout est là d'emblée.
 */
function Cloture({ etat }: { etat: EtatSalle }) {
  const langues = etat.evenement.langues;
  // Avis ouverts dès l'arrivée de la scène : l'invitation suit la cinématique, avec Instagram.
  // Ouverts ensuite, elle paraît aussitôt (2026-11-18).
  const [avisDesLeDebut] = useState(() => etat.avis?.ouverts === true);
  return (
    <div className="tu-stage__body tu-stage-cloture" data-scene="cloture">
      <div className="tu-stage-cloture__logo">
        <Ronds mode="finale" />
      </div>
      <Multilingue
        className="tu-stage-cloture__merci tu-stage-multi--titre"
        testId="merci"
        textes={langues.map((langue) => ({ langue, texte: MESSAGES[langue].ecran.cloture }))}
      />
      {etat.avis?.ouverts && (
        <Multilingue
          className={cx(
            'tu-stage-cloture__avis',
            avisDesLeDebut && 'tu-stage-cloture__avis--suite',
          )}
          testId="invitation-avis"
          textes={langues.map((langue) => ({ langue, texte: MESSAGES[langue].ecran.avis }))}
        />
      )}
      <div className="tu-stage-cloture__insta">
        <BlocInstagram langues={langues} compact />
      </div>
    </div>
  );
}

const LETTRES = ['A', 'B', 'C', 'D'] as const;

/**
 * Survivants validés en fin de manche, ou comptés en direct par la base : survivants en mode
 * téléphone, jetons restants en mode jetons.
 */
function survivantsDe(manche: MancheSalle): Record<string, number> | null {
  const valides = manche.options['survivants'];
  if (valides && typeof valides === 'object') return valides as Record<string, number>;
  if (manche.jetons) {
    return Object.fromEntries(Object.entries(manche.jetons).map(([n, j]) => [n, j.restants]));
  }
  return manche.survivants ?? null;
}

/**
 * Quiz en mode jetons (2026-10-18) : dans la case d'une réponse, les jetons que chaque équipe y
 * pose, en direct. Une équipe paraît dès son premier jeton ; la coche dit sa mise validée.
 */
function MisesDeLaReponse({
  etat,
  passage,
  i,
}: {
  etat: EtatSalle;
  passage: PassageSalle;
  i: number;
}) {
  const t = useTranslations('ecran');
  const presentes = etat.equipes.flatMap((equipe) => {
    const mise = passage.mises?.[String(equipe.numero)];
    const n = mise?.repartition[i] ?? 0;
    return n > 0 ? [{ equipe, n, valide: mise?.valide === true }] : [];
  });
  return (
    <ul className="tu-stage-mises" data-testid={`mises-${LETTRES[i]}`}>
      {presentes.map(({ equipe, n, valide }) => (
        <li
          key={equipe.id}
          className={cx('tu-stage-mise', teamModifier(equipe.numero))}
          aria-label={t('miseEquipe', { equipe: equipe.nom, n })}
          data-valide={valide}
        >
          <span className="tu-stage-mise__nom">{equipe.nom}</span>
          <span className="tu-stage-mise__nombre">{n}</span>
          {valide && (
            <span className="tu-stage-mise__coche" aria-hidden="true">
              ✓
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Des points qui défilent jusqu'à leur valeur quand `actif` (2026-11-19). */
function PointsQuiDefilent({
  points,
  actif,
  className,
}: {
  points: number;
  actif: boolean;
  className: string;
}) {
  const t = useTranslations('ecran');
  const n = useCompteur(points, { actif, delaiMs: 300 });
  return <span className={className}>{t('points', { points: n })}</span>;
}

function Quiz({ etat, decalageMs, manche }: Props & { manche: MancheSalle }) {
  const t = useTranslations('ecran');
  const { etape, chrono_depart_ms: depart, chrono_duree_s: duree } = etat.pilotage;
  const langues = etat.evenement.langues;
  const passage = passageCourant(etat);
  const telephone = manche.options['mode'] === 'telephone';
  const jetons = manche.options['mode'] === 'jetons';
  // Variante « 10 par question » (2026-12-05) : toutes les équipes misent à chaque question, et
  // la fin du quiz montre la moyenne de jetons bien placés.
  const parQuestion = jetons && jetonsParQuestion(manche);
  // Mode jetons : les équipes qui ont encore des jetons (pastilles possibles, mises attendues).
  const enJeu = etat.equipes.filter((e) => jetonsAPoser(manche, e.numero) > 0);
  const zones = useRef<HTMLOListElement>(null);
  const fin = useRef<HTMLUListElement>(null);
  const seule = useRef<HTMLDivElement>(null);
  useAjusterTexte(
    seule,
    `${passage?.id}:${etape}:${etat.pilotage.indices}:${langues.join()}`,
    '--tu-question-echelle',
  );
  useTenirEnLargeur(
    fin,
    `${etape}:${etat.equipes.map((e) => e.nom).join()}`,
    '.tu-stage-team__nom',
  );
  useAjusterQuiz(
    zones,
    `${passage?.id}:${etape}:${etat.pilotage.indices}:${langues.join()}:${jetons}`,
    jetons ? enJeu.length : 0,
  );

  // Le suspense (2026-11-19) : vue sous les yeux de cet écran, la révélation prend un roulement
  // court ; les mauvaises cases s'éteignent une à une, puis la bonne passe en vert. Ni au
  // rechargement, ni dans l'aperçu de la régie, ni sans mouvement.
  const { apercu } = useContext(SalleContexte);
  const reduit = useMouvementReduit();
  const jouer = useContext(SonsContexte);
  const revelationVue = useArrivee(etape === 'reponse');
  const suspense = revelationVue && !reduit && !apercu;
  const [suspenseFini, setSuspenseFini] = useState<string | null>(null);
  const passageId = passage?.id ?? null;
  useEffect(() => {
    if (!revelationVue) return;
    if (!suspense) {
      jouer?.('revelation');
      return;
    }
    jouer?.('presentation');
    jouer?.('revelation', SUSPENSE_MS);
    const fin = setTimeout(() => setSuspenseFini(passageId), SUSPENSE_MS);
    return () => clearTimeout(fin);
    // Une fois par révélation : elle repasse à faux à la question suivante.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revelationVue, passageId]);
  // Chrono écoulé : « Réponses verrouillées ! » (l'heure de la base, corrigée).
  const maintenant = useMaintenant(etape === 'question' && depart !== null);
  // La fin du quiz, vue sous les yeux de l'écran : les points de chaque équipe défilent.
  const resultatVu = useArrivee(etape === 'resultat');

  if (etape === 'survivants' || etape === 'resultat') {
    const survivants = survivantsDe(manche);
    const valide = etape === 'resultat';
    return (
      <div className="tu-stage__body" data-scene="qcm2" data-etape={etape}>
        <h1 className="tu-stage__xl">{t('finQuiz')}</h1>
        {survivants && (telephone || jetons || valide) && (
          // Les cartes remplissent la scène, comme celles des équipes (inventaire du 2026-10-24 :
          // petites, en haut, sous un grand vide).
          <ul
            ref={fin}
            className={cx(
              'tu-stage-teams tu-stage-teams--scene tu-stage-fin-quiz',
              `tu-stage-teams--${grilleDesEquipes(etat.equipes.length).colonnes}`,
              grilleDesEquipes(etat.equipes.length).rangees === 2 && 'tu-stage-teams--2-rangees',
            )}
            data-testid="survivants"
          >
            {etat.equipes.map((e) => {
              const n = survivants[String(e.numero)] ?? 0;
              return (
                <li key={e.id} className={cx('tu-stage-team', teamModifier(e.numero))}>
                  <span className="tu-stage-team__nom">{e.nom}</span>
                  <span className="tu-stage-fin-quiz__nombre">
                    {parQuestion
                      ? t('moyenneJetons', {
                          moyenne: moyenneDe(manche, n),
                          max: manche.jetons?.[String(e.numero)]?.depart ?? 0,
                        })
                      : t(jetons ? 'jetons' : 'survivants', { n })}
                  </span>
                  {valide && (
                    <PointsQuiDefilent
                      className="tu-stage-fin-quiz__points"
                      points={n * (parQuestion ? POINTS_PAR_JETON_PLACE : POINTS_PAR_SURVIVANT)}
                      actif={resultatVu}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  if (!passage) return null;
  // L'exemple d'abord (2026-12-20), puis les questions, numérotées sans lui.
  const place = placeDeLaQuestion(manche, passage);
  const numero = place.exemple ? t('exemple') : t('question', { n: place.n, total: place.total });

  if (etape === 'pret') {
    return (
      <div className="tu-stage__body tu-stage-centre" data-scene="qcm2" data-etape="pret">
        <p className="tu-stage__giant">{numero}</p>
        {place.exemple && <p className="tu-stage__xl">{t('exempleAide')}</p>}
      </div>
    );
  }

  const revelee = etape === 'reponse';
  const bonne = revelee ? passage.secret?.[langues[0] ?? 'fr']?.['bonne'] : undefined;
  // La question seule, puis A, B, C, D une à une ; on ne répond qu'au lancement du chrono.
  const affichees = etape === 'question' ? etat.pilotage.indices : LETTRES.length;
  const lance = etape === 'question' && depart !== null;
  const propositions = (i: number) =>
    langues.flatMap((langue) => {
      const liste = passage.public[langue]?.['propositions'];
      const texte: unknown = Array.isArray(liste) ? liste[i] : undefined;
      return typeof texte === 'string' ? [{ langue, texte }] : [];
    });

  // L'explication de la réponse (2026-12-04), quand la régie la montre : la bonne réponse en tête.
  if (revelee && explicationMontreeQuiz(etape, etat.pilotage.indices)) {
    const b = typeof bonne === 'number' ? bonne : null;
    return (
      <ReponseExpliquee
        tete={numero}
        reponse={b !== null ? { lettre: LETTRES[b]!, textes: propositions(b) } : null}
        explication={explicationDe(passage.secret, langues)}
        visuel={visuelDe(passage.secret, langues)}
        cle={`${passage.id}:${langues.join()}`}
      />
    );
  }

  // La question seule, avant sa première réponse : en grand, au milieu, sans les cases vides
  // (inventaire du 2026-10-24). Les cases arrivent avec la réponse A.
  if (etape === 'question' && affichees === 0 && !lance) {
    return (
      <div className="tu-stage__body" data-scene="qcm2" data-etape="question">
        <p className="tu-stage__m tu-stage__muted" data-testid="quiz-tete">
          {numero}
        </p>
        <div ref={seule} className="tu-stage-centre tu-stage-question-seule tu-stage-reveal">
          <Multilingue
            testId="question"
            className="tu-stage-multi--titre tu-stage-multi--geant"
            textes={texteParLangue(passage.public, 'question', langues)}
          />
        </div>
      </div>
    );
  }

  const verrouillees =
    lance &&
    depart !== null &&
    maintenant + decalageMs >= depart + (duree ?? CHRONO_QUESTION_S) * 1000;
  const enSuspens = revelee && suspense && suspenseFini !== passage.id;
  const rangs = revelee && typeof bonne === 'number' ? rangsDExtinction(passage.id, bonne) : null;

  return (
    <div className="tu-stage__body" data-scene="qcm2" data-etape={etape ?? ''}>
      <div className="tu-stage-quiz__tete">
        <p
          className={cx(
            'tu-stage__m tu-stage__muted',
            lance && !verrouillees && 'tu-stage-quiz__consigne',
            verrouillees && 'tu-stage-quiz__verrou',
          )}
          data-testid="quiz-tete"
        >
          {enSuspens ? (
            t('etLaBonneReponse')
          ) : (
            <>
              {numero}
              {/* Le geste du mode, pas un compteur : le suivi des réponses et des mises reste à
                  la régie (lot B, 2026-12-15). */}
              {lance &&
                (verrouillees
                  ? ` · ${t('verrouillees')}`
                  : ` · ${t(jetons ? 'consigneJetons' : telephone ? 'consigneTelephone' : 'croix')}`)}
              {/* Les jetons perdus sur l'exemple reviennent à la question suivante. */}
              {revelee && place.exemple && ` · ${t(jetons ? 'exempleJetons' : 'exempleFini')}`}
            </>
          )}
        </p>
        {lance && (
          <Chrono
            departMs={depart}
            dureeS={duree ?? CHRONO_QUESTION_S}
            decalageMs={decalageMs}
            className="tu-stage-quiz__chrono"
          />
        )}
      </div>
      <Multilingue
        testId="question"
        className="tu-stage-multi--titre"
        textes={texteParLangue(passage.public, 'question', langues)}
      />
      {/* Une clé par question : en mode jetons, la réponse remonte dans sa case à chaque
          question, pas seulement à la première. */}
      <ol
        key={passage.id}
        ref={zones}
        className={cx('tu-stage-quiz', jetons && 'tu-stage-quiz--jetons')}
        data-suspense={enSuspens || undefined}
      >
        {LETTRES.map((lettre, i) =>
          i >= affichees ? (
            // Pas encore affichée : la case et sa lettre seulement.
            <li
              key={`${lettre}:attente`}
              className="tu-stage-quiz__zone tu-stage-quiz__zone--attente"
              data-testid={`zone-${lettre}`}
              data-affichee="false"
            >
              <span className="tu-stage-quiz__lettre">{lettre}</span>
            </li>
          ) : (
            <li
              key={lettre}
              className={cx(
                'tu-stage-quiz__zone',
                revelee &&
                  (i === bonne
                    ? !enSuspens && 'tu-stage-quiz__zone--bonne'
                    : 'tu-stage-quiz__zone--fausse'),
              )}
              style={
                enSuspens && typeof rangs?.[i] === 'number'
                  ? ({ '--tu-extinction': rangs[i] } as CSSProperties)
                  : undefined
              }
              data-testid={i === bonne ? 'bonne-reponse' : `zone-${lettre}`}
              data-affichee="true"
              data-revelee={(revelee && i === bonne && !enSuspens) || undefined}
            >
              {jetons ? (
                <>
                  <div className="tu-stage-quiz__reponse">
                    <span className="tu-stage-quiz__lettre">{lettre}</span>
                    <Multilingue textes={propositions(i)} />
                  </div>
                  <MisesDeLaReponse etat={etat} passage={passage} i={i} />
                </>
              ) : (
                <>
                  <span className="tu-stage-quiz__lettre">{lettre}</span>
                  <Multilingue textes={propositions(i)} />
                </>
              )}
              {revelee && i === bonne && !enSuspens && (
                <span className="tu-stage-quiz__bravo" data-testid="bonne-reponse-bandeau">
                  {t('bonneReponse')}
                </span>
              )}
            </li>
          ),
        )}
      </ol>
    </div>
  );
}

function Mime({ etat, decalageMs }: Props) {
  const t = useTranslations('ecran');
  const passage = passageCourant(etat);
  const equipe = equipeDe(etat, passage?.equipe_id ?? null);
  const { etape, chrono_depart_ms: depart } = etat.pilotage;
  const verdictVu = useArrivee(etape === 'trouve' || etape === 'rate');
  // Le mot que lit la tête de file, en taille plateau, réduit jusqu'à tenir (2026-11-19).
  const lectureRef = useRef<HTMLDivElement>(null);
  useAjusterTexte(
    lectureRef,
    `${passage?.id}:${etape}:${etat.evenement.langues.join()}`,
    '--tu-lecture-echelle',
  );
  if (!passage) return null;
  // Équipe supprimée (panne du 2026-10-31) : plus une scène vide ; la régie peut passer.
  if (!equipe) return <UnInstant />;

  if (etape === 'trouve' || etape === 'rate') {
    // Plein écran vert si le mot est trouvé, rouge sinon (spec v3, jeu 04) : le verdict commun
    // depuis le 2026-11-19, avec la fête et les points qui défilent.
    const trouve = etape === 'trouve';
    return (
      <Verdict
        scene="mime2"
        etape={etape}
        ton={trouve ? 'vert' : 'rouge'}
        equipe={equipe}
        titre={trouve ? t('trouve') : t('rate')}
        detail={
          <div className="tu-stage-centre">
            <p className="tu-stage__m">{t('leMot')}</p>
            <Multilingue
              testId="mot"
              className="tu-stage-multi--geant"
              textes={texteParLangue(passage.secret, 'mot', etat.evenement.langues)}
            />
          </div>
        }
        points={trouve ? (passage.points ?? 0) : null}
        fete={trouve ? 2 : null}
        enDirect={verdictVu}
      />
    );
  }

  return (
    <div className="tu-stage__body" data-scene="mime2" data-etape={etape ?? ''}>
      <p className="tu-stage__head-line">
        <Pastille equipe={equipe} grande />
      </p>
      {etape === 'pret' && (
        <p className="tu-stage__xl tu-stage-centre">{t('mimeFile', { equipe: equipe.nom })}</p>
      )}
      {etape === 'secret' && (
        // Le reste de la file est dos tourné (2026-10-18) ; le mot repart au lancement.
        <div ref={lectureRef} className="tu-stage-centre tu-stage-lecture tu-stage-reveal">
          <p className="tu-stage__l">{t('mimeJ1')}</p>
          <Multilingue
            testId="mot"
            className="tu-stage-multi--plateau"
            textes={texteParLangue(passage.secret, 'mot', etat.evenement.langues)}
          />
        </div>
      )}
      {etape === 'lance' && (
        <div className="tu-stage-jeu">
          <Chrono
            departMs={depart}
            dureeS={etat.pilotage.chrono_duree_s ?? CHRONO_MIME_S}
            decalageMs={decalageMs}
            className="tu-stage__giant"
          />
          <p className="tu-stage__l">{t('mimeChaine')}</p>
        </div>
      )}
    </div>
  );
}

/**
 * Ciné-mime (2026-11-20). `pret` : l'équipe forme ses groupes. `extrait` : la scène passe, muette,
 * pour le groupe 1 seul (les autres sont dos tourné). `lance` : un chrono pour toute la chaîne.
 * `trouve` / `rate` : le verdict commun et le titre du film. `revue` : la scène rejoue, avec le
 * son, pour toute la salle.
 */
function CineMime({ etat, decalageMs }: Props) {
  const t = useTranslations('ecran');
  const tc = useTranslations('ecran.cinemime');
  const passage = passageCourant(etat);
  const equipe = equipeDe(etat, passage?.equipe_id ?? null);
  const manche = mancheCourante(etat);
  const { etape, chrono_depart_ms: depart } = etat.pilotage;
  const verdictVu = useArrivee(etape === 'trouve' || etape === 'rate');
  const [finie, setFinie] = useState(false);
  if (!passage || !manche) return null;
  if (!equipe) return <UnInstant />;
  const extrait = extraitDe(passage.extrait);
  const films = texteParLangue(passage.secret, 'film', etat.evenement.langues);
  // Les groupes tirés au lancement (2026-12-15) ; une manche d'avant n'en a pas.
  const groupes = groupesDuCinemime(manche)?.[equipe.id] ?? null;
  const suivant = passageSuivant(manche);
  const equipeSuivante = equipeDe(
    etat,
    manche.passages.find((x) => x.id === suivant?.id)?.equipe_id ?? null,
  );
  const ensuite = equipeSuivante ? (
    <p className="tu-stage-cine-ensuite" data-testid="ensuite">
      {tc('ensuite', { equipe: equipeSuivante.nom })}
    </p>
  ) : null;

  if (etape === 'trouve' || etape === 'rate') {
    const trouve = etape === 'trouve';
    return (
      <Verdict
        scene="cinemime"
        etape={etape}
        ton={trouve ? 'vert' : 'rouge'}
        equipe={equipe}
        titre={trouve ? t('trouve') : t('rate')}
        detail={
          <div className="tu-stage-centre">
            <p className="tu-stage__m">{tc('leFilm')}</p>
            <Multilingue testId="film" className="tu-stage-multi--geant" textes={films} />
            {ensuite}
          </div>
        }
        points={trouve ? (passage.points ?? 0) : null}
        fete={trouve ? 2 : null}
        enDirect={verdictVu}
      />
    );
  }

  const video = (son: boolean) =>
    extrait ? (
      <VideoDeScene
        key={`${passage.id}:${depart}`}
        extrait={extrait}
        departMs={depart}
        decalageMs={decalageMs}
        son={son}
        reglage={reglageDe(etat)}
        className="tu-stage-cine__video"
        surFin={setFinie}
      />
    ) : (
      <UnInstant />
    );

  if (etape === 'revue') {
    // Le titre du film en haut, au milieu (les coins portent les marques), la scène dessous.
    const trouve = passage.resultat['trouve'] === true;
    return (
      <div
        className="tu-stage__body tu-stage-cine tu-stage-cine--revue"
        data-scene="cinemime"
        data-etape="revue"
        data-ton={trouve ? 'vert' : 'rouge'}
      >
        <div className="tu-stage-cine__bandeau">
          <Pastille equipe={equipe} grande />
          <Multilingue testId="film" textes={films} />
        </div>
        {/* Les groupes dos tourné peuvent se retourner : la scène repasse pour tous. */}
        <p className="tu-stage__l" data-testid="toute-la-salle">
          {tc('toutLaSalle')}
        </p>
        <div
          className={cx(
            'tu-stage-cine__cadre',
            `tu-stage-cine__cadre--${trouve ? 'vert' : 'rouge'}`,
          )}
        >
          {video(true)}
        </div>
        {ensuite}
      </div>
    );
  }

  return (
    <div className="tu-stage__body" data-scene="cinemime" data-etape={etape ?? ''}>
      <p className="tu-stage__head-line">
        <Pastille equipe={equipe} grande />
      </p>
      {etape === 'pret' && (
        <div className="tu-stage-centre">
          <p className="tu-stage__xl">{tc('groupes', { equipe: equipe.nom })}</p>
          {groupes ? (
            <>
              <GroupesCine groupes={groupes} equipe={equipe} />
              <p className="tu-stage-cine-regle" data-testid="regle-cine">
                {tc('regle')}
              </p>
            </>
          ) : (
            <p className="tu-stage__l">{tc('groupe1')}</p>
          )}
        </div>
      )}
      {etape === 'extrait' && (
        <div className="tu-stage-cine tu-stage-reveal">
          <p className="tu-stage__l">
            {finie
              ? tc('aVous')
              : groupes
                ? tc('regardeGroupe', {
                    prenoms: (groupes[0] ?? []).map((m) => m.prenom).join(', '),
                  })
                : tc('regarde')}
            <span className="tu-stage-cine__muet">{tc('sansSon')}</span>
          </p>
          <div className="tu-stage-cine__cadre">{video(false)}</div>
        </div>
      )}
      {etape === 'lance' && (
        <div className="tu-stage-jeu">
          <Chrono
            departMs={depart}
            dureeS={chronoCinemime(manche)}
            decalageMs={decalageMs}
            className="tu-stage__giant"
          />
          <p className="tu-stage__l">{tc('chaine')}</p>
          {groupes && <ChaineCine groupes={groupes} equipe={equipe} />}
        </div>
      )}
    </div>
  );
}

/**
 * Les groupes d'une équipe avant la scène (2026-12-15) : une carte par groupe, sa place (le groupe 1
 * face à l'écran), son rôle et ses prénoms. Libellés dans la première langue de la soirée.
 */
function GroupesCine({ groupes, equipe }: { groupes: MembreGroupe[][]; equipe: EquipeSalle }) {
  const tc = useTranslations('ecran.cinemime');
  return (
    <ol
      className={cx('tu-stage-cine-groupes', teamModifier(equipe.numero))}
      style={{ '--tu-cine-groupes': groupes.length } as CSSProperties}
      data-testid="groupes-cine"
    >
      {groupes.map((groupe, i) => (
        <li
          key={i}
          className="tu-stage-cine-groupe"
          data-face={i === 0 ? '' : undefined}
          data-testid={`groupe-cine-${i + 1}`}
        >
          <p className="tu-stage-cine-groupe__titre">{tc('groupe', { numero: i + 1 })}</p>
          <p className="tu-stage-cine-groupe__place">{tc(i === 0 ? 'place.face' : 'place.dos')}</p>
          <p className="tu-stage-cine-groupe__role">
            {tc(`role.${roleDuGroupe(i, groupes.length)}`)}
          </p>
          <ul className="tu-stage-cine-groupe__prenoms">
            {groupe.map((m) => (
              <li key={m.id}>{m.prenom}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/** Pendant le mime : la chaîne des groupes, en petit, sous le chrono. */
function ChaineCine({ groupes, equipe }: { groupes: MembreGroupe[][]; equipe: EquipeSalle }) {
  const tc = useTranslations('ecran.cinemime');
  return (
    <ol
      className={cx('tu-stage-cine-chaine', teamModifier(equipe.numero))}
      data-testid="chaine-cine"
    >
      {groupes.flatMap((groupe, i) => [
        ...(i > 0
          ? [
              <li key={`f${i}`} aria-hidden="true" className="tu-stage-cine-chaine__fleche">
                →
              </li>,
            ]
          : []),
        <li key={i} className="tu-stage-cine-chaine__groupe">
          <span className="tu-stage-cine-chaine__titre">{tc('groupe', { numero: i + 1 })}</span>
          <span>{groupe.map((m) => m.prenom).join(', ')}</span>
        </li>,
      ])}
    </ol>
  );
}

/** Colonnes de la grille des photos : 2 × 2 pour quatre, 3 × 2 pour six, 4 × 2 pour huit. */
function colonnesPhotos(n: number): number {
  if (n <= 3) return Math.max(1, n);
  if (n === 4) return 2;
  return n <= 6 ? 3 : 4;
}

/**
 * Diffusion photo (spec v3, jeu 05) : un thème à la fois, toutes les photos côte à côte. La
 * gagnante, désignée à l'oral, passe au premier plan ; les autres s'effacent.
 */
function Photo({ etat, manche }: Props & { manche: MancheSalle }) {
  const t = useTranslations('ecran');
  const passage = passageCourant(etat);
  const urls = usePhotosSignees(
    manche.passages.flatMap((p) => (p.photos ?? []).map((ph) => ph.chemin)),
  );
  const { etape } = etat.pilotage;
  const fete = useArrivee(etape === 'gagnante');
  const pointsGagnes = useCompteur(passage?.points ?? 0, { actif: fete, delaiMs: 500 });
  const grille = useRef<HTMLUListElement>(null);
  useTenirEnLargeur(
    grille,
    `${passage?.id}:${etape}:${passage?.photos?.length ?? 0}`,
    '.tu-stage-photo .tu-team--badge',
  );
  if (!passage) return null;

  const photos = passage.photos ?? [];
  const numeroGagnant = passage.resultat['equipe_gagnante'];
  const verdict = etape === 'gagnante';

  return (
    <div className="tu-stage__body" data-scene="photo2" data-etape={etape ?? ''}>
      <p className="tu-stage__m">
        {t('themePhoto', { n: passage.ordre, total: manche.passages.length })}
      </p>
      <Multilingue
        testId="theme-photo"
        textes={texteParLangue(passage.public, 'theme', etat.evenement.langues)}
      />
      {/* Qui choisit, et ce qui suit un thème vide (lot B, 2026-12-15). */}
      {etape === 'theme' && photos.length > 0 && (
        <p className="tu-stage__m tu-stage-photo__consigne" data-testid="photo-consigne">
          {t('choixPhoto')}
        </p>
      )}
      {photos.length === 0 ? (
        <div className="tu-stage-centre">
          <p className="tu-stage__l">{t('aucunePhoto')}</p>
          {passage.ordre < manche.passages.length && (
            <p className="tu-stage__m tu-stage__muted">{t('themeSuivantPhoto')}</p>
          )}
        </div>
      ) : (
        <ul
          ref={grille}
          className="tu-stage-photos"
          style={{ '--tu-photos-colonnes': colonnesPhotos(photos.length) } as CSSProperties}
        >
          {photos.map((ph) => {
            const equipe = equipeDe(etat, ph.equipe_id);
            const gagnante = verdict && equipe?.numero === numeroGagnant;
            const url = urls[ph.chemin];
            return (
              <li
                key={ph.chemin}
                className={cx(
                  'tu-stage-photo',
                  equipe && teamModifier(equipe.numero),
                  gagnante && 'tu-stage-photo--gagnante tu-stage-reveal',
                  verdict && !gagnante && 'tu-stage-photo--eteinte',
                )}
                data-testid={gagnante ? 'photo-gagnante' : 'photo'}
              >
                {/* Chaque photo dans un cadre de la couleur de son équipe ; la gagnante, dans un
                    cadre doré marqué de la coupe (2026-10-22). */}
                <span className="tu-stage-photo__cadre">
                  {url ? (
                    // Image d'une URL signée, déjà préchargée : rien à optimiser côté Next.
                    <img
                      className="tu-stage-photo__image"
                      src={url}
                      alt={t('photoDe', { equipe: equipe?.nom ?? '' })}
                    />
                  ) : (
                    <span className="tu-stage-photo__image tu-stage-photo__image--attente" />
                  )}
                  {gagnante && <Recompense place={1} className="tu-stage-photo__coupe" />}
                </span>
                {equipe && <Pastille equipe={equipe} grande={gagnante} />}
                {gagnante && (
                  <p className="tu-stage__xl" data-testid="verdict-photo">
                    {t('gagnante')} · {t('points', { points: pointsGagnes })}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {fete && <Celebration force={2} />}
    </div>
  );
}

/** Le rythme du défilement des prénoms avant un duel. */
const PAS_MYSTERE_MS = 250;

/**
 * Une place du duel à venir : les prénoms de la salle y défilent, comme une machine à sous,
 * jusqu'à « Présenter ». Pris dans toute la salle, jamais parmi les seuls tirés : rien ne fuite.
 * Un « ? » fixe au premier rendu et sous `prefers-reduced-motion`.
 */
function Mystere({ etat, place }: { etat: EtatSalle; place: 0 | 1 }) {
  const prenoms = etat.equipes.flatMap((e) => e.prenoms);
  const monte = useMonte();
  const reduit = useMouvementReduit();
  const defile = monte && !reduit && prenoms.length > 1;
  const pas = Math.floor(useMaintenant(defile) / PAS_MYSTERE_MS);
  // Deux suites décalées d'une demi-salle : les deux places ne montrent jamais le même prénom
  // au même moment.
  const decalage = place * Math.floor(prenoms.length / 2);
  const prenom = defile ? prenoms[(pas * 7 + decalage) % prenoms.length] : null;
  return (
    <span className="tu-stage-duel__mystere" data-defile={defile}>
      {prenom ?? '?'}
    </span>
  );
}

/**
 * Duel en bêta (cahier des charges § 5.2) : les noms des deux duellistes et le chrono. Rien
 * avant « Présenter » : la régie peut encore retirer un duelliste absent.
 */
function Duel({ etat, decalageMs, jeu }: Props & { jeu: 'grab' | 'cup' }) {
  const t = useTranslations('ecran');
  const tJeux = useTranslations('jeux');
  const passage = passageCourant(etat);
  const { etape, chrono_depart_ms: depart } = etat.pilotage;
  const duellistes = passage ? duellistesDe(passage.resultat) : null;
  const equipe = (numero: number) => etat.equipes.find((e) => e.numero === numero);
  const verdictVu = useArrivee(etape === 'gagne');
  const dureeS = chronoDuelS(jeu);

  if (etape === 'tirage' || !duellistes) {
    return (
      <div
        className="tu-stage__body tu-stage-centre tu-stage-reveal"
        data-scene="duel"
        data-etape="tirage"
      >
        <p className="tu-stage__l tu-stage__muted">{t('duelProchain')}</p>
        <h1 className="tu-stage__giant tu-stage-intro__jeu">{tJeux(jeu)}</h1>
        {/* Deux places à pourvoir, le temps du tirage (2026-10-30) : le face-à-face qui vient. */}
        <div className="tu-stage-duel" aria-hidden="true">
          <Mystere etat={etat} place={0} />
          <p className="tu-stage__l">{t('contre')}</p>
          <Mystere etat={etat} place={1} />
        </div>
      </div>
    );
  }

  const gagnant = passage?.resultat['gagnant'];
  // Le verdict commun (2026-11-19) : la scène à la couleur de l'équipe du vainqueur.
  if (etape === 'gagne' && (gagnant === 0 || gagnant === 1)) {
    const vainqueur = duellistes[gagnant];
    const autre = duellistes[gagnant === 0 ? 1 : 0];
    const sonEquipe = equipe(vainqueur.equipe) ?? null;
    return (
      <Verdict
        scene="duel"
        etape="gagne"
        ton={sonEquipe ? 'equipe' : 'vert'}
        equipe={sonEquipe}
        titre={t('duelGagne', { prenom: vainqueur.prenom })}
        detail={<p className="tu-verdict__detail">{t('duelContre', { prenom: autre.prenom })}</p>}
        points={passage?.points ?? 0}
        fete={2}
        enDirect={verdictVu}
        testIdPoints="verdict-duel"
      />
    );
  }

  const face = (i: 0 | 1) => {
    const d = duellistes[i];
    const e = equipe(d.equipe);
    return (
      <div
        key={d.joueur_id}
        className={cx(
          'tu-stage-duel__joueur',
          etape === 'gagne' && gagnant !== i && 'tu-stage-duel__joueur--efface',
        )}
      >
        <p className="tu-stage-duel__prenom">{d.prenom}</p>
        {e && <Pastille equipe={e} grande />}
      </div>
    );
  };

  return (
    <div
      className="tu-stage__body tu-stage-centre tu-stage-reveal"
      data-scene="duel"
      data-etape={etape ?? ''}
    >
      <div className="tu-stage-duel" data-testid="duel">
        {face(0)}
        <p className="tu-stage__l">{t('contre')}</p>
        {face(1)}
      </div>
      {/* Où aller, dès que les deux duellistes sont présentés (lot B, 2026-12-15). */}
      {etape === 'face_a_face' && (
        <p className="tu-stage__l tu-stage-duel__consigne" data-testid="duel-consigne">
          {t('duelTable')}
        </p>
      )}
      {/* Au gobelet, pas de chrono (2026-11-29) : la consigne, et l'animateur mène. */}
      {etape === 'chrono' &&
        (dureeS !== null ? (
          <Chrono
            departMs={depart}
            dureeS={dureeS}
            decalageMs={decalageMs}
            className="tu-stage__giant"
          />
        ) : (
          <p className="tu-stage-tournoi__consigne tu-stage-tournoi__consigne--duel">
            {t('tournoi.ecoutez')}
          </p>
        ))}
    </div>
  );
}
