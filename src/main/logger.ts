import { app } from 'electron'
import { SeverityNumber, type AnyValueMap, type Logger } from '@opentelemetry/api-logs'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { resourceFromAttributes } from '@opentelemetry/resources'
import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs'

/** Délai maximal accordé à l'envoi des derniers logs à la fermeture. */
const FLUSH_TIMEOUT = 2000

const token = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN
const host = import.meta.env.VITE_PUBLIC_POSTHOG_HOST

let provider: LoggerProvider | undefined
let logger: Logger | undefined

function warnMissing(name: string): void {
  console.warn(
    `${name} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${name} is configured`
  )
}

/**
 * Logger dédié à PostHog : seules les lignes émises explicitement via `logInfo` / `logError`
 * partent vers PostHog, les autres logs de l'application ne sont pas exportés.
 * Sans configuration, l'export est désactivé (avertissement hors application installée).
 */
function setup(): void {
  if (token && host) {
    provider = new LoggerProvider({
      resource: resourceFromAttributes({
        'service.name': 'pedtanca-main',
        'service.version': app.getVersion()
      }),
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: `${host}/i/v1/logs`,
            headers: { Authorization: `Bearer ${token}` }
          })
        })
      ]
    })
    logger = provider.getLogger('pedtanca-main')
  } else if (!app.isPackaged) {
    if (!token) warnMissing('VITE_PUBLIC_POSTHOG_PROJECT_TOKEN')
    if (!host) warnMissing('VITE_PUBLIC_POSTHOG_HOST')
  }
}

try {
  setup()
} catch (error) {
  // Un échec de configuration des logs ne doit jamais empêcher l'application de démarrer.
  console.warn('Export des logs PostHog désactivé :', error)
}

function emit(severityNumber: SeverityNumber, severityText: string, body: string, attributes?: AnyValueMap): void {
  try {
    logger?.emit({ severityNumber, severityText, body, attributes })
  } catch {
    // L'envoi de logs ne doit jamais perturber l'application.
  }
}

export function logInfo(body: string, attributes?: AnyValueMap): void {
  emit(SeverityNumber.INFO, 'info', body, attributes)
}

export function logError(body: string, attributes?: AnyValueMap): void {
  emit(SeverityNumber.ERROR, 'error', body, attributes)
}

/** Envoie les logs en attente, sans jamais bloquer plus de FLUSH_TIMEOUT ni lever d'erreur. */
export async function flushLogs(): Promise<void> {
  if (!provider) return
  try {
    await Promise.race([provider.forceFlush(), new Promise<void>((resolve) => setTimeout(resolve, FLUSH_TIMEOUT))])
  } catch {
    // Ignoré : la fermeture ne doit pas dépendre de PostHog.
  }
}
