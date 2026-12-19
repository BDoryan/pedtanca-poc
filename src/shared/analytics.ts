/**
 * Statistiques d'usage anonymes (PostHog, hébergement européen), communes au logiciel et au site.
 * Rien n'est envoyé sans l'accord de la personne. Le site et la version web partagent la même origine :
 * un seul choix vaut pour les deux, avec le même identifiant d'appareil et la même session.
 *
 * La clé de projet PostHog (« phc_… ») est publique par nature : elle permet seulement d'envoyer des
 * événements, pas de les lire. Elle peut être remplacée à la compilation par VITE_POSTHOG_KEY ;
 * une valeur vide désactive les statistiques, y compris pour un fork.
 */
const POSTHOG_KEY = 'phc_mgVRFVtzKKU8pwnMaLSM3Bwioujd9TPCq4QNp6KKXYmM'
const POSTHOG_HOST = 'https://eu.i.posthog.com'

export const CONSENT_KEY = 'pedtanca:analytics'
const ID_KEY = 'pedtanca:analytics-id'
const SESSION_KEY = 'pedtanca:analytics-session'
/** Une session se termine après 30 minutes sans activité, comme dans PostHog. */
const SESSION_TIMEOUT = 30 * 60 * 1000

export type Consent = 'granted' | 'denied'
export type Properties = Record<string, string | number | boolean>

/** Clé de projet à utiliser, d'après la valeur fournie à la compilation (vide : statistiques désactivées). */
export function analyticsKey(override: string | undefined): string {
  return override?.trim() ?? POSTHOG_KEY
}

function read(storage: () => Storage, key: string): string | null {
  try {
    return storage().getItem(key)
  } catch {
    return null
  }
}

function write(storage: () => Storage, key: string, value: string | null): void {
  try {
    if (value === null) storage().removeItem(key)
    else storage().setItem(key, value)
  } catch {
    // Stockage indisponible : le choix ne sera pas retenu.
  }
}

const local = () => localStorage
const session = () => sessionStorage

export function getConsent(): Consent | null {
  const value = read(local, CONSENT_KEY)
  return value === 'granted' || value === 'denied' ? value : null
}

export function saveConsent(consent: Consent): void {
  write(local, CONSENT_KEY, consent)
  // Refus : l'identifiant anonyme de l'appareil et la session sont oubliés.
  if (consent === 'denied') {
    write(local, ID_KEY, null)
    write(session, SESSION_KEY, null)
  }
}

/** Identifiant tiré au hasard, propre à cet appareil : il ne dit rien de la personne. */
function deviceId(): string {
  const existing = read(local, ID_KEY)
  if (existing) return existing
  const id = crypto.randomUUID()
  write(local, ID_KEY, id)
  return id
}

/** Identifiant au format UUID v7 (horodaté), le format attendu par PostHog pour les sessions. */
function uuidV7(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  let time = Date.now()
  for (let index = 5; index >= 0; index -= 1) {
    bytes[index] = time % 256
    time = Math.floor(time / 256)
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x70
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** Session de navigation : conservée d'une page à l'autre, renouvelée après 30 minutes d'inactivité. */
let fallbackSession: { id: string; last: number } | null = null
function sessionId(): string {
  const now = Date.now()
  let current = fallbackSession
  try {
    const stored = JSON.parse(read(session, SESSION_KEY) ?? 'null') as { id?: unknown; last?: unknown } | null
    if (stored && typeof stored.id === 'string' && typeof stored.last === 'number') current = { id: stored.id, last: stored.last }
  } catch {
    // Valeur illisible : une nouvelle session commence.
  }
  const id = current && now - current.last < SESSION_TIMEOUT ? current.id : uuidV7()
  fallbackSession = { id, last: now }
  write(session, SESSION_KEY, JSON.stringify(fallbackSession))
  return id
}

function operatingSystem(): string {
  const agent = navigator.userAgent
  if (/Android/i.test(agent)) return 'android'
  if (/iPhone|iPad|iPod/i.test(agent)) return 'ios'
  if (/Windows/i.test(agent)) return 'windows'
  if (/Mac OS X|Macintosh/i.test(agent)) return 'macos'
  if (/Linux|X11/i.test(agent)) return 'linux'
  return 'other'
}

/** Propriétés d'une page vue : l'adresse sans paramètres ni « #… ». */
export function pageProperties(url: URL): Properties {
  const page = new URL(url.href)
  page.search = ''
  page.hash = ''
  return { $current_url: page.href, $host: page.host, $pathname: page.pathname }
}

/** Envoie un événement ; à n'appeler qu'avec l'accord de la personne. Ne bloque jamais la page. */
export function sendEvent(key: string, event: string, properties: Properties): void {
  const body = {
    api_key: key,
    event,
    distinct_id: deviceId(),
    timestamp: new Date().toISOString(),
    properties: {
      ...properties,
      os: operatingSystem(),
      $session_id: sessionId(),
      $process_person_profile: false
    }
  }
  void fetch(`${POSTHOG_HOST}/i/v0/e/`, {
    method: 'POST',
    referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: true
  }).catch(() => {
    // Hors ligne ou service indisponible : l'événement est simplement perdu.
  })
}
