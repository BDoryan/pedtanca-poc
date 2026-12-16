import { app, shell } from 'electron'
import electronUpdater from 'electron-updater'
import type { UpdateState, UpdateStatus } from '../shared/api'

/** Page de la dernière version publiée par la CI (Releases GitHub du dépôt). */
const RELEASES_PAGE = 'https://github.com/BDoryan/pedtanca-poc/releases/latest'
/** Première vérification peu après l'ouverture, puis toutes les 4 heures. */
const FIRST_CHECK_DELAY = 10_000
const CHECK_INTERVAL = 4 * 60 * 60 * 1000

/**
 * Mises à jour automatiques depuis les Releases GitHub (fichiers latest*.yml publiés par la CI).
 *
 * - Windows et Linux : la nouvelle version se télécharge en arrière-plan et s'installe
 *   à la fermeture de l'application, ou tout de suite avec « Redémarrer maintenant ».
 * - macOS : l'application n'est pas signée et macOS refuse d'installer une mise à jour non signée ;
 *   on signale la nouvelle version et on ouvre sa page de téléchargement.
 * - Hors application installée (développement, tests) : désactivé.
 */
export class Updater {
  private state: UpdateState
  private manualCheck = false
  private readonly installable = process.platform !== 'darwin'

  constructor(private readonly onChange: (status: UpdateStatus) => void) {
    this.state = { state: app.isPackaged ? 'idle' : 'disabled' }
  }

  get status(): UpdateStatus {
    return { ...this.state, current: app.getVersion() }
  }

  start(): void {
    if (this.state.state === 'disabled') return
    const { autoUpdater } = electronUpdater
    autoUpdater.autoDownload = this.installable
    autoUpdater.autoInstallOnAppQuit = this.installable

    autoUpdater.on('checking-for-update', () => this.set({ state: 'checking' }))
    autoUpdater.on('update-not-available', () => this.set({ state: 'up-to-date' }))
    autoUpdater.on('update-available', ({ version }) =>
      this.set(this.installable ? { state: 'downloading', version, percent: 0 } : { state: 'available', version })
    )
    autoUpdater.on('download-progress', ({ percent }) => {
      if (this.state.state === 'downloading') this.set({ ...this.state, percent: Math.floor(percent) })
    })
    autoUpdater.on('update-downloaded', ({ version }) => this.set({ state: 'ready', version }))
    autoUpdater.on('error', (error) => {
      console.error('Mise à jour :', error)
      // Sans connexion (fréquent sur un terrain), une vérification automatique échoue sans rien afficher.
      this.set({ state: this.manualCheck ? 'error' : 'idle' })
    })

    setTimeout(() => void this.check(false), FIRST_CHECK_DELAY)
    setInterval(() => void this.check(false), CHECK_INTERVAL)
  }

  async check(manual: boolean): Promise<void> {
    // Rien à vérifier pendant un téléchargement, ni quand la nouvelle version attend le redémarrage.
    if (['disabled', 'checking', 'downloading', 'ready'].includes(this.state.state)) return
    this.manualCheck = manual
    try {
      await electronUpdater.autoUpdater.checkForUpdates()
    } catch {
      // Déjà signalé par l'événement « error ».
    }
  }

  /** Redémarre sur la nouvelle version, ou ouvre sa page de téléchargement sur macOS. */
  install(): void {
    if (this.state.state === 'ready') {
      // Installation silencieuse puis relance de l'application.
      electronUpdater.autoUpdater.quitAndInstall(true, true)
    } else if (this.state.state === 'available') {
      void shell.openExternal(RELEASES_PAGE)
    }
  }

  private set(state: UpdateState): void {
    this.state = state
    this.onChange(this.status)
  }
}
