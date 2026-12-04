import type { Decor } from '@/lib/univers';
import { DecorUnivers } from './univers/DecorUnivers';

/**
 * L'habillage du plateau (2026-11-19, audit « jeu télé ») : un halo de projecteur derrière le
 * contenu, et, pendant les attentes, les ronds du logo qui dérivent très pâles. Derrière la scène
 * (la scène isole ses calques, comme pour la photo de fond) ; tout en CSS (`habillage.css`),
 * immobile sous `prefers-reduced-motion`. La régie le retire pour une soirée.
 *
 * Une soirée qui a un univers (2026-12-04) y ajoute son décor, entre le halo et les ronds.
 */
export function Habillage({ ronds, decor = null }: { ronds: boolean; decor?: Decor | null }) {
  return (
    <div className="tu-habillage" aria-hidden="true" data-testid="habillage">
      <div className="tu-habillage__halo" />
      {decor && <DecorUnivers decor={decor} />}
      <div className="tu-habillage__ronds" data-visible={ronds ? 'true' : 'false'}>
        {(['navy', 'sauge', 'sable', 'or'] as const).map((teinte) => (
          <span key={teinte} className={`tu-habillage__rond tu-habillage__rond--${teinte}`} />
        ))}
      </div>
    </div>
  );
}
