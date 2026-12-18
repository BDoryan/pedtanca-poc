# Signalement de problème sans compte GitHub

Le bouton « Signaler un problème » de l'application ouvre un formulaire Google, avec la version et l'appareil
déjà remplis. À chaque réponse, le script [`google-apps-script.js`](google-apps-script.js), attaché au formulaire,
crée une issue `bug` dans ce dépôt. Rien n'est hébergé : Google exécute le script, et le jeton GitHub reste dans
les propriétés privées du script, jamais dans l'application.

## 1. Le formulaire

Titre : **Signaler un problème dans PedTanca**

Description :

> Décrivez ce qui ne marche pas, avec vos mots : chaque détail aide à le corriger.
> Ce signalement sera publié sur la page publique du projet : n'indiquez ni noms de joueurs ni informations personnelles.

| # | Question (intitulé exact) | Type | Obligatoire |
| --- | --- | --- | --- |
| 1 | `Que s'est-il passé ?` | Paragraphe | Oui |
| 2 | `Qu'attendiez-vous ?` | Paragraphe | Non |
| 3 | `Comment refaire le problème ?` | Paragraphe | Non |
| 4 | `Version de PedTanca` | Réponse courte | Non (remplie par l'application) |
| 5 | `Appareil` | Réponse courte | Non (remplie par l'application) |

Les intitulés doivent être identiques à ceux du script (apostrophes droites `'` comprises).

Paramètres → Réponses : **ne pas collecter les adresses e-mail**, ne pas limiter à une réponse
(sinon Google impose la connexion).

## 2. Le jeton GitHub

GitHub → *Settings* → *Developer settings* → *Personal access tokens* → *Fine-grained tokens* → *Generate new token* :

- *Repository access* : **Only select repositories** → `pedtanca-poc` ;
- *Permissions* → *Repository permissions* → **Issues : Read and write** (rien d'autre) ;
- expiration : la plus longue proposée, à renouveler à l'échéance (GitHub prévient par e-mail).

## 3. Le script

1. Dans le formulaire : **⋮** → **Éditeur de scripts**.
2. Remplacer le contenu de `Code.gs` par celui de [`google-apps-script.js`](google-apps-script.js), puis enregistrer.
3. **⚙ Paramètres du projet** → **Propriétés du script** → ajouter `GITHUB_TOKEN` avec le jeton.
4. Choisir la fonction **`installer`** en haut, cliquer sur **Exécuter**, et accepter les autorisations demandées.
5. Envoyer une réponse de test : l'issue doit apparaître dans l'onglet *Issues* du dépôt.

Si une création échoue (jeton expiré, par exemple), Google envoie un e-mail au propriétaire du formulaire.

## 4. Branchement dans l'application

`src/shared/bugReport.ts` contient l'adresse du formulaire et les numéros de ses champs :
`entry.1500313409` (Version de PedTanca, réponse courte) et `entry.1783423165` (Appareil, choix multiple :
« Navigateur web (Google Chrome, Firefox, Edge, ...) », « Application de bureau (Windows) », « (MacOS) », « (Linux) »).
Si une question est recréée ou un choix renommé dans le formulaire, mettre ce fichier à jour.
