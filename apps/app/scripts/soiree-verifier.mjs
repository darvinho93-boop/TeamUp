#!/usr/bin/env node
/**
 * Vérifie que ce PC est prêt pour une soirée (2026-11-30). Ne modifie rien, et ne demande pas
 * internet. À lancer la veille, puis sur place, avant d'ouvrir les portes :
 *
 *   pnpm soiree:verifier --code PS4EPT                 sur le routeur de la salle (192.168.10.x)
 *   pnpm soiree:verifier --code PS4EPT --ip 127.0.0.1  sans routeur (à la maison)
 *
 * Trois sortes de lignes : « ok », « À VOIR » (la soirée peut se jouer) et « BLOQUANT » (à régler
 * avant de commencer). Sort en erreur s'il reste un point bloquant.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import {
  CAPITAINES_EN_DIRECT,
  COMPTES_DE_DEMO,
  DOCKER,
  dossierDeLaCle,
  EMPLACEMENTS,
  empreinteDuCode,
  MOT_DE_PASSE_DE_DEMO,
  NOM_SUR_LA_CLE,
  RACINE,
  RESEAU_DU_ROUTEUR,
  variablesLocales,
  versionDe,
} from './soiree-commun.mjs';

const { values: options } = parseArgs({
  options: { code: { type: 'string' }, ip: { type: 'string' } },
});
if (!options.code) {
  console.error('Usage : pnpm soiree:verifier --code CODE [--ip ADRESSE]');
  process.exit(1);
}
const CODE = options.code.toUpperCase();
const PORT = 3000;

const bilan = { ok: 0, voir: [], bloquant: [] };
const titre = (texte) => console.log(`\n${texte}`);
const bon = (texte) => {
  bilan.ok++;
  console.log(`  ok        ${texte}`);
};
const voir = (texte) => {
  bilan.voir.push(texte);
  console.log(`  À VOIR    ${texte}`);
};
const bloquant = (texte) => {
  bilan.bloquant.push(texte);
  console.log(`  BLOQUANT  ${texte}`);
};
/** Une rubrique qui échoue en bloc se signale, et les suivantes se font quand même. */
const rubrique = async (nom, faire) => {
  titre(nom);
  try {
    await faire();
  } catch (cause) {
    bloquant(`${nom.toLowerCase()} : vérification impossible (${cause.message})`);
  }
};

const adresses = Object.values(networkInterfaces())
  .flat()
  .filter((a) => a && a.family === 'IPv4' && !a.internal)
  .map((a) => a.address);
const ip = options.ip ?? adresses.find((a) => a.startsWith(RESEAU_DU_ROUTEUR)) ?? null;

// ---------------------------------------------------------------- le PC

/** Tout ce qui se lit dans Windows, en un seul appel. */
function lireWindows() {
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$os = Get-CimInstance Win32_OperatingSystem
$b = Get-CimInstance Win32_Battery | Select-Object -First 1
function Delai($groupe, $reglage) {
  @(powercfg /qh SCHEME_CURRENT $groupe $reglage | Select-String '0x[0-9a-fA-F]+\\s*$' | Select-Object -Last 2 |
    ForEach-Object { [Convert]::ToInt64(($_.Line.Trim() -split '\\s')[-1], 16) })
}
$regles = (Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy\\FirewallRules').PSObject.Properties |
  Where-Object { $_.Value -is [string] -and $_.Value -match 'Action=Allow' -and $_.Value -match 'Active=TRUE' -and $_.Value -match 'Dir=In' -and $_.Value -match 'Protocol=6\\|' -and $_.Value -match 'node\\.exe|com\\.docker\\.backend|LPort=3000|LPort=54321' } |
  ForEach-Object { $_.Value }
Add-Type -AssemblyName System.Windows.Forms
$ux = Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings'
[pscustomobject]@{
  ramLibre = [math]::Round($os.FreePhysicalMemory / 1MB, 1)
  ram = [math]::Round($os.TotalVisibleMemorySize / 1MB, 1)
  joursAllume = [math]::Round(((Get-Date) - $os.LastBootUpTime).TotalDays, 1)
  disque = [math]::Round((Get-PSDrive C).Free / 1GB, 1)
  secteur = if ($b) { $b.BatteryStatus -ne 1 } else { $true }
  batterie = if ($b) { $b.EstimatedChargeRemaining } else { 100 }
  veille = @(Delai 'SUB_SLEEP' 'STANDBYIDLE')
  ecranEteint = @(Delai 'SUB_VIDEO' 'VIDEOIDLE')
  capot = @(Delai 'SUB_BUTTONS' 'LIDACTION')
  redemarrage = (Test-Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update\\RebootRequired') -or (Test-Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Component Based Servicing\\RebootPending')
  actifDe = $ux.ActiveHoursStart
  actifA = $ux.ActiveHoursEnd
  pauseMaj = "$($ux.PauseUpdatesExpiryTime)"
  ecrans = [System.Windows.Forms.Screen]::AllScreens.Count
  reseaux = @(Get-NetConnectionProfile | ForEach-Object { "$($_.InterfaceAlias)|$($_.NetworkCategory)" })
  regles = @($regles)
  gourmands = @(Get-Process Teams, ms-teams, OneDrive, Spotify, CCleaner64, RiotClientServices, codex, claude, Discord | Select-Object -ExpandProperty ProcessName -Unique)
} | ConvertTo-Json -Depth 4 -Compress`;
  const brut = execFileSync(
    'powershell.exe',
    ['-NoProfile', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
    { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] },
  );
  // PowerShell peut écrire une marque invisible avant le JSON.
  return JSON.parse(brut.slice(brut.indexOf('{')));
}

let windows = null;
await rubrique('LE PC', () => {
  windows = lireWindows();
  const w = windows;
  if (w.secteur) bon(`branché sur secteur (batterie ${w.batterie} %)`);
  else bloquant(`sur batterie (${w.batterie} %) : branche le chargeur`);
  const jamais = (valeurs) => valeurs.length === 2 && valeurs.every((v) => v === 0);
  if (jamais(w.veille)) bon('ne se met jamais en veille');
  else bloquant('peut se mettre en veille : Paramètres > Alimentation > Veille > Jamais');
  if (jamais(w.ecranEteint)) bon("n'éteint jamais l'écran");
  else voir("peut éteindre l'écran : Paramètres > Alimentation > Écran > Jamais");
  if (jamais(w.capot)) bon('reste allumé capot fermé');
  else voir('se met en veille capot fermé : laisse-le ouvert');
  if (w.redemarrage)
    bloquant('Windows attend un redémarrage : redémarre maintenant, pas pendant la soirée');
  else bon("Windows n'attend aucun redémarrage");
  // Windows ne redémarre pas seul pendant les heures actives (18 h au plus).
  const heures = (w.actifA - w.actifDe + 24) % 24;
  const couvre = (h) => (h - w.actifDe + 24) % 24 < heures;
  if (w.pauseMaj && new Date(w.pauseMaj) > new Date())
    bon(
      `mises à jour de Windows en pause jusqu'au ${new Date(w.pauseMaj).toLocaleDateString('fr-FR')}`,
    );
  else if (w.actifDe !== null && [17, 20, 23, 1].every(couvre))
    bon(`Windows ne redémarre pas seul de ${w.actifDe} h à ${w.actifA} h`);
  else
    voir(
      `Windows peut redémarrer seul hors de ${w.actifDe} h - ${w.actifA} h : ` +
        'Paramètres > Windows Update > Suspendre les mises à jour',
    );
  if (w.joursAllume < 1) bon('redémarré il y a moins de 24 h');
  else voir(`allumé depuis ${w.joursAllume} jours : redémarre-le, il sera plus rapide`);
  if (w.ramLibre >= 1.5) bon(`mémoire : ${w.ramLibre} Go libres sur ${w.ram}`);
  else voir(`mémoire : ${w.ramLibre} Go libres seulement, ferme les autres programmes`);
  if (w.disque >= 5) bon(`disque : ${w.disque} Go libres`);
  else if (w.disque >= 2) voir(`disque : ${w.disque} Go libres seulement`);
  else bloquant(`disque presque plein : ${w.disque} Go libres`);
  if (w.ecrans >= 2) bon(`${w.ecrans} écrans : le projecteur est vu`);
  else voir('un seul écran : le projecteur n’est pas branché, ou il recopie celui du PC');
  if (w.gourmands.length) voir(`à fermer pendant la soirée : ${w.gourmands.join(', ')}`);
  else bon('aucun programme gourmand ouvert');
  const cle = dossierDeLaCle();
  if (cle) bon(`clé USB de secours branchée (${cle})`);
  else voir(`pas de clé USB de secours : il lui faut un dossier « ${NOM_SUR_LA_CLE} »`);
});

// ---------------------------------------------------------------- le réseau

await rubrique('LE RÉSEAU', () => {
  if (!ip) {
    bloquant(
      `pas d'adresse sur le routeur (${RESEAU_DU_ROUTEUR}x) : branche le câble. ` +
        `Adresses vues : ${adresses.join(', ') || 'aucune'}`,
    );
    return;
  }
  if (ip !== '127.0.0.1' && !adresses.includes(ip))
    bloquant(`${ip} n'est pas une adresse de ce PC`);
  else bon(`adresse du PC : ${ip}`);
  if (ip === '127.0.0.1') return;
  // Les règles d'entrée valent pour un type de réseau : celui que Windows a donné au routeur.
  const interfaceDe = Object.entries(networkInterfaces()).find(([, liste]) =>
    liste?.some((a) => a.address === ip),
  )?.[0];
  const categorie =
    windows?.reseaux.find((r) => r.startsWith(`${interfaceDe}|`))?.split('|')[1] ?? 'Public';
  const couvre = (programme, port) =>
    (windows?.regles ?? []).some((r) => {
      const profils = [...r.matchAll(/Profile=([^|]+)/g)].map((m) => m[1]);
      return (
        (r.toLowerCase().includes(programme) || r.includes(`LPort=${port}`)) &&
        (profils.length === 0 || profils.includes(categorie))
      );
    });
  const fermes = [
    ['node.exe', PORT, "l'app"],
    ['com.docker.backend', 54321, 'la base'],
  ].filter(([programme, port]) => !couvre(programme, port));
  if (fermes.length === 0)
    bon(`le pare-feu laisse entrer les téléphones (réseau « ${categorie} »)`);
  else
    bloquant(
      `le pare-feu bloque ${fermes.map(([, , quoi]) => quoi).join(' et ')} sur ce réseau ` +
        `(« ${categorie} ») : lance « Ouvrir le pare-feu », ou docs/soiree-sur-pc.md`,
    );
});

// ---------------------------------------------------------------- la base et ses services

const env = variablesLocales();
const base = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const lire = async (requete, quoi) => {
  const { data, error } = await requete;
  if (error) throw new Error(`${quoi} : ${error.message}`);
  return data;
};
const migrations = readdirSync(join(RACINE, 'supabase', 'migrations'))
  .filter((f) => f.endsWith('.sql'))
  .map((f) => f.split('_')[0])
  .sort();

await rubrique('LA BASE', async () => {
  const etats = execFileSync(
    DOCKER,
    ['ps', '--filter', 'name=supabase_', '--format', '{{.Names}}|{{.Status}}'],
    { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] },
  );
  const enMarche = new Set(
    etats
      .split(/\r?\n/)
      .filter((l) => l.includes('|Up') && !l.includes('unhealthy'))
      .map((l) => l.split('|')[0]),
  );
  const absents = ['db', 'kong', 'auth', 'rest', 'realtime', 'storage'].filter(
    (s) => !enMarche.has(`supabase_${s}_teamup`),
  );
  if (absents.length) bloquant(`services arrêtés : ${absents.join(', ')} (pnpm db:start)`);
  else bon('les 6 services tournent');
  const appliquees = execFileSync(
    DOCKER,
    // prettier-ignore
    ['exec', 'supabase_db_teamup', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c',
      'select version from supabase_migrations.schema_migrations order by version'],
    { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] },
  )
    .split(/\r?\n/)
    .filter(Boolean);
  const manquantes = migrations.filter((m) => !appliquees.includes(m));
  if (manquantes.length)
    bloquant(`migrations à appliquer : ${manquantes.join(', ')} (pnpm exec supabase migration up)`);
  else bon(`la base est à jour (${migrations.length} migrations)`);
  // Après une veille, l'horloge de la base peut rester en retard sur celle du PC.
  const avant = Date.now();
  const heureDeLaBase = Number(
    execFileSync(
      DOCKER,
      // prettier-ignore
      ['exec', 'supabase_db_teamup', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c',
        'select floor(extract(epoch from clock_timestamp()) * 1000)'],
      { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] },
    ),
  );
  const ecart = heureDeLaBase - (avant + Date.now()) / 2;
  if (Math.abs(ecart) < 5000) bon(`même heure que le PC (${(ecart / 1000).toFixed(1)} s d'écart)`);
  else if (Math.abs(ecart) < 60_000)
    voir(`son heure a ${(ecart / 1000).toFixed(0)} s d'écart avec le PC`);
  else
    bloquant(
      `son heure a ${(ecart / 60_000).toFixed(0)} min d'écart avec le PC : redémarre Docker`,
    );

  // Les comptes de démo : leur mot de passe est public, la régie s'ouvre depuis le wifi des invités.
  const ouverts = [];
  for (const email of COMPTES_DE_DEMO) {
    const essai = createClient(env.SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await essai.auth.signInWithPassword({ email, password: MOT_DE_PASSE_DE_DEMO });
    if (data?.session) {
      ouverts.push(email);
      await essai.auth.signOut({ scope: 'local' });
    }
  }
  if (ouverts.length)
    voir(
      'les comptes de démo sont ouverts (mot de passe public) : lance « Mot de passe de la régie »',
    );
  else bon('les comptes de démo sont fermés');
});

// ---------------------------------------------------------------- la soirée

const JEUX_PAR_EQUIPE = { list2: 'Points communs', mime2: 'Mime', cinemime: 'Ciné-mime' };
let soiree = null;

await rubrique(`LA SOIRÉE ${CODE}`, async () => {
  soiree = await lire(
    base.from('evenements').select('*').eq('code', CODE).maybeSingle(),
    'lecture de la soirée',
  );
  if (!soiree) {
    bloquant(`${CODE} n'est pas sur ce PC : pnpm soiree:descendre --code ${CODE}`);
    return;
  }
  const langues = soiree.langues;
  bon(
    `${soiree.client_nom}, le ${new Date(soiree.date_evenement).toLocaleDateString('fr-FR')}, en ${langues.join(', ')}`,
  );
  if (soiree.statut === 'termine') bloquant('elle est clôturée : rouvre-la dans Scores');
  if (soiree.code_expire_le && new Date(soiree.code_expire_le) < new Date())
    bloquant("son code a expiré : les invités ne pourront pas s'inscrire");
  const [joueurs, scores] = await Promise.all([
    lire(base.from('joueurs').select('id').eq('evenement_id', soiree.id), 'joueurs'),
    lire(base.from('scores').select('id').eq('evenement_id', soiree.id), 'points'),
  ]);
  const manches = await lire(
    base
      .from('manches')
      .select('id, jeu, ordre, statut, options, fond, passages(id, ordre, contenu_id, statut)')
      .eq('evenement_id', soiree.id)
      .order('ordre'),
    'programme',
  );
  const joues = manches.filter((m) => m.statut !== 'a_venir');
  if (!joueurs.length && !scores.length && !joues.length)
    bon('neuve : ni joueur, ni point, ni jeu commencé');
  else
    voir(
      `déjà commencée : ${joueurs.length} joueur(s), ${scores.length} ligne(s) de points, ${joues.length} jeu(x) commencé(s)`,
    );
  if (manches.length === 0) bloquant('aucun jeu au programme');
  // Avant la première inscription, l'écran doit s'ouvrir sur l'ouverture : elle ne se joue qu'au
  // passage vers « Accueil » vu par l'écran (une copie reprend la scène de l'original).
  const { scene } = await lire(
    base.from('pilotage').select('scene').eq('evenement_id', soiree.id).single(),
    'pilotage',
  );
  if (!joueurs.length && scene === 'ouverture') bon("l'écran s'ouvre sur l'ouverture");
  else if (!joueurs.length)
    voir(
      `l'écran s'ouvrira sur « ${scene} », sans l'ouverture : ` +
        "touche « Ouverture » dans la régie AVANT d'ouvrir l'écran",
    );

  // Chaque contenu cité, complet dans toutes les langues de la soirée.
  const cites = new Map();
  for (const m of manches) {
    const reserve = JEUX_PAR_EQUIPE[m.jeu] ? (m.options?.reserve ?? []) : [];
    for (const id of reserve) cites.set(id, m.jeu);
    for (const p of m.passages) if (p.contenu_id) cites.set(p.contenu_id, m.jeu);
    if (JEUX_PAR_EQUIPE[m.jeu] && !m.passages.length && reserve.length < soiree.equipes_prevues)
      bloquant(
        `${JEUX_PAR_EQUIPE[m.jeu]} : ${reserve.length} contenus pour ${soiree.equipes_prevues} équipes`,
      );
    if (['enchere2', 'qcm2', 'photo2'].includes(m.jeu) && m.passages.some((p) => !p.contenu_id))
      bloquant(`${m.jeu} : un passage n'a pas de contenu`);
  }
  const ids = [...cites.keys()];
  const [contenus, publics, secrets] = await Promise.all([
    lire(
      base.from('contenus').select('id, jeu, extrait, extrait_duree_ms').in('id', ids),
      'contenus',
    ),
    lire(
      base.from('contenus_traductions').select('contenu_id, langue').in('contenu_id', ids),
      'textes',
    ),
    lire(
      base.from('contenus_secrets').select('contenu_id, langue').in('contenu_id', ids),
      'réponses',
    ),
  ]);
  const complet = (lignes, id) =>
    langues.every((l) => lignes.some((x) => x.contenu_id === id && x.langue === l));
  const incomplets = ids.filter(
    (id) => !contenus.some((c) => c.id === id) || !complet(publics, id) || !complet(secrets, id),
  );
  if (incomplets.length)
    bloquant(
      `${incomplets.length} contenu(s) incomplet(s) dans une des langues (${incomplets.map((id) => cites.get(id)).join(', ')})`,
    );
  else bon(`${manches.length} jeux, ${ids.length} contenus complets en ${langues.join(', ')}`);

  // Les fichiers : présents, et de la taille notée au dépôt.
  const fichiers = [];
  for (const c of contenus) if (c.extrait) fichiers.push(['extraits', c.extrait, null]);
  for (const m of manches) if (m.fond) fichiers.push(['fonds', m.fond, null]);
  if (soiree.logo_partenaire) fichiers.push(['logos', soiree.logo_partenaire, null]);

  const blind = manches.filter((m) => m.jeu === 'blind');
  for (const m of blind) {
    const titres = m.options?.titres ?? [];
    const demandees = titres.map((x) => x?.musique).filter(Boolean);
    if (demandees.length !== m.passages.length || !demandees.length)
      bloquant(`Blind test : ${demandees.length} chanson(s) pour ${m.passages.length} titre(s)`);
    const musiques = await lire(
      base.from('musiques').select('id, titre, chemin, taille, actif, paroles').in('id', demandees),
      'chansons',
    );
    for (const id of demandees) {
      const musique = musiques.find((x) => x.id === id);
      if (!musique) bloquant('Blind test : une chanson du programme manque');
      else if (!musique.actif) bloquant(`Blind test : « ${musique.titre} » est désactivée`);
      else fichiers.push(['musiques', musique.chemin, musique.taille]);
    }
    const sansParoles = musiques.filter((x) => !(x.paroles ?? []).length).map((x) => x.titre);
    if (sansParoles.length) voir(`sans paroles : ${sansParoles.join(', ')}`);
    else
      bon(
        `Blind test : ${demandees.length} chansons, toutes avec leurs paroles${m.options?.bonus ? ', la dernière en bonus' : ''}`,
      );
  }
  for (const m of manches.filter((x) => x.jeu === 'cinemime')) {
    const sansVideo = (m.options?.reserve ?? []).filter(
      (id) => !contenus.find((c) => c.id === id)?.extrait,
    );
    if (sansVideo.length) bloquant(`Ciné-mime : ${sansVideo.length} film(s) sans vidéo`);
    else
      bon(
        `Ciné-mime : ${(m.options?.reserve ?? []).length} films, ${(m.options?.chrono_s ?? 150) / 60} min par équipe`,
      );
  }

  const themes = await lire(
    base.from('themes_soiree').select('fichiers, reglages').eq('evenement_id', soiree.id),
    'thème',
  );
  if (themes.length) {
    for (const chemin of new Set(Object.values(themes[0].fichiers ?? {})))
      if (typeof chemin === 'string') fichiers.push(['themes', chemin, null]);
    bon(
      `thème : ${Object.keys(themes[0].fichiers ?? {}).length} fichiers` +
        (themes[0].reglages?.annonce
          ? `, annonce « ${themes[0].reglages.annonce.cote} » « ${themes[0].reglages.annonce.dessous} »`
          : ', SANS annonce'),
    );
  } else voir('sans thème : l’écran Team Up! habituel');

  // Chaque fichier est téléchargé en entier : un fichier présent mais illisible se voit ici.
  let octets = 0;
  const illisibles = [];
  for (const [bucket, chemin, taille] of fichiers) {
    const { data, error } = await base.storage.from(bucket).download(chemin);
    const poids = data ? (await data.arrayBuffer()).byteLength : 0;
    octets += poids;
    if (error || !poids || (taille && taille !== poids)) illisibles.push(`${bucket}/${chemin}`);
  }
  if (illisibles.length) bloquant(`fichiers illisibles : ${illisibles.join(', ')}`);
  else bon(`${fichiers.length} fichiers relus en entier (${(octets / 1048576).toFixed(0)} Mo)`);
});

// ---------------------------------------------------------------- la version de l'app

let construite = false;
await rubrique("L'APP", async () => {
  if (!ip) {
    voir("version non vérifiée : elle dépend de l'adresse du PC sur le routeur");
    return;
  }
  const code = empreinteDuCode();
  const pour = EMPLACEMENTS.map((d) => versionDe(d)).filter((v) => v.ip === ip);
  construite = pour.some((v) => v.code === code);
  if (construite) bon(`construite pour ${ip}, avec le code actuel`);
  else if (pour.length)
    voir(
      `le code a changé depuis la construction pour ${ip} : elle se refera au démarrage (1 à 2 min)`,
    );
  else
    voir(`pas encore construite pour ${ip} : elle le sera au démarrage (1 à 2 min, sans internet)`);
});

/** Répond-on à cette adresse ? Le code HTTP, ou `null`. */
const reponse = async (url, entetes = {}) => {
  try {
    const r = await fetch(url, {
      headers: entetes,
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    });
    return r.status;
  } catch {
    return null;
  }
};

await rubrique('EN MARCHE, PAR L’ADRESSE DES TÉLÉPHONES', async () => {
  if (!ip) return;
  const app = await reponse(`http://${ip}:${PORT}/${CODE}`);
  if (app === null) {
    voir("l'app ne tourne pas encore : relance cette vérification une fois démarrée");
    return;
  }
  if (app === 200) bon(`la page des invités répond (http://${ip}:${PORT}/${CODE})`);
  else bloquant(`la page des invités répond ${app}`);
  // Sans ce mode, les 100 téléphones suivraient tous en direct : trop pour ce PC (2026-12-01).
  if (CAPITAINES_EN_DIRECT.includes(CODE)) {
    const publique = await fetch(`http://${ip}:${PORT}/api/partie/${CODE}`, {
      signal: AbortSignal.timeout(10_000),
    })
      .then((r) => r.json())
      .catch(() => null);
    if (publique?.capitaines_en_direct === true)
      bon('seuls les téléphones des capitaines sont en direct');
    else
      bloquant(
        "tous les téléphones sont en direct, au lieu des seuls capitaines : ferme la fenêtre de l'app, puis relance le démarrage",
      );
  }
  const regie = await reponse(`http://localhost:${PORT}/regie/connexion`);
  if (regie === 200) bon('la régie répond');
  else bloquant(`la régie répond ${regie ?? 'rien'}`);
  const cleAnon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const connexion = await reponse(`http://${ip}:54321/auth/v1/health`, { apikey: cleAnon });
  if (connexion === 200) bon('la connexion des comptes répond');
  else bloquant(`la connexion des comptes répond ${connexion ?? 'rien'}`);

  // Le temps réel, de bout en bout : un signal sans données part et revient.
  const client = createClient(`http://${ip}:54321`, cleAnon, { auth: { persistSession: false } });
  const aller = await new Promise((suite) => {
    const limite = setTimeout(() => suite(null), 10_000);
    const canal = client.channel(`verification:${process.pid}`, {
      config: { broadcast: { self: true, ack: false } },
    });
    let depart = 0;
    canal
      .on('broadcast', { event: 'essai' }, () => {
        clearTimeout(limite);
        suite(performance.now() - depart);
      })
      .subscribe((etat) => {
        if (etat !== 'SUBSCRIBED') return;
        depart = performance.now();
        void canal.send({ type: 'broadcast', event: 'essai', payload: {} });
      });
  });
  await client.removeAllChannels();
  if (aller === null)
    voir('le temps réel ne répond pas : les écrans suivront avec 4 à 20 s de retard');
  else bon(`le temps réel répond en ${aller.toFixed(0)} ms`);
});

// ---------------------------------------------------------------- le verdict

const lignes = (liste) => liste.map((t, i) => `  ${i + 1}. ${t}`).join('\n');
console.log('\n------------------------------------------------------------');
if (bilan.bloquant.length) {
  console.log(
    `PAS PRÊT : ${bilan.bloquant.length} point(s) à régler avant de commencer\n${lignes(bilan.bloquant)}`,
  );
} else if (construite || bilan.voir.length === 0 || !ip) {
  console.log(`PRÊT : ${bilan.ok} contrôles réussis, aucun point bloquant`);
} else
  console.log(
    `PRÊT, une fois l'app démarrée : ${bilan.ok} contrôles réussis, aucun point bloquant`,
  );
if (bilan.voir.length) console.log(`\nÀ voir si tu as le temps :\n${lignes(bilan.voir)}`);
console.log('------------------------------------------------------------\n');
process.exit(bilan.bloquant.length || !existsSync(RACINE) ? 1 : 0);
