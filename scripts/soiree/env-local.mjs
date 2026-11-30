#!/usr/bin/env node
/**
 * Écrit `apps/app/.env.local` pour la base de ce PC (2026-11-30). Git ignore ce fichier : un second
 * PC ne l'a donc pas après un `git clone` (docs/soiree-sur-pc.md, « Sur un second PC »).
 *
 *   pnpm db:start, puis : node scripts/soiree/env-local.mjs
 *
 * Les valeurs viennent de la CLI Supabase, **sans leurs guillemets** : les scripts de la soirée lisent
 * ce fichier tel quel. Ne remplace jamais un fichier déjà là, et n'affiche aucune clé.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../..', import.meta.url));
const FICHIER = fileURLToPath(new URL('../../apps/app/.env.local', import.meta.url));
const arreter = (message) => {
  console.error(`\n${message}\n`);
  process.exit(1);
};
if (existsSync(FICHIER)) arreter('apps/app/.env.local existe déjà : rien n’est modifié.');

let sortie = '';
try {
  sortie = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'env'], {
    cwd: RACINE,
    encoding: 'utf8',
    shell: true,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
} catch {
  arreter('La base ne répond pas : démarre Docker Desktop, puis lance `pnpm db:start`.');
}
const valeurs = Object.fromEntries(
  sortie
    .split(/\r?\n/)
    .map((ligne) => ligne.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map(([, nom, valeur]) => [nom, valeur]),
);
const { API_URL: url, ANON_KEY: anon, SERVICE_ROLE_KEY: service } = valeurs;
if (!/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url ?? '') || !anon || !service)
  arreter('La CLI Supabase n’a pas donné les clés de la base de ce PC : lance `pnpm db:start`.');

writeFileSync(
  FICHIER,
  [
    `SUPABASE_URL=${url}`,
    `SUPABASE_SERVICE_ROLE_KEY=${service}`,
    `NEXT_PUBLIC_SUPABASE_URL=${url}`,
    `NEXT_PUBLIC_SUPABASE_ANON_KEY=${anon}`,
    '',
  ].join('\n'),
  { flag: 'wx' },
);
console.log('\napps/app/.env.local est prêt, pour la base de ce PC.\n');
