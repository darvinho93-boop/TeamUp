import { KitConsignes } from './KitConsignes';
import { SCENES_CONSIGNES, type SceneConsignes } from './scenes';

export const metadata = { title: 'Consignes des jeux (contrôle)' };

/**
 * Page de contrôle des consignes du lot B (2026-12-15), sans base :
 * `?scene=quiz-croix|quiz-telephone|quiz-jetons|formation|equipes|portrait-voix|portrait-telephones|photo|photo-vide|duel|surenchere-chrono|surenchere-mots`,
 * `&equipes=8` (2 à 8), `&joueurs=19` (1 à 25), `&langue=fr|en|ta` (les libellés de l'écran
 * suivent la première langue).
 */
export default async function PageKitConsignes({ searchParams }: PageProps<'/kit-ui/consignes'>) {
  const p = await searchParams;
  const n = (cle: string, defaut: number, min: number, max: number) => {
    const v = typeof p[cle] === 'string' ? Number(p[cle]) : NaN;
    return Number.isInteger(v) ? Math.min(max, Math.max(min, v)) : defaut;
  };
  const scene = (SCENES_CONSIGNES as readonly string[]).includes(String(p['scene']))
    ? (p['scene'] as SceneConsignes)
    : 'quiz-telephone';
  const langue = p['langue'] === 'en' || p['langue'] === 'ta' ? p['langue'] : 'fr';
  return (
    <KitConsignes
      scene={scene}
      equipes={n('equipes', 8, 2, 8)}
      joueurs={n('joueurs', 19, 1, 25)}
      langue={langue}
    />
  );
}
