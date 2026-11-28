#!/usr/bin/env node
/**
 * Les musiques d'une soirée (2026-11-28) : des morceaux générés par ElevenLabs Music à partir
 * d'une description, pour chaque instant du jeu (un fond, un jingle, un verdict). Elles se
 * choisissent à l'oreille, prise par prise, avant d'être posées sur le thème de la soirée
 * (`theme-soiree.mjs`) ou dans l'app.
 *
 *   node scripts/musiques-elevenlabs.mjs --demandes <fichier.json> --sortie <dossier>
 *        [--seulement nom,nom] [--prise a,b]
 *
 * Le fichier de demandes : { "palette": "…", "demandes": { "<nom>": { "texte": "…", "duree_s": 120 } } }.
 * La palette (orchestre, tonalité, tempo) précède chaque texte : tous les morceaux d'une soirée
 * sonnent de la même famille. Les demandes d'une soirée de clients restent hors du dépôt, avec
 * leurs fichiers.
 *
 * Chaque prise s'écrit `<sortie>/<nom>-<prise>.mp3` ; une prise déjà là n'est jamais redemandée
 * (chaque génération coûte des crédits : environ 1 650 pour 2 min, mesuré le 2026-11-28).
 * La clé se lit dans ELEVENLABS_API_KEY ou dans le `.env` de la racine ; elle n'est jamais
 * affichée.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ici = path.dirname(fileURLToPath(import.meta.url));

const { values: options } = parseArgs({
  options: {
    demandes: { type: 'string' },
    sortie: { type: 'string' },
    seulement: { type: 'string' },
    prise: { type: 'string', default: 'a' },
  },
});
const arreter = (message) => {
  console.error(`\n${message}\n`);
  process.exit(1);
};
if (!options.demandes || !options.sortie)
  arreter(
    'Usage : node scripts/musiques-elevenlabs.mjs --demandes <fichier.json> --sortie <dossier> [--seulement a,b] [--prise a,b]',
  );

function cle() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY;
  const env = path.join(ici, '..', '..', '..', '.env');
  const trouvee = existsSync(env) && readFileSync(env, 'utf8').match(/^ELEVENLABS_API_KEY=(.+)$/m);
  if (!trouvee) arreter('ELEVENLABS_API_KEY introuvable (environnement ou .env de la racine).');
  return trouvee[1].trim();
}

const { palette = '', demandes } = JSON.parse(readFileSync(options.demandes, 'utf8'));
if (!demandes || typeof demandes !== 'object')
  arreter('Le fichier ne contient pas de « demandes ».');
const noms = options.seulement ? options.seulement.split(',') : Object.keys(demandes);
const inconnus = noms.filter((nom) => !demandes[nom]);
if (inconnus.length) arreter(`Demandes inconnues : ${inconnus.join(', ')}`);
const prises = options.prise.split(',');
mkdirSync(options.sortie, { recursive: true });

/** ElevenLabs saturé (429) : on réessaie après 15 s, puis 30, puis 60 (vu le 2026-11-28). */
const ATTENTES_S = [15, 30, 60];

/** Une prise : la description de la palette, puis celle du morceau. */
async function generer(nom, demande, essai = 0) {
  const reponse = await fetch('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128', {
    method: 'POST',
    headers: { 'xi-api-key': cle(), 'content-type': 'application/json' },
    body: JSON.stringify({
      prompt: `${palette} ${demande.texte}`.trim(),
      music_length_ms: Math.round(demande.duree_s * 1000),
      model_id: 'music_v1',
      force_instrumental: true,
    }),
  });
  if (reponse.status === 429 && essai < ATTENTES_S.length) {
    console.log(`${nom} : ElevenLabs saturé, nouvel essai dans ${ATTENTES_S[essai]} s`);
    await new Promise((fin) => setTimeout(fin, ATTENTES_S[essai] * 1000));
    return generer(nom, demande, essai + 1);
  }
  if (!reponse.ok) {
    const detail = (await reponse.text()).slice(0, 400);
    throw new Error(`ElevenLabs a refusé « ${nom} » : ${reponse.status} ${detail}`);
  }
  return Buffer.from(await reponse.arrayBuffer());
}

for (const nom of noms) {
  for (const prise of prises) {
    const fichier = path.join(options.sortie, `${nom}-${prise}.mp3`);
    if (existsSync(fichier)) {
      console.log(`${nom}-${prise} : déjà là`);
      continue;
    }
    writeFileSync(fichier, await generer(nom, demandes[nom]));
    console.log(`${nom}-${prise} : ${(statSync(fichier).size / 1e6).toFixed(1)} Mo → ${fichier}`);
  }
}
