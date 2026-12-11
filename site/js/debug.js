// Overlay ?debug : tableau détecté, FPS du suivi (tours de MindAR) et du
// rendu, caméra, réglages actifs et tremblement. Le même résumé part dans la
// console toutes les 2 s (lisible par npm run phone:inspect).
//
// Tremblement : écart-type, en px CSS, de la position à l'écran du centre et
// d'un coin du tableau sur la dernière seconde. Téléphone tenu immobile, c'est
// le chiffre à faire baisser (le coin capte aussi rotation et échelle).

import { Vector3 } from 'three';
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

  // Positions à l'écran du centre et d'un coin du tableau suivi.
  let echantillons = []; // { t, centre, coin }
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
      echantillons.push({ t: performance.now(), centre: versEcran(anchor, 0, 0), coin: versEcran(anchor, 0.5, demiHauteur) });
    };
  });

  const { videoWidth, videoHeight } = mindar.video;
  const { filterMinCF, filterBeta, warmupTolerance, missTolerance } = REGLAGES.mindar;
  const reglages = `filterMinCF ${filterMinCF} · filterBeta ${filterBeta} · warmup ${warmupTolerance} · miss ${missTolerance}`;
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
    const centre = visible ? dispersion(echantillons.map((e) => e.centre)) : null;
    const coin = visible ? dispersion(echantillons.map((e) => e.coin)) : null;
    const tableau = visible ? `tableau ${target} (${paintings[target].slug})` : 'aucun tableau';
    const resume = `${tableau} · suivi ${suivi} i/s · rendu ${rendu} i/s · tremblement ${px(centre)} (coin ${px(coin)})`;

    panneau.textContent = [
      `${tableau} · état ${state}`,
      `suivi ${suivi} i/s · rendu ${rendu} i/s`,
      `tremblement ${px(centre)} · coin ${px(coin)}`,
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
