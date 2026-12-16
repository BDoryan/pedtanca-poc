import type { ContestAction, ContestConfiguration, ContestFile } from '../engine'
import type { Settings } from './schema'

/** Résultat d'un appel : les erreurs métier reviennent sous forme de clé de traduction. */
export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: { key: string; params: Record<string, string> } }

export type PrintKind = 'confrontations' | 'ranking-teams' | 'ranking-players'
export type PublicKind = 'parties' | 'ranking'

export interface LoadError {
  fileName: string
}

export interface AppInfo {
  version: string
  contestsDirectory: string
}

/** API exposée au rendu par le preload (`window.pm`). */
export interface PetanqueApi {
  appInfo(): Promise<AppInfo>
  listContests(): Promise<{ contests: ContestFile[]; loadErrors: LoadError[] }>
  createContest(name: string, configuration: ContestConfiguration): Promise<Result<ContestFile>>
  dispatch(contestId: string, action: ContestAction): Promise<Result<ContestFile>>
  undo(contestId: string): Promise<Result<ContestFile>>
  redo(contestId: string): Promise<Result<ContestFile>>
  deleteContest(contestId: string): Promise<Result<null>>
  exportContest(contestId: string): Promise<Result<string | null>>
  importContest(): Promise<Result<ContestFile | null>>
  openPublicWindow(contestId: string, kind: PublicKind): Promise<void>
  openPrintPreview(contestId: string, kind: PrintKind): Promise<void>
  print(): Promise<void>
  printToPdf(defaultName: string): Promise<Result<string | null>>
  getSettings(): Promise<Settings>
  saveSettings(settings: Settings): Promise<Result<Settings>>
  onContestChanged(listener: (contest: ContestFile) => void): () => void
  onContestDeleted(listener: (contestId: string) => void): () => void
}

export const IPC = {
  appInfo: 'app:info',
  listContests: 'contests:list',
  createContest: 'contest:create',
  dispatch: 'contest:dispatch',
  undo: 'contest:undo',
  redo: 'contest:redo',
  deleteContest: 'contest:delete',
  exportContest: 'contest:export',
  importContest: 'contest:import',
  openPublicWindow: 'window:public',
  openPrintPreview: 'window:print',
  print: 'print:run',
  printToPdf: 'print:pdf',
  getSettings: 'settings:get',
  saveSettings: 'settings:save',
  contestChanged: 'contest:changed',
  contestDeleted: 'contest:deleted'
} as const
