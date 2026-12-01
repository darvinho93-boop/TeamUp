import 'server-only';

/**
 * Seuls les capitaines de cette soirée sont-ils en direct (2026-12-01) ? Les codes concernés sont
 * dans `TU_CAPITAINES_EN_DIRECT`, séparés par des virgules. Seul le lanceur d'une soirée sur PC la
 * pose (`scripts/soiree-pc.mjs`) : en ligne, elle n'existe pas et tous les téléphones sont en direct.
 * Lue à chaque demande, jamais écrite dans la version construite.
 */
export function capitainesEnDirect(code: string): boolean {
  return (process.env.TU_CAPITAINES_EN_DIRECT ?? '').split(',').includes(code);
}
