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

// Garde dans window.__test :
//   videos   les éléments vidéo lus par la page (ar.js ne les insère pas dans le DOM)
//   etats    l'historique de data-state
//   cibles   l'historique de data-target non vide : [{ cible, t }] (t = Date.now())
//   lectures à chaque passage de data-video à 'playing' : { cible, enLecture }
//            avec enLecture = chemins des vidéos de tableau qui ne sont pas en pause
export async function espionner(page) {
  await page.addInitScript(() => {
    const t = { videos: [], etats: [], cibles: [], lectures: [] };
    window.__test = t;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      if (!t.videos.includes(this)) t.videos.push(this);
      return play.apply(this, args);
    };
    let cible = '';
    let video = '';
    new MutationObserver(() => {
      const { dataset } = document.body;
      if (dataset.state !== t.etats.at(-1)) t.etats.push(dataset.state);
      if (dataset.target && dataset.target !== cible) t.cibles.push({ cible: Number(dataset.target), t: Date.now() });
      if (dataset.video === 'playing' && (video !== 'playing' || dataset.target !== cible)) {
        t.lectures.push({
          cible: Number(dataset.target),
          enLecture: t.videos.filter((v) => !v.paused && v.src.includes('/assets/paintings/'))
            .map((v) => new URL(v.src).pathname),
        });
      }
      cible = dataset.target ?? '';
      video = dataset.video ?? '';
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-state', 'data-target', 'data-video'] });
  });
}

// Requêtes réseau vers les vidéos des tableaux : tableau rempli au fil de
// l'eau de { slug, t } (t = Date.now(), même horloge que window.__test.cibles).
export function suivreRequetesVideos(page) {
  const requetes = [];
  page.on('request', (req) => {
    const m = new URL(req.url()).pathname.match(/^\/assets\/paintings\/([^/]+)\/loop\.mp4$/);
    if (m) requetes.push({ slug: m[1], t: Date.now() });
  });
  return requetes;
}

// Vidéos de tableaux lues : [{ src, currentTime, paused }].
export function videosLues(page) {
  return page.evaluate(() => window.__test.videos
    .filter((v) => v.src.includes('/assets/paintings/'))
    .map((v) => ({ src: new URL(v.src).pathname, currentTime: v.currentTime, paused: v.paused })));
}
