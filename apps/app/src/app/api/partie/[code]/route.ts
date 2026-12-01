import { normaliserCode } from '@/lib/partie';
import { capitainesEnDirect } from '@/serveur/direct';
import { evenementPublic } from '@/serveur/partie';
import { reponse } from '@/serveur/reponse';

/**
 * Le code ouvre-t-il une partie, et dans quelles langues ? `capitaines_en_direct` ne sert qu'à la
 * vérification d'une soirée sur PC (`scripts/soiree-verifier.mjs`).
 */
export async function GET(_req: Request, { params }: RouteContext<'/api/partie/[code]'>) {
  const code = normaliserCode((await params).code);
  const evenement = code ? await evenementPublic(code) : null;
  if (!code || !evenement) return reponse({ erreur: 'code_inconnu' }, 404);
  return reponse(
    capitainesEnDirect(code) ? { ...evenement, capitaines_en_direct: true } : evenement,
  );
}
