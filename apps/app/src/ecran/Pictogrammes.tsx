import type { ReactNode } from 'react';
import type { Visuel } from '@/lib/reponses-expliquees';

/**
 * Les pictogrammes des réponses expliquées (2026-12-04) : des dessins au trait, à l'encre du texte
 * (`currentColor`), avec une teinte d'accent (`.tu-dessin__a`, `--tu-picto-accent`) et un trait
 * barré (`.tu-dessin__barre`). Tracés sur 64 × 64, ils prennent la taille de leur boîte.
 */
const DESSINS: Record<Visuel, ReactNode> = {
  calendrier: (
    <>
      <rect x="8" y="12" width="48" height="44" rx="6" />
      <path d="M8 24h48M20 6v12M44 6v12" />
      <rect className="tu-dessin__a" x="35" y="30" width="10" height="10" rx="2" />
      <path d="M18 34h0M26 34h0M18 46h0M26 46h0M42 52h0M50 52h0M50 34h0" />
    </>
  ),
  bouclier: (
    <>
      <path d="M32 6 54 14v16c0 14-10 24-22 28C20 54 10 44 10 30V14Z" />
      <path className="tu-dessin__trait-a" d="m22 32 8 8 13-15" />
    </>
  ),
  calculatrice: (
    <>
      <rect x="14" y="6" width="36" height="52" rx="6" />
      <rect className="tu-dessin__a" x="20" y="12" width="24" height="11" rx="2" />
      <path d="M22 32h0M32 32h0M42 32h0M22 41h0M32 41h0M42 41h0M22 50h0M32 50h0M42 50h0" />
    </>
  ),
  camembert: (
    <>
      <path className="tu-dessin__a" d="M32 34V12a22 22 0 1 1-22 22Z" />
      <circle cx="32" cy="34" r="22" />
      <path d="M32 34V12M32 34H10" />
    </>
  ),
  ticket: (
    <>
      <path d="M16 6h32v48l-4 4-4-4-4 4-4-4-4 4-4-4-4 4-4-4Z" />
      <path d="M22 16h20M22 24h20M22 32h14" />
      <path className="tu-dessin__trait-a" d="M22 44h20" />
    </>
  ),
  gateau: (
    <>
      <path d="M30 34 47.8 21.1A22 22 0 1 1 30 12Z" />
      <path className="tu-dessin__a" d="M32.3 29.5V7.5a22 22 0 0 1 17.8 9.1Z" />
    </>
  ),
  'maison-seul': (
    <>
      <path d="M6 30 24 14l18 16v24H6Z" />
      <path d="M19 54V42h10v12" />
      <circle cx="52" cy="34" r="5" />
      <path className="tu-dessin__a" d="M44 56c0-7 3.6-11 8-11s8 4 8 11Z" />
    </>
  ),
  'maison-mains': (
    <>
      <path className="tu-dessin__a" d="M20 32 32 21l12 11v12H20Z" />
      <path d="M20 32 32 21l12 11v12H20Z" />
      <path d="M6 36c2 12 12 18 26 18s24-6 26-18" />
      <path d="M6 36l6 4M58 36l-6 4" />
    </>
  ),
  balance: (
    <>
      <path d="M32 10v44M20 56h24M10 20h44" />
      <path d="M10 20 4 36M10 20l6 16M54 20l-6 16M54 20l6 16" />
      <path className="tu-dessin__a" d="M4 36c2 6 10 6 12 0ZM48 36c2 6 10 6 12 0Z" />
    </>
  ),
  testament: (
    <>
      <path d="M16 6h24l10 10v42H16Z" />
      <path d="M40 6v10h10" />
      <path className="tu-dessin__pointilles" d="M23 24h20M23 32h20" />
      <path className="tu-dessin__trait-a" d="M24 48c3-4 5 2 8-1s4 2 7 0" />
    </>
  ),
  danger: (
    <>
      <path className="tu-dessin__a" d="M32 6 60 56H4Z" />
      <path d="M32 6 60 56H4Z" />
      <path d="M32 22v16M32 47h0" />
    </>
  ),
  alliances: (
    <>
      <circle cx="24" cy="38" r="14" />
      <circle cx="40" cy="32" r="14" />
      <path className="tu-dessin__a" d="m40 8 5 5-5 5-5-5Z" />
    </>
  ),
  cadeau: (
    <>
      <rect x="10" y="28" width="44" height="28" rx="2" />
      <rect x="6" y="18" width="52" height="10" rx="2" />
      <rect className="tu-dessin__a" x="28" y="18" width="8" height="38" />
      <path d="M32 18c-10-12-18-4 0 0 18-4 10-12 0 0Z" />
    </>
  ),
  'maison-coupee': (
    <>
      <path d="M6 30 28 11v45H6Z" />
      <path className="tu-dessin__a" d="M36 11l22 19v26H36Z" />
      <path d="M36 11l22 19v26H36Z" />
      <path className="tu-dessin__pointilles" d="M32 4v58" />
    </>
  ),
  ciseaux: (
    <>
      <circle cx="13" cy="48" r="7" />
      <circle cx="13" cy="16" r="7" />
      <path d="M19 44 58 20M19 20l39 24" />
      <circle className="tu-dessin__a" cx="38" cy="32" r="3" />
    </>
  ),
  'pret-barre': (
    <>
      <rect x="6" y="18" width="52" height="28" rx="4" />
      <circle className="tu-dessin__a" cx="32" cy="32" r="8" />
      <path d="M12 26v12M52 26v12" />
      <path className="tu-dessin__barre" d="M8 56 56 8" />
    </>
  ),
  tableau: (
    <>
      <path className="tu-dessin__a" d="M6 14a4 4 0 0 1 4-4h44a4 4 0 0 1 4 4v8H6Z" />
      <rect x="6" y="10" width="52" height="44" rx="4" />
      <path d="M6 22h52M32 10v44M6 32h52M6 43h52" />
    </>
  ),
  pieces: (
    <>
      <path d="M16 16v18a16 6 0 0 0 32 0V16" />
      <ellipse cx="32" cy="16" rx="16" ry="6" />
      <path d="M16 25a16 6 0 0 0 32 0" />
      <path className="tu-dessin__a" d="M14 58c0-3 8-5 18-5s18 2 18 5-8 3-18 3-18 0-18-3Z" />
      <path className="tu-dessin__a" d="M23 42c0 6 2 9 4 9s3-3 2-9Z" />
    </>
  ),
  cles: (
    <>
      <circle className="tu-dessin__a" cx="20" cy="22" r="13" />
      <circle cx="20" cy="22" r="13" />
      <circle cx="20" cy="22" r="4" />
      <path d="m29 31 27 27M44 46l5-5M50 52l5-5" />
    </>
  ),
};

export function Pictogramme({ nom, className }: { nom: Visuel; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className ? `tu-dessin ${className}` : 'tu-dessin'}
      aria-hidden="true"
      focusable="false"
      data-picto={nom}
    >
      {DESSINS[nom]}
    </svg>
  );
}
