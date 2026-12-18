import { useSyncExternalStore } from 'react'
import posthog, { type CaptureResult } from 'posthog-js'
// Capture des erreurs incluse dans l'application : aucun script n'est chargé depuis internet.
import 'posthog-js/dist/exception-autocapture'

/**
 * Statistiques d'usage anonymes (PostHog, hébergement européen), envoyées seulement si la personne
 * l'a accepté. PostHog n'est même pas démarré sans cet accord : aucune requête ne part avant.
 *
 * Jamais de nom de concours, d'équipe ou de joueur : seulement le nom d'une action, des nombres et
 * l'identifiant interne (tiré au hasard) du concours. Pas de capture automatique des clics ni
 * d'enregistrement de l'écran, qui montreraient des noms ; les chemins de fichiers sont retirés.
 *
 * La clé de projet (« phc_… ») est publique par nature : elle permet seulement d'envoyer des
 * événements. Elle vient de VITE_PUBLIC_POSTHOG_PROJECT_TOKEN à la compilation (fichier .env en
 * local, variable du dépôt dans la CI), ou de POSTHOG_KEY ci-dessous. Sans clé, rien n'est envoyé
 * et la question n'est pas posée.
 */
const POSTHOG_KEY = ''
const KEY: string = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN || POSTHOG_KEY
const HOST: string = import.meta.env.VITE_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com'

const CONSENT_KEY = 'pedtanca:analytics'

export type Consent = 'granted' | 'denied'
export type AnalyticsProperties = Record<string, string | number | boolean>

/** Vrai quand une clé de projet est configurée : la question de l'accord peut alors être posée. */
export const analyticsAvailable = KEY !== ''

function readConsent(): Consent | null {
  try {
    const value = localStorage.getItem(CONSENT_KEY)
    return value === 'granted' || value === 'denied' ? value : null
  } catch {
    return null
  }
}

const listeners = new Set<() => void>()

export function getConsent(): Consent | null {
  return readConsent()
}

export function setConsent(consent: Consent): void {
  try {
    localStorage.setItem(CONSENT_KEY, consent)
  } catch {
    // Stockage indisponible : le choix vaut pour cette ouverture seulement.
  }
  if (started) {
    if (consent === 'granted') posthog.opt_in_capturing()
    else {
      posthog.opt_out_capturing()
      // Refus : l'identifiant anonyme de l'appareil est oublié.
      posthog.reset()
    }
  }
  for (const listener of listeners) listener()
}

export function useConsent(): Consent | null {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    const onStorage = (event: StorageEvent) => {
      if (event.key === CONSENT_KEY) listener()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', onStorage)
    }
  }, getConsent)
}

/** Chemins de fichiers (dossier d'installation, nom de la session Windows…) ramenés au seul nom du fichier. */
const FILE_PATH = /file:\/\/[^\s'"()]*\//g

function scrub(value: unknown): unknown {
  if (typeof value === 'string') return value.replace(FILE_PATH, 'app:///')
  if (Array.isArray(value)) return value.map(scrub)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, scrub(inner)]))
  }
  return value
}

/**
 * Propriétés automatiques de PostHog qui contiennent l'adresse de la page (donc, dans l'application de
 * bureau, un chemin de fichier) : $current_url, $session_entry_url, $initial_referrer, $pathname, $host…
 */
const LOCATION_PROPERTY = /^\$.*(url|host|pathname|referrer|referring_domain)$/

function withoutLocation(properties: Record<string, unknown> | undefined): void {
  if (!properties) return
  for (const name of Object.keys(properties)) {
    if (LOCATION_PROPERTY.test(name)) delete properties[name]
  }
}

function beforeSend(event: CaptureResult | null): CaptureResult | null {
  if (!event) return null
  withoutLocation(event.properties)
  withoutLocation(event.$set)
  withoutLocation(event.$set_once)
  event.properties = scrub(event.properties) as CaptureResult['properties']
  return event
}

let started = false

function start(): void {
  if (started) return
  started = true
  posthog.init(KEY, {
    api_host: HOST,
    defaults: '2025-05-24',
    persistence: 'localStorage',
    person_profiles: 'never',
    // Uniquement les événements choisis : pas de clics, de pages vues, d'écran enregistré ni de sondages.
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_performance: false,
    rageclick: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_web_experiments: true,
    disable_product_tours: true,
    disable_conversations: true,
    advanced_disable_flags: true,
    disable_external_dependency_loading: true,
    save_referrer: false,
    mask_personal_data_properties: true,
    // Erreurs non interceptées : utiles pour corriger les problèmes.
    capture_exceptions: {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: false
    },
    before_send: beforeSend
  })
  posthog.register({ app_version: __APP_VERSION__, platform: window.pm.platform })
}

let opened = false

/** Envoie un événement si la personne l'a accepté ; ne bloque jamais l'application. */
export function track(event: string, properties: AnalyticsProperties = {}): void {
  if (!analyticsAvailable || readConsent() !== 'granted') return
  if (event === 'app_opened') {
    if (opened) return
    opened = true
  }
  try {
    start()
    posthog.capture(event, properties)
  } catch {
    // Les statistiques ne doivent jamais gêner l'organisation du concours.
  }
}
