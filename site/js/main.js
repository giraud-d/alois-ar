// Démarrage : bouton « Commencer » → MindAR sur tous les tableaux de paintings.json.
// L'état est exposé sur <body> pour les tests et phone:inspect :
//   data-state  accueil | demarrage | scan | trouve | erreur
//   data-target index du tableau détecté (vide sinon)
//   data-video  playing | paused (vide tant que rien n'a joué)

import { demarrerAR } from './ar.js';

const conteneur = document.getElementById('ar');
const accueil = document.getElementById('accueil');
const bouton = document.getElementById('commencer');
const message = document.getElementById('message');

function exposer({ etat, cible = null, video = null }) {
  const { dataset } = document.body;
  dataset.state = etat;
  dataset.target = cible ?? '';
  dataset.video = video ?? '';
}

async function commencer() {
  bouton.disabled = true;
  message.textContent = '';
  exposer({ etat: 'demarrage' });
  try {
    const reponse = await fetch('assets/paintings.json');
    const paintings = await reponse.json();
    accueil.hidden = true;
    await demarrerAR({ conteneur, paintings, onEtat: exposer });
  } catch (err) {
    // MindAR rejette sans détail si la caméra est refusée.
    console.error(`[page] échec du démarrage : ${err?.name ?? ''} ${err?.message ?? err}`);
    exposer({ etat: 'erreur' });
    conteneur.replaceChildren();
    accueil.hidden = false;
    message.textContent = 'Impossible de démarrer. Vérifie que la caméra est autorisée pour ce site, puis recharge la page.';
  }
}

exposer({ etat: 'accueil' });
bouton.addEventListener('click', commencer);
console.log('[page] prête');
