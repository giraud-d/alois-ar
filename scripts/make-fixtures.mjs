#!/usr/bin/env node
// Génère les vidéos de la fausse caméra des tests dans tests/fixtures/ :
//   <slug>.y4m        ref.jpg de chaque tableau de paintings.json, sur un mur
//                     gris, avec un zoom et un déplacement lents (boucle propre)
//   sequence.y4m      tous les tableaux l'un après l'autre (3 s chacun, fixes,
//                     séparés par 1 s de mur seul) : Chrome le lit en boucle,
//                     la page revient donc sur des tableaux déjà vus
//   sans-rapport.y4m  motif généré, sans rapport avec les tableaux
//
//   node scripts/make-fixtures.mjs [--force]
//
// Ne régénère un fichier que s'il manque ou si une source est plus récente.
// Chrome lit le .y4m en boucle : 640×480, 30 i/s, 6 s (≈ 80 Mo, jamais commité) ;
// sequence.y4m à 15 i/s pour limiter le poids (3 s de tableau + 1 s de mur chacun, ≈ 7 Mo/s).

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

function ffmpeg(args, out, duree = DUREE) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args, '-t', String(duree),
    '-pix_fmt', 'yuv420p', '-f', 'yuv4mpegpipe', out], { stdio: 'inherit' });
  console.log(`  ✓ ${relative(ROOT, out)} (${(statSync(out).size / 1e6).toFixed(0)} Mo)`);
}

const aJour = (out, sources = []) => existsSync(out)
  && [sources].flat().every((source) => statSync(out).mtimeMs >= statSync(source).mtimeMs);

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

const SEQ_FPS = 15;
const SEQ_TABLEAU = 3; // s de tableau, puis SEQ_MUR s de mur seul
const SEQ_MUR = 1;

function sequence(refs, out) {
  const duree = refs.length * (SEQ_TABLEAU + SEQ_MUR);
  const entrees = refs.flatMap((ref) => ['-loop', '1', '-framerate', String(SEQ_FPS), '-t', String(SEQ_TABLEAU), '-i', ref]);
  const mur = `color=c=0x8a8580:s=${W}x${H}:r=${SEQ_FPS}`;
  const filtres = refs.map((_, i) => `color=c=0x8a8580:s=${W}x${H}:r=${SEQ_FPS}:d=${SEQ_TABLEAU}[f${i}];`
    + `[${i}:v]scale=w=-2:h=${H * 0.75},setsar=1[p${i}];[f${i}][p${i}]overlay=x=(W-w)/2:y=(H-h)/2:shortest=1[t${i}];`
    + `${mur}:d=${SEQ_MUR}[m${i}];`);
  const segments = refs.map((_, i) => `[t${i}][m${i}]`).join('');
  ffmpeg([...entrees, '-filter_complex', `${filtres.join('')}${segments}concat=n=${refs.length * 2}:v=1:a=0`], out, duree);
}

function sansRapport(out) {
  ffmpeg(['-f', 'lavfi', '-i', `mandelbrot=s=${W}x${H}:r=${FPS}`], out);
}

export function makeFixtures({ force = false } = {}) {
  mkdirSync(FIXTURES, { recursive: true });
  const liste = join(ASSETS, 'paintings.json');
  const paintings = JSON.parse(readFileSync(liste, 'utf8'));
  const refs = paintings.map(({ slug }) => join(ASSETS, 'paintings', slug, 'ref.jpg'));
  paintings.forEach(({ slug }, i) => {
    const out = join(FIXTURES, `${slug}.y4m`);
    if (force || !aJour(out, refs[i])) tableau(refs[i], out);
  });
  const seq = join(FIXTURES, 'sequence.y4m');
  if (force || !aJour(seq, [liste, ...refs])) sequence(refs, seq);
  const out = join(FIXTURES, 'sans-rapport.y4m');
  if (force || !aJour(out)) sansRapport(out);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log('Vidéos de la fausse caméra…');
  makeFixtures({ force: process.argv.includes('--force') });
}
