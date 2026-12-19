import { expect, test } from '@playwright/test'
import { loadEnv } from 'vite'
import { checkAnalytics } from '../analytics'

// L'interception des requêtes doit aussi fonctionner après rechargement.
test.use({ serviceWorkers: 'block' })

test('PostHog respecte le consentement sur le web', async ({ page }) => {
  await checkAnalytics(page, 'web')
})

test('bandeau sur mobile : refus en un clic et mémorisé', async ({ page }) => {
  test.skip(loadEnv('production', process.cwd(), 'VITE_POSTHOG_KEY').VITE_POSTHOG_KEY?.trim() === '', 'Statistiques désactivées')
  await page.setViewportSize({ width: 375, height: 667 })
  const requests: string[] = []
  await page.route('https://*.posthog.com/**', (route) => {
    requests.push(route.request().url())
    return route.abort()
  })
  await page.goto('./app/')
  await page.getByRole('button', { name: 'Commencer' }).click()
  const banner = page.getByRole('region', { name: 'Aidez-nous à améliorer PedTanca' })
  const refuse = banner.getByRole('button', { name: 'Refuser' })
  await expect(refuse).toBeInViewport({ ratio: 1 })
  await expect(banner.getByRole('button', { name: 'Accepter' })).toBeInViewport({ ratio: 1 })
  if (process.env.PM_SCREENSHOTS) await page.screenshot({ path: `${process.env.PM_SCREENSHOTS}/web-bandeau-mobile.png` })
  await refuse.click()
  await expect(banner).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Bonjour !' })).toBeVisible()
  await expect(banner).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('pedtanca:analytics'))).toBe('denied')
  expect(await page.evaluate(() => localStorage.getItem('pedtanca:analytics-id'))).toBeNull()
  expect(requests).toHaveLength(0)
})
