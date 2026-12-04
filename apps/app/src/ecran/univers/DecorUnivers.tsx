import type { Decor } from '@/lib/univers';

/**
 * Le décor d'un univers (2026-12-04), derrière les scènes, dans l'habillage du plateau.
 * « plan » : le papier quadrillé d'un architecte, et le plan d'un deux-pièces au trait, coté,
 * dans le coin bas droit. À l'encre du texte, très pâle (`habillage.css`) ; jamais le corail.
 */
export function DecorUnivers({ decor }: { decor: Decor }) {
  if (decor !== 'plan') return null;
  return (
    <div className="tu-univers tu-univers--plan" data-testid="decor-univers">
      <div className="tu-univers__grille" />
      <svg className="tu-univers__plan" viewBox="0 0 420 300" aria-hidden="true" focusable="false">
        {/* Murs extérieurs, ouverts aux portes et aux fenêtres. */}
        <path
          className="tu-univers__mur"
          d="M20 40h110M160 40h120M310 40h90v100M400 170v110H250M220 280H20V40"
        />
        {/* Cloisons : séjour, chambre, cuisine, salle d'eau, entrée. */}
        <path
          className="tu-univers__cloison"
          d="M240 40v70M240 140v40h160M240 180v100M120 180h80"
        />
        <path className="tu-univers__cloison" d="M120 180v100M20 180h60" />
        {/* Fenêtres : deux traits fins dans le mur. */}
        <path
          className="tu-univers__fenetre"
          d="M130 36v8M160 36v8M130 40h30M280 36v8M310 36v8M280 40h30M396 140h8M396 170h8M400 140v30"
        />
        {/* Portes : le battant et son arc. */}
        <path className="tu-univers__porte" d="M220 280v-30M220 250a30 30 0 0 1 30 30" />
        <path className="tu-univers__porte" d="M240 110h-28M240 110a28 28 0 0 1-28 28" />
        <path className="tu-univers__porte" d="M80 180v28M80 180a28 28 0 0 1 28 28" />
        <path className="tu-univers__porte" d="M200 180v26M200 180a26 26 0 0 0-26 26" />
        {/* Cotes. */}
        <path className="tu-univers__cote" d="M20 12h380M20 6v12M400 6v12M240 6v12" />
        <path className="tu-univers__cote" d="M412 40v240M406 40h12M406 280h12M406 180h12" />
        {/* Mobilier, à peine : le lit, la table, le plan de travail. */}
        <path
          className="tu-univers__meuble"
          d="M270 60h90v60h-90ZM270 74h90M60 70h60v40H60ZM90 64v52M260 200h120v24H260ZM30 200h70v70H30Z"
        />
      </svg>
    </div>
  );
}
