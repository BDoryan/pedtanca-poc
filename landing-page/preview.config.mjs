import { defineConfig } from 'vite'
import site, { redirectApp } from './astro.config.mjs'

// Servir les pages générées et la PWA comme un hébergement statique.
export default defineConfig({
  base: site.base,
  appType: 'mpa',
  build: { outDir: site.outDir },
  preview: { strictPort: true },
  plugins: [{
    name: 'pedtanca-preview',
    configurePreviewServer(server) {
      server.middlewares.use(redirectApp)
    }
  }]
})
