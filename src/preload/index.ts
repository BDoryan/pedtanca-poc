import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC, type PetanqueApi } from '../shared/api'

function subscribe<T>(channel: string, listener: (payload: T) => void): () => void {
  const wrapped = (_event: IpcRendererEvent, payload: T): void => listener(payload)
  ipcRenderer.on(channel, wrapped)
  return () => {
    ipcRenderer.removeListener(channel, wrapped)
  }
}

const api: PetanqueApi = {
  platform: 'desktop',
  listContests: () => ipcRenderer.invoke(IPC.listContests),
  createContest: (name, configuration) => ipcRenderer.invoke(IPC.createContest, name, configuration),
  dispatch: (contestId, action) => ipcRenderer.invoke(IPC.dispatch, contestId, action),
  undo: (contestId) => ipcRenderer.invoke(IPC.undo, contestId),
  redo: (contestId) => ipcRenderer.invoke(IPC.redo, contestId),
  deleteContest: (contestId) => ipcRenderer.invoke(IPC.deleteContest, contestId),
  openPublicWindow: (contestId, kind) => ipcRenderer.invoke(IPC.openPublicWindow, contestId, kind),
  openPrintPreview: (contestId, kind) => ipcRenderer.invoke(IPC.openPrintPreview, contestId, kind),
  print: () => ipcRenderer.invoke(IPC.print),
  printToPdf: (defaultName) => ipcRenderer.invoke(IPC.printToPdf, defaultName),
  onContestChanged: (listener) => subscribe(IPC.contestChanged, listener),
  onContestDeleted: (listener) => subscribe(IPC.contestDeleted, listener),
  getUpdateStatus: () => ipcRenderer.invoke(IPC.updateStatus),
  checkForUpdates: () => ipcRenderer.invoke(IPC.checkForUpdates),
  installUpdate: () => ipcRenderer.invoke(IPC.installUpdate),
  reportBug: () => ipcRenderer.invoke(IPC.reportBug),
  openLink: (target) => ipcRenderer.invoke(IPC.openLink, target),
  onUpdateChanged: (listener) => subscribe(IPC.updateChanged, listener)
}

contextBridge.exposeInMainWorld('pm', api)
