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
  appInfo: () => ipcRenderer.invoke(IPC.appInfo),
  listContests: () => ipcRenderer.invoke(IPC.listContests),
  createContest: (name, configuration) => ipcRenderer.invoke(IPC.createContest, name, configuration),
  dispatch: (contestId, action) => ipcRenderer.invoke(IPC.dispatch, contestId, action),
  undo: (contestId) => ipcRenderer.invoke(IPC.undo, contestId),
  redo: (contestId) => ipcRenderer.invoke(IPC.redo, contestId),
  deleteContest: (contestId) => ipcRenderer.invoke(IPC.deleteContest, contestId),
  exportContest: (contestId) => ipcRenderer.invoke(IPC.exportContest, contestId),
  importContest: () => ipcRenderer.invoke(IPC.importContest),
  openPublicWindow: (contestId, kind) => ipcRenderer.invoke(IPC.openPublicWindow, contestId, kind),
  openPrintPreview: (contestId, kind) => ipcRenderer.invoke(IPC.openPrintPreview, contestId, kind),
  print: () => ipcRenderer.invoke(IPC.print),
  printToPdf: (defaultName) => ipcRenderer.invoke(IPC.printToPdf, defaultName),
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  saveSettings: (settings) => ipcRenderer.invoke(IPC.saveSettings, settings),
  onContestChanged: (listener) => subscribe(IPC.contestChanged, listener),
  onContestDeleted: (listener) => subscribe(IPC.contestDeleted, listener)
}

contextBridge.exposeInMainWorld('pm', api)
