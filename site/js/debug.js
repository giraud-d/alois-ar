// Overlay ?debug : tableau détecté, FPS du suivi (tours de MindAR) et du
// rendu, caméra, réglages actifs et tremblement. Le même résumé part dans la
// console toutes les 2 s (lisible par npm run phone:inspect).
//
// Position à l'écran d'un coin du tableau (capte translation, rotation et
// échelle), en px CSS, sur la dernière seconde de suivi :
//   à-coups  écart à une moyenne glissante (~150 ms) : le bruit rapide, sans
//            le mouvement lent de la main. C'est le chiffre du tremblement,
//            mesurable téléphone à la main.
//   écart    écart-type de la position : tremblement + mouvement de la main.

import { Matrix4, Vector3 } from 'three';
import { REGLAGES } from './config.js';

const FENETRE = 1000; // ms

function variance(valeurs) {
  const n = valeurs.length;
  const moyenne = valeurs.reduce((a, b) => a + b, 0) / n;
  return valeurs.reduce((a, v) => a + (v - moyenne) ** 2, 0) / n;
}

// Écart-type 2D (px) des points [{ x, y }].
function dispersion(points) {
  if (points.length < 5) return null;
  return Math.sqrt(variance(points.map((p) => p.x)) + variance(points.map((p) => p.y)));
}

// Moyenne quadratique (px) de l'écart de chaque point à la moyenne des
// DEMI_FENETRE points de part et d'autre : retire le mouvement lent de la main
// et les saccades dues aux images caméra traitées deux fois (le suivi tourne
// plus vite que la caméra), garde le bruit rapide.
const DEMI_FENETRE = 4;
function acoups(points) {
  const n = points.length;
  if (n < 2 * DEMI_FENETRE + 3) return null;
  let somme = 0;
  for (let i = DEMI_FENETRE; i < n - DEMI_FENETRE; i++) {
    let mx = 0;
    let my = 0;
    for (let j = i - DEMI_FENETRE; j <= i + DEMI_FENETRE; j++) {
      mx += points[j].x;
      my += points[j].y;
    }
    mx /= 2 * DEMI_FENETRE + 1;
    my /= 2 * DEMI_FENETRE + 1;
    somme += (points[i].x - mx) ** 2 + (points[i].y - my) ** 2;
  }
  return Math.sqrt(somme / (n - 2 * DEMI_FENETRE));
}

// Journal de pose (window.__journal), lu par npm run phone:record pour
// l'analyse hors ligne. Une entrée par passage dans le filtre de MindAR (un
// tour de suivi où le tableau est affiché) :
//   t      performance.now() ; img numéro de l'image caméra analysée
//          (controller.imageLue, deux tours sur la même image = même img)
//   brut   matrice de pose avant le filtre (16 nombres, repère MindAR)
//   coinsBrut / coinsFiltre  4 coins de la toile à l'écran (px CSS : haut
//          gauche, haut droit, bas droit, bas gauche), sans et avec le filtre
const JOURNAL_MAX = 6000; // ~2 min de suivi
function journaliser({ mindar, paintings }) {
  const { controller, video } = mindar;
  const journal = []; // imageLue : cf. suivreImagesCamera dans ar.js
  window.__journal = journal;

  const m = new Matrix4();
  const coins = (pose, i) => {
    m.fromArray(pose).multiply(mindar.postMatrixs[i]);
    const h = paintings[i].height / paintings[i].width / 2;
    const { clientWidth: l, clientHeight: H } = mindar.renderer.domElement;
    return [[-0.5, h], [0.5, h], [0.5, -h], [-0.5, -h]].flatMap(([x, y]) => {
      v.set(x, y, 0).applyMatrix4(m).project(mindar.camera);
      return [+(((v.x + 1) / 2) * l).toFixed(2), +(((1 - v.y) / 2) * H).toFixed(2)];
    });
  };
  const v = new Vector3();
  const rond = (a) => a.map((x) => +x.toPrecision(7));

  controller.trackingStates.forEach((etat, i) => {
    const filtrer = etat.filter.filter.bind(etat.filter);
    etat.filter.filter = (t, brut) => {
      const filtre = filtrer(t, brut);
      journal.push({
        t: +performance.now().toFixed(1), img: controller.imageLue.n, mt: +(controller.imageLue.t / 1000).toFixed(4), i,
        brut: rond(brut), coinsBrut: coins(brut, i), coinsFiltre: coins(filtre, i),
      });
      if (journal.length > JOURNAL_MAX) journal.splice(0, journal.length - JOURNAL_MAX);
      return filtre;
    };
  });
  window.__journalMeta = {
    projection: rond(mindar.camera.projectionMatrix.elements),
    postMatrixs: mindar.postMatrixs.map((p) => rond(p.elements)),
    ecran: { l: mindar.renderer.domElement.clientWidth, h: mindar.renderer.domElement.clientHeight, dpr: devicePixelRatio },
    camera: { l: video.videoWidth, h: video.videoHeight },
    rvfc: !!video.requestVideoFrameCallback,
    reglages: REGLAGES,
  };
}

export function demarrerDebug({ mindar, paintings }) {
  const panneau = document.createElement('pre');
  panneau.id = 'debug';
  Object.assign(panneau.style, {
    position: 'fixed', top: 'env(safe-area-inset-top)', left: '0', zIndex: '20', margin: '0',
    padding: '0.4rem 0.6rem', font: '12px/1.35 ui-monospace, monospace',
    background: 'rgba(0, 0, 0, 0.6)', color: '#fff', pointerEvents: 'none',
  });
  document.body.append(panneau);

  // FPS du suivi : un tour de la boucle de MindAR = un message processDone.
  let tours = 0;
  const { controller } = mindar;
  const onUpdate = controller.onUpdate;
  controller.onUpdate = (data) => {
    if (data.type === 'processDone') tours += 1;
    onUpdate(data);
  };

  // FPS du rendu.
  let images = 0;
  const compter = () => { images += 1; requestAnimationFrame(compter); };
  requestAnimationFrame(compter);

  // Positions à l'écran d'un coin du tableau suivi, à chaque tour de suivi.
  let echantillons = []; // { t, x, y }
  const v = new Vector3();
  const versEcran = (anchor, x, y) => {
    v.set(x, y, 0).applyMatrix4(anchor.group.matrix).project(mindar.camera);
    const { clientWidth: l, clientHeight: h } = mindar.renderer.domElement;
    return { x: ((v.x + 1) / 2) * l, y: ((1 - v.y) / 2) * h };
  };
  mindar.anchors.forEach((anchor, i) => {
    const demiHauteur = paintings[i].height / paintings[i].width / 2;
    anchor.onTargetUpdate = () => {
      if (!anchor.visible) return;
      echantillons.push({ t: performance.now(), ...versEcran(anchor, 0.5, demiHauteur) });
    };
  });

  journaliser({ mindar, paintings });

  const { videoWidth, videoHeight } = mindar.video;
  const { filterMinCF, filterBeta, warmupTolerance, missTolerance } = REGLAGES.mindar;
  const { filtre } = REGLAGES;
  const reglages = (filtre
    ? `filtre minCF ${filtre.minCF} · βrot ${filtre.betaRotation} · βpos ${filtre.betaPosition}`
    : `filtre MindAR · filterMinCF ${filterMinCF} · filterBeta ${filterBeta}`)
    + ` · warmup ${warmupTolerance} · miss ${missTolerance}`;
  const px = (d) => (d === null ? '–' : `${d.toFixed(1)} px`);

  let depuis = performance.now();
  let suivi = 0;
  let rendu = 0;
  let dernierLog = 0;
  setInterval(() => {
    const maintenant = performance.now();
    const duree = (maintenant - depuis) / 1000;
    suivi = Math.round(tours / duree);
    rendu = Math.round(images / duree);
    tours = 0;
    images = 0;
    depuis = maintenant;

    echantillons = echantillons.filter((e) => maintenant - e.t <= FENETRE);
    const { state, target } = document.body.dataset;
    const visible = target !== '' && target !== undefined;
    const tremblement = visible ? acoups(echantillons) : null;
    const ecart = visible ? dispersion(echantillons) : null;
    const tableau = visible ? `tableau ${target} (${paintings[target].slug})` : 'aucun tableau';
    const resume = `${tableau} · suivi ${suivi} i/s · rendu ${rendu} i/s · à-coups ${px(tremblement)} · écart ${px(ecart)}`;

    panneau.textContent = [
      `${tableau} · état ${state}`,
      `suivi ${suivi} i/s · rendu ${rendu} i/s`,
      `à-coups ${px(tremblement)} · écart ${px(ecart)}`,
      `caméra ${videoWidth}x${videoHeight}`,
      reglages,
    ].join('\n');
    if (maintenant - dernierLog >= 2000) {
      dernierLog = maintenant;
      console.log(`[debug] ${resume}`);
    }
  }, 500);

  console.log(`[debug] actif · caméra ${videoWidth}x${videoHeight} · ${reglages}`);
}
