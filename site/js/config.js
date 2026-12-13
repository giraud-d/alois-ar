// Réglages de la page, regroupés ici.
// Avec ?debug dans l'URL, chaque valeur peut être surchargée par un paramètre
// du même nom, pour comparer des réglages sur le téléphone sans redéployer :
//   ?debug&filterMinCF=0.0001&filterBeta=10&missTolerance=10&camera=640x480&synchro=0
//   (camera=auto : sans contrainte de taille)
//   ?debug&filtre=mindar (filtre de MindAR) ou &minCF=…&betaRotation=…&betaPosition=…
//   ?debug&champ=45 (champ de vision de la caméra, en degrés sur le grand côté)
//   ?debug&taille=0.8 : vidéo réduite à 80 %, centrée sur la toile ; l'anneau de
//   vraie toile visible autour sert de repère pour juger le calage (mesure seulement)

const params = new URLSearchParams(location.search);
export const DEBUG = params.has('debug');

export const REGLAGES = {
  // Lissage et tolérances de MindAR (défauts de MindAR 1.2.5 : 0.001, 1000, 5, 5).
  // Réglés au jalon 5 sur le Pixel 9a (écran du PC, tableau sur un tiers de la
  // largeur, téléphone à la main) : filterBeta 1 est le meilleur compromis ;
  // filterMinCF plus bas ou filterBeta 1000 font davantage bouger la vidéo.
  //   filterMinCF     fréquence de coupure au repos (par ms) : plus bas = moins de tremblement, plus de retard
  //   filterBeta      ouverture du filtre quand ça bouge vite : plus haut = moins de retard en mouvement
  //   warmupTolerance images suivies avant d'afficher le tableau
  //   missTolerance   images perdues avant de le masquer
  mindar: {
    filterMinCF: 0.001,
    filterBeta: 1,
    warmupTolerance: 5,
    missTolerance: 5,
  },
  // Filtre de pose maison (js/filtre.js) à la place de celui de MindAR, réglé au
  // jalon 8 devant la vraie toile. null = filtre de MindAR (réglages ci-dessus).
  //   minCF         coupure au repos (par ms), pour la rotation et la position
  //   betaRotation  ouverture du filtre quand le tableau tourne
  //   betaPosition  ouverture du filtre quand le tableau se déplace (px de la cible / ms)
  filtre: { minCF: 0.003, betaRotation: 1, betaPosition: 0.01 },
  // Champ de vision de la caméra sur le grand côté de l'image, en degrés.
  // MindAR suppose 45° (sur la hauteur), ce qui donne une focale presque deux
  // fois trop longue pour une caméra de téléphone : la perspective calculée est
  // fausse et la vidéo ne tombe que sur deux coins de la toile sur quatre. Pixel
  // 9a : 73° d’après Android (focale 2694 px sur 4000), 71° mesuré sur la
  // vraie toile (recadrage de stabilisation). La plupart des caméras principales
  // de téléphone font 24 à 26 mm équivalent, soit 69 à 74°.
  champCamera: 71,
  // Afficher l'image caméra que MindAR vient d'analyser plutôt que la plus
  // récente : la vidéo du tableau reste calée sur la toile quand la main bouge.
  synchroImage: true,
  // Taille idéale demandée à la caméra ({ width, height }), null = sans contrainte
  // comme MindAR (480×640 sur le Pixel 9a). 1280×720 : un peu plus stable, suivi
  // ~50 i/s au lieu de ~55 sur le Pixel 9a.
  camera: { width: 1280, height: 720 },
  // Fichier des cibles compilées (surchargeable en ?debug&cibles=… pour comparer).
  cibles: 'assets/targets.mind',
  // Extension de la vidéo au-delà de la cible ({ haut, bas, gauche, droite },
  // fractions de la hauteur ou de la largeur), null = celle de paintings.json.
  // Surcharge ?debug&haut=…&bas=…&gauche=…&droite=… (les côtés absents valent 0).
  extension: null,
  // Échelle de la vidéo sur la toile (1 = toile entière). Mesure seulement.
  taille: 1,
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
  if (params.get('camera') === 'auto') REGLAGES.camera = null;
  if (params.has('synchro')) REGLAGES.synchroImage = params.get('synchro') !== '0';
  if (params.get('filtre') === 'mindar') REGLAGES.filtre = null;
  for (const cle of ['minCF', 'betaRotation', 'betaPosition']) {
    if (REGLAGES.filtre && params.has(cle)) REGLAGES.filtre[cle] = Number(params.get(cle));
  }
  if (params.has('champ')) REGLAGES.champCamera = Number(params.get('champ'));
  if (params.has('cibles')) REGLAGES.cibles = `assets/${params.get('cibles').replace(/[^\w.-]/g, '')}`;
  const cotes = ['haut', 'bas', 'gauche', 'droite'];
  if (cotes.some((c) => params.has(c))) {
    REGLAGES.extension = Object.fromEntries(cotes.map((c) => [c, Number(params.get(c) ?? 0)]));
  }
  if (params.has('taille')) REGLAGES.taille = Number(params.get('taille'));
  if (params.has('reculeApres')) REGLAGES.guidage.reculeApres = Number(params.get('reculeApres'));
}
