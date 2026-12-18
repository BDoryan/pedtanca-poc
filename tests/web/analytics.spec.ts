import { test } from '@playwright/test'
import { checkAnalytics } from '../analytics'

// L'interception des requêtes doit aussi fonctionner après rechargement.
test.use({ serviceWorkers: 'block' })

test('PostHog respecte le consentement sur le web', async ({ page }) => {
  await checkAnalytics(page, 'web')
})
