// MindAR + three.js : un anchor par tableau de paintings.json (même ordre que
// targets.mind), la boucle vidéo du tableau détecté plaquée sur la toile.

import * as THREE from 'three';
import { MindARThree } from 'mindar-image-three';
import { obtenir, pauserSauf } from './videos.js';
import { REGLAGES } from './config.js';
import { FiltrePose } from './filtre.js';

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

// Affiche l'image que MindAR vient d'analyser au lieu de la vidéo caméra en
// direct : sinon l'écran montre une image plus récente que celle qui a servi à
// placer le tableau, et la vidéo glisse sur la toile au moindre mouvement de
// la main. L'image est copiée quand le suivi la lit (inputLoader.loadInput)
// et affichée à la fin du tour (processDone), quand sa position est publiée.
function synchroniserImage(mindar) {
  const { video, controller } = mindar;
  const fabriquer = () => {
    const c = document.createElement('canvas');
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    return c;
  };
  const tampon = fabriquer();
  const ecran = fabriquer();
  const ctxTampon = tampon.getContext('2d');
  const ctxEcran = ecran.getContext('2d');
  const caler = () => {
    for (const prop of ['position', 'top', 'left', 'width', 'height', 'zIndex']) ecran.style[prop] = video.style[prop];
  };
  caler();
  window.addEventListener('resize', caler); // après celui de MindAR, qui recalcule la vidéo
  video.after(ecran);
  video.style.visibility = 'hidden';

  const charger = controller.inputLoader.loadInput.bind(controller.inputLoader);
  controller.inputLoader.loadInput = (input) => {
    ctxTampon.drawImage(input, 0, 0);
    return charger(input);
  };
  const onUpdate = controller.onUpdate;
  controller.onUpdate = (data) => {
    onUpdate(data);
    if (data.type === 'processDone') ctxEcran.drawImage(tampon, 0, 0);
  };
}

// Remplace la focale supposée par MindAR (champ vertical de 45°) par celle de
// REGLAGES.champCamera, sur le grand côté de l'image. MindARThree._startAR crée
// le Controller, appelle resize() (qui règle la caméra three.js d'après
// controller.projectionMatrix), puis addImageTargets, qui transmet
// projectionTransform au tracker et au worker de détection : on corrige donc la
// focale au premier resize(), avant tout le reste. projectionTransform est
// modifié en place, la matrice three.js recalculée par MindAR.
function corrigerFocale(mindar) {
  const resize = mindar.resize.bind(mindar);
  let fait = false;
  mindar.resize = () => {
    const { controller } = mindar;
    if (!fait && controller) {
      fait = true;
      const { inputWidth: l, inputHeight: h, projectionTransform: k, projectionMatrix: p } = controller;
      const f = Math.max(l, h) / 2 / Math.tan((REGLAGES.champCamera * Math.PI) / 360);
      k[0][0] = f;
      k[1][1] = f;
      const near = p[14] / (p[10] - 1);
      const far = p[14] / (p[10] + 1);
      controller.projectionMatrix = controller._glProjectionMatrix({
        projectionTransform: k, width: l, height: h, near, far,
      });
      console.log(`[ar] focale ${f.toFixed(0)} px (champ ${REGLAGES.champCamera}° sur ${Math.max(l, h)} px)`);
    }
    resize();
  };
}

// Numéro et instant (ms) de l'image caméra que lit le tour de suivi en cours,
// dans controller.imageLue : le suivi tourne plus vite que la caméra et
// retraite parfois la même image. Sans requestVideoFrameCallback, chaque tour
// compte comme une image nouvelle.
function suivreImagesCamera(mindar) {
  const { video, controller } = mindar;
  let presentee = { n: 0, t: 0 };
  if (video.requestVideoFrameCallback) {
    const suivante = (_, meta) => {
      presentee = { n: meta.presentedFrames, t: meta.mediaTime * 1000 };
      video.requestVideoFrameCallback(suivante);
    };
    video.requestVideoFrameCallback(suivante);
  }
  let tours = 0;
  controller.imageLue = { n: 0, t: 0 };
  const charger = controller.inputLoader.loadInput.bind(controller.inputLoader);
  controller.inputLoader.loadInput = (input) => {
    tours += 1;
    controller.imageLue = video.requestVideoFrameCallback ? presentee : { n: tours, t: performance.now() };
    return charger(input);
  };
}

// Démarre la caméra et le suivi, renvoie l'instance MindARThree.
// ui : l'automate de js/ui.js (camera, chargement, preparation, scan, trouve, perdu, video).
// cibles : promesse de l'URL (blob) de targets.mind, téléchargé par main.js.
export async function demarrerAR({ conteneur, paintings, ui, cibles }) {
  const mindar = new MindARThree({
    container: conteneur,
    imageTargetSrc: null, // fixé quand cibles est résolu
    maxTrack: 1,
    ...REGLAGES.mindar,
    uiLoading: 'no',
    uiScanning: 'no',
    uiError: 'no',
  });
  // La caméra s'ouvre sans attendre la fin du téléchargement de targets.mind.
  mindar._startVideo = async () => {
    ui.camera();
    await ouvrirCamera(mindar);
    console.log(`[ar] caméra ouverte en ${(performance.now() / 1000).toFixed(1)} s`);
    ui.chargement();
    mindar.imageTargetSrc = await cibles;
    ui.preparation();
  };
  if (REGLAGES.champCamera) corrigerFocale(mindar);
  const { renderer, scene, camera } = mindar;

  let cible = null; // index du tableau suivi
  let detecteA = 0; // performance.now() de la dernière détection

  // Vidéo du tableau i, créée (avec son plan) au premier targetFound.
  const prepares = new Set();
  function preparer(i, anchor) {
    const painting = paintings[i];
    const { video, texture } = obtenir(painting);
    if (prepares.has(i)) return video;
    prepares.add(i);

    // Unité de l'anchor MindAR = largeur de la cible, déjà centrée sur elle.
    // extension : ce qu'il faut ajouter à la cible de chaque côté pour couvrir
    // la toile, quand la vidéo n'en montre pas les bords (elle est étirée
    // d'autant). haut et bas en fraction de la hauteur, gauche et droite de la largeur.
    const hauteur = painting.height / painting.width;
    const { haut = 0, bas = 0, gauche = 0, droite = 0 } = REGLAGES.extension ?? painting.extension ?? {};
    const plan = new THREE.Mesh(
      new THREE.PlaneGeometry(1 + gauche + droite, hauteur * (1 + haut + bas)),
      new THREE.MeshBasicMaterial({ map: texture }),
    );
    plan.position.set((droite - gauche) / 2, (hauteur * (haut - bas)) / 2, 0);
    plan.scale.setScalar(REGLAGES.taille);
    anchor.group.add(plan);
    // Seule la vidéo de la cible courante pilote data-video : la pause tardive
    // de l'ancien tableau n'écrase pas l'état du nouveau.
    video.addEventListener('playing', () => {
      console.log(`[ar] lecture ${painting.slug} (${Math.round(performance.now() - detecteA)} ms après la détection)`);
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
      detecteA = performance.now();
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

  console.log(`[ar] démarrage MindAR (${paintings.length} tableaux)`, JSON.stringify(REGLAGES.mindar), 'filtre', JSON.stringify(REGLAGES.filtre ?? 'mindar'));
  try {
    await mindar.start();
  } catch (err) {
    mindar.video?.srcObject?.getTracks().forEach((piste) => piste.stop());
    throw err;
  }
  suivreImagesCamera(mindar);
  if (REGLAGES.filtre) {
    const { controller } = mindar;
    for (const etat of controller.trackingStates) {
      etat.filter = new FiltrePose(REGLAGES.filtre, () => controller.imageLue);
    }
  }
  if (REGLAGES.synchroImage) synchroniserImage(mindar);
  const { videoWidth, videoHeight } = mindar.video;
  console.log(`[ar] suivi actif, caméra ${videoWidth}x${videoHeight}, image synchronisée : ${REGLAGES.synchroImage}`);
  renderer.setAnimationLoop(() => renderer.render(scene, camera));
  ui.scan();
  return mindar;
}
