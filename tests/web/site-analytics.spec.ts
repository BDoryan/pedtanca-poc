import { expect, test, type Request } from '@playwright/test'
import { join } from 'node:path'
import { loadEnv } from 'vite'

/** Site et logiciel partagent la même origine : un seul accord, le même appareil, la même session. */
test('vitrine : bandeau des statistiques, page vue sur chaque page, choix commun avec le logiciel', async ({ page, baseURL }) => {
  const override = loadEnv('production', process.cwd(), 'VITE_POSTHOG_KEY').VITE_POSTHOG_KEY?.trim()
  test.skip(override === '', 'Statistiques désactivées')
  const requests: Request[] = []
  await page.route('https://*.posthog.com/**', (route) => {
    // Seuls les événements comptent ici : l'enregistrement de l'écran est vérifié dans analytics.ts.
    if (route.request().url() === 'https://eu.i.posthog.com/i/v0/e/') requests.push(route.request())
    return route.fulfill({ json: { status: 1 } })
  })
  const events = () => requests.map((request) => request.postDataJSON())
  const base = new URL(baseURL!)
  const shot = async (name: string) => {
    if (process.env.PM_SCREENSHOTS) await page.screenshot({ path: join(process.env.PM_SCREENSHOTS, `site-${name}.png`) })
  }

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./')
  const banner = page.getByRole('region', { name: 'Aidez-nous à améliorer PedTanca' })
  await expect(banner).toBeInViewport()
  await shot('bandeau')
  await banner.getByRole('button', { name: 'En savoir plus' }).click()
  const details = page.getByRole('dialog', { name: 'Les statistiques d’utilisation' })
  await expect(details).toContainText('pages du site')
  await details.getByRole('button', { name: 'Fermer' }).click()
  await expect(details).toBeHidden()
  expect(requests).toHaveLength(0)

  // Le bandeau tient sur un téléphone, boutons visibles en entier.
  await page.setViewportSize({ width: 375, height: 667 })
  await expect(banner.getByRole('button', { name: 'Accepter' })).toBeInViewport({ ratio: 1 })
  await expect(banner.getByRole('button', { name: 'Refuser' })).toBeInViewport({ ratio: 1 })
  await shot('bandeau-mobile')
  await page.setViewportSize({ width: 1440, height: 900 })

  await banner.getByRole('button', { name: 'Accepter' }).click()
  await expect(banner).toBeHidden()
  await expect.poll(() => requests.length).toBe(1)
  const id = await page.evaluate(() => localStorage.getItem('pedtanca:analytics-id'))
  expect(id).toBeTruthy()
  const first = events()[0]
  expect(first).toEqual({
    api_key: override ?? expect.stringMatching(/^phc_/),
    distinct_id: id,
    event: '$pageview',
    timestamp: expect.any(String),
    properties: {
      $current_url: new URL(base.pathname, base).href,
      $host: base.host,
      $pathname: base.pathname,
      platform: 'site',
      os: expect.any(String),
      $session_id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/),
      $process_person_profile: false
    }
  })
  const session = first.properties.$session_id

  // Page suivante : nouvelle page vue, même appareil et même session, sans reposer la question.
  await page.goto('./guides/')
  await expect.poll(() => requests.length).toBe(2)
  await expect(banner).toBeHidden()
  expect(events()[1]).toMatchObject({ event: '$pageview', distinct_id: id, properties: { $pathname: base.pathname + 'guides/', $session_id: session } })

  // Le logiciel reprend l'accord donné sur le site : pas de second bandeau.
  await page.goto('./app/')
  await page.getByRole('dialog', { name: 'Bienvenue !' }).getByRole('button', { name: 'Commencer' }).click()
  await expect(page.getByRole('heading', { name: 'Bonjour !' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Aidez-nous à améliorer PedTanca' })).toHaveCount(0)
  await expect.poll(() => requests.length).toBe(4)
  for (const event of events().slice(2)) expect(event).toMatchObject({ distinct_id: id, properties: { platform: 'web', $session_id: session } })

  // Changer d'avis depuis le pied de page : le refus efface l'identifiant et arrête les envois.
  await page.goto('./')
  await expect.poll(() => requests.length).toBe(5)
  await expect(banner).toBeHidden()
  await page.getByRole('button', { name: 'Statistiques anonymes' }).click()
  await expect(banner).toContainText('Votre choix actuel : accepté.')
  await banner.getByRole('button', { name: 'Refuser' }).click()
  await expect(banner).toBeHidden()
  expect(await page.evaluate(() => localStorage.getItem('pedtanca:analytics'))).toBe('denied')
  expect(await page.evaluate(() => localStorage.getItem('pedtanca:analytics-id'))).toBeNull()
  await page.reload()
  await page.goto('./guides/')
  await expect(banner).toBeHidden()
  expect(requests).toHaveLength(5)
})
