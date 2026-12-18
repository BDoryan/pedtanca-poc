import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { PrintKind, PublicKind } from '@shared/api'
import { DialogProvider } from './lib/dialogs'
import { Dashboard } from './pages/Dashboard'
import { PrintPreview } from './pages/PrintPreview'
import { PublicPartiesWindow, PublicRankingWindow } from './pages/PublicWindows'
import posthog from 'posthog-js'
import { config } from '@fortawesome/fontawesome-svg-core'
import '@fortawesome/fontawesome-svg-core/styles.css'
import '@fontsource-variable/inter/index.css'
import '@fontsource/bevan/400.css'
import './styles/app.css'

// Les styles des icônes sont fournis par la feuille importée ci-dessus.
config.autoAddCss = false

// PostHog : initialisé une seule fois (Electron et version web partagent ce point d'entrée).
// Les autres fichiers importent `posthog` depuis 'posthog-js' pour capturer des événements.
const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN as string | undefined
const posthogHost = import.meta.env.VITE_PUBLIC_POSTHOG_HOST as string | undefined
if (posthogToken && posthogHost) {
  posthog.init(posthogToken, {
    api_host: posthogHost,
    defaults: '2025-05-24',
    // Erreurs non interceptées (window.onerror, promesses rejetées) envoyées à PostHog.
    capture_exceptions: {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: false
    }
  })
} else if (import.meta.env.DEV) {
  const missing = posthogToken ? 'VITE_PUBLIC_POSTHOG_HOST' : 'VITE_PUBLIC_POSTHOG_PROJECT_TOKEN'
  throw new Error(
    `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`
  )
}

/** Chaque fenêtre est ouverte sur sa propre adresse (#/, #/public/…, #/print/…). */
function route(hash: string): ReactNode {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  const [section, kind, id] = parts
  if (section === 'public' && id) {
    const publicKind = kind as PublicKind
    if (publicKind === 'parties') return <PublicPartiesWindow contestId={id} />
    if (publicKind === 'ranking') return <PublicRankingWindow contestId={id} />
  }
  if (section === 'print' && id) {
    const printKind = kind as PrintKind
    if (printKind === 'confrontations' || printKind === 'ranking-teams' || printKind === 'ranking-players') {
      return <PrintPreview contestId={id} kind={printKind} />
    }
  }
  return <Dashboard />
}

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>
      <DialogProvider>{route(window.location.hash)}</DialogProvider>
    </StrictMode>
  )
}
