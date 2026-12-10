# Cadrage – Animation AR des tableaux d'Aloïs

Dec 4, 2026 · @Damien Giraudet

## Le besoin

Un visiteur scanne un QR code placé sous le tableau, ouvre un site web sur son téléphone, autorise la caméra et voit le tableau s'animer à l'écran, l'animation restant calée sur la toile quand il bouge.

**Le parcours imaginé par Aloïs**

1. Un QR code est posé à côté ou en dessous du tableau, avec un appel du type « Flashe-moi ».
2. Il ouvre un site web, de préférence sans application à installer, qui demande l'accès à la caméra.
3. Le visiteur recule, cadre le tableau, et l'animation apparaît par-dessus, un peu en transparence, comme un filtre Snapchat.
4. L'animation reste parfaitement positionnée sur le tableau et le suit quand le téléphone bouge.

**L'animation**

- Une boucle de 1 à 2 minutes, ou une boucle courte qui tourne à l'infini.
- Elle peut animer tout le tableau ou seulement un détail. Le but est de rendre l'œuvre vivante.
- Aloïs la crée dans After Effects et l'exporte dans le format que Damien demande.
- La qualité doit être correcte, sans être extrême, car l'écran du téléphone est petit.

**Référence** : les Carrières de Lumières (Baux-de-Provence) et l'Atelier des Lumières (Paris), mais en version personnelle, sur le téléphone du visiteur, au lieu d'une projection dans la salle.

**Contrainte technique repérée** : les tableaux d'Aloïs sont abstraits. Les outils de réalité augmentée reconnaissent mal ce type d'image (voir la section Reconnaissance).

**Contexte et choix confirmés par Aloïs**

| Sujet | Réponse |
| --- | --- |
| Échéance | Vernissage le 5 février 2027 dans une bibliothèque, exposition de 3 semaines |
| Après l'expo | Dispositif réutilisable pour d'autres lieux, pas besoin d'accès durable une fois l'expo finie |
| Nombre de tableaux | 10 à 15, de tailles variables (Céleste II mesure 80 × 80 cm) |
| Point d'entrée | Un seul QR code et une seule page qui reconnaît tous les tableaux |
| Parcours | Guidage à l'écran (« pointe le tableau », « recule »), le visiteur passe librement d'un tableau à l'autre |
| Animation | Boucle sans indication de fin |
| Réseau | 4G/5G des visiteurs, pas de Wi-Fi. Vidéos de quelques Mo, chacune chargée seulement quand son tableau est reconnu |
| Son | Aucun (bibliothèque, vernissage) |
| Éclairage | Spots sur peinture à l'huile, donc risque de reflets |
| Informations sur l'œuvre | Rien en AR : des cartels physiques sont prévus |
| Gestion des tableaux | Damien ajoute et retire les tableaux, pas d'interface d'administration |

## Formats d'export After Effects

Pour la démo, le plus simple est une vidéo MP4 (H.264) opaque qui reprend tout le tableau, cadrée exactement sur la photo de l'œuvre : elle remplace le tableau à l'écran, donc pas besoin de transparence, et elle marche sur tous les téléphones. La transparence ne devient utile que si seul un détail s'anime par-dessus le vrai tableau vu par la caméra.

| Format | Quand l'utiliser | Avantages | Limites |
| --- | --- | --- | --- |
| MP4 H.264 opaque, plein cadre | Démo et MVP, quand tout le tableau est redessiné dans l'animation | Lu partout (iPhone, Android), léger, export direct depuis Media Encoder | Pas de transparence, doit être calé au pixel près sur la photo du tableau |
| MP4 « stacked alpha » (couleur en haut, masque alpha en noir et blanc en bas) | MVP, quand seul un détail s'anime en transparence | Fonctionne sur iPhone et Android avec un seul fichier, fichiers légers | Damien doit ajouter un petit shader, Aloïs exporte une compo deux fois plus haute (ou Damien la fabrique avec ffmpeg) |
| WebM VP9 avec alpha + MOV HEVC avec alpha | Transparence native sans shader | Pas de code spécial pour la transparence | Deux fichiers à produire, le VP9 alpha ne marche pas sur Safari, le HEVC alpha ne s'encode que sur Mac, bugs d'alpha signalés sur Chrome Android |
| Séquence PNG (avec alpha) | Fichier source à transmettre à Damien | Sans perte, transparence parfaite, Damien convertit ensuite | Beaucoup trop lourd pour être lu tel quel sur le web |
| Lottie (JSON via le plugin Bodymovin) | Animations graphiques simples en formes vectorielles | Très léger, net à toute taille, boucle infinie | Ne gère pas la plupart des effets After Effects ni les calques peints ou les images, peu adapté à de la peinture |

Sources : [comparatif des vidéos avec transparence sur le web, Jake Archibald](https://jakearchibald.com/2024/video-with-transparency/).

**Ce qu'Aloïs exporte concrètement**

1. Une photo de référence du tableau, prise bien de face, sans reflet, recadrée exactement sur les bords de la toile (ou du cadre si le cadre sert de repère). C'est cette image que l'appli reconnaît.
2. Une compo After Effects aux mêmes proportions que cette photo, la photo servant de calque de fond pour caler l'animation au pixel près.
3. Un master en ProRes 4444 avec alpha, ou une séquence PNG, pour que Damien puisse réencoder.
4. Une version MP4 H.264 pour tester tout de suite : 1080 px sur le grand côté (1920 px au maximum), 25 ou 30 images par seconde, sans son.
5. Une boucle propre : la dernière image enchaîne sur la première. Pour la démo, 10 à 30 secondes suffisent. Une boucle plus longue reste possible, mais chaque vidéo doit peser quelques Mo (moins de 8 Mo) pour se charger vite en 4G.

Les vidéos sont exportées sans son : c'est le choix d'Aloïs, et les navigateurs mobiles ne lancent une vidéo automatiquement que si elle est muette.

## Reconnaissance des tableaux

Il faut d'abord tester les vrais tableaux : un tableau abstrait n'est pas forcément mal reconnu. Si le test échoue, la meilleure piste est un cadre en chêne portant un motif marqué et non répétitif, plutôt qu'un cadre nu.

**Comment marche la reconnaissance.** Les outils web (MindAR, 8th Wall) repèrent des « points d'accroche » dans l'image : coins, ruptures nettes, textures contrastées. Ce qui les gêne, ce sont les aplats, les dégradés doux, les motifs répétitifs et les reflets du vernis. Une toile abstraite pleine de touches contrastées peut très bien passer, une toile en aplats non.

**Sur l'idée du cadre.** Les deux ont en partie raison :

- Aloïs a raison sur l'alignement. Une fois un repère reconnu, l'animation se cale toujours au même endroit par rapport à lui, comme du mapping. Peu importe que le repère soit la toile, le cadre ou un QR code, tant que sa position par rapport au tableau est fixe.
- Damien a raison sur la détection. Un cadre en chêne uni est une bande fine, sans coins marquants, avec un veinage répétitif : il risque d'être aussi mal reconnu que la toile.

| Option | Principe | Avis |
| --- | --- | --- |
| Tester les toiles telles quelles | Passer la photo de chaque tableau dans l'outil de MindAR, qui affiche les points d'accroche trouvés | À faire en premier, 10 minutes par tableau, ça tranche le débat |
| Cadre en chêne avec motif | Cadre large (6 à 10 cm) gravé, pyrogravé ou peint avec un motif contrasté, différent à chaque coin. La photo de référence inclut le cadre | Meilleure piste si les toiles seules échouent, et le motif peut devenir une signature visuelle de la série |
| QR code comme repère | Le QR (ou une plaque imprimée autour) est à une position fixe sous le tableau et sert de cible. L'animation est décalée vers le haut | Très fiable à détecter, mais petit par rapport au tableau : l'animation tremble un peu de loin et se perd si le QR sort de l'écran |
| Petits marqueurs aux quatre coins | Quatre pastilles discrètes sur le cadre | Bon calage, mais plus de code et moins esthétique |
| Sans suivi | Le visiteur aligne son téléphone sur un gabarit affiché à l'écran, l'animation reste fixe | Solution de secours, marche partout mais perd l'effet « magique » |

L'éclairage est le risque principal : à la bibliothèque, des spots sur de la peinture à l'huile créeront des reflets qui masquent des zones du tableau. Il faut tester sous les vrais spots, orienter la lumière en biais, et préférer un vernis mat.

## Démo du week-end

Une démo avec un tableau et une vidéo MP4 est faisable en 3 heures environ avec MindAR et three.js, sur une page web statique en HTTPS. Le reste du temps sert à la fiabiliser sur iPhone.

**Stack conseillée**

| Outil | État en décembre 2026 | Avis pour ce projet |
| --- | --- | --- |
| [MindAR](https://github.com/hiukim/mind-ar-js) + three.js | Open source (MIT), version 1.2.5, maintenu par une seule personne, fait pour l'image tracking | Choix recommandé : léger, gratuit, exemples prêts à l'emploi, outil en ligne pour générer la cible |
| [8th Wall](https://8thwall.org/blog/8th-wall-open-source) | Plateforme hébergée fermée le 28 février 2026. Le moteur est devenu gratuit, le module Image Targets est en open source (MIT) | Suivi souvent plus robuste, mais mise en place plus lourde depuis la fin de l'hébergement. Plan B si MindAR décroche trop |
| [AR.js](https://github.com/AR-js-org/AR.js) | Open source, image tracking (NFT) moins précis que MindAR | Utile seulement pour l'option « QR code ou marqueur comme repère » |
| WebXR | Pas disponible dans Safari sur iPhone | À écarter : une grande partie des visiteurs ont un iPhone |

**Déroulé proposé (2 à 6 h)**

1. Photographier un tableau de face et le recadrer, puis générer le fichier cible `.mind` avec l'outil en ligne de MindAR et regarder le nombre de points trouvés (30 min).
2. Créer une page statique : MindAR + three.js, un plan aux proportions du tableau, la vidéo d'Aloïs en texture (1 h).
3. La mettre en ligne en HTTPS, obligatoire pour la caméra (Netlify, Vercel ou GitHub Pages), et tester sur un vrai téléphone (30 min).
4. Régler l'iPhone : bouton « Commencer » pour lancer la vidéo, vidéo muette et lue dans la page, pause quand le tableau sort de l'écran (1 h).
5. Générer le QR code vers l'URL et l'imprimer (15 min).
6. Si le temps le permet : lissage des tremblements, deuxième tableau, transparence en « stacked alpha », écran de chargement (jusqu'à 2 h).

**Résultat attendu dimanche soir** : un QR code qui ouvre la page, un tableau qui s'anime sur iPhone et Android, et la réponse à la question de la reconnaissance pour au moins un tableau abstrait.

**Tableau de la démo** : [Un printemps sans nom](https://alois-lamotte.com/painting/un-printemps-sans-nom), un tableau abstrait, ce qui tranche aussi la question de la reconnaissance. Aloïs anime des éléments un peu partout, dans une vidéo plein cadre qui reste dans les limites du tableau : un MP4 opaque suffit. Les débordements hors du cadre avec transparence viendront plus tard.

**Ce dont Damien a besoin d'Aloïs avant de commencer** : la photo de référence de ce tableau, la boucle MP4 de 10 à 30 secondes calée sur cette photo, et l'accès au tableau réel pour tester, si possible sous un spot.

## MVP puis cible idéale

Le MVP est l'exposition du 5 février 2027 à la bibliothèque : il vaut le coup dès qu'elle tourne seule pendant 3 semaines, avec une animation qui apparaît en moins de 3 secondes dans 9 essais sur 10, sur les téléphones des visiteurs, sous les spots du lieu.

**Périmètre du MVP**

- Un seul QR code et une seule page qui reconnaît les 10 à 15 tableaux (une cible MindAR multi-tableaux).
- Chaque vidéo se charge seulement quand son tableau est reconnu, et reste en mémoire si le visiteur y revient.
- Vidéos de quelques Mo, plein cadre, en boucle, sans son, adaptées à la 4G/5G sans Wi-Fi.
- Guidage à l'écran : autoriser la caméra, « pointe un tableau », « recule un peu ». Le visiteur passe librement d'un tableau à l'autre.
- Aucune information sur l'œuvre à l'écran : les cartels physiques s'en chargent.
- Fonctionne dans Safari sur iPhone et Chrome sur Android, sans appli.
- Solution de repli si la caméra est refusée : un message simple qui explique comment l'autoriser.
- Animation stable : lissage des tremblements, pause quand le tableau sort de l'écran.
- Hébergement statique en HTTPS, à coût nul ou presque. Damien ajoute ou retire un tableau en déposant sa photo et sa vidéo, sans interface d'administration.
- Dispositif réutilisable : une nouvelle expo ne demande qu'une nouvelle liste de tableaux et un nouveau QR.
- Test sur place avant le vernissage, sous les vrais spots, avec au moins un iPhone récent, un iPhone ancien et deux Android.

**Cible idéale**

- Débordements hors du cadre : des éléments qui sortent du tableau, avec transparence.
- Effets plus riches : plusieurs couches, petit effet de profondeur quand on bouge.
- Interaction légère : toucher l'écran pour révéler un détail.
- Version français et anglais pour les textes de guidage.
- Kit clé en main pour les lieux d'exposition : QR imprimé, consignes d'éclairage, page de diagnostic.
- Statistiques de reconnaissance par tableau, pour savoir lesquels décrochent.
- Une appli native seulement si un jour il faut des effets 3D lourds.

## Questions ouvertes pour Aloïs

Les réponses déjà données par Aloïs sont dans la section Le besoin. Restent ouvertes :

- [ ] À quelle distance les visiteurs peuvent-ils reculer devant chaque tableau dans la bibliothèque, et combien seront devant en même temps au vernissage ?
- [ ] Peut-on régler l'orientation des spots de la bibliothèque pour limiter les reflets ?
- [ ] Les cadres en chêne sont-ils envisagés de toute façon, ou seulement si la reconnaissance échoue ?
- [ ] Où afficher le QR code unique : à l'entrée, près de chaque tableau, sur les cartels ?
- [ ] La page doit-elle vivre sur le site d'Aloïs ou sur une adresse à part ?
- [ ] Quel budget pour l'hébergement, les cadres et le temps de développement ?
