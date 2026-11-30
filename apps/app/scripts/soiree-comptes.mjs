#!/usr/bin/env node
/**
 * Les comptes de la régie sur la base de ce PC (2026-11-30). Jamais ceux d'en ligne.
 *
 *   node apps/app/scripts/soiree-comptes.mjs --code PS4EPT
 *     un nouveau mot de passe pour l'animateur de la soirée (oublié, ou jamais noté), donné une
 *     fois ; et les comptes de démo fermés : leur mot de passe est dans le dépôt, qui est public,
 *     et la régie s'ouvre depuis le wifi des invités.
 *   node apps/app/scripts/soiree-comptes.mjs --ouvrir-demo
 *     après la soirée, rend leur mot de passe aux comptes de démo (les tests s'en servent).
 *
 * Changer un mot de passe ferme toutes les connexions de ce compte : une régie ou un écran déjà
 * ouverts marchent encore un moment, puis se déconnectent dans l'heure, peut-être en plein jeu
 * (mesuré le 2026-11-30). À faire avant de les ouvrir ; sinon, s'y reconnecter tout de suite.
 */
import { randomInt } from 'node:crypto';
import { parseArgs } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { COMPTES_DE_DEMO, MOT_DE_PASSE_DE_DEMO, variablesLocales } from './soiree-commun.mjs';

const { values: options } = parseArgs({
  options: { code: { type: 'string' }, 'ouvrir-demo': { type: 'boolean', default: false } },
});
const arreter = (message) => {
  console.error(`\n${message}\n`);
  process.exit(1);
};
if (!options.code === !options['ouvrir-demo'])
  arreter('Usage : node apps/app/scripts/soiree-comptes.mjs --code CODE | --ouvrir-demo');

const env = variablesLocales();
if (!/^http:\/\/(127\.0\.0\.1|localhost):54321\/?$/.test(env.SUPABASE_URL ?? ''))
  arreter('apps/app/.env.local ne vise pas la base de ce PC : rien n’est modifié.');
const base = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const ok = ({ data, error }, quoi) => {
  if (error) arreter(`${quoi} : ${error.message}`);
  return data;
};

/** Sans caractère qui se confond (0 et O, 1 et l) : il se tape dans une salle sombre. */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const tirer = (longueur) =>
  Array.from({ length: longueur }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

const { users } = ok(await base.auth.admin.listUsers({ perPage: 1000 }), 'lecture des comptes');
const demo = users.filter((u) => COMPTES_DE_DEMO.includes(u.email));

if (options['ouvrir-demo']) {
  for (const u of demo)
    ok(
      await base.auth.admin.updateUserById(u.id, { password: MOT_DE_PASSE_DE_DEMO }),
      `compte ${u.email}`,
    );
  console.log(`\n${demo.length} comptes de démo rouverts.\n`);
  process.exit(0);
}

const code = options.code.toUpperCase();
const soiree = ok(
  await base.from('evenements').select('animateur_id').eq('code', code).maybeSingle(),
  'lecture de la soirée',
);
if (!soiree) arreter(`${code} n'est pas sur ce PC.`);
const animateur = users.find((u) => u.id === soiree.animateur_id);
if (!animateur) arreter("Le compte de l'animateur n'est pas sur ce PC.");
if (COMPTES_DE_DEMO.includes(animateur.email))
  arreter(`${code} est une soirée d'essai, animée par un compte de démo : rien n'est modifié.`);

const motDePasse = `${tirer(4)}-${tirer(4)}-${tirer(4)}`;
ok(
  await base.auth.admin.updateUserById(animateur.id, { password: motDePasse }),
  'nouveau mot de passe',
);
for (const u of demo)
  ok(await base.auth.admin.updateUserById(u.id, { password: tirer(24) }), `compte ${u.email}`);

console.log(`
Régie de ${code}, sur ce PC seulement :
  e-mail        ${animateur.email}
  mot de passe  ${motDePasse}

NOTE-LE MAINTENANT : il ne s'affichera plus. ${demo.length} comptes de démo sont fermés.

LA RÉGIE OU L'ÉCRAN SONT DÉJÀ OUVERTS ? Ils se déconnecteraient seuls dans l'heure.
Fais-le tout de suite : régie > Menu > Se déconnecter, reconnecte-toi avec ce mot de passe,
puis sur l'écran : F5, F11 et « Activer le son ».
Après la soirée : node apps/app/scripts/soiree-comptes.mjs --ouvrir-demo
`);
