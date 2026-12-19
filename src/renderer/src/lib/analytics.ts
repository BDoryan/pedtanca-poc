import { useSyncExternalStore } from 'react'
import { analyticsKey, CONSENT_KEY, getConsent, pageProperties, saveConsent, sendEvent, type Consent, type Properties } from '@shared/analytics'
import { replaySession, setReplay } from './replay'

/**
 * Statistiques d'usage anonymes du logiciel (voir @shared/analytics), envoyées seulement si la personne
 * l'a accepté. Jamais de nom de concours, d'équipe ou de joueur : uniquement le nom d'une action et
 * quelques nombres. Sans clé de projet, rien n'est envoyé et la question n'est pas posée.
 */
const KEY = analyticsKey(import.meta.env.VITE_POSTHOG_KEY)

export { getConsent, type Consent }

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

const listeners = new Set<() => void>()

export function setConsent(consent: Consent): void {
  saveConsent(consent)
  // L'enregistrement suit le choix ; il démarre de lui-même à l'ouverture (« app_opened »).
  if (consent === 'denied') setReplay(KEY, false)
  else if (opened) setReplay(KEY, true)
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

/**
 * Adresse envoyée avec la page vue : celle du site pour la version web (sans le « #… »), une adresse
 * fixe pour l'application installée, dont l'adresse réelle contiendrait le dossier de l'utilisateur.
 */
function pageUrl(): URL {
  if (window.pm.platform === 'web') return new URL(window.location.href)
  return new URL('app://pedtanca/')
}

function send(event: string, properties: Properties): void {
  sendEvent(KEY, event, { ...properties, app_version: __APP_VERSION__, platform: window.pm.platform }, replaySession())
}

let opened = false

/**
 * Envoie un événement si la personne l'a accepté ; ne bloque jamais l'application.
 * L'ouverture envoie aussi une page vue (« $pageview »), lue par l'onglet « Web analytics » de PostHog,
 * et lance l'enregistrement de l'écran (voir replay.ts).
 */
export function track(event: AnalyticsEvent, properties: Properties = {}): void {
  if (!analyticsAvailable || getConsent() !== 'granted') return
  if (event === 'app_opened') {
    if (opened) return
    opened = true
    setReplay(KEY, true)
    send('$pageview', pageProperties(pageUrl()))
  }
  send(event, properties)
}
