import { expect, type Page } from '@playwright/test';

/**
 * Ouvre un outil replié du pilotage (lot B, 2026-12-15) : bruitages, messages, avis ou scènes
 * libres. Le navigateur retient l'ouverture : un repli ouvert le reste aux rechargements suivants
 * du même contexte. On attend que l'ouverture retenue soit posée (`data-pret`), sinon un appui
 * sur le titre pourrait refermer ce qu'elle vient d'ouvrir.
 */
export async function ouvrirRepli(page: Page, nom: 'sons' | 'messages' | 'avis' | 'scenes') {
  const repli = page.getByTestId(`repli-${nom}`);
  await expect(repli).toHaveAttribute('data-pret', '', { timeout: 15_000 });
  if ((await repli.getAttribute('open')) === null) await repli.locator(':scope > summary').click();
  await expect(repli).toHaveAttribute('open', '');
}
