/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Port is pinned: IndexedDB is per-origin, so a moved port looks like data loss (SPEC §16.1).
const PORT = 5317;

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Hanzi Studio',
        short_name: 'Hanzi Studio',
        start_url: '/',
        display: 'standalone',
        background_color: '#FBF7EE',
        theme_color: '#8B1E1E',
        icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2,json}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/content\//],
        // Audio is not precached: packs are downloaded on request into this cache (Settings → Audio).
        globIgnores: ['**/content/*/audio/**'],
        runtimeCaching: [
          {
            urlPattern: /\/content\/v\d+\/audio\//,
            handler: 'CacheFirst',
            options: { cacheName: 'hs-audio-v1', rangeRequests: true },
          },
        ],
      },
    }),
  ],
  server: { port: PORT, strictPort: true, fs: { allow: ['..'] } }, // the Licences page reads ../LICENSES.md
  preview: { port: PORT, strictPort: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
});
