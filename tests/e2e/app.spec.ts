import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'

const SHOTS = process.env.PM_SCREENSHOTS
const HEADLESS = process.env.PM_HEADED ? [] : ['--ozone-platform=headless']

async function launch(userData: string): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: [...HEADLESS, join(import.meta.dirname, '../../out/main/index.js')],
    env: { ...process.env, PM_USER_DATA: userData }
  })
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  await fitWindows(app)
  return { app, page }
}

/**
 * Sans affichage, l'écran virtuel fait 1×1 pixel et les fenêtres agrandies prennent cette taille :
 * on attend qu'elles soient visibles, puis on leur donne une taille d'écran ordinaire.
 */
async function fitWindows(app: ElectronApplication): Promise<void> {
  await expect
    .poll(() =>
      app.evaluate(({ BrowserWindow }) => {
        let pending = 0
        for (const window of BrowserWindow.getAllWindows()) {
          if (!window.isVisible()) {
            pending++
            continue
          }
          const { width, height } = window.getBounds()
          if (width < 1000 || height < 700) {
            window.unmaximize()
            window.setBounds({ x: 0, y: 0, width: 1440, height: 900 })
          }
        }
        return pending
      })
    )
    .toBe(0)
}

async function shot(page: Page, name: string): Promise<void> {
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) })
}

async function okay(page: Page): Promise<void> {
  await page.getByRole('dialog').getByRole('button', { name: "D'accord" }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test('parcours complet : création, inscriptions, tours, annuler, écrans publics, impression, fin', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'pm-e2e-'))
  try {
    let { app, page } = await launch(userData)

    // Journal de bord au premier lancement.
    await expect(page.getByRole('dialog', { name: 'Mise à jour (Journal de bord)' })).toBeVisible()
    await okay(page)
    await shot(page, '01-accueil')

    // Assistant : 4 étapes, options hors v1 grisées.
    await page.getByRole('button', { name: 'Créer un concours' }).click()
    await expect(page.getByRole('heading', { name: 'Création de votre concours' })).toBeVisible()
    const next = page.getByRole('button', { name: 'Suivant' })
    await expect(next).toBeDisabled()
    await page.getByLabel('Nom de votre concours').fill('Concours du dimanche')
    await shot(page, '02-assistant-etape1')
    await next.click()
    await expect(page.locator('select option[disabled]')).toHaveCount(5)
    await expect(page.getByLabel('Sélectionner le déroulement')).toHaveValue('FRAMING_NO_LIMIT')
    await shot(page, '03-assistant-etape2')
    await next.click()
    await expect(page.locator('select option[disabled]')).toHaveCount(2)
    await next.click()
    await page.getByLabel('Sélectionner une formation').selectOption('DOUBLETS')
    await page.getByRole('button', { name: 'Terminer la création' }).click()

    // Gestion des équipes.
    await expect(page.getByRole('heading', { name: 'CONCOURS DU DIMANCHE' })).toBeVisible()
    await expect(page.getByLabel('Joueur n°3')).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Démarrer le concours' })).toBeDisabled()
    await page.getByLabel('Joueur n°1').fill('Alice Martin')
    await page.getByLabel('Joueur n°2').fill('Bruno Petit')
    await page.getByLabel('Joueur n°2').press('Enter')
    await expect(page.getByRole('dialog')).toContainText("le numéro de l'équipe est 1")
    await okay(page)

    // Joueur déjà inscrit : refusé.
    await page.getByLabel('Joueur n°1').fill('alice martin')
    await page.getByRole('button', { name: 'Ajouter cette équipe' }).click()
    await expect(page.getByRole('dialog')).toContainText('alice martin')
    await okay(page)
    await page.getByLabel('Joueur n°1').fill('')

    // Simulation de 4 équipes : 5 équipes, nombre impair.
    await page.getByRole('button', { name: "Effectuer une simulation d'équipe" }).click()
    await page.getByLabel('Définir la quantité').fill('4')
    await page.getByRole('dialog').getByRole('button', { name: 'Continuer' }).click()
    await expect(page.getByText("Nombre d'équipes: 5")).toBeVisible()
    await expect(page.getByText('Nombre de joueurs: 10')).toBeVisible()
    await shot(page, '04-equipes')

    // Démarrage avec un nombre impair : avertissement puis tableau.
    await page.getByRole('button', { name: 'Démarrer le concours' }).click()
    await expect(page.getByRole('dialog')).toContainText("nombre d'équipes pair")
    await page.getByRole('dialog').getByRole('button', { name: 'Continuer' }).click()
    await expect(page.getByRole('heading', { name: 'Tour numéro 1' })).toBeVisible()
    await expect(page.locator('.party-box')).toHaveCount(2)
    await expect(page.locator('.bye-box')).toHaveCount(1)
    await page.getByText('Afficher les équipes avec le nom des joueurs').click()
    await shot(page, '05-tableau-tour1')

    // Résultat d'une partie : 13 à 7.
    const firstTeam = page.locator('.party-box').first().getByRole('button').first()
    await firstTeam.click({ position: { x: 15, y: 12 } })
    await expect(page.getByRole('dialog')).toContainText('Merci de définir le score du perdant')
    await shot(page, '06-saisie-score')
    await page.getByRole('dialog').getByRole('button', { name: '7', exact: true }).click()
    await expect(page.locator('.party-box').first().locator('polygon.winner')).toHaveCount(1)

    // Annuler puis rétablir.
    await page.getByRole('button', { name: 'Annuler la dernière action' }).click()
    await expect(page.locator('.party-box polygon.winner')).toHaveCount(0)
    await page.getByRole('button', { name: "Rétablir l'action annulée" }).click()
    await expect(page.locator('.party-box polygon.winner')).toHaveCount(1)

    // Dernière partie du tour : le tour 2 est généré.
    await page.locator('.party-box').nth(1).getByRole('button').last().click({ position: { x: 65, y: 40 } })
    await page.getByRole('dialog').getByRole('button', { name: '12', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Tour numéro 2' })).toBeVisible()
    await shot(page, '07-tableau-tour2')

    // Écran public des parties lancées.
    await page.getByRole('button', { name: 'Retour aux équipes' }).click()
    const [publicWindow] = await Promise.all([
      app.waitForEvent('window'),
      page.getByRole('button', { name: 'Afficher les parties lancées' }).click()
    ])
    await fitWindows(app)
    await expect(publicWindow.locator('.confrontation')).toHaveCount(2)
    await shot(publicWindow, '08-ecran-public-parties')
    await publicWindow.close()

    // Aperçu d'impression du classement par équipes.
    const [printWindow] = await Promise.all([
      app.waitForEvent('window'),
      (async () => {
        await page.getByRole('button', { name: 'Imprimer' }).click()
        await page.getByRole('dialog').getByRole('button', { name: 'Classement par équipes' }).click()
      })()
    ])
    await fitWindows(app)
    await expect(printWindow.getByRole('heading', { name: 'Classement des équipes (5 éléments)' })).toBeVisible()
    await shot(printWindow, '09-apercu-impression')
    await printWindow.close()

    // Fin du concours : le tour 2 non commencé est retiré, le classement s'affiche.
    await page.getByRole('button', { name: 'Terminer le concours' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Oui' }).click()
    await expect(page.locator('.contest-pane .subtitle')).toHaveText('Concours terminé !')
    await page.getByRole('button', { name: 'Afficher le tableau' }).click()
    await expect(page.getByRole('heading', { name: 'Tour numéro 2' })).toHaveCount(0)
    await expect(page.locator('.ranking-table tbody tr')).toHaveCount(5)
    await shot(page, '10-classement-final')

    // Les données survivent à un redémarrage.
    await app.close()
    ;({ app, page } = await launch(userData))
    await expect(page.locator('.contest-pane')).toHaveCount(1)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.locator('.contest-pane').click()
    await expect(page.locator('.ranking-table tbody tr')).toHaveCount(5)
    await app.close()
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})
