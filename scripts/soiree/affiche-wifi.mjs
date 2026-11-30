#!/usr/bin/env node
/**
 * L'affiche « connectez-vous au Wi-Fi » d'une soirée sans internet (2026-11-30), en A4, dans les
 * trois langues : un QR code connecte le téléphone, puis l'invité scanne celui du grand écran.
 *
 *   node scripts/soiree/affiche-wifi.mjs --sortie "Affiche Wi-Fi.pdf" [--reseau TeamUp]
 *
 * Le mot de passe du Wi-Fi est demandé ici et ne sert qu'à l'affiche : il n'est gardé nulle part
 * ailleurs, ni envoyé. Le PDF sort de Chrome, qui sait écrire le tamoul.
 */
/* global document -- dans la page ouverte par Chrome, pas dans ce script */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const RACINE = fileURLToPath(new URL('../..', import.meta.url));
const require = createRequire(join(RACINE, 'apps', 'app', 'package.json'));
const QRCode = require('qrcode');
const { chromium } = require('@playwright/test');

const { values: options } = parseArgs({
  options: {
    sortie: { type: 'string', default: 'Affiche Wi-Fi.pdf' },
    reseau: { type: 'string', default: 'TeamUp' },
    'mot-de-passe': { type: 'string' },
  },
});

let motDePasse = options['mot-de-passe'];
if (motDePasse === undefined) {
  const saisie = createInterface({ input: process.stdin, output: process.stdout });
  motDePasse = (
    await saisie.question(`Mot de passe du Wi-Fi « ${options.reseau} » (écrit sous le routeur) : `)
  ).trim();
  saisie.close();
}
if (motDePasse.length < 8) {
  console.error('\nUn mot de passe de Wi-Fi fait au moins 8 caractères : relance et vérifie-le.\n');
  process.exit(1);
}

/** Le format des QR codes Wi-Fi : ces caractères y sont précédés d'une barre oblique inverse. */
const proteger = (texte) => texte.replace(/([\\;,:"])/g, '\\$1');
const qr = await QRCode.toString(
  `WIFI:T:WPA;S:${proteger(options.reseau)};P:${proteger(motDePasse)};;`,
  { type: 'svg', errorCorrectionLevel: 'M', margin: 2 },
);

const e = (texte) =>
  texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const police = (paquet, fichier) =>
  `url(data:font/woff2;base64,${readFileSync(
    join(RACINE, 'packages/ui/node_modules/@fontsource', paquet, 'files', fichier),
  ).toString('base64')}) format('woff2')`;
const calques = ['navy', 'corail', 'sable', 'vert']
  .map(
    (nom) =>
      `<img alt="" src="data:image/png;base64,${readFileSync(
        join(RACINE, 'design/brand/logo/calques', `${nom}.png`),
      ).toString('base64')}">`,
  )
  .join('');

const LANGUES = [
  {
    code: 'fr',
    wifi: 'Connectez-vous au Wi-Fi',
    scan: 'Scannez ce code avec votre appareil photo.',
    normal: '« Pas d’internet » ? C’est normal : restez connecté.',
    ecran: 'Puis scannez le code du grand écran',
    aide: 'Ça ne marche pas ? Coupez vos données mobiles (4G, 5G).',
  },
  {
    code: 'en',
    wifi: 'Join the Wi-Fi',
    scan: 'Scan this code with your camera.',
    normal: '“No internet”? That’s normal: stay connected.',
    ecran: 'Then scan the code on the big screen',
    aide: 'Not working? Turn off mobile data (4G, 5G).',
  },
  {
    code: 'ta',
    wifi: 'Wi-Fi உடன் இணையுங்கள்',
    scan: 'உங்கள் கேமராவால் இந்தக் குறியீட்டை ஸ்கேன் செய்யுங்கள்.',
    normal: '«இணையம் இல்லை» என்று வந்தாலும் பரவாயில்லை: இணைப்பிலேயே இருங்கள்.',
    ecran: 'பிறகு பெரிய திரையில் உள்ள குறியீட்டை ஸ்கேன் செய்யுங்கள்',
    aide: 'வேலை செய்யவில்லையா? மொபைல் டேட்டாவை (4G, 5G) அணையுங்கள்.',
  },
];
const bloc = (rang, cles) =>
  `<section><span class="rang">${rang}</span><div>${LANGUES.map(
    (l, i) =>
      `<div lang="${l.code}" class="${i === 0 ? 'premiere' : 'suivante'}">` +
      cles.map((cle, k) => `<p class="${k === 0 ? 'fort' : ''}">${e(l[cle])}</p>`).join('') +
      '</div>',
  ).join('')}</div></section>`;

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Affiche Wi-Fi</title><style>
@font-face { font-family: Poppins; font-weight: 700; src: ${police('poppins', 'poppins-latin-700-normal.woff2')}; }
@font-face { font-family: Inter; font-weight: 400; src: ${police('inter', 'inter-latin-400-normal.woff2')}; }
@font-face { font-family: Tamoul; font-weight: 400; src: ${police('noto-sans-tamil', 'noto-sans-tamil-tamil-400-normal.woff2')}; unicode-range: U+0B80-0BFF, U+200C-200D; }
@font-face { font-family: Tamoul; font-weight: 700; src: ${police('noto-sans-tamil', 'noto-sans-tamil-tamil-700-normal.woff2')}; unicode-range: U+0B80-0BFF, U+200C-200D; }
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
body { display: flex; flex-direction: column; gap: 7mm; width: 210mm; height: 297mm; margin: 0; padding: 13mm 15mm; background: #f7f3e6; color: #0f2d5b; font: 400 13pt/1.35 Inter, Tamoul, sans-serif; }
p { margin: 0; }
header { display: flex; align-items: center; justify-content: center; gap: 4mm; font: 700 30pt/1 Poppins, sans-serif; }
.logo { position: relative; width: 19mm; height: 19mm; }
.logo img { position: absolute; inset: 0; width: 100%; height: 100%; }
.vert { color: #65c3a6; }
.corail { color: #ff8a7a; }
section { display: flex; gap: 6mm; }
.rang { flex: none; display: grid; place-items: center; width: 16mm; height: 16mm; border-radius: 50%; background: #0f2d5b; color: #fff; font: 700 26pt/1 Poppins, sans-serif; }
.fort { font: 700 17pt/1.25 Poppins, Tamoul, sans-serif; }
.premiere .fort { font-size: 25pt; }
.premiere p:not(.fort) { font-size: 15pt; }
.suivante { margin-top: 2.2mm; }
.code { display: flex; flex: 1; align-items: center; justify-content: center; gap: 10mm; min-height: 0; padding: 5mm; border-radius: 6mm; background: #fff; }
.code svg { width: 76mm; height: 76mm; }
.acces { font-size: 13pt; }
.acces b { display: block; margin-bottom: 4mm; font: 700 21pt/1.2 Poppins, sans-serif; overflow-wrap: anywhere; }
</style></head><body>
<header><span class="logo">${calques}</span><span>Team <span class="vert">Up</span><span class="corail">!</span></span></header>
${bloc(1, ['wifi', 'scan', 'normal'])}
<div class="code">${qr}<div class="acces">Wi-Fi<b>${e(options.reseau)}</b>Mot de passe<b>${e(motDePasse)}</b></div></div>
${bloc(2, ['ecran', 'aide'])}
</body></html>`;

const dossier = mkdtempSync(join(tmpdir(), 'teamup-affiche-'));
const navigateur = await chromium.launch({ channel: 'chrome' });
try {
  const page = await navigateur.newPage();
  const fichier = join(dossier, 'affiche.html');
  writeFileSync(fichier, html);
  await page.goto(pathToFileURL(fichier).href);
  await page.evaluate(() => document.fonts.ready);
  const deborde = await page.evaluate(
    () => document.body.scrollHeight > document.body.clientHeight,
  );
  if (deborde) throw new Error("l'affiche déborde de la page");
  await page.pdf({ path: resolve(options.sortie), preferCSSPageSize: true, printBackground: true });
} finally {
  await navigateur.close();
  // La page porte le mot de passe : elle ne reste pas sur le disque.
  rmSync(dossier, { recursive: true, force: true });
}
console.log(
  `\nAffiche prête : ${resolve(options.sortie)}\nTeste son QR code avec ton téléphone avant de l'imprimer.\n`,
);
