import { expect, test } from '@playwright/test';
import {
  appeler,
  clientAnimateur,
  clientService,
  creerEvenementJetable,
  supprimerEvenements,
} from '../tests/base';

/**
 * Le classement à côté du programme (2026-12-13, retours du mariage du 5/12 : la salle ne savait
 * pas où elle en était). Huit équipes, dont des noms longs, et sept jeux : tout tient dans le
 * cadre en 1 920 × 1 080, rien ne se chevauche, et sans aucun point le classement n'est pas là.
 */
const CAPTURES = process.env['CAPTURES'];
const NOMS = [
  'Les Invincibles du Dimanche Soir',
  'Équipe 2',
  'Les Mariés',
  'Team Tonton',
  'Les Cousins de Marseille et d’ailleurs',
  'Équipe 6',
  'Les Témoins',
  'Équipe 8',
];
const JEUX = ['list2', 'qcm2', 'blind', 'enchere2', 'mime2', 'photo2', 'portrait'];

let evenement: { id: string; code: string };

test.beforeAll(async () => {
  evenement = await creerEvenementJetable({ equipes: 8, langues: ['fr'] });
  const service = clientService();
  const { data: equipes } = await service
    .from('equipes')
    .select('id, numero')
    .eq('evenement_id', evenement.id)
    .order('numero');
  for (const eq of equipes as { id: string; numero: number }[])
    await service
      .from('equipes')
      .update({ nom: NOMS[eq.numero - 1]! })
      .eq('id', eq.id);
  const { error } = await service.from('manches').insert(
    JEUX.map((jeu, i) => ({
      evenement_id: evenement.id,
      jeu,
      ordre: i + 1,
      statut: i < 3 ? 'terminee' : 'a_venir',
      options: {},
    })),
  );
  if (error) throw new Error(error.message);

  const anna = await clientAnimateur('anna@teamup.test');
  const { data: etat } = await appeler<{ pilotage: { version: string } }>(anna, 'etat_ecran', {
    p_code: evenement.code,
  });
  const { erreur } = await appeler(anna, 'enregistrer_etape', {
    p_evenement: evenement.id,
    p_version: etat!.pilotage.version,
    p_pilotage: { scene: 'programme' },
  });
  if (erreur) throw new Error(erreur);
});

test.afterAll(() => supprimerEvenements([evenement.id]));

test('le programme et le classement tiennent ensemble à 8 équipes', async ({ browser }) => {
  test.setTimeout(120_000);
  const regie = await (
    await browser.newContext({ viewport: { width: 1440, height: 900 }, isMobile: false })
  ).newPage();
  await regie.goto('/regie');
  await regie.getByLabel('E-mail').fill('anna@teamup.test');
  await regie.getByLabel('Mot de passe').fill('motdepasse');
  await regie.getByRole('button', { name: 'Se connecter' }).click();
  await regie.waitForURL('**/regie');
  const ecran = await (
    await browser.newContext({
      storageState: await regie.context().storageState(),
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      isMobile: false,
    })
  ).newPage();
  await ecran.goto(`/ecran/${evenement.code}`);
  await expect(ecran.locator('[data-scene="programme"]')).toBeVisible();

  // Aucun point : le programme seul, comme avant.
  await expect(ecran.getByTestId('programme-classement')).toHaveCount(0);

  const service = clientService();
  const { data: equipes } = await service
    .from('equipes')
    .select('id, numero')
    .eq('evenement_id', evenement.id);
  for (const eq of equipes as { id: string; numero: number }[])
    await service.from('scores').insert({
      evenement_id: evenement.id,
      equipe_id: eq.id,
      points: eq.numero * 70 + (eq.numero === 5 ? 900 : 0),
      motif: 'test',
    });
  await ecran.reload();
  const bloc = ecran.getByTestId('programme-classement');
  await expect(bloc).toBeVisible({ timeout: 15_000 });
  await expect(bloc.locator('li')).toHaveCount(8);
  // Le premier : l'équipe 5, au nom long.
  await expect(bloc.locator('li').first()).toContainText('1');
  await expect(bloc.locator('li').first().locator('.tu-stage-programme__points')).toHaveText(
    '1250',
  );

  await ecran.evaluate(() => document.fonts.ready);
  const mesures = await ecran.evaluate(() => {
    const scene = document.querySelector('.tu-stage')!.getBoundingClientRect();
    const boites = (selecteur: string) =>
      [...document.querySelectorAll<HTMLElement>(selecteur)].map((e) => {
        const r = e.getBoundingClientRect();
        return { haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right };
      });
    const noms = [...document.querySelectorAll<HTMLElement>('.tu-stage-programme__nom')].map(
      (e) => ({
        texte: e.textContent,
        coupe: e.scrollWidth > e.clientWidth + 1,
        taille: parseFloat(getComputedStyle(e).fontSize),
      }),
    );
    return {
      scene: { haut: scene.top, bas: scene.bottom, gauche: scene.left, droite: scene.right },
      rangs: boites('.tu-stage-programme__rang'),
      jeux: boites('.tu-stage-list--programme .tu-stage-list__item'),
      noms,
    };
  });
  const dedans = (b: { haut: number; bas: number; gauche: number; droite: number }) =>
    b.haut >= mesures.scene.haut - 1 &&
    b.bas <= mesures.scene.bas + 1 &&
    b.gauche >= mesures.scene.gauche - 1 &&
    b.droite <= mesures.scene.droite + 1;
  expect(mesures.jeux).toHaveLength(7);
  for (const b of [...mesures.rangs, ...mesures.jeux]) expect(dedans(b)).toBe(true);
  // Les lignes du classement ne se chevauchent pas, ni avec le programme.
  for (let i = 1; i < mesures.rangs.length; i++)
    expect(mesures.rangs[i]!.haut).toBeGreaterThanOrEqual(mesures.rangs[i - 1]!.bas - 1);
  const finProgramme = Math.max(...mesures.jeux.map((b) => b.droite));
  for (const b of mesures.rangs) expect(b.gauche).toBeGreaterThan(finProgramme);
  // Lisible de loin : 24 px au moins à 1 920 de large.
  for (const n of mesures.noms) expect(n.taille).toBeGreaterThanOrEqual(24);
  test.info().annotations.push({
    type: 'noms',
    description: mesures.noms
      .map((n) => `${n.texte} ${n.taille}px${n.coupe ? ' (…)' : ''}`)
      .join(' · '),
  });
  if (CAPTURES) await ecran.screenshot({ path: `${CAPTURES}/programme-classement.png` });
});
