import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { replay } from '../../src/engine'
import { ContestStore } from '../../src/main/store'

let directory: string

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'pm-store-'))
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

const configuration = {
  discipline: 'PETANQUE',
  course: 'FRAMING_NO_LIMIT',
  composition: 'SELECTION',
  formation: 'ONE_ON_ONE'
} as const

describe('ContestStore', () => {
  it('enregistre chaque action sur disque et recharge le concours à l’identique', async () => {
    const store = new ContestStore(directory)
    await store.load()
    const created = await store.create('Mon concours', configuration)
    await store.dispatch(created.id, { type: 'simulate', count: 4, seed: 1 })
    await store.dispatch(created.id, { type: 'start', seed: 2 })

    const reloaded = new ContestStore(directory)
    expect(await reloaded.load()).toEqual([])
    const state = replay(reloaded.get(created.id))
    expect(state.status).toBe('START')
    expect(state.teams).toHaveLength(4)
    // Aucun fichier temporaire ne traîne après les écritures.
    expect(await readdir(directory)).toEqual([`${created.id}.json`])
  })

  it('refuse une action invalide sans rien écrire', async () => {
    const store = new ContestStore(directory)
    await store.load()
    const created = await store.create('Mon concours', configuration)
    await expect(store.dispatch(created.id, { type: 'start', seed: 1 })).rejects.toMatchObject({ key: 'contest_not_ready' })
    const onDisk = JSON.parse(await readFile(join(directory, `${created.id}.json`), 'utf8'))
    expect(onDisk.actions).toEqual([])
  })

  it('signale un fichier illisible sans le supprimer', async () => {
    await writeFile(join(directory, 'casse.json'), '{ pas du json', 'utf8')
    const store = new ContestStore(directory)
    expect(await store.load()).toEqual([{ fileName: 'casse.json' }])
    expect(await readdir(directory)).toContain('casse.json')
  })

  it('importe un export, avec un nouvel identifiant si le concours existe déjà', async () => {
    const store = new ContestStore(directory)
    await store.load()
    const created = await store.create('Mon concours', configuration)
    const exported = JSON.stringify(store.get(created.id))
    const imported = await store.import(exported)
    expect(imported.id).not.toBe(created.id)
    expect(imported.name).toBe('Mon concours')
    expect(store.list()).toHaveLength(2)
    await expect(store.import('{"format":"autre"}')).rejects.toThrow()
  })

  it('supprime un concours', async () => {
    const store = new ContestStore(directory)
    await store.load()
    const created = await store.create('Mon concours', configuration)
    await store.delete(created.id)
    expect(store.list()).toEqual([])
    expect(await readdir(directory)).toEqual([])
  })

  it('exécute les écritures concurrentes une par une', async () => {
    const store = new ContestStore(directory)
    await store.load()
    const created = await store.create('Mon concours', configuration)
    await Promise.all(
      Array.from({ length: 10 }, (_, i) => store.dispatch(created.id, { type: 'addTeam', players: [`Joueur ${i}`] }))
    )
    expect(replay(store.get(created.id)).teams).toHaveLength(10)
  })
})
