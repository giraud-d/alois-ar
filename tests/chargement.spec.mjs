// Démarrage : écran de chargement pendant le téléchargement de targets.mind,
// et message clair si ce téléchargement échoue (au lieu d'un blocage).
import { test, expect } from '@playwright/test';
import { espionner, fausseCamera, relayerConsole } from './camera.mjs';

test.use(fausseCamera('un-printemps-sans-nom'));

test('targets.mind injoignable : message de connexion, pas de blocage', async ({ page }) => {
  relayerConsole(page);
  await espionner(page);
  await page.route('**/assets/targets.mind', (route) => route.abort('internetdisconnected'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Commencer' }).click();

  await expect(page.locator('body')).toHaveAttribute('data-state', 'erreur');
  await expect(page.getByText('Vérifie ta connexion à Internet')).toBeVisible();
  expect(await page.evaluate(() => window.__test.etats)).toEqual(['accueil', 'demarrage', 'erreur']);
});

test('targets.mind lent : écran de chargement avec progression, puis détection', async ({ page }) => {
  relayerConsole(page);
  await espionner(page);
  // Retient targets.mind 4 s avant de le servir.
  await page.route('**/assets/targets.mind', async (route) => {
    await new Promise((r) => setTimeout(r, 4000));
    await route.continue();
  });
  await page.goto('/');
  const body = page.locator('body');
  await page.getByRole('button', { name: 'Commencer' }).click();

  const ecran = page.locator('#chargement');
  await expect(ecran).toBeVisible();
  await expect(ecran).toContainText('Chargement des tableaux…');
  await expect(page.locator('#guidage')).toBeHidden();
  await expect(body).toHaveAttribute('data-state', 'demarrage');

  await expect(body).toHaveAttribute('data-state', 'trouve');
  await expect(ecran).toBeHidden();
  await expect(body).toHaveAttribute('data-chargement', '100');
  await expect(body).toHaveAttribute('data-video', 'playing');
  expect(await page.evaluate(() => window.__test.etats)).toEqual(['accueil', 'demarrage', 'scan', 'trouve']);
});
