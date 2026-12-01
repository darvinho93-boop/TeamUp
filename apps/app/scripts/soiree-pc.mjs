#!/usr/bin/env node
/**
 * Une soirée servie par ce PC, sans internet (2026-11-28, docs/soiree-sur-pc.md) : les téléphones
 * se branchent au wifi de la salle (le routeur), le PC y sert l'app en http.
 *
 *   pnpm soiree:pc --code PS4EPT                 l'adresse du PC sur le routeur (192.168.10.x)
 *   pnpm soiree:pc --code PS4EPT --ip 127.0.0.1  ce PC seul (une répétition sans routeur)
 *   … --reconstruire                             refait la version construite
 *   … --sans-construire                          démarre la dernière version de cette adresse, telle
 *                                                quelle (secours : rien à construire sur place)
 *   … --remplacer                                arrête d'abord l'app déjà là, et son lanceur
 *   … --construire                               prépare la version de cette adresse, sans démarrer
 *                                                (l'app qui tourne continue)
 *
 * Avant de démarrer : la base locale répond et la soirée y est (`descendre-soiree.mjs`).
 *
 * La version est construite pour l'adresse (elle est écrite dans le code envoyé aux navigateurs) et
 * pour le contenu de l'app : un commit de documentation ne refait rien. Deux emplacements se
 * relaient dans `.next-machine` (2026-11-30) : on construit toujours dans l'autre. Une construction
 * ratée laisse donc la version qui marche, et c'est elle qui démarre ; un essai à la maison
 * n'efface pas la version construite pour le routeur. Construire ne demande pas internet.
 *
 * L'app démarre sur le port 3000 de toutes les interfaces, cookie des joueurs en http
 * (`TU_RESEAU_LOCAL=1`), seuls les capitaines en direct pour les soirées qui le demandent
 * (`CAPITAINES_EN_DIRECT`, `soiree-commun.mjs`), et redémarre seule si elle s'arrête. Toutes les 3 minutes, la base est
 * sauvegardée et « ou-en-est-la-soiree.txt » est refait (classement, équipes, jeux) dans
 * « TeamUp sauvegardes », dans le dossier de l'utilisateur ; et sur la clé USB qui porte un dossier
 * « TeamUp secours », s'il y en a une : c'est ce qui reste si le PC lâche. Ctrl+C arrête tout.
 */
import { execFileSync, spawn } from 'node:child_process';
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { connect } from 'node:net';
import { homedir, networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import {
  CAPITAINES_EN_DIRECT,
  CONTENEUR_BASE,
  DOCKER,
  dossierDeLaCle,
  EMPLACEMENTS,
  empreinteDuCode,
  ouEnEstLaSoiree,
  RESEAU_DU_ROUTEUR,
  variablesLocales,
  versionDe,
} from './soiree-commun.mjs';

const APP = fileURLToPath(new URL('..', import.meta.url));
const NEXT = join(APP, 'node_modules', 'next', 'dist', 'bin', 'next');
const PORT = 3000;
/** Son nom, que l'accueil demande de rejoindre avant de scanner. */
const WIFI_DE_LA_SALLE = 'TeamUp';
const SAUVEGARDE_TOUTES_LES_MS = 3 * 60 * 1000;
const SAUVEGARDES_GARDEES = 60;

const { values: options } = parseArgs({
  options: {
    code: { type: 'string' },
    ip: { type: 'string' },
    reconstruire: { type: 'boolean', default: false },
    'sans-construire': { type: 'boolean', default: false },
    remplacer: { type: 'boolean', default: false },
    construire: { type: 'boolean', default: false },
  },
});
const heure = () => new Date().toLocaleTimeString('fr-FR');
const arreter = (message) => {
  console.error(`\n${message}\n`);
  process.exit(1);
};
if (!options.code)
  arreter(
    'Usage : pnpm soiree:pc --code CODE [--ip ADRESSE] [--reconstruire | --sans-construire] [--remplacer]',
  );
const CODE = options.code.toUpperCase();

// L'adresse du PC sur le routeur de la salle.
const adresses = Object.values(networkInterfaces())
  .flat()
  .filter((a) => a && a.family === 'IPv4' && !a.internal)
  .map((a) => a.address);
const ip = options.ip ?? adresses.find((a) => a.startsWith(RESEAU_DU_ROUTEUR));
if (!ip)
  arreter(
    `Le PC n'a pas d'adresse sur le routeur (${RESEAU_DU_ROUTEUR}x) : est-il branché au routeur ?\n` +
      `Adresses vues : ${adresses.join(', ') || 'aucune'}. Pour une répétition sur ce PC seul : --ip 127.0.0.1`,
  );

// ---------------------------------------------------------------- le port, la base et la soirée

/** Quelque chose écoute-t-il déjà sur le port de l'app ? */
const portOccupe = () =>
  new Promise((suite) => {
    const prise = connect({ host: '127.0.0.1', port: PORT });
    const finir = (occupe) => {
      prise.destroy();
      suite(occupe);
    };
    prise.setTimeout(2000, () => finir(false));
    prise.on('connect', () => finir(true));
    prise.on('error', () => finir(false));
  });

/** `exit 0` : sans rien trouver (un port libre), PowerShell finit sinon en erreur. */
const powershell = (script) =>
  execFileSync('powershell.exe', ['-NoProfile', '-Command', `${script}; exit 0`], {
    encoding: 'utf8',
    windowsHide: true,
  }).trim();

/** Les autres lanceurs en marche : chacun relance son app dès qu'elle s'arrête. */
const autresLanceurs = () =>
  powershell(
    `Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'soiree-pc\\.mjs' -and $_.ProcessId -ne ${process.pid} } | ForEach-Object { $_.ProcessId }`,
  )
    .split(/\s+/)
    .filter(Boolean);

/** Arrête l'app laissée sur le port, et elle seule : jamais un autre programme. */
function libererLePort() {
  const fait = powershell(
    `$c = Get-NetTCPConnection -LocalPort ${PORT} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; ` +
      'if ($c) { $p = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)"; ' +
      `if ($p.CommandLine -match 'next' -and $p.CommandLine -match 'start') { Stop-Process -Id $p.ProcessId -Force; 'ok' } else { $p.Name } }`,
  );
  if (fait && fait !== 'ok')
    arreter(`Le port ${PORT} est pris par « ${fait} », qui n'est pas l'app : ferme-le d'abord.`);
}

const lanceurs = autresLanceurs();
const dejaLa = lanceurs.length > 0 || (await portOccupe());
if (dejaLa && !options.construire) {
  if (!options.remplacer)
    arreter(
      ((await portOccupe())
        ? `L'app tourne déjà (port ${PORT}) : ouvre http://localhost:${PORT}/regie.`
        : "L'app est déjà en train de démarrer : attends une à deux minutes.") +
        '\nPour la redémarrer, ferme sa fenêtre, ou relance cette commande avec --remplacer.',
    );
  // Son lanceur d'abord, avec ce qu'il a lancé : sinon il relancerait l'app aussitôt (2026-11-30).
  for (const pid of lanceurs)
    try {
      execFileSync('taskkill', ['/PID', pid, '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // Déjà arrêté.
    }
  libererLePort();
  for (let i = 0; i < 20 && (await portOccupe()); i++)
    await new Promise((suite) => setTimeout(suite, 250));
}

const env = variablesLocales();
const base = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const { data: soiree, error } = await base
  .from('evenements')
  .select('id, code, client_nom')
  .eq('code', CODE)
  .maybeSingle();
if (error)
  arreter(
    `La base locale ne répond pas (${error.message}).\nDocker Desktop est-il démarré ? Puis : pnpm db:start`,
  );
if (!soiree)
  arreter(
    `${CODE} n'est pas sur ce PC : node apps/app/scripts/descendre-soiree.mjs --code ${CODE}`,
  );

// ---------------------------------------------------------------- la version construite

/** Les versions utilisables, la plus récente d'abord. */
const versions = () =>
  EMPLACEMENTS.map((dossier) => ({ dossier, ...versionDe(dossier) }))
    .filter((v) => v.ip)
    .sort((a, b) => b.le - a.le);

/**
 * Où construire : jamais par-dessus la version à garder. C'est la plus récente du routeur (celle
 * du soir), à défaut la plus récente tout court.
 */
function emplacementLibre() {
  const toutes = versions();
  const aGarder = toutes.find((v) => v.ip.startsWith(RESEAU_DU_ROUTEUR)) ?? toutes[0];
  return (
    EMPLACEMENTS.find((dossier) => !toutes.some((v) => v.dossier === dossier)) ??
    EMPLACEMENTS.find((dossier) => dossier !== aGarder?.dossier)
  );
}

/** L'emplacement de l'app qui tourne, noté à son démarrage : on n'y construit jamais. */
const EN_SERVICE = join(APP, '.next-machine', 'en-service.txt');
const enService = () =>
  dejaLa && existsSync(EN_SERVICE) ? readFileSync(EN_SERVICE, 'utf8').trim() : null;

function construire(code) {
  const dossier = emplacementLibre();
  if (dossier === enService())
    arreter("L'app tourne sur cet emplacement : ferme sa fenêtre, puis relance la construction.");
  // Sans sa fiche, un emplacement n'est plus une version : une construction interrompue ne passe
  // donc jamais pour une bonne.
  rmSync(join(APP, dossier), { recursive: true, force: true });
  execFileSync(process.execPath, [NEXT, 'build'], {
    cwd: APP,
    stdio: 'inherit',
    env: {
      ...process.env,
      TU_DIST_DIR: dossier,
      NEXT_TELEMETRY_DISABLED: '1',
      NEXT_PUBLIC_SUPABASE_URL: `http://${ip}:54321`,
      NEXT_PUBLIC_APP_URL: `http://${ip}:${PORT}`,
      // Le Wi-Fi à rejoindre ne s'annonce que sur le routeur de la salle : ailleurs (une
      // répétition à la maison), ce n'est pas le bon.
      NEXT_PUBLIC_WIFI_SALLE: ip.startsWith(RESEAU_DU_ROUTEUR) ? WIFI_DE_LA_SALLE : '',
    },
  });
  writeFileSync(
    join(APP, dossier, 'tu-version.json'),
    JSON.stringify({ ip, code, le: Date.now() }),
  );
  return dossier;
}

function choisirLaVersion() {
  const pourCetteAdresse = versions().filter((v) => v.ip === ip);
  const derniere = pourCetteAdresse[0];
  if (options['sans-construire']) {
    if (!derniere)
      arreter(`Aucune version construite pour ${ip} : relance sans --sans-construire.`);
    return derniere.dossier;
  }
  const code = empreinteDuCode();
  const bonne = pourCetteAdresse.find((v) => v.code === code);
  if (bonne && !options.reconstruire) return bonne.dossier;
  if (!code && derniere && !options.reconstruire) {
    console.warn('Impossible de savoir si le code a changé (git) : la dernière version sert.');
    return derniere.dossier;
  }
  console.log(
    derniere
      ? "Le code a changé depuis la dernière construction : construction de l'app (une à deux minutes)…"
      : `Construction de l'app pour http://${ip}:${PORT} (une à deux minutes)…`,
  );
  try {
    return construire(code);
  } catch {
    // Relu : l'emplacement qu'on vient de vider ne compte plus.
    const secours = versions().find((v) => v.ip === ip);
    if (!secours)
      arreter('La construction a échoué, et aucune version ne reste pour cette adresse.');
    console.warn(
      '\n******************************************************************\n' +
        `  La construction a échoué : l'app démarre sur la version du ${new Date(secours.le).toLocaleString('fr-FR')}.\n` +
        '******************************************************************\n',
    );
    return secours.dossier;
  }
}

const dossier = choisirLaVersion();
if (options.construire) {
  const fiche = versionDe(dossier);
  console.log(
    `\nLa version pour http://${fiche.ip}:${PORT} est prête (${new Date(fiche.le).toLocaleString('fr-FR')}).\n`,
  );
  process.exit(fiche.ip === ip && fiche.code === empreinteDuCode() ? 0 : 1);
}
writeFileSync(EN_SERVICE, dossier);

// ---------------------------------------------------------------- les sauvegardes

const sauvegardes = join(homedir(), 'TeamUp sauvegardes', CODE);
mkdirSync(sauvegardes, { recursive: true });

/** Un cliché cohérent de toute la base, en basse priorité : environ une seconde, 1,5 Mo. */
function sauvegarderLaBase() {
  const maintenant = new Date();
  const deux = (n) => String(n).padStart(2, '0');
  const nom =
    `${CODE}_${maintenant.getFullYear()}-${deux(maintenant.getMonth() + 1)}-${deux(maintenant.getDate())}` +
    `_${deux(maintenant.getHours())}h${deux(maintenant.getMinutes())}.dump`;
  const enCours = join(sauvegardes, 'en-cours.tmp');
  return new Promise((suite) => {
    const sortie = openSync(enCours, 'w');
    const copie = spawn(
      DOCKER,
      // prettier-ignore
      ['exec', CONTENEUR_BASE, 'nice', '-n', '19', 'pg_dump', '-U', 'postgres', '-d', 'postgres', '-Fc'],
      { stdio: ['ignore', sortie, 'ignore'], windowsHide: true },
    );
    const limite = setTimeout(() => copie.kill(), 60_000);
    const finir = (reussie) => {
      clearTimeout(limite);
      closeSync(sortie);
      suite(reussie);
    };
    copie.on('error', () => finir(false));
    copie.on('exit', (code) => finir(code === 0));
  }).then((reussie) => {
    // Une copie coupée ne remplace rien : elle ne prend son nom qu'une fois entière.
    if (!reussie || statSync(enCours).size < 10_000) throw new Error('copie incomplète');
    renameSync(enCours, join(sauvegardes, nom));
    const anciennes = readdirSync(sauvegardes)
      .filter((f) => f.endsWith('.dump'))
      .sort()
      .slice(0, -SAUVEGARDES_GARDEES);
    for (const f of anciennes) rmSync(join(sauvegardes, f), { force: true });
    return nom;
  });
}

/** La même chose sur la clé USB : le point lisible, et la dernière sauvegarde seulement. */
function copierSurLaCle(nom) {
  const cle = dossierDeLaCle();
  if (!cle) return;
  try {
    copyFileSync(join(sauvegardes, 'ou-en-est-la-soiree.txt'), join(cle, `Où en est ${CODE}.txt`));
    copyFileSync(join(sauvegardes, nom), join(cle, `${CODE}-derniere-sauvegarde.dump`));
  } catch {
    // Une clé retirée ou pleine : la sauvegarde du PC, elle, est faite.
  }
}

let sauvegardeEnPanne = false;
async function sauvegarder() {
  try {
    const nom = await sauvegarderLaBase();
    const texte = await ouEnEstLaSoiree(base, soiree.id);
    writeFileSync(join(sauvegardes, 'ou-en-est-la-soiree.txt'), texte);
    copierSurLaCle(nom);
    if (sauvegardeEnPanne) console.log(`[${heure()}] Les sauvegardes remarchent.`);
    sauvegardeEnPanne = false;
  } catch (cause) {
    // Jamais de quoi gêner la soirée : une ligne, une seule fois, et on réessaie plus tard.
    if (!sauvegardeEnPanne)
      console.warn(`[${heure()}] Sauvegarde impossible pour l'instant (${cause.message}).`);
    sauvegardeEnPanne = true;
  }
}

// ---------------------------------------------------------------- l'app, relancée si elle s'arrête

console.log(`
${CODE} (${soiree.client_nom}), servie par ce PC :
  écran  : http://localhost:${PORT}/ecran/${CODE}   (sur ce PC, en plein écran)
  régie  : http://localhost:${PORT}/regie           (ou http://${ip}:${PORT}/regie depuis le wifi)
  invités: http://${ip}:${PORT}/${CODE}             (le QR de l'écran y mène)
  sauvegardes, toutes les 3 minutes : ${sauvegardes}${dossierDeLaCle() ? ` et ${dossierDeLaCle()}` : ''}
  en direct : ${CAPITAINES_EN_DIRECT.includes(CODE) ? 'les téléphones des capitaines (les autres se mettent à jour toutes les 15 à 20 s)' : 'tous les téléphones'}
NE FERME PAS CETTE FENÊTRE. Ctrl+C arrête l'app.
`);

let fini = false;
let app = null;
let rechutes = 0;
function demarrer() {
  const le = Date.now();
  app = spawn(process.execPath, [NEXT, 'start', '-H', '0.0.0.0', '-p', String(PORT)], {
    cwd: APP,
    stdio: 'inherit',
    env: {
      ...process.env,
      TU_DIST_DIR: dossier,
      TU_RESEAU_LOCAL: '1',
      TU_CAPITAINES_EN_DIRECT: CAPITAINES_EN_DIRECT.join(','),
      NEXT_TELEMETRY_DISABLED: '1',
    },
  });
  app.on('exit', (code) => {
    if (fini) process.exit(0);
    // Une app qui retombe aussitôt attend de plus en plus, 10 s au plus : elle revient toujours.
    rechutes = Date.now() - le < 30_000 ? rechutes + 1 : 0;
    const attente = Math.min(1000 * (rechutes + 1), 10_000);
    console.error(
      `\n[${heure()}] L'app s'est arrêtée (code ${code}) : je la relance dans ${attente / 1000} s. ` +
        "L'écran et la régie restent ouverts.\n",
    );
    setTimeout(demarrer, attente);
  });
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP'])
  process.on(signal, () => {
    fini = true;
    app?.kill();
    setTimeout(() => process.exit(0), 3000).unref();
  });
demarrer();
setTimeout(() => void sauvegarder(), 10_000);
setInterval(() => void sauvegarder(), SAUVEGARDE_TOUTES_LES_MS);

// L'ancienne version, construite à la racine de `.next-machine` avant les deux emplacements.
const ancienne = join(APP, '.next-machine', 'tu-adresse.txt');
if (existsSync(ancienne)) {
  for (const nom of readdirSync(join(APP, '.next-machine')))
    if (nom !== 'en-service.txt' && !EMPLACEMENTS.some((e) => e.endsWith(`/${nom}`)))
      rmSync(join(APP, '.next-machine', nom), { recursive: true, force: true });
}
