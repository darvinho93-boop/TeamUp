import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  appeler,
  baseDisponible,
  clientAnimateur,
  clientAnon,
  clientService,
  creerEvenementJetable,
  supprimerEvenements,
} from './base';

/**
 * Interrupteur « Musique pendant les jeux » (2026-11-28, migration 20261128100000) : seul
 * l'animateur de la soirée le bascule ; il ne périme pas le pilotage ; `etat_ecran` le rend à
 * l'écran, actif sur une soirée neuve.
 */
const avecBase = describe.skipIf(!baseDisponible);

let evenement: { id: string; code: string };

async function musiqueJeux(): Promise<boolean> {
  const anna = await clientAnimateur('anna@teamup.test');
  const { data, erreur } = await appeler<{ musique_jeux: boolean }>(anna, 'etat_ecran', {
    p_code: evenement.code,
  });
  if (!data) throw new Error(`etat_ecran : ${erreur}`);
  return data.musique_jeux;
}

async function majLe(): Promise<string> {
  const { data } = await clientService()
    .from('pilotage')
    .select('maj_le')
    .eq('evenement_id', evenement.id)
    .single();
  return (data as { maj_le: string }).maj_le;
}

avecBase('musique pendant les jeux', () => {
  beforeAll(async () => {
    evenement = await creerEvenementJetable({ equipes: 2, langues: ['fr'] });
  });
  afterAll(() => supprimerEvenements([evenement.id]));

  it('active sur une soirée neuve', async () => {
    expect(await musiqueJeux()).toBe(true);
  });

  it('ni un curieux ni l’animateur d’une autre soirée ne la coupent', async () => {
    const { erreur } = await appeler(clientAnon(), 'regler_musique_jeux', {
      p_evenement: evenement.id,
      p_actif: false,
    });
    expect(erreur).not.toBeNull();
    const brahim = await clientAnimateur('brahim@teamup.test');
    await appeler(brahim, 'regler_musique_jeux', { p_evenement: evenement.id, p_actif: false });
    expect(await musiqueJeux()).toBe(true);
  });

  it('l’animateur la coupe puis la remet, sans périmer le pilotage', async () => {
    const anna = await clientAnimateur('anna@teamup.test');
    const avant = await majLe();
    expect(
      (await appeler(anna, 'regler_musique_jeux', { p_evenement: evenement.id, p_actif: false }))
        .erreur,
    ).toBeNull();
    expect(await musiqueJeux()).toBe(false);
    await appeler(anna, 'regler_musique_jeux', { p_evenement: evenement.id, p_actif: true });
    expect(await musiqueJeux()).toBe(true);
    expect(await majLe()).toBe(avant);
  });
});
