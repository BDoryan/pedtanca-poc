/**
 * Formulaire Google « Signaler un problème dans PedTanca » : sans compte, chaque réponse devient une issue
 * GitHub grâce au script de docs/signalement/google-apps-script.js.
 */
const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSc7lOq_-fQID9kS62XIkSnegugh0rUUv0bsEJkVR2HCy-5HYA/viewform'
const FIELD_VERSION = 'entry.1500313409'
const FIELD_DEVICE = 'entry.1783423165'

export type BugReportDevice = 'web' | 'windows' | 'macos' | 'linux'

/** Choix de la question « Appareil », à l'identique du formulaire. */
const DEVICE_CHOICES: Record<BugReportDevice, string> = {
  web: 'Navigateur web (Google Chrome, Firefox, Edge, ...)',
  windows: 'Application de bureau (Windows)',
  macos: 'Application de bureau (MacOS)',
  linux: 'Application de bureau (Linux)'
}

/** Adresse du formulaire, avec la version et l'appareil déjà remplis. Rien d'autre n'est transmis. */
export function bugReportUrl(info: { version: string; device: BugReportDevice }): string {
  const params = new URLSearchParams({
    usp: 'pp_url',
    [FIELD_VERSION]: info.version.slice(0, 40),
    [FIELD_DEVICE]: DEVICE_CHOICES[info.device]
  })
  return `${FORM}?${params.toString()}`
}
