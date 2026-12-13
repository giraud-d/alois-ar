# Workflow – Jalons du projet

Plan validé du projet, à exécuter dans l'ordre, **un jalon par session Claude Code (Opus 5.5)**. La solution technique est dans `Solution_technique.md`, le besoin dans `Cadrage_Animation_AR_des_tableaux_d_alois.md`.

## Comment lancer un jalon

Ouvre une session dans `/home/damien/1-Projects/3-Alois` et dis **« jalon suivant »**, ou tape `/jalon` (ou `/jalon 3` pour un jalon précis). Le skill `.claude/skills/jalon/` déroule tout : lecture du Suivi, prérequis, branche, plan, code, tests, vérification sur le téléphone, push, preview, fusion.

Claude fait tout ce qui peut être automatisé : git (branches, commits, push, fusion), dépôt GitHub, encodage ffmpeg, génération de `targets.mind`, ouverture de la page sur le téléphone par USB, lecture de la console et captures d'écran du téléphone, mise à jour des docs.

**Ce qui reste à faire toi-même (points de contrôle) :**

| Quand | Ton action |
| --- | --- |
| Prérequis d'un jalon | Déposer les fichiers d'Aloïs dans `inbox/<slug>/` (photo de référence, vidéo ou master) |
| Début de session | Valider le plan proposé par Claude |
| Vérification | Brancher le téléphone, accepter la caméra, viser le tableau, dire à Claude ce que tu vois |
| Fin de jalon | Tester la preview en 4G, accepter ou non la fusion dans `main` (mise en production) |
| Une seule fois | Installer les outils système (`sudo`), connecter Cloudflare au dépôt, ajouter le domaine |

Pour quitter une session avant la fin, dis-le à Claude : il commite, note l'avancement dans le Suivi, et la prochaine session reprendra là.

---

## Préparation unique [Toi]

- [ ] Installer les outils système manquants : `node` (≥ 20), `ffmpeg`, `adb` (`sudo apt install adb`), `gh`. Claude vérifie au jalon 0 ce qui manque.
- [ ] Connecter `gh` à ton compte GitHub : `! gh auth login`.
- [ ] Sur le téléphone Android : Options pour les développeurs (taper 7 fois sur « Numéro de build »), puis Débogage USB.
- [ ] Brancher le téléphone, **déverrouiller l'écran** et accepter la fenêtre « Autoriser le débogage USB ? » en cochant « Toujours autoriser ». `adb devices` doit afficher `device` (et non `unauthorized`).
  - Pas de fenêtre ? Débrancher et rebrancher l'écran déverrouillé. Sinon : Options pour les développeurs → « Révoquer les autorisations de débogage USB », puis rebrancher.
  - Dans `chrome://inspect` sur le PC, décocher « Discover USB devices » : Chrome se dispute le téléphone avec `adb`.

Cloudflare ne fait **pas** partie de la préparation : le dépôt GitHub n'existe pas encore. Claude le crée au jalon 0, puis s'arrête pour que tu connectes Cloudflare.

---

## Jalon 0 – Socle

**Prérequis**
- [Toi] Préparation unique terminée.

**Tâches**
- [Claude] Vérifier les outils (`node`, `ffmpeg`, `adb`, `gh auth status`) et signaler ce qui manque.
- [Claude] `git init`, `.gitignore`, arborescence, page caméra, `site/_headers`, `package.json`, Playwright, scripts téléphone, compléter `CLAUDE.md`.
- [Claude] Créer le dépôt GitHub privé et pousser `main`, puis **s'arrêter** et te demander de connecter Cloudflare.
- [Toi] Une fois le dépôt créé, connecter Cloudflare au dépôt : Workers & Pages → Créer → importer le dépôt (Workers Builds ; la création d'un projet Pages n'est plus proposée). Réglages : build vide, déploiement `npx wrangler deploy`, aperçu `npx wrangler versions upload`, builds d'aperçu activés. `wrangler.jsonc` publie `site/`.
- [Claude] Vérifier le déploiement (`curl` sur l'URL `*.workers.dev`) et noter le nom du Worker dans `CLAUDE.md`.

**Brief**
> Mets en place le socle. `.gitignore` : `masters/`, `inbox/`, `node_modules/`, `test-results/`, `reports/`, `*.y4m`. Arborescence de Solution_technique.md. `site/index.html` affiche le flux de la caméra arrière en plein écran avec un bouton Commencer. `site/_headers`. `package.json` (outillage de dev uniquement) avec Playwright en devDependency et les scripts `serve`, `phone` et `phone:inspect`. `scripts/phone.mjs` : `phone` fait `adb reverse tcp:8080 tcp:8080` puis ouvre `http://localhost:8080` dans Chrome sur le téléphone (`adb shell am start`) ; `phone:inspect` fait `adb forward` vers `localabstract:chrome_devtools_remote`, se connecte en CDP avec Playwright à l'onglet ouvert, affiche les logs de console des 10 dernières secondes et enregistre une capture dans `reports/phone.png`. Complète `CLAUDE.md` (section Commandes). Crée le dépôt GitHub privé avec `gh repo create --private --source . --push`.

**Critère de fin** : la caméra s'affiche sur le téléphone en local (ouverte par `npm run phone`) **et** sur l'URL `*.workers.dev`, et `npm run phone:inspect` renvoie une capture.

---

## Jalon 1 – Démo avec un tableau

**Prérequis**
- [Toi] Déposer dans `inbox/un-printemps-sans-nom/` la photo de référence (de face, sans reflet, recadrée sur les bords) et la boucle vidéo calée sur cette photo (MP4 ou master).
- [Claude] Encoder la vidéo dans `site/assets/paintings/un-printemps-sans-nom/loop.mp4` (paramètres de Solution_technique.md), copier la photo en `ref.jpg`, vérifier que le ratio est le même.
- [Claude] Écrire `scripts/build-targets.mjs` (Compiler MindAR exécuté dans Chromium via Playwright), générer `site/assets/targets.mind` et noter le nombre de points trouvés dans le Suivi.

**Brief**
> Démo avec un tableau, dans `site/`. MindAR image tracking + three.js via importmap (vérifie les versions compatibles). Un plan aux proportions de `ref.jpg`, avec `loop.mp4` (muted, loop, playsinline) en VideoTexture. Le bouton Commencer lance MindAR. Lecture sur targetFound, pause sur targetLost. Code découpé en `js/main.js` et `js/ar.js`, sans build. Expose l'état sur `body` (attribut `data-state`, index détecté, vidéo en lecture) pour les tests et `phone:inspect`.

**Critère de fin** : sur le téléphone, la vidéo apparaît sur le tableau (photo à l'écran ou imprimée), le suit quand on bouge, et se met en pause quand on le quitte.

---

## Jalon 2 – Test automatique avec fausse caméra

**Prérequis**
- [Claude] Jalon 1 ✅.

**Brief**
> Test e2e Playwright (Chromium). Script qui génère avec ffmpeg un `.y4m` depuis `ref.jpg` (léger zoom et déplacement, quelques secondes) dans `tests/fixtures/`. Le test sert `site/`, lance Chrome avec `--use-fake-ui-for-media-stream`, `--use-fake-device-for-media-stream` et `--use-file-for-fake-video-capture`, clique sur Commencer, puis vérifie via `data-state` que le tableau est détecté et que la vidéo est en lecture. Ajoute un test négatif avec une image sans rapport. Commande : `npm test`. Si la détection ne marche pas en headless, essaie les options GPU puis le mode headed, et note dans CLAUDE.md ce qui marche.

**Critère de fin** : `npm test` passe, le test négatif ne détecte rien, et un test cassé volontairement passe bien au rouge.

---

## Jalon 3 – Reconnaissance de tous les tableaux

**Prérequis**
- [Toi] Déposer la photo de référence de chaque tableau de l'expo dans `inbox/<slug>/` (un dossier par tableau, slug en minuscules et tirets).

**Brief**
> `npm run check-targets` : pour chaque photo de `inbox/*/`, compile avec le Compiler MindAR (Chromium via Playwright), compte les points de détection et de suivi, génère dans `reports/` une image avec les points superposés, et donne un verdict (OK / limite / échec) avec des seuils justifiés. Écris le tableau des verdicts dans la section Suivi. Regarde toi-même les images superposées pour repérer les zones vides (aplats, reflets) et commente-les.

**Critère de fin** : un verdict pour chaque tableau dans le Suivi, et une décision sur les cadres en chêne prise par l'utilisateur avec Aloïs (notée dans le Suivi).

---

## Jalon 4 – Plusieurs tableaux sur une seule page

**Prérequis**
- [Claude] Au moins 2 tableaux dans `site/assets/paintings/`. Pour ceux dont la vidéo d'Aloïs n'existe pas encore, fabriquer avec ffmpeg une vidéo de test à partir de la photo (zoom lent, variation de teinte).
- [Claude] Recompiler `targets.mind` dans l'ordre de `paintings.json`.

**Brief**
> Multi-tableaux. `site/assets/paintings.json` (format de Solution_technique.md, ordre = index dans targets.mind). Un anchor par tableau, `maxTrack: 1`. Au premier targetFound d'un tableau, crée sa vidéo et sa texture et garde-les en cache dans `js/videos.js`. Lecture du tableau visible, pause des autres. Aucune vidéo chargée au démarrage. Étends le test e2e à 2 tableaux et vérifie que seule la vidéo du tableau visé est chargée.

**Critère de fin** : sur le téléphone, chaque tableau lance sa propre vidéo, et revenir sur un tableau déjà vu ne la recharge pas.

---

## Jalon 5 – Guidage et stabilité

**Prérequis**
- [Claude] Jalon 4 ✅.

**Brief**
> Guidage et stabilité. Dans `js/ui.js`, un petit automate d'états : accueil → caméra en cours → « Pointe un tableau » → « Recule un peu » après quelques secondes sans détection → tableau trouvé (message masqué) → tableau perdu (retour au guidage). Si la caméra est refusée (`NotAllowedError`), écran expliquant comment l'autoriser dans Chrome Android. Règle le lissage MindAR (`filterMinCF`, `filterBeta`, `warmupTolerance`, `missTolerance`) et regroupe ces valeurs dans un seul objet de config. Overlay `?debug` avec l'index détecté et les FPS. Textes en français, sobres. Mets à jour les tests e2e.

**Critère de fin** : une personne qui ne connaît pas le projet s'en sert sans explication, et l'animation ne tremble pas à la distance prévue.

---

## Jalon 6 – Ajout d'un tableau en une commande

**Prérequis**
- [Toi] Un tableau complet (photo + master ou MP4) dans `inbox/<slug>/`.

**Brief**
> Outillage. `npm run add-painting -- <slug>` : lit `inbox/<slug>/` (photo et vidéo, détectées par extension), encode la vidéo avec ffmpeg (paramètres de Solution_technique.md, en ajustant le crf pour rester sous 8 Mo), vérifie que la photo et la vidéo ont le même ratio et que la boucle dure moins de 2 min, copie dans `site/assets/paintings/<slug>/`, ajoute l'entrée dans `paintings.json` et recompile `targets.mind` (`build-targets` étendu à tous les tableaux). `npm run remove-painting -- <slug>`. Messages d'erreur clairs. Les tests e2e doivent passer après un ajout. Documente la commande dans CLAUDE.md.

**Critère de fin** : un tableau ajouté avec une seule commande s'anime sur le téléphone.

---

## Jalon 7 – Mise en ligne et QR code

**Prérequis**
- [Toi] Confirmer avec Aloïs le sous-domaine (ex. `ar.alois-lamotte.com`), puis l'ajouter dans Cloudflare → Worker `alois-ar` → Paramètres → Domaines et routes → Ajouter un domaine personnalisé.

**Brief**
> Mise en ligne. Écran de chargement pendant le démarrage de MindAR (chargement de targets.mind et des libs). `npm run qr -- <url>` génère un QR code SVG imprimable avec le texte « Flashe-moi », dans `print/` (hors de `site/`). Vérifie avec `curl` sur le domaine de production les en-têtes de cache des vidéos et de targets.mind, et que seuls les fichiers de `site/` sont publiés. Note l'URL de production dans CLAUDE.md.

**Critère de fin** : le QR imprimé ouvre la page sur le domaine, en 4G (Wi-Fi coupé), et l'animation apparaît en moins de 3 secondes une fois le tableau visé.

---

## Jalon 8 – Test sur place

**Prérequis**
- [Toi] Accès à la bibliothèque, tableaux accrochés sous les spots, plusieurs téléphones Android.

**Brief**
> Prépare `print/test-terrain.md` : une grille à remplir par tableau (détection oui/non, temps d'apparition, tremblements, reflets, distance, téléphone). Quand l'utilisateur revient avec la grille remplie, analyse-la, corrige ce qui relève du code ou des réglages, et propose pour le reste des actions sur place (spots, nouvelle photo de référence).

**Critère de fin du MVP** : l'animation apparaît en moins de 3 secondes dans 9 essais sur 10, sous les spots du lieu.

---

## Jalons suivants (après le MVP Android)

| Jalon | Contenu |
| --- | --- |
| 9 – iPhone | Safari iOS : lecture vidéo, `playsinline`, bouton de démarrage, eruda pour déboguer sans Mac. Nécessite un iPhone de test |
| 10 – Transparence | Vidéos « stacked alpha » + shader, pour les débordements hors du cadre |
| 11 – Bilingue | Textes de guidage FR / EN selon la langue du téléphone |
| 12 – Statistiques | Taux de reconnaissance par tableau |
| 13 – Multi-expos | Un `paintings.json` par lieu, kit d'installation (QR, consignes d'éclairage, page de diagnostic) |

---

## Suivi

États : ☐ à faire · 🔄 en cours · ✅ terminé. Mis à jour par Claude.

| Jalon | État | Branche | Notes |
| --- | --- | --- | --- |
| 0 – Socle | ✅ | `main` | Dépôt `giraud-d/alois-ar` (privé). Hébergement passé de Pages à **Workers en fichiers statiques** (`wrangler.jsonc`), le dashboard ne proposant plus Pages : prod `https://alois-ar.giraud-d.workers.dev`. Caméra vérifiée sur Pixel 9a en local et en prod. `phone:inspect` ramène Chrome au premier plan (sinon la capture bloque). Caméra par défaut en 480×640. |
| 1 – Démo un tableau | ✅ | `jalon-1-demo` | three **0.160.0** + mind-ar 1.2.5 (three ≤ 0.161 obligatoire, cf. CLAUDE.md). La photo fournie (`detail-1`) était un gros plan : `ref.jpg` = **médiane temporelle de la vidéo** (toile fixe sans les touches mobiles), ratio identique par construction. Vidéo 956×1080, **24 i/s gardés** (cadence source, pas de 30 forcé), 1,8 Mo. `targets.mind` 783 Ko : détection 500 points (plafond du détecteur), suivi 51 / 32. `paintings.json` créé dès ce jalon (1 entrée). Vérifié sur Pixel 9a (écran du PC) : apparition, suivi, pause ; **ça tremble** → jalon 5. Caméra MindAR en 480×640. |
| 2 – Test fausse caméra | ✅ | `jalon-2-test-camera` | `npm test` vert (3 lancements de suite, ~20 s) en **headless sans flag GPU** (WebGL SwiftShader, H.264 lu par le Chromium de Playwright). Fausse caméra : `.y4m` 640×480 générés par `scripts/make-fixtures.mjs` (tableau sur mur gris, zoom/déplacement lents ; négatif = fractale `mandelbrot`). Détection : `trouve` / cible 0 / `playing` + `currentTime` qui avance. Négatif : 10 s sans `trouve`. Rouge vérifié : `video.play()` retiré de `ar.js` → échec sur `data-video` ; cible attendue 1 → échec ; vidéo du tableau donnée au test négatif → échec. Aucun changement dans `site/`. Démo recontrôlée sur le Pixel. |
| 3 – Reconnaissance | ✅ | `jalon-3-reconnaissance` | Un seul tableau dans l'expo pour l'instant (normal) : **OK**, décision **sans cadre**. `npm run check-targets` (photos ramenées à 1080 px de grand côté, comme `ref.jpg`) : points, couverture, verdict, images dans `reports/check-targets/`. Seuils tirés du code de MindAR 1.2.5 (voir sous le tableau des verdicts). Contrôles : aplat et dégradé → échec (0 point), moitié de toile en aplat → limite (couverture 52 % et 8/16), flou σ=25 → échec ; flou σ=6 reste OK (le suivi travaille à 128 px, le flou y disparaît, seule la détection baisse à 217). Compilateur partagé `scripts/lib/mindar-compiler.mjs`, `targets.mind` inchangé (octet pour octet). Aucun changement dans `site/`. |
| 4 – Multi-tableaux | ✅ | `jalon-4-multi` | 4 tableaux : `un-printemps-sans-nom` (0), `celeste` (1), `celeste-ii` (2, l'inbox dit `celeste-II`), `descendant` (3), titres déduits des noms de dossiers (à confirmer avec Aloïs). Les 3 nouveaux ont des **vidéos de test** (rotation de teinte, zoom 12 %, bandeau « VIDÉO DE TEST »), à remplacer par celles d'Aloïs. Les premières (teinte ±25°, zoom 5 %) passaient inaperçues sur le téléphone une fois calées sur la toile : la capture montrait pourtant le plan affiché. `ref.jpg` en `scale=-2:1080` (dimensions paires identiques à la vidéo). `targets.mind` à 4 cibles : **3,5 Mo** (≈ 0,9 Mo par tableau). `js/videos.js` : cache par slug, vidéo et plan créés au premier `targetFound`, `pauserSauf`. Seule la vidéo de la cible courante pilote `data-video`. Test `multi.spec.mjs` (`sequence.y4m`, 4 tableaux en boucle) : 0 → 1 → 2 → 3 → 0, un élément vidéo par tableau, une seule vidéo en lecture, requêtes `loop.mp4` après la 1re détection ; `detection` et `negatif` vérifient en plus les requêtes. Rouge vérifié : cache coupé, pauses retirées, préchargement au démarrage. Vérifié sur Pixel 9a (écran du PC) : chaque tableau lance sa vidéo, un seul `[videos] chargement` par tableau. |
| 5 – Guidage et stabilité | ✅ (avec écarts) | `jalon-5-guidage` | `js/ui.js` : automate `accueil → demarrage → scan → recule` (6 s sans tableau) `→ trouve → perdu → scan`, bandeau « Pointe un tableau » / « Recule un peu pour voir tout le tableau », masqué sur le tableau. `_startVideo` de MindAR remplacé dans `ar.js` : l'erreur de `getUserMedia` remonte, `NotAllowedError` → écran « La caméra est bloquée » (instructions vérifiées sur le Pixel : bloquer, suivre l'écran, « Réessayer », la caméra repart), autres erreurs → message dédié. Réglages dans `js/config.js`, surchargeables par l'URL avec `?debug`. **Image synchronisée** : l'écran affiche l'image que MindAR vient d'analyser (canvas), pas la vidéo caméra en direct, sinon la vidéo glisse sur la toile au moindre mouvement de main. Retenus (réglage F ci-dessous) : `filterBeta` 1, `filterMinCF` 0,001, tolérances 5/5, caméra 1280×720 (suivi ~50 i/s). Overlay `?debug` : tableau, FPS suivi/rendu, à-coups, réglages. Parcours visiteur validé sur le Pixel 9a (écran du PC). **Écarts** : (1) un tremblement reste visible au repos, jugé pas encore acceptable par l'utilisateur, à juger sur la vraie toile au jalon 8 (décision de l'utilisateur) ; (2) le test par une personne qui ne connaît pas le projet reste à faire (jalon 8 au plus tard). `phone.mjs` : URL protégée pour le shell du téléphone (`&`), onglet localhost préféré. |
| 6 – Ajout en une commande | ☐ (reporté) | | **Écart de version** : sauté le 11/12/2026 faute de matière (pas encore de tableau complet d'Aloïs, photo + vidéo, dans `inbox/`), le jalon 7 passe avant. Reste à faire **après le jalon 7**, avant le jalon 8 si possible : les tableaux ajoutés d'ici là le sont à la main (encodage ffmpeg, `paintings.json`, `npm run build-targets`). **À intégrer (jalon 8)** : dimensions réelles de chaque toile et correction des proportions de la photo et de la vidéo (voir « Proportions et effet losange » dans les idées reportées). |
| 7 – Mise en ligne et QR | ✅ | `jalon-7-mise-en-ligne` | Fait **avant le jalon 6** (écart de version, voir ligne 6). Domaine **`expo.alois-lamotte.com`** (domaine personnalisé du Worker). **Écran de chargement** en trois phases (chargement N %, caméra, préparation). `targets.mind` est téléchargé par `main.js` dès l'ouverture de la page, en parallèle des libs : cela corrige un **blocage silencieux** (le `fetch` de MindAR ne rejette pas en cas d'échec réseau, test rouge puis vert) et le temps de lecture de l'accueil sert au téléchargement. `targets.mind` passe de `max-age=3600` à **revalidé à chaque visite** (304), pour rester d'accord avec `paintings.json`. `npm run qr` → `print/qr-expo.alois-lamotte.com.svg` (29×29 modules, correction Q, 70 × 85 mm, relu par jsQR). `npm run check-prod` : 24/24 sur la preview (cache, fichiers, 404 hors de `site/`). **Mesures en 4G** (Pixel 9a, LTE, preview) : libs 0,2 s, `targets.mind` 3,6 Mo en 0,5 s, MindAR prêt 0,5 s après l'ouverture de la caméra, vidéo lancée **~290 ms après la détection** (en local : 286 ms). Critère vérifié par l'utilisateur : QR imprimé flashé en 4G, la page s'ouvre sur le domaine, animation en moins de 3 s une fois le tableau visé (`ref.jpg` sur l'écran du PC). Les requêtes `Range` sur les vidéos reçoivent une réponse 200, sans gêner Chrome. |
| 8 – Test sur place | 🔄 | `jalon-8-test-sur-place` | **1re passe (13/12/2026) : calibration devant la vraie toile** « Un printemps sans nom », chez l'utilisateur (pas encore à la bibliothèque). Méthode : `npm run phone:record` (écran à 60 i/s + journal de pose), analyse image par image par Claude (OpenCV, hors dépôt). Trois causes trouvées et corrigées (détail sous le tableau) : (1) **suivi à 128 px** → 256 px, bruit au repos ÷ 4 ; (2) **filtre de MindAR** (même `beta` pour rotation et position, avance sur une image figée) → `js/filtre.js` ; (3) **effet losange** : photo d'Aloïs tassée (1,13 au lieu de 1,19) et focale de MindAR fausse (45° au lieu de 71°). Verdict de l'utilisateur : tremblement **acceptable**, calage **nettement mieux**, bord à bord de face après extension de la vidéo (`paintings.json`). **Reste à faire** : brief du jalon (`print/test-terrain.md`, essais sous les spots de la bibliothèque, plusieurs téléphones, personne qui ne connaît pas le projet), corriger les proportions des 3 autres tableaux (voir idées reportées). |

**Verdicts de reconnaissance (jalon 3)**

| Tableau | Photo | Détection (couverture) | Suivi (couverture) | Verdict | Décision |
| --- | --- | --- | --- | --- | --- |
| Un printemps sans nom | `un-printemps-sans-nom_main.jpg` (toile entière, 2394×2702) | 500 (100 %) | 31 (14/16) | OK | Sans cadre (décision de l'utilisateur avec Aloïs) |
| Un printemps sans nom | `ref.jpg` actuel (médiane de la vidéo), pour comparaison | 500 (100 %) | 32 (14/16) | OK | – |
| Céleste (jalon 4) | `celeste_main.jpg` (1080×1088, pas de version plus grande) | 500 (100 %) | 29 (15/16) | OK | – |
| Céleste II (jalon 4) | `celeste-II_main.jpg` (2864×2891) | 500 (100 %) | 30 (15/16) | OK | – |
| Descendant (jalon 4) | `descendant_main.jpg` (1809×2869) | 500 (100 %) | 45 (15/16) | OK | – |

Seuils (OK / limite / échec), verdict = la pire des trois mesures :

| Mesure | OK | Limite | Échec | Pourquoi |
| --- | --- | --- | --- | --- |
| Couverture détection : cases non vides de la grille 10×10 du détecteur, échelle 1 | ≥ 70 % | ≥ 40 % | < 40 % | Le détecteur garde au plus 5 points par case (500 au total) : le nombre plafonne vite, c'est la couverture qui révèle les aplats et les reflets. La reconnaissance exige 6 correspondances (RANSAC) dans la partie visible. |
| Points de suivi (image de 128 px, la seule utilisée par le tracker) | ≥ 25 | ≥ 12 | < 12 | Le suivi décroche sous 4 points retrouvés par image : 12 = 3 fois ce minimum. |
| Couverture suivi (grille 4×4) | ≥ 12/16 | ≥ 8/16 | < 8/16 | Le visiteur cadre souvent une partie du tableau, un spot en masque une zone. |

Les seuils OK sont calés sur le seul tableau validé sur le téléphone (jalon 1) : ce sont des seuils de départ, à réviser avec les mesures du terrain (jalon 8).

Lecture des images superposées (« Un printemps sans nom ») : la détection couvre toute la toile. Le suivi est plus dense dans la moitié basse (touches orange et jaunes contrastées) que dans le haut bleu pâle (touches douces, peu contrastées), où se trouvent les 2 cases de suivi vides (haut, 2ᵉ colonne ; 2ᵉ rangée à droite). Un reflet de spot sur la moitié basse laisserait une dizaine de points de suivi : à surveiller au jalon 8, en orientant les spots pour qu'ils ne frappent pas le bas de la toile.

Lecture des images superposées (jalon 4) : détection et suivi répartis sur toute la toile pour les trois. Céleste et Céleste II ont des **feuilles d'or** (aplats brillants) : un spot dessus ferait un reflet, à surveiller au jalon 8. Descendant : seule case de suivi vide en haut à droite (fond brun uniforme), sans conséquence.

**Réglages de stabilité comparés (jalon 5)** : Pixel 9a, `ref.jpg` d'« Un printemps sans nom » sur l'écran du PC, tableau sur un tiers à la moitié de la largeur de l'écran du téléphone, téléphone à la main. Jugés à l'œil par l'utilisateur, l'un après l'autre.

| Réglage | Image synchro | Caméra | `filterMinCF` / `filterBeta` | Verdict |
| --- | --- | --- | --- | --- |
| A (défauts MindAR) | non | 480×640 | 0,001 / 1000 | Tremble, entre « nettement » et « légèrement » |
| B | non | 480×640 | 0,001 / 1 | Un peu moins, le tableau bouge encore |
| C | non | 1280×720 | 0,001 / 1 | Comme B |
| D | oui | 480×640 | 0,001 / 1000 | Plus stable, mais des à-coups de temps en temps |
| E | oui | 480×640 | 0,001 / 1 | Meilleur jusque-là, frémit au repos et traîne un peu en mouvement |
| **F (retenu)** | oui | 1280×720 | 0,001 / 1 | Un peu mieux que E, mouvement acceptable, **tremble encore au repos** |
| G | oui | 1280×720 | 0,0003 / 1 | Pire que F |
| H | oui | 1280×720 | 0,001 / 1000 | Pire que G |

Lecture : téléphone posé, la vidéo ne bouge pas (0,3 px). À la main, plus de lissage (G) comme moins de lissage (H) dégradent : le filtre de MindAR lisse les 16 nombres de la matrice de pose avec le même `filterBeta`, alors que translations (en pixels) et rotations n'ont pas la même échelle. Le chiffre « à-coups » de `?debug` reste à 0,2–0,4 px quand l'œil voit un tremblement : il ne remplace pas le jugement à l'œil.

**Calibration devant la vraie toile (jalon 8, 1re passe)** : Pixel 9a à la main, « Un printemps sans nom » au mur, clips de 10 s (immobile, puis déplacement lent). Mesures sur le journal de pose : saut de la vidéo par rapport à sa trajectoire de référence (pose brute lissée a posteriori), d'une image caméra à l'autre, en px CSS.

| Réglage | Repos p50 / p95 | Mouvement p50 / p95 | Retard en mouvement p50 | À l'œil |
| --- | --- | --- | --- | --- |
| F (jalon 5) : suivi 128 px, filtre MindAR | 1,85 / 5,37 | 1,51 / 4,86 | 2,4 | Pas efficace |
| Suivi 256 px, filtre MindAR | 0,47 / 1,16 | 2,11 / 5,86 | 2,4 | Plus stable |
| **Suivi 256 px + `filtre.js`** (retenu) | **0,32 / 0,72** | **0,62 / 1,81** | **1,6** | Mieux, tremblement acceptable |

- **Cause du tremblement** : le tracker de MindAR travaille sur l'image de suivi de 128 px et ne cherche qu'au pixel près ; un pixel y vaut ~5 px d'écran. La même image caméra traitée deux fois donnait des poses écartées de 3 px CSS en médiane (9 en p95) : du bruit pur. Avec 256 px : 0,9 px (2 en p95).
- **Filtre de MindAR** : le suivi tourne à ~47 i/s pour une caméra à ~32 i/s. Un tour sur trois retraite la même image, et le filtre (daté par `Date.now()`) avance quand même : la vidéo bougeait sur une image figée (3,7 px en p95). Il lissait aussi rotation et position avec le même `beta`. `filtre.js` : `minCF` 0,003, `betaRotation` 1, `betaPosition` 0,01, choisis par simulation hors ligne sur les poses brutes enregistrées (≈ 60 combinaisons), puis confirmés sur le téléphone.
- **Effet losange** (« deux coins calés sur quatre ») : la toile mesure 65 × 54 cm (rapport 1,20), alors que la photo et la vidéo d'Aloïs sont à 1,13. Le rapport vu par la caméra (homographies de la toile, 85 images de biais) est de 1,187 (1,17–1,20), et la focale de 893 px, soit 71° (826–953 px). Android annonce 862 px. MindAR supposait 1545 px (45°). Corrections : `ref.jpg` et `loop.mp4` étirés à 910×1080, `champCamera` 71°, extension de la vidéo (haut 2,8 %, bas 1,7 %, côtés 1 %, réglée à l'œil de face). La tranche de la toile, visible de biais, reste découverte.
- La toile filmée est bien plus sombre et bleutée que la photo d'Aloïs. La détection marche quand même, mais c'est à garder en tête pour les toiles plus difficiles (une photo prise sur place, sous l'éclairage du lieu, serait la parade).

**Idées reportées**

- **Proportions et effet losange pour tous les tableaux** (demande de l'utilisateur, à traiter avec le jalon 6) : les photos du site d'Aloïs ont été prises à l'appareil puis recadrées en rectangle, et l'objectif crée un effet losange : leurs proportions peuvent être fausses de quelques %. Pour chaque tableau, il faut ses **dimensions réelles en cm** (`paintings.json`). `add-painting` vérifie le rapport de la photo, la redresse (homographie vers le rectangle aux vraies proportions, à partir de ses 4 coins) ou l'étire, encode la vidéo au même rapport, puis `extension` est réglée à l'œil devant la toile. À faire pour Céleste, Céleste II et Descendant, et pour la vidéo définitive d'« Un printemps sans nom » : demander à Aloïs de cadrer les vidéos bord à bord sur la toile entière, aux vraies proportions.
- Chaque téléphone a sa propre focale : 71° convient au Pixel 9a et à la plupart des caméras principales (24 à 26 mm équivalent). À vérifier au jalon 8 sur les autres téléphones, avec `?debug&champ=…` en comparant les 4 coins.
- Jalon 8 : faire essayer la page à quelqu'un qui ne connaît pas le projet, sans explication (critère du jalon 5).
- Si un autre onglet garde la caméra, `getUserMedia` ne répond pas et la page reste sur « Ouverture de la caméra… » : un délai (~15 s) avec un message « Ferme les autres onglets qui utilisent la caméra » serait utile.
- À signaler à Aloïs : la boucle d'« Un printemps sans nom » n'est pas parfaitement fermée (dernière image ≠ première, SSIM 0,92), petit saut au raccord.
- Jalon 6 : `ref.jpg` d'« Un printemps sans nom » reste la médiane de la vidéo. La photo d'Aloïs (`inbox/un-printemps-sans-nom/un-printemps-sans-nom_main.jpg`, toile entière) donne les mêmes chiffres. `add-painting` devra choisir la photo de référence sur laquelle la vidéo est calée : à vérifier avec Aloïs (calque de fond de sa compo After Effects).
- Jalon 6 : remplacer les vidéos de test de Céleste, Céleste II et Descendant par celles d'Aloïs, confirmer leurs titres.
- `targets.mind` grossit d'environ 0,9 Mo par tableau (3,6 Mo pour 4, ~13 Mo pour 15), téléchargé en entier au démarrage. Mesuré au jalon 7 : 0,5 s en bonne 4G pour 4 tableaux. Avec 15 tableaux ou une 4G faible dans la bibliothèque (à mesurer au jalon 8), deux leviers : compression (gzip le ramène de 3,6 à 2,05 Mo, mais Cloudflare ne compresse pas ce type de fichier : à tester avec un `Content-Type` compressible dans `_headers`), ou photo de référence réduite avant compilation.
- Jalon 8 : la vidéo est téléchargée à la première détection (~290 ms en bonne 4G pour 1,8 Mo). Si la 4G du lieu est faible, l'animation tardera : précharger les vidéos après le démarrage (en arrière-plan) serait la parade.
- Jalon 6 (reporté) : `add-painting` pourra lancer `npm run check-prod` après la fusion, et le QR ne change pas (même domaine).
- Tests : `sequence.y4m` fait défiler tous les tableaux (4 s chacun) : avec 15 tableaux, 60 s de séquence et environ 400 Mo. Le restreindre à quelques tableaux si la liste grandit.
- Jalon 8 : comparer les verdicts de `check-targets` avec les détections réelles sous les spots, et réviser les seuils.
