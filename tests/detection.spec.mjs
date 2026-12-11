// La fausse caméra filme le tableau : il est détecté et sa vidéo joue.
import { test, expect } from '@playwright/test';
import { espionner, fausseCamera, relayerConsole, suivreRequetesVideos, videosLues } from './camera.mjs';

test.use(fausseCamera('un-printemps-sans-nom'));

test('détecte le tableau et lit sa vidéo', async ({ page }) => {
  relayerConsole(page);
  await espionner(page);
  const requetes = suivreRequetesVideos(page);
  await page.goto('/');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-state', 'accueil');

  await page.getByRole('button', { name: 'Commencer' }).click();

  await expect(body).toHaveAttribute('data-state', 'trouve');
  await expect(body).toHaveAttribute('data-target', '0');
  await expect(page.locator('#guidage')).toBeHidden(); // message masqué sur le tableau
  await expect(body).toHaveAttribute('data-video', 'playing');

  // La vidéo du tableau avance vraiment (pas seulement l'événement « playing »).
  const [video] = await videosLues(page);
  expect(video.src).toBe('/assets/paintings/un-printemps-sans-nom/loop.mp4');
  await expect.poll(async () => (await videosLues(page))[0].currentTime)
    .toBeGreaterThan(video.currentTime + 0.5);

  // Seule la vidéo du tableau filmé est chargée.
  expect(new Set(requetes.map((r) => r.slug))).toEqual(new Set(['un-printemps-sans-nom']));
});

test('?debug affiche le tableau détecté et les FPS du suivi', async ({ page }) => {
  relayerConsole(page);
  await page.goto('/?debug');
  await page.getByRole('button', { name: 'Commencer' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-state', 'trouve');

  const panneau = page.locator('#debug');
  await expect(panneau).toContainText('tableau 0 (un-printemps-sans-nom)');
  await expect(panneau).toContainText(/suivi [1-9]\d* i\/s/);
  await expect(panneau).toContainText(/tremblement \d+\.\d px/);
});
