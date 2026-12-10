#!/usr/bin/env node
// Génère les vidéos de la fausse caméra des tests dans tests/fixtures/ :
//   <slug>.y4m        ref.jpg de chaque tableau de paintings.json, sur un mur
//                     gris, avec un zoom et un déplacement lents (boucle propre)
//   sans-rapport.y4m  motif généré, sans rapport avec les tableaux
//
//   node scripts/make-fixtures.mjs [--force]
//
// Ne régénère un fichier que s'il manque ou si sa source est plus récente.
// Chrome lit le .y4m en boucle : 640×480, 30 i/s, 6 s (≈ 80 Mo, jamais commité).

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'site', 'assets');
export const FIXTURES = join(ROOT, 'tests', 'fixtures');

const W = 640;
const H = 480;
const FPS = 30;
const DUREE = 6; // s, période du mouvement : la boucle se referme sans saut

function ffmpeg(args, out) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args, '-t', String(DUREE),
    '-pix_fmt', 'yuv420p', '-f', 'yuv4mpegpipe', out], { stdio: 'inherit' });
  console.log(`  ✓ ${relative(ROOT, out)} (${(statSync(out).size / 1e6).toFixed(0)} Mo)`);
}

const aJour = (out, source) => existsSync(out) && (!source || statSync(out).mtimeMs >= statSync(source).mtimeMs);

// Tableau à ~75 % de la hauteur, zoom 1 → 1,1 → 1 et léger va-et-vient.
function tableau(ref, out) {
  const hauteur = `trunc(${H * 0.75}*(1+0.05*(1-cos(2*PI*t/${DUREE})))/2)*2`;
  ffmpeg([
    '-loop', '1', '-framerate', String(FPS), '-i', ref,
    '-f', 'lavfi', '-i', `color=c=0x8a8580:s=${W}x${H}:r=${FPS}`,
    '-filter_complex',
    `[0:v]scale=w=-2:h='${hauteur}':eval=frame[p];`
    + `[1:v][p]overlay=x='(W-w)/2+20*sin(2*PI*t/${DUREE})':y='(H-h)/2+10*sin(4*PI*t/${DUREE})'`,
  ], out);
}

function sansRapport(out) {
  ffmpeg(['-f', 'lavfi', '-i', `mandelbrot=s=${W}x${H}:r=${FPS}`], out);
}

export function makeFixtures({ force = false } = {}) {
  mkdirSync(FIXTURES, { recursive: true });
  const paintings = JSON.parse(readFileSync(join(ASSETS, 'paintings.json'), 'utf8'));
  for (const { slug } of paintings) {
    const ref = join(ASSETS, 'paintings', slug, 'ref.jpg');
    const out = join(FIXTURES, `${slug}.y4m`);
    if (force || !aJour(out, ref)) tableau(ref, out);
  }
  const out = join(FIXTURES, 'sans-rapport.y4m');
  if (force || !aJour(out)) sansRapport(out);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log('Vidéos de la fausse caméra…');
  makeFixtures({ force: process.argv.includes('--force') });
}
