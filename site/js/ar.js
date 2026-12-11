// MindAR + three.js : un anchor par tableau de paintings.json (même ordre que
// targets.mind), la boucle vidéo du tableau détecté plaquée sur la toile.

import * as THREE from 'three';
import { MindARThree } from 'mindar-image-three';
import { obtenir, pauserSauf } from './videos.js';
import { REGLAGES } from './config.js';

const TARGETS = 'assets/targets.mind';

// Remplace MindARThree._startVideo (mind-ar 1.2.5, version figée par
// l'importmap) : l'original rejette sans l'erreur de getUserMedia, ce qui
// empêche de reconnaître une caméra refusée (NotAllowedError), et ne demande
// aucune taille d'image. Même vidéo que l'original, sinon.
async function ouvrirCamera(mindar) {
  const video = document.createElement('video');
  video.setAttribute('autoplay', '');
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  Object.assign(video.style, { position: 'absolute', top: '0px', left: '0px', zIndex: '-2' });
  mindar.video = video;
  mindar.container.appendChild(video);

  const contraintes = { facingMode: 'environment' };
  if (REGLAGES.camera) {
    contraintes.width = { ideal: REGLAGES.camera.width };
    contraintes.height = { ideal: REGLAGES.camera.height };
  }
  const flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: contraintes });
  await new Promise((resolve) => {
    video.addEventListener('loadedmetadata', resolve, { once: true });
    video.srcObject = flux;
  });
  video.setAttribute('width', video.videoWidth);
  video.setAttribute('height', video.videoHeight);
}

// Démarre la caméra et le suivi, renvoie l'instance MindARThree.
// ui : l'automate de js/ui.js (chargement, scan, trouve, perdu, video).
export async function demarrerAR({ conteneur, paintings, ui }) {
  const mindar = new MindARThree({
    container: conteneur,
    imageTargetSrc: TARGETS,
    maxTrack: 1,
    ...REGLAGES.mindar,
    uiLoading: 'no',
    uiScanning: 'no',
    uiError: 'no',
  });
  mindar._startVideo = async () => {
    await ouvrirCamera(mindar);
    ui.chargement();
  };
  const { renderer, scene, camera } = mindar;

  let cible = null; // index du tableau suivi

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
      if (cible === i) ui.video('playing');
    });
    video.addEventListener('pause', () => {
      console.log(`[ar] pause ${painting.slug}`);
      if (cible === i) ui.video('paused');
    });
    return video;
  }

  paintings.forEach((painting, i) => {
    const anchor = mindar.addAnchor(i);
    anchor.onTargetFound = () => {
      console.log(`[ar] trouvé ${i} (${painting.slug})`);
      const video = preparer(i, anchor);
      pauserSauf(painting.slug);
      cible = i;
      ui.trouve(i, video.paused ? 'paused' : 'playing');
      video.play().catch((err) => console.error(`[ar] lecture impossible : ${err.name} ${err.message}`));
    };
    anchor.onTargetLost = () => {
      console.log(`[ar] perdu ${i} (${painting.slug})`);
      obtenir(painting).video.pause();
      if (cible !== i) return;
      cible = null;
      ui.perdu();
    };
  });

  console.log(`[ar] démarrage MindAR (${paintings.length} tableaux)`, JSON.stringify(REGLAGES.mindar));
  try {
    await mindar.start();
  } catch (err) {
    mindar.video?.srcObject?.getTracks().forEach((piste) => piste.stop());
    throw err;
  }
  const { videoWidth, videoHeight } = mindar.video;
  console.log(`[ar] suivi actif, caméra ${videoWidth}x${videoHeight}`);
  renderer.setAnimationLoop(() => renderer.render(scene, camera));
  ui.scan();
  return mindar;
}
