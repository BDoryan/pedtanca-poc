PedTanca est développé en TypeScript avec React, Electron et Vite. Le code est disponible sur [GitHub](https://github.com/BDoryan/pedtanca-poc).

## Installer l'environnement de développement

Installez Git et Node.js 22.12 ou supérieur, puis exécutez les commandes suivantes.

```bash
git clone https://github.com/BDoryan/pedtanca-poc.git
cd pedtanca-poc
npm ci
npm ci --prefix landing-page
```

Pour lancer l'application de bureau en développement :

```bash
npm run dev
```

Pour lancer la version navigateur :

```bash
npm run dev:web
```

Ouvrez l'adresse locale affichée dans le terminal. La racine présente le site et le blog. Le bouton **Ouvrir PedTanca** lance le logiciel dans `/app/`.

## Comprendre l'organisation du projet

| Dossier | Responsabilité |
| --- | --- |
| `src/engine` | Règles des concours, historique, tirages et classement. |
| `src/renderer` | Interface React commune aux deux versions. |
| `src/main` et `src/preload` | Fenêtres, stockage et échanges Electron. |
| `src/web` | Stockage navigateur, écrans publics et fonctionnement hors ligne. |
| `src/shared` | Contrats d'échange et traductions françaises. |
| `tests` | Tests du moteur, du stockage et parcours utilisateur. |

L'état d'un concours est reconstitué en rejouant son historique d'actions. Les graines aléatoires sont conservées pour reproduire les tirages.

## Vérifier ses modifications

```bash
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
```

Les tests de bout en bout nécessitent un environnement pouvant exécuter Chromium et Electron. Pour générer les installeurs, utilisez `npm run dist`. Pour compiler la version web, utilisez `npm run build:web`.

Le [README](https://github.com/BDoryan/pedtanca-poc#pour-les-développeurs) décrit aussi le dépannage du bac à sable Chromium sous Linux et le processus de publication GitHub Actions.

## Proposer une modification

Créez une branche ou un fork à partir du dépôt, réalisez votre modification et les vérifications, puis ouvrez une pull request en décrivant le changement. Les contributions sont soumises à la [licence du projet](https://github.com/BDoryan/pedtanca-poc/blob/main/LICENSE).

Pour modifier un tutoriel, le wiki est accessible depuis l'onglet Wiki de GitHub.
