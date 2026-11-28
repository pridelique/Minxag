import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// The comparison previews (ver.2, minimal) are separate single-page apps under /design.
// Serve each one's index.html for its sub-paths, so refreshing /design/v2/focus works.
const PREVIEW_APPS = ['/design/v2', '/design/v3', '/design/minimal']

function previewAppFallback(): Plugin {
  return {
    name: 'minxag-preview-fallback',
    configureServer(server) {
      server.middlewares.use((request, _res, next) => {
        const req = request as unknown as { url?: string; headers: Record<string, string | undefined> }
        const path = (req.url ?? '').split('?')[0]
        const app = PREVIEW_APPS.find((p) => path === p || path.startsWith(p + '/'))
        // Only page routes: leave real files (with an extension) and Vite internals alone.
        if (app && !/\.[a-z0-9]+$/i.test(path) && req.headers.accept?.includes('text/html')) {
          req.url = `${app}/index.html`
        }
        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), previewAppFallback()],
})
