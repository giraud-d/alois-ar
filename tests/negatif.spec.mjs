// La fausse caméra filme une image sans rapport : rien n'est détecté.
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
  await expect(body).toHaveAttribute('data-state', 'scan');
  await page.waitForTimeout(OBSERVATION);

  const etats = await page.evaluate(() => window.__test.etats);
  expect(etats).toEqual(['accueil', 'demarrage', 'scan']);
  await expect(body).toHaveAttribute('data-video', '');
  expect(await videosLues(page)).toEqual([]);
  expect(requetes).toEqual([]); // aucune vidéo chargée
});
