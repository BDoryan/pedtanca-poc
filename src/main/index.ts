import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  shell,
  type IpcMainInvokeEvent,
  type WebContents
} from 'electron'
import { z } from 'zod'
import { ContestError } from '../engine/types'
import { IPC, type PrintKind, type PublicKind, type Result } from '../shared/api'
import { bugReportUrl } from '../shared/bugReport'
import { LINKS } from '../shared/links'
import { t } from '../shared/i18n'
import { contestActionSchema } from '../shared/schema'
import { COMPOSITIONS, COURSES, DISCIPLINES, FORMATIONS } from '../engine/configuration'
import { flushLogs, logError, logInfo } from './logger'
import { ContestStore } from './store'
import { Updater } from './updater'

// Dossier de données remplaçable pour les tests de bout en bout.
if (process.env.PM_USER_DATA) app.setPath('userData', process.env.PM_USER_DATA)

const store = new ContestStore(join(app.getPath('userData'), 'contests'))
let loadErrors: { fileName: string }[] = []
let mainWindow: BrowserWindow | null = null
const updater = new Updater((status) => broadcast(IPC.updateChanged, status))
const publicWindows = new Map<string, BrowserWindow>()

const contestId = z.string().regex(/^[a-zA-Z0-9-]{1,64}$/)
const configurationSchema = z.object({
  discipline: z.enum(DISCIPLINES),
  course: z.enum(COURSES),
  composition: z.enum(COMPOSITIONS),
  formation: z.enum(FORMATIONS)
})
const printKind = z.enum(['confrontations', 'ranking-teams', 'ranking-players'])
const publicKind = z.enum(['parties', 'ranking'])
const linkTarget = z.enum(['author', 'repository'])

// ---------------------------------------------------------------------------
// Fenêtres
// ---------------------------------------------------------------------------

function createWindow(route: string, options: Electron.BrowserWindowConstructorOptions = {}): BrowserWindow {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    backgroundColor: '#14181B',
    title: t('app_title', { version: app.getVersion() }),
    icon: join(app.getAppPath(), 'resources', 'icon.png'),
    ...options,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false
    }
  })

  // Le titre reste celui de l'application, quel que soit le <title> de la page.
  window.on('page-title-updated', (event) => event.preventDefault())
  // Aucune navigation ni ouverture de fenêtre depuis le contenu.
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== window.webContents.getURL()) event.preventDefault()
  })

  const devServer = process.env.ELECTRON_RENDERER_URL
  if (!app.isPackaged && devServer) {
    void window.loadURL(`${devServer}#${route}`)
  } else {
    void window.loadFile(join(import.meta.dirname, '../renderer/index.html'), { hash: route })
  }
  return window
}

function createMainWindow(): void {
  mainWindow = createWindow('/')
  mainWindow.once('ready-to-show', () => {
    mainWindow?.maximize()
    mainWindow?.show()
  })
  mainWindow.on('closed', () => {
    mainWindow = null
    // Les écrans publics et les aperçus n'ont pas de sens sans la fenêtre principale.
    for (const window of BrowserWindow.getAllWindows()) window.close()
  })
}

/** Écran public (parties lancées ou classement), F11 pour le plein écran. */
function openPublicWindow(id: string, kind: PublicKind): void {
  const key = `${kind}:${id}`
  const existing = publicWindows.get(key)
  if (existing && !existing.isDestroyed()) {
    existing.focus()
    return
  }
  const window = createWindow(`/public/${kind}/${id}`)
  publicWindows.set(key, window)
  window.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      window.setFullScreen(!window.isFullScreen())
      event.preventDefault()
    }
  })
  window.once('ready-to-show', () => {
    window.maximize()
    window.show()
  })
  window.on('closed', () => publicWindows.delete(key))
}

function openPrintPreview(id: string, kind: PrintKind): void {
  const window = createWindow(`/print/${kind}/${id}`, { width: 960, height: 1000, minWidth: 700 })
  window.setMenuBarVisibility(false)
  window.once('ready-to-show', () => window.show())
}

function broadcast(channel: string, payload: unknown): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send(channel, payload)
  }
}

function windowOf(sender: WebContents): BrowserWindow | undefined {
  return BrowserWindow.fromWebContents(sender) ?? undefined
}

// ---------------------------------------------------------------------------
// IPC
// ---------------------------------------------------------------------------

async function attempt<T>(task: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await task() }
  } catch (error) {
    if (error instanceof ContestError) return { ok: false, error: { key: error.key, params: error.params } }
    console.error(error)
    logError('Unexpected error in IPC handler', { error_name: error instanceof Error ? error.name : typeof error })
    const message = error instanceof Error ? error.message : String(error)
    return { ok: false, error: { key: 'unexpected_error', params: { message } } }
  }
}

function handle(channel: string, listener: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown): void {
  ipcMain.handle(channel, listener)
}

function registerIpc(): void {
  handle(IPC.listContests, () => ({ contests: store.list(), loadErrors }))

  handle(IPC.createContest, (_event, name, configuration) =>
    attempt(async () => {
      const file = await store.create(z.string().max(200).parse(name), configurationSchema.parse(configuration))
      broadcast(IPC.contestChanged, file)
      logInfo('Contest created', { contest_id: file.id, discipline: file.configuration.discipline })
      return file
    })
  )

  handle(IPC.dispatch, (_event, id, action) =>
    attempt(async () => {
      const file = await store.dispatch(contestId.parse(id), contestActionSchema.parse(action))
      broadcast(IPC.contestChanged, file)
      return file
    })
  )

  handle(IPC.undo, (_event, id) =>
    attempt(async () => {
      const file = await store.undo(contestId.parse(id))
      broadcast(IPC.contestChanged, file)
      return file
    })
  )

  handle(IPC.redo, (_event, id) =>
    attempt(async () => {
      const file = await store.redo(contestId.parse(id))
      broadcast(IPC.contestChanged, file)
      return file
    })
  )

  handle(IPC.deleteContest, (_event, id) =>
    attempt(async () => {
      const valid = contestId.parse(id)
      await store.delete(valid)
      for (const [key, window] of publicWindows) if (key.endsWith(`:${valid}`)) window.close()
      broadcast(IPC.contestDeleted, valid)
      return null
    })
  )

  handle(IPC.openPublicWindow, (_event, id, kind) => {
    openPublicWindow(contestId.parse(id), publicKind.parse(kind))
  })

  handle(IPC.openPrintPreview, (_event, id, kind) => {
    openPrintPreview(contestId.parse(id), printKind.parse(kind))
  })

  handle(
    IPC.print,
    (event) =>
      new Promise<void>((resolve) => {
        event.sender.print({ printBackground: true }, () => resolve())
      })
  )

  handle(IPC.printToPdf, (event, defaultName) =>
    attempt(async () => {
      const name = safeFileName(z.string().max(200).parse(defaultName))
      const pdf = await event.sender.printToPDF({ printBackground: true, preferCSSPageSize: true })
      const owner = windowOf(event.sender)
      const options: Electron.SaveDialogOptions = {
        defaultPath: join(app.getPath('documents'), `${name}.pdf`),
        filters: [{ name: 'PDF', extensions: ['pdf'] }]
      }
      const result = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options)
      if (result.canceled || !result.filePath) return null
      await writeFile(result.filePath, pdf)
      return result.filePath
    })
  )

  handle(IPC.updateStatus, () => updater.status)
  handle(IPC.checkForUpdates, () => updater.check(true))
  handle(IPC.installUpdate, () => updater.install())
  handle(IPC.openLink, (_event, target) => {
    void shell.openExternal(LINKS[linkTarget.parse(target)])
  })
  handle(IPC.reportBug, () => {
    const device = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux'
    void shell.openExternal(bugReportUrl({ version: app.getVersion(), device }))
  })
}

function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || 'concours'
}

// ---------------------------------------------------------------------------
// Démarrage
// ---------------------------------------------------------------------------

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.on('web-contents-created', (_event, contents) => {
    // Les liens externes éventuels s'ouvrent dans le navigateur, jamais dans l'application.
    contents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://')) void shell.openExternal(url)
      return { action: 'deny' }
    })
  })

  void app.whenReady().then(async () => {
    // Pas de barre de menus, comme l'ancienne version (macOS garde le menu standard pour copier/coller).
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
    loadErrors = await store.load()
    registerIpc()
    createMainWindow()
    updater.start()
    logInfo('Application started', { app_version: app.getVersion(), platform: process.platform })
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
    })
  })

  // Envoie les derniers logs à la fermeture, avec un délai court pour ne jamais bloquer la sortie.
  let logsFlushed = false
  app.on('before-quit', (event) => {
    if (logsFlushed) return
    logsFlushed = true
    event.preventDefault()
    void flushLogs().finally(() => app.quit())
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
