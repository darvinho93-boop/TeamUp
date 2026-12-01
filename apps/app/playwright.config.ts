import { defineConfig, devices } from '@playwright/test';
import { CODE_CAPITAINES_EN_DIRECT } from './e2e/capitaines-en-direct';

// Port à part : les tests tournent sur un build de production, jamais sur le serveur de dev
// (compilation à la volée, React en mode développement) qui fausserait les mesures de latence.
const PORT = 3100;

/**
 * Parcours critiques de l'app, dans un vrai navigateur, contre la base locale
 * (`pnpm db:start`). Un seul worker : les specs écrivent dans la même base.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  forbidOnly: !!process.env['CI'],
  reporter: process.env['CI'] ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    // `E2E_CHROME=1` : le vrai Chrome et sa carte graphique, comme un soir d'événement. Sur le PC des
    // soirées, sans elle, le processeur dessine les animations et tout ralentit ; et le navigateur
    // de Playwright y fige par moments le réseau 10 s. Des tests y échouaient sans raison (mesuré
    // le 2026-11-29). La CI n'est pas touchée.
    ...(process.env['E2E_CHROME']
      ? {
          channel: 'chrome',
          launchOptions: {
            args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'],
          },
        }
      : {}),
  },
  projects: [{ name: 'mobile', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: `pnpm exec next build && pnpm exec next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/partie/FETE24`,
    reuseExistingServer: !process.env['CI'],
    timeout: 300_000,
    // Une seule soirée de test ne garde en direct que ses capitaines (2026-12-01).
    env: { TU_CAPITAINES_EN_DIRECT: CODE_CAPITAINES_EN_DIRECT },
  },
});
