import { useSyncExternalStore } from 'react'

/**
 * Statistiques d'usage anonymes (PostHog, hébergement européen), envoyées seulement si la personne
 * l'a accepté. Jamais de nom de concours, d'équipe ou de joueur : uniquement le nom d'une action et
 * quelques nombres. Sans clé de projet, rien n'est envoyé et la question n'est pas posée.
 *
 * La clé de projet PostHog (« phc_… ») est publique par nature : elle permet seulement d'envoyer des
 * événements, pas de les lire. Elle peut aussi être fournie à la compilation par VITE_POSTHOG_KEY.
 */
const POSTHOG_KEY = 'phc_mgVRFVtzKKU8pwnMaLSM3Bwioujd9TPCq4QNp6KKXYmM'
const POSTHOG_HOST = 'https://eu.i.posthog.com'

// Une valeur explicitement vide désactive les statistiques, y compris pour un fork.
const KEY = import.meta.env.VITE_POSTHOG_KEY?.trim() ?? POSTHOG_KEY
const CONSENT_KEY = 'pedtanca:analytics'
const ID_KEY = 'pedtanca:analytics-id'

export type Consent = 'granted' | 'denied'

export type AnalyticsEvent =
  | 'app_opened'
  | 'contest_created'
  | 'contest_started'
  | 'round_drawn'
  | 'contest_finished'
  | 'simulation_used'
  | 'public_screen_opened'
  | 'print_opened'
  | 'feedback_opened'
  | 'terrains_set'

/** Vrai quand une clé de projet est configurée : la question de l'accord peut alors être posée. */
export const analyticsAvailable = KEY !== ''

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Stockage indisponible : le choix ne sera pas retenu.
  }
}

const listeners = new Set<() => void>()

export function getConsent(): Consent | null {
  const value = read(CONSENT_KEY)
  return value === 'granted' || value === 'denied' ? value : null
}

export function setConsent(consent: Consent): void {
  write(CONSENT_KEY, consent)
  // Refus : l'identifiant anonyme de l'appareil est oublié.
  if (consent === 'denied') write(ID_KEY, null)
  for (const listener of listeners) listener()
}

export function useConsent(): Consent | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      const onStorage = (event: StorageEvent) => {
        if (event.key === CONSENT_KEY) listener()
      }
      window.addEventListener('storage', onStorage)
      return () => {
        listeners.delete(listener)
        window.removeEventListener('storage', onStorage)
      }
    },
    getConsent
  )
}

/** Identifiant tiré au hasard, propre à cet appareil : il ne dit rien de la personne. */
function deviceId(): string {
  const existing = read(ID_KEY)
  if (existing) return existing
  const id = crypto.randomUUID()
  write(ID_KEY, id)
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

/** Identifiant de session au format UUID v7 (horodaté), comme ceux de PostHog : un par ouverture. */
function sessionId(): string {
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

const SESSION_ID = sessionId()

/**
 * Adresse envoyée avec la page vue : celle du site pour la version web (sans le « #… »), une adresse
 * fixe pour l'application installée, dont l'adresse réelle contiendrait le dossier de l'utilisateur.
 */
function pageUrl(): URL {
  if (window.pm.platform === 'web') return new URL(window.location.pathname, window.location.origin)
  return new URL('app://pedtanca/')
}

function send(event: string, properties: Record<string, string | number | boolean>): void {
  const body = {
    api_key: KEY,
    event,
    distinct_id: deviceId(),
    timestamp: new Date().toISOString(),
    properties: {
      ...properties,
      app_version: __APP_VERSION__,
      platform: window.pm.platform,
      os: operatingSystem(),
      $session_id: SESSION_ID,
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

let opened = false

/**
 * Envoie un événement si la personne l'a accepté ; ne bloque jamais l'application.
 * L'ouverture envoie aussi une page vue (« $pageview »), lue par l'onglet « Web analytics » de PostHog.
 */
export function track(event: AnalyticsEvent, properties: Record<string, string | number | boolean> = {}): void {
  if (!analyticsAvailable || getConsent() !== 'granted') return
  if (event === 'app_opened') {
    if (opened) return
    opened = true
    const url = pageUrl()
    send('$pageview', { $current_url: url.href, $host: url.host, $pathname: url.pathname })
  }
  send(event, properties)
}
