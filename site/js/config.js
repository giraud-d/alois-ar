// Réglages de la page, regroupés ici.
// Avec ?debug dans l'URL, chaque valeur peut être surchargée par un paramètre
// du même nom, pour comparer des réglages sur le téléphone sans redéployer :
//   ?debug&filterMinCF=0.0001&filterBeta=10&missTolerance=10&camera=1280x720

const params = new URLSearchParams(location.search);
export const DEBUG = params.has('debug');

export const REGLAGES = {
  // Lissage et tolérances de MindAR (défauts de MindAR 1.2.5 : 0.001, 1000, 5, 5).
  //   filterMinCF     fréquence de coupure au repos (par ms) : plus bas = moins de tremblement, plus de retard
  //   filterBeta      ouverture du filtre quand ça bouge vite : plus haut = moins de retard en mouvement
  //   warmupTolerance images suivies avant d'afficher le tableau
  //   missTolerance   images perdues avant de le masquer
  mindar: {
    filterMinCF: 0.001,
    filterBeta: 1000,
    warmupTolerance: 5,
    missTolerance: 5,
  },
  // Taille idéale demandée à la caméra ({ width, height }), null = sans contrainte
  // comme MindAR (480×640 sur le Pixel 9a).
  camera: null,
  guidage: {
    reculeApres: 6000, // ms de recherche sans tableau avant « Recule un peu »
  },
};

if (DEBUG) {
  for (const cle of Object.keys(REGLAGES.mindar)) {
    if (params.has(cle)) REGLAGES.mindar[cle] = Number(params.get(cle));
  }
  const camera = params.get('camera')?.match(/^(\d+)x(\d+)$/);
  if (camera) REGLAGES.camera = { width: Number(camera[1]), height: Number(camera[2]) };
  if (params.has('reculeApres')) REGLAGES.guidage.reculeApres = Number(params.get('reculeApres'));
}
