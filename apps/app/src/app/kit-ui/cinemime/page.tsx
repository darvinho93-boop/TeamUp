import { KitCinemime } from './KitCinemime';

export const metadata = { title: 'Ciné-mime (contrôle)' };

const ETAPES = ['pret', 'extrait', 'lance', 'trouve', 'revue', 'telephone'];

/**
 * Page de contrôle des groupes du Ciné-mime, sans base : `?equipes=6` (2 à 8), `&joueurs=13`
 * (1 à 25 par équipe), `&etape=pret|extrait|lance|trouve|revue|telephone`, `&langue=fr|en|ta`.
 * `telephone` : la carte du groupe et « Montrer ma couleur », sur la largeur d'un téléphone.
 */
export default async function PageKitCinemime({ searchParams }: PageProps<'/kit-ui/cinemime'>) {
  const p = await searchParams;
  const n = (cle: string, defaut: number, min: number, max: number) => {
    const v = typeof p[cle] === 'string' ? Number(p[cle]) : NaN;
    return Number.isInteger(v) ? Math.min(max, Math.max(min, v)) : defaut;
  };
  const etape = typeof p['etape'] === 'string' && ETAPES.includes(p['etape']) ? p['etape'] : 'pret';
  const langue = p['langue'] === 'en' || p['langue'] === 'ta' ? p['langue'] : 'fr';
  return (
    <KitCinemime
      equipes={n('equipes', 6, 2, 8)}
      joueurs={n('joueurs', 13, 1, 25)}
      etape={etape}
      langue={langue}
    />
  );
}
