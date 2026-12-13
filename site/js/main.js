// Démarrage. Dès l'ouverture de la page, en parallèle et pendant que le
// visiteur lit l'accueil : import de ar.js (three + MindAR, depuis le CDN) et
// téléchargement de targets.mind. « Commencer » lance MindAR sur tous les
// tableaux de paintings.json. Les états affichés et exposés sur <body> sont
// décrits dans ui.js.

import { creerUI } from './ui.js';
import { DEBUG, REGLAGES } from './config.js';

const TARGETS = REGLAGES.cibles;
// Temps en console depuis l'ouverture de la page (même origine que dans ar.js).
const secondes = () => (performance.now() / 1000).toFixed(1);

const conteneur = document.getElementById('ar');
const ui = creerUI();

// Télécharge targets.mind par morceaux (progression : ui.progression) et le
// rend en URL blob pour MindAR. Le fetch de MindAR 1.2.5 (addImageTargets) ne
// rejette jamais en cas d'échec : la page resterait bloquée sans message.
async function telechargerCibles() {
  const reponse = await fetch(TARGETS);
  if (!reponse.ok) throw new TypeError(`${TARGETS} : HTTP ${reponse.status}`);
  // Compressé, Content-Length ne compte pas les octets lus : total inconnu.
  const compresse = reponse.headers.has('Content-Encoding');
  const total = compresse ? 0 : Number(reponse.headers.get('Content-Length')) || 0;
  const lecteur = reponse.body.getReader();
  const morceaux = [];
  let recu = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    morceaux.push(value);
    recu += value.length;
    ui.progression(recu, total);
  }
  ui.progression(recu, recu);
  console.log(`[page] cibles en ${secondes()} s (${(recu / 1e6).toFixed(1)} Mo)`);
  return URL.createObjectURL(new Blob(morceaux));
}

const libs = import('./ar.js').then((module) => {
  console.log(`[page] libs en ${secondes()} s`);
  return module;
});
const cibles = telechargerCibles();
// Rejets traités au clic ; évite « unhandled rejection » avant.
libs.catch(() => {});
cibles.catch(() => {});

async function commencer() {
  ui.ouverture();
  try {
    const [{ demarrerAR }, paintings] = await Promise.all([
      libs,
      fetch('assets/paintings.json').then((r) => r.json()),
    ]);
    const mindar = await demarrerAR({ conteneur, paintings, ui, cibles });
    console.log(`[page] MindAR prêt en ${secondes()} s`);
    if (DEBUG) (await import('./debug.js')).demarrerDebug({ mindar, paintings });
  } catch (err) {
    console.error(`[page] échec du démarrage : ${err?.name ?? ''} ${err?.message ?? err}`);
    conteneur.replaceChildren();
    ui.erreur(err);
  }
}

ui.surCommencer(commencer);
console.log('[page] prête');
