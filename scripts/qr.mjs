// QR code imprimable : npm run qr -- <url>
// Écrit print/qr-<hôte>.svg (70 mm de large) : le QR et « Flashe-moi » dessous.
// Contrôle : le SVG est rendu dans Chromium (Playwright) et relu par jsQR,
// qui doit redonner exactement l'URL.

import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import QRCode from 'qrcode';
import { chromium } from '@playwright/test';

const LARGEUR_MM = 70;
const MARGE = 4; // modules blancs autour du QR (zone calme exigée par la norme)
const TEXTE = 'Flashe-moi';

const url = process.argv[2];
if (!url || !/^https?:\/\/[^/]+/.test(url)) {
  console.error('Usage : npm run qr -- <url>   (ex. npm run qr -- https://expo.alois-lamotte.com)');
  process.exit(1);
}

// Correction Q (25 %) : résiste à une impression moyenne ou à un reflet.
const { modules } = QRCode.create(url, { errorCorrectionLevel: 'Q' });
const n = modules.size;
let chemin = '';
for (let y = 0; y < n; y++) {
  for (let x = 0; x < n; x++) {
    if (modules.get(y, x)) chemin += `M${x + MARGE} ${y + MARGE}h1v1h-1z`;
  }
}

// Unité du viewBox = un module. Le texte occupe une bande sous le QR.
const cote = n + 2 * MARGE;
const taille = cote * 0.13;
const hauteur = cote + taille * 1.6;
const hauteurMm = (LARGEUR_MM * hauteur) / cote;
const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${LARGEUR_MM}mm" height="${hauteurMm.toFixed(1)}mm" viewBox="0 0 ${cote} ${hauteur.toFixed(2)}">
  <title>${TEXTE} – ${url}</title>
  <rect width="100%" height="100%" fill="#fff"/>
  <path d="${chemin}" fill="#000" shape-rendering="crispEdges"/>
  <text x="${cote / 2}" y="${(cote + taille * 0.55).toFixed(2)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${taille.toFixed(2)}" fill="#000">${TEXTE}</text>
</svg>
`;

const dossier = new URL('../print/', import.meta.url).pathname;
mkdirSync(dossier, { recursive: true });
const fichier = join(dossier, `qr-${new URL(url).host}.svg`);
writeFileSync(fichier, svg);

// Relecture du QR rendu à 400 px de large.
const require = createRequire(import.meta.url);
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.addScriptTag({ path: require.resolve('jsqr/dist/jsQR.js') });
  const lu = await page.evaluate(async (svg) => {
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await img.decode();
    const largeur = 400;
    const canvas = document.createElement('canvas');
    canvas.width = largeur;
    canvas.height = Math.round((largeur * img.naturalHeight) / img.naturalWidth);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return window.jsQR(data, width, height)?.data ?? null;
  }, svg);
  if (lu !== url) {
    console.error(`Échec : le QR relu donne ${JSON.stringify(lu)} au lieu de ${url}`);
    process.exitCode = 1;
  } else {
    console.log(`${fichier}\n  ${n}×${n} modules, correction Q, ${LARGEUR_MM} × ${hauteurMm.toFixed(0)} mm, relu : ${lu}`);
  }
} finally {
  await browser.close();
}
