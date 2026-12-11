// Démarrage : bouton « Commencer » → MindAR sur tous les tableaux de paintings.json.
// Les états affichés et exposés sur <body> sont décrits dans ui.js.

import { demarrerAR } from './ar.js';
import { creerUI } from './ui.js';
import { DEBUG } from './config.js';

const conteneur = document.getElementById('ar');
const ui = creerUI();

async function commencer() {
  ui.ouverture();
  try {
    const reponse = await fetch('assets/paintings.json');
    const paintings = await reponse.json();
    const mindar = await demarrerAR({ conteneur, paintings, ui });
    if (DEBUG) (await import('./debug.js')).demarrerDebug({ mindar, paintings });
  } catch (err) {
    console.error(`[page] échec du démarrage : ${err?.name ?? ''} ${err?.message ?? err}`);
    conteneur.replaceChildren();
    ui.erreur(err);
  }
}

ui.surCommencer(commencer);
console.log('[page] prête');
