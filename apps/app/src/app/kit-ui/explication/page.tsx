import { VISUELS, type Visuel } from '@/lib/reponses-expliquees';
import { KitExplication } from './KitExplication';

export const metadata = { title: 'Réponse expliquée (contrôle)' };

/**
 * Page de contrôle des réponses expliquées (2026-12-04), sans base :
 * `?jeu=quiz|surenchere|sans-visuel`, `&visuel=<pictogramme>`, `&decor=plan|aucun`,
 * `&tous=1` (la planche des pictogrammes). Des phrases d'essai, jamais un vrai contenu.
 */
export default async function PageKitExplication({
  searchParams,
}: PageProps<'/kit-ui/explication'>) {
  const p = await searchParams;
  const jeu = typeof p['jeu'] === 'string' ? p['jeu'] : 'quiz';
  const visuel = (VISUELS as readonly unknown[]).includes(p['visuel'])
    ? (p['visuel'] as Visuel)
    : 'calendrier';
  return (
    <KitExplication
      jeu={['quiz', 'surenchere', 'sans-visuel'].includes(jeu) ? jeu : 'quiz'}
      visuel={visuel}
      decor={p['decor'] !== 'aucun'}
      tous={p['tous'] === '1'}
    />
  );
}
