---
name: jalon
description: Exécute le plan validé du projet AR d'Aloïs, un jalon par session (doc/Workflow_jalons.md). À utiliser dès que l'utilisateur veut faire avancer le projet : « jalon suivant », « on continue », « jalon N », reprise d'un jalon en cours, ou toute demande d'implémentation sur ce projet.
---

# Jalon

Le plan est **validé** : la liste des jalons, leur ordre et leur périmètre sont décidés dans `doc/Workflow_jalons.md`, qui fait foi. Ton rôle : mener le jalon courant de bout en bout, faire toi-même tout ce qui peut l'être, et ne solliciter l'utilisateur qu'aux **points de contrôle humains** : fichiers d'Aloïs, gestes sur le téléphone, dashboard Cloudflare, commandes `sudo`, validation du plan, mise en production.

## Étapes

### 1. Situer

Lis `CLAUDE.md`, `doc/Solution_technique.md`, puis dans `doc/Workflow_jalons.md` la section **Suivi** et la section du jalon courant. Le jalon courant est celui passé en argument, sinon le premier qui n'est pas ✅. Regarde `git status` et `git branch`.

**Fini quand** tu sais quel jalon tu traites, s'il est nouveau (☐) ou en cours (🔄, sur quelle branche), et que l'arbre de travail est propre. S'il reste des modifications non commitées, demande à l'utilisateur ce qu'il veut en faire.

### 2. Prérequis

Traite chaque prérequis du jalon :
- **[Claude]** : fais-le (installer une dépendance npm, encoder, déplacer des fichiers depuis `inbox/`, générer `targets.mind`).
- **[Toi]** : vérifie qu'il est rempli. S'il manque quelque chose, liste précisément quoi et où le déposer (ex. `inbox/<slug>/`), puis arrête-toi.

**Fini quand** tous les prérequis sont présents et vérifiés.

### 3. Branche

- Jalon 0 : `git init -b main`, le jalon se fait directement sur `main`.
- Jalon nouveau : `git switch main && git pull`, puis `git switch -c jalon-N-<slug>` (slug en minuscules et tirets, ex. `jalon-1-demo`).
- Jalon 🔄 : `git switch` sur sa branche.

Passe le jalon à 🔄 dans le Suivi, avec le nom de la branche, et commite.

**Fini quand** tu es sur la branche du jalon et que le Suivi l'indique.

### 4. Plan

Passe en mode plan (EnterPlanMode). Construis le plan à partir du **Brief** du jalon : fichiers créés ou modifiés, ordre de travail, et comment tu vérifieras (tests, contrôles sur le téléphone). Le périmètre reste celui du Brief. Toute idée qui le dépasse va dans les notes du Suivi.

**Fini quand** l'utilisateur a approuvé le plan (ExitPlanMode).

### 5. Implémenter

Avance par petites étapes et commite chaque étape qui marche (messages en français, préfixe `jN:`). Dès que `npm test` existe (jalon 2), lance-le après chaque changement significatif. Pour un bug, trouve la cause avant de corriger et reproduis-le dans un test quand c'est possible.

**Fini quand** toutes les tâches [Claude] du jalon sont faites et que `npm test` est vert (à partir du jalon 2).

### 6. Vérifier sur le téléphone

1. Lance le serveur local en arrière-plan, puis `npm run phone` (redirection `adb reverse` et ouverture de la page sur le téléphone). Si le test se fait sur l'écran du PC, ouvre aussi l'image cible en plein écran (`xdg-open`).
2. Dis à l'utilisateur exactement quel geste faire : accepter la caméra, viser l'écran ou le tableau, reculer, etc.
3. Avant de lui demander quoi que ce soit, lis toi-même l'état du téléphone avec `npm run phone:inspect` (console et capture d'écran ; lis la capture PNG).
4. Demande-lui (AskUserQuestion) si le **critère de fin** du jalon est observé. S'il y a un problème, diagnostique avec la console et la capture, corrige, puis reprends cette étape.

Avant que le jalon 0 fournisse ces scripts, guide l'utilisateur via `chrome://inspect`.

**Fini quand** l'utilisateur confirme avoir observé le critère de fin sur son téléphone.

### 7. Preview et clôture

1. Mets à jour le Suivi : ✅ et notes (réglages retenus, verdicts, écarts, idées reportées). Ajoute à `CLAUDE.md` uniquement les pièges et réglages utiles aux sessions suivantes, ce que le code ne dit pas déjà. Si un choix technique a changé, mets à jour `doc/Solution_technique.md`. Commite.
2. Pousse la branche. Récupère l'URL de preview Cloudflare dans les check-runs du commit (`gh api repos/{owner}/{repo}/commits/{sha}/check-runs`), sinon construis-la : `https://<branche>-alois-ar.giraud-d.workers.dev` (alias de branche Workers). Vérifie avec `curl -I` qu'elle répond.
3. Donne l'URL à l'utilisateur pour un test en 4G, et demande-lui s'il veut fusionner dans `main`, ce qui déploie en production.
4. Après son accord : `git switch main && git merge --no-ff jalon-N-<slug> && git push`.

**Fini quand** `main` est poussé, que le Suivi est à jour et que tu as annoncé le jalon suivant avec les prérequis à fournir par l'utilisateur. Tu ne commences pas le jalon suivant : il fera l'objet d'une nouvelle session.

## Si la session ne suffit pas

Commite l'état, laisse le jalon en 🔄 et note dans le Suivi ce qui est fait et ce qui reste, puis dis à l'utilisateur de relancer « jalon suivant » dans une nouvelle session. L'étape 1 reprendra à partir de ces notes.

## Où écrire quoi

| Information | Fichier |
| --- | --- |
| Plan, jalons, état d'avancement, verdicts | `doc/Workflow_jalons.md` (Suivi) |
| Choix techniques, arborescence, réglages Cloudflare | `doc/Solution_technique.md` |
| Pièges, réglages appris, conventions de travail | `CLAUDE.md` |
| Besoin d'Aloïs | `doc/Cadrage_Animation_AR_des_tableaux_d_alois.md` (lecture seule) |
