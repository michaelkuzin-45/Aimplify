import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Every *.html at the project root is an entry , so each page
// ships as real HTML with its own title/meta and supports cross-document view transitions.
// The old site's addresses (services, area, order, contact) are redirected in netlify.toml.
const root = fileURLToPath(new URL('.', import.meta.url))
const folder = (name: string) => !existsSync(new URL(`./${name}`, import.meta.url)) ? [] : readdirSync(new URL(`./${name}`, import.meta.url)).map((f) => `${name}/${f}`)
const pages = [...readdirSync(root), ...['packages', 'websites', 'projects'].flatMap(folder)].filter((f) => f.endsWith('.html'))
const input = Object.fromEntries(pages.map((f) => [f.replace('.html', ''), fileURLToPath(new URL(f, import.meta.url))]))

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5190, strictPort: true, host: true },
  preview: { port: 4190, strictPort: true, host: true },
  build: { chunkSizeWarningLimit: 1200, rollupOptions: { input } },
})
