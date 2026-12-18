import type { ContestAction, ContestConfiguration, ContestFile } from '../engine'
import type { LinkTarget } from './links'

/** Résultat d'un appel : les erreurs métier reviennent sous forme de clé de traduction. */
export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: { key: string; params: Record<string, string> } }

export type PrintKind = 'confrontations' | 'ranking-teams' | 'ranking-players'
export type PublicKind = 'parties' | 'ranking'

export interface LoadError {
  fileName: string
}

/** Où en est la mise à jour automatique de l'application. */
export type UpdateState =
  | { state: 'disabled' } // hors application installée (développement, tests)
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'up-to-date' }
  | { state: 'available'; version: string } // macOS : à télécharger depuis la page de la version
  | { state: 'downloading'; version: string; percent: number }
  | { state: 'ready'; version: string } // installée à la fermeture ou au redémarrage
  | { state: 'error' }

export type UpdateStatus = UpdateState & { current: string }

/** API exposée au rendu : par le preload dans Electron, par src/web/api.ts dans la version web. */
export interface PetanqueApi {
  /** « desktop » : application Electron ; « web » : version navigateur installable (PWA). */
  platform: 'desktop' | 'web'
  listContests(): Promise<{ contests: ContestFile[]; loadErrors: LoadError[] }>
  createContest(name: string, configuration: ContestConfiguration): Promise<Result<ContestFile>>
  dispatch(contestId: string, action: ContestAction): Promise<Result<ContestFile>>
  undo(contestId: string): Promise<Result<ContestFile>>
  redo(contestId: string): Promise<Result<ContestFile>>
  deleteContest(contestId: string): Promise<Result<null>>
  openPublicWindow(contestId: string, kind: PublicKind): Promise<void>
  openPrintPreview(contestId: string, kind: PrintKind): Promise<void>
  print(): Promise<void>
  printToPdf(defaultName: string): Promise<Result<string | null>>
  onContestChanged(listener: (contest: ContestFile) => void): () => void
  onContestDeleted(listener: (contestId: string) => void): () => void
  getUpdateStatus(): Promise<UpdateStatus>
  checkForUpdates(): Promise<void>
  installUpdate(): Promise<void>
  /** Ouvre le formulaire « Signaler un problème » (Google Forms, sans compte), version et appareil remplis. */
  reportBug(): Promise<void>
  /** Ouvre le site du créateur ou le dépôt GitHub dans le navigateur. */
  openLink(target: LinkTarget): Promise<void>
  onUpdateChanged(listener: (status: UpdateStatus) => void): () => void
  /** Version web : sauvegarde d'un concours dans un fichier, et restauration. */
  exportContest?(contestId: string): Promise<Result<null>>
  importContest?(): Promise<Result<ContestFile | null>>
  /** Version web : installation proposée par le navigateur, quand elle est possible. */
  onInstallAvailable?(listener: (available: boolean) => void): () => void
  installApp?(): Promise<void>
}

export const IPC = {
  listContests: 'contests:list',
  createContest: 'contest:create',
  dispatch: 'contest:dispatch',
  undo: 'contest:undo',
  redo: 'contest:redo',
  deleteContest: 'contest:delete',
  openPublicWindow: 'window:public',
  openPrintPreview: 'window:print',
  print: 'print:run',
  printToPdf: 'print:pdf',
  contestChanged: 'contest:changed',
  contestDeleted: 'contest:deleted',
  updateStatus: 'update:status',
  checkForUpdates: 'update:check',
  installUpdate: 'update:install',
  updateChanged: 'update:changed',
  reportBug: 'bug:report',
  openLink: 'link:open'
} as const
