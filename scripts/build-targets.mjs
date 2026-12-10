#!/usr/bin/env node
// Compile les ref.jpg de site/assets/paintings/<slug>/, dans l'ordre de
// site/assets/paintings.json, en site/assets/targets.mind.
//
//   node scripts/build-targets.mjs
//
// Le Compiler de MindAR tourne dans Chromium (scripts/lib/mindar-compiler.mjs).
// Affiche le nombre de points de détection et de suivi.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageDataUrl, openMindarPage } from './lib/mindar-compiler.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'site', 'assets');

const paintings = JSON.parse(readFileSync(join(ASSETS, 'paintings.json'), 'utf8'));
if (paintings.length === 0) {
  console.error('✗ paintings.json est vide.');
  process.exit(1);
}

const images = paintings.map(({ slug }) => {
  const file = join(ASSETS, 'paintings', slug, 'ref.jpg');
  try {
    return imageDataUrl(file);
  } catch {
    console.error(`✗ Photo de référence introuvable : ${file}`);
    process.exit(1);
  }
});

const mindar = await openMindarPage();
try {
  console.log(`Compilation de ${paintings.length} cible(s)…`);
  const { mind, targets } = await mindar.compile(images);

  const out = join(ASSETS, 'targets.mind');
  writeFileSync(out, mind);

  paintings.forEach(({ slug }, i) => {
    const s = targets[i];
    console.log(
      `  ${i}  ${slug}  ${s.width}×${s.height}  détection ${s.detection} (toutes échelles ${s.detectionTotal})`
      + `  suivi ${s.tracking.join(' / ')}`,
    );
  });
  console.log(`✓ ${out} (${(mind.length / 1024).toFixed(0)} Ko)`);
} finally {
  await mindar.close();
}
