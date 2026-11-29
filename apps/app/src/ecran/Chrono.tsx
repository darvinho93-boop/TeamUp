'use client';

import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { cx } from '@teamup/ui/react';
import { formatChrono, phaseDuChrono, tempsRestant } from '@teamup/game';
import { monteeDuChrono, sonDuChrono } from '@/lib/sons';
import { SonsContexte } from './sons/useSons';

/**
 * Faux au premier rendu, vrai ensuite. Ce qui se déduit de l'heure attend d'être vrai : le serveur
 * et le navigateur n'ont pas la même heure, et un premier rendu différent est une erreur
 * d'hydratation.
 */
export function useMonte(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/** L'heure du navigateur, rafraîchie cinq fois par seconde tant que `actif`. */
export function useMaintenant(actif: boolean): number {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => {
    if (!actif) return;
    const minuterie = setInterval(() => setMaintenant(Date.now()), 200);
    return () => clearInterval(minuterie);
  }, [actif]);
  return maintenant;
}

/**
 * Chrono de la salle : compte à rebours depuis l'heure de départ posée par la base.
 * `decalageMs` aligne l'horloge du navigateur sur celle de la base : l'écran et la régie
 * affichent la même seconde. Orange de 10 à 6 s, rouge de 5 à 0 (2026-10-22), quand il tourne.
 */
export function Chrono({
  departMs,
  dureeS,
  decalageMs,
  className,
  arret,
  secondesSeules = false,
}: {
  departMs: number | null;
  dureeS: number;
  decalageMs: number;
  className?: string;
  /** Temps écoulé figé (passage terminé) : le chrono ne tourne plus. */
  arret?: number;
  /** « 5 » au lieu de « 0:05 » : un chrono de quelques secondes, dans l'anneau d'un thème. */
  secondesSeules?: boolean;
}) {
  const maintenant = useMaintenant(departMs !== null && arret === undefined);

  const ecoule = arret ?? (departMs === null ? 0 : Math.max(0, maintenant + decalageMs - departMs));
  const reste = tempsRestant(dureeS, ecoule);

  // Les dix dernières secondes s'entendent, puis la fin de temps. Seulement quand la seconde
  // change sous nos yeux : un chrono qu'on retrouve arrêté, ou un écran qu'on recharge, se tait.
  const jouer = useContext(SonsContexte);
  const dernier = useRef(reste);
  useEffect(() => {
    const avant = dernier.current;
    dernier.current = reste;
    if (!jouer || reste >= avant) return;
    const son = sonDuChrono(reste);
    if (son) jouer(son, 0, monteeDuChrono(reste));
  }, [jouer, reste]);
  const phase = phaseDuChrono(reste);
  return (
    <span
      className={cx(
        'tu-stage-chrono',
        phase !== 'normal' && `tu-stage-chrono--${phase}`,
        className,
      )}
      data-testid="chrono"
      role="timer"
    >
      {secondesSeules ? reste : formatChrono(reste)}
    </span>
  );
}
