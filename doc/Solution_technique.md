# Solution technique – Animation AR des tableaux d'Aloïs

Document de référence technique. Le besoin est décrit dans `Cadrage_Animation_AR_des_tableaux_d_alois.md` ; ce document le complète et le remplace sur deux points : **Android + Chrome d'abord** (pas d'iPhone disponible pour tester, iPhone traité plus tard) et **hébergement sur Cloudflare Workers (fichiers statiques)**.

## Principes

- **Le plus simple possible.** Site 100 % statique, sans build, sans framework, sans bundler.
- **Android + Chrome d'abord.** Safari iPhone viendra après, dans un jalon dédié.
- **Aucun backend, aucune interface d'administration.** Les tableaux sont des fichiers dans le dépôt.
- **Un push = un déploiement.** Cloudflare (Workers Builds) déploie depuis GitHub.
- **Claude fait tout ce qui est automatisable** (git, GitHub, encodage, génération des cibles, pilotage du téléphone par USB). Le déroulé est dans `Workflow_jalons.md` et le skill `.claude/skills/jalon/`.

## Stack

| Élément | Choix | Remarque |
| --- | --- | --- |
| Reconnaissance d'image | [MindAR](https://github.com/hiukim/mind-ar-js) 1.2.5 (image tracking) | Plan B si les tableaux décrochent : moteur Image Targets open source de 8th Wall |
| Rendu 3D | three.js **0.160.0** (≤ 0.161 : `mindar-image-three` 1.2.5 importe `sRGBEncoding`, supprimé en r162) | Un plan par tableau, vidéo en `VideoTexture` |
| Chargement des libs | `importmap` vers un CDN (jsDelivr / unpkg) | Pas de `npm install` pour le site |
| Code du site | HTML + modules JS natifs (`<script type="module">`) | Pas de TypeScript, pas de build |
| Outillage de dev | Node pour Playwright et les scripts (`package.json` à la racine), `adb` pour le téléphone | N'est jamais déployé |
| Vidéos | MP4 H.264, sans son, 1080 px grand côté, `faststart`, < 8 Mo | Encodées avec ffmpeg depuis le master d'Aloïs |
| Hébergement | Cloudflare Workers en fichiers statiques (`wrangler.jsonc` → `site/`), connecté au dépôt GitHub | HTTPS automatique, une URL de preview par branche. Le dashboard ne propose plus de créer un projet Pages (constaté au jalon 0) |
| Domaine | **`expo.alois-lamotte.com`**, sous-domaine du domaine d'Aloïs déjà sur Cloudflare | Domaine personnalisé du Worker, ajouté au jalon 7 |

Importmap (versions vérifiées au jalon 1) :

```html
<script type="importmap">
{
  "imports": {
    "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
    "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/",
    "mindar-image-three": "https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-three.prod.js"
  }
}
</script>
```

## Arborescence

Seul le dossier `site/` est publié par Cloudflare (`assets.directory` de `wrangler.jsonc`). Tout le reste (docs, outils, tests, masters) reste hors ligne.

**Circuit des fichiers d'Aloïs** : l'utilisateur dépose la photo de référence et la vidéo (MP4, ProRes ou séquence PNG) dans `inbox/<slug>/`. Claude encode, renomme et place le résultat dans `site/assets/paintings/<slug>/` (`ref.jpg`, `loop.mp4`), puis met à jour `paintings.json` et `targets.mind`.

```
3-Alois/
├── CLAUDE.md                     # contexte projet lu par Claude à chaque session
├── .claude/skills/jalon/         # skill qui déroule un jalon de bout en bout
├── doc/
│   ├── Cadrage_Animation_AR_des_tableaux_d_alois.md
│   ├── Solution_technique.md     # ce document
│   └── Workflow_jalons.md        # le workflow à exécuter, jalon par jalon
├── site/                         # ← dossier publié (build output directory)
│   ├── index.html
│   ├── _headers                  # en-têtes Cloudflare (cache des vidéos)
│   ├── js/
│   │   ├── main.js               # démarrage : import de ar.js et téléchargement de targets.mind dès l'ouverture, bouton « Commencer »
│   │   ├── config.js             # réglages (filtre, focale, caméra, guidage), surchargeables avec ?debug
│   │   ├── ar.js                 # MindAR + three.js, un anchor par tableau, caméra, focale, image synchronisée
│   │   ├── filtre.js             # filtre de pose (rotation et position séparées, une pose par image caméra)
│   │   ├── videos.js             # chargement à la demande + cache
│   │   ├── ui.js                 # automate de guidage, écrans d'erreur
│   │   └── debug.js              # overlay ?debug (chargé à la demande)
│   └── assets/
│       ├── targets.mind          # cible MindAR (tous les tableaux)
│       ├── paintings.json        # liste des tableaux (proportions réelles, extension), ordre = index dans targets.mind
│       └── paintings/<slug>/
│           ├── ref.jpg           # photo de référence recadrée
│           └── loop.mp4          # vidéo encodée
├── scripts/
│   ├── phone.mjs                 # ouvrir la page sur le téléphone, lire console + capture (jalon 0), enregistrer écran + journal de pose (jalon 8)
│   ├── build-targets.mjs         # paintings → targets.mind (jalon 1, étendu au jalon 6)
│   ├── make-fixtures.mjs         # ref.jpg → .y4m de la fausse caméra (jalon 2)
│   ├── check-targets.mjs         # analyse de reconnaissance des photos (jalon 3)
│   ├── lib/mindar-compiler.mjs   # Compiler MindAR dans Chromium, partagé par build- et check-targets
│   ├── qr.mjs                    # QR code imprimable dans print/ (jalon 7)
│   ├── check-prod.mjs            # contrôle d'un site déployé : cache, fichiers publiés (jalon 7)
│   └── add-painting.mjs …        # ajout / retrait d'un tableau (jalon 6, reporté)
├── playwright.config.mjs         # tests e2e (jalon 2)
├── tests/                        # Playwright avec fausse caméra (jalon 2), fixtures/*.y4m générés
├── inbox/<slug>/                 # dépôt des fichiers bruts d'Aloïs (ignoré par git)
├── masters/                      # masters ProRes / PNG d'Aloïs (ignoré par git)
├── reports/                      # captures téléphone, analyses (ignoré par git)
├── print/                        # QR code (qr-<hôte>.svg), grille de test terrain (jalons 7 et 8)
├── package.json                  # outillage de dev uniquement
└── .gitignore                    # inbox/, masters/, reports/, node_modules/, test-results/, *.y4m
```

## Format des données

`site/assets/paintings.json` : l'ordre du tableau **est** l'index de la cible dans `targets.mind`. Changer l'ordre ou ajouter un tableau impose de recompiler `targets.mind`.

```json
[
  { "slug": "un-printemps-sans-nom", "title": "Un printemps sans nom", "width": 1, "height": 1.1868,
    "extension": { "haut": 0.028, "bas": 0.017, "gauche": 0.01, "droite": 0.01 } },
  { "slug": "celeste", "title": "Céleste", "width": 1, "height": 1.0075 }
]
```

`width` / `height` : proportions de la photo de référence (le plan three.js prend ces proportions, la vidéo a exactement le même ratio). Ces proportions doivent être **celles de la vraie toile** (jalon 8) : une photo tassée de quelques % oblige MindAR à incliner le plan pour la caler, et la vidéo ne tombe plus que sur deux coins sur quatre (« losange »). « Un printemps sans nom » (65 × 54 cm) : photo et vidéo d'Aloïs à 1,13, étirées à 1,187 (910×1080, rapport mesuré par la caméra devant la toile).

`extension` (facultatif) : ce qu'il faut ajouter à la cible de chaque côté pour couvrir toute la toile, quand la photo et la vidéo n'en montrent pas les bords (fractions de la hauteur pour `haut` / `bas`, de la largeur pour `gauche` / `droite`). Le plan est agrandi d'autant et la vidéo étirée dessus. Réglé à l'œil devant la toile avec `?debug&haut=…&bas=…&gauche=…&droite=…`. La tranche de la toile, visible de biais, reste découverte : c'est normal.

## Fonctionnement de la page

1. Dès l'ouverture de la page, pendant que le visiteur lit l'accueil (titre, une phrase, bouton « Commencer »), `main.js` lance en parallèle `import('./ar.js')` (three et MindAR depuis le CDN, ~600 Ko compressés) et le téléchargement de `targets.mind` (3,6 Mo pour 4 tableaux), lu par morceaux pour la progression puis gardé en URL blob. MindAR ne le télécharge pas lui-même : son `fetch` ne rejette jamais en cas d'échec réseau. Un échec donne l'écran `erreur` « Vérifie ta connexion à Internet ».
   Au clic, **écran de chargement** (`#chargement`, `data-state=demarrage`) en trois phases : « Chargement des tableaux… N % » (barre en octets de `targets.mind`, tant que libs ou cibles manquent, `data-chargement` = pourcentage), « Ouverture de la caméra… », « Préparation… » (MindAR lit les cibles et compile ses shaders). Il disparaît au passage en `scan`. Temps en console (`[page] …`, `[ar] …`) depuis l'ouverture de la page.
2. MindAR démarre avec `targets.mind` et crée un anchor par tableau. `ar.js` remplace `MindARThree._startVideo` (mind-ar 1.2.5, figé par l'importmap) : l'original rejette sans l'erreur de `getUserMedia` et ne demande aucune taille d'image. Le remplaçant fait la même vidéo, transmet l'erreur et demande `REGLAGES.camera` (1280×720 idéal), puis attend l'URL blob de `targets.mind` : la caméra est demandée sans attendre la fin du téléchargement.
3. `onTargetFound(i)` : si la vidéo de `paintings[i]` n'est pas encore chargée, `js/videos.js` crée le `<video muted loop playsinline>` et sa texture et les garde en cache (`Map` par slug) ; `ar.js` ajoute alors le plan à l'anchor. On met en pause les autres vidéos (`pauserSauf`), puis on lit celle-ci. Aucune vidéo n'est chargée au démarrage.
4. `onTargetLost(i)` : pause de la vidéo. Seule la vidéo de la cible courante met à jour `data-video`.
5. Guidage (`js/ui.js`, état dans `body[data-state]`) : `accueil → demarrage → scan` (« Pointe un tableau ») `→ recule` (« Recule un peu pour voir tout le tableau », après `reculeApres` = 6 s sans détection) ; `trouve` masque le message ; tableau perdu → retour à `scan`.
6. Caméra refusée (`NotAllowedError`) : écran `camera-refusee` qui explique comment l'autoriser dans Chrome Android (icône à gauche de l'adresse → Autorisations → Caméra), bouton « Réessayer » (recharge). Autres erreurs (`NotReadableError` caméra occupée, `NotFoundError`, réseau) : écran `erreur` avec un message dédié.
7. **Image synchronisée** : la vidéo caméra est masquée, et un canvas affiche l'image que MindAR vient d'analyser. Elle est copiée quand le suivi la lit (`controller.inputLoader.loadInput`), puis affichée à la fin du tour (`processDone`), quand sa position est publiée. Sans cela, l'écran montre une image plus récente que celle qui a servi au calage, et la vidéo du tableau glisse sur la toile au moindre mouvement de main.
8. **Focale** : MindAR suppose un champ vertical de 45°, presque deux fois trop étroit pour une caméra de téléphone (Pixel 9a : 71° sur le grand côté, mesuré devant la toile ; 73° d'après Android). `ar.js` remplace la focale au premier `resize()` de MindAR, avant que le tracker et le worker de détection ne la reçoivent (`REGLAGES.champCamera`, 71°). Avec la focale de MindAR, la perspective calculée est fausse et la vidéo ne colle pas aux quatre coins.
9. **Filtre de pose** (`js/filtre.js`, à la place du One Euro de MindAR) : un One Euro pour la rotation et un pour la position, chacun avec son `beta`, et une seule pose par image caméra (numéro d'image par `requestVideoFrameCallback`, `controller.imageLue`) ; quand le suivi retraite la même image, le pas est refait avec la mesure la plus récente. Le filtre de MindAR lissait les 16 nombres de la matrice avec le même `beta` (position quasi brute, rotation en retard) et avançait sur une image figée.
10. `?debug` dans l'URL : overlay avec le tableau détecté, les FPS du suivi (tours de MindAR) et du rendu, la caméra, les réglages, les à-coups (écart de la position d'un coin à sa moyenne glissante sur ~150 ms) et l'écart-type. Le même résumé part en `console.log('[debug] …')` toutes les 2 s. Journal de pose dans `window.__journal` (pose brute, coins à l'écran avant et après filtre, numéro de l'image caméra), lu par `npm run phone:record`. Chaque réglage peut être surchargé par l'URL, pour comparer sur le téléphone sans redéployer : `?debug&minCF=0.003&betaRotation=1&betaPosition=0.01` (ou `filtre=mindar&filterBeta=1000&filterMinCF=0.0003`)`&champ=45&camera=640x480` (ou `camera=auto`)`&synchro=0&haut=0.03&taille=0.8&cibles=<fichier.mind>`. `taille=0.8` réduit la vidéo à 80 % : la vraie toile visible autour sert de repère de calage.

**Réglages (`js/config.js`, objet `REGLAGES`)** : `maxTrack: 1` ; filtre de pose `minCF` 0,003, `betaRotation` 1, `betaPosition` 0,01 (jalon 8, réglé hors ligne sur des journaux de pose enregistrés devant la vraie toile, puis jugé à l'œil) ; `warmupTolerance` et `missTolerance` à 5 (défauts) ; champ de la caméra 71° ; caméra 1280×720 (suivi ~47 i/s sur le Pixel 9a) ; image synchronisée. Comparaisons dans le Suivi de `Workflow_jalons.md` (jalons 5 et 8).

## Encodage des vidéos

Depuis le master d'Aloïs (ProRes, séquence PNG ou MP4) :

```bash
ffmpeg -i masters/<slug>.mov -an \
  -vf "scale=1080:-2" \
  -c:v libx264 -pix_fmt yuv420p -crf 26 -preset slow \
  -movflags +faststart \
  site/assets/paintings/<slug>/loop.mp4
```

`scale` porte sur le grand côté (`-2:1080` pour une vidéo en portrait). La cadence source est conservée (24 i/s pour « Un printemps sans nom »).

Contrôles : poids < 8 Mo (monter le `-crf` sinon), même ratio que `ref.jpg`, boucle propre.

**Vidéo de test** (tableau dont la vidéo d'Aloïs n'existe pas encore) : depuis `ref.jpg` (`scale=-2:1080` sur la photo, dimensions paires), boucle de 8 s à 24 i/s. Elle doit se voir **nettement** : une variation discrète (teinte ±25°, zoom 5 %) passe inaperçue une fois calée sur la toile (constaté au jalon 4).

```bash
ffmpeg -i ref.jpg -an -vf "scale=iw*4:ih*4:flags=lanczos,\
zoompan=z='1+0.06*(1-cos(2*PI*on/192))':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=192:s=<W>x<H>:fps=24,\
setsar=1,hue=h='360*t/8',\
drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='VIDÉO DE TEST':fontsize=w/12:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=w/60:x=(w-text_w)/2:y=h-text_h-h/12,\
format=yuv420p" -frames:v 192 -c:v libx264 -crf 26 -preset slow \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart loop.mp4
```

`<W>x<H>` = dimensions de `ref.jpg`. L'agrandissement ×4 évite les à-coups de `zoompan` ; `setsar=1` corrige le rapport de pixels qu'il laisse.

**`ref.jpg` à partir de la vidéo** : si la photo fournie ne couvre pas la toile entière, la médiane temporelle de la vidéo encodée donne la toile fixe, au ratio exact :

```bash
ffmpeg -i loop.mp4 -vf "select='not(mod(n\,3))',setpts=N/TB,format=gbrp,tmedian=radius=119" -vsync passthrough med_%03d.png
# tmedian ne sort que les images à fenêtre pleine : med_000.png est la médiane centrale
```

## Génération de `targets.mind`

Générée par Claude dès le jalon 1 avec `scripts/build-targets.mjs` : le `Compiler` de MindAR exécuté dans Chromium piloté par Playwright compile les `ref.jpg` dans l'ordre de `paintings.json` (`npm run build-targets`) et affiche les points de détection et de suivi. Il compile déjà tous les tableaux listés ; le jalon 6 l'appelle depuis `add-painting`.

**Suivi à 256 px** (jalon 8) : le Compiler produit deux images de suivi (256 et 128 px de petit côté), et le tracker de MindAR 1.2.5 ne lit que la seconde (`TRACKING_KEYFRAME = 1`). `scripts/lib/mindar-compiler.mjs` les inverse avant l'export : le suivi travaille sur 256 px. Il ne cherche qu'au pixel près, et un pixel de l'image de 128 px valait ~5 px d'écran : le bruit de la pose au repos est divisé par 4 (même taille de fichier, suivi ~47 i/s au lieu de ~50).

**Analyse de reconnaissance** (`npm run check-targets`, jalon 3) : compile chaque photo de `inbox/*/` ramenée à 1080 px de grand côté, mesure la couverture des points de détection (grille 10×10 du détecteur) et le nombre et la couverture (grille 4×4) des points de l'image de suivi utilisée (256 px depuis le jalon 8), donne un verdict OK / limite / échec et dessine les points dans `reports/check-targets/`. Seuils et justification dans le Suivi de `Workflow_jalons.md`.

Secours manuel : l'[outil en ligne de MindAR](https://hiukim.github.io/mind-ar-js-doc/tools/compile).

## Développement et tests

**Serveur local** : `npx serve site -l 8080` (ou `python3 -m http.server 8080 -d site`).

**Test sur le téléphone Android, sans HTTPS** (téléphone branché en USB, débogage USB activé) :

- `npm run phone` : `adb reverse tcp:8080 tcp:8080` puis ouverture de `http://localhost:8080` dans Chrome sur le téléphone. `localhost` est un contexte sécurisé, la caméra est donc autorisée.
- `npm run phone:inspect` : `adb forward` vers `localabstract:chrome_devtools_remote`, connexion CDP avec Playwright à l'onglet ouvert, logs de console et capture d'écran dans `reports/phone.png`. Claude lit lui-même la console et la capture avant de solliciter l'utilisateur.

Secours manuel : `chrome://inspect/#devices` sur le PC, « Port forwarding » `8080 → localhost:8080`, puis « inspect » sous l'onglet du téléphone.

**Tester sans le vrai tableau** : afficher `ref.jpg` en plein écran sur le PC, ou l'imprimer en A4, et viser avec le téléphone.

**Tests automatiques (jalon 2)** : Playwright lance Chrome avec une fausse caméra qui filme la photo du tableau :

```
--use-fake-ui-for-media-stream
--use-fake-device-for-media-stream
--use-file-for-fake-video-capture=tests/fixtures/<slug>.y4m
```

Les `.y4m` (640×480, 30 i/s, 6 s, boucle sans saut, ≈ 80 Mo, ignorés par git) sont générés par `scripts/make-fixtures.mjs` (`npm run fixtures`, appelé par le global setup des tests) : chaque `ref.jpg` de `paintings.json` sur un mur gris avec zoom et déplacement lents, `sequence.y4m` (tous les tableaux l'un après l'autre, 3 s chacun + 1 s de mur, 15 i/s) et `sans-rapport.y4m` (fractale `mandelbrot` de ffmpeg).

- `tests/detection.spec.mjs` : `data-state=trouve`, `data-target=0`, `data-video=playing`, bandeau de guidage masqué, le `currentTime` de la vidéo du tableau avance, l'image synchronisée est affichée (vidéo caméra masquée, canvas non vide), seule la vidéo du tableau est demandée au réseau. Second test `/?debug` : l'overlay affiche le tableau 0 et un FPS de suivi non nul.
- `tests/multi.spec.mjs` (`sequence.y4m`) : tous les index vus puis un retour sur un tableau déjà vu ; retour à `scan` après un `trouve` (tableau perdu) ; un seul élément vidéo par tableau ; à chaque lecture, seule la vidéo de la cible joue ; chaque `loop.mp4` n'est demandé qu'après la première détection de son tableau.
- `tests/negatif.spec.mjs` : « Pointe un tableau », puis après 10 s de scan `recule` et « Recule un peu… » ; historique `accueil → demarrage → scan → recule`, aucune vidéo lue ni demandée.
- `tests/chargement.spec.mjs` : `targets.mind` retenu 4 s → écran « Chargement des tableaux… » visible, bandeau masqué, puis détection, `data-chargement=100` ; `targets.mind` coupé → écran `erreur` « Vérifie ta connexion » (au lieu d'un blocage).
- `tests/camera-refusee.spec.mjs` (sans fausse caméra, `getUserMedia` remplacé par un rejet) : `NotAllowedError` → écran « La caméra est bloquée », « Réessayer » ramène à l'accueil ; `NotReadableError` → écran `erreur` avec son message.

Tourne en headless sans réglage GPU (WebGL par SwiftShader), `npm test`, ~40 s. Il permet à Claude de vérifier son travail sans le téléphone.

## Cloudflare Workers (fichiers statiques)

Worker `alois-ar` sans code, qui ne sert que des fichiers. Config dans `wrangler.jsonc` à la racine :

```jsonc
{ "name": "alois-ar", "compatibility_date": "2026-10-01", "assets": { "directory": "./site" } }
```

| Réglage (dashboard, Workers Builds) | Valeur |
| --- | --- |
| Source | Dépôt GitHub `giraud-d/alois-ar` |
| Branche de production | `main` |
| Commande de build | *(vide)* |
| Commande de déploiement | `npx wrangler deploy` |
| Commande d'aperçu | `npx wrangler versions upload` |
| Builds d'aperçu | activés |
| Cloudflare Access | désactivé |
| Custom domain | `expo.alois-lamotte.com` : Worker → Paramètres → Domaines et routes → Ajouter un domaine personnalisé (jalon 7) |

- **Production** : chaque push sur `main` déploie sur `https://expo.alois-lamotte.com` (et `https://alois-ar.giraud-d.workers.dev`). Contrôle après déploiement : `npm run check-prod` (cache, fichiers publiés, 404 hors de `site/`).
- **Preview** : chaque push sur une autre branche publie une version avec un alias de branche : `https://<branche>-alois-ar.giraud-d.workers.dev`, en HTTPS. Pratique pour tester en 4G avant de fusionner.
- **Contrôle local** : `npx wrangler deploy --dry-run` liste les fichiers qui seraient publiés (sans compte).
- **Qui fait quoi** : la connexion du dépôt (jalon 0) et le domaine personnalisé (jalon 7) se font une fois dans le dashboard, par l'utilisateur. Ensuite Claude pousse les branches, récupère l'URL de preview dans les check-runs GitHub du commit (`gh api repos/{owner}/{repo}/commits/{sha}/check-runs`) et fusionne dans `main` après accord.
- **Limite** : 25 Mo par fichier (fichiers statiques Workers), largement au-dessus des vidéos (< 8 Mo).

`site/_headers` :

```
/assets/paintings/*
  Cache-Control: public, max-age=86400

/assets/targets.mind
  Cache-Control: public, max-age=0, must-revalidate
```

`targets.mind` est revalidé à chaque visite (réponse 304 grâce à l'ETag, sans retélécharger les 3,6 Mo), comme `paintings.json`, `index.html` et `js/` (défaut des fichiers statiques Workers) : les index des cibles et l'ordre de `paintings.json` restent d'accord après un ajout de tableau. Avec 1 h de cache (réglage d'avant le jalon 7), un visiteur pouvait voir la vidéo d'un autre tableau. Une vidéo remplacée sous le même nom peut rester en cache jusqu'à 24 h. Les requêtes `Range` sur les vidéos reçoivent une réponse 200 (fichier entier), et Chrome Android les lit quand même.

**QR code** : `npm run qr -- https://expo.alois-lamotte.com` → `print/qr-expo.alois-lamotte.com.svg` (70 × 85 mm, correction Q, « Flashe-moi »).

## Plus tard (hors MVP Android)

- **iPhone / Safari** : bouton de démarrage obligatoire pour la lecture, vérification `playsinline`, débogage avec eruda (`?debug`) car l'inspecteur Safari exige un Mac.
- **Transparence « stacked alpha »** : vidéo couleur en haut, masque en bas, petit shader three.js, pour les débordements hors du cadre.
- **Textes FR / EN.**
- **Statistiques de reconnaissance** par tableau (Cloudflare Web Analytics ou équivalent).
- **Plusieurs expositions** : un `paintings.json` par lieu.
