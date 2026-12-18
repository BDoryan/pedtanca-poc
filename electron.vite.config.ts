import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

const alias = {
  '@engine': resolve(import.meta.dirname, 'src/engine'),
  '@shared': resolve(import.meta.dirname, 'src/shared')
}

const version: string = JSON.parse(readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8')).version

export default defineConfig({
  main: {
    resolve: { alias }
  },
  preload: {
    resolve: { alias },
    build: {
      // Un preload « sandboxé » doit être un script CommonJS autonome.
      externalizeDeps: false,
      rollupOptions: {
        output: { format: 'cjs', entryFileNames: '[name].cjs' }
      }
    }
  },
  renderer: {
    define: { __APP_VERSION__: JSON.stringify(version) },
    resolve: {
      alias: { ...alias, '@renderer': resolve(import.meta.dirname, 'src/renderer/src') }
    },
    plugins: [react()]
  }
})
