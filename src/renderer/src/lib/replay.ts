import type { PostHog, PostHogConfig } from 'posthog-js/dist/module.no-external'
import { deviceId, POSTHOG_HOST, sessionId } from '@shared/analytics'
import { isInterfaceText } from '@shared/interface-text'

/**
 * Enregistrement de l'écran (« replay » PostHog), seulement avec l'accord de la personne.
 *
 * Tout ce qui pourrait désigner quelqu'un est masqué avant l'envoi : seuls les textes de l'interface
 * (fr.json), les nombres et les dates restent lisibles. Les noms des joueurs, des équipes, des clubs et
 * des concours, comme tout ce qui est saisi, deviennent des étoiles (voir @shared/interface-text).
 * Ni la console ni les requêtes réseau ne sont enregistrées.
 *
 * La bibliothèque n'est chargée qu'après l'accord : rien n'est téléchargé ni exécuté sinon.
 */

let loading: Promise<PostHog | null> | null = null
let instance: PostHog | null = null
let wanted = false
/** Vrai tant que l'enregistrement n'a pas été arrêté par un refus. */
let recording = true

/**
 * Sur ordinateur, l'adresse réelle de la page contient le dossier de l'utilisateur (souvent son nom) :
 * elle est remplacée partout par une adresse fixe, comme pour les pages vues.
 */
function hidePath(): (value: string) => string {
  if (window.pm.platform === 'web') return (value) => value
  const page = new URL(window.location.href)
  const folder = page.pathname.slice(0, page.pathname.lastIndexOf('/') + 1)
  const forms = new Set<string>()
  for (const path of [folder, safeDecode(folder)]) {
    forms.add(`${page.protocol}//${page.host}${path}`)
    forms.add(path)
    // Windows : « /C:/Users/… » s'écrit aussi « C:/Users/… » ou « C:\Users\… ».
    if (/^\/[A-Za-z]:\//.test(path)) {
      forms.add(path.slice(1))
      forms.add(path.slice(1).replaceAll('/', '\\'))
    }
  }
  const sorted = [...forms].filter((form) => form.length > 1).sort((a, b) => b.length - a.length)
  return (value) => {
    let result = value
    for (const form of sorted) result = result.split(form).join('app://pedtanca/')
    return result
  }
}

/**
 * Attributs gardés tels quels (sauf l'adresse du dossier, voir hidePath) : ils ne servent qu'à la mise
 * en page. Les autres (title, alt, aria-label, placeholder, download…) peuvent contenir un nom : ils
 * suivent la même règle que les textes affichés.
 */
const LAYOUT_ATTRIBUTES = new Set([
  // Feuilles de style recopiées par l'enregistrement (`_cssText`) et identifiants fixes des éléments.
  '_csstext', 'id', 'for', 'name', 'aria-controls', 'aria-labelledby', 'aria-describedby',
  'class', 'style', 'type', 'role', 'src', 'srcset', 'href', 'rel', 'media', 'width', 'height', 'colspan', 'rowspan',
  'viewbox', 'd', 'fill', 'stroke', 'stroke-width', 'xmlns', 'focusable', 'transform', 'points', 'cx', 'cy', 'r', 'x', 'y',
  'data-icon', 'data-prefix', 'aria-hidden', 'aria-expanded', 'aria-selected', 'aria-current', 'aria-checked',
  'aria-pressed', 'aria-disabled', 'aria-modal', 'disabled', 'checked', 'hidden', 'open', 'tabindex', 'dir', 'lang'
])

function maskAttribute(name: string, value: string, hide: (text: string) => string): string {
  if (LAYOUT_ATTRIBUTES.has(name.toLowerCase()) || /^(true|false)$/.test(value)) return hide(value)
  return maskText(value)
}

const hideText = (text: string): string => text.replace(/\S/g, '*')

/** Texte affiché : lisible s'il vient de l'interface, masqué sinon. */
const maskText = (text: string): string => (isInterfaceText(text) ? text : hideText(text))

function safeDecode(value: string): string {
  try {
    return decodeURI(value)
  } catch {
    return value
  }
}

/**
 * Applique `hide` à toutes les chaînes d'une valeur (propriétés d'événement, données d'enregistrement).
 * Seuls les objets simples sont recopiés : une date (l'heure de l'événement) doit rester une date,
 * sans quoi PostHog refuse l'envoi.
 */
function scrub<T>(value: T, hide: (text: string) => string): T {
  if (typeof value === 'string') return hide(value) as T
  if (Array.isArray(value)) return value.map((item) => scrub(item, hide)) as T
  if (value && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    const result: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value)) result[key] = scrub(item, hide)
    return result as T
  }
  return value
}

function config(): Partial<PostHogConfig> {
  const hide = hidePath()
  return {
    api_host: POSTHOG_HOST,
    // Même appareil et même session que les autres statistiques, pour les retrouver dans le replay.
    bootstrap: { distinctID: deviceId(), sessionID: sessionId() },
    persistence: 'memory',
    person_profiles: 'identified_only',
    disable_external_dependency_loading: true,
    // Seul l'enregistrement de l'écran est utilisé : les événements restent envoyés par analytics.ts.
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    capture_heatmaps: false,
    rageclick: false,
    disable_surveys: true,
    advanced_disable_feature_flags: true,
    save_referrer: false,
    save_campaign_params: false,
    disable_capture_url_hashes: true,
    capture_performance: false,
    enable_recording_console_log: false,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '*',
      maskTextFn: maskText,
      // Ce qui est saisi (noms, clubs…) reste toujours masqué.
      maskInputFn: hideText,
      recordHeaders: false,
      recordBody: false,
      recordCrossOriginIframes: false,
      compress_events: false,
      maskAttributeFn: (name, value) => maskAttribute(name, value, hide),
      maskCapturedNetworkRequestFn: (request) => ({ ...request, name: hide(request.name) })
    },
    // Sur le web, l'adresse ne contient rien de personnel : les événements partent tels quels.
    before_send: (event) => (event && window.pm.platform !== 'web' ? scrub(event, hide) : event)
  }
}

async function load(key: string): Promise<PostHog | null> {
  try {
    const [{ default: posthog }] = await Promise.all([
      import('posthog-js/dist/module.no-external'),
      import('posthog-js/dist/posthog-recorder')
    ])
    posthog.init(key, config())
    instance = posthog
    return posthog
  } catch {
    // Bibliothèque indisponible : l'application continue sans enregistrement.
    return null
  }
}

/** Démarre ou arrête l'enregistrement selon l'accord ; ne bloque jamais l'application. */
export function setReplay(key: string, enabled: boolean): void {
  wanted = enabled
  // Premier démarrage : PostHog lance l'enregistrement de lui-même une fois ses réglages lus.
  // Le relancer trop tôt à la main le bloque parfois ; on ne le fait donc qu'après un refus.
  if (enabled && !loading) {
    loading = load(key)
    return
  }
  void loading?.then((posthog) => {
    if (!posthog || wanted === recording) return
    recording = wanted
    if (wanted) posthog.startSessionRecording()
    else posthog.stopSessionRecording()
  })
}

/** Session de l'enregistrement en cours, à reprendre dans les autres événements. */
export function replaySession(): string | undefined {
  return wanted ? instance?.get_session_id() : undefined
}
