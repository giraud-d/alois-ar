// Lissage de la pose du tableau, à la place du filtre de MindAR 1.2.5.
//
// Le filtre de MindAR (One Euro) lisse les 16 nombres de la matrice de pose
// avec le même filterBeta, alors que la rotation (sans unité) et la position
// (en pixels de la cible) n'ont pas la même échelle : avec filterBeta 1, la
// position passe quasi brute et la rotation traîne, d'où une vidéo qui
// « nage » sur la toile. Il reçoit aussi Date.now() à chaque tour de suivi, y
// compris quand le suivi (≈ 50 tours/s) retraite la même image caméra (30 i/s) :
// la vidéo bouge alors sur une image figée.
//
// Ici : un One Euro par groupe (rotation, position), avec son propre beta, et
// une seule pose par image caméra, datée par l'image elle-même. Quand le suivi
// retraite la même image, le pas est refait avec la mesure la plus récente.
// Réglé hors ligne sur des journaux de pose enregistrés devant la vraie toile
// (jalon 8, cf. doc/Workflow_jalons.md).

const ROTATION = [0, 1, 2, 4, 5, 6, 8, 9, 10];
const POSITION = [12, 13, 14];

// Facteur de lissage exponentiel pour une fréquence de coupure (par ms).
const alpha = (te, coupure) => 1 / (1 + 1 / (2 * Math.PI * coupure * te));

export class FiltrePose {
  // minCF : coupure au repos (par ms) ; betaRotation, betaPosition : ouverture
  // du filtre avec la vitesse ; image() → { n, t } de l'image caméra analysée.
  constructor({ minCF, betaRotation, betaPosition, dCutOff = 0.001 }, image) {
    this.groupes = [[ROTATION, betaRotation], [POSITION, betaPosition]];
    this.minCF = minCF;
    this.dCutOff = dCutOff;
    this.image = image;
    this.reset();
  }

  reset() {
    this.etat = null; // { x, dx, t } après la dernière image
    this.avant = null; // état avant la dernière image (pour refaire son pas)
    this.n = null;
  }

  filter(_dateNow, x) {
    const { n, t } = this.image();
    if (n === this.n) this.etat = this.avant;
    else {
      this.avant = this.etat;
      this.n = n;
    }
    if (!this.etat) {
      this.etat = { x: [...x], dx: x.map(() => 0), t };
      return [...x];
    }
    const { x: xPrev, dx: dxPrev, t: tPrev } = this.etat;
    const te = Math.max(t - tPrev, 1);
    const ad = alpha(te, this.dCutOff);
    const xh = [...x];
    const dxh = x.map(() => 0);
    for (const [indices, beta] of this.groupes) {
      // Vitesse du groupe : la plus grande de ses composantes, lissée.
      let vitesse = 0;
      for (const i of indices) {
        dxh[i] = ad * ((x[i] - xPrev[i]) / te) + (1 - ad) * dxPrev[i];
        vitesse = Math.max(vitesse, Math.abs(dxh[i]));
      }
      const a = alpha(te, this.minCF + beta * vitesse);
      for (const i of indices) xh[i] = a * x[i] + (1 - a) * xPrev[i];
    }
    this.etat = { x: xh, dx: dxh, t };
    return xh;
  }
}
