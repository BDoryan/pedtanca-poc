/** Journal de bord : affiché une fois au premier lancement de chaque version. */
export interface ChangelogEntry {
  version: string
  changes: string[]
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '2.0.0',
    changes: [
      'Nouvelle version de PetanqueManager, réécrite pour les ordinateurs actuels.',
      "Le logiciel fonctionne sans connexion internet et sans licence.",
      "Parcours avec nombre de parties non défini, en équipes formées (tête-à-tête, doublette, triplette).",
      "Le tirage au sort est désormais équitable et une même équipe n'est plus exemptée deux fois de suite.",
      "Annuler / rétablir fonctionne sur toutes les actions, y compris les résultats.",
      "Impression et enregistrement en PDF des rencontres et des classements.",
      "Les concours de l'ancienne version (.pm) ne sont pas repris."
    ]
  }
]
