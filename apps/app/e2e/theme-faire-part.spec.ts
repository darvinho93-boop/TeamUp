import { expect, test, type Page } from '@playwright/test';
import { DEPART_MUSIQUE_MS } from '../src/lib/faire-part';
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
  if (process.env['CAPTURES']) {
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
      // Interrogé jusqu'à la fin du fondu des prénoms (et entre deux pages du carrousel).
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
        .poll(async () => {
          const { affiches, defauts } = await lire();
          return { affiches, defauts };
        })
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
    const roles = ['ambiance', 'fond-list2', 'fond-classement', 'son-reussite'];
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
    await sort();

    // --- Le jeu a le sien ; l'interrupteur de la régie le coupe, puis le remet.
    await etape(
      {
        scene: 'jeu',
        manche_id: mancheId,
        passage_id: passageId,
        etape: 'lance',
        chrono: 'demarrer',
        chrono_duree_s: 130,
      },
      {
        p_manche: { id: mancheId, statut: 'en_cours' },
        p_passage: { id: passageId, statut: 'en_cours' },
      },
    );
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
  } finally {
    await supprimerEvenements([soiree.id]);
    if (deposes.length) await service.storage.from('themes').remove(deposes);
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
