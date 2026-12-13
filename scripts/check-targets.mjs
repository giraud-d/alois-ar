#!/usr/bin/env node
// Analyse de reconnaissance des photos de tableaux avec le Compiler MindAR.
//
//   node scripts/check-targets.mjs [<fichier|dossier>…]   (défaut : inbox/*/)
//
// Pour chaque photo (.jpg, .jpeg, .png), ramenée à 1080 px de grand côté comme
// ref.jpg en production : points de détection et de suivi, couverture, verdict
// OK / limite / échec, et image superposée dans reports/check-targets/.
// Termine par un tableau markdown à coller dans le Suivi (doc/Workflow_jalons.md).
//
// Seuils, d'après le code de MindAR 1.2.5 :
// - Détection : le détecteur garde au plus 5 points par case d'une grille 10×10
//   (500 au total), le nombre plafonne donc vite ; c'est la couverture (cases non
//   vides) qui révèle aplats et reflets. La reconnaissance exige 6 correspondances
//   après RANSAC dans la partie visible du tableau.
// - Suivi : seule une image (256 px de petit côté depuis le jalon 8, 128 px avant,
//   cf. lib/mindar-compiler.mjs) sert pendant le suivi, et il faut au moins 4
//   points retrouvés à chaque image. 12 = 3 fois ce minimum.
// - Les seuils OK ont été calés sur « Un printemps sans nom » (32 points de suivi
//   à 128 px, 51 à 256 px), validé sur le téléphone au jalon 1.

import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageDataUrl, openMindarPage } from './lib/mindar-compiler.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const INBOX = join(ROOT, 'inbox');
const OUT = join(ROOT, 'reports', 'check-targets');
const MAX_SIDE = 1080;
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png']);

const DET_GRID = 10; // grille du détecteur MindAR
const TRK_GRID = 4;
const SEUILS = {
  couvertureDetection: { ok: 0.7, limite: 0.4 },
  pointsSuivi: { ok: 25, limite: 12 },
  couvertureSuivi: { ok: 12, limite: 8 },
};
const NIVEAUX = ['OK', 'limite', 'échec'];

/**
 * Liste des photos : les fichiers donnés, et pour un dossier ses images et celles
 * de ses sous-dossiers directs (inbox → inbox/<slug>/*). Défaut : inbox.
 */
function listPhotos(args) {
  const isImage = (f) => IMAGE_EXT.has(extname(f).toLowerCase());
  const inDir = (dir, depth = 1) => readdirSync(dir).sort().flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return depth > 0 ? inDir(p, depth - 1) : [];
    return isImage(f) ? [p] : [];
  });
  if (args.length === 0) {
    try { return inDir(INBOX); } catch { return []; }
  }
  return args.flatMap((a) => {
    const p = resolve(a);
    let st;
    try { st = statSync(p); } catch { console.error(`✗ Introuvable : ${a}`); process.exit(1); }
    if (st.isDirectory()) return inDir(p);
    if (!isImage(p)) { console.error(`✗ Pas une image (.jpg, .jpeg, .png) : ${a}`); process.exit(1); }
    return [p];
  });
}

/** Cases d'une grille n×n contenant au moins un point ; renvoie un tableau de booléens. */
function occupancy({ width, height, points }, n) {
  const cells = new Array(n * n).fill(false);
  for (const { x, y } of points) {
    const cx = Math.min(n - 1, Math.max(0, Math.floor((x / width) * n)));
    const cy = Math.min(n - 1, Math.max(0, Math.floor((y / height) * n)));
    cells[cy * n + cx] = true;
  }
  return cells;
}

const niveau = (v, { ok, limite }) => (v >= ok ? 0 : v >= limite ? 1 : 2);

function analyse(target) {
  const det = occupancy(target.points.detection, DET_GRID);
  const trk = occupancy(target.points.tracking, TRK_GRID);
  const m = {
    detection: target.detection,
    couvertureDetection: det.filter(Boolean).length / det.length,
    pointsSuivi: target.tracking[1],
    couvertureSuivi: trk.filter(Boolean).length,
  };
  const niveaux = {
    couvertureDetection: niveau(m.couvertureDetection, SEUILS.couvertureDetection),
    pointsSuivi: niveau(m.pointsSuivi, SEUILS.pointsSuivi),
    couvertureSuivi: niveau(m.couvertureSuivi, SEUILS.couvertureSuivi),
  };
  const pire = Math.max(...Object.values(niveaux));
  const causes = Object.entries(niveaux).filter(([, n]) => n === pire && n > 0).map(([k]) => k);
  return { ...m, verdict: NIVEAUX[pire], causes, cellsDet: det, cellsTrk: trk };
}

const pct = (x) => `${Math.round(x * 100)} %`;
const LIBELLES = {
  couvertureDetection: 'couverture détection',
  pointsSuivi: 'points de suivi',
  couvertureSuivi: 'couverture suivi',
};

const photos = listPhotos(process.argv.slice(2));
if (photos.length === 0) {
  console.error('✗ Aucune photo : dépose-les dans inbox/<slug>/ (une photo de la toile entière par tableau).');
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
const mindar = await openMindarPage();
const rows = [];
try {
  console.log(`Analyse de ${photos.length} photo(s), ramenée(s) à ${MAX_SIDE} px de grand côté…`);
  // Une photo à la fois : une photo illisible ne bloque pas les autres.
  for (const file of photos) {
    const slug = basename(dirname(file));
    const nom = basename(file, extname(file));
    const label = `${slug}/${basename(file)}`;
    let target;
    try {
      ({ targets: [target] } = await mindar.compile([imageDataUrl(file)], { maxSide: MAX_SIDE, withPoints: true }));
    } catch (e) {
      console.error(`✗ ${label} : ${e.message.split('\n')[0]}`);
      rows.push({ label, erreur: true });
      continue;
    }
    const a = analyse(target);

    const png = await mindar.page.evaluate(({ points, cellsDet, cellsTrk, legend, verdict, DET_GRID, TRK_GRID }) => {
      const img = window.__compiled[0];
      const W = img.width;
      const H = img.height;
      const BAND = 64;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H + BAND;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.fillRect(0, 0, W, H);

      // Cases vides du détecteur (10×10) : rouge.
      const dw = W / DET_GRID;
      const dh = H / DET_GRID;
      g.fillStyle = 'rgba(220,0,0,0.35)';
      cellsDet.forEach((full, i) => {
        if (!full) g.fillRect((i % DET_GRID) * dw, Math.floor(i / DET_GRID) * dh, dw, dh);
      });
      g.strokeStyle = 'rgba(0,0,0,0.15)';
      g.lineWidth = 1;
      for (let i = 1; i < DET_GRID; i++) {
        g.beginPath(); g.moveTo(i * dw, 0); g.lineTo(i * dw, H); g.stroke();
        g.beginPath(); g.moveTo(0, i * dh); g.lineTo(W, i * dh); g.stroke();
      }

      // Points de détection (échelle 1) : petits points noirs.
      const det = points.detection;
      g.fillStyle = 'rgba(0,0,0,0.8)';
      for (const p of det.points) {
        g.beginPath(); g.arc(p.x * W / det.width, p.y * H / det.height, 2.5, 0, 2 * Math.PI); g.fill();
      }

      // Grille de suivi (4×4) : cases vides encadrées en orange.
      const tw = W / TRK_GRID;
      const th = H / TRK_GRID;
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.lineWidth = 2;
      for (let i = 1; i < TRK_GRID; i++) {
        g.beginPath(); g.moveTo(i * tw, 0); g.lineTo(i * tw, H); g.stroke();
        g.beginPath(); g.moveTo(0, i * th); g.lineTo(W, i * th); g.stroke();
      }
      g.strokeStyle = '#ff8c00';
      g.lineWidth = 6;
      cellsTrk.forEach((full, i) => {
        if (!full) g.strokeRect((i % TRK_GRID) * tw + 4, Math.floor(i / TRK_GRID) * th + 4, tw - 8, th - 8);
      });

      // Points de suivi (image utilisée par le tracker) : cercles cyan.
      const trk = points.tracking;
      g.lineWidth = 3;
      for (const p of trk.points) {
        g.beginPath(); g.arc(p.x * W / trk.width, p.y * H / trk.height, 10, 0, 2 * Math.PI);
        g.strokeStyle = '#000'; g.lineWidth = 5; g.stroke();
        g.strokeStyle = '#00e5ff'; g.lineWidth = 3; g.stroke();
      }

      // Bandeau : verdict et chiffres.
      g.fillStyle = { OK: '#1b7a2f', limite: '#b86e00', 'échec': '#b00020' }[verdict];
      g.fillRect(0, H, W, BAND);
      g.fillStyle = '#fff';
      g.font = 'bold 22px sans-serif';
      g.fillText(legend[0], 12, H + 27);
      g.font = '18px sans-serif';
      g.fillText(legend[1], 12, H + 53);
      return c.toDataURL('image/png');
    }, {
      points: target.points,
      cellsDet: a.cellsDet,
      cellsTrk: a.cellsTrk,
      verdict: a.verdict,
      legend: [
        `${a.verdict.toUpperCase()} · ${label}`,
        `détection ${a.detection} pts, couverture ${pct(a.couvertureDetection)} (rouge = vide) · `
        + `suivi ${a.pointsSuivi} pts (cyan), couverture ${a.couvertureSuivi}/16 (orange = vide)`,
      ],
      DET_GRID,
      TRK_GRID,
    });
    const out = join(OUT, `${slug}--${nom}.png`);
    writeFileSync(out, Buffer.from(png.split(',')[1], 'base64'));

    const causes = a.causes.map((k) => LIBELLES[k]).join(', ');
    console.log(
      `  ${a.verdict.padEnd(6)} ${label}  ${target.width}×${target.height}`
      + `  détection ${a.detection} (couverture ${pct(a.couvertureDetection)})`
      + `  suivi ${a.pointsSuivi} (couverture ${a.couvertureSuivi}/16)`
      + (causes ? `  ← ${causes}` : ''),
    );
    console.log(`         ${relative(ROOT, out)}`);
    rows.push({ label, ...a });
  }
} finally {
  await mindar.close();
}

console.log('\nSeuils (OK / limite) : couverture détection ≥ 70 % / ≥ 40 %, points de suivi ≥ 25 / ≥ 12,'
  + ' couverture suivi ≥ 12/16 / ≥ 8/16 ; verdict = la pire des trois.\n');
console.log('| Photo | Détection (couverture) | Suivi (couverture) | Verdict |');
console.log('| --- | --- | --- | --- |');
for (const r of rows) {
  if (r.erreur) { console.log(`| ${r.label} | – | – | erreur de lecture |`); continue; }
  console.log(`| ${r.label} | ${r.detection} (${pct(r.couvertureDetection)}) | ${r.pointsSuivi} (${r.couvertureSuivi}/16) | ${r.verdict} |`);
}
