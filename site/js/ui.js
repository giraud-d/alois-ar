// Guidage du visiteur : un petit automate d'états, affiché à l'écran et
// exposé sur <body> pour les tests et phone:inspect :
//   data-state  accueil | demarrage | scan | recule | trouve | camera-refusee | erreur
//   data-target index du tableau détecté (vide sinon)
//   data-video  playing | paused (vide tant que rien n'a joué)
//
// accueil → demarrage → scan → (quelques secondes sans tableau) recule
//                        ↑ perdu       ↓ trouvé (message masqué)
//                        └──────── trouve

import { REGLAGES } from './config.js';

const TEXTES = {
  ouverture: 'Ouverture de la caméra…',
  chargement: 'Chargement des tableaux…',
  scan: 'Pointe un tableau',
  recule: 'Recule un peu pour voir tout le tableau',
};

const $ = (id) => document.getElementById(id);

export function creerUI() {
  const accueil = $('accueil');
  const bouton = $('commencer');
  const guidage = $('guidage');
  const refus = $('camera-refusee');
  const erreur = $('erreur');
  const { dataset } = document.body;
  let minuteur = null;

  function etat(nom, texte = '') {
    clearTimeout(minuteur);
    minuteur = null;
    dataset.state = nom;
    guidage.textContent = texte;
    guidage.hidden = !texte;
  }

  function chercher() {
    etat('scan', TEXTES.scan);
    minuteur = setTimeout(() => etat('recule', TEXTES.recule), REGLAGES.guidage.reculeApres);
  }

  for (const b of document.querySelectorAll('[data-reessayer]')) {
    b.addEventListener('click', () => location.reload());
  }

  dataset.target = '';
  dataset.video = '';
  etat('accueil');

  return {
    // Le bouton « Commencer » appelle demarrer().
    surCommencer(demarrer) {
      bouton.addEventListener('click', demarrer);
    },
    ouverture() {
      bouton.disabled = true;
      accueil.hidden = true;
      etat('demarrage', TEXTES.ouverture);
    },
    chargement() {
      etat('demarrage', TEXTES.chargement);
    },
    scan: chercher,
    trouve(cible, video) {
      etat('trouve');
      dataset.target = cible;
      dataset.video = video;
    },
    perdu() {
      dataset.target = '';
      dataset.video = 'paused';
      chercher();
    },
    video(etatVideo) {
      dataset.video = etatVideo;
    },
    // Échec du démarrage : caméra refusée (NotAllowedError) ou autre.
    erreur(err) {
      const nom = err?.name ?? '';
      if (nom === 'NotAllowedError') {
        etat('camera-refusee');
        refus.hidden = false;
        return;
      }
      etat('erreur');
      $('erreur-texte').textContent = {
        NotReadableError: 'La caméra est utilisée par une autre application. Ferme-la, puis réessaie.',
        NotFoundError: "Aucune caméra n'a été trouvée sur ce téléphone.",
        OverconstrainedError: "Aucune caméra n'a été trouvée sur ce téléphone.",
      }[nom] ?? 'Vérifie ta connexion à Internet, puis réessaie.';
      erreur.hidden = false;
    },
  };
}
