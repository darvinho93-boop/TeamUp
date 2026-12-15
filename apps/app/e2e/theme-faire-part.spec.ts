import { expect, test, type Page } from '@playwright/test';
import { tousLesGestes } from '../src/lib/annonce';
import { DEPART_MUSIQUE_MS, entreeFairePart } from '../src/lib/faire-part';
import { fabriquerPng } from '../tests/png';
import {
  appeler,
  clientAnimateur,
  clientService,
  copierLeTheme,
  creerEvenementJetable,
  hacher,
  supprimerEvenements,
} from '../tests/base';
import { ouvrirRepli } from './regie';

/**
 * Le thème « faire-part » d'une soirée (2026-11-27) : l'ouverture classique, puis l'accueil qui
 * se forme aux couleurs des hôtes sur leur musique. Les fichiers sont fabriqués par le test
 * (rien des hôtes dans le dépôt) ; `CAPTURES=<dossier>` garde des images de l'entrée.
 */

let evenement: { id: string; code: string };
let temoin: { id: string; code: string };
const dossier = `e2e-${Date.now().toString(36)}`;
const fichiers: Record<string, string> = {};

/** Un WAV stéréo de `secondes` : un la à 440 Hz, assez pour décoder et jouer. */
function wav(secondes: number): Buffer {
  const taux = 44_100;
  const n = Math.round(taux * secondes);
  const donnees = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / taux) * 8000);
    donnees.writeInt16LE(v, i * 4);
    donnees.writeInt16LE(v, i * 4 + 2);
  }
  const tete = Buffer.alloc(44);
  tete.write('RIFF', 0);
  tete.writeUInt32LE(36 + donnees.length, 4);
  tete.write('WAVEfmt ', 8);
  tete.writeUInt32LE(16, 16);
  tete.writeUInt16LE(1, 20);
  tete.writeUInt16LE(2, 22);
  tete.writeUInt32LE(taux, 24);
  tete.writeUInt32LE(taux * 4, 28);
  tete.writeUInt16LE(4, 32);
  tete.writeUInt16LE(16, 34);
  tete.write('data', 36);
  tete.writeUInt32LE(donnees.length, 40);
  return Buffer.concat([tete, donnees]);
}

const svg = (corps: string) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40">${corps}</svg>`);

test.beforeAll(async () => {
  const service = clientService();
  evenement = await creerEvenementJetable({ equipes: 2, langues: ['fr'] });
  temoin = await creerEvenementJetable({ equipes: 2, langues: ['fr'] });
  await service.from('pilotage').update({ scene: 'ouverture' }).eq('evenement_id', evenement.id);
  const aDeposer: Record<string, [Buffer, string]> = {
    monogramme: [fabriquerPng(120, 130, [{ x: 20, y: 20, l: 80, h: 90 }]), 'image/png'],
    prenoms: [fabriquerPng(300, 160, [{ x: 10, y: 60, l: 280, h: 40 }]), 'image/png'],
    illustration: [
      svg(
        '<rect x="10" y="10" width="80" height="25" fill="gainsboro" stroke="slategray"/>' +
          '<line x1="10" y1="38" x2="90" y2="38" stroke="slategray" stroke-dasharray="2 2"/>' +
          '<script>window.__piege = true</script>' +
          '<path d="M10 10 L50 2 L90 10" fill="none" stroke="slategray" onload="window.__piege = true"/>',
      ),
      'image/svg+xml',
    ],
    rinceau: [
      svg('<path d="M50 0 C20 10 80 30 50 40" fill="none" stroke="darkseagreen"/>'),
      'image/svg+xml',
    ],
    grain: [svg('<rect width="100" height="40" fill="black" opacity=".03"/>'), 'image/svg+xml'],
    musique: [wav(4), 'audio/wav'],
  };
  for (const [role, [contenu, type]] of Object.entries(aDeposer)) {
    const chemin = `${dossier}/${role}.${type.split('/')[1]?.replace('svg+xml', 'svg')}`;
    const { error } = await service.storage
      .from('themes')
      .upload(chemin, contenu, { contentType: type, upsert: true });
    if (error) throw new Error(error.message);
    fichiers[role] = chemin;
  }
  const { error } = await service.from('themes_soiree').insert({
    evenement_id: evenement.id,
    theme: 'faire-part',
    fichiers,
    reglages: { date: 'Samedi 5 décembre 2026', orchestre_ms: 1000, notes_ms: [50, 400] },
  });
  if (error) throw new Error(error.message);
});

test.afterAll(async () => {
  await clientService().storage.from('themes').remove(Object.values(fichiers));
  await supprimerEvenements([evenement.id, temoin.id]);
});

async function connecter(page: Page) {
  await page.goto('/regie');
  await page.getByLabel('E-mail').fill('anna@teamup.test');
  await page.getByLabel('Mot de passe').fill('motdepasse');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL('**/regie');
}

test('l’ouverture classique se change en accueil aux couleurs des hôtes, sur leur musique', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const regie = await (
    await browser.newContext({ viewport: { width: 1366, height: 768 }, isMobile: false })
  ).newPage();
  await connecter(regie);
  const ecran = await (
    await browser.newContext({
      storageState: await regie.context().storageState(),
      viewport: { width: 1920, height: 1080 },
      isMobile: false,
    })
  ).newPage();
  await ecran.goto(`/ecran/${evenement.code}`);
  await expect(ecran.locator('[data-scene="ouverture"]')).toBeVisible();
  // Le thème est prêt (tous ses fichiers téléchargés), le son activé.
  await expect(ecran.locator('.tu-stage[data-theme-soiree="faire-part"]')).toBeVisible({
    timeout: 20_000,
  });
  await ecran.getByRole('button', { name: 'Activer le son' }).click();
  await expect(ecran.getByRole('button', { name: 'Activer le son' })).toHaveCount(0);
  await expect(ecran.locator('[data-en-direct="true"]')).toBeVisible({ timeout: 15_000 });
  // La surprise : thème prêt, l'ouverture reste celle de Team Up! (beige, Poppins, aucun décor).
  const avantLaBascule = () =>
    ecran.evaluate(() => {
      const scene = getComputedStyle(document.querySelector('.tu-stage')!);
      return {
        decor: document.querySelectorAll('[data-testid="decor-theme"]').length,
        themeDesScenes: document.querySelectorAll('[data-theme-scenes]').length,
        // Le beige de la charte, celui de la page : le thème le remplace sur la scène.
        beige:
          scene.getPropertyValue('--tu-bg') ===
          getComputedStyle(document.documentElement).getPropertyValue('--tu-bg'),
        police: scene.getPropertyValue('--tu-font-display').includes('Poppins'),
      };
    });
  const teamUp = { decor: 0, themeDesScenes: 0, beige: true, police: true };
  expect(await avantLaBascule()).toEqual(teamUp);

  await regie.goto(`/regie/${evenement.code}/pilotage`);
  await regie.getByTestId('ouvrir-inscriptions').click();

  // L'entrée à thème remplace la passe finale classique : les ronds, puis le reste.
  const entree = ecran.locator('.tu-fp-accueil--entree');
  await expect(entree).toBeVisible({ timeout: 6000 });
  // Pendant l'entrée aussi : le papier ne se répand qu'à la bascule, depuis le beige.
  expect(await avantLaBascule()).toEqual(teamUp);
  await expect(ecran.getByTestId('finale')).toHaveCount(0);
  await expect(entree.locator('.tu-ronds--finale')).toBeVisible();
  const depuis = Number(await entree.getAttribute('data-depuis'));
  // Ses animations se comptent toutes depuis un même instant, celui sur lequel les sons sont calés
  // (2026-11-28), et non depuis la fin de son premier rendu.
  const departs = await entree.evaluate((el) => [
    ...new Set(el.getAnimations({ subtree: true }).map((a) => Number(a.startTime))),
  ]);
  expect(departs).toHaveLength(1);
  const departMs = departs[0]!;
  // Un seul logo se déplace (2026-11-29) : celui de la passe finale est caché d'un bout à l'autre de
  // son animation, jamais à sa seule fin. Chrome peut finir à 0,9999999999994, et il restait figé.
  const picto = entree.locator('.tu-ronds--finale .tu-ronds__logo .tu-picto');
  expect(
    await picto.evaluate((el) =>
      el
        .getAnimations()
        .flatMap((a) =>
          (a.effect as KeyframeEffect).getKeyframes().map((image) => image['visibility']),
        ),
    ),
  ).toEqual(['hidden', 'hidden']);
  if (!process.env['CAPTURES']) {
    await expect(picto).toHaveCSS('visibility', 'hidden', { timeout: 20_000 });
    await expect(entree.locator('.tu-fp-vol')).toHaveCSS('opacity', '1');
  } else {
    for (const t of [2000, 6000, 9000, 12_000]) {
      await ecran.waitForTimeout(t === 2000 ? 2000 : 3000);
      await ecran.screenshot({ path: `${process.env['CAPTURES']}/theme-entree-${t}.png` });
    }
  }

  // L'illustration est nettoyée : ni script, ni gestionnaire d'évènement.
  await expect(ecran.locator('.tu-fp-illustration script')).toHaveCount(0);
  await expect(ecran.locator('.tu-fp-illustration [onload]')).toHaveCount(0);
  expect(await ecran.evaluate(() => (window as { __piege?: boolean }).__piege)).toBeUndefined();
  await expect(ecran.locator('.tu-fp-illustration .tu-fp-trace')).toHaveCount(2);
  await expect(ecran.locator('.tu-fp-illustration .tu-fp-pointille')).toHaveCount(1);

  // Formé : l'accueil, ses repères habituels, la date des hôtes.
  await expect(entree).toHaveCount(0, { timeout: 30_000 });
  const accueil = ecran.locator('[data-scene="accueil"][data-theme-soiree="faire-part"]');
  await expect(accueil).toBeVisible();
  await expect(ecran.getByTestId('code')).toHaveText(evenement.code);
  await expect(ecran.getByTestId('scannez')).toHaveText('Scannez pour jouer');
  await expect(ecran.getByTestId('lien')).toContainText(`/${evenement.code}`);
  await expect(accueil.locator('.tu-fp-date')).toHaveText('Samedi 5 décembre 2026');
  if (process.env['CAPTURES'])
    await ecran.screenshot({ path: `${process.env['CAPTURES']}/theme-accueil.png` });

  // Les sons : le reel, puis la musique des hôtes là où le QR code paraissait.
  const journal = await ecran.evaluate(() => window.__tuLecteur?.journal ?? []);
  const finale = journal.find((j) => j.son === 'finale');
  const fairePart = journal.find((j) => j.son === 'faire-part');
  expect(finale).toBeDefined();
  expect(fairePart).toBeDefined();
  // Le reel commence à 2 332 ms de la passe (pris en route quand elle reprend la boucle plus loin),
  // la musique des hôtes quand il s'éteint, à 6 950 ms (DEPART_MUSIQUE_MS). Tous deux programmés
  // sur l'horloge audio (2026-11-28) : leur écart s'y mesure à la milliseconde, sans les aléas des
  // minuteurs (0,3 s de trop mesurés en ligne le 2026-11-28, quand ils en dépendaient).
  const ecartAudioMs = (fairePart!.audio! - finale!.audio!) * 1000;
  expect(Math.abs(ecartAudioMs - (DEPART_MUSIQUE_MS - 2332))).toBeLessThan(10);
  // Et la musique vise l'instant des animations, programmée avant son heure.
  expect(Math.abs(fairePart!.a - (departMs + DEPART_MUSIQUE_MS - depuis))).toBeLessThanOrEqual(1);
  test.info().annotations.push({
    type: 'sons',
    description: JSON.stringify({ depuis, ecartAudioMs: Math.round(ecartAudioMs * 10) / 10 }),
  });

  // Rechargé : l'accueil déjà formé, sans entrée.
  await ecran.reload();
  await expect(ecran.locator('[data-scene="accueil"][data-theme-soiree="faire-part"]')).toBeVisible(
    { timeout: 20_000 },
  );
  await expect(ecran.locator('.tu-fp-accueil--entree')).toHaveCount(0);
  await expect(ecran.locator('.tu-ronds')).toHaveCount(0);

  // L'aperçu de la régie montre le même accueil, muet.
  const apercu = regie.locator('.tu-stage--apercu [data-theme-soiree="faire-part"]');
  await expect(apercu).toBeVisible({ timeout: 20_000 });

  // Une soirée sans thème garde son accueil habituel.
  await ecran.goto(`/ecran/${temoin.code}`);
  await expect(ecran.locator('[data-scene="accueil"]')).toBeVisible();
  await ecran.waitForTimeout(2000);
  await expect(ecran.locator('[data-theme-soiree]')).toHaveCount(0);
});

test('les équipes au thème : chaque prénom se lit en entier dans sa carte, capitaine compris', async ({
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
  // 29 joueurs en 6 équipes, comme au mariage du 5 décembre. Le capitaine a le prénom le plus long :
  // c'est lui qui donne sa largeur à la colonne, le cas où il était réduit à 60 %.
  const prenoms = ['Balasubramaniam', 'Jean-Paul', 'Zoé', 'Inès', 'Léa'];
  const soiree = await creerEvenementJetable({ equipes: 6, langues: ['fr'] });
  try {
    const service = clientService();
    const { data: equipes } = await service
      .from('equipes')
      .select('id')
      .eq('evenement_id', soiree.id)
      .order('numero');
    const ids = (equipes as { id: string }[]).map((e) => e.id);
    const { error } = await service.from('joueurs').insert(
      Array.from({ length: 29 }, (_, i) => ({
        evenement_id: soiree.id,
        equipe_id: ids[i % 6]!,
        prenom: prenoms[Math.floor(i / 6)]!,
        langue: 'fr',
        capitaine: i < 6,
        jeton_hash: hacher(`theme-equipes-${soiree.id}-${i}`),
      })),
    );
    if (error) throw new Error(error.message);
    await copierLeTheme(evenement.code, soiree.id);

    const page = await (
      await browser.newContext({ viewport: { width: 1920, height: 1080 }, isMobile: false })
    ).newPage();
    await connecter(page);
    for (const mode of ['tous', 'carrousel'] as const) {
      await service
        .from('pilotage')
        .update({ scene: 'equipes', membres_mode: mode })
        .eq('evenement_id', soiree.id);
      await page.goto(`/ecran/${soiree.code}`);
      await expect(page.locator('.tu-stage[data-theme-soiree="faire-part"]')).toBeVisible({
        timeout: 20_000,
      });
      await expect(page.getByTestId('cachet')).toHaveCount(6);
      // Interrogé jusqu'à la fin du fondu des prénoms (et entre deux pages du carrousel), 15 s au
      // plus : sur une machine de CI chargée, les 5 s par défaut n'ont pas suffi (2026-12-15).
      const lire = () =>
        page.evaluate(() => {
          const noms = [...document.querySelectorAll<HTMLElement>('[data-testid^="membres-"] li')];
          const defauts = noms
            .filter((li) => {
              const r = li.getBoundingClientRect();
              const liste = li.parentElement!;
              const carte = li.closest('.tu-stage-team')!.getBoundingClientRect();
              return (
                r.width < 1 ||
                r.height < 1 ||
                Number(getComputedStyle(liste).opacity) < 1 ||
                r.left < carte.left ||
                r.right > carte.right ||
                r.bottom > carte.bottom ||
                li.scrollWidth > li.clientWidth + 1
              );
            })
            .map((li) => li.textContent);
          const tailles = noms.map((li) => parseFloat(getComputedStyle(li).fontSize));
          return {
            affiches: noms.length,
            defauts,
            min: Math.min(...tailles),
            max: Math.max(...tailles),
          };
        });
      await expect
        .poll(
          async () => {
            const { affiches, defauts } = await lire();
            return { affiches, defauts };
          },
          { timeout: 15_000 },
        )
        .toEqual({ affiches: 29, defauts: [] });
      const { min, max } = await lire();
      const mesure = `${mode} : prénoms de ${min.toFixed(1)} à ${max.toFixed(1)} px`;
      testInfo.annotations.push({ type: 'taille', description: mesure });
      console.log(mesure);
      if (process.env['CAPTURES'])
        await page.screenshot({ path: `${process.env['CAPTURES']}/theme-equipes-${mode}.png` });
      // Aucun prénom, capitaine compris, n'est réduit à côté des autres.
      expect(min / max).toBeGreaterThan(0.95);
    }
  } finally {
    await supprimerEvenements([soiree.id]);
  }
});

test('au thème, chaque moment a sa musique, elle sort vraiment, et la régie la coupe', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const service = clientService();
  const soiree = await creerEvenementJetable({ equipes: 2, langues: ['fr'] });
  const deposes: string[] = [];
  try {
    // Le thème, avec une ambiance, deux fonds et une réussite de 4 s (celle de Team Up! dure 2,4 s).
    await copierLeTheme(evenement.code, soiree.id);
    const roles = [
      'ambiance',
      'fond-list2',
      'fond-classement',
      'son-reussite',
      // Un son par moment (2026-11-29).
      'son-classement',
      'son-depart-list2',
      'son-cloture',
    ];
    const ajouts: Record<string, string> = {};
    for (const role of roles) {
      const chemin = `${dossier}/${role}.wav`;
      const { error } = await service.storage
        .from('themes')
        .upload(chemin, wav(4), { contentType: 'audio/wav', upsert: true });
      if (error) throw new Error(error.message);
      deposes.push(chemin);
      ajouts[role] = chemin;
    }
    await service
      .from('themes_soiree')
      .update({ fichiers: { ...fichiers, ...ajouts } })
      .eq('evenement_id', soiree.id);

    // Une manche de Points communs, un passage prêt.
    const { data: equipes } = await service
      .from('equipes')
      .select('id')
      .eq('evenement_id', soiree.id)
      .order('numero');
    const { data: contenus } = await service
      .from('contenus')
      .select('id')
      .eq('jeu', 'list2')
      .eq('actif', true)
      .limit(1);
    const { data: manche, error } = await service
      .from('manches')
      .insert({ evenement_id: soiree.id, jeu: 'list2', ordre: 1 })
      .select('id')
      .single();
    if (error) throw new Error(error.message);
    const mancheId = (manche as { id: string }).id;
    const { data: passage, error: refus } = await service
      .from('passages')
      .insert({
        manche_id: mancheId,
        evenement_id: soiree.id,
        ordre: 1,
        equipe_id: (equipes as { id: string }[])[0]!.id,
        contenu_id: (contenus as { id: string }[])[0]!.id,
      })
      .select('id')
      .single();
    if (refus) throw new Error(refus.message);
    const passageId = (passage as { id: string }).id;
    const anna = await clientAnimateur('anna@teamup.test');
    const etape = async (pilotage: object, extra: object = {}) => {
      const { data } = await appeler<{ pilotage: { version: string } }>(anna, 'etat_ecran', {
        p_code: soiree.code,
      });
      const { erreur } = await appeler(anna, 'enregistrer_etape', {
        p_evenement: soiree.id,
        p_version: data!.pilotage.version,
        p_pilotage: pilotage,
        ...extra,
      });
      expect(erreur, JSON.stringify(pilotage)).toBeNull();
    };

    const regie = await (
      await browser.newContext({ viewport: { width: 1440, height: 900 }, isMobile: false })
    ).newPage();
    await connecter(regie);
    const ecran = await (
      await browser.newContext({
        storageState: await regie.context().storageState(),
        viewport: { width: 1920, height: 1080 },
        isMobile: false,
      })
    ).newPage();
    const ouvrir = async () => {
      await ecran.goto(`/ecran/${soiree.code}`);
      await expect(ecran.locator('.tu-stage[data-theme-soiree="faire-part"]')).toBeVisible({
        timeout: 20_000,
      });
      await expect(ecran.locator('[data-en-direct="true"]')).toBeVisible({ timeout: 15_000 });
      await ecran.getByRole('button', { name: 'Activer le son' }).click();
      await expect(ecran.getByRole('button', { name: 'Activer le son' })).toHaveCount(0);
    };
    type Lecteur = { journal: { son: string; a: number }[]; mesure: () => { niveau: number } };
    const lecteur = () =>
      ecran.evaluate(() => {
        const l = (window as unknown as { __tuLecteur: Lecteur }).__tuLecteur;
        return { sons: l.journal.map((j) => j.son), niveau: l.mesure().niveau };
      });
    const joue = (son: string) =>
      expect.poll(async () => (await lecteur()).sons, { timeout: 15_000 }).toContain(son);
    // Le journal ne prouve rien seul : on mesure ce qui sort.
    const sort = () =>
      expect.poll(async () => (await lecteur()).niveau, { timeout: 8000 }).toBeGreaterThan(0.005);
    const scene = (nom: string) =>
      expect(ecran.locator(`[data-scene="${nom}"]`)).toBeVisible({ timeout: 8000 });

    // --- L'ambiance, de l'accueil au programme, sans jamais repartir du début.
    await ouvrir();
    await joue('ambiance-theme');
    await sort();
    await regie.goto(`/regie/${soiree.code}/pilotage`);
    await ouvrirRepli(regie, 'scenes');
    await ouvrirRepli(regie, 'sons');
    for (const [bouton, nom] of [
      ['Équipes', 'equipes'],
      ['Programme', 'programme'],
    ] as const) {
      await regie.getByRole('button', { name: bouton, exact: true }).click();
      await scene(nom);
      await sort();
    }
    const { sons } = await lecteur();
    expect(sons.filter((x) => x === 'ambiance-theme')).toHaveLength(1);

    // --- Le classement a son fond, et l'ambiance s'arrête.
    await regie.getByRole('button', { name: 'Scores', exact: true }).click();
    await scene('scores');
    await joue('musique:fond:classement');
    await joue('classement');
    await sort();
    // Le journal dit ce qui a vraiment joué : le son du thème, à la place du tambour.
    expect((await lecteur()).sons).not.toContain('presentation');

    // --- Le départ d'une équipe à Points communs a le sien, vu par l'écran.
    await regie.getByRole('button', { name: 'Présenter' }).first().click();
    await scene('intro');
    const departDuJeu = {
      scene: 'jeu',
      manche_id: mancheId,
      passage_id: passageId,
      etape: 'lance',
      chrono: 'demarrer',
      chrono_duree_s: 130,
    };
    await etape(departDuJeu, {
      p_manche: { id: mancheId, statut: 'en_cours' },
      p_passage: { id: passageId, statut: 'en_cours' },
    });
    // Le signal d'une touche qui ne joue rien : l'écran relit aussitôt.
    await regie.getByTestId('habillage').click();
    await joue('depart-list2');
    expect((await lecteur()).sons).not.toContain('top');

    // --- Le jeu a son fond ; l'interrupteur de la régie le coupe, puis le remet.
    await etape(departDuJeu);
    await ouvrir();
    await joue('musique:fond:list2');
    await sort();
    await regie.reload();
    const interrupteur = regie.getByTestId('musique-jeux');
    await expect(interrupteur).toHaveAttribute('aria-pressed', 'true');
    await interrupteur.click();
    await joue('musique:-');
    await expect.poll(async () => (await lecteur()).niveau, { timeout: 8000 }).toBeLessThan(0.0005);
    await expect(interrupteur).toHaveAttribute('aria-pressed', 'false');
    await interrupteur.click();
    await expect
      .poll(async () => (await lecteur()).sons.filter((x) => x === 'musique:fond:list2').length, {
        timeout: 15_000,
      })
      .toBe(2);
    await sort();

    // --- Le verdict : la réussite du thème. 3 s après, celle de Team Up! serait déjà finie.
    await etape(
      {
        scene: 'jeu',
        manche_id: mancheId,
        passage_id: passageId,
        etape: 'trouve',
        chrono: 'arreter',
      },
      { p_passage: { id: passageId, statut: 'termine', resultat: { ecoule_ms: 20_000 } } },
    );
    // L'écran suit au signal de la régie (ici, l'interrupteur, qui ne joue rien au verdict).
    await interrupteur.click();
    await joue('reussite');
    const apres3s = await ecran.evaluate(async () => {
      const l = (window as unknown as { __tuLecteur: Lecteur }).__tuLecteur;
      const depart = l.journal.findLast((j) => j.son === 'reussite')!.a;
      await new Promise((fin) => setTimeout(fin, Math.max(0, depart + 3000 - performance.now())));
      return l.mesure().niveau;
    });
    expect(apres3s).toBeGreaterThan(0.005);

    // --- La clôture : son morceau, pas la piste du logo Team Up!.
    await regie.reload();
    await regie.getByRole('button', { name: 'Clôture', exact: true }).click();
    await scene('cloture');
    await joue('cloture');
    await sort();
    expect((await lecteur()).sons).not.toContain('finale');
  } finally {
    await supprimerEvenements([soiree.id]);
    if (deposes.length) await service.storage.from('themes').remove(deposes);
  }
});

test('l’annonce s’écrit à la plume entre le logo et la musique, sur un vrai silence', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const service = clientService();
  const annonce = { cote: 'Oui, mais…', dessous: 'Ce soir, c’est la fête !' };
  const soiree = await creerEvenementJetable({ equipes: 2, langues: ['fr'] });
  const chemin = `${dossier}/son-ecriture.wav`;
  try {
    await copierLeTheme(evenement.code, soiree.id);
    const minutage = entreeFairePart({ orchestreMs: 1000, tempsMs: 937, annonce });
    const gestes = tousLesGestes(minutage.annonce!);
    const [premier, dernier] = [gestes[0]!, gestes.at(-1)!];
    const finPlume = dernier.debut + dernier.duree;
    const { error } = await service.storage
      .from('themes')
      .upload(chemin, wav((finPlume - premier.debut) / 1000), {
        contentType: 'audio/wav',
        upsert: true,
      });
    if (error) throw new Error(error.message);
    await service
      .from('themes_soiree')
      .update({
        fichiers: { ...fichiers, 'son-ecriture': chemin },
        reglages: {
          date: 'Samedi 5 décembre 2026',
          orchestre_ms: 1000,
          notes_ms: [50, 400],
          annonce,
        },
      })
      .eq('evenement_id', soiree.id);

    const regie = await (
      await browser.newContext({ viewport: { width: 1366, height: 768 }, isMobile: false })
    ).newPage();
    await connecter(regie);
    const ecran = await (
      await browser.newContext({
        storageState: await regie.context().storageState(),
        viewport: { width: 1920, height: 1080 },
        isMobile: false,
      })
    ).newPage();
    type Lecteur = {
      journal: { son: string; a: number; audio?: number }[];
      mesure: () => { niveau: number };
    };
    /** L'écran sur l'ouverture, son activé, puis l'accueil : le départ de la passe, en ms. */
    const lancer = async () => {
      await service.from('pilotage').update({ scene: 'ouverture' }).eq('evenement_id', soiree.id);
      await ecran.goto(`/ecran/${soiree.code}`);
      await expect(ecran.locator('.tu-stage[data-theme-soiree="faire-part"]')).toBeVisible({
        timeout: 20_000,
      });
      await ecran.getByRole('button', { name: 'Activer le son' }).click();
      await expect(ecran.getByRole('button', { name: 'Activer le son' })).toHaveCount(0);
      await expect(ecran.locator('[data-en-direct="true"]')).toBeVisible({ timeout: 15_000 });
      // La plume se télécharge et se décode à part : elle doit être prête avant l'entrée.
      await ecran.waitForTimeout(1500);
      await regie.goto(`/regie/${soiree.code}/pilotage`);
      await ouvrirRepli(regie, 'scenes');
      await regie.getByTestId('ouvrir-inscriptions').click();
      const entree = ecran.locator('.tu-fp-accueil--entree.tu-fp-accueil--annonce');
      await expect(entree).toBeVisible({ timeout: 8000 });
      const depuis = Number(await entree.getAttribute('data-depuis'));
      const departs = await entree.evaluate((el) => [
        ...new Set(el.getAnimations({ subtree: true }).map((a) => Number(a.startTime))),
      ]);
      // Les gestes de la plume aussi : une seule horloge pour toute l'entrée.
      expect(departs).toHaveLength(1);
      return { depart: departs[0]! - depuis, depuis };
    };

    const { depart } = await lancer();
    // Le niveau de sortie, relevé toutes les 20 ms jusqu'à la musique.
    const releve = ecran.evaluate(
      (fin) =>
        new Promise<{ t: number; niveau: number }[]>((resolu) => {
          const releves: { t: number; niveau: number }[] = [];
          const l = (window as unknown as { __tuLecteur: Lecteur }).__tuLecteur;
          const minuteur = setInterval(() => {
            releves.push({ t: performance.now(), niveau: l.mesure().niveau });
            if (performance.now() >= fin) {
              clearInterval(minuteur);
              resolu(releves);
            }
          }, 20);
        }),
      depart + minutage.notes - 60,
    );

    // Rien ne remonte entre la plume et la musique : ni l'ambiance, ni autre chose.
    const niveaux = await releve;
    const entre = (a: number, b: number) =>
      niveaux.filter(({ t }) => t > depart + a && t < depart + b).map(({ niveau }) => niveau);
    const pendant = entre(premier.debut + 200, finPlume - 200);
    const silence = entre(finPlume + 250, minutage.notes - 150);
    expect(silence.length).toBeGreaterThan(20);
    expect(Math.max(...pendant)).toBeGreaterThan(0.05);
    expect(Math.max(...silence)).toBeLessThan(0.001);

    // Le reel, la plume, puis la musique : leurs écarts sur l'horloge audio, à 10 ms près.
    const journalDe = () =>
      ecran.evaluate(() => (window as unknown as { __tuLecteur: Lecteur }).__tuLecteur.journal);
    await expect
      .poll(async () => (await journalDe()).map((j) => j.son), { timeout: 15_000 })
      .toContain('faire-part');
    const sons = await journalDe();
    const a = (son: string) => sons.find((j) => j.son === son)!.audio! * 1000;
    const mesures = {
      plume: a('ecriture') - a('finale'),
      musique: a('faire-part') - a('finale'),
    };
    expect(Math.abs(mesures.plume - (premier.debut - 2332))).toBeLessThan(10);
    expect(Math.abs(mesures.musique - (minutage.notes - 2332))).toBeLessThan(10);
    test.info().annotations.push({ type: 'annonce', description: JSON.stringify(mesures) });
    console.log('annonce (ms après le reel)', mesures, 'silence max', Math.max(...silence));

    // --- La régie quitte l'accueil pendant l'annonce : la musique prévue ne part pas ailleurs.
    const { depart: second, depuis } = await lancer();
    // Écrite, elle se lit : le nom à sa place, les deux lignes au milieu de la scène. Animations
    // figées sur cet instant (les sons, eux, suivent leur horloge) : à l'heure dite, un minuteur en
    // retard tombait pendant le retour du nom, 7 px plus loin (vu le 2026-11-29). La police italique
    // range le nom en arrivant : on attend qu'il y soit.
    const lecture = (finPlume + minutage.annonce!.efface) / 2 - depuis;
    const lirePlaces = () =>
      ecran.evaluate((t) => {
        const entree = document.querySelector('.tu-fp-accueil--entree')!;
        for (const animation of entree.getAnimations({ subtree: true })) {
          animation.pause();
          animation.currentTime = t;
        }
        const boite = (e: Element) => {
          const { left, right, top, bottom } = e.getBoundingClientRect();
          return { left, right, top, bottom };
        };
        const [ligne1, ligne2] = [...document.querySelectorAll('.tu-fp-annonce__texte')];
        return {
          scene: boite(document.querySelector('.tu-stage')!),
          nom: boite(document.querySelector('.tu-ronds--finale .tu-ronds__nom')!),
          copie: boite(document.querySelector('.tu-fp-annonce__nom')!),
          ligne1: boite(ligne1!),
          ligne2: boite(ligne2!),
          textes: [ligne1!.textContent, ligne2!.textContent],
        };
      }, lecture);
    await expect
      .poll(async () => {
        const { nom, copie } = await lirePlaces();
        return Math.max(Math.abs(nom.left - copie.left), Math.abs(nom.top - copie.top));
      })
      .toBeLessThanOrEqual(2);
    const places = await lirePlaces();
    expect(places.textes).toEqual(['Oui, mais...', annonce.dessous]);
    const milieu = (places.scene.left + places.scene.right) / 2;
    const ecartDuMilieu = (gauche: number, droite: number) =>
      Math.abs((gauche + droite) / 2 - milieu);
    expect(ecartDuMilieu(places.nom.left, places.ligne1.right)).toBeLessThanOrEqual(3);
    expect(ecartDuMilieu(places.ligne2.left, places.ligne2.right)).toBeLessThanOrEqual(3);
    expect(places.ligne2.bottom).toBeLessThan(places.scene.bottom);

    await ecran.evaluate(
      (quand) => new Promise((f) => setTimeout(f, Math.max(0, quand - performance.now()))),
      second + finPlume,
    );
    await regie.getByRole('button', { name: 'Programme', exact: true }).click();
    await expect(ecran.locator('[data-scene="programme"]')).toBeVisible({ timeout: 8000 });
    // La touche doit arriver avant que la musique soit programmée (jusqu'à 500 ms avant son
    // départ) : sur une machine de CI chargée, elle met parfois plus de 2 s, et le contrôle ne
    // dit alors plus rien de l'app. On le note au lieu d'échouer.
    const vuA = await ecran.evaluate(() => performance.now());
    await ecran.evaluate(
      (quand) => new Promise((f) => setTimeout(f, Math.max(0, quand - performance.now()))),
      second + minutage.notes + 1500,
    );
    if (vuA < second + minutage.notes - 600) {
      expect((await journalDe()).map((j) => j.son)).not.toContain('faire-part');
    } else {
      test.info().annotations.push({
        type: 'avertissement',
        description: `scène quittée trop tard pour juger (${Math.round(vuA - second - minutage.notes)} ms après les premières notes)`,
      });
    }
  } finally {
    await supprimerEvenements([soiree.id]);
    await service.storage.from('themes').remove([chemin]);
  }
});

test('« Accueil » touché trop tôt : la boucle attend le thème, jamais l’ouverture habituelle', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const service = clientService();
  const soiree = await creerEvenementJetable({ equipes: 2, langues: ['fr'] });
  try {
    await copierLeTheme(evenement.code, soiree.id);
    await service.from('pilotage').update({ scene: 'ouverture' }).eq('evenement_id', soiree.id);
    const regie = await (
      await browser.newContext({ viewport: { width: 1366, height: 768 }, isMobile: false })
    ).newPage();
    await connecter(regie);
    await regie.goto(`/regie/${soiree.code}/pilotage`);
    const ecran = await (
      await browser.newContext({
        storageState: await regie.context().storageState(),
        viewport: { width: 1920, height: 1080 },
        isMobile: false,
      })
    ).newPage();
    // Un PC lent : chaque fichier du thème arrive 8 s après sa demande.
    await ecran.route('**/storage/v1/object/sign/themes/**', async (route) => {
      await new Promise((suite) => setTimeout(suite, 8000));
      await route.continue().catch(() => undefined);
    });
    await ecran.addInitScript(() => {
      // Toute ouverture habituelle montrée, même un instant, se verrait.
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="finale"]'))
          (window as { __habituelle?: boolean }).__habituelle = true;
      }).observe(document, { childList: true, subtree: true });
    });
    await ecran.goto(`/ecran/${soiree.code}`);
    await expect(ecran.locator('[data-en-direct="true"]')).toBeVisible({ timeout: 15_000 });
    await expect(ecran.locator('[data-theme-soiree]')).toHaveCount(0);
    await regie.getByTestId('ouvrir-inscriptions').click();

    // La boucle continue, puis l'entrée des hôtes part d'elle-même.
    await expect(ecran.locator('.tu-stage[data-fin-de-boucle="true"]')).toBeVisible({
      timeout: 8000,
    });
    await expect(ecran.locator('[data-scene="ouverture"]')).toBeVisible();
    await expect(ecran.locator('.tu-fp-accueil--entree')).toBeVisible({ timeout: 30_000 });
    expect(
      await ecran.evaluate(() => (window as { __habituelle?: boolean }).__habituelle ?? false),
    ).toBe(false);
  } finally {
    await supprimerEvenements([soiree.id]);
  }
});

test('si la première lecture du thème échoue, l’écran se rattrape sans être rechargé', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const page = await (
    await browser.newContext({ viewport: { width: 1920, height: 1080 }, isMobile: false })
  ).newPage();
  await connecter(page);
  // Une panne de 15 s : la bibliothèque réessaie seule quelques secondes, puis renonce.
  let refusees = 0;
  let premiere = 0;
  await page.route('**/rest/v1/themes_soiree*', async (route) => {
    premiere ||= Date.now();
    if (Date.now() - premiere > 15_000) return route.continue();
    refusees++;
    return route.fulfill({ status: 503, body: '' });
  });
  await page.goto(`/ecran/${evenement.code}`);
  await expect.poll(() => refusees, { timeout: 20_000 }).toBeGreaterThan(0);
  await expect(page.locator('.tu-stage')).toBeVisible();
  await expect(page.locator('.tu-stage[data-theme-soiree="faire-part"]')).toBeVisible({
    timeout: 45_000,
  });
});
