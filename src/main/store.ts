import { randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  createContestFile,
  dispatch,
  redo,
  replay,
  undo,
  type ContestAction,
  type ContestConfiguration,
  type ContestFile
} from '../engine'
import { ContestError } from '../engine/types'
import type { LoadError } from '../shared/api'
import { contestFileSchema } from '../shared/schema'

const EXTENSION = '.json'

/** Vérifie qu'un contenu JSON est un concours valide et cohérent (son historique se rejoue). */
export function parseContestFile(raw: string): ContestFile {
  const file = contestFileSchema.parse(JSON.parse(raw)) as ContestFile
  replay(file)
  return file
}

/**
 * Concours enregistrés dans un dossier, un fichier JSON par concours.
 * Les écritures passent par un fichier temporaire puis un renommage : un arrêt brutal
 * ne laisse jamais un concours à moitié écrit.
 */
export class ContestStore {
  private readonly contests = new Map<string, ContestFile>()
  private queue: Promise<unknown> = Promise.resolve()

  constructor(readonly directory: string) {}

  async load(): Promise<LoadError[]> {
    await mkdir(this.directory, { recursive: true })
    const errors: LoadError[] = []
    for (const entry of await readdir(this.directory)) {
      if (!entry.endsWith(EXTENSION)) continue
      try {
        const file = parseContestFile(await readFile(join(this.directory, entry), 'utf8'))
        this.contests.set(file.id, file)
      } catch {
        errors.push({ fileName: entry })
      }
    }
    return errors
  }

  list(): ContestFile[] {
    return [...this.contests.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  get(id: string): ContestFile {
    const file = this.contests.get(id)
    if (!file) throw new ContestError('contest_not_found')
    return file
  }

  create(name: string, configuration: ContestConfiguration): Promise<ContestFile> {
    return this.serialize(async () => {
      const file = createContestFile({ id: randomUUID(), name, configuration, now: new Date() })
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

  delete(id: string): Promise<void> {
    return this.serialize(async () => {
      this.get(id)
      await rm(this.pathOf(id), { force: true })
      this.contests.delete(id)
    })
  }

  /** Ajoute un concours venant d'un export ; il reçoit un nouvel identifiant s'il existe déjà. */
  import(raw: string): Promise<ContestFile> {
    return this.serialize(async () => {
      const parsed = parseContestFile(raw)
      const file = this.contests.has(parsed.id) ? { ...parsed, id: randomUUID() } : parsed
      await this.save(file)
      return file
    })
  }

  private update(id: string, change: (file: ContestFile) => ContestFile): Promise<ContestFile> {
    return this.serialize(async () => {
      const next = change(this.get(id))
      await this.save(next)
      return next
    })
  }

  private async save(file: ContestFile): Promise<void> {
    const target = this.pathOf(file.id)
    const temporary = `${target}.${process.pid}.tmp`
    await writeFile(temporary, JSON.stringify(file, null, 2), 'utf8')
    await rename(temporary, target)
    this.contests.set(file.id, file)
  }

  private pathOf(id: string): string {
    if (!/^[a-zA-Z0-9-]{1,64}$/.test(id)) throw new ContestError('contest_not_found')
    return join(this.directory, `${id}${EXTENSION}`)
  }

  /** Les opérations s'exécutent une par une, dans l'ordre d'arrivée. */
  private serialize<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task)
    this.queue = run.catch(() => undefined)
    return run
  }
}
