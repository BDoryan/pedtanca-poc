/// <reference types="vite/client" />

/** Version de l'application, tirée de package.json à la compilation. */
declare const __APP_VERSION__: string

interface ImportMetaEnv {
  /** Clé de projet PostHog (publique), si elle est fournie à la compilation plutôt que dans lib/analytics.ts. */
  readonly VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?: string
  readonly VITE_PUBLIC_POSTHOG_HOST?: string
}
