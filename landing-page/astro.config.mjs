import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'astro/config'

const root = new URL(process.env.SITE_URL || 'https://www.pedtanca.fr/')
if (!['https:', 'http:'].includes(root.protocol) || root.search || root.hash) {
  throw new Error('SITE_URL doit désigner la racine du site, par exemple https://exemple.fr/')
}
if (!root.pathname.endsWith('/')) root.pathname += '/'

const appBase = root.pathname + 'app/'

// Les chemins de la PWA sont relatifs au dossier /app/, comme sur l’hébergement statique.
export function redirectApp(request, response, next) {
  const { pathname, search } = new URL(request.url, root)
  if (pathname !== appBase.slice(0, -1)) return next()
  response.writeHead(308, { Location: appBase + search })
  response.end()
}

const appServer = {
  name: 'pedtanca-app',
  async configureServer(server) {
    // La vérification Astro crée aussi un serveur temporaire sans port HTTP.
    if (!server.httpServer) return
    const { createServer } = await import('vite')
    const app = await createServer({
      configFile: fileURLToPath(new URL('../vite.web.config.ts', import.meta.url)),
      base: appBase,
      server: { middlewareMode: true, hmr: { server: server.httpServer, path: 'app-hmr' } }
    })
    server.httpServer.once('close', () => app.close())
    // Astro retire le préfixe du site avant de passer la requête à Vite.
    server.middlewares.use((request, response, next) => {
      const original = request.originalUrl || request.url
      const path = original.split('?')[0]
      if (path !== appBase.slice(0, -1) && !path.startsWith(appBase)) return next()
      request.url = original
      redirectApp(request, response, () => app.middlewares(request, response, next))
    })
  }
}

export default defineConfig({
  site: root.href,
  base: root.pathname,
  outDir: '../out/web',
  // Les modules Vite de /app/ ont des URL sans extension et sans barre finale.
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  vite: {
    // La clé PostHog peut être remplacée (ou vidée) à la compilation, comme pour le logiciel.
    envPrefix: ['PUBLIC_', 'VITE_POSTHOG_'],
    plugins: [appServer],
    server: { fs: { allow: ['.', '../docs/captures', '../docs/wiki/images', '../src/renderer/src/assets', '../src/web/public'] } }
  },
  integrations: [{
    name: 'pedtanca-sitemap',
    hooks: {
      'astro:build:done': async ({ pages, dir }) => {
        const urls = pages.map(({ pathname }) => {
          const url = new URL(pathname, root)
          if (!url.pathname.endsWith('/')) url.pathname += '/'
          return '  <url><loc>' + url.href.replaceAll('&', '&amp;') + '</loc></url>'
        })
        await writeFile(new URL('sitemap.xml', dir), [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls.sort(), '</urlset>', ''
        ].join('\n'))
        await writeFile(new URL('robots.txt', dir),
          'User-agent: *\nAllow: /\nSitemap: ' + new URL('sitemap.xml', root) + '\n')
      }
    }
  }]
})
