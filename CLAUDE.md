# PedTanca — consignes de travail

PedTanca est la réécriture TypeScript (Electron + React + Vite) de PetanqueManager, un logiciel de
concours de pétanque. Il s'adresse à des organisateurs de club, souvent autour de 60 ans et peu habitués
à l'informatique : textes courts, gros boutons, rien d'ambigu. Toujours répondre en français.

## Une branche par version (obligatoire)

Aucune modification du logiciel ne se fait directement sur `main` : `main` contient uniquement les
versions publiées, et chaque envoi sur `main` publie une Release et la version web.

1. **Avant de modifier quoi que ce soit**, se placer sur la branche de la version en préparation :
   - s'il existe déjà une branche `version/X.Y.Z` non fusionnée dans `main` (`git branch -a --no-merged main`),
     continuer dessus ;
   - sinon, partir de `main` à jour et créer `version/X.Y.Z` avec le numéro suivant
     (`git fetch origin && git checkout -b version/X.Y.Z origin/main`) :
     **correctif** (Z+1) pour une correction, **mineure** (Y+1, Z=0) pour une nouveauté ou une amélioration,
     **majeure** (X+1) pour un changement qui casse les habitudes ou les fichiers. Dire à l'utilisateur
     quel numéro est choisi et pourquoi.
2. **Fixer la version** sur la branche : `npm version X.Y.Z --no-git-tag-version` (met à jour
   `package.json` et `package-lock.json`).
3. **Tenir le journal** : chaque modification visible ajoute une ligne dans `CHANGELOG.md`, dans la section
   `## [X.Y.Z] — non publiée`, rubriques `### Ajouté`, `### Modifié`, `### Corrigé`, `### Technique`.
   Écrire pour les utilisateurs (ce qui change pour eux), pas pour les développeurs.
4. **Committer et pousser la branche** (`git push -u origin version/X.Y.Z`) : la CI vérifie tout et fabrique
   les installeurs (téléchargeables dans « Artifacts »), sans rien publier.
5. **Publier uniquement quand l'utilisateur le demande explicitement** :
   - remplacer « non publiée » par la date du jour (« 18 décembre 2026 ») dans le titre de la section ;
   - `git checkout main && git pull && git merge --no-ff version/X.Y.Z`, puis `git push origin main` ;
   - la CI publie la Release `vX.Y.Z` (notes = section du journal) et met la version web en ligne ;
   - suivre le lancement jusqu'au bout et confirmer la publication ; supprimer ensuite la branche.

La CI refuse une branche `version/X.Y.Z` dont `package.json` ne dit pas X.Y.Z, et toute version sans section
dans `CHANGELOG.md`. Une version déjà publiée n'est jamais republiée : toute nouvelle modification passe
par un nouveau numéro.

Seule exception : la documentation seule (`README.md`, `docs/`) peut aller directement sur `main`
si l'utilisateur le demande ; elle ne déclenche aucune publication.

## Avant chaque commit

```bash
npm run typecheck && npm test && npm run build && npm run build:web && npx playwright test
```

Les deux parcours (`tests/e2e` pour Electron, `tests/web` pour la version web) doivent passer.
Recompiler (`npm run build`) avant `playwright test` : le parcours Electron utilise `out/`.
Mettre à jour les tests quand un texte ou un écran change, et regarder les captures avant de conclure
(`PM_SCREENSHOTS=<dossier> npx playwright test`).

## Conventions

- Messages de commit en français, première ligne courte, terminés par la ligne `Co-Authored-By` demandée.
- Pas de `prettier` (aucune configuration dans le projet : il reformaterait dans un autre style).
- Textes de l'interface dans `src/shared/i18n/fr.json`, jamais en dur dans les composants.
- Le moteur (`src/engine`) reste pur et rejoue les actions enregistrées : tout nouveau champ d'action
  doit rester facultatif pour que les concours déjà enregistrés s'ouvrent à l'identique.
- Design : charte PedTanca (bordeaux #7C2B25, brun #452A1E, or #DDA200, titres Bevan, texte Inter) ;
  pas d'effets « gadget », barres d'outils sur une ligne, garder toutes les fonctions existantes.

## Environnement

- Ne jamais utiliser `sudo` ni demander un accès administrateur ; ne pas affaiblir le bac à sable d'Electron.
- `gh` n'est pas connecté : suivre la CI avec l'API publique (`curl https://api.github.com/repos/BDoryan/pedtanca-poc/...`).
- Dépôt : `git@github.com:BDoryan/pedtanca-poc.git` (public). Version web : https://bdoryan.github.io/pedtanca-poc/
