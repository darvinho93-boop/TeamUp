import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const STYLES = join(import.meta.dirname, '../../../packages/ui/src/styles');

// Le 2026-12-04, les dessins des réponses expliquées ont repris le nom `.tu-picto` : le logo a
// perdu sa taille sur l'app et sur la vitrine, jusqu'au 2026-12-14.
it('le pictogramme de la marque a une seule définition', () => {
  const fichiers = readdirSync(STYLES, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.css'))
    .filter((f) => /^\.tu-picto\s*[,{]/m.test(readFileSync(join(STYLES, f), 'utf8')))
    .map((f) => f.replaceAll('\\', '/'));
  expect(fichiers).toEqual(['components/brand.css']);
});

// Sous « mouvement réduit », une transition de 0,01 ms sur toutes les propriétés retardait la
// taille du texte : les mesures de l'écran commun (useAjusterTexte) lisaient l'ancienne taille, et
// les textes trop longs débordaient (2026-12-15).
it('sous mouvement réduit, aucune transition ne dure', () => {
  const reset = readFileSync(join(STYLES, 'reset.css'), 'utf8');
  const bloc = reset.slice(reset.indexOf('prefers-reduced-motion: reduce'));
  expect(bloc).toMatch(/transition-duration:\s*0s\s*!important/);
  expect(bloc).not.toMatch(/transition-duration:\s*0\.\d/);
});
