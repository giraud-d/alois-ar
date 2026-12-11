// La fausse caméra filme une image sans rapport : rien n'est détecté, et le
// guidage passe de « Pointe un tableau » à « Recule un peu » au bout de
// quelques secondes.
import { test, expect } from '@playwright/test';
import { espionner, fausseCamera, relayerConsole, suivreRequetesVideos, videosLues } from './camera.mjs';

test.use(fausseCamera('sans-rapport'));

const OBSERVATION = 10_000; // ms de scan sans détection exigés

test('ne détecte rien sur une image sans rapport', async ({ page }) => {
  relayerConsole(page);
  await espionner(page);
  const requetes = suivreRequetesVideos(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Commencer' }).click();

  const body = page.locator('body');
  const guidage = page.getByRole('status');
  await expect(body).toHaveAttribute('data-state', 'scan');
  await expect(guidage).toHaveText('Pointe un tableau');
  await page.waitForTimeout(OBSERVATION);

  await expect(body).toHaveAttribute('data-state', 'recule');
  await expect(guidage).toHaveText(/^Recule un peu/);
  const etats = await page.evaluate(() => window.__test.etats);
  expect(etats).toEqual(['accueil', 'demarrage', 'scan', 'recule']);
  await expect(body).toHaveAttribute('data-video', '');
  expect(await videosLues(page)).toEqual([]);
  expect(requetes).toEqual([]); // aucune vidéo chargée
});
