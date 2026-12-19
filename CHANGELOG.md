# Journal des modifications

Toutes les évolutions de PedTanca, version par version, de la plus récente à la plus ancienne.
Chaque version publiée correspond à une [Release GitHub](https://github.com/BDoryan/pedtanca-poc/releases),
dont les notes reprennent la section ci-dessous.

Les numéros suivent la règle `majeure.mineure.correctif` :

- **correctif** (2.1.**1**) : une correction, sans changement visible du fonctionnement ;
- **mineure** (2.**2**.0) : une nouveauté ou une amélioration ;
- **majeure** (**3**.0.0) : un changement qui oblige à reprendre ses habitudes ou ses fichiers.

Jusqu'à la 2.0.22, chaque envoi publiait automatiquement une version numérotée d'après la CI :
les numéros manquants (2.0.6, 2.0.7…) sont des publications interrompues, reprises dans la suivante.

## [2.6.0] — 19 décembre 2026

### Modifié

- Enregistrement de l'écran : les textes du logiciel (boutons, titres, explications) restent lisibles,
  pour mieux comprendre où l'on hésite. Les noms des joueurs, des équipes, des clubs et des concours,
  comme tout ce que vous tapez, sont toujours remplacés par des étoiles.
- La question des statistiques le dit désormais. Si vous aviez déjà accepté, PedTanca vous la repose une fois.

## [2.5.1] — 19 décembre 2026

### Corrigé

- Les enregistrements de l'écran arrivent maintenant dans PostHog. En 2.5.0, ils étaient tous refusés
  à la réception, car l'heure de chaque envoi était effacée par erreur.

## [2.5.0] — 19 décembre 2026

### Ajouté

- Si vous acceptez les statistiques, PedTanca enregistre aussi l'écran du logiciel, pour voir où l'on hésite.
  Tous les textes et toutes les saisies y sont remplacés par des étoiles : on voit la mise en page et les clics,
  jamais les noms des joueurs, des équipes ou des concours. Rien n'est enregistré sans votre accord.

### Modifié

- La question des statistiques mentionne l'enregistrement de l'écran. Si vous aviez déjà accepté, PedTanca
  vous la repose une fois, avec ce nouveau texte. Un refus déjà donné reste valable.

## [2.4.0] — 19 décembre 2026

### Ajouté

- Le site www.pedtanca.fr demande lui aussi, dans un bandeau en bas de page, si vous acceptez les
  statistiques anonymes. Avec votre accord, les pages consultées sont comptées pour savoir ce qui intéresse
  les visiteurs. Rien n'est envoyé tant que vous n'avez pas répondu.
- Un seul choix pour le site et pour PedTanca en ligne : accepté ou refusé sur l'un, il vaut aussi sur l'autre.
  Le lien « Statistiques anonymes », en bas de chaque page du site, permet de changer d'avis.

## [2.3.0] — 19 décembre 2026

### Ajouté

- [Le site de PedTanca](https://www.pedtanca.fr/) présente le logiciel avec une démo, des guides et un blog de conseils pour les organisateurs. [Ouvrir PedTanca en ligne](https://www.pedtanca.fr/app/) donne directement accès aux concours, comme l’icône du logiciel installé.

## [2.2.2] — 19 décembre 2026

### Modifié

- Cartes des parties : « En cours » n'est plus écrit à côté de la durée. La couleur suffit :
  pastille jaune tant que la partie se joue, chronomètre gris une fois terminée.

## [2.2.1] — 19 décembre 2026

### Corrigé

- Tableau : sur une carte de partie, le terrain et la durée ne se chevauchent plus. La durée (« En cours · … »)
  s'affiche sous « Partie N » et son terrain, et aucun texte n'est coupé sur deux lignes.

### Technique

- Statistiques (seulement si vous les avez acceptées) : l'ouverture de PedTanca compte aussi comme une
  « page vue », pour que la fréquentation apparaisse dans PostHog. Aucune nouvelle information personnelle n'est envoyée.

## [2.2.0] — 19 décembre 2026

### Modifié

- Après l’écran de bienvenue, un bandeau permet d’accepter ou de refuser les statistiques en un clic.
  Si vous avez déjà fait votre choix, PedTanca le conserve.

## [2.1.0] — 19 décembre 2026

### Ajouté

- Terrains : indiquez combien de terrains vous avez (compteur « Terrains » en haut du concours).
  Au tirage, chaque partie reçoit un terrain ; s'il y a plus de parties que de terrains, les suivantes
  attendent et reçoivent automatiquement le premier terrain libéré. Le terrain s'affiche sur les cartes,
  l'écran public et la feuille imprimée. Le nombre se modifie à tout moment, et s'annule avec « Annuler ».
- Sur ordinateur et sur le web, vous pouvez partager des statistiques d’usage avec PostHog pour aider à
  améliorer PedTanca. La case est décochée par défaut et vous pouvez changer d’avis dans la barre latérale.

### Technique

- Une branche par version (`version/2.1.0`) : les modifications y sont préparées et vérifiées,
  puis publiées en une seule fois quand la branche rejoint `main`.
- Ce journal des modifications, dont chaque section devient les notes de la Release GitHub.
- Le numéro de version est celui du projet, choisi à l'avance, et non plus le numéro du lancement de la CI.

## [2.0.22] — 18 décembre 2026

### Modifié

- « Tableau de bord » garde son fond clair en permanence, pour qu'on le voie toujours comme un bouton.
- La durée d'une partie se recalcule à chaque affichage de sa carte.

## [2.0.21] — 18 décembre 2026

### Modifié

- Barre latérale : « Tableau de bord », « Créer un concours » et « Restaurer une sauvegarde » ont la même
  taille, avec les icônes alignées.
- Cartes de concours plus courtes : l'état et le nombre d'équipes tiennent sur une ligne.

## [2.0.20] — 18 décembre 2026

### Modifié

- Les icônes de sauvegarde et de suppression reviennent à droite de chaque concours.
- « Restaurer une sauvegarde » passe sous « Créer un concours ».
- « Accueil » devient « Tableau de bord ».
- Pied de la barre latérale rangé : version et « Vérifier » sur une seule ligne.

## [2.0.19] — 18 décembre 2026

### Ajouté

- Bouton pour revenir au tableau de bord depuis n'importe quel écran.

### Modifié

- Concours de la barre latérale : état en un mot (Inscriptions, En cours, Terminé) et nombre d'équipes accordé.
- « Vérifier les mises à jour » écrit en toutes lettres.

### Corrigé

- La mise en ligne de la version web réessaie toute seule quand GitHub tarde à trouver le site.

## [2.0.18] — 18 décembre 2026

### Ajouté

- Durée de chaque partie : « En cours · 25 min » pendant le jeu, puis la durée totale.

### Modifié

- Cartes de partie : les points sont dans une case à part, le numéro d'équipe n'apparaît qu'une fois,
  « Terminée » et « contre » disparaissent des parties finies.

## [2.0.17] — 18 décembre 2026

### Ajouté

- Affichage adapté aux tablettes et aux téléphones : menu repliable, page des équipes sur une colonne,
  fenêtres en pleine largeur.

### Modifié

- L'accueil occupe toute la largeur de l'écran.

## [2.0.16] — 18 décembre 2026

### Modifié

- Création d'un concours en trois questions simples (nom, joueurs par équipe, vérification),
  avec un nom proposé d'un clic et beaucoup moins de texte.

## [2.0.15] — 18 décembre 2026

### Modifié

- Les problèmes et idées envoyés par le formulaire ne créent plus d'issue GitHub automatiquement.

## [2.0.13] — 18 décembre 2026

### Modifié

- Accueil repensé pour les personnes peu habituées à l'informatique : concours en cours mis en avant,
  avancement du tour, liste claire des concours.
- Feuille des rencontres et classements imprimés plus lisibles, avec un index « Trouver son équipe ».

## [2.0.10] — 18 décembre 2026

### Ajouté

- Présentation de PedTanca à la première ouverture.
- Statistiques d'utilisation anonymes, seulement avec l'accord de l'utilisateur.
- Licence libre GPL-3.0.

### Modifié

- « Signaler un problème » devient « Un problème ? Une idée ? ».

## [2.0.9] — 18 décembre 2026

### Modifié

- Signaler un problème ne demande plus de compte GitHub : le bouton ouvre un formulaire Google,
  avec la version et l'appareil déjà remplis.

## [2.0.8] — 18 décembre 2026

### Ajouté

- Bouton « Signaler un problème ».
- Mention du créateur et lien vers le projet GitHub.

### Modifié

- « Simulation » passe dans la barre du haut.
- Seul le déroulement disponible est proposé à la création d'un concours.
- Formulaire d'inscription centré.

## [2.0.5] — 18 décembre 2026

### Corrigé

- Mise en ligne de la version web fiabilisée.

## [2.0.4] — 18 décembre 2026

### Ajouté

- Version web installable, utilisable sans internet, avec sauvegarde et restauration des concours.

## [2.0.3] — 18 décembre 2026

### Modifié

- Le tour suivant se tire à la main : une équipe exemptée d'un tour jamais joué n'a plus de victoire en trop.
- Un concours ne peut plus se terminer au milieu d'un tour commencé.

## [2.0.2] — 16 décembre 2026

### Ajouté

- Mises à jour automatiques de l'application, depuis les Releases GitHub.

## [2.0.0] — 16 décembre 2026

### Ajouté

- Réécriture complète de PetanqueManager en TypeScript, sous le nom PedTanca : concours
  « nombre de parties non défini » en équipes formées, inscriptions, tirages, saisie des scores,
  classements, écrans publics, impression et PDF, annuler et rétablir.
- Design PedTanca, tableau des rencontres déplaçable, installeurs Windows, macOS et Linux.
