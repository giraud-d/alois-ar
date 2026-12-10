#!/usr/bin/env node
// Compile les ref.jpg de site/assets/paintings/<slug>/, dans l'ordre de
// site/assets/paintings.json, en site/assets/targets.mind.
//
//   node scripts/build-targets.mjs
//
// Le Compiler de MindAR a besoin d'un navigateur (canvas, WebGL via tfjs) :
// il tourne dans Chromium piloté par Playwright, chargé depuis le même CDN
// que le site. Affiche le nombre de points de détection et de suivi.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'site', 'assets');
const MINDAR_URL = 'https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image.prod.js';
const PAGE_URL = 'http://build-targets.local/';

const paintings = JSON.parse(readFileSync(join(ASSETS, 'paintings.json'), 'utf8'));
if (paintings.length === 0) {
  console.error('✗ paintings.json est vide.');
  process.exit(1);
}

const images = paintings.map(({ slug }) => {
  const file = join(ASSETS, 'paintings', slug, 'ref.jpg');
  try {
    return `data:image/jpeg;base64,${readFileSync(file).toString('base64')}`;
  } catch {
    console.error(`✗ Photo de référence introuvable : ${file}`);
    process.exit(1);
  }
});

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(`[chromium] ${msg.text()}`);
  });
  // Page vide servie localement : un vrai origine http pour import() et les workers.
  await page.route(PAGE_URL, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>build-targets</title>' }),
  );
  await page.goto(PAGE_URL);

  console.log(`Compilation de ${paintings.length} cible(s)…`);
  const { base64, stats } = await page.evaluate(async ({ images, url }) => {
    const { Compiler } = await import(url);
    const imgs = await Promise.all(images.map((src) => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    })));
    const compiler = new Compiler();
    const data = await compiler.compileImageTargets(imgs, () => {});
    const bytes = compiler.exportData();
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return {
      base64: btoa(binary),
      stats: data.map((d) => ({
        width: d.targetImage.width,
        height: d.targetImage.height,
        // Échelle 1 (pleine résolution) : la première de chaque liste.
        detection: d.matchingData[0].maximaPoints.length + d.matchingData[0].minimaPoints.length,
        detectionTotal: d.matchingData.reduce((n, k) => n + k.maximaPoints.length + k.minimaPoints.length, 0),
        tracking: d.trackingData.map((t) => t.points.length),
      })),
    };
  }, { images, url: MINDAR_URL });

  const out = join(ASSETS, 'targets.mind');
  const buffer = Buffer.from(base64, 'base64');
  writeFileSync(out, buffer);

  paintings.forEach(({ slug }, i) => {
    const s = stats[i];
    console.log(
      `  ${i}  ${slug}  ${s.width}×${s.height}  détection ${s.detection} (toutes échelles ${s.detectionTotal})`
      + `  suivi ${s.tracking.join(' / ')}`,
    );
  });
  console.log(`✓ ${out} (${(buffer.length / 1024).toFixed(0)} Ko)`);
} finally {
  await browser.close();
}
