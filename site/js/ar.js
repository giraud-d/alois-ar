// MindAR + three.js : un anchor par tableau de paintings.json (même ordre que
// targets.mind), la boucle vidéo du tableau détecté plaquée sur la toile.

import * as THREE from 'three';
import { MindARThree } from 'mindar-image-three';
import { obtenir, pauserSauf } from './videos.js';
import { REGLAGES } from './config.js';

const TARGETS = 'assets/targets.mind';

// Démarre la caméra et le suivi. onEtat({ etat, cible, video }) est appelé
// à chaque changement : etat 'scan' ou 'trouve', cible = index du tableau,
// video 'playing' ou 'paused' (vidéo de la cible courante).
export async function demarrerAR({ conteneur, paintings, onEtat }) {
  const mindar = new MindARThree({
    container: conteneur,
    imageTargetSrc: TARGETS,
    maxTrack: 1,
    ...REGLAGES.mindar,
    uiLoading: 'no',
    uiScanning: 'no',
    uiError: 'no',
  });
  const { renderer, scene, camera } = mindar;

  let etat = { etat: 'scan', cible: null, video: null };
  const signaler = (changement) => {
    etat = { ...etat, ...changement };
    onEtat(etat);
  };

  // Vidéo du tableau i, créée (avec son plan) au premier targetFound.
  const prepares = new Set();
  function preparer(i, anchor) {
    const painting = paintings[i];
    const { video, texture } = obtenir(painting);
    if (prepares.has(i)) return video;
    prepares.add(i);

    // Unité de l'anchor MindAR = largeur de la cible, déjà centrée sur elle.
    anchor.group.add(new THREE.Mesh(
      new THREE.PlaneGeometry(1, painting.height / painting.width),
      new THREE.MeshBasicMaterial({ map: texture }),
    ));
    // Seule la vidéo de la cible courante pilote data-video : la pause tardive
    // de l'ancien tableau n'écrase pas l'état du nouveau.
    video.addEventListener('playing', () => {
      console.log(`[ar] lecture ${painting.slug}`);
      if (etat.cible === i) signaler({ video: 'playing' });
    });
    video.addEventListener('pause', () => {
      console.log(`[ar] pause ${painting.slug}`);
      if (etat.cible === i) signaler({ video: 'paused' });
    });
    return video;
  }

  paintings.forEach((painting, i) => {
    const anchor = mindar.addAnchor(i);
    anchor.onTargetFound = () => {
      console.log(`[ar] trouvé ${i} (${painting.slug})`);
      const video = preparer(i, anchor);
      pauserSauf(painting.slug);
      signaler({ etat: 'trouve', cible: i, video: video.paused ? 'paused' : 'playing' });
      video.play().catch((err) => console.error(`[ar] lecture impossible : ${err.name} ${err.message}`));
    };
    anchor.onTargetLost = () => {
      console.log(`[ar] perdu ${i} (${painting.slug})`);
      obtenir(painting).video.pause();
      signaler({ etat: 'scan', cible: null, video: 'paused' });
    };
  });

  console.log(`[ar] démarrage MindAR (${paintings.length} tableaux)`);
  await mindar.start();
  const { videoWidth, videoHeight } = conteneur.querySelector('video');
  console.log(`[ar] suivi actif, caméra ${videoWidth}x${videoHeight}`);
  renderer.setAnimationLoop(() => renderer.render(scene, camera));
  signaler({});
}
