/** Formulaire « Signaler un problème » du dépôt (.github/ISSUE_TEMPLATE/bug.yml). */
const NEW_ISSUE = 'https://github.com/BDoryan/pedtanca-poc/issues/new'

/**
 * Adresse du formulaire, avec la version et l'appareil déjà remplis.
 * Rien d'autre n'est envoyé : la personne décrit elle-même le problème et l'envoie avec son compte GitHub.
 */
export function bugReportUrl(info: { version: string; system: string }): string {
  const params = new URLSearchParams({
    template: 'bug.yml',
    version: info.version.slice(0, 40),
    system: info.system.slice(0, 120)
  })
  return `${NEW_ISSUE}?${params.toString()}`
}
