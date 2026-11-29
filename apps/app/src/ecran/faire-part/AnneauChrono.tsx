'use client';

import { useContext, useLayoutEffect, useRef, type ReactNode } from 'react';
import { cx } from '@teamup/ui/react';
import { ThemeContexte } from './useThemeSoiree';

/**
 * Le chrono en anneau d'une soirée à thème (T2, 2026-11-28) : un filet qui se vide autour des
 * chiffres. Les chiffres, leurs sons et leurs couleurs restent ceux de `Chrono`, qu'il entoure.
 * L'anneau se cale sur l'heure de la base : un rechargement retombe au même endroit. Ailleurs
 * qu'au thème, rien ne change ; sans mouvement, il reste plein.
 */
export function AnneauChrono({
  departMs,
  dureeS,
  decalageMs,
  className,
  children,
}: {
  departMs: number | null;
  dureeS: number;
  decalageMs: number;
  className?: string;
  children: ReactNode;
}) {
  const theme = useContext(ThemeContexte) !== null;
  const arc = useRef<SVGCircleElement>(null);
  useLayoutEffect(() => {
    if (!arc.current || departMs === null) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = arc.current.animate([{ strokeDashoffset: '0' }, { strokeDashoffset: '1' }], {
      duration: dureeS * 1000,
      fill: 'both',
    });
    // `startTime`, et non `currentTime` : celui-ci ne part qu'à la première image peinte, donc
    // en retard sur les chiffres quand la scène est lourde (1 s au buzz, vu le 2026-11-28).
    animation.startTime = performance.now() - (Date.now() + decalageMs - departMs);
    return () => animation.cancel();
  }, [theme, departMs, dureeS, decalageMs]);

  if (!theme) return children;
  return (
    <span className={cx('tu-fp-anneau', className)}>
      <svg className="tu-fp-anneau__cercle" viewBox="0 0 100 100" aria-hidden="true">
        <circle className="tu-fp-anneau__fond" cx="50" cy="50" r="46" />
        <circle ref={arc} className="tu-fp-anneau__arc" cx="50" cy="50" r="46" pathLength={1} />
      </svg>
      {children}
    </span>
  );
}
