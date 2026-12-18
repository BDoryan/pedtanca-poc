Vous pouvez utiliser PedTanca sur votre ordinateur ou directement dans un navigateur. Les deux versions permettent de gérer vos concours hors connexion.

## Sur un ordinateur

1. Ouvrez la page [Télécharger la dernière version](https://github.com/BDoryan/pedtanca-poc/releases/latest).
2. Descendez jusqu'à la section **Assets** (fichiers disponibles).
3. Choisissez le fichier adapté à votre système.

| Système | Fichier |
| --- | --- |
| Windows 64 bits | `PedTanca-…-win-x64.exe` |
| Mac avec puce Apple (M1, M2…) | `PedTanca-…-mac-arm64.dmg` |
| Mac avec processeur Intel | `PedTanca-…-mac-x64.dmg` |
| Linux 64 bits | `PedTanca-…-linux-x86_64.AppImage` |
| Debian ou Ubuntu 64 bits | `PedTanca-…-linux-amd64.deb` |

### Windows

Ouvrez le fichier `.exe`, suivez l'assistant d'installation, puis lancez PedTanca depuis le menu Démarrer.

### macOS

Ouvrez le fichier `.dmg`, glissez l'application dans le dossier Applications, puis lancez-la depuis ce dossier.

Les installeurs Windows et macOS ne disposent actuellement pas de certificat de signature. Le système peut donc afficher un avertissement. Téléchargez toujours les fichiers depuis le [dépôt officiel](https://github.com/BDoryan/pedtanca-poc/releases/latest). Vous pouvez également utiliser la version navigateur.

### Linux

Pour un fichier AppImage, ouvrez ses propriétés dans le gestionnaire de fichiers, autorisez son exécution comme programme, puis double-cliquez dessus.

Pour un fichier DEB, ouvrez-le avec votre gestionnaire de logiciels ou utilisez la commande ci-dessous depuis le dossier de téléchargement, en adaptant le nom au fichier téléchargé.

```bash
sudo apt install ./PedTanca-VERSION-linux-amd64.deb
```

## Dans le navigateur ou sur une tablette

1. Ouvrez [la version web de PedTanca](https://bdoryan.github.io/pedtanca-poc/) avec une connexion internet.
2. Sur Chrome ou Edge, si le bouton **Installer l'application** apparaît en bas du menu, cliquez dessus et suivez les indications du navigateur.
3. Sur iPhone ou iPad, ouvrez la page dans Safari, utilisez **Partager**, puis **Sur l'écran d'accueil**.
4. Vous pourrez ensuite lancer PedTanca depuis son icône. Vous pouvez aussi continuer à l'utiliser dans votre navigateur.

Après un premier chargement complet, vérifiez que PedTanca s'ouvre hors connexion avant de partir sur les terrains.

> [!IMPORTANT]
> Sur le web, vos concours sont conservés dans les données du navigateur. Téléchargez régulièrement une [sauvegarde](Sauvegarder-et-restaurer.md), notamment avant de changer d'appareil.

## Première ouverture

![Présentation affichée à la première ouverture](images/premiere-ouverture.png)

Cliquez sur **Commencer**. Un bandeau en bas de l'écran vous propose de partager des statistiques anonymes. Cliquez sur **Accepter** ou **Refuser**, ou continuez sans répondre. Aucun envoi ne démarre sans votre accord. Vous pouvez changer d'avis en bas du menu.

Sur un écran étroit, le bouton **Menu** permet d'accéder à la liste des concours et aux autres actions. Sur tablette, la position horizontale est pratique pour consulter les rencontres.

**Prochaine étape** — [Organiser un concours d'essai](Organiser-un-concours-essai.md).
