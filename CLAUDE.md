# Animation AR des tableaux d'Aloïs

Un visiteur scanne un QR code, ouvre une page web sur son téléphone, vise un tableau et le voit s'animer, calé sur la toile. 10 à 15 tableaux, une seule page. MVP : exposition à la bibliothèque, vernissage le 5 février 2027.

## Le plan

Le projet avance **jalon par jalon**, selon un plan validé : `doc/Workflow_jalons.md` (jalons, briefs, critères de fin, section Suivi). Tout travail d'implémentation passe par le skill `jalon` (`.claude/skills/jalon/`).

- Besoin : `doc/Cadrage_Animation_AR_des_tableaux_d_alois.md` (lecture seule)
- Technique : `doc/Solution_technique.md`

## Contraintes

- Site 100 % statique sans build : HTML + modules JS natifs, `three` et `mind-ar` via importmap CDN.
- Seul `site/` est publié (Cloudflare Workers en fichiers statiques, `assets.directory` de `wrangler.jsonc`). Outillage de dev (Node, Playwright, scripts) hors de `site/`.
- Android + Chrome d'abord. iPhone reporté au jalon 9 : pas d'iPhone pour tester.
- Vidéos MP4 H.264, sans son, 1080 px grand côté, < 8 Mo, même ratio que `ref.jpg`.
- Pas de WebXR, pas de backend, pas d'interface d'administration.
- L'ordre de `site/assets/paintings.json` est l'index des cibles dans `targets.mind` : toute modification de la liste impose de recompiler `targets.mind`.
- Les fichiers bruts d'Aloïs arrivent dans `inbox/<slug>/`. `inbox/`, `masters/` et `reports/` ne sont jamais commités.

## Répartition du travail

Claude fait tout ce qui est automatisable : git (branche `jalon-N-<slug>`, commits `jN: …` en français, push, fusion dans `main` après accord), `gh`, ffmpeg, scripts, pilotage du téléphone par `adb`, mise à jour des docs.

L'utilisateur garde : les fichiers d'Aloïs, les gestes sur le téléphone, le dashboard Cloudflare, les commandes `sudo`, la validation du plan et de chaque mise en production (fusion dans `main`).

## Commandes

| Commande | Effet |
| --- | --- |
| `npm run serve` | Sert `site/` sur `http://localhost:8080` (à lancer en arrière-plan) |
| `npm run phone [-- <url>]` | `adb reverse tcp:8080`, réveille l'écran, ouvre l'URL (défaut `http://localhost:8080`) dans Chrome sur le téléphone, toujours dans le même onglet |
| `npm run build-targets` | Compile les `ref.jpg` dans l'ordre de `paintings.json` en `site/assets/targets.mind` (Chromium Playwright + Compiler MindAR depuis le CDN) |
| `npm test` | Tests e2e Playwright (Chromium headless, fausse caméra) : le tableau filmé est détecté et sa vidéo joue ; tous les tableaux défilent et chacun lance sa vidéo, une seule fois chargée ; une image sans rapport ne détecte rien. ~40 s, réseau requis (libs sur CDN). Sert `site/` sur 8080 ou réutilise `npm run serve` |
| `npm run check-targets [-- <fichier\|dossier>…]` | Analyse de reconnaissance (défaut : photos de `inbox/*/`, ramenées à 1080 px) : points de détection et de suivi, couverture, verdict OK / limite / échec, images superposées dans `reports/check-targets/`, tableau markdown pour le Suivi |
| `npm run fixtures [-- --force]` | Régénère les `.y4m` de la fausse caméra dans `tests/fixtures/` (lancé aussi par `npm test` si un `ref.jpg` a changé) |
| `npm run qr -- <url>` | QR code imprimable `print/qr-<hôte>.svg` (70 mm, correction Q, « Flashe-moi » dessous), relu par jsQR dans Chromium pour vérifier qu'il redonne l'URL |
| `npm run check-prod [-- <url>]` | Contrôle un site déployé (défaut `https://expo.alois-lamotte.com`, ou une preview) : `Cache-Control` de la page, `paintings.json`, `targets.mind` et des vidéos, présence des fichiers, 404 sur tout ce qui est hors de `site/`. Tableau markdown, code 1 en cas d'échec |
| `npm run phone:record [-- --duree=10 --nom=<clip>]` | Enregistre l'écran du téléphone (`screenrecord`, ~60 i/s) et, si la page est en `?debug`, le journal de pose (`window.__journal`) pendant ce temps : `reports/record/<nom>.mp4` et `.json`. Prévenir l'utilisateur **avant** : il doit viser le tableau pendant l'enregistrement |
| `npm run phone:inspect [-- --wait=N --url=<préfixe>]` | Se connecte en CDP à l'onglet du projet (localhost:8080, `expo.alois-lamotte.com` ou `*.workers.dev`), ramène Chrome au premier plan si besoin, affiche la console (messages antérieurs marqués `[avant]`, puis N s d'écoute, 10 par défaut) et enregistre `reports/phone.png` |

## Infos de déploiement

- Dépôt GitHub : `giraud-d/alois-ar` (privé), branche de production `main`.
- Cloudflare : Worker `alois-ar` (Workers Builds, fichiers statiques), déployé à chaque push.
- Production : **`https://expo.alois-lamotte.com`** (domaine personnalisé du Worker, jalon 7), aussi servie sur `https://alois-ar.giraud-d.workers.dev`. QR imprimable : `print/qr-expo.alois-lamotte.com.svg`.
- Après chaque fusion dans `main` : `npm run check-prod` (le déploiement prend ~1 min).
- Preview d'une branche : `https://<branche>-alois-ar.giraud-d.workers.dev`, ou l'URL donnée dans les check-runs du commit.

## Pièges et réglages appris

- Téléphone de test : Pixel 9a, Android 17. Brave y est aussi installé : toujours cibler Chrome explicitement (`-p com.android.chrome`).
- `npm run phone` ne fait rien de visible tant que le téléphone est verrouillé : le script le signale, il faut demander à l'utilisateur de le déverrouiller.
- `phone:inspect` refuse de lire un onglet hors projet (le Chrome du téléphone contient des onglets personnels).
- Si Chrome n'est pas l'appli au premier plan, l'onglet se dit `visible` mais la capture bloque : le script ramène Chrome au premier plan (`monkey`, sans recharger la page).
- Le dashboard Cloudflare ne propose plus de créer un projet Pages : tout passe par Workers + `wrangler.jsonc`. Ne pas suivre de doc qui parle de `pages.dev`.
- `getUserMedia` sans contrainte de taille donne 480×640 sur le Pixel : préciser `width`/`height` si une meilleure résolution est utile.
- **three ≤ 0.161** : `mindar-image-three` 1.2.5 importe `sRGBEncoding`, supprimé en r162 (la page ne chargerait plus). L'avertissement `.outputEncoding has been removed` en console est sans effet.
- `MindARThree._startVideo` lance la caméra sans contrainte de taille (480×640 sur le Pixel) et rejette **sans erreur** : c'est pourquoi `js/ar.js` le remplace (erreur transmise, `REGLAGES.camera`). À revoir si la version de mind-ar change.
- Le suivi MindAR tourne plus vite que la caméra (~55 i/s contre 30 sur le Pixel) : il retraite la même image. L'affichage passe par l'**image synchronisée** de `ar.js` (canvas), la vidéo caméra est masquée.
- **Tremblement et calage** : les mesurer devant la vraie toile avec `npm run phone:record` (clip immobile puis en mouvement, téléphone à la main), puis les juger à l'œil. L'écran du PC trompe : la photo y est parfaite, la vraie toile ne l'est pas. Le journal donne la pose brute et filtrée par image caméra, ce qui permet de simuler des filtres hors ligne (Python + OpenCV dans un venv du scratchpad, `pip install numpy scipy opencv-python-headless msgpack`). `?debug&taille=0.8` laisse voir la vraie toile autour de la vidéo, `taille=0.01` masque la vidéo (toile seule, pour mesurer son contour). Le chiffre « à-coups » de l'overlay ne suit pas ce que l'œil voit.
- Onglets du téléphone : `npm run phone` peut en accumuler (après un échec, par exemple). Un vieil onglet du projet qui fait tourner MindAR garde la caméra : la nouvelle page reste sur « Ouverture de la caméra… ». Lister avec `adb forward tcp:9222 localabstract:chrome_devtools_remote && curl -s localhost:9222/json/list`, fermer un onglet du projet avec `curl -s localhost:9222/json/close/<id>` (jamais les onglets personnels). `phone:inspect -- --url=http://localhost:8080` cible l'onglet local.
- `build-targets` et les tests ont besoin de `npx playwright install chromium` (le téléchargement échoue parfois : relancer).
- Les chiffres utiles de MindAR 1.2.5 : 500 points de détection au plus par échelle (grille 10×10, 5 par case), donc le total plafonne vite ; seul le 2ᵉ jeu de suivi sert pendant le suivi (`TRACKING_KEYFRAME = 1`), qui décroche sous 4 points retrouvés. Le Compiler y met l'image de 128 px ; `lib/mindar-compiler.mjs` y place celle de **256 px** (2ᵉ nombre de `build-targets`), car le suivi ne cherche qu'au pixel près : à 128 px, cela faisait ~5 px d'écran de bruit.
- **Proportions** : `width`/`height` de `paintings.json`, `ref.jpg` et la vidéo doivent avoir les proportions de la **vraie toile** (dimensions en cm). Une photo tassée de 5 % donne l'effet « losange » (deux coins calés sur quatre) : MindAR incline le plan pour la caler. Idem pour la focale : MindAR suppose 45°, `REGLAGES.champCamera` (71°) la corrige (`ar.js`, au premier `resize()` de MindAR).
- Si Playwright est mis à jour, son Chromium manque (`Executable doesn't exist`) : `npm test` échoue sur tous les tests, ce que masque un `| tail` (code de sortie 0). Relancer `npx playwright install chromium`.
- **Tests headless** : la détection MindAR marche dans le Chromium headless de Playwright sans aucun flag GPU (WebGL par SwiftShader, H.264 lu). Les messages `GL Driver Message … GPU stall due to ReadPixels` sont du bruit, filtré par `tests/camera.mjs`.
- `js/videos.js` crée la vidéo du tableau sans l'insérer dans le DOM : les tests la retrouvent par `window.__test.videos` (interception de `HTMLMediaElement.prototype.play` dans `tests/camera.mjs`), pas par `querySelector`.
- **Vidéo de test** (tableau sans vidéo d'Aloïs) : elle doit trancher nettement avec la photo (rotation de teinte, bandeau « VIDÉO DE TEST »). Une variation discrète, calée sur la toile, passe pour « pas de vidéo » sur le téléphone. Recette dans `doc/Solution_technique.md`.
- `phone:inspect` plante sur la capture (`page.screenshot: Timeout`) si le téléphone s'est verrouillé entre-temps : la console reste lisible, faire déverrouiller puis relancer pour la capture.
- **`targets.mind` est téléchargé par `js/main.js`**, pas par MindAR : `controller.addImageTargets` (mind-ar 1.2.5) fait son `fetch` dans un `new Promise(async …)` et ne rejette jamais si le réseau échoue (page bloquée sur le chargement). `main.js` le lit par morceaux dès l'ouverture de la page (progression), le passe en URL blob à `ar.js`, qui le donne à MindAR après l'ouverture de la caméra.
- Temps de démarrage en console, depuis l'ouverture de la page : `[page] libs / cibles / MindAR prêt en X s`, `[ar] caméra ouverte en X s`, `[ar] lecture <slug> (X ms après la détection)`. Les lire avec `phone:inspect` pour juger un chargement en 4G.
- Les fichiers statiques Workers répondent **200 (pas 206)** à une requête `Range` sur `loop.mp4` : Chrome Android lit et boucle quand même la vidéo.
- Le démarrage est rapide (cibles déjà téléchargées au clic) : dans `multi.spec`, le premier tableau est détecté juste après `scan`, donc ne rien asserter sur le réseau « au démarrage » à cet instant.
- Fausse caméra : un fichier `.spec` par vidéo `.y4m` (l'argument `--use-file-for-fake-video-capture` est fixé au lancement du navigateur, via `test.use(fausseCamera('<nom>'))`).
