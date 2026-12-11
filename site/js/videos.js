// Vidéos des tableaux, créées au premier besoin puis gardées en cache :
// revenir sur un tableau déjà vu ne recharge pas sa vidéo.

import * as THREE from 'three';

const cache = new Map(); // slug → { video, texture }

// Vidéo et texture du tableau, créées au premier appel.
export function obtenir(painting) {
  let entree = cache.get(painting.slug);
  if (entree) return entree;

  console.log(`[videos] chargement ${painting.slug}`);
  const video = document.createElement('video');
  video.src = `assets/paintings/${painting.slug}/loop.mp4`;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';

  const texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace;

  entree = { video, texture };
  cache.set(painting.slug, entree);
  return entree;
}

// Met en pause toutes les vidéos chargées sauf celle du tableau donné.
export function pauserSauf(slug) {
  for (const [autre, { video }] of cache) {
    if (autre !== slug && !video.paused) video.pause();
  }
}
