import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Version web installable (PWA) de PedTanca, publiée sur GitHub Pages.
 * Même interface et même moteur que l'application de bureau ; src/web remplace le preload d'Electron.
 * Les chemins sont relatifs : le site marche aussi bien à la racine que dans /pedtanca-poc/.
 */
const version: string = JSON.parse(readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8')).version

/** version.json : lu par une ancienne version pour annoncer le numéro de la nouvelle. */
function versionFile(): Plugin {
  return {
    name: 'pedtanca-version-file',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) })
    }
  }
}

export default defineConfig({
  root: resolve(import.meta.dirname, 'src/web'),
  base: './',
  // Le .env se trouve à la racine du projet, pas dans src/web.
  envDir: import.meta.dirname,
  define: { __APP_VERSION__: JSON.stringify(version) },
  resolve: {
    alias: {
      '@engine': resolve(import.meta.dirname, 'src/engine'),
      '@shared': resolve(import.meta.dirname, 'src/shared'),
      '@renderer': resolve(import.meta.dirname, 'src/renderer/src')
    }
  },
  server: { fs: { allow: [import.meta.dirname] } },
  build: {
    outDir: resolve(import.meta.dirname, 'out/web'),
    emptyOutDir: true
  },
  plugins: [
    react(),
    versionFile(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: './',
        name: 'PedTanca',
        short_name: 'PedTanca',
        description: 'Gestion de concours de pétanque : inscriptions, tirage des parties, scores et classement.',
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f8f9fa',
        theme_color: '#452A1E',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // Tout ce qu'il faut pour fonctionner sans internet, polices comprises.
        globPatterns: ['**/*.{html,js,css,png,svg,woff2,webmanifest}'],
        // version.json reste toujours lu sur le réseau.
        globIgnores: ['version.json'],
        cleanupOutdatedCaches: true
      }
    })
  ]
})
