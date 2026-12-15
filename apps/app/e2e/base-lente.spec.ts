import { expect, test, type Page } from '@playwright/test';
import { creerEvenementJetable, supprimerEvenements } from '../tests/base';
import { ouvrirRepli } from './regie';

/**
 * L'écran quand la base ralentit (2026-11-28, vu en répétition du mariage du 5 décembre, 29
 * téléphones sur un PC chargé) : une lecture ratée ne laisse pas la salle devant l'ancienne scène.
 */

let soiree: { id: string; code: string };

test.beforeAll(async () => {
  soiree = await creerEvenementJetable({ equipes: 2, langues: ['fr'] });
});

test.afterAll(() => supprimerEvenements([soiree.id]));

async function connecter(page: Page) {
  await page.goto('/regie');
  await page.getByLabel('E-mail').fill('anna@teamup.test');
  await page.getByLabel('Mot de passe').fill('motdepasse');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL('**/regie');
}

test('une lecture ratée de l’écran se retente aussitôt, pas à la vérification suivante', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const regie = await (
    await browser.newContext({ viewport: { width: 1366, height: 768 }, isMobile: false })
  ).newPage();
  await connecter(regie);
  const ecran = await (
    await browser.newContext({
      storageState: await regie.context().storageState(),
      viewport: { width: 1280, height: 720 },
      isMobile: false,
    })
  ).newPage();
  // Une fois l'écran en place, ses lectures échouent pendant 2 s (la base a abandonné).
  let panne = false;
  let ratees = 0;
  let debut = 0;
  await ecran.route('**/rpc/etat_ecran', async (route) => {
    if (!panne) return route.continue();
    debut ||= Date.now();
    if (Date.now() - debut > 2000) return route.continue();
    ratees++;
    return route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: '{"code":"57014"}',
    });
  });
  await ecran.goto(`/ecran/${soiree.code}`);
  await expect(ecran.locator('[data-en-direct="true"]')).toBeVisible({ timeout: 20_000 });
  await ecran.waitForTimeout(1500);
  await regie.goto(`/regie/${soiree.code}/pilotage`);

  panne = true;
  await ouvrirRepli(regie, 'scenes');
  await regie.getByRole('button', { name: 'Programme', exact: true }).click();
  await expect.poll(() => ratees, { timeout: 10_000 }).toBeGreaterThan(0);
  // Sans nouvel essai, l'écran attendait sa relecture de sûreté : jusqu'à 20 s plus tard.
  await expect(ecran.locator('[data-scene="programme"]')).toBeVisible({ timeout: 9000 });
});
