# Problèmes et idées, sans compte

Le bouton « Un problème ? Une idée ? » de l'application ouvre un formulaire Google, avec la version et l'appareil
déjà remplis. Les réponses arrivent dans l'onglet *Réponses* du formulaire, rien n'est envoyé ailleurs.

## Le formulaire

Titre : **Un problème ? Une idée ? Dites-le-nous**

Description :

> Un problème avec PedTanca, ou une idée pour l'améliorer ? Expliquez-le avec vos mots : chaque détail compte.
> Inutile d'indiquer des noms de joueurs ou des informations personnelles.

Trois sections, les questions avec leur intitulé exact (apostrophes droites `'` comprises) :

**Section 1**

| Question | Type | Obligatoire |
| --- | --- | --- |
| `Votre message concerne` | Choix multiple : `Un problème` / `Une idée ou une suggestion` | Oui |
| `Version de PedTanca` | Réponse courte | Non (remplie par l'application) |
| `Appareil` | Choix multiple (4 choix, voir plus bas) | Non (coché par l'application) |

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

Paramètres → Réponses : **ne pas collecter les adresses e-mail**, ne pas limiter à une réponse
(sinon Google impose la connexion).

## Branchement dans l'application

`src/shared/bugReport.ts` contient l'adresse du formulaire et les numéros de ses champs :
`entry.1500313409` (Version de PedTanca, réponse courte) et `entry.1783423165` (Appareil, choix multiple :
« Navigateur web (Google Chrome, Firefox, Edge, ...) », « Application de bureau (Windows) », « (MacOS) », « (Linux) »).
Si une question est recréée ou un choix renommé dans le formulaire, mettre ce fichier à jour.
