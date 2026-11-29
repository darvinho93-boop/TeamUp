import type { CSSProperties } from 'react';
import { Pictogramme } from '@/marque/Pictogramme';
import { INSTAGRAM } from '@/marque/instagram';
import type { ThemeCharge } from './useThemeSoiree';

/**
 * Le thème d'une soirée sur toutes les scènes (T2, 2026-11-28) : les fichiers des hôtes en
 * variables de la scène, pour le décor et les composants qui les reprennent (cachets, verdicts,
 * podium, clôture). L'accueil pose les mêmes sur son propre bloc.
 */
export function variablesDuTheme(theme: ThemeCharge): CSSProperties {
  const { fichiers } = theme.theme;
  const arche = fichiers.arche ? theme.url(fichiers.arche) : '';
  return {
    ...(arche && { '--tu-fp-arche-image': `url(${arche})` }),
    '--tu-fp-grain': `url(${theme.url(fichiers.grain)})`,
    '--tu-fp-rinceau-image': `url(${theme.url(fichiers.rinceau)})`,
    '--tu-fp-mh-image': `url(${theme.url(fichiers.monogramme)})`,
  } as CSSProperties;
}

/** Le papier de leur carte, son grain et les rinceaux des deux bords, derrière chaque scène. */
export function DecorFairePart() {
  return (
    <div className="tu-fp-decor" aria-hidden="true" data-testid="decor-theme">
      <div className="tu-fp-fond" />
      <div className="tu-fp-rinceau tu-fp-rinceau--g" />
      <div className="tu-fp-rinceau tu-fp-rinceau--d" />
    </div>
  );
}

/**
 * Les deux marques des coins, aux places et dans les couleurs de l'accueil à thème : elles ne
 * bougent pas quand la régie quitte l'accueil.
 */
export function MarquesFairePart({ insta, logo }: { insta: boolean; logo: boolean }) {
  return (
    <>
      {insta && (
        <p className="tu-fp-coin tu-fp-insta" data-testid="insta-coin">
          {INSTAGRAM.pseudo}
        </p>
      )}
      {logo && (
        <p className="tu-fp-coin tu-fp-marque">
          <Pictogramme taille="coin" teinte />
          Team Up!
        </p>
      )}
    </>
  );
}
