import { gunzipSync } from 'node:zlib'
import { expect, type Page, type Request } from '@playwright/test'
import { loadEnv } from 'vite'

/** Réglages du projet PostHog tels que la bibliothèque les lit : enregistrement de l'écran activé. */
const REMOTE_CONFIG = {
  analytics: { endpoint: '/i/v0/e/' },
  supportedCompression: ['gzip', 'gzip-js'],
  sessionRecording: {
    endpoint: '/s/',
    recorderVersion: 'v2',
    scriptConfig: { script: 'posthog-recorder' },
    // Activés côté projet : l'application doit les ignorer.
    consoleLogRecordingEnabled: true,
    networkPayloadCapture: { recordHeaders: true, recordBody: true }
  },
  capturePerformance: { network_timing: true, web_vitals: true }
}

type Snapshot = { event: string; timestamp: unknown; properties: { $session_id: string; distinct_id: string; $snapshot_data: unknown[] } }

/** Lit les enregistrements de l'écran envoyés (compressés ou non). */
function snapshots(requests: Request[]): Snapshot[] {
  return requests.flatMap((request) => {
    const body = request.postDataBuffer()
    if (!body) return []
    let text: string
    try {
      text = gunzipSync(body).toString()
    } catch {
      text = body.toString()
    }
    const data = JSON.parse(text) as Snapshot | Snapshot[] | { batch: Snapshot[] }
    return Array.isArray(data) ? data : 'batch' in data ? data.batch : [data]
  })
}

/**
 * Vérifie le contrat des deux versions sans envoyer les événements de test à PostHog.
 * `hidden` : textes qui ne doivent jamais apparaître dans l'enregistrement (ex. le dossier de l'application).
 */
export async function checkAnalytics(page: Page, platform: 'web' | 'desktop', hidden: string[] = []) {
  const all: Request[] = []
  await page.route('https://*.posthog.com/**', (route) => {
    all.push(route.request())
    if (route.request().url().includes('/array/')) return route.fulfill({ json: REMOTE_CONFIG })
    return route.fulfill({ json: { status: 1 } })
  })
  // Événements d'usage (une requête chacun) et enregistrements de l'écran, envoyés séparément.
  const events = () => all.filter((request) => request.url() === 'https://eu.i.posthog.com/i/v0/e/')
  const recordings = () => snapshots(all.filter((request) => new URL(request.url()).pathname === '/s/'))
  const configs = () => all.filter((request) => request.url().includes('/array/'))
  // Sous Playwright, le navigateur se signale comme automatisé (et « Headless ») : PostHog ignorerait
  // l'enregistrement. On le fait passer pour un navigateur ordinaire.
  await page.addInitScript(() => {
    const agent = navigator.userAgent.replace('HeadlessChrome', 'Chrome')
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false })
    Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => agent })
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined })
  })
  if (platform === 'web') await page.goto('./app/')

  const welcome = page.getByRole('dialog', { name: 'Bienvenue !' })
  const banner = page.getByRole('region', { name: 'Aidez-nous à améliorer PedTanca' })
  const toggle = page.getByRole('checkbox', { name: 'Partager des statistiques anonymes' })
  const deviceId = () => page.evaluate(() => localStorage.getItem('pedtanca:analytics-id'))
  const override = loadEnv('production', process.cwd(), 'VITE_POSTHOG_KEY').VITE_POSTHOG_KEY?.trim()
  await expect(welcome).toBeVisible()
  await expect(welcome.getByRole('checkbox')).toHaveCount(0)
  await expect(banner).toHaveCount(0)
  await welcome.getByRole('button', { name: 'Commencer' }).click()
  await expect(welcome).toHaveCount(0)
  if (override === '') {
    await expect(banner).toHaveCount(0)
    await expect(toggle).toHaveCount(0)
    expect(await deviceId()).toBeNull()
    expect(events()).toHaveLength(0)
    return
  }

  await expect(banner).toBeInViewport()
  if (process.env.PM_SCREENSHOTS) await page.screenshot({ path: `${process.env.PM_SCREENSHOTS}/${platform}-bandeau.png` })
  await banner.getByRole('button', { name: 'En savoir plus' }).click()
  const details = page.getByRole('dialog')
  await expect(details).toContainText('PostHog')
  await details.getByRole('button', { name: 'Fermer' }).click()
  // Aucune réponse : l'accueil reste accessible et le bandeau revient sans la présentation.
  await page.reload()
  await expect(banner).toBeVisible()
  await expect(welcome).toHaveCount(0)
  await expect(banner.getByRole('button', { name: 'Refuser' })).toBeVisible()
  expect(await deviceId()).toBeNull()
  expect(events()).toHaveLength(0)
  // Sans accord, la bibliothèque d'enregistrement n'est même pas chargée.
  expect(configs()).toHaveLength(0)

  // Noms comme en affiche un concours : ils ne doivent jamais apparaître dans l'enregistrement.
  await page.evaluate(`document.body.insertAdjacentHTML('beforeend',
    '<section title="Jean Dupont"><h3>Challenge Marcel Pagnol</h3><p>Équipe des Boulistes</p><input value="Pétanque Club de Lyon"></section>')`)
  await banner.getByRole('button', { name: 'Accepter' }).click()
  await expect(banner).toHaveCount(0)
  // L'ouverture envoie deux événements : la page vue (« Web analytics ») et « app_opened ».
  await expect.poll(() => events().length).toBe(2)
  const sent = (from: number, event: string) =>
    events().slice(from).find((request) => request.postDataJSON().event === event)!
  for (const request of events()) {
    expect(request.url()).toBe('https://eu.i.posthog.com/i/v0/e/')
    expect(request.method()).toBe('POST')
  }
  const id = await deviceId()
  expect(id).toBeTruthy()
  const session = expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  // Jamais l'adresse réelle de l'application installée : elle contiendrait le dossier de l'utilisateur.
  const pageUrl = platform === 'web' ? new URL(new URL(page.url()).pathname, page.url()) : new URL('app://pedtanca/')
  expect(sent(0, '$pageview').postDataJSON()).toEqual({
    api_key: override ?? expect.stringMatching(/^phc_/),
    distinct_id: id,
    event: '$pageview',
    timestamp: expect.any(String),
    properties: {
      platform,
      app_version: expect.any(String),
      os: expect.any(String),
      $current_url: pageUrl.href,
      $host: pageUrl.host,
      $pathname: pageUrl.pathname,
      $session_id: session,
      $process_person_profile: false
    }
  })
  const opened = sent(0, 'app_opened')
  expect(opened.postDataJSON().properties.$session_id).toBe(sent(0, '$pageview').postDataJSON().properties.$session_id)
  expect(opened.postDataJSON()).toEqual({
    api_key: override ?? expect.stringMatching(/^phc_/),
    distinct_id: id,
    event: 'app_opened',
    timestamp: expect.any(String),
    properties: {
      platform,
      app_version: expect.any(String),
      os: expect.any(String),
      $session_id: session,
      $process_person_profile: false
    }
  })

  // L'écran est enregistré dans la même session : textes de l'interface lisibles, noms et adresse du dossier masqués.
  // PostHog n'envoie rien tant que personne n'a bougé depuis le début de l'enregistrement :
  // on bouge la souris jusqu'au premier envoi, comme le ferait quelqu'un devant l'écran.
  let step = 0
  await expect(async () => {
    step += 1
    await page.mouse.move(400 + (step % 5) * 40, 500)
    expect(recordings().length).toBeGreaterThan(0)
  }).toPass({ intervals: [500], timeout: 30_000 })
  for (const recording of recordings()) {
    expect(recording.event).toBe('$snapshot')
    // Format attendu par PostHog (sinon l'envoi est refusé) : heure en texte, données en liste d'événements.
    expect(recording.timestamp).toEqual(expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/))
    expect(recording.properties.$snapshot_data).toEqual(
      expect.arrayContaining([expect.objectContaining({ type: expect.any(Number), timestamp: expect.any(Number) })])
    )
    expect(recording.properties.$session_id).toBe(opened.postDataJSON().properties.$session_id)
    expect(recording.properties.distinct_id).toBe(id)
    const content = JSON.stringify(recording)
    for (const text of ['Jean', 'Dupont', 'Marcel', 'Pagnol', 'Boulistes', 'Lyon', ...hidden]) expect(content).not.toContain(text)
    // Ni console ni requêtes réseau, même si le projet PostHog les demande.
    expect(content).not.toContain('rrweb/console')
    expect(content).not.toContain('rrweb/network')
  }
  const snapshotText = JSON.stringify(recordings())
  expect(snapshotText).toContain('Créer un concours')
  expect(snapshotText).toContain('********* ****** ******')

  // Au démarrage suivant, l'accord et l'identifiant doivent être conservés.
  await page.reload()
  await expect.poll(() => events().length).toBe(4)
  await expect(banner).toHaveCount(0)
  expect(sent(2, 'app_opened').postDataJSON()).toMatchObject({ event: 'app_opened', distinct_id: id })
  expect(sent(2, '$pageview').postDataJSON()).toMatchObject({ event: '$pageview', distinct_id: id })
  await expect(toggle).toBeChecked()
  await toggle.uncheck()
  await expect(banner).toHaveCount(0)
  expect(await deviceId()).toBeNull()
  // Refus : l'enregistrement s'arrête (seul ce qui était déjà en attente peut encore partir).
  await page.waitForTimeout(3_000)
  const recorded = recordings().length
  await page.mouse.move(300, 300)
  await page.mouse.click(10, 10)
  await page.waitForTimeout(4_000)
  expect(recordings()).toHaveLength(recorded)
  await page.reload()
  await expect(toggle).toBeVisible()
  await expect(toggle).not.toBeChecked()
  await expect(banner).toHaveCount(0)
  expect(await deviceId()).toBeNull()
  expect(events()).toHaveLength(4)

  // Un accord donné sur un texte plus ancien (2.4 : sans enregistrement ; 2.5 : tous les textes cachés)
  // ne vaut plus : la question revient.
  await page.evaluate(() => {
    localStorage.setItem('pedtanca:analytics', 'granted')
    localStorage.setItem('pedtanca:analytics-terms', '2')
  })
  await page.reload()
  await expect(banner).toBeVisible()
  await expect(toggle).toHaveCount(0)
  expect(events()).toHaveLength(4)
  await banner.getByRole('button', { name: 'Refuser' }).click()
}
