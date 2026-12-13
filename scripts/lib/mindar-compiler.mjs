// Compiler MindAR 1.2.5 exécuté dans Chromium (Playwright), partagé par
// build-targets.mjs et check-targets.mjs.
//
// Le Compiler a besoin d'un navigateur (canvas, WebGL via tfjs) : il est chargé
// depuis le même CDN que le site, dans une page vide servie par `route`.
//
//   const mindar = await openMindarPage();
//   try { const { mind, targets } = await mindar.compile(images); } finally { await mindar.close(); }

import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { chromium } from '@playwright/test';

const MINDAR_URL = 'https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image.prod.js';
const PAGE_URL = 'http://mindar-compiler.local/';
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };

/** Fichier image → data URL (JPEG ou PNG). */
export function imageDataUrl(file) {
  const mime = MIME[extname(file).toLowerCase()];
  if (!mime) throw new Error(`Format non pris en charge : ${file}`);
  return `data:${mime};base64,${readFileSync(file).toString('base64')}`;
}

export async function openMindarPage() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(`[chromium] ${msg.text()}`);
  });
  // Un vrai origine http pour import() et les workers du Compiler.
  await page.route(PAGE_URL, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>mindar-compiler</title>' }),
  );
  await page.goto(PAGE_URL);

  return {
    page,
    close: () => browser.close(),

    /**
     * Compile les images (data URLs), dans l'ordre, en un seul .mind.
     * - maxSide : ramène chaque image à ce grand côté avant compilation (sans agrandir).
     *   Les images compilées restent dans `window.__compiled` pour d'autres page.evaluate.
     * - withPoints : renvoie aussi les points de détection (échelle 1) et de suivi.
     * Renvoie { mind: Buffer, targets: [{ width, height, detection, detectionTotal,
     * tracking: [n128, n256 (seule utilisée)], points? }] }.
     */
    async compile(images, { maxSide = null, withPoints = false } = {}) {
      const { base64, targets } = await page.evaluate(async ({ images, url, maxSide, withPoints }) => {
        const { Compiler } = await import(url);
        const sources = await Promise.all(images.map((src) => new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('image illisible'));
          img.src = src;
        })));
        const compiled = sources.map((img) => {
          const ratio = maxSide ? Math.min(1, maxSide / Math.max(img.width, img.height)) : 1;
          if (ratio === 1) return img;
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * ratio);
          canvas.height = Math.round(img.height * ratio);
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas;
        });
        window.__compiled = compiled;

        const compiler = new Compiler();
        const data = await compiler.compileImageTargets(compiled, () => {});
        // Le tracker de MindAR 1.2.5 ne lit que trackingData[1] (TRACKING_KEYFRAME,
        // image de 128 px). On y place l'image de 256 px : un pixel de 128 px vaut
        // ~5 px d'écran sur le téléphone, et le suivi ne cherche qu'au pixel près
        // (tremblement de ~2 px CSS mesuré au jalon 8 ; ÷4 avec 256 px).
        for (const d of data) d.trackingData = [d.trackingData[1], d.trackingData[0]];
        const bytes = compiler.exportData();
        let binary = '';
        for (let i = 0; i < bytes.length; i += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        }

        const xy = (points) => points.map(({ x, y }) => ({ x, y }));
        return {
          base64: btoa(binary),
          targets: data.map((d) => {
            // Échelle 1 (pleine résolution) : le premier keyframe de matchingData.
            const k = d.matchingData[0];
            const target = {
              width: d.targetImage.width,
              height: d.targetImage.height,
              detection: k.maximaPoints.length + k.minimaPoints.length,
              detectionTotal: d.matchingData.reduce((n, m) => n + m.maximaPoints.length + m.minimaPoints.length, 0),
              // [image 128 px, image 256 px] (petit côté, inversées ci-dessus) ; le tracker n'utilise que la 2ᵉ.
              tracking: d.trackingData.map((t) => t.points.length),
            };
            if (withPoints) {
              const t = d.trackingData[1];
              target.points = {
                detection: { width: k.width, height: k.height, points: xy([...k.maximaPoints, ...k.minimaPoints]) },
                tracking: { width: t.width, height: t.height, points: xy(t.points) },
              };
            }
            return target;
          }),
        };
      }, { images, url: MINDAR_URL, maxSide, withPoints });
      return { mind: Buffer.from(base64, 'base64'), targets };
    },
  };
}
