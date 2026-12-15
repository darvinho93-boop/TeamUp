import { fileURLToPath } from 'node:url';
import { devices, expect, request, test, type Browser, type Page } from '@playwright/test';
import {
  clientService,
  copierLeTheme,
  creerEvenementJetable,
  supprimerEvenements,
} from '../tests/base';

/**
 * Blind test (2026-11-15), de la préparation au dernier titre : l'admin dépose la musique,
 * l'animateur prépare les titres, les joueurs buzzent depuis leur téléphone (tous, sans capitaine,
 * depuis le 2026-12-15 ; celui qui buzze répond, son prénom à l'écran). Mauvaise réponse
 * (équipe bloquée, la régie relance), bonne réponse (+100, puis le karaoké jusqu'au fondu de la
 * régie, 2026-11-23), buzz de secours par la régie, karaoké d'un titre que personne n'a trouvé,
 * puis le titre bonus (2026-11-29).
 */

// 60 s : la chanson doit encore jouer pendant tout le karaoké, jusqu'au fondu mesuré.
const MP3 = fileURLToPath(new URL('./fichiers/la-440-60s.mp3', import.meta.url));
const crees: string[] = [];
const titre = `Blind ${Date.now()}`;

test.afterAll(async () => {
  await supprimerEvenements(crees);
  const service = clientService();
  const { data } = await service.from('musiques').select('id, chemin').eq('titre', titre);
  const lignes = (data ?? []) as { id: string; chemin: string }[];
  if (lignes.length) {
    await service.storage.from('musiques').remove(lignes.map((m) => m.chemin));
    await service
      .from('musiques')
      .delete()
      .in(
        'id',
        lignes.map((m) => m.id),
      );
  }
});

async function connecter(browser: Browser, email: string): Promise<Page> {
  const page = await (
    await browser.newContext({ viewport: { width: 1440, height: 900 }, isMobile: false })
  ).newPage();
  await page.goto('/regie');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Mot de passe').fill('motdepasse');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL('**/regie');
  return page;
}

/**
 * `CAPTURES=<dossier>` : une capture de l'écran et des téléphones à chaque étape (revue visuelle).
 * `CAPTURES_THEME=<CODE>` : au thème de cette soirée de la base locale (`copierLeTheme`).
 */
const CAPTURES = process.env['CAPTURES'];
const CAPTURES_THEME = process.env['CAPTURES_THEME'];
const capturer = async (page: Page, nom: string) => {
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/blind-${nom}.png` });
};

const journal = (ecran: Page) =>
  ecran.evaluate(
    () =>
      (
        window as unknown as { __tuLecteur?: { journal: { son: string }[] } }
      ).__tuLecteur?.journal.map((j) => j.son) ?? [],
  );

type AvecMesure = { __tuLecteur?: { mesure(): { niveau: number } } };
const niveau = (ecran: Page) =>
  ecran.evaluate(() => (window as unknown as AvecMesure).__tuLecteur?.mesure().niveau ?? 0);
/** Le niveau de sortie relevé toutes les 100 ms, pendant six secondes. */
const releverNiveaux = (ecran: Page) =>
  ecran.evaluate(
    () =>
      new Promise<number[]>((fin) => {
        const releves: number[] = [];
        const minuteur = setInterval(() => {
          releves.push((window as unknown as AvecMesure).__tuLecteur?.mesure().niveau ?? 0);
          if (releves.length >= 60) {
            clearInterval(minuteur);
            fin(releves);
          }
        }, 100);
      }),
  );

test('blind test : buzz, mauvaise réponse, relance, bonne réponse, secours de la régie', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(240_000);
  const service = clientService();

  // --- La musique, au back-office, avec son artiste.
  const admin = await connecter(browser, 'admin@teamup.test');
  await admin.goto('/admin/musiques');
  await admin.getByLabel('Titre').fill(titre);
  await admin.getByLabel('Artiste (facultatif)').fill('Les Testeurs');
  await admin.getByLabel('Fichier MP3').setInputFiles(MP3);
  await admin.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(admin.getByTestId('musique').filter({ hasText: titre })).toContainText(
    'Les Testeurs',
    { timeout: 15_000 },
  );
  const { data: musique } = await service.from('musiques').select('id').eq('titre', titre).single();
  const id = (musique as { id: string }).id;

  // --- Ses paroles (2026-11-23) : deux lignes calées à la touche Espace, puis un .lrc complet.
  await admin.goto(`/admin/musiques/${id}/paroles`);
  const champ = admin.getByTestId('paroles-texte');
  const preparer = admin.getByRole('button', { name: 'Préparer les lignes' });
  // Un champ rempli avant l'hydratation serait perdu : on recommence jusqu'à ce qu'il compte.
  await expect(async () => {
    await champ.fill('Première ligne\nDeuxième ligne');
    await preparer.click();
    await expect(admin.getByTestId('paroles-ligne')).toHaveCount(2, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await admin.getByRole('button', { name: 'Caler depuis le début' }).click();
  const temps = () => admin.locator('audio').evaluate((a: HTMLAudioElement) => a.currentTime);
  await expect.poll(temps, { timeout: 10_000 }).toBeGreaterThan(0.2);
  await admin.keyboard.press('Space');
  await expect(admin.getByTestId('paroles-etat')).toHaveText('1 sur 2 lignes calées');
  const apresLaPremiere = await temps();
  await expect.poll(temps, { timeout: 5000 }).toBeGreaterThan(apresLaPremiere + 0.2);
  await admin.keyboard.press('Space');
  await expect(admin.getByTestId('paroles-etat')).toHaveText('2 sur 2 lignes calées');
  await expect(admin.getByTestId('paroles-apercu')).toContainText('ligne');

  await champ.fill(
    Array.from(
      { length: 60 },
      (_, i) => `[00:${String(i).padStart(2, '0')}.00] Ligne chantée ${i}`,
    ).join('\n'),
  );
  await preparer.click();
  await expect(admin.getByTestId('paroles-etat')).toHaveText('60 sur 60 lignes calées');
  await admin.getByRole('button', { name: 'Enregistrer les paroles' }).click();
  await expect(admin.getByTestId('paroles-message')).toHaveText('Paroles enregistrées.');
  await admin.goto('/admin/musiques');
  await expect(admin.getByTestId('musique').filter({ hasText: titre })).toContainText(
    '60 lignes calées',
  );

  // --- Une soirée à deux équipes, trois joueurs au téléphone, aucun capitaine.
  const ev = await creerEvenementJetable({ equipes: 2, langues: ['fr'] });
  if (CAPTURES_THEME) await copierLeTheme(CAPTURES_THEME, ev.id);
  crees.push(ev.id);
  const telephones: Page[] = [];
  for (const prenom of ['Ana', 'Bao', 'Cléo']) {
    const api = await request.newContext({ baseURL: baseURL! });
    const r = await api.post(`/api/partie/${ev.code}/rejoindre`, {
      data: { prenom, langue: 'fr' },
    });
    expect(r.status()).toBe(200);
    const contexte = await browser.newContext({
      ...devices['Pixel 7'],
      storageState: await api.storageState(),
    });
    telephones.push(await contexte.newPage());
  }
  // Cléo rejoint l'équipe d'Ana (l'arrivée l'aurait mise au hasard entre deux équipes égales).
  const { data: deAna } = await service
    .from('joueurs')
    .select('equipe_id')
    .eq('evenement_id', ev.id)
    .eq('prenom', 'Ana')
    .single();
  await service
    .from('joueurs')
    .update({ equipe_id: (deAna as { equipe_id: string }).equipe_id })
    .eq('evenement_id', ev.id)
    .eq('prenom', 'Cléo');
  const [{ data: joueurs }, { data: lesEquipes }] = await Promise.all([
    service.from('joueurs').select('prenom, equipe_id').eq('evenement_id', ev.id),
    service.from('equipes').select('id, numero').eq('evenement_id', ev.id),
  ]);
  const numeroDe = (prenom: string) => {
    const joueur = (joueurs as { prenom: string; equipe_id: string }[]).find(
      (j) => j.prenom === prenom,
    )!;
    return (lesEquipes as { id: string; numero: number }[]).find((e) => e.id === joueur.equipe_id)!
      .numero;
  };
  // Ana et Bao sont dans deux équipes différentes (la moins remplie à l'arrivée), Cléo avec Ana.
  expect(new Set([numeroDe('Ana'), numeroDe('Bao')]).size).toBe(2);
  expect(numeroDe('Cléo')).toBe(numeroDe('Ana'));
  const [ana, bao, cleo] = telephones as [Page, Page, Page];
  for (const t of telephones) await t.goto(`/${ev.code}`);

  // --- La préparation : trois titres, deux avec la musique, un laissé vide (alerte).
  const regie = await connecter(browser, 'anna@teamup.test');
  await regie.goto(`/regie/${ev.code}/preparation`);
  await regie.getByLabel('Titres').fill('3');
  await regie.getByRole('button', { name: 'Ajouter Blind test' }).click();
  const titres = regie.getByTestId('titres-1');
  await expect(titres.locator('li')).toHaveCount(3, { timeout: 10_000 });
  for (const index of [0, 1]) {
    const ligne = titres.locator('li').nth(index);
    await ligne.locator('select').selectOption(id);
    await ligne.locator('input[name="debut"]').fill(String(index));
    await ligne.getByRole('button', { name: 'Enregistrer' }).click();
    await expect
      .poll(async () => {
        const { data } = await service
          .from('manches')
          .select('options')
          .eq('evenement_id', ev.id)
          .single();
        return (data as { options: { titres: { musique: string | null }[] } }).options.titres[
          index
        ]!.musique;
      })
      .toBe(id);
  }
  await expect(regie.getByTestId('sans-contenu')).toContainText('1 question, thème ou titre');
  // Le troisième, en titre bonus (2026-11-29) : il a sa musique, et la case le dit.
  const options = async () => {
    const { data } = await service
      .from('manches')
      .select('options')
      .eq('evenement_id', ev.id)
      .single();
    return (data as { options: { bonus?: boolean; titres: { musique: string | null }[] } }).options;
  };
  const troisieme = titres.locator('li').nth(2);
  await troisieme.locator('select').selectOption(id);
  await troisieme.getByRole('button', { name: 'Enregistrer' }).click();
  await expect.poll(async () => (await options()).titres[2]!.musique).toBe(id);
  const bonus = regie.locator('form').filter({ hasText: 'Le dernier titre est un bonus' });
  await bonus.getByRole('checkbox').check();
  await bonus.getByRole('button', { name: 'Enregistrer' }).click();
  await expect.poll(async () => (await options()).bonus).toBe(true);
  // Choisir la case n'a pas touché aux titres.
  expect((await options()).titres.map((x) => x.musique)).toEqual([id, id, id]);

  // --- L'écran commun, son activé.
  const ecran = await (
    await browser.newContext({
      storageState: await regie.context().storageState(),
      viewport: { width: 1920, height: 1080 },
      isMobile: false,
      // La taille d'un vrai écran : en 5 040 px (le téléphone du projet), chaque capture bloque la
      // page des secondes, et la chanson de 60 s finissait avant le fondu (2026-11-29).
      deviceScaleFactor: 1,
    })
  ).newPage();
  await ecran.goto(`/ecran/${ev.code}`);
  await expect(ecran.locator('[data-en-direct="true"]')).toBeVisible({ timeout: 15_000 });
  await ecran.getByRole('button', { name: 'Activer le son' }).click();
  const scene = (etape: string) => ecran.locator(`[data-scene="blind"][data-etape="${etape}"]`);

  // --- Le premier titre : la musique part, le téléphone d'Ana buzze.
  await regie.goto(`/regie/${ev.code}/pilotage`);
  await regie.getByRole('button', { name: 'Présenter' }).first().click();
  await regie.getByRole('button', { name: 'Commencer : Blind test' }).click();
  await expect(regie.getByTestId('blind-reponse')).toHaveText(`${titre} — Les Testeurs`);
  await expect(scene('pret')).toBeVisible({ timeout: 10_000 });
  // Deux titres et un bonus : les titres se comptent sans lui, partout.
  for (const page of [regie.getByTestId('panneau-blind'), ecran.locator('[data-scene="blind"]')])
    await expect(page).toContainText('Titre 1 sur 2');
  await expect(ana.getByTestId('blind-joueur')).toContainText('Titre 1 sur 2', { timeout: 10_000 });
  await capturer(ecran, 'ecran-pret');
  // Chacun a déjà son buzzer, grisé, à sa place, sans la barre du bas (2026-12-13) : rien ne change
  // sous son doigt quand la musique part. Aucun n'est capitaine (2026-12-15).
  for (const t of telephones) {
    await expect(t.getByTestId('buzzer')).toBeDisabled({ timeout: 10_000 });
    await expect(t.getByTestId('navigation-joueur')).toHaveCount(0);
  }
  await capturer(ana, 'telephone-pret');
  await regie.getByRole('button', { name: 'Lancer la musique' }).click();
  await expect(scene('ecoute')).toBeVisible({ timeout: 10_000 });
  await expect.poll(() => journal(ecran), { timeout: 10_000 }).toContain(`extrait:${id}`);
  // Les 5 premières secondes : on écoute, les buzzers attendent (2026-12-13), et la base refuse.
  await expect(ecran.getByTestId('buzzers-dans')).toBeVisible();
  await expect(ana.getByTestId('buzzer')).toBeDisabled();
  await expect(ana.getByTestId('buzzer')).toHaveAttribute('data-attente', /^[1-5]$/);
  const tot = await ana.evaluate(
    (code) => fetch(`/api/partie/${code}/buzz`, { method: 'POST' }).then((r) => r.status),
    ev.code,
  );
  expect(tot).toBe(409);
  await capturer(ecran, 'ecran-ecoute-attente');
  await capturer(ana, 'telephone-attente');
  await expect(ecran.getByTestId('buzzers-ouverts')).toBeVisible({ timeout: 10_000 });
  await capturer(ecran, 'ecran-ecoute');
  // La réponse n'est pas à l'écran tant que le titre n'est pas révélé.
  await expect(ecran.getByText(titre)).toHaveCount(0);

  const buzzerAna = ana.getByTestId('buzzer');
  await expect(buzzerAna).toBeEnabled({ timeout: 10_000 });
  await capturer(ana, 'telephone-buzzer');
  // Le buzz part quand le doigt se pose, sans attendre qu'il se lève, et une seule fois.
  let envois = 0;
  ana.on('request', (r) => {
    if (r.url().endsWith('/buzz')) envois++;
  });
  const boite = (await buzzerAna.boundingBox())!;
  await ana.mouse.move(boite.x + boite.width / 2, boite.y + boite.height / 2);
  const depart = Date.now();
  await ana.mouse.down();
  await expect(scene('buzz')).toBeVisible({ timeout: 5000 });
  const latence = Date.now() - depart;
  await ana.mouse.up();
  expect(envois).toBe(1);
  test.info().annotations.push({ type: 'latence buzz → écran', description: `${latence} ms` });
  // Celle qui a buzzé répond : son prénom en grand, son équipe dessous.
  await expect(ecran.getByTestId('blind-prenom')).toHaveText('Ana');
  await expect(ecran.getByTestId('blind-equipe')).toContainText(`Équipe ${numeroDe('Ana')}`);
  await expect(ecran.getByTestId('blind-a-vous')).toHaveText('À vous de répondre !');
  await expect(regie.getByTestId('panneau-blind')).toContainText(
    `Ana (Équipe ${numeroDe('Ana')}) a la main`,
  );
  await expect.poll(() => journal(ecran)).toContain('extrait:-');
  await expect(ana.getByTestId('statut-blind')).toHaveText(/À vous/, { timeout: 10_000 });
  await expect(cleo.getByTestId('statut-blind')).toHaveText(/Ana a buzzé pour votre équipe/, {
    timeout: 10_000,
  });
  await expect(bao.getByTestId('statut-blind')).toHaveText(
    new RegExp(`Ana, de l’équipe ${numeroDe('Ana')}, a buzzé`),
    { timeout: 10_000 },
  );
  if (CAPTURES_THEME) {
    // Au thème, l'anneau et le chiffre disent la même chose, à la seconde affichée près.
    const { chiffre, anneau } = await ecran.evaluate(() => {
      const arc = document.querySelector('.tu-fp-anneau__arc')!;
      return {
        chiffre: Number(
          document.querySelector('.tu-fp-anneau [data-testid="chrono"]')!.textContent,
        ),
        anneau: (1 - parseFloat(getComputedStyle(arc).strokeDashoffset)) * 7,
      };
    });
    console.log(`buzz : chiffre ${chiffre}, anneau ${anneau.toFixed(2)} s`);
    expect(anneau).toBeGreaterThan(chiffre - 0.5);
    expect(anneau).toBeLessThan(chiffre + 1.3);
  }
  await capturer(ecran, 'ecran-buzz');
  await capturer(ana, 'telephone-a-vous');
  await capturer(regie, 'regie-buzz');

  // --- Mauvaise réponse : Ana ne buzze plus, ni Cléo, de la même équipe ; la musique attend la
  // régie.
  await regie.getByRole('button', { name: 'Réponse incorrecte' }).click();
  await expect(scene('pause')).toBeVisible({ timeout: 10_000 });
  // Les autres équipes savent qu'elles vont rejouer, avant que la musique reparte.
  await expect(ecran.getByTestId('blind-suite')).toHaveText(
    'Les autres équipes, préparez vos buzzers !',
  );
  await capturer(ecran, 'ecran-pause');
  await regie.getByRole('button', { name: 'Relancer la musique pour les autres équipes' }).click();
  await expect(scene('ecoute')).toBeVisible({ timeout: 10_000 });
  for (const t of [ana, cleo]) {
    await expect(t.getByTestId('statut-blind')).toHaveText(/Plus de buzz/, { timeout: 10_000 });
    await expect(t.getByTestId('buzzer')).toBeDisabled();
  }
  // La base refuse aussi Cléo : c'est l'équipe qui est bloquée, pas seulement Ana.
  const bloquee = await cleo.evaluate(
    (code) => fetch(`/api/partie/${code}/buzz`, { method: 'POST' }).then((r) => r.status),
    ev.code,
  );
  expect(bloquee).toBe(403);
  await capturer(ana, 'telephone-bloque');
  await capturer(ecran, 'ecran-ecoute-bloquee');

  // --- Bao buzze pendant que l'écran relit toute la soirée, lentement (une base chargée). Le buzz
  // s'affiche quand même aussitôt, et cette lecture, partie avant lui, ne l'efface pas en arrivant.
  await expect(bao.getByTestId('buzzer')).toBeEnabled({ timeout: 10_000 });
  await ecran.evaluate(() => {
    const w = window as unknown as { __etapes: string[] };
    w.__etapes = [];
    new MutationObserver(() => {
      const etape = document.querySelector('[data-scene="blind"]')?.getAttribute('data-etape');
      if (etape && w.__etapes.at(-1) !== etape) w.__etapes.push(etape);
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  const departsAvantBao = (await journal(ecran)).filter((s) => s === `extrait:${id}`).length;
  let lentes = 0;
  await ecran.route('**/rest/v1/rpc/etat_ecran', async (route) => {
    const reponse = await route.fetch();
    lentes++;
    await new Promise((fin) => setTimeout(fin, 2500));
    await route.fulfill({ response: reponse });
  });
  const canal = service.channel(`salle:${ev.id}`);
  await canal.httpSend('relire', {});
  await service.removeChannel(canal);
  await expect.poll(() => lentes, { timeout: 5000 }).toBe(1);
  await bao.getByTestId('buzzer').click();
  await expect(scene('buzz')).toBeVisible({ timeout: 2000 });
  // La lecture rapide porte aussi le prénom : il paraît avec l'équipe, sans attendre.
  await expect(ecran.getByTestId('blind-prenom')).toHaveText('Bao', { timeout: 2000 });
  await expect(ecran.getByTestId('blind-equipe')).toContainText(`Équipe ${numeroDe('Bao')}`);
  await expect.poll(async () => (await journal(ecran)).at(-1) !== `extrait:${id}`).toBe(true);
  // La lecture en retard, puis celle que le buzz a demandée, sont passées.
  await expect.poll(() => lentes, { timeout: 8000 }).toBe(2);
  await ecran.waitForTimeout(3000);
  expect(
    await ecran.evaluate(() => (window as unknown as { __etapes: string[] }).__etapes),
  ).toEqual(['buzz']);
  expect((await journal(ecran)).filter((s) => s === `extrait:${id}`)).toHaveLength(departsAvantBao);
  await ecran.unroute('**/rest/v1/rpc/etat_ecran');

  // --- Bonne réponse : +100, et la chanson repart en karaoké.
  await regie
    .getByRole('button', { name: `Titre trouvé · +100 pour Équipe ${numeroDe('Bao')}` })
    .click();
  await expect(scene('karaoke')).toBeVisible({ timeout: 10_000 });
  await expect(ecran.getByTestId('blind-reponse')).toHaveText(titre);
  await expect(ecran.getByTestId('blind-verdict')).toContainText(`Équipe ${numeroDe('Bao')}`);
  // La fête tombe sur l'écran, pas une seconde fois dans l'aperçu de la régie.
  await expect(ecran.getByTestId('celebration')).toBeAttached();
  await expect(regie.locator('.tu-karaoke')).toBeAttached({ timeout: 10_000 });
  await expect(regie.getByTestId('celebration')).toHaveCount(0);
  // La chanson repart : troisième départ de l'extrait (écoute, relance, karaoké).
  await expect
    .poll(async () => (await journal(ecran)).filter((s) => s === `extrait:${id}`).length, {
      timeout: 10_000,
    })
    .toBe(3);

  // Les paroles défilent, et la ligne chantée se remplit.
  const lignes = ecran.getByTestId('karaoke-lignes');
  const rang = async () => Number(await lignes.getAttribute('data-index'));
  const premierRang = await rang();
  await expect.poll(rang, { timeout: 8000 }).toBeGreaterThan(premierRang);
  await expect(ecran.getByTestId('karaoke-ligne')).toContainText('Ligne chantée');
  const avance = () =>
    ecran
      .locator('.tu-karaoke__rempli')
      .first()
      .evaluate((el: HTMLElement) => Number(el.style.getPropertyValue('--tu-karaoke-avance')));
  await expect.poll(avance, { timeout: 3000 }).toBeGreaterThan(0);
  if (CAPTURES_THEME) {
    // La ligne chantée se lit vraiment : son opacité, ancêtres compris, relevée pendant 3 s. Une
    // capture peut tomber pendant son entrée, elle ne prouve rien (2026-11-28).
    const releves: number[] = [];
    for (let i = 0; i < 30; i++) {
      releves.push(
        await ecran.getByTestId('karaoke-ligne').evaluate((ligne) => {
          let opacite = ligne.getBoundingClientRect().width > 1 ? 1 : 0;
          for (let e: Element | null = ligne; e; e = e.parentElement)
            opacite *= Number(getComputedStyle(e).opacity);
          return Math.round(opacite * 100) / 100;
        }),
      );
      await ecran.waitForTimeout(100);
    }
    console.log(`ligne chantée, opacité : ${releves.join(' ')}`);
    // Les lignes du test changent vite, chacune entre en fondu : elle doit devenir pleinement visible.
    // Un relevé toutes les 100 ms tombe parfois juste avant la fin du fondu (0,99 vu le 2026-11-29).
    expect(Math.max(...releves)).toBeGreaterThan(0.95);
  }
  // Fondus terminés : sinon l'image tombe souvent sur l'entrée d'une ligne, encore invisible.
  if (CAPTURES)
    await ecran.screenshot({
      path: `${CAPTURES}/blind-ecran-karaoke.png`,
      animations: 'disabled',
    });

  // Le téléphone voit le verdict, jamais les paroles.
  await expect(bao.getByTestId('statut-blind')).toHaveText(/Bravo Bao/, { timeout: 10_000 });
  await expect(bao.getByText(/Ligne chantée/)).toHaveCount(0);
  await expect(ana.getByText(/Ligne chantée/)).toHaveCount(0);

  // Rechargé, l'écran retombe au même endroit de la chanson, pas au point du buzz.
  const avantRechargement = await rang();
  await ecran.reload();
  await expect(scene('karaoke')).toBeVisible({ timeout: 15_000 });
  await expect.poll(rang, { timeout: 10_000 }).toBeGreaterThanOrEqual(avantRechargement);
  await ecran.getByRole('button', { name: 'Activer le son' }).click();
  await expect.poll(() => journal(ecran), { timeout: 15_000 }).toContain(`extrait:${id}`);
  await expect.poll(() => niveau(ecran), { timeout: 10_000 }).toBeGreaterThan(0.02);

  // « Couper en fondu » : le niveau descend par paliers jusqu'au silence, sans son par-dessus.
  const releve = releverNiveaux(ecran);
  await regie.getByRole('button', { name: 'Couper en fondu' }).click();
  await expect(scene('revele')).toBeVisible({ timeout: 10_000 });
  const niveaux = await releve;
  const plein = Math.max(...niveaux.slice(0, 3));
  expect(plein).toBeGreaterThan(0.02);
  expect(niveaux.filter((n) => n > plein * 0.15 && n < plein * 0.85).length).toBeGreaterThan(3);
  expect(niveaux.at(-1)!).toBeLessThan(0.002);
  await expect(ecran.getByTestId('blind-reponse')).toHaveText(titre);
  await expect(ecran.getByTestId('blind-verdict')).toHaveText(
    `Trouvé par Bao · Équipe ${numeroDe('Bao')} !`,
  );
  await capturer(ecran, 'ecran-revele');
  await expect
    .poll(async () => {
      const { data } = await service
        .from('classement')
        .select('numero, points')
        .eq('evenement_id', ev.id)
        .order('numero');
      return (data as { numero: number; points: number }[]).map((l) => l.points);
    })
    .toEqual(numeroDe('Bao') === 1 ? [100, 0] : [0, 100]);

  // --- Deuxième titre : buzz de secours par la régie, mauvaise réponse ; personne ne trouve.
  await regie.getByRole('button', { name: 'Titre suivant' }).click();
  await expect(scene('pret')).toBeVisible({ timeout: 10_000 });
  await regie.getByRole('button', { name: 'Lancer la musique' }).click();
  await expect(scene('ecoute')).toBeVisible({ timeout: 10_000 });
  await regie.getByRole('button', { name: `Buzz Équipe ${numeroDe('Ana')}` }).click();
  await expect(scene('buzz')).toBeVisible({ timeout: 10_000 });
  // Un buzz de la régie n'a pas de prénom : l'équipe seule, en grand.
  await expect(ecran.getByTestId('blind-prenom')).toHaveCount(0);
  await expect(ecran.getByTestId('blind-equipe')).toContainText(`Équipe ${numeroDe('Ana')}`);
  await expect(cleo.getByTestId('statut-blind')).toHaveText(/Votre équipe a la main/, {
    timeout: 10_000,
  });
  await regie.getByRole('button', { name: 'Réponse incorrecte' }).click();
  await expect(scene('pause')).toBeVisible({ timeout: 10_000 });
  await expect(regie.getByRole('button', { name: 'Révéler le titre' })).toBeVisible();

  // La régie le fait chanter quand même (2026-11-29) : la chanson repart, sans donner un point.
  const points = async () => {
    const { data } = await service
      .from('classement')
      .select('numero, points')
      .eq('evenement_id', ev.id)
      .order('numero');
    return (data as { numero: number; points: number }[]).map((l) => l.points);
  };
  const avantLeChant = await points();
  const extraits = async () => (await journal(ecran)).filter((s) => s === `extrait:${id}`).length;
  const departs = await extraits();
  await regie.getByRole('button', { name: 'Révéler et lancer le karaoké' }).click();
  await expect(scene('karaoke')).toBeVisible({ timeout: 10_000 });
  await expect(ecran.getByTestId('blind-verdict')).toHaveText('Personne ne l’a trouvé !');
  await expect(ecran.getByTestId('karaoke-ligne')).toContainText('Ligne chantée', {
    timeout: 10_000,
  });
  await expect.poll(extraits, { timeout: 10_000 }).toBe(departs + 1);
  await expect.poll(() => niveau(ecran), { timeout: 10_000 }).toBeGreaterThan(0.02);
  // Sans équipe, la ligne se remplit quand même d'une vraie couleur.
  const remplissage = await ecran
    .locator('.tu-karaoke__rempli')
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(remplissage).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  for (const t of telephones) await expect(t.getByText(/Ligne chantée/)).toHaveCount(0);
  if (CAPTURES)
    await ecran.screenshot({
      path: `${CAPTURES}/blind-ecran-karaoke-sans-gagnant.png`,
      animations: 'disabled',
    });
  await capturer(regie, 'regie-karaoke-sans-gagnant');
  await regie.getByRole('button', { name: 'Couper en fondu' }).click();
  await expect(scene('revele')).toBeVisible({ timeout: 10_000 });
  await expect(ecran.getByTestId('blind-verdict')).toHaveText(/Personne/);
  // Déjà révélé, il peut encore se chanter ; un titre trouvé, non (vérifié plus haut : une touche).
  await expect(regie.getByRole('button', { name: 'Lancer le karaoké', exact: true })).toBeVisible();
  expect(await points()).toEqual(avantLeChant);

  // --- Le titre bonus : proposé, jamais imposé, puis joué comme un vrai titre.
  await expect(regie.getByTestId('blind-sans-bonus')).toHaveText('Terminer sans le bonus');
  await capturer(regie, 'regie-bonus-propose');
  await regie.getByRole('button', { name: 'Jouer le titre bonus' }).click();
  await expect(scene('pret')).toBeVisible({ timeout: 10_000 });
  for (const page of [regie.getByTestId('panneau-blind'), ecran.locator('[data-scene="blind"]')])
    await expect(page).toContainText('Titre bonus');
  await expect(bao.getByTestId('blind-joueur')).toContainText('Titre bonus', { timeout: 10_000 });
  await expect(regie.getByTestId('blind-sans-bonus')).toBeVisible();
  await capturer(ecran, 'ecran-bonus');
  await capturer(bao, 'telephone-bonus');
  await regie.getByRole('button', { name: 'Lancer la musique' }).click();
  await expect(scene('ecoute')).toBeVisible({ timeout: 10_000 });
  await expect(regie.getByTestId('blind-sans-bonus')).toHaveCount(0);
  await expect(bao.getByTestId('buzzer')).toBeEnabled({ timeout: 15_000 });
  await bao.getByTestId('buzzer').click();
  await expect(scene('buzz')).toBeVisible({ timeout: 5000 });
  await regie
    .getByRole('button', { name: `Titre trouvé · +100 pour Équipe ${numeroDe('Bao')}` })
    .click();
  await expect(scene('karaoke')).toBeVisible({ timeout: 10_000 });
  await expect
    .poll(points)
    .toEqual(avantLeChant.map((p, i) => (i + 1 === numeroDe('Bao') ? p + 100 : p)));
  await regie.getByRole('button', { name: 'Couper en fondu' }).click();
  await expect(scene('revele')).toBeVisible({ timeout: 10_000 });
  await expect(regie.getByTestId('blind-chanter')).toHaveCount(0);
  await regie.getByRole('button', { name: 'Terminer la manche' }).click();
  await expect(ecran.locator('[data-scene="programme"]')).toBeVisible({ timeout: 10_000 });
});
