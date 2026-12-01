import { expect, test, type Browser, type Page } from '@playwright/test';
import { clientService, creerEvenementJetable, supprimerEvenements } from '../tests/base';
import { CODE_CAPITAINES_EN_DIRECT } from './capitaines-en-direct';

/**
 * Une soirée où seuls les capitaines sont en direct (2026-12-01, `TU_CAPITAINES_EN_DIRECT`) : les
 * autres téléphones n'ouvrent pas le temps réel et relisent toutes les 15 à 20 s. Les autres
 * soirées ne changent pas.
 */

const soirees: { id: string; code: string }[] = [];
test.afterAll(() => supprimerEvenements(soirees.map((s) => s.id)));

interface Suivi {
  page: Page;
  /** Connexions temps réel ouvertes, et relectures de l'état. */
  connexions: number;
  relectures: number;
}

/** Un téléphone s'inscrit, en notant ses connexions temps réel et ses relectures. */
async function telephone(browser: Browser, code: string, prenom: string): Promise<Suivi> {
  const contexte = await browser.newContext({ locale: 'fr-FR' });
  const page = await contexte.newPage();
  const suivi: Suivi = { page, connexions: 0, relectures: 0 };
  page.on('websocket', (w) => {
    if (w.url().includes('/realtime/')) suivi.connexions++;
  });
  page.on('response', (r) => {
    if (r.url().endsWith(`/api/partie/${code}/etat`) && r.ok()) suivi.relectures++;
  });
  await page.goto(`/${code}`);
  await page.getByLabel('Prénom').fill(prenom);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: 'Confirmer mon inscription' }).click();
  await page.getByTestId('navigation-joueur').waitFor();
  return suivi;
}

async function signaler(id: string) {
  const service = clientService();
  const canal = service.channel(`salle:${id}`);
  await canal.httpSend('relire', {});
  await service.removeChannel(canal);
}

test('seuls les capitaines écoutent le signal ; les autres relisent de temps en temps', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const service = clientService();
  await service.from('evenements').delete().eq('code', CODE_CAPITAINES_EN_DIRECT);
  const soiree = await creerEvenementJetable({
    equipes: 2,
    langues: ['fr'],
    code: CODE_CAPITAINES_EN_DIRECT,
  });
  soirees.push(soiree);

  // La vérification d'une soirée sur PC lit ce repère.
  expect(await (await request.get(`/api/partie/${soiree.code}`)).json()).toMatchObject({
    capitaines_en_direct: true,
  });

  const ana = await telephone(browser, soiree.code, 'Ana');
  const bob = await telephone(browser, soiree.code, 'Bob');

  // Personne n'est capitaine : aucun des deux n'ouvre le temps réel, ni ne relit toutes les 4 s.
  await ana.page.waitForTimeout(9000);
  expect([ana.connexions, bob.connexions]).toEqual([0, 0]);
  expect(ana.relectures).toBeLessThanOrEqual(2);
  expect(bob.relectures).toBeLessThanOrEqual(2);

  // Ana devient capitaine : son téléphone passe en direct à sa relecture suivante, sans y toucher.
  await service
    .from('joueurs')
    .update({ capitaine: true })
    .eq('evenement_id', soiree.id)
    .eq('prenom', 'Ana');
  await expect.poll(() => ana.connexions, { timeout: 25_000 }).toBe(1);
  expect(bob.connexions).toBe(0);

  // Au signal, elle relit aussitôt ; lui attend sa relecture périodique.
  await ana.page.waitForTimeout(1500);
  const avant = { ana: ana.relectures, bob: bob.relectures };
  await Promise.all([
    ana.page.waitForResponse((r) => r.url().endsWith('/etat') && r.ok(), { timeout: 3500 }),
    signaler(soiree.id),
  ]);
  expect(ana.relectures).toBeGreaterThan(avant.ana);
  expect(bob.relectures - avant.bob).toBeLessThanOrEqual(1);

  // Un téléphone qu'on rallume se met à jour tout de suite, même hors direct.
  const reveil = bob.page.waitForResponse((r) => r.url().endsWith('/etat') && r.ok(), {
    timeout: 5000,
  });
  await bob.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await reveil;

  // Elle n'est plus capitaine : son téléphone sort du direct.
  await service
    .from('joueurs')
    .update({ capitaine: false })
    .eq('evenement_id', soiree.id)
    .eq('prenom', 'Ana');
  await ana.page.waitForTimeout(6000);
  const apres = ana.relectures;
  await ana.page.waitForTimeout(9000);
  expect(ana.relectures - apres).toBeLessThanOrEqual(1);

  await ana.page.context().close();
  await bob.page.context().close();
});

test('dans une autre soirée, tous les téléphones restent en direct', async ({
  browser,
  request,
}) => {
  const soiree = await creerEvenementJetable({ equipes: 2, langues: ['fr'] });
  soirees.push(soiree);
  const publique: unknown = await (await request.get(`/api/partie/${soiree.code}`)).json();
  expect(publique).not.toHaveProperty('capitaines_en_direct');

  const chloe = await telephone(browser, soiree.code, 'Chloé');
  await expect.poll(() => chloe.connexions, { timeout: 10_000 }).toBe(1);
  await expect.poll(() => chloe.relectures, { timeout: 15_000 }).toBeGreaterThanOrEqual(3);
  await chloe.page.context().close();
});
