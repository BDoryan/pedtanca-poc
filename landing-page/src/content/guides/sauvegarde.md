---
titre: Sauvegarder et restaurer un concours
description: Gardez une copie de vos inscriptions et de vos scores pour reprendre un concours dans le navigateur d’un autre ordinateur.
rubrique: Données
ordre: 6
couverture: ../../assets/aplats/papier.webp
capture:
  image: ../../../../docs/wiki/images/sauvegarde.png
  legende: Les commandes de sauvegarde et de restauration de la version web
---

Les concours sont enregistrés au fur et à mesure sur l’appareil de l’organisateur. Pour passer de votre ordinateur à celui du club, emportez une copie qui contient les équipes, les tirages et les résultats.

## Exporter une copie depuis le navigateur

Ouvrez **Mes concours** et repérez le concours par son nom. Utilisez l’icône de sauvegarde de sa fiche. Retrouvez dans les téléchargements le fichier dont le nom se termine par `.pedtanca.json`.

Copiez ce fichier sur un support conservé par le club. Vous pouvez effectuer cette opération en cours de concours. La copie contient les résultats saisis jusqu’à cet instant. Refaites-en une après les derniers scores.

## Vérifier la reprise

1. Sur le second appareil, ouvrez [la version web](../../app/).
2. Choisissez **Restaurer une sauvegarde** et sélectionnez le fichier.
3. Vérifiez le nom du concours, le nombre d’équipes et le dernier score enregistré avant de poursuivre.

Si le concours existe déjà, la restauration crée une copie indépendante. L’original reste disponible. Convenez avec les bénévoles de l’ordinateur à utiliser pour la suite afin d’éviter deux séries de résultats divergentes.

## Retrouver ses concours après un changement d’adresse

Le navigateur conserve les données de chaque domaine séparément. Si vous utilisiez PedTanca sur un autre domaine, ouvrez votre ancienne installation tant qu’elle reste accessible. Exportez chaque concours et restaurez les fichiers sur [www.pedtanca.fr/app/](../../app/). Sur le même domaine, passer de l’accueil à `/app/` ne change rien aux données de votre profil.

## Choisir le bon fichier

Le [classement en PDF](../../fonctionnalites/impression/) sert à relire les résultats. Le fichier JSON permet de reprendre la gestion. Les anciens fichiers `.pm` de PetanqueManager ne sont pas compatibles.

## Et sur l’application de bureau ?

La version de bureau conserve les fichiers dans le dossier utilisateur de PetanqueManager. Fermez le logiciel avant de copier le dossier `contests`. Les deux commandes décrites ci-dessus appartiennent à la version web.
