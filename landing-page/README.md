# Site et blog de PedTanca

Le site est généré en HTML par Astro. Les articles se rédigent en Markdown, dans [`src/content/blog/`](src/content/blog/). Aucune base de données ni interface d’administration n’est nécessaire.

## Ouvrir le site en local

Depuis la racine du dépôt, avec Node.js 22.12 ou plus récent, lancez les commandes suivantes.

```bash
npm ci
npm ci --prefix landing-page
npm run dev:web -- --host 127.0.0.1
```

Ouvrez [l’accueil](http://127.0.0.1:4321/), [le blog](http://127.0.0.1:4321/blog/) ou [l’application](http://127.0.0.1:4321/app/). Si le port est occupé, utilisez l’adresse indiquée dans le terminal. La vitrine et le logiciel partagent le même serveur. Les sources de l’application restent dans `../src/`.

## Écrire un article

1. Dupliquez [`modele.md`](src/content/blog/modele.md) dans le même dossier. Un nom comme `concours-du-dimanche.md` donne l’adresse `/blog/concours-du-dimanche/`. Privilégiez les minuscules et les tirets.
2. Modifiez le titre, la description et la date au format `AAAA-MM-JJ` entre les deux lignes `---`. Gardez `brouillon: true` pendant la rédaction.
3. Écrivez le contenu sous le deuxième `---`. Le site affiche déjà le titre et la description. Commencez les intertitres par `##`.
4. Ouvrez l’adresse de l’article directement avec le serveur de développement. [Voir le modèle en brouillon](http://127.0.0.1:4321/blog/modele/). Un brouillon est absent des listes et du site généré. Son fichier source reste lisible par les personnes qui ont accès au dépôt.
5. Pour inclure l’article dans le prochain site généré, passez à `brouillon: false`. Le blog présente les articles du plus récent au plus ancien et l’accueil reprend les trois premiers. La date détermine l’ordre, elle ne programme aucune publication.

La rubrique et la couverture sont facultatives. Pour personnaliser l’image, ajoutez-la dans `src/assets/aplats/` puis indiquez par exemple `couverture: ../../assets/aplats/concours.webp`. Sans couverture, la liste utilise une illustration par défaut. Les illustrations du site et leurs consignes de création sont [documentées ici](ILLUSTRATIONS.md).

Pour corriger un article, modifiez son fichier en gardant son nom pour conserver son adresse. Pour le retirer, repassez-le en brouillon ou supprimez le fichier. Pensez à mettre à jour les liens depuis les autres articles.

## Enrichir les guides et les fonctionnalités

Chaque fiche des dossiers [guides](src/content/guides/) et [fonctionnalités](src/content/fonctionnalites/) suit le même principe. Remplacez la date par un entier `ordre` pour classer les fiches. Les guides de la rubrique `Formation` apparaissent aussi sur l’accueil. Les titres de niveau deux alimentent le sommaire de chaque page.

Pour ajouter une capture du logiciel, suivez cet exemple dans l’en-tête du fichier Markdown.

```yaml
ordre: 6
capture:
  image: ../../../../docs/wiki/images/sauvegarde.png
  legende: Les commandes de sauvegarde et de restauration de la version web
```

Utilisez des liens relatifs depuis la page publiée, par exemple `[Ouvrir PedTanca](../../app/)` ou `[Sauvegarder ses concours](../../guides/sauvegarde/)`. Gardez la barre finale.

## Vérifier et générer

Depuis la racine du dépôt, lancez les commandes suivantes.

```bash
npm --prefix landing-page run check
npm run build:web
npm run preview:web
```

Le dossier statique `out/web/` contient la vitrine à la racine et le logiciel dans `app/`. La compilation locale ne publie rien. Le workflow GitHub Pages déploie ce dossier après les vérifications sur `main`.

L’adresse par défaut est [www.pedtanca.fr](https://www.pedtanca.fr/). Les URL canoniques, les aperçus de partage, `robots.txt` et `sitemap.xml` suivent cette adresse. Pour un autre hébergement, définissez la variable `SITE_URL` avec l’URL complète, préfixe inclus, avant les commandes de compilation, d’aperçu et de test.

L’icône de la version web installée ouvre directement `/app/`. Le fichier `public/sw.js` assure la transition pour les anciens navigateurs qui avaient enregistré le logiciel à la racine. Il ne faut pas le déclarer dans la vitrine. Si vous changez de domaine, pensez à [sauvegarder les concours](src/content/guides/sauvegarde.md) sur l’ancienne installation avant la migration.

Les liens de téléchargement et d’ouverture de l’application sont dans [`src/links.ts`](src/links.ts). La démo reprend les captures du dépôt dans `../docs/captures/` et `../docs/wiki/images/`. Conservez ces dossiers lors de la compilation.
