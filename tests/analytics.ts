import { expect, type Page, type Request } from '@playwright/test'
import { loadEnv } from 'vite'

/** Vérifie le contrat des deux versions sans envoyer les événements de test à PostHog. */
export async function checkAnalytics(page: Page, platform: 'web' | 'desktop') {
  const requests: Request[] = []
  await page.route('https://*.posthog.com/**', (route) => {
    requests.push(route.request())
    return route.fulfill({ json: { status: 1 } })
  })
  if (platform === 'web') await page.goto('./')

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
    expect(requests).toHaveLength(0)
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
  expect(requests).toHaveLength(0)

  await banner.getByRole('button', { name: 'Accepter' }).click()
  await expect(banner).toHaveCount(0)
  await expect.poll(() => requests.length).toBe(1)
  const opened = requests[0]!
  expect(opened.url()).toBe('https://eu.i.posthog.com/i/v0/e/')
  expect(opened.method()).toBe('POST')
  const id = await deviceId()
  expect(id).toBeTruthy()
  expect(opened.postDataJSON()).toEqual({
    api_key: override ?? expect.stringMatching(/^phc_/),
    distinct_id: id,
    event: 'app_opened',
    timestamp: expect.any(String),
    properties: {
      platform,
      app_version: expect.any(String),
      os: expect.any(String),
      $process_person_profile: false
    }
  })

  // Au démarrage suivant, l'accord et l'identifiant doivent être conservés.
  await page.reload()
  await expect.poll(() => requests.length).toBe(2)
  await expect(banner).toHaveCount(0)
  expect(requests[1]!.postDataJSON()).toMatchObject({ event: 'app_opened', distinct_id: id })
  await expect(toggle).toBeChecked()
  await toggle.uncheck()
  await expect(banner).toHaveCount(0)
  expect(await deviceId()).toBeNull()
  await page.reload()
  await expect(toggle).toBeVisible()
  await expect(toggle).not.toBeChecked()
  await expect(banner).toHaveCount(0)
  expect(await deviceId()).toBeNull()
  expect(requests).toHaveLength(2)
}
