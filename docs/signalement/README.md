# Problèmes et idées sans compte GitHub

Le bouton « Un problème ? Une idée ? » de l'application ouvre un formulaire Google, avec la version et l'appareil
déjà remplis. À chaque réponse, le script [`google-apps-script.js`](google-apps-script.js), attaché au formulaire,
crée une issue dans ce dépôt : `bug` pour un problème, `enhancement` pour une idée. Rien n'est hébergé : Google exécute le script, et le jeton GitHub reste dans
les propriétés privées du script, jamais dans l'application.

## 1. Le formulaire

Titre : **Un problème ? Une idée ? Dites-le-nous**

Description :

> Un problème avec PedTanca, ou une idée pour l'améliorer ? Expliquez-le avec vos mots : chaque détail compte.
> Votre message sera publié sur la page publique du projet : n'indiquez ni noms de joueurs ni informations personnelles.

Trois sections, les questions avec leur intitulé exact (apostrophes droites `'` comprises) :

**Section 1**

| Question | Type | Obligatoire |
| --- | --- | --- |
| `Votre message concerne` | Choix multiple : `Un problème` / `Une idée ou une suggestion` | Oui |
| `Version de PedTanca` | Réponse courte | Non (remplie par l'application) |
| `Appareil` | Choix multiple (4 choix, voir § 4) | Non (coché par l'application) |

Sur la question `Votre message concerne` : **⋮** → **Accéder à la section en fonction de la réponse** :
`Un problème` → section 2, `Une idée ou une suggestion` → section 3.

**Section 2 — Le problème** (après la section : *Envoyer le formulaire*)

| Question | Type | Obligatoire |
| --- | --- | --- |
| `Que s'est-il passé ?` | Paragraphe | Oui |
| `Qu'attendiez-vous ?` | Paragraphe | Non |
| `Comment refaire le problème ?` | Paragraphe | Non |

**Section 3 — Votre idée**

| Question | Type | Obligatoire |
| --- | --- | --- |
| `Votre idée` | Paragraphe | Oui |
| `En quoi vous aiderait-elle ?` | Paragraphe | Non |

Une issue « problème » reçoit l'étiquette `bug`, une idée l'étiquette `enhancement`.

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
