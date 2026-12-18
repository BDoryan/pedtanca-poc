import { ContestError, type ContestFile } from '@engine/index'
import type { PetanqueApi, Result } from '@shared/api'
import { bugReportUrl } from '@shared/bugReport'
import { LINKS } from '@shared/links'
import { BrowserContestStore } from './storage'
import { WebUpdater } from './updates'

async function attempt<T>(task: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await task() }
  } catch (error) {
    if (error instanceof ContestError) return { ok: false, error: { key: error.key, params: error.params } }
    console.error(error)
    const message = error instanceof Error ? error.message : String(error)
    return { ok: false, error: { key: 'unexpected_error', params: { message } } }
  }
}

function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || 'concours'
}

/** Adresse d'une autre « fenêtre » de l'application (#/public/…, #/print/…), dans le même dossier. */
function routeUrl(route: string): string {
  const url = new URL(window.location.href)
  url.hash = route
  return url.toString()
}

/** Choix d'un fichier de sauvegarde ; null si l'utilisateur ferme la boîte de dialogue. */
function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null))
    input.addEventListener('cancel', () => resolve(null))
    input.click()
  })
}

/** Système et navigateur en quelques mots (« Windows · Chrome 131 »), pour un signalement de problème. */
function describeBrowser(): string {
  const ua = navigator.userAgent
  const systems: [string, string][] = [
    ['iPhone', 'iPhone'],
    ['iPad', 'iPad'],
    ['Android', 'Android'],
    ['Windows', 'Windows'],
    ['Mac OS X', 'macOS'],
    ['CrOS', 'ChromeOS'],
    ['Linux', 'Linux']
  ]
  const browsers: [RegExp, string][] = [
    [/Edg\/(\d+)/, 'Edge'],
    [/Firefox\/(\d+)/, 'Firefox'],
    [/Chrome\/(\d+)/, 'Chrome'],
    [/Version\/(\d+).*Safari/, 'Safari']
  ]
  const system = systems.find(([marker]) => ua.includes(marker))?.[1] ?? 'système inconnu'
  let browser = 'navigateur inconnu'
  for (const [pattern, name] of browsers) {
    const match = ua.match(pattern)
    if (match) {
      browser = `${name} ${match[1]}`
      break
    }
  }
  return `${system} · ${browser}`
}

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/**
 * `window.pm` de la version web : même API que le preload d'Electron.
 * Concours dans la base du navigateur, écrans publics et aperçus dans des onglets,
 * impression par le navigateur (qui propose aussi « Enregistrer en PDF »).
 */
export function createWebApi(): PetanqueApi {
  const store = new BrowserContestStore()
  const updater = new WebUpdater()
  updater.start()
  // Demande au navigateur de ne pas effacer les concours pour gagner de la place.
  void navigator.storage?.persist?.().catch(() => false)

  let installPrompt: InstallPromptEvent | null = null
  const installListeners = new Set<(available: boolean) => void>()
  const setInstallPrompt = (event: InstallPromptEvent | null) => {
    installPrompt = event
    for (const listener of installListeners) listener(event !== null)
  }
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    setInstallPrompt(event as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => setInstallPrompt(null))

  const onStore = <T,>(type: 'changed' | 'deleted', pick: (event: never) => T) => (listener: (payload: T) => void) =>
    store.subscribe((event) => {
      if (event.type === type) listener(pick(event as never))
    })

  return {
    platform: 'web',
    listContests: () => store.list(),
    createContest: (name, configuration) => attempt(() => store.create(name, configuration)),
    dispatch: (contestId, action) => attempt(() => store.dispatch(contestId, action)),
    undo: (contestId) => attempt(() => store.undo(contestId)),
    redo: (contestId) => attempt(() => store.redo(contestId)),
    deleteContest: (contestId) => attempt(async () => {
      await store.delete(contestId)
      return null
    }),
    openPublicWindow: async (contestId, kind) => {
      // Un nom par écran : un second clic remet le même onglet au premier plan.
      window.open(routeUrl(`/public/${kind}/${contestId}`), `pedtanca-${kind}-${contestId}`)?.focus()
    },
    openPrintPreview: async (contestId, kind) => {
      window.open(routeUrl(`/print/${kind}/${contestId}`), '_blank')
    },
    print: async () => window.print(),
    printToPdf: async () => {
      window.print()
      return { ok: true, value: null }
    },
    onContestChanged: onStore('changed', (event: { file: ContestFile }) => event.file),
    onContestDeleted: onStore('deleted', (event: { id: string }) => event.id),
    getUpdateStatus: async () => updater.status,
    checkForUpdates: () => updater.check(true),
    installUpdate: async () => updater.install(),
    onUpdateChanged: (listener) => updater.subscribe(listener),
    openLink: async (target) => {
      window.open(LINKS[target], '_blank', 'noopener')
    },
    reportBug: async () => {
      const installed = window.matchMedia('(display-mode: standalone)').matches ? 'installée' : 'navigateur'
      window.open(bugReportUrl({ version: __APP_VERSION__, system: `${describeBrowser()} · version web (${installed})` }), '_blank', 'noopener')
    },
    exportContest: (contestId) =>
      attempt(async () => {
        const file = await store.get(contestId)
        const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = `${safeFileName(file.name)}.pedtanca.json`
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
        return null
      }),
    importContest: () =>
      attempt(async () => {
        const picked = await pickFile()
        if (!picked) return null
        try {
          return await store.import(await picked.text())
        } catch (error) {
          if (error instanceof ContestError) throw error
          throw new ContestError('contest_import_invalid', { file_name: picked.name })
        }
      }),
    onInstallAvailable: (listener) => {
      installListeners.add(listener)
      listener(installPrompt !== null)
      return () => installListeners.delete(listener)
    },
    installApp: async () => {
      if (!installPrompt) return
      await installPrompt.prompt()
      await installPrompt.userChoice
      setInstallPrompt(null)
    }
  }
}
