import {
  createContestFile,
  dispatch,
  redo,
  undo,
  type ContestAction,
  type ContestConfiguration,
  type ContestFile
} from '@engine/index'
import { ContestError } from '@engine/types'
import type { LoadError } from '@shared/api'
import { parseContestFile } from '@shared/contestFile'

const DATABASE = 'pedtanca'
const STORE = 'contests'
const LOCK = 'pedtanca-contests'

export type StoreEvent = { type: 'changed'; file: ContestFile } | { type: 'deleted'; id: string }

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DATABASE, 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: 'id' })
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })
}

/**
 * Concours enregistrés dans la base du navigateur (IndexedDB), l'équivalent du dossier
 * de fichiers JSON de l'application de bureau.
 *
 * Plusieurs onglets peuvent être ouverts (fenêtre principale, écrans publics, aperçus) :
 * chaque modification se fait sous un verrou partagé entre onglets et repart du concours
 * enregistré, puis elle est annoncée aux autres onglets.
 */
export class BrowserContestStore {
  private database: Promise<IDBDatabase> | null = null
  private readonly channel = new BroadcastChannel('pedtanca')
  private readonly listeners = new Set<(event: StoreEvent) => void>()

  constructor() {
    this.channel.onmessage = (message: MessageEvent<StoreEvent>) => this.notify(message.data)
  }

  subscribe(listener: (event: StoreEvent) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async list(): Promise<{ contests: ContestFile[]; loadErrors: LoadError[] }> {
    const records = await this.transaction('readonly', (store) => request(store.getAll()))
    const contests: ContestFile[] = []
    const loadErrors: LoadError[] = []
    for (const record of records as unknown[]) {
      try {
        contests.push(parseContestFile(JSON.stringify(record)))
      } catch {
        const id = (record as { id?: unknown })?.id
        loadErrors.push({ fileName: typeof id === 'string' ? id : '?' })
      }
    }
    contests.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return { contests, loadErrors }
  }

  create(name: string, configuration: ContestConfiguration): Promise<ContestFile> {
    return this.locked(async () => {
      const file = createContestFile({ id: crypto.randomUUID(), name, configuration, now: new Date() })
      await this.save(file)
      return file
    })
  }

  dispatch(id: string, action: ContestAction): Promise<ContestFile> {
    return this.update(id, (file) => dispatch(file, action, new Date()))
  }

  undo(id: string): Promise<ContestFile> {
    return this.update(id, (file) => undo(file, new Date()))
  }

  redo(id: string): Promise<ContestFile> {
    return this.update(id, (file) => redo(file, new Date()))
  }

  get(id: string): Promise<ContestFile> {
    return this.read(id)
  }

  delete(id: string): Promise<void> {
    return this.locked(async () => {
      await this.read(id)
      await this.transaction('readwrite', (store) => request(store.delete(id)))
      this.announce({ type: 'deleted', id })
    })
  }

  /** Restaure une sauvegarde ; si ce concours existe déjà ici, il est ajouté comme un nouveau concours. */
  import(raw: string): Promise<ContestFile> {
    return this.locked(async () => {
      const parsed = parseContestFile(raw)
      const exists = await this.transaction('readonly', (store) => request(store.getKey(parsed.id)))
      const file = exists === undefined ? parsed : { ...parsed, id: crypto.randomUUID() }
      await this.save(file)
      return file
    })
  }

  private update(id: string, change: (file: ContestFile) => ContestFile): Promise<ContestFile> {
    return this.locked(async () => {
      const next = change(await this.read(id))
      await this.save(next)
      return next
    })
  }

  private async read(id: string): Promise<ContestFile> {
    const record = await this.transaction('readonly', (store) => request(store.get(id)))
    if (!record) throw new ContestError('contest_not_found')
    return parseContestFile(JSON.stringify(record))
  }

  private async save(file: ContestFile): Promise<void> {
    await this.transaction('readwrite', (store) => request(store.put(file)))
    this.announce({ type: 'changed', file })
  }

  private announce(event: StoreEvent): void {
    this.channel.postMessage(event)
    this.notify(event)
  }

  private notify(event: StoreEvent): void {
    for (const listener of this.listeners) listener(event)
  }

  private async transaction<T>(mode: IDBTransactionMode, task: (store: IDBObjectStore) => Promise<T>): Promise<T> {
    this.database ??= openDatabase()
    const database = await this.database
    const transaction = database.transaction(STORE, mode)
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
    const result = await task(transaction.objectStore(STORE))
    await done
    return result
  }

  /** Une modification à la fois, tous onglets confondus. */
  private locked<T>(task: () => Promise<T>): Promise<T> {
    if (!('locks' in navigator)) return task()
    return navigator.locks.request(LOCK, task) as Promise<T>
  }
}
