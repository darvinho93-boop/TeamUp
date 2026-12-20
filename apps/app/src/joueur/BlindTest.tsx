'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cx, teamModifier } from '@teamup/ui/react';
import { placeSansExemple } from '@/lib/exemple';
import type { BlindJoueur, EtatJoueur, RefusBuzz } from '@/lib/partie';
import { useVibration, VIBRATION_JUSTE } from './useApresSuspense';

/** Le clic qui suit un doigt posé appartient au même geste : il ne buzze pas une seconde fois. */
const MEME_GESTE_MS = 1000;
/** Le buzzer s'ouvre un peu après l'heure de la base : un écart d'horloge ne fait pas « trop tôt ». */
const MARGE_OUVERTURE_MS = 150;
/** Le compte à rebours avance à ce pas. */
const PAS_MS = 200;
/**
 * Les étapes d'un titre où le joueur garde son bouton à la même place (2026-12-13) : il ne voit
 * plus la page changer sous son doigt au départ de la musique.
 */
const ETAPES_DU_BOUTON: readonly (string | null)[] = ['pret', 'ecoute', 'buzz', 'pause'];

/**
 * Blind test au téléphone (2026-11-15) : pendant l'écoute, chaque joueur d'une équipe qui a encore
 * la main a un gros bouton BUZZ (le capitaine seul jusqu'au 2026-12-15) ; celui qui buzze répond.
 * La base dit qui a buzzé le premier ; cet écran affiche ce qu'elle renvoie, et ne reçoit jamais
 * la musique ni la réponse.
 */
export function BlindTest({
  code,
  blind: b,
  options = null,
  decalageMs = 0,
  remplacer,
  relire,
}: {
  code: string;
  blind: BlindJoueur;
  /** Les réglages de la manche : le premier titre peut être un exemple (2026-12-20). */
  options?: Record<string, unknown> | null | undefined;
  /** L'écart entre l'horloge du téléphone et celle de la base. */
  decalageMs?: number;
  remplacer: (etat: EtatJoueur) => void;
  relire: () => void;
}) {
  const t = useTranslations('blind');
  const [envoi, setEnvoi] = useState(false);
  const doigtPose = useRef(Number.NEGATIVE_INFINITY);
  const [refus, setRefus] = useState<{
    titre: number | null;
    cle: Exclude<RefusBuzz, 'session'>;
  } | null>(null);

  // Le temps d'écoute avant l'ouverture des buzzers (2026-12-13), compté à l'heure de la base.
  // Rien au premier rendu : l'heure n'existe qu'au navigateur.
  const ouvreMs =
    b.etape === 'ecoute' && typeof b.buzz_ouvre_ms === 'number'
      ? b.buzz_ouvre_ms + MARGE_OUVERTURE_MS
      : null;
  const [maintenant, setMaintenant] = useState<number | null>(null);
  useEffect(() => {
    if (ouvreMs === null) return;
    const tic = () => {
      const heure = Date.now() + decalageMs;
      setMaintenant(heure);
      return heure;
    };
    if (tic() >= ouvreMs) return;
    const id = setInterval(() => {
      if (tic() >= ouvreMs) clearInterval(id);
    }, PAS_MS);
    return () => clearInterval(id);
  }, [ouvreMs, decalageMs]);
  // Sans la migration du 2026-12-13, la base dit seule si le buzzer est ouvert.
  const attenteS =
    ouvreMs === null ? 0 : maintenant === null ? null : Math.ceil((ouvreMs - maintenant) / 1000);
  const ouvert =
    ouvreMs === null
      ? b.peut_buzzer
      : !b.bloquee && b.equipe !== null && attenteS !== null && attenteS <= 0;

  async function buzzer() {
    if (envoi || !ouvert) return;
    setEnvoi(true);
    setRefus(null);
    const reponse = await fetch(`/api/partie/${code}/buzz`, { method: 'POST' }).catch(() => null);
    setEnvoi(false);
    if (reponse?.ok) {
      // Un retour sous les doigts : le buzz est passé.
      if (typeof navigator.vibrate === 'function') navigator.vibrate(200);
      remplacer((await reponse.json()) as EtatJoueur);
      return;
    }
    const corps = (await reponse?.json().catch(() => null)) as { erreur?: RefusBuzz } | null;
    const cle = corps?.erreur;
    if (cle && cle !== 'session') setRefus({ titre: b.titre, cle });
    relire();
  }

  // Le karaoké (2026-11-23) se regarde sur le grand écran : ici, c'est déjà le titre révélé.
  const revele = b.etape === 'revele' || b.etape === 'karaoke';
  // Le titre trouvé par son équipe : bandeau vert et vibration (2026-11-19).
  const trouve = revele && b.equipe !== null && b.trouve_par === b.equipe;
  useVibration(trouve, VIBRATION_JUSTE);

  if (b.equipe === null) return <p className="tu-quiz__statut">{t('sansEquipe')}</p>;

  // Son équipe a la main : par lui (c'est lui qui répond), par un coéquipier, ou par la régie.
  const aLaMain = b.etape === 'buzz' && b.buzz === b.equipe;
  const moi = aLaMain && b.moi === true;
  const prenom = b.buzz_prenom ?? null;
  const place = placeSansExemple(options, b.titre ?? 0, b.titres);
  const statut = revele
    ? b.trouve_par === b.equipe
      ? place.exemple
        ? t('trouveExemple')
        : b.trouve_prenom
          ? t('trouvePar', { prenom: b.trouve_prenom })
          : t('trouve')
      : t('revele')
    : moi
      ? t('aVous')
      : aLaMain
        ? prenom
          ? t('coequipierBuzz', { prenom })
          : t('equipeALaMain')
        : b.etape === 'buzz'
          ? prenom && b.buzz !== null
            ? t('autreBuzz', { prenom, numero: b.buzz })
            : t('autre')
          : b.bloquee
            ? t('bloquee')
            : refus?.titre === b.titre && refus.cle === 'tard'
              ? t('tropTard')
              : refus?.titre === b.titre && refus.cle === 'tot' && !ouvert
                ? t('tropTot')
                : b.etape === 'pret'
                  ? t('pret')
                  : b.etape === 'ecoute' && !ouvert && ouvreMs !== null
                    ? t('ecoutez')
                    : t('aide');

  return (
    <div className="tu-quiz" data-testid="blind-joueur" data-etape={b.etape ?? ''}>
      {b.titre !== null && (
        <div className="tu-quiz__tete">
          <span className="tu-quiz__numero">
            {b.bonus
              ? t('titreBonus')
              : place.exemple
                ? t('exemple')
                : t('titre', { n: place.n, total: place.total })}
          </span>
        </div>
      )}
      {ETAPES_DU_BOUTON.includes(b.etape) && (
        <button
          type="button"
          className={cx('tu-buzzer', ouvert && 'tu-buzzer--pret')}
          disabled={!ouvert || envoi}
          data-attente={attenteS !== null && attenteS > 0 ? attenteS : undefined}
          // Dès que le doigt se pose (2026-12-01) : attendre qu'il se lève désavantageait celui qui
          // appuie longtemps. Le clavier et les lecteurs d'écran envoient un clic seul.
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            doigtPose.current = e.timeStamp;
            void buzzer();
          }}
          onClick={(e) => {
            if (e.timeStamp - doigtPose.current > MEME_GESTE_MS) void buzzer();
          }}
          data-testid="buzzer"
        >
          {attenteS !== null && attenteS > 0 ? (
            <span aria-label={t('ouvreDans', { s: attenteS })}>{attenteS}</span>
          ) : (
            t('buzz')
          )}
        </button>
      )}
      <p
        className={cx(
          'tu-quiz__statut',
          aLaMain && 'tu-quiz__statut--fort',
          // L'équipe qui a la main, à sa couleur ; le titre trouvé, en vert (2026-11-19).
          aLaMain && cx('tu-quiz__statut--equipe', teamModifier(b.equipe)),
          trouve && 'tu-quiz__statut--verdict tu-quiz__statut--in',
        )}
        role="status"
        data-testid="statut-blind"
      >
        {statut}
      </p>
    </div>
  );
}
