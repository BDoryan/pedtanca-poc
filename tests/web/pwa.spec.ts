import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

/**
 * Version web (PWA) installée sous /app/.
 * concours enregistrés dans le navigateur, écran public dans un onglet, sauvegarde,
 * puis fonctionnement sans internet grâce au service worker.
 */
const SHOTS = process.env.PM_SCREENSHOTS
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `web-${name}.png`) })
}

async function okay(page: Page): Promise<void> {
  await page.getByRole('dialog').getByRole('button', { name: "D'accord" }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

/** Les tests sont typés pour Node : le service worker du navigateur est décrit ici. */
interface ServiceWorkerNavigator {
  serviceWorker: { ready: Promise<unknown>; controller: unknown }
}

test.use({ viewport: { width: 1440, height: 900 } })

test('version web : concours hors ligne, écran public, sauvegarde et restauration', async ({ page, context }, testInfo) => {
  await page.goto('./app/')
  await page.getByRole('dialog', { name: 'Bienvenue !' }).getByRole('button', { name: 'Commencer' }).click()
  await expect(page.getByRole('heading', { name: 'Bonjour !' })).toBeVisible()
  const manifest = await page.request.get('./app/manifest.webmanifest')
  expect(await manifest.json()).toMatchObject({ name: 'PedTanca', start_url: './', scope: './', id: './' })
  // Le service worker garde l'application sur l'appareil.
  await page.evaluate(() => (navigator as unknown as ServiceWorkerNavigator).serviceWorker.ready.then(() => undefined))

  // « Un problème ? Une idée ? » ouvre le formulaire Google dans un nouvel onglet (simulé ici).
  await context.route('https://docs.google.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'formulaire' }))
  const [report] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Un problème ? Une idée ?' }).click()
  ])
  await report.waitForLoadState()
  const reportUrl = new URL(report.url())
  expect(reportUrl.hostname).toBe('docs.google.com')
  expect(reportUrl.searchParams.get('entry.1500313409')).toMatch(/^\d+\.\d+\.\d+$/)
  expect(reportUrl.searchParams.get('entry.1783423165')).toBe('Navigateur web (Google Chrome, Firefox, Edge, ...)')
  await report.close()

  // Création d'un concours et de 4 équipes.
  await page.locator('.sidebar').getByRole('button', { name: 'Créer un concours' }).click()
  await page.getByLabel('Nom du concours').fill('Concours du club')
  const next = page.getByRole('button', { name: 'Suivant' })
  await next.click()
  await page.locator('.big-choice', { hasText: 'Tête-à-tête' }).click()
  await next.click()
  await page.getByRole('button', { name: 'Créer le concours' }).click()
  await page.getByRole('button', { name: "Effectuer une simulation d'équipe" }).click()
  await page.getByLabel('Définir la quantité').fill('4')
  await page.getByRole('dialog').getByRole('button', { name: 'Continuer' }).click()
  await expect(page.locator('.stat').filter({ hasText: 'Équipes' }).locator('.stat-value')).toHaveText('4')
  await page.getByRole('button', { name: 'Démarrer le concours' }).click()
  const board = page.locator('.board')
  await expect(board.locator('.party-card')).toHaveCount(2)

  // Écran public dans un onglet, mis à jour en direct depuis l'onglet principal.
  const [publicPage] = await Promise.all([
    context.waitForEvent('page'),
    (async () => {
      await page.getByRole('group', { name: 'Affichage' }).getByRole('button', { name: 'Équipes', exact: true }).click()
      await page.getByRole('button', { name: 'Afficher les parties lancées' }).click()
    })()
  ])
  await expect(publicPage.locator('.confrontation')).toHaveCount(2)
  await page.locator('.main-panel .party-row').first().getByRole('button').first().click()
  await page.getByRole('dialog').getByRole('button', { name: '8', exact: true }).click()
  await expect(publicPage.locator('.confrontation')).toHaveCount(1)
  await publicPage.close()

  // Rechargement : le concours est toujours là, résultat compris.
  await page.reload()
  await expect(page.locator('.contest-pane')).toHaveCount(1)
  // Accueil : le concours en cours est mis en avant, avec son avancement en clair.
  const live = page.locator('.live-contest')
  await expect(live).toContainText('Concours du club')
  await expect(live).toContainText('Tour numéro 1 : 1 sur 2 parties terminées')
  await expect(live.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
  await expect(page.locator('.contest-row')).toContainText('En cours')
  if (process.env.PM_SCREENSHOTS) await page.screenshot({ path: `${process.env.PM_SCREENSHOTS}/web-accueil-en-cours.png` })
  await page.locator('.contest-pane').click()
  await page.getByRole('group', { name: 'Affichage' }).getByRole('button', { name: 'Tableau', exact: true }).click()
  await expect(board.locator('.party-team.winner')).toHaveCount(1)

  // Sauvegarde téléchargée, puis restaurée comme un nouveau concours.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.contest-pane').getByRole('button', { name: /^Sauvegarder « / }).click()
  ])
  expect(download.suggestedFilename()).toBe('Concours du club.pedtanca.json')
  const backup = testInfo.outputPath('sauvegarde.json')
  await download.saveAs(backup)
  expect(JSON.parse(readFileSync(backup, 'utf8')).name).toBe('Concours du club')
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Restaurer une sauvegarde' }).click()
  ])
  await chooser.setFiles(backup)
  await expect(page.locator('.contest-pane')).toHaveCount(2)
  // La sauvegarde restaurée est ouverte : un seul concours sélectionné.
  await expect(page.locator('.contest-pane.active')).toHaveCount(1)
  await expect(page.locator('.contest-pane').nth(1)).toHaveClass(/active/)
  await shot(page, '01-tableau')

  // Un fichier qui n'est pas une sauvegarde est refusé.
  const [badChooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Restaurer une sauvegarde' }).click()
  ])
  await badChooser.setFiles({ name: 'photo.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') })
  await expect(page.getByRole('dialog')).toContainText("« photo.json » n'est pas une sauvegarde")
  await okay(page)

  // Sans internet : l'application se recharge depuis l'appareil, avec ses concours.
  await expect
    .poll(() => page.evaluate(() => (navigator as unknown as ServiceWorkerNavigator).serviceWorker.controller !== null))
    .toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Bonjour !' })).toBeVisible()
  await expect(page.locator('.contest-pane')).toHaveCount(2)
  await expect(page.locator('.welcome-hero')).toHaveCSS('font-family', /Inter/)
  await shot(page, '02-hors-ligne')
  await context.setOffline(false)
})
