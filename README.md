<div align="center">

<img src="resources/icon.png" alt="Logo PedTanca" width="140" />

# PedTanca

**Organisez vos concours de pétanque simplement : inscriptions, tirage des parties, scores et classement.**

[![Build](https://github.com/BDoryan/pedtanca-poc/actions/workflows/build.yml/badge.svg)](https://github.com/BDoryan/pedtanca-poc/actions/workflows/build.yml)
[![Dernière version](https://img.shields.io/github/v/release/BDoryan/pedtanca-poc?label=version&color=7C2B25)](https://github.com/BDoryan/pedtanca-poc/releases/latest)
[![Version web](https://img.shields.io/badge/version%20web-en%20ligne-452A1E)](https://www.pedtanca.fr/app/)
[![Licence GPL-3.0](https://img.shields.io/badge/licence-GPL--3.0-DDA200)](LICENSE)

[**Découvrir PedTanca**](https://www.pedtanca.fr/) · [**Ouvrir la version web**](https://www.pedtanca.fr/app/) · [Captures](#captures) · [Nouveautés](CHANGELOG.md) · [Pour les développeurs](#pour-les-développeurs)

<img src="docs/captures/tableau.png" alt="Tableau des rencontres d'un concours en doublette" width="900" />

</div>

---

> [!NOTE]
> **PedTanca est la reprise de PetanqueManager**, un logiciel de gestion de concours que j'ai réalisé il y a
> plusieurs années pour le club de pétanque dont je suis membre. Je ne le maintenais plus : PedTanca le
> réécrit entièrement, avec des outils actuels, pour qu'il puisse servir à nouveau, à mon club comme aux autres.

PedTanca reprend la même organisation des écrans que PetanqueManager pour que les habitués s'y retrouvent tout de
suite, avec une interface plus lisible, pensée pour être utilisée au bord des terrains.

C'est un **projet étudiant, gratuit, libre et open source** (licence [GPL-3.0](LICENSE)).
Il fonctionne **entièrement sans internet** : les concours restent sur votre appareil et ne sont jamais envoyés en ligne.

## Ce que fait PedTanca

- **Création en 4 étapes** : nom et discipline, déroulement, composition, formation (tête-à-tête, doublette, triplette).
- **Inscription des équipes** au clavier, avec recherche par joueur ou par numéro d'équipe.
  Une simulation inscrit des équipes fictives pour essayer.
- **Tirage des parties** : à chaque tour, les équipes de même niveau se rencontrent.
  Avec un nombre impair d'équipes, une équipe est exemptée (gagnée 13 à 6), jamais deux fois de suite la même.
- **Saisie des scores** en deux clics : on choisit l'équipe gagnante, puis les points du perdant.
- **Tirage manuel de chaque tour** : vous lancez le tour suivant quand les équipes sont prêtes,
  et le concours se termine toujours avec le même nombre de parties pour chaque équipe.
- **Tableau des rencontres** : chaque tour sur une ligne, à parcourir comme un plan (glisser pour se déplacer,
  Ctrl + molette pour zoomer).
- **Annuler / Rétablir** toutes les actions, à tout moment.
- **Écrans publics** pour la buvette ou le panneau d'affichage : parties en cours et classement, en grand, en plein écran.
- **Impression et PDF** : rencontres, classement par équipes, classement par joueurs.
- **Mises à jour automatiques** depuis ce dépôt.
- **Un problème ? Une idée ?** Un formulaire, sans compte à créer, pour signaler un souci ou proposer une amélioration.

## Installer

### Sur ordinateur

Téléchargez l'installeur de votre système sur la page de la **[dernière version](https://github.com/BDoryan/pedtanca-poc/releases/latest)** :

| Système | Fichier à télécharger |
| --- | --- |
| **Windows** | `PedTanca-…-win-x64.exe` |
| **macOS** (Apple Silicon : M1, M2…) | `PedTanca-…-mac-arm64.dmg` |
| **macOS** (Intel) | `PedTanca-…-mac-x64.dmg` |
| **Linux** (toutes distributions) | `PedTanca-…-linux-x86_64.AppImage` |
| **Linux** (Debian, Ubuntu) | `PedTanca-…-linux-amd64.deb` |

> [!WARNING]
> **Windows ou macOS vont vous mettre en garde à l'installation : c'est normal.**
>
> À la première ouverture, Windows affiche « Windows a protégé votre ordinateur » (Microsoft Defender SmartScreen) :
> cliquez sur *Informations complémentaires* puis *Exécuter quand même*. Sur macOS, si l'ouverture est bloquée,
> allez dans *Réglages Système* → *Confidentialité et sécurité* puis cliquez sur *Ouvrir quand même*.

<details>
<summary><b>Pourquoi cet avertissement ?</b></summary>

Windows et macOS font confiance aux logiciels **signés** : l'éditeur achète un certificat qui prouve son identité,
et chaque installeur porte cette signature. Un logiciel non signé, ou encore peu téléchargé, est signalé par
précaution, qu'il soit dangereux ou non. L'avertissement ne veut pas dire qu'un virus a été trouvé :
il veut dire que Windows ne sait pas qui a publié le fichier.

PedTanca est un projet personnel et gratuit. Je n'ai pas de certificat de signature : chez Microsoft comme chez Apple,
c'est un abonnement payant, à renouveler chaque année (de l'ordre de 100 € par an chez Apple, et jusqu'à plusieurs
centaines d'euros par an pour un certificat Windows reconnu), un coût que je ne peux pas assumer pour un logiciel
distribué gratuitement.

Pour vous rassurer :

- le code source est entièrement public, dans ce dépôt ;
- les installeurs ne sont pas fabriqués sur mon ordinateur, mais par GitHub Actions à partir de ce code
  (voir l'onglet [Actions](https://github.com/BDoryan/pedtanca-poc/actions)) ;
- l'application n'envoie aucune donnée de vos concours : elle consulte ce dépôt pour savoir si une nouvelle version
  existe, n'envoie des statistiques anonymes que si vous l'avez accepté, et « Un problème ? Une idée ? » n'envoie que
  ce que vous y écrivez ;
- vous pouvez aussi utiliser la [version web](https://www.pedtanca.fr/app/), qui ne demande aucune installation.

</details>

L'application se met ensuite à jour toute seule : la nouvelle version se télécharge en arrière-plan et
s'installe à la fermeture, ou tout de suite avec « Redémarrer maintenant » en bas de la barre latérale.
Sur macOS, l'application signale la nouvelle version et ouvre sa page de téléchargement.

### Sur tablette ou dans le navigateur

Ouvrez **[www.pedtanca.fr/app/](https://www.pedtanca.fr/app/)**, puis :

- **Chrome, Edge, Android** : bouton « Installer l'application » en bas de la barre latérale ;
- **iPhone, iPad** : dans Safari, *Partager* → *Sur l'écran d'accueil*.

Après une première ouverture avec internet, l'application fonctionne **hors ligne**.

> [!IMPORTANT]
> Dans la version web, les concours sont enregistrés dans le navigateur de l'appareil. Pensez à
> « Télécharger une sauvegarde » (icône sur chaque concours) : vider les données du navigateur les efface,
> et Safari les efface après 7 jours sans utilisation si l'application n'est pas sur l'écran d'accueil.
> « Restaurer une sauvegarde » les retrouve, sur le même appareil ou sur un autre.

L'affichage est prévu pour les écrans d'au moins 1024 pixels de large : ordinateur, ou tablette tenue à l'horizontale.

## Captures

<table>
  <tr>
    <td width="50%"><img src="docs/captures/accueil.png" alt="Accueil" /><br /><sub><b>Accueil</b> : actions rapides et avancement de chaque concours.</sub></td>
    <td width="50%"><img src="docs/captures/equipes.png" alt="Page des équipes" /><br /><sub><b>Équipes</b> : inscriptions, recherche et parties en cours.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/captures/saisie-score.png" alt="Saisie du score" /><br /><sub><b>Score</b> : l'équipe gagnante marque 13, on choisit les points du perdant.</sub></td>
    <td><img src="docs/captures/tour-termine.png" alt="Tour terminé" /><br /><sub><b>Fin de tour</b> : tirer le tour suivant ou terminer le concours.</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/captures/ecran-public.png" alt="Écran public des parties en cours" width="70%" /><br /><sub><b>Écran public</b> : les parties en cours, lisibles de loin.</sub></td>
  </tr>
</table>

## Déroulement d'un concours

PedTanca gère aujourd'hui le **parcours avec nombre de parties non défini**, en **équipes formées**,
avec un score fixe en 13 points.

1. **Inscriptions** : au moins 4 équipes. L'ordre de départ est tiré au sort au lancement du concours.
2. **Tours** : les équipes sont appariées dans l'ordre du classement (1re contre 2e, 3e contre 4e…).
   S'il y a un nombre impair d'équipes, l'une d'elles est exemptée et gagne 13 à 6. Elle est tirée au sort
   parmi celles qui ont été exemptées le moins souvent.
3. **Fin de tour** : quand toutes les parties ont un résultat, vous choisissez de tirer le tour suivant
   ou de terminer le concours. Rien n'est tiré d'avance, et un tour commencé doit être fini avant de terminer.
4. **Classement** : points de parcours (une partie jouée ou une exemption = 1 point), puis victoires,
   puis différence de points.

Les autres déroulements et compositions de l'ancienne version reviendront dans de prochaines versions.

---

## Pour les développeurs

TypeScript, Electron, React et Vite. Le même code sert l'application de bureau et la version web.

```bash
npm ci
npm ci --prefix landing-page
npm run dev           # application de bureau en développement
npm run dev:web       # site à la racine, application web dans /app/
npm run build:web     # site et application web dans out/web/
npm test              # tests unitaires (Vitest)
npm run typecheck     # vérification des types
npm run test:e2e      # compile, puis parcours complets dans Electron et dans Chrome (Playwright)
npm run dist          # installeurs dans dist/
```

`PM_SCREENSHOTS=/un/dossier npm run test:e2e` enregistre une capture de chaque écran des parcours.

Le [site de présentation](landing-page/README.md) est généré par Astro. Chaque [article du blog](landing-page/src/content/blog/), [guide](landing-page/src/content/guides/) ou [fiche de fonctionnalité](landing-page/src/content/fonctionnalites/) est un fichier Markdown.

<details>
<summary><b>Organisation du code</b></summary>

| Dossier | Rôle |
| --- | --- |
| `src/engine` | Règles du concours, sans dépendance : inscriptions, tirage, tours, résultats, classement. |
| `src/main` | Processus principal d'Electron : fenêtres, stockage, impression, mises à jour. |
| `src/preload` | Pont sécurisé entre l'interface et le processus principal (`window.pm`). |
| `src/renderer` | Interface React, commune au bureau et au web. |
| `src/web` | Version web : fournit `window.pm` dans le navigateur (IndexedDB, onglets, service worker). |
| `src/shared` | Libellés français, schémas de validation, contrat des échanges. |
| `tests/engine` | Tests unitaires du moteur et du stockage. |
| `tests/e2e`, `tests/web` | Parcours complets dans Electron et dans Chrome. |

</details>

<details>
<summary><b>Données et historique</b></summary>

Chaque concours est un fichier JSON : sa configuration et l'historique de ses actions (inscriptions, démarrage,
résultats, tirages…). L'état est recalculé en rejouant cet historique : annuler retire la dernière action,
rétablir la rejoue. Chaque tirage au sort garde sa graine, si bien qu'un historique rejoué donne toujours le même résultat.

- **Bureau** : `~/.config/PetanqueManager/contests` (Linux), `%APPDATA%\PetanqueManager\contests` (Windows),
  `~/Library/Application Support/PetanqueManager/contests` (macOS). Les écritures passent par un fichier temporaire
  puis un renommage : un arrêt brutal ne corrompt jamais un concours.
- **Web** : base IndexedDB du navigateur, modifiée sous un verrou partagé entre onglets.

Les identifiants internes (nom du paquet, dossier de données) restent ceux de PetanqueManager pour que les concours
déjà enregistrés soient retrouvés. Les fichiers de version 1 gardent leur tirage automatique pour être relus à l'identique.

</details>

<details>
<summary><b>Intégration et publication continues</b></summary>

Chaque version se prépare sur sa propre branche, `version/X.Y.Z`, puis rejoint `main` pour être publiée :

1. créer la branche depuis `main` et fixer le numéro : `npm version X.Y.Z --no-git-tag-version` ;
2. noter chaque modification dans [`CHANGELOG.md`](CHANGELOG.md), section `## [X.Y.Z] — non publiée` ;
3. pousser la branche : la CI vérifie tout et fabrique les installeurs, sans rien publier ;
4. pour publier, dater la section du journal et fusionner la branche dans `main`.

`.github/workflows/build.yml` lance GitHub Actions à chaque envoi et sur chaque pull request :

1. **Vérifications** : section du journal pour la version de `package.json` (et branche `version/X.Y.Z` cohérente),
   types, tests unitaires, parcours complets dans Electron et dans Chrome (captures jointes au lancement).
2. **Installeurs** Linux, Windows et macOS, téléchargeables dans « Artifacts » pendant 30 jours.
3. **Sur `main`** : publication de la Release `vX.Y.Z` avec les installeurs, les fichiers `latest*.yml` lus par les
   applications installées et la section du journal comme notes ; mise en ligne de la version web sur GitHub Pages.
   Une version déjà publiée n'est jamais republiée.

</details>

<details>
<summary><b>Linux : bac à sable de Chromium en développement</b></summary>

Sur Ubuntu 23.10 et suivants, `npm run dev` peut s'arrêter avec
« The SUID sandbox helper binary was found, but is not configured correctly ». Pour garder le bac à sable,
après chaque `npm install` :

```bash
sudo chown root:root node_modules/electron/dist/chrome-sandbox
sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
```

Le paquet `.deb` règle ces droits à l'installation.

</details>

<details>
<summary><b>Par rapport à PetanqueManager (Java)</b></summary>

- Tirage au sort équitable : l'ancien mélange ne plaçait jamais le dernier élément tiré.
- L'équipe exemptée n'est plus aussi appariée dans le même tour, et ce n'est plus toujours la même.
- Le tour suivant n'est plus tiré d'avance : arrêter le concours ne donne plus de victoire en trop à une équipe exemptée.
- Les données sont dans le dossier utilisateur et non plus à côté du programme.
- Retirés : anciens fichiers `.pm`, page des paramètres, journal de bord, crédits, licence, statistiques,
  base de joueurs, rapport de bug, extensions, console développeur, et tout ce qui dépendait de l'ancien site.

</details>

<details>
<summary><b>Statistiques anonymes (PostHog)</b></summary>

Après la présentation, un bandeau propose d'accepter ou de refuser les statistiques. Vous pouvez continuer
sans répondre. Vous pouvez aussi modifier votre choix en bas du menu. Seul un accord explicite déclenche
l'envoi des événements suivants à PostHog en Europe.

`app_opened`, `contest_created`, `contest_started`, `round_drawn`, `contest_finished`, `simulation_used`,
`public_screen_opened`, `print_opened`, `feedback_opened`, `terrains_set`.

Ces événements indiquent la version de PedTanca, la plateforme (web ou bureau), le système
d'exploitation et, selon l'action, des compteurs ou des choix de configuration. Les noms des concours, des équipes
et des joueurs ne sont jamais transmis. L'application utilise un identifiant aléatoire, supprimé en cas de refus,
sans créer de profil de personne. Ces événements partent directement par `fetch` (`src/renderer/src/lib/analytics.ts`).

Avec le même accord, le logiciel (web et bureau) enregistre aussi l'écran pour les *replays* de PostHog
(`src/renderer/src/lib/replay.ts`). La bibliothèque `posthog-js` est intégrée à l'application et ne se charge
qu'après l'accord. Aucun script n'est téléchargé. Seuls les textes de l'interface (`fr.json`, avec leurs
variables), les nombres et les dates restent lisibles (`src/shared/interface-text.ts`). Tout le reste,
notamment les noms des joueurs, des équipes, des clubs et des concours, ainsi que toutes les saisies, est
remplacé par des étoiles, y compris dans les attributs comme `title` ou `aria-label`. La console et les requêtes réseau ne sont pas
enregistrées. Sur ordinateur, l'adresse de la page, qui contient le dossier de l'utilisateur, devient
`app://pedtanca/`. Le site de présentation n'est pas enregistré. Un accord donné sur un texte plus ancien
(version 2.5 ou antérieure) est redemandé.

Les versions web et bureau utilisent la clé publique du projet PedTanca (`phc_…`) définie dans `POSTHOG_KEY`.
Pour utiliser un autre projet européen, définissez `VITE_POSTHOG_KEY` dans un fichier `.env.local` à la racine
avant de compiler. Laissez cette variable vide (`VITE_POSTHOG_KEY=`) pour désactiver les envois et masquer
la demande d'accord. N'utilisez jamais de clé personnelle ou secrète dans l'application.
Dans le projet PostHog, activez *Discard client IP data*.
Pour les replays, laissez *Record user sessions* activé dans les réglages du projet.

</details>

## Licence

PedTanca est un logiciel libre, distribué sous licence [GNU GPL version 3 ou ultérieure](LICENSE) : vous pouvez
l'utiliser, l'étudier, le modifier et le redistribuer, à condition que les versions modifiées restent libres
sous la même licence.

Créé par [Doryan Bessiere](https://www.doryanbessiere.fr).
