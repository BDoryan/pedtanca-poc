import { readFile, rename, writeFile } from 'node:fs/promises'
import { DEFAULT_SETTINGS, settingsSchema, type Settings } from '../shared/schema'

export async function readSettings(path: string): Promise<Settings> {
  try {
    return settingsSchema.parse(JSON.parse(await readFile(path, 'utf8')))
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export async function writeSettings(path: string, settings: Settings): Promise<Settings> {
  const valid = settingsSchema.parse(settings)
  const temporary = `${path}.tmp`
  await writeFile(temporary, JSON.stringify(valid, null, 2), 'utf8')
  await rename(temporary, path)
  return valid
}
