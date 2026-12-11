// Contrôle d'un site déployé : npm run check-prod [-- <url>]
// (défaut https://expo.alois-lamotte.com, ou une preview *.workers.dev)
//   - en-têtes de cache attendus (page, paintings.json, targets.mind, vidéos) ;
//   - fichiers du site présents ;
//   - fichiers hors de site/ absents (seul site/ doit être publié).
// Code de sortie 1 si un contrôle échoue.

import { readdirSync, readFileSync } from 'node:fs';

const base = (process.argv[2] ?? 'https://expo.alois-lamotte.com').replace(/\/$/, '');
const racine = new URL('../', import.meta.url);
const paintings = JSON.parse(readFileSync(new URL('site/assets/paintings.json', racine), 'utf8'));
const scripts = readdirSync(new URL('site/js/', racine)).filter((f) => f.endsWith('.js'));

const REVALIDE = /max-age=0\b.*must-revalidate/;
const UN_JOUR = /max-age=86400\b/;

// [chemin, statut attendu, motif attendu de Cache-Control (facultatif)]
const controles = [
  ['/', 200, REVALIDE],
  ['/assets/paintings.json', 200, REVALIDE],
  ['/assets/targets.mind', 200, REVALIDE],
  ...scripts.map((f) => [`/js/${f}`, 200]),
  ...paintings.map(({ slug }) => [`/assets/paintings/${slug}/loop.mp4`, 200, UN_JOUR]),
  ...['/CLAUDE.md', '/package.json', '/wrangler.jsonc', '/.gitignore', '/doc/Solution_technique.md',
    '/scripts/qr.mjs', '/tests/camera.mjs', '/print/', '/inbox/', '/site/index.html', '/node_modules/']
    .map((chemin) => [chemin, 404]),
];

let echecs = 0;
console.log(`| Chemin | Statut | Cache-Control | Verdict |\n| --- | --- | --- | --- |`);
for (const [chemin, statut, cache] of controles) {
  const rep = await fetch(base + chemin, { method: 'HEAD', redirect: 'manual' });
  const cc = rep.headers.get('cache-control') ?? '';
  const ok = rep.status === statut && (!cache || cache.test(cc));
  if (!ok) echecs++;
  const attendu = ok ? '' : ` (attendu ${statut}${cache ? `, ${cache.source}` : ''})`;
  console.log(`| \`${chemin}\` | ${rep.status} | ${cc || '–'} | ${ok ? 'OK' : `**ÉCHEC**${attendu}`} |`);
}
console.log(`\n${base} : ${controles.length - echecs}/${controles.length} contrôles OK`);
process.exitCode = echecs ? 1 : 0;
