// vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { cloudflare } from '@cloudflare/vite-plugin'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteTsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig(({ command }) => ({
  plugins: [
    // The Worker must be built inside TanStack Start's own `ssr` environment. Without this, the plugin
    // creates a second environment named after the Worker, and the page markup points at a dev-only
    // script (/@id/virtual:tanstack-start-dev-client-entry) that 404s in production, so no client JS runs.
    ...(command === 'build' ? [cloudflare({ viteEnvironment: { name: 'ssr' } })] : []),
    viteTsconfigPaths(),
    tanstackStart(),
    react(),
  ],
}))
