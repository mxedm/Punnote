import legacy from '@vitejs/plugin-legacy'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vitejs.dev/config/
export default defineConfig({
  // Relative URLs, so the build works at a domain root or in any subfolder.
  base: './',
  plugins: [
    react(),
    legacy(),
    VitePWA({
      // A new version waits until the user accepts it, so an update never
      // reloads the page in the middle of an edit or a set.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.png', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Punnote',
        short_name: 'Punnote',
        description: "A performer's notebook for bits, setlists and shows.",
        start_url: './',
        scope: './',
        display: 'standalone',
        theme_color: '#111214',
        background_color: '#111214',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // Browsers old enough to need these can still load them online.
        globIgnores: ['**/*-legacy*.js'],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
  }
})
