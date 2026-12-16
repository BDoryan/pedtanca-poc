import { useMemo, useSyncExternalStore } from 'react'
import { replay, type ContestFile, type ContestState } from '@engine/index'
import type { LoadError } from '@shared/api'

/**
 * Copie locale des concours, tenue à jour par les messages du processus principal.
 * Toutes les fenêtres (principale, écrans publics, aperçus) voient ainsi les mêmes données.
 */
interface Snapshot {
  loaded: boolean
  contests: ContestFile[]
  loadErrors: LoadError[]
}

let snapshot: Snapshot = { loaded: false, contests: [], loadErrors: [] }
const listeners = new Set<() => void>()
let started = false

function emit(next: Snapshot): void {
  snapshot = next
  for (const listener of listeners) listener()
}

function sortContests(contests: ContestFile[]): ContestFile[] {
  return [...contests].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Remplace ou ajoute un concours dans la copie locale. */
export function upsertContest(file: ContestFile): void {
  const others = snapshot.contests.filter((contest) => contest.id !== file.id)
  emit({ ...snapshot, contests: sortContests([...others, file]) })
}

function start(): void {
  if (started) return
  started = true
  window.pm.onContestChanged(upsertContest)
  window.pm.onContestDeleted((id) => {
    emit({ ...snapshot, contests: snapshot.contests.filter((contest) => contest.id !== id) })
  })
  void window.pm.listContests().then(({ contests, loadErrors }) => {
    // Les mises à jour arrivées pendant le chargement priment sur la liste initiale.
    const known = new Map(snapshot.contests.map((contest) => [contest.id, contest]))
    for (const contest of contests) if (!known.has(contest.id)) known.set(contest.id, contest)
    emit({ loaded: true, contests: sortContests([...known.values()]), loadErrors })
  })
}

function subscribe(listener: () => void): () => void {
  start()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useContests(): Snapshot {
  return useSyncExternalStore(subscribe, () => snapshot)
}

export function useContest(id: string): { file: ContestFile | undefined; state: ContestState | undefined; loaded: boolean } {
  const { contests, loaded } = useContests()
  const file = contests.find((contest) => contest.id === id)
  const state = useMemo(() => (file ? replay(file) : undefined), [file])
  return { file, state, loaded }
}
