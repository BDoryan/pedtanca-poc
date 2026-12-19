import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'

async function loadImages(page: Page) {
  await page.locator('img:not(dialog img)').evaluateAll(async images => {
    await Promise.all(images.map(node => {
      const image = node as unknown as { loading: string, decode: () => Promise<void> }
      image.loading = 'eager'
      return image.decode()
    }))
  })
}

async function shot(page: Page, name: string) {
  if (process.env.PM_SCREENSHOTS) {
    await loadImages(page)
    await page.screenshot({ path: join(process.env.PM_SCREENSHOTS, 'site-' + name + '.png'), fullPage: true })
  }
}

test('la vitrine ouvre la démo et le logiciel, le téléchargement reste dans le pied de page', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('pétanque')
  await expect(page.locator('header a[href$="/telecharger/"]')).toHaveCount(0)
  await shot(page, 'accueil')
  await page.getByRole('button', { name: 'Découvrir le logiciel' }).click()
  const demo = page.getByRole('dialog')
  for (let i = 1; i <= 4; i++) {
    await expect(demo.locator('figure:visible img')).toHaveJSProperty('naturalWidth', 1440)
    if (i !== 4) await demo.getByRole('button', { name: 'Suivant' }).click()
  }
  await demo.getByRole('button', { name: 'Précédent' }).click()
  await page.keyboard.press('Escape')
  await expect(demo).toBeHidden()
  await page.getByRole('link', { name: 'Télécharger' }).click()
  await expect(page).toHaveURL(/\/telecharger\/$/)
  await expect(page.locator('a[href$="/releases/latest"]')).toHaveCount(1)
  await page.locator('header .launch').click()
  await expect(page).toHaveURL(/\/app\/$/)
  await expect(page.getByRole('dialog', { name: 'Bienvenue !' })).toBeVisible()
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('pétanque')
  await page.locator('main .actions > a').click()
  await expect(page).toHaveURL(/\/app\/$/)
})

test('les anciennes icônes installées et les liens historiques ouvrent encore le logiciel', async ({ page }) => {
  await page.goto('./app')
  await expect(page).toHaveURL(/\/app\/$/)
  await expect(page.getByRole('dialog', { name: 'Bienvenue !' })).toBeVisible()
  await page.goto('./#/')
  await expect(page).toHaveURL(/\/app\/#\/$/)
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await page.goto('./')
  await expect(page).toHaveURL(/\/app\/$/)
})

test('navigation mobile, guides, sommaire et questions fréquentes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await shot(page, 'mobile')
  const menu = page.getByRole('button', { name: 'Menu' })
  await expect(page.locator('#navigation')).toBeHidden()
  await menu.click()
  await expect(page.locator('#navigation')).toBeVisible()
  await page.locator('#navigation').getByText('Guides').click()
  await page.getByRole('link', { name: /Un concours en doublette/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('doublette')
  await shot(page, 'guide')
  await page.getByRole('navigation', { name: 'Sommaire' }).locator('a').first().click()
  await expect(page).toHaveURL(/#faire-confirmer-les-bin/)
  await page.getByRole('link', { name: 'Questions fréquentes' }).click()
  await page.locator('summary').first().click()
  await expect(page.locator('details[open] p')).toBeVisible()
})

test('chaque page du sitemap dispose de ses propres métadonnées et reste lisible sur mobile', async ({ page, request, baseURL }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.url())
  })
  const sitemap = await (await request.get('sitemap.xml')).text()
  const urls = Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g), m => new URL(m[1]!))
  const paths = urls.map(url => url.pathname)
  const base = new URL(baseURL!).pathname
  const site = new URL(process.env.SITE_URL || 'https://www.pedtanca.fr/')
  expect(urls.every(url => url.origin === site.origin)).toBeTruthy()
  expect(await (await request.get('robots.txt')).text()).toContain('Sitemap: ' + site.origin + base + 'sitemap.xml')
  expect(paths).toContain(base)
  expect(paths).not.toContain(base + 'app/')
  expect(paths).not.toContain(base + 'blog/modele/')
  const titles = new Set<string>()
  const descriptions = new Set<string>()
  for (const url of urls) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url.pathname)
    await loadImages(page)
    const title = await page.title()
    expect(title).toBeTruthy()
    titles.add(title)
    const description = await page.locator('meta[name="description"]').getAttribute('content')
    expect(description).toBeTruthy()
    descriptions.add(description!)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url.href)
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('.launch')).toHaveAttribute('href', base + 'app/')
    const data = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText())
    expect(data['@graph'][0]['@type']).toBe(url.pathname === base ? 'SoftwareApplication' : 'BreadcrumbList')
    if (url.pathname !== base + 'telecharger/') await expect(page.locator('a[href$="/releases/latest"]')).toHaveCount(0)
    const links = await page.locator('a[href]').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')!))
    for (const link of links) {
      const dest = new URL(link, url)
      if (dest.origin === url.origin && dest.pathname.endsWith('/') && dest.pathname !== base + 'app/') {
        expect(paths, url.pathname + ' -> ' + link).toContain(dest.pathname)
      }
    }
    if (url.pathname === base + 'blog/') await shot(page, 'blog')
    if (url.pathname === base + 'fonctionnalites/tirage/') await shot(page, 'tirage')
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 844 })
      const contentWidth = await page.locator('html').evaluate(node => node.scrollWidth)
      expect(contentWidth, url.pathname + ' à ' + width + ' px').toBeLessThanOrEqual(width)
    }
  }
  expect(titles.size).toBe(urls.length)
  expect(descriptions.size).toBe(urls.length)
  expect(errors).toEqual([])
})
