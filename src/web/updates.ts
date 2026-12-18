import { registerSW } from 'virtual:pwa-register'
import type { UpdateState, UpdateStatus } from '@shared/api'

/** Vérification d'une nouvelle version au démarrage, puis toutes les heures. */
const CHECK_INTERVAL = 60 * 60 * 1000

/**
 * Mises à jour de la version web : le service worker garde l'application sur l'appareil
 * pour qu'elle marche sans internet, et récupère la nouvelle version dès qu'il y a du réseau.
 * Elle s'applique au prochain lancement, ou tout de suite avec « Redémarrer maintenant ».
 */
export class WebUpdater {
  private state: UpdateState = { state: 'disabled' }
  private manualCheck = false
  private registration: ServiceWorkerRegistration | undefined
  private reload: ((reloadPage?: boolean) => Promise<void>) | undefined
  private readonly listeners = new Set<(status: UpdateStatus) => void>()

  get status(): UpdateStatus {
    return { ...this.state, current: __APP_VERSION__ }
  }

  start(): void {
    if (!('serviceWorker' in navigator) || import.meta.env.DEV) return
    this.state = { state: 'idle' }
    this.reload = registerSW({
      onRegisteredSW: (_url, registration) => {
        this.registration = registration
        setInterval(() => void this.check(false), CHECK_INTERVAL)
      },
      onNeedRefresh: () => void this.newVersionReady(),
      onRegisterError: (error) => console.error('Service worker :', error)
    })
  }

  subscribe(listener: (status: UpdateStatus) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async check(manual: boolean): Promise<void> {
    if (!this.registration || ['checking', 'ready'].includes(this.state.state)) return
    this.manualCheck = manual
    this.set({ state: 'checking' })
    try {
      await this.registration.update()
      // Une nouvelle version déclenche onNeedRefresh une fois téléchargée.
      const installing = this.registration.installing
      if (installing) {
        // Téléchargement en cours : on reste sur « vérification… » jusqu'à ce qu'il aboutisse.
        installing.addEventListener('statechange', () => {
          if (installing.state === 'redundant' && this.state.state === 'checking') this.set({ state: 'idle' })
        })
      } else if (this.state.state === 'checking') {
        this.set({ state: 'up-to-date' })
      }
    } catch {
      this.set({ state: this.manualCheck ? 'error' : 'idle' })
    }
  }

  install(): void {
    if (this.state.state === 'ready') void this.reload?.(true)
  }

  private async newVersionReady(): Promise<void> {
    let version = '…'
    try {
      const response = await fetch('./version.json', { cache: 'no-store' })
      version = ((await response.json()) as { version?: string }).version ?? version
    } catch {
      // Hors ligne : le numéro de la nouvelle version reste inconnu.
    }
    this.set({ state: 'ready', version })
  }

  private set(state: UpdateState): void {
    this.state = state
    for (const listener of this.listeners) listener(this.status)
  }
}
