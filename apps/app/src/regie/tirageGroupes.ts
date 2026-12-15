import { formerGroupesParEquipe, type GroupesCinemime } from '@teamup/game';
import {
  equipesARegrouper,
  groupesDuCinemime,
  groupesFusionnes,
  membresParEquipe,
} from '@/lib/cinemime';
import type { MancheSalle } from '@/lib/salle';
import { supabaseNavigateur } from '@/lib/supabase-navigateur';

/** Un hasard sûr, celui du navigateur, comme la formation des équipes (lot 14). */
function aleaCrypto(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
}

/**
 * Les groupes du Ciné-mime (2026-12-15), tirés sur les joueurs lus à l'instant (les retardataires
 * comptent, un joueur retiré non), comme le tirage d'un duel. `tout` : toutes les équipes du jeu,
 * au lancement ; sinon celles qui n'ont pas encore joué le tour en cours (« Refaire les groupes »),
 * fusionnées avec les groupes gardés. `null` : la lecture a échoué.
 */
export async function tirerGroupesCinemime(
  evenementId: string,
  manche: MancheSalle,
  passageCourantId: string | null,
  tout: boolean,
): Promise<GroupesCinemime | null> {
  const { data, error } = await supabaseNavigateur()
    .from('joueurs')
    .select('id, prenom, equipe_id')
    .eq('evenement_id', evenementId);
  if (error || !data) return null;
  const visees = tout
    ? new Set(manche.passages.flatMap((p) => (p.equipe_id ? [p.equipe_id] : [])))
    : equipesARegrouper(manche, passageCourantId);
  const nouveaux = formerGroupesParEquipe(membresParEquipe(data, visees), aleaCrypto);
  return tout ? nouveaux : groupesFusionnes(groupesDuCinemime(manche), nouveaux, visees);
}
