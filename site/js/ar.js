// MindAR + three.js : un tableau, sa boucle vidéo plaquée sur la toile.

import * as THREE from 'three';
import { MindARThree } from 'mindar-image-three';

const TARGETS = 'assets/targets.mind';

// Démarre la caméra et le suivi. onEtat({ etat, cible, video }) est appelé
// à chaque changement : etat 'scan' ou 'trouve', video 'playing' ou 'paused'.
export async function demarrerAR({ conteneur, painting, onEtat }) {
  const mindar = new MindARThree({
    container: conteneur,
    imageTargetSrc: TARGETS,
    maxTrack: 1,
    uiScanning: 'no',
  });
  const { renderer, scene, camera } = mindar;

  const video = document.createElement('video');
  video.src = `assets/paintings/${painting.slug}/loop.mp4`;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';

  const texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace;
  // Unité de l'anchor MindAR = largeur de la cible, déjà centrée sur elle.
  const plan = new THREE.Mesh(
    new THREE.PlaneGeometry(1, painting.height / painting.width),
    new THREE.MeshBasicMaterial({ map: texture }),
  );

  let etat = { etat: 'scan', cible: null, video: null };
  const signaler = (changement) => {
    etat = { ...etat, ...changement };
    onEtat(etat);
  };
  video.addEventListener('playing', () => {
    console.log(`[ar] lecture ${painting.slug}`);
    signaler({ video: 'playing' });
  });
  video.addEventListener('pause', () => {
    console.log(`[ar] pause ${painting.slug}`);
    signaler({ video: 'paused' });
  });

  const anchor = mindar.addAnchor(0);
  anchor.group.add(plan);
  anchor.onTargetFound = () => {
    console.log(`[ar] trouvé 0 (${painting.slug})`);
    signaler({ etat: 'trouve', cible: 0 });
    video.play().catch((err) => console.error(`[ar] lecture impossible : ${err.name} ${err.message}`));
  };
  anchor.onTargetLost = () => {
    console.log(`[ar] perdu 0 (${painting.slug})`);
    signaler({ etat: 'scan', cible: null });
    video.pause();
  };

  console.log('[ar] démarrage MindAR');
  await mindar.start();
  const { videoWidth, videoHeight } = conteneur.querySelector('video');
  console.log(`[ar] suivi actif, caméra ${videoWidth}x${videoHeight}`);
  renderer.setAnimationLoop(() => renderer.render(scene, camera));
  signaler({});
}
