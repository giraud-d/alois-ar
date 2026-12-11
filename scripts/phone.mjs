#!/usr/bin/env node
// Pilotage du téléphone Android par adb.
//
//   node scripts/phone.mjs open [url]          adb reverse 8080 + ouvre l'URL dans Chrome
//                                              (défaut : http://localhost:8080)
//   node scripts/phone.mjs inspect [--wait=10] [--url=<préfixe>]
//                                              console de l'onglet + reports/phone.png

import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8080;
const CDP_PORT = 9222;
const LOCAL_URL = `http://localhost:${PORT}`;
const PROD_URL = 'https://expo.alois-lamotte.com';
const CHROME = 'com.android.chrome';

function adb(...args) {
  return execFileSync('adb', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

function checkDevice() {
  let out;
  try {
    out = adb('devices');
  } catch {
    fail('adb introuvable. Installe-le : sudo apt install adb');
  }
  const lines = out.split('\n').slice(1).filter(Boolean);
  if (lines.length === 0) fail('Aucun téléphone détecté. Branche-le en USB, écran déverrouillé.');
  if (lines.some((l) => l.endsWith('unauthorized'))) {
    fail('Téléphone non autorisé : déverrouille-le et accepte « Autoriser le débogage USB ? ».');
  }
  if (!lines.some((l) => l.endsWith('\tdevice'))) fail(`État adb inattendu :\n${out}`);
}

function warnIfLocked() {
  adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP');
  const win = adb('shell', 'dumpsys', 'window');
  if (/isKeyguardShowing=true/.test(win)) {
    console.warn('⚠ Téléphone verrouillé : déverrouille-le, la page s\'affichera ensuite.');
  }
}

// Chrome en arrière-plan ne produit plus d'images : la capture bloquerait.
// monkey relance la tâche existante de Chrome (sans recharger l'onglet).
function bringChromeToFront() {
  const focus = adb('shell', 'dumpsys', 'window').match(/mCurrentFocus=.*/)?.[0] ?? '';
  if (focus.includes(CHROME)) return;
  console.log('Chrome n\'est pas au premier plan : je l\'y ramène.');
  adb('shell', 'monkey', '-p', CHROME, '-c', 'android.intent.category.LAUNCHER', '1');
  execFileSync('sleep', ['1']);
}

function open(url = LOCAL_URL) {
  checkDevice();
  adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`);
  console.log(`✓ adb reverse tcp:${PORT} → PC:${PORT}`);
  warnIfLocked();
  // application_id : Chrome réutilise l'onglet ouvert par ce même id au lieu d'en créer un.
  // adb shell recolle les arguments pour le shell du téléphone : l'URL est
  // protégée par des guillemets (sinon un « & » de ?debug&… coupe la commande).
  const urlShell = `'${url.replaceAll("'", "'\\''")}'`;
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', urlShell, '-p', CHROME,
    '--es', 'com.android.browser.application_id', 'alois-ar');
  console.log(`✓ ${url} ouvert dans Chrome sur le téléphone`);
}

async function pickPage(browser, urlPrefix) {
  const pages = browser.contexts().flatMap((c) => c.pages());
  if (pages.length === 0) fail('Aucun onglet ouvert dans Chrome sur le téléphone.');
  const wanted = urlPrefix
    ? (u) => u.startsWith(urlPrefix)
    : (u) => u.startsWith(LOCAL_URL) || u.startsWith(PROD_URL) || u.includes('.workers.dev') || u.includes('.pages.dev');
  // Les onglets localhost d'abord : un vieil onglet de preview peut se dire visible lui aussi.
  const candidates = pages.filter((p) => wanted(p.url()))
    .sort((a, b) => b.url().startsWith(LOCAL_URL) - a.url().startsWith(LOCAL_URL));
  // On ne lit jamais un onglet sans rapport avec le projet.
  if (candidates.length === 0) {
    fail(`Aucun onglet du projet (${urlPrefix ?? `${LOCAL_URL}, ${PROD_URL}, *.workers.dev ou *.pages.dev`}). Lance d'abord npm run phone.`);
  }
  // Préfère l'onglet au premier plan, sinon l'y ramène (la capture d'un onglet masqué bloque).
  for (const p of candidates) {
    const visible = await p.evaluate(() => document.visibilityState).catch(() => 'hidden');
    if (visible === 'visible') return p;
  }
  await candidates[0].bringToFront();
  return candidates[0];
}

async function inspect({ wait, url }) {
  checkDevice();
  warnIfLocked();
  bringChromeToFront();
  adb('forward', `tcp:${CDP_PORT}`, 'localabstract:chrome_devtools_remote');
  let browser;
  try {
    browser = await chromium.connectOverCDP(`http://localhost:${CDP_PORT}`);
  } catch (err) {
    fail(`Connexion CDP impossible (Chrome est-il ouvert sur le téléphone ?) : ${err.message}`);
  }
  const page = await pickPage(browser, url);
  console.log(`Onglet : ${page.url()}`);

  const t0 = Date.now();
  const stamp = () => `+${((Date.now() - t0) / 1000).toFixed(1)}s`;
  // Messages émis avant la connexion (si Chrome les a gardés).
  for (const m of await page.consoleMessages?.() ?? []) {
    console.log(`  [avant] ${m.type().padEnd(7)} ${m.text()}`);
  }
  for (const e of await page.pageErrors?.() ?? []) {
    console.log(`  [avant] pageerror ${e.message}`);
  }
  page.on('console', (m) => console.log(`  ${stamp()} ${m.type().padEnd(7)} ${m.text()}`));
  page.on('pageerror', (e) => console.log(`  ${stamp()} pageerror ${e.message}`));

  console.log(`Écoute de la console pendant ${wait} s…`);
  await new Promise((r) => setTimeout(r, wait * 1000));

  const shot = join(ROOT, 'reports', 'phone.png');
  mkdirSync(dirname(shot), { recursive: true });
  await page.screenshot({ path: shot, timeout: 15000 });
  console.log(`✓ Capture : ${shot}`);
  // Déconnexion sans fermer Chrome sur le téléphone.
  await browser.close();
}

const [cmd, ...rest] = process.argv.slice(2);
const opts = Object.fromEntries(
  rest.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')),
);
const positional = rest.filter((a) => !a.startsWith('--'));

if (cmd === 'open') {
  open(positional[0]);
} else if (cmd === 'inspect') {
  await inspect({ wait: Number(opts.wait ?? 10), url: opts.url });
} else {
  fail('Usage : phone.mjs open [url] | inspect [--wait=10] [--url=<préfixe>]');
}
