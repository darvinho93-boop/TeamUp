'use client';

import { useContext, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cx, teamModifier } from '@teamup/ui/react';
import {
  ecouteMinDe,
  ouvertureBuzzMs,
  POINTS_BLIND,
  resultatBlindDe,
  type EtapeBlind,
} from '@teamup/game';
import type { LigneParoles } from '@/lib/paroles';
import { extraitBlind, placeDuTitre, titresBlind } from '@/lib/pilotage';
import { passageCourant, type EtatSalle, type MancheSalle } from '@/lib/salle';
import { Celebration, useArrivee } from './Celebration';
import { Chrono } from './Chrono';
import { Karaoke } from './Karaoke';
import { useCompteur } from './useCompteur';
import { useMusiquesDuJeu } from './useMusiquesDuJeu';
import { useParoles } from './useParoles';
import { AnneauChrono } from './faire-part/AnneauChrono';
import { CachetCire } from './faire-part/CachetCire';
import { ThemeContexte } from './faire-part/useThemeSoiree';

/** Une référence stable : le suivi du karaoké ne repart pas à chaque rendu. */
const AUCUNE_PAROLE: readonly LigneParoles[] = [];

/**
 * Le blind test à l'écran commun (2026-11-15). Écoute : un égaliseur, le temps d'extrait qui
 * reste, les équipes qui n'ont plus la main estompées. Buzz : l'équipe en grand, à sa couleur,
 * avec ses 7 s. Bonne réponse, ou titre que personne n'a trouvé et que la régie fait chanter
 * (2026-11-29) : le karaoké (2026-11-23), jusqu'à la coupure de la régie. Révélé :
 * titre et artiste, l'équipe qui a trouvé, la fête. La musique, elle, part du lecteur de l'écran
 * (`useSons`), jamais de cette scène.
 */
export function BlindTest({
  etat,
  decalageMs,
  manche,
}: {
  etat: EtatSalle;
  decalageMs: number;
  manche: MancheSalle;
}) {
  const t = useTranslations('ecran.blind');
  const tEcran = useTranslations('ecran');
  const tJeux = useTranslations('jeux');
  const theme = useContext(ThemeContexte) !== null;
  const passage = passageCourant(etat);
  const etape = etat.pilotage.etape as EtapeBlind | null;
  const resultat = resultatBlindDe(passage?.resultat);
  const fete = useArrivee(
    (etape === 'karaoke' || etape === 'revele') && resultat.trouvePar !== null,
  );
  // Les points de l'équipe qui a trouvé défilent sous le verdict (2026-11-19).
  const points = useCompteur(POINTS_BLIND, { actif: fete, delaiMs: 500 });
  const titres = titresBlind(manche);
  // La réponse ne s'affiche qu'au karaoké ou à `revele` ; l'écran lit la bibliothèque sous la
  // session de l'animateur, comme la régie.
  const idsMusiques = titres.flatMap((x) => (x.musique ? [x.musique] : []));
  const musiques = useMusiquesDuJeu(idsMusiques);
  const paroles = useParoles(idsMusiques);
  // La fête a eu lieu au karaoké : le titre qui le suit ne relance pas les confettis.
  const [karaokeVu, setKaraokeVu] = useState<string | null>(null);
  if (etape === 'karaoke' && passage && karaokeVu !== passage.id) setKaraokeVu(passage.id);
  if (!passage || !etape) return null;

  const equipe = (numero: number | null) => etat.equipes.find((e) => e.numero === numero);
  const titre = titres[passage.ordre - 1];
  const musique = titre?.musique ? musiques.get(titre.musique) : undefined;
  const enJeu = etat.equipes.filter((e) => e.joueurs > 0);
  const place = placeDuTitre(manche, passage);
  const numero = (
    // Le titre bonus s'annonce : c'est une manche de plus (2026-11-29).
    <p
      className={cx(
        place.bonus || place.exemple ? 'tu-stage__xl' : 'tu-stage__m',
        'tu-stage-blind__numero',
      )}
      data-bonus={place.bonus || undefined}
      data-exemple={place.exemple || undefined}
    >
      {theme && !place.bonus && `${tJeux('blind')} · `}
      {place.bonus
        ? t('titreBonus')
        : place.exemple
          ? tEcran('exemple')
          : t('titre', { n: place.n, total: place.total })}
    </p>
  );

  if (etape === 'buzz' || etape === 'pause') {
    // `pause` : l'équipe qui vient de se tromper, avant que la régie relance la musique.
    const qui = equipe(etape === 'buzz' ? resultat.buzz : (resultat.bloquees.at(-1) ?? null));
    // Celui qui a buzzé répond (2026-12-15) : son prénom en grand, son équipe dessous. Un buzz de
    // la régie n'a pas de prénom : l'équipe reste seule en grand, comme avant.
    const parQui = etape === 'buzz' ? resultat.buzzPar : null;
    return (
      <div
        className={cx(
          // Plein écran, comme un verdict : la marque du coin passe en clair dessus.
          'tu-stage__body tu-stage-centre tu-stage-reveal tu-stage-verdict tu-stage-blind__main',
          qui && teamModifier(qui.numero),
          etape === 'buzz' ? 'tu-stage-blind__main--buzz' : 'tu-stage-blind__main--rate',
        )}
        data-scene="blind"
        data-etape={etape}
      >
        {numero}
        {qui && <CachetCire numero={qui.numero} className="tu-cachet--grand" />}
        {/* Le nom seul en grand, puis la consigne : « Les Comètes a buzzé ! » sonnait faux avec
            un nom au pluriel (audit du 2026-11-26). */}
        {parQui && (
          <p
            className="tu-stage__giant tu-stage-blind__equipe tu-stage-blind__prenom"
            data-testid="blind-prenom"
          >
            {parQui.prenom}
          </p>
        )}
        <p
          className={cx(parQui ? 'tu-stage__xl' : 'tu-stage__giant', 'tu-stage-blind__equipe')}
          data-testid="blind-equipe"
        >
          {qui ? (etape === 'buzz' ? qui.nom : t('rate', { equipe: qui.nom })) : ''}
        </p>
        {etape === 'buzz' ? (
          <>
            {/* Avec le prénom, la consigne passe sous le chrono : autant de lignes qu'avant. */}
            {!parQui && (
              <p className="tu-stage__xl" data-testid="blind-a-vous">
                {t('aVous')}
              </p>
            )}
            <AnneauChrono
              departMs={etat.pilotage.chrono_depart_ms}
              dureeS={etat.pilotage.chrono_duree_s ?? 7}
              decalageMs={decalageMs}
              className="tu-fp-anneau--buzz"
            >
              <Chrono
                departMs={etat.pilotage.chrono_depart_ms}
                dureeS={etat.pilotage.chrono_duree_s ?? 7}
                decalageMs={decalageMs}
                className="tu-stage__giant"
                secondesSeules={theme}
              />
            </AnneauChrono>
            {parQui ? (
              <p className="tu-stage__xl" data-testid="blind-a-vous">
                {t('aVous')}
              </p>
            ) : (
              <p className="tu-stage__xl">{t('reponse')}</p>
            )}
          </>
        ) : (
          // La musique ne reprend que sur la touche de la régie : les autres équipes s'y préparent.
          <p className="tu-stage__xl" data-testid="blind-suite">
            {enJeu.some((e) => !resultat.bloquees.includes(e.numero))
              ? t('autresEquipes')
              : t('bloquees')}
          </p>
        )}
      </div>
    );
  }

  if (etape === 'karaoke') {
    return (
      <Karaoke
        key={passage.id}
        titre={musique?.titre ?? null}
        artiste={musique?.artiste ?? null}
        equipe={equipe(resultat.trouvePar)}
        prenom={resultat.trouvePrenom}
        points={place.exemple ? null : points}
        sansGagnant={resultat.trouvePar === null}
        fete={fete}
        paroles={(titre?.musique && paroles.get(titre.musique)) || AUCUNE_PAROLE}
        debutS={titre?.debutS ?? 0}
        ecouteMs={resultat.ecouteMs}
        chronoDepartMs={etat.pilotage.chrono_depart_ms}
        decalageMs={decalageMs}
      />
    );
  }

  if (etape === 'revele') {
    const gagnante = equipe(resultat.trouvePar);
    return (
      <div
        className={cx(
          'tu-stage__body tu-stage-centre tu-stage-reveal',
          gagnante && 'tu-stage-verdict tu-stage-verdict--vert',
        )}
        data-scene="blind"
        data-etape={etape}
      >
        {numero}
        <p className="tu-stage__l">{t('revele')}</p>
        <p className="tu-stage__giant tu-stage-blind__reponse" data-testid="blind-reponse">
          {musique?.titre ?? '—'}
        </p>
        {musique?.artiste && <p className="tu-stage__xl">{musique.artiste}</p>}
        <p className="tu-stage__xl" data-testid="blind-verdict">
          {gagnante
            ? resultat.trouvePrenom
              ? t('trouveParJoueur', { prenom: resultat.trouvePrenom, equipe: gagnante.nom })
              : t('trouvePar', { equipe: gagnante.nom })
            : t('personne')}
        </p>
        {gagnante && !place.exemple && (
          <p className="tu-verdict__points">{tEcran('points', { points })}</p>
        )}
        {place.exemple && (
          <p className="tu-stage__l" data-testid="fin-exemple">
            {tEcran('exempleFini')}
          </p>
        )}
        {fete && karaokeVu !== passage.id && <Celebration force={2} />}
      </div>
    );
  }

  return (
    <div className="tu-stage__body tu-stage-centre" data-scene="blind" data-etape={etape}>
      {numero}
      <div
        className={cx(
          'tu-stage-blind__egaliseur',
          etape === 'ecoute' && 'tu-stage-blind__egaliseur--joue',
        )}
        aria-hidden="true"
      >
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className="tu-stage-blind__barre" />
        ))}
      </div>
      {etape === 'ecoute' ? (
        <>
          <Chrono
            departMs={etat.pilotage.chrono_depart_ms}
            dureeS={etat.pilotage.chrono_duree_s ?? extraitBlind(manche)}
            decalageMs={decalageMs}
            className="tu-stage__giant"
          />
          <OuvertureBuzzers
            ouvreMs={
              etat.pilotage.chrono_depart_ms === null
                ? null
                : ouvertureBuzzMs(
                    etat.pilotage.chrono_depart_ms,
                    resultat.ecouteMs,
                    ecouteMinDe(manche.options),
                  )
            }
            decalageMs={decalageMs}
          />
        </>
      ) : (
        <>
          <p className="tu-stage__xl">{t('pret')}</p>
          {place.exemple && (
            <p className="tu-stage__l" data-testid="aide-exemple">
              {tEcran('exempleAide')}
            </p>
          )}
        </>
      )}
      {resultat.bloquees.length > 0 && (
        <div className="tu-stage-blind__equipes" data-testid="blind-bloquees">
          {enJeu.map((e) => (
            <span
              key={e.id}
              className={cx(
                'tu-team tu-team--badge',
                teamModifier(e.numero),
                resultat.bloquees.includes(e.numero) && 'tu-stage-blind__bloquee',
              )}
            >
              {e.nom}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Pendant l'écoute, le temps avant l'ouverture des buzzers (2026-12-13), à l'heure de la base, puis
 * la question. Le même calcul que les téléphones : `ouvertureBuzzMs`.
 */
function OuvertureBuzzers({ ouvreMs, decalageMs }: { ouvreMs: number | null; decalageMs: number }) {
  const t = useTranslations('ecran.blind');
  // Rien de calculé au premier rendu : l'heure n'existe qu'au navigateur (hydratation).
  const [attenteS, setAttenteS] = useState<number | null>(null);
  useEffect(() => {
    if (ouvreMs === null) return;
    const tic = () => {
      const reste = Math.ceil((ouvreMs - (Date.now() + decalageMs)) / 1000);
      setAttenteS(Math.max(0, reste));
      return reste;
    };
    if (tic() <= 0) return;
    const id = setInterval(() => {
      if (tic() <= 0) clearInterval(id);
    }, 200);
    return () => clearInterval(id);
  }, [ouvreMs, decalageMs]);
  return attenteS !== null && attenteS > 0 ? (
    <p className="tu-stage__xl" data-testid="buzzers-dans" data-attente={attenteS}>
      {t('ouvreDans', { s: attenteS })}
    </p>
  ) : (
    <p className="tu-stage__xl" data-testid="buzzers-ouverts">
      {t('ecoute')}
    </p>
  );
}
