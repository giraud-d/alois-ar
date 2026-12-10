// Fausse caméra : un navigateur par fichier de test, qui filme la vidéo donnée.
import { join } from 'node:path';
import { FIXTURES } from '../scripts/make-fixtures.mjs';

export function fausseCamera(nom) {
  return {
    launchOptions: {
      args: [
        '--use-fake-ui-for-media-stream',
        '--use-fake-device-for-media-stream',
        `--use-file-for-fake-video-capture=${join(FIXTURES, `${nom}.y4m`)}`,
      ],
    },
  };
}

// Recopie la console de la page dans la sortie du test (préfixes [ar], [page]).
export function relayerConsole(page) {
  page.on('console', (msg) => {
    if (msg.text().includes('GL Driver Message')) return; // bruit du WebGL logiciel
    console.log(`    [navigateur:${msg.type()}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => console.log(`    [navigateur:exception] ${err.message}`));
}

// Garde une référence aux vidéos lues par la page (ar.js ne les insère pas
// dans le DOM) et l'historique de data-state, dans window.__test.
export async function espionner(page) {
  await page.addInitScript(() => {
    const t = { videos: [], etats: [] };
    window.__test = t;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      if (!t.videos.includes(this)) t.videos.push(this);
      return play.apply(this, args);
    };
    new MutationObserver(() => {
      const etat = document.body.dataset.state;
      if (etat !== t.etats.at(-1)) t.etats.push(etat);
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
  });
}

// Vidéos de tableaux lues : [{ src, currentTime, paused }].
export function videosLues(page) {
  return page.evaluate(() => window.__test.videos
    .filter((v) => v.src.includes('/assets/paintings/'))
    .map((v) => ({ src: new URL(v.src).pathname, currentTime: v.currentTime, paused: v.paused })));
}
