// La fausse caméra fait défiler tous les tableaux, en boucle : chacun lance
// sa propre vidéo, seule la vidéo du tableau visé joue, et revenir sur un
// tableau déjà vu ne recrée ni ne recharge sa vidéo.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { espionner, fausseCamera, relayerConsole, suivreRequetesVideos } from './camera.mjs';

test.use(fausseCamera('sequence'));
test.setTimeout(150_000);

const paintings = JSON.parse(readFileSync(new URL('../site/assets/paintings.json', import.meta.url), 'utf8'));
const chemin = (slug) => `/assets/paintings/${slug}/loop.mp4`;

// Vrai si un index revient après qu'un autre a été vu entre-temps.
const retour = (suite) => suite.some((c, i) => suite.slice(0, i).includes(c) && suite[i - 1] !== c);

test('chaque tableau lance sa vidéo, sans la recharger au retour', async ({ page }) => {
  relayerConsole(page);
  await espionner(page);
  const requetes = suivreRequetesVideos(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Commencer' }).click();
  // Aucune vidéo chargée au démarrage : vérifié à la fin (chaque vidéo n'est
  // demandée qu'après la détection de son tableau). Le démarrage est assez
  // rapide pour que le premier tableau soit détecté juste après « scan ».

  // Tous les tableaux vus, puis au moins un retour sur un tableau déjà vu.
  const cibles = () => page.evaluate(() => window.__test.cibles);
  await expect.poll(async () => {
    const suite = (await cibles()).map(({ cible }) => cible);
    return new Set(suite).size === paintings.length && retour(suite);
  }, { timeout: 120_000, intervals: [500] }).toBe(true);

  const historique = await cibles();
  console.log(`    cibles vues : ${historique.map(({ cible }) => cible).join(' → ')}`);

  // Tableau perdu (mur entre deux tableaux) : retour au guidage.
  const etats = await page.evaluate(() => window.__test.etats);
  expect(etats.slice(etats.indexOf('trouve'))).toContain('scan');

  // Une seule vidéo par tableau, toutes créées par la page.
  const elements = await page.evaluate(() => window.__test.videos
    .filter((v) => v.src.includes('/assets/paintings/'))
    .map((v) => new URL(v.src).pathname));
  expect(elements.toSorted()).toEqual(paintings.map(({ slug }) => chemin(slug)).toSorted());

  // À chaque lecture, seule joue la vidéo du tableau visé.
  const lectures = await page.evaluate(() => window.__test.lectures);
  expect(lectures.length).toBeGreaterThanOrEqual(paintings.length);
  for (const { cible, enLecture } of lectures) {
    expect(enLecture, `lecture du tableau ${cible}`).toEqual([chemin(paintings[cible].slug)]);
  }

  // Chaque vidéo n'est demandée qu'après la première détection de son tableau.
  paintings.forEach(({ slug }, i) => {
    const premiere = historique.find(({ cible }) => cible === i).t;
    const siennes = requetes.filter((r) => r.slug === slug);
    expect(siennes.length, `requêtes de ${slug}`).toBeGreaterThan(0);
    expect(Math.min(...siennes.map((r) => r.t)), `première requête de ${slug}`).toBeGreaterThanOrEqual(premiere);
  });
});
