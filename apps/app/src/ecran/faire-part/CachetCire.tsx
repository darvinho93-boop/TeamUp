'use client';

import { useContext, useId } from 'react';
import { cx, teamModifier } from '@teamup/ui/react';
import { ThemeContexte } from './useThemeSoiree';

/** Le bord d'une goutte de cire écrasée : un cercle qui ondule, irrégulier mais fixe. */
const BORD = (() => {
  const points: string[] = [];
  const pas = 96;
  for (let i = 0; i < pas; i++) {
    const a = (i / pas) * 2 * Math.PI;
    const r =
      44 + 2.6 * Math.sin(7 * a) + 1.4 * Math.sin(11 * a + 1.3) + 0.9 * Math.sin(3 * a + 0.4);
    points.push(`${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${points.join(' L')}Z`;
})();

/**
 * Le cachet de cire d'une équipe (T2, 2026-11-28), sur une soirée à thème : la cire à la couleur
 * de l'équipe, son numéro frappé dedans. Ailleurs, rien : les scènes gardent leur repère habituel.
 * Il porte la couleur de son équipe (`tu-team--n`).
 */
export function CachetCire({ numero, className }: { numero: number; className?: string }) {
  const theme = useContext(ThemeContexte);
  const id = useId();
  if (!theme) return null;
  // Un identifiant de dégradé sûr dans `url(#…)`, quelle que soit la forme que React lui donne.
  const lumiere = `tu-cire-${id.replace(/[^\w-]/g, '')}`;
  return (
    <span
      className={cx('tu-cachet', teamModifier(numero), className)}
      aria-hidden="true"
      data-testid="cachet"
    >
      <svg className="tu-cachet__cire" viewBox="0 0 100 100">
        <defs>
          <radialGradient id={lumiere} cx="0.36" cy="0.3" r="0.75">
            <stop offset="0" className="tu-cachet__reflet" />
            <stop offset="0.45" className="tu-cachet__mat" />
            <stop offset="1" className="tu-cachet__creux" />
          </radialGradient>
        </defs>
        <path d={BORD} className="tu-cachet__goutte" />
        <path d={BORD} fill={`url(#${lumiere})`} />
        <circle cx="50" cy="50" r="31" className="tu-cachet__anneau" />
        <circle cx="50" cy="50.8" r="29.6" className="tu-cachet__anneau-clair" />
      </svg>
      <span className="tu-cachet__numero">{numero}</span>
    </span>
  );
}
