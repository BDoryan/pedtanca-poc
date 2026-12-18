# PedTanca

Réécriture en TypeScript (Electron + React) de PetanqueManager, logiciel de gestion de concours de pétanque,
désormais sous le nom PedTanca. Les identifiants internes (nom du paquet, dossier de données) restent ceux de
PetanqueManager pour que les concours déjà enregistrés soient retrouvés.
L'interface reprend la structure de l'ancienne version Java/JavaFX : barre latérale de 300 px, assistant de création
en 4 étapes, barre d'outils du concours, gestion des équipes, tableau des tours, écrans publics.
Le visuel suit la charte PedTanca (logo, bordeaux, brun chocolat et or, titres en Bevan, texte en Inter,
icônes Font Awesome). Polices et icônes sont embarquées : rien n'est chargé depuis Internet.

Le tableau des rencontres garde chaque tour sur une seule ligne, sous un en-tête « Tour numéro N ». On s'y déplace
comme sur un diagramme :
glisser avec la souris pour aller en X et en Y, Ctrl + molette pour zoomer, « Recentrer » pour revenir au début.

## Périmètre de la v1

- Parcours « nombre de parties non défini », composition « équipe formée » (tête-à-tête, doublette, triplette).
  Les autres déroulements et compositions restent visibles, grisés, dans l'assistant.
- Score fixe : le gagnant marque 13, le perdant de 0 à 12.
- Simulation d'équipes, annuler / rétablir, écrans publics (parties lancées, classement) avec F11,
  impression et PDF (rencontres, classement par équipes, classement par joueurs).
- Les anciens fichiers `.pm` ne sont pas repris.
- Retirés : import / export de concours, page des paramètres, journal de bord, crédits, licence, notation,
  statistiques, recherche de licenciés, base de joueurs, rapport de bug, liens externes, extensions,
  console développeur. Le logiciel fonctionne entièrement hors ligne.

## Commandes

```bash
npm install
npm run dev          # application en mode développement
npm test             # tests unitaires du moteur et du stockage (Vitest)
npm run typecheck    # vérification des types
npm run build        # compilation dans out/
npm run test:e2e     # compile puis lance le parcours complet dans Electron (Playwright)
npm run dist         # installeurs (electron-builder) dans dist/
```

`PM_SCREENSHOTS=/un/dossier npm run test:e2e` enregistre une capture de chaque écran du parcours.

### Linux : bac à sable Chromium

Sur Ubuntu 23.10 et suivants, Electron s'arrête au démarrage avec
« The SUID sandbox helper binary was found, but is not configured correctly ». Pour garder le bac à sable,
après chaque `npm install` :

```bash
sudo chown root:root node_modules/electron/dist/chrome-sandbox
sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
```

Le paquet `.deb` produit par `npm run dist` règle ces droits à l'installation.

## Intégration et livraison continues

Le fichier `.github/workflows/build.yml` lance GitHub Actions à chaque envoi (`git push`) et sur chaque pull request :

1. **Vérifications** : types, tests unitaires, puis le parcours complet dans Electron.
   Les captures d'écran du parcours sont jointes au lancement (« captures »).
2. **Installeurs** : Linux (AppImage et `.deb`), Windows (`.exe`) et macOS (`.dmg` et `.zip`, Intel et Apple Silicon),
   téléchargeables depuis la page du lancement, rubrique « Artifacts », pendant 30 jours.
   Ils ne sont pas signés : Windows et macOS afficheront un avertissement à la première ouverture.
3. **Publication** : chaque envoi sur `main` publie automatiquement une Release GitHub, numérotée
   `<majeure>.<mineure>.<numéro du lancement>` (ex. `2.0.14`). Pour passer à `2.1.x` ou `3.0.x`,
   changer la version dans `package.json`.

## Mises à jour automatiques

L'application installée consulte les Releases du dépôt (`electron-updater`) dix secondes après son ouverture,
puis toutes les quatre heures, sans rien afficher si la connexion manque. Le pied de la barre latérale
montre la version et permet de relancer la vérification.

- **Windows, Linux (AppImage et `.deb`)** : la nouvelle version se télécharge en arrière-plan et s'installe
  toute seule à la fermeture, ou tout de suite avec « Redémarrer maintenant ». Le `.deb` demande le mot de
  passe administrateur au moment de l'installation.
- **macOS** : sans signature Apple, macOS refuse d'installer une mise à jour ; l'application signale la nouvelle
  version et « Télécharger » ouvre sa page.
- En développement (`npm run dev`) et dans les tests, la mise à jour est désactivée.

## Version web installable (PWA)

La même application existe en version web, publiée sur GitHub Pages à chaque envoi sur `main` :
https://bdoryan.github.io/pedtanca-poc/

- **Installation** : bouton « Installer l'application » en bas de la barre latérale (Chrome, Edge, Android),
  ou « Ajouter à l'écran d'accueil » dans Safari sur iPhone et iPad.
- **Sans internet** : après une première ouverture en ligne, le service worker garde toute l'application
  sur l'appareil. Une nouvelle version se télécharge dès qu'il y a du réseau et s'applique à l'ouverture suivante.
- **Données** : les concours sont enregistrés dans le navigateur (IndexedDB), sur cet appareil seulement.
  « Télécharger une sauvegarde » (sur chaque concours) et « Restaurer une sauvegarde » permettent de les
  sauvegarder ou de les passer d'un appareil à l'autre. Vider les données du navigateur efface les concours ;
  Safari les efface aussi au bout de 7 jours sans utilisation si l'application n'est pas sur l'écran d'accueil.
- **Écrans publics et aperçus** : ils s'ouvrent dans des onglets, tenus à jour en direct ; F11 pour le plein écran.
  L'impression passe par le navigateur, qui propose aussi « Enregistrer en PDF ».

```bash
npm run dev:web       # version web en développement
npm run build:web     # compilation dans out/web
npm run preview:web   # aperçu de la compilation
```

Le code propre à la version web est dans `src/web` : il fournit `window.pm` à la place du preload d'Electron.
Première mise en ligne : dans les réglages du dépôt, *Pages* → *Build and deployment* → *Source* : **GitHub Actions**.

## Organisation du code

| Dossier | Rôle |
| --- | --- |
| `src/engine` | Règles du concours, sans dépendance : inscriptions, tirage, tours, résultats, classement. |
| `src/main` | Processus principal : fenêtres, stockage des concours, impression, échanges avec l'interface. |
| `src/preload` | Pont sécurisé entre l'interface et le processus principal (`window.pm`). |
| `src/renderer` | Interface React. |
| `src/shared` | Libellés français, schémas de validation, contrat des échanges. |
| `tests/engine` | Tests unitaires. |
| `tests/e2e` | Parcours complet dans Electron. |

### Données

Chaque concours est un fichier JSON dans le dossier de données de l'application
(`~/.config/PetanqueManager/contests` sous Linux, `%APPDATA%\PetanqueManager\contests` sous Windows,
`~/Library/Application Support/PetanqueManager/contests` sous macOS).

Le fichier contient la configuration et l'historique des actions (inscriptions, démarrage, résultats…).
L'état du concours est recalculé en rejouant cet historique : annuler retire la dernière action, rétablir la rejoue.
Chaque tirage au sort conserve sa graine dans l'action, si bien qu'un historique rejoué donne toujours le même résultat.
Les écritures passent par un fichier temporaire puis un renommage, pour qu'un arrêt brutal ne corrompe jamais un concours.

### Règles du parcours

- Le concours peut être lancé à partir de 4 équipes ; l'ordre de départ est tiré au sort.
- À chaque tour, les équipes sont appariées dans l'ordre du classement (1re contre 2e, 3e contre 4e…).
- Si le nombre d'équipes est impair, une équipe est exemptée et gagne 13 à 6. Elle est tirée au sort parmi
  celles qui ont été exemptées le moins souvent.
- Classement : points de parcours (un par partie jouée ou exemption), puis victoires, puis différence de points.
- Le tour suivant est créé dès que toutes les parties du tour en cours ont un résultat.
- « Terminer le concours » retire le dernier tour s'il n'a pas commencé.

### Corrections par rapport à l'ancienne version

- Tirage au sort équitable : l'ancien mélange ne plaçait jamais le dernier élément tiré.
- L'équipe exemptée n'est plus aussi appariée dans le même tour, et ce n'est plus toujours la même.
- Les données sont dans le dossier utilisateur et non plus à côté du programme. Aucune donnée n'est envoyée sur internet.
