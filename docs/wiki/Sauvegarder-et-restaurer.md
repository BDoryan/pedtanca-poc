Vos concours sont enregistrés automatiquement sur votre appareil. Une copie de sauvegarde vous permet de les conserver après une suppression accidentelle ou de les déplacer vers un autre appareil.

Si vous utilisiez PedTanca sur un autre domaine, le navigateur conserve vos concours séparément. Exportez chaque concours depuis l’ancienne installation encore accessible et restaurez les fichiers sur [www.pedtanca.fr/app/](https://www.pedtanca.fr/app/).

## Version web — Télécharger une sauvegarde

1. Dans **Mes concours**, retrouvez votre concours.
2. Cliquez sur l'icône de téléchargement intitulée **Télécharger une sauvegarde**.
3. Retrouvez le fichier dans les téléchargements de votre navigateur. Son nom se termine par `.pedtanca.json`.
4. Conservez ce fichier dans un dossier de sauvegarde ou sur un support externe.

Vous pouvez effectuer cette opération à tout moment, y compris au milieu d'un concours. Faites une nouvelle sauvegarde lorsque les résultats évoluent.

![Accueil web avec les commandes de téléchargement et de restauration dans le menu](images/sauvegarde.png)

## Version web — Restaurer une sauvegarde

1. Ouvrez [PedTanca](https://www.pedtanca.fr/app/) sur l'appareil souhaité.
2. Cliquez sur **Restaurer une sauvegarde** dans le menu latéral.
3. Sélectionnez votre fichier JSON de sauvegarde.
4. Le concours restauré s'ouvre automatiquement avec ses équipes, son avancement et son historique.

Si le même concours existe déjà sur l'appareil, la restauration ajoute une copie indépendante. L'original est conservé.

> [!IMPORTANT]
> Vider les données d'un navigateur, changer de profil ou utiliser la navigation privée peut rendre vos concours inaccessibles. Les sauvegardes sont particulièrement importantes sur tablette et dans Safari. Les concours ne sont pas synchronisés automatiquement entre appareils.

## Application de bureau — Faire une copie des concours

La version de bureau conserve les concours dans un dossier utilisateur. Le nom historique du dossier est encore PetanqueManager.

| Système | Dossier habituel |
| --- | --- |
| Windows | `%APPDATA%\PetanqueManager\contests` |
| macOS | `~/Library/Application Support/PetanqueManager/contests` |
| Linux | `~/.config/PetanqueManager/contests` |

1. Fermez PedTanca.
2. Ouvrez le dossier correspondant à votre système dans le gestionnaire de fichiers.
3. Copiez le dossier `contests` vers un support de sauvegarde.

Pour retrouver les données sur un autre ordinateur, installez et ouvrez une première fois PedTanca, fermez-le, puis copiez les fichiers JSON sauvegardés dans son dossier `contests`. Conservez une copie des fichiers déjà présents avant tout remplacement. Relancez PedTanca et vérifiez les concours restaurés.

L'application de bureau actuelle ne propose pas les deux boutons d'import et d'export de la version web. Les fichiers de la réécriture PedTanca sont au format JSON. Les anciens fichiers `.pm` du logiciel Java ne sont pas compatibles.

## Supprimer un concours

Dans **Mes concours**, cliquez sur la corbeille de la fiche du concours, puis vérifiez et confirmez la suppression. Cette suppression ne peut pas être annulée depuis le logiciel. Créez une sauvegarde avant de supprimer un concours que vous pourriez vouloir retrouver.

**À lire aussi** — [Reprendre un concours après une pause](Gerer-les-tours.md#reprendre-un-concours-après-une-pause).
