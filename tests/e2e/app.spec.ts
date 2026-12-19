import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { checkAnalytics } from '../analytics'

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

test('PostHog respecte le consentement sur ordinateur', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'pm-analytics-'))
  try {
    const { app, page } = await launch(userData)
    try {
      // L'adresse réelle de la page contient le dossier de l'application : elle ne doit jamais être envoyée.
      await checkAnalytics(page, 'desktop', ['file:', join(import.meta.dirname, '../../out')])
    } finally {
      await app.close()
    }
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})

test('parcours complet : création, inscriptions, tours, annuler, écrans publics, impression, fin', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'pm-e2e-'))
  try {
    let { app, page } = await launch(userData)

    // Accueil : plus de journal de bord, ni d'import, ni de paramètres.
    // Première ouverture : présentation du projet, puis « Commencer ».
    const firstRun = page.getByRole('dialog', { name: 'Bienvenue !' })
    await expect(firstRun).toBeVisible()
    for (const point of ['Un projet étudiant', 'Entièrement gratuit', 'Libre et open source', 'Vos données restent chez vous']) {
      await expect(firstRun).toContainText(point)
    }
    await expect(firstRun.getByRole('button', { name: 'Commencer' })).toBeFocused()
    await shot(page, '00a-premiere-ouverture')
    await firstRun.getByRole('button', { name: 'Commencer' }).click()
    await expect(page.getByRole('heading', { name: 'Bonjour !' })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /import|export|paramètre|crédit|journal/i })).toHaveCount(0)
    await expect(page.locator('.how-steps li')).toHaveCount(3)

    // Mise à jour automatique : désactivée hors application installée, seule la version s'affiche.
    const updatePanel = page.getByRole('region', { name: 'Mise à jour de PedTanca' })
    await expect(updatePanel.locator('.app-version')).toHaveText(/^Version \d+\.\d+\.\d+$/)
    await expect(updatePanel.getByRole('button')).toHaveCount(3)
    // « Un problème ? Une idée ? » ouvre le formulaire du dépôt (le navigateur est remplacé ici).
    await app.evaluate(({ shell }) => {
      ;(globalThis as { openedUrls?: string[] }).openedUrls = []
      shell.openExternal = async (url: string) => {
        ;(globalThis as { openedUrls?: string[] }).openedUrls?.push(url)
      }
    })
    await updatePanel.getByRole('button', { name: 'Un problème ? Une idée ?' }).click()
    const openedUrls = () => app.evaluate(() => (globalThis as { openedUrls?: string[] }).openedUrls ?? [])
    await expect.poll(openedUrls).toHaveLength(1)
    const report = new URL((await openedUrls())[0] ?? '')
    expect(report.origin + report.pathname).toBe(
      'https://docs.google.com/forms/d/e/1FAIpQLSc7lOq_-fQID9kS62XIkSnegugh0rUUv0bsEJkVR2HCy-5HYA/viewform'
    )
    expect(report.searchParams.get('entry.1500313409')).toMatch(/^\d+\.\d+\.\d+$/)
    expect(report.searchParams.get('entry.1783423165')).toMatch(/^Application de bureau \((Windows|MacOS|Linux)\)$/)
    // Pied : site du créateur et dépôt GitHub.
    await updatePanel.getByRole('button', { name: 'Doryan Bessiere' }).click()
    await updatePanel.getByRole('button', { name: 'GitHub' }).click()
    await expect.poll(openedUrls).toEqual([
      report.toString(),
      'https://www.doryanbessiere.fr',
      'https://github.com/BDoryan/pedtanca-poc'
    ])
    // États envoyés comme le ferait le module de mise à jour.
    const sendUpdate = (status: object) =>
      app.evaluate(({ BrowserWindow }, payload) => {
        for (const window of BrowserWindow.getAllWindows()) window.webContents.send('update:changed', payload)
      }, status)
    await sendUpdate({ state: 'downloading', version: '9.9.9', percent: 42, current: '2.0.1' })
    await expect(updatePanel.getByRole('status')).toContainText('Mise à jour 9.9.9')
    await expect(updatePanel.getByRole('status')).toContainText('Téléchargement… 42 %')
    await expect(updatePanel.getByRole('button', { name: 'Vérifier les mises à jour' })).toHaveCount(0)
    await sendUpdate({ state: 'ready', version: '9.9.9', current: '2.0.1' })
    await expect(updatePanel.getByRole('status')).toContainText('Version 9.9.9 prête')
    await expect(updatePanel.getByRole('button', { name: 'Redémarrer maintenant' })).toBeVisible()
    await shot(page, '00-mise-a-jour-prete')
    await sendUpdate({ state: 'up-to-date', current: '2.0.1' })
    await expect(updatePanel.getByRole('status')).toHaveCount(0)
    await expect(updatePanel.locator('.app-version > span')).toHaveText('Version 2.0.1 · à jour')
    await expect(updatePanel.getByRole('button', { name: 'Vérifier les mises à jour' })).toBeEnabled()
    await sendUpdate({ state: 'disabled', current: '2.0.0' })
    await shot(page, '01-accueil')

    // Assistant : une question par écran ; déroulement et composition, sans autre choix possible, ne sont pas demandés.
    await page.locator('.sidebar').getByRole('button', { name: 'Créer un concours' }).click()
    await expect(page.getByRole('heading', { name: 'Comment s’appelle votre concours ?' })).toBeVisible()
    await expect(page.locator('.stepper li')).toHaveText(['1Nom', '2Équipes', '3Vérification'])
    const next = page.getByRole('button', { name: 'Suivant' })
    await expect(next).toBeDisabled()
    await page.getByLabel('Nom du concours').fill('Concours du dimanche')
    await shot(page, '02-assistant-etape1')
    await next.click()
    await expect(page.getByRole('heading', { name: 'Combien de joueurs par équipe ?' })).toBeVisible()
    // Aucune formation n'est choisie d'avance : c'est le seul vrai choix à faire.
    await expect(next).toBeDisabled()
    await page.locator('.big-choice', { hasText: 'Doublette' }).click()
    await shot(page, '03-assistant-etape2')
    await next.click()
    const summary = page.locator('.wizard-summary')
    await expect(summary).toContainText('Concours du dimanche')
    await expect(summary).toContainText('Doublette · 2 joueurs · Pétanque')
    await shot(page, '03b-assistant-verification')
    // « Modifier » ramène à l'étape concernée, sans rien perdre.
    await summary.getByRole('button', { name: 'Modifier' }).first().click()
    await expect(page.getByLabel('Nom du concours')).toHaveValue('Concours du dimanche')
    await next.click()
    await next.click()
    await page.getByRole('button', { name: 'Créer le concours' }).click()

    // Gestion des équipes.
    await expect(page.getByRole('heading', { name: 'CONCOURS DU DIMANCHE' })).toBeVisible()
    await expect(page.getByLabel('Joueur n°3')).toHaveCount(0)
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
    await expect(page.locator('.stat').filter({ hasText: 'Équipes' }).locator('.stat-value')).toHaveText('5')
    await expect(page.locator('.stat').filter({ hasText: 'Joueurs' }).locator('.stat-value')).toHaveText('10')
    await shot(page, '04-equipes')

    // Terrains : 12 terrains, chaque partie en reçoit un au tirage.
    await page.locator('.stat').filter({ hasText: 'Terrains' }).click()
    await page.getByRole('dialog').getByLabel('Nombre de terrains').fill('12')
    await page.getByRole('dialog').getByRole('button', { name: 'Valider' }).click()
    await expect(page.locator('.stat').filter({ hasText: 'Terrains' }).locator('.stat-value')).toHaveText('12')

    // Démarrage avec un nombre impair : avertissement puis tableau.
    await page.getByRole('button', { name: 'Démarrer le concours' }).click()
    await expect(page.getByRole('dialog')).toContainText("nombre d'équipes pair")
    await page.getByRole('dialog').getByRole('button', { name: 'Continuer' }).click()
    const board = page.locator('.board')
    await expect(board.locator('.round-row')).toHaveCount(1)
    await expect(board.locator('.party-card')).toHaveCount(2)
    await expect(board.locator('.bye-card')).toHaveCount(1)
    // Joueurs affichés par défaut ; l'interrupteur et le zoom sont dans la barre du bas du tableau, plus en haut.
    await expect(board.getByRole('switch', { name: 'Afficher les joueurs' })).toBeChecked()
    await expect(board.locator('.party-team-players').first()).toBeVisible()
    await expect(page.locator('.navbar').getByRole('switch')).toHaveCount(0)
    await expect(page.locator('.navbar .zoom-group')).toHaveCount(0)
    await expect(board.locator('.board-toolbar .zoom-label')).toHaveText('100%')
    await expect(board.locator('.board-toolbar')).toContainText("Cliquez sur l'équipe gagnante")
    await expect(board.locator('.party-card')).not.toContainText(["Cliquez sur l'équipe gagnante"])
    // Les deux barres tiennent sur une seule ligne.
    expect(await page.locator('.navbar').evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
    expect((await board.locator('.board-toolbar').boundingBox())!.height).toBeLessThan(70)
    // Le titre du tour est un en-tête placé au-dessus de ses parties.
    const header = (await board.locator('.round-header').first().boundingBox())!
    const firstCard = (await board.locator('.party-card').first().boundingBox())!
    expect(header.y + header.height).toBeLessThanOrEqual(firstCard.y)
    // En-tête d'une partie : terrain et durée ne se chevauchent pas, et aucun texte ne passe à la ligne.
    const head = board.locator('.party-card').first().locator('.party-head')
    await expect(head.locator('.terrain-badge')).toHaveText('Terrain 1')
    // Statut repéré par la couleur : la durée seule, « En cours » n'est plus écrit.
    await expect(head.locator('.party-time')).toHaveClass(/running/)
    await expect(head.locator('.party-time')).toHaveText("moins d'1 min")
    await expect(head.locator('.party-time')).toHaveAttribute('aria-label', "En cours depuis moins d'1 min")
    const badge = (await head.locator('.terrain-badge').boundingBox())!
    const time = (await head.locator('.party-time').boundingBox())!
    const apart = time.y >= badge.y + badge.height || time.x >= badge.x + badge.width
    expect(apart).toBe(true)
    for (const part of ['.party-head-main', '.terrain-badge', '.party-time']) {
      expect((await head.locator(part).boundingBox())!.height).toBeLessThan(34)
    }
    await shot(page, '05-tableau-tour1')

    // Résultat d'une partie : 13 à 7.
    await board.locator('.party-card').first().getByRole('button').first().click()
    const scoreDialog = page.getByRole('dialog', { name: 'Résultat de la partie' })
    await expect(scoreDialog.locator('.score-side.winner')).toBeVisible()
    await expect(scoreDialog.locator('.score-side.loser .score-side-points')).toHaveText('?')
    // Le score survolé s'affiche en face de l'équipe perdante.
    await scoreDialog.getByRole('button', { name: '9', exact: true }).hover()
    await expect(scoreDialog.locator('.score-side.loser .score-side-points')).toHaveText('9')
    // Les 13 scores (0 à 12) tiennent sur une seule ligne.
    const scoreTops = await page
      .locator('.score-button')
      .evaluateAll((buttons) => buttons.map((button) => Math.round(button.getBoundingClientRect().top)))
    expect(scoreTops).toHaveLength(13)
    expect(new Set(scoreTops).size).toBe(1)
    await shot(page, '06-saisie-score')
    await page.getByRole('dialog').getByRole('button', { name: '7', exact: true }).click()
    await expect(board.locator('.party-card').first().locator('.party-team.winner')).toHaveCount(1)
    // Partie terminée : les points dans leur case, la durée en haut, plus de « contre ».
    const finishedCard = board.locator('.party-card').first()
    await expect(finishedCard.locator('.party-points')).toHaveText(['13 points', '7 points'])
    await expect(finishedCard.locator('.party-time')).toHaveAttribute('aria-label', "Durée de la partie : moins d'1 min")
    await expect(finishedCard.locator('.party-versus')).toHaveCount(0)
    await expect(finishedCard.locator('.party-time')).not.toHaveClass(/running/)
    await expect(board.locator('.party-card').nth(1).locator('.party-time')).toHaveClass(/running/)

    // Annuler puis rétablir.
    await page.getByRole('button', { name: 'Annuler la dernière action' }).click()
    await expect(board.locator('.party-team.winner')).toHaveCount(0)
    await page.getByRole('button', { name: "Rétablir l'action annulée" }).click()
    await expect(board.locator('.party-team.winner')).toHaveCount(1)

    // Dernière partie du tour : rien n'est tiré d'avance, l'organisateur lance le tour suivant.
    await board.locator('.party-card').nth(1).getByRole('button').last().click()
    await page.getByRole('dialog').getByRole('button', { name: '12', exact: true }).click()
    const nextRound = board.getByRole('region', { name: 'Tour numéro 1 terminé' })
    await expect(nextRound).toBeVisible()
    await expect(board.locator('.round-row')).toHaveCount(1)
    await expect(board.locator('.board-toolbar')).not.toContainText("Cliquez sur l'équipe gagnante")
    await shot(page, '06b-tour-termine')
    await nextRound.getByRole('button', { name: 'Tirer le tour n°2' }).click()
    await expect(nextRound).toHaveCount(0)
    await expect(board.locator('.round-row')).toHaveCount(2)
    await expect(board.locator('.round-row').nth(1).locator('.party-card')).toHaveCount(2)
    await shot(page, '07-tableau-tour2')

    // Chaque tour tient sur une ligne : ses parties sont alignées à la même hauteur.
    const tops = await board
      .locator('.round-row')
      .first()
      .locator('.party-card, .bye-card')
      .evaluateAll((cards) => cards.map((card) => Math.round(card.getBoundingClientRect().top)))
    expect(new Set(tops).size).toBe(1)

    // Ctrl + molette zoome, puis cliquer-glisser déplace la surface en X et en Y sans valider de partie.
    const viewport = board.locator('.board-viewport')
    const box = (await viewport.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.keyboard.down('Control')
    for (let notch = 0; notch < 8; notch++) await page.mouse.wheel(0, -100)
    await page.keyboard.up('Control')
    await expect(page.locator('.zoom-label')).toHaveText('200%')
    await viewport.evaluate((element) => element.scrollTo(0, 0))
    await page.mouse.move(box.x + box.width - 80, box.y + box.height - 120)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width - 380, box.y + box.height - 320, { steps: 10 })
    await page.mouse.up()
    const scrolled = await viewport.evaluate((element) => ({ left: element.scrollLeft, top: element.scrollTop }))
    expect(scrolled.left).toBeGreaterThan(250)
    expect(scrolled.top).toBeGreaterThan(150)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await shot(page, '07b-tableau-zoom-deplace')
    await page.getByRole('button', { name: 'Recentrer' }).click()
    await expect(page.locator('.zoom-label')).toHaveText('100%')
    await expect.poll(() => viewport.evaluate((element) => element.scrollLeft + element.scrollTop)).toBe(0)

    // Page des équipes pendant le concours : parties en cours, puis la partie d'une équipe choisie.
    const viewSwitch = page.getByRole('group', { name: 'Affichage' })
    await expect(viewSwitch.getByRole('button', { name: 'Tableau', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await viewSwitch.getByRole('button', { name: 'Équipes', exact: true }).click()
    await expect(viewSwitch.getByRole('button', { name: 'Équipes', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(viewSwitch.getByRole('button', { name: 'Équipes', exact: true })).toHaveCSS('background-color', 'rgb(124, 43, 37)')
    await expect(viewSwitch.getByRole('button', { name: 'Tableau', exact: true })).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    const mainPanel = page.locator('.main-panel')
    await expect(mainPanel.locator('.party-row')).toHaveCount(2)
    // Les deux équipes d'une partie sont sur la même ligne.
    const sides = await mainPanel
      .locator('.party-row')
      .first()
      .locator('.party-team')
      .evaluateAll((teams) => teams.map((team) => Math.round(team.getBoundingClientRect().top)))
    expect(new Set(sides).size).toBe(1)
    // La durée tient dans la colonne « Partie N », sans toucher la première équipe.
    const rowTime = (await mainPanel.locator('.party-row').first().locator('.party-time').boundingBox())!
    const rowTeam = (await mainPanel.locator('.party-row').first().locator('.party-team').first().boundingBox())!
    expect(rowTime.x + rowTime.width).toBeLessThanOrEqual(rowTeam.x)
    await shot(page, '07c-equipes-en-cours')
    const playing = await mainPanel.locator('.party-row').first().locator('.party-team-name').first().innerText()
    const playingId = playing.replace(/\D/g, '')
    await page.locator('.team-row').filter({ hasText: playing }).click()
    await expect(page.getByRole('heading', { name: `Partie de l'équipe n°${playingId}` })).toBeVisible()
    await expect(mainPanel.locator('.party-row')).toHaveCount(1)
    await page.getByRole('button', { name: 'Toutes les parties' }).click()
    await expect(mainPanel.locator('.party-row')).toHaveCount(2)

    // Écran public des parties lancées.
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
        await expect(page.getByRole('dialog').locator('.choice-tile')).toHaveCount(3)
        await shot(page, '09a-choix-impression')
        await page.getByRole('dialog').getByRole('button', { name: 'Équipes Classement' }).click()
      })()
    ])
    await fitWindows(app)
    await expect(printWindow.getByRole('heading', { name: 'Classement par équipes' })).toBeVisible()
    await expect(printWindow.locator('.sheet-details')).toHaveText('5 équipes classées')
    await shot(printWindow, '09-apercu-impression')
    await printWindow.close()

    // Feuille des rencontres : une ligne par partie, et l'index « équipe → partie ».
    const [sheetWindow] = await Promise.all([
      app.waitForEvent('window'),
      (async () => {
        await page.getByRole('button', { name: 'Imprimer' }).click()
        await page.getByRole('dialog').locator('.choice-tile').first().click()
      })()
    ])
    await fitWindows(app)
    await expect(sheetWindow.getByRole('heading', { level: 1 })).toHaveText(/^Tour numéro \d+$/)
    await expect(sheetWindow.locator('.sheet-party')).toHaveCount(2)
    await expect(sheetWindow.locator('.sheet-party').first()).toContainText(/Partie \d+Terrain \d+Équipe n°\d+.+contreÉquipe n°\d+/)
    await expect(sheetWindow.locator('.sheet-lookup li')).toHaveCount(4)
    await expect(sheetWindow.locator('.sheet-bye')).toContainText('exemptée ce tour-ci')
    await shot(sheetWindow, '09b-feuille-rencontres')
    await sheetWindow.close()

    // Au milieu d'un tour commencé, le concours ne peut pas être terminé.
    await mainPanel.locator('.party-row').first().getByRole('button').first().click()
    await page.getByRole('dialog').getByRole('button', { name: '5', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Terminer le concours' })).toBeDisabled()
    await expect(page.locator('.aside-action')).toContainText('Encore 1 partie(s) à jouer dans ce tour')
    await shot(page, '09b-fin-bloquee')
    await page.getByRole('button', { name: 'Annuler la dernière action' }).click()
    await expect(page.getByRole('button', { name: 'Terminer le concours' })).toBeEnabled()

    // Fin du concours : le tour 2 tiré mais pas commencé est retiré, le classement s'affiche.
    await page.getByRole('button', { name: 'Terminer le concours' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Oui' }).click()
    await expect(page.locator('.contest-pane .pane-tag')).toHaveText('Terminé')
    await expect(page.locator('.contest-pane .meta')).toHaveText('5 équipes')
    await page.getByRole('group', { name: 'Affichage' }).getByRole('button', { name: 'Tableau', exact: true }).click()
    await expect(page.locator('.board .round-row')).toHaveCount(1)
    await expect(page.locator('.ranking-table tbody tr')).toHaveCount(5)
    await shot(page, '10-classement-final')

    // Les données survivent à un redémarrage.
    await app.close()
    ;({ app, page } = await launch(userData))
    await expect(page.locator('.contest-pane')).toHaveCount(1)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    // Accueil : concours terminé, donc pas de carte « en cours » ; la liste dit qui a gagné.
    await expect(page.getByRole('button', { name: 'Créer un nouveau concours' })).toBeVisible()
    await expect(page.locator('.live-contest')).toHaveCount(0)
    await expect(page.locator('.contest-row')).toHaveCount(1)
    await expect(page.locator('.contest-row')).toContainText('Terminé')
    await expect(page.locator('.contest-row')).toContainText('Vainqueur : Équipe n°')
    await shot(page, '11-accueil-avec-concours')
    await page.locator('.contest-pane').click()
    await expect(page.locator('.ranking-table tbody tr')).toHaveCount(5)
    // Chaque concours garde sa corbeille ; « Tableau de bord » ramène à l'accueil.
    await expect(page.locator('.contest-pane').getByRole('button', { name: /^Supprimer « / })).toBeVisible()
    await page.locator('.sidebar').getByRole('button', { name: 'Tableau de bord' }).click()
    await expect(page.getByRole('heading', { name: 'Bonjour !' })).toBeVisible()
    await app.close()
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})
