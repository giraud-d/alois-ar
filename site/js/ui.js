// Guidage du visiteur : un petit automate d'états, affiché à l'écran et
// exposé sur <body> pour les tests et phone:inspect :
//   data-state  accueil | demarrage | scan | recule | trouve | camera-refusee | erreur
//   data-target index du tableau détecté (vide sinon)
//   data-video  playing | paused (vide tant que rien n'a joué)
//   data-chargement  pourcentage téléchargé de targets.mind (vide si inconnu)
//
// accueil → demarrage → scan → (quelques secondes sans tableau) recule
//   demarrage : écran de chargement, en trois phases (libs et targets.mind,
//   caméra, préparation de MindAR)
//                        ↑ perdu       ↓ trouvé (message masqué)
//                        └──────── trouve

import { REGLAGES } from './config.js';

const TEXTES = {
  chargement: 'Chargement des tableaux…',
  camera: 'Ouverture de la caméra…',
  preparation: 'Préparation…',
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
  const chargement = $('chargement');
  const phaseTexte = $('chargement-texte');
  const barre = $('chargement-barre');
  const { dataset } = document.body;
  let minuteur = null;
  let phase = ''; // phase de l'écran de chargement
  let pourcent = null; // téléchargement de targets.mind, null si inconnu

  function etat(nom, texte = '') {
    clearTimeout(minuteur);
    minuteur = null;
    dataset.state = nom;
    guidage.textContent = texte;
    guidage.hidden = !texte;
    chargement.hidden = nom !== 'demarrage';
  }

  // Phase de l'écran de chargement. La barre ne s'affiche que pendant le
  // téléchargement, en octets de targets.mind (indéterminée sans Content-Length).
  function afficherPhase(nom) {
    phase = nom;
    const avecPourcent = nom === 'chargement' && pourcent !== null;
    phaseTexte.textContent = TEXTES[nom] + (avecPourcent ? ` ${pourcent} %` : '');
    barre.hidden = nom !== 'chargement';
    if (pourcent !== null) barre.value = pourcent / 100;
    else barre.removeAttribute('value');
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
  dataset.chargement = '';
  etat('accueil');

  return {
    // Le bouton « Commencer » appelle demarrer().
    surCommencer(demarrer) {
      bouton.addEventListener('click', demarrer);
    },
    // Clic sur « Commencer » : écran de chargement (libs, targets.mind).
    ouverture() {
      bouton.disabled = true;
      accueil.hidden = true;
      etat('demarrage');
      afficherPhase('chargement');
    },
    camera() {
      afficherPhase('camera');
    },
    // Caméra ouverte, téléchargement de targets.mind pas forcément fini.
    chargement() {
      afficherPhase('chargement');
    },
    preparation() {
      afficherPhase('preparation');
    },
    // Avancement du téléchargement de targets.mind (total = 0 : inconnu).
    progression(recu, total) {
      pourcent = total > 0 ? Math.floor((100 * recu) / total) : null;
      dataset.chargement = pourcent ?? '';
      if (phase === 'chargement') afficherPhase('chargement');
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
