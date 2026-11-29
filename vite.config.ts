import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Served from https://pinardy.github.io/liris/ — every asset, route and
// service-worker scope is relative to this subpath.
const BASE = '/liris/'

// https://vite.dev/config/
export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt', not 'autoUpdate': a deploy must not swap the running app
      // out from under a listener. PwaUpdatePrompt offers the new version and
      // reloads only when the user accepts.
      registerType: 'prompt',
      // Registration happens in PwaUpdatePrompt so it can receive the
      // update callbacks; the auto-injected script would register a second,
      // callback-less copy.
      injectRegister: null,
      includeAssets: ['favicon-32.png', 'favicon-96.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Liris Classical',
        short_name: 'Liris',
        description:
          'A free classical music player: browse the canon by composer, period and form, with public-domain recordings you can keep offline.',
        display: 'standalone',
        start_url: BASE,
        scope: BASE,
        background_color: '#09090b',
        theme_color: '#09090b',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        // Reuse an already-open window when the OS launches the app to open a
        // file or handle a share, instead of spawning a fresh one.
        launch_handler: { client_mode: 'navigate-existing' },
        // Register the app as an opener for audio files ("Open with… Liris").
        // Opened files arrive via window.launchQueue (see LaunchHandler).
        file_handlers: [
          {
            action: `${BASE}library`,
            accept: {
              'audio/*': [
                '.mp3',
                '.flac',
                '.m4a',
                '.aac',
                '.ogg',
                '.opus',
                '.wav',
                '.webm',
              ],
            },
          },
        ],
        // Appear as a share destination; the shared title/text/link lands in
        // Search as a query (GET needs no service-worker interception).
        share_target: {
          action: `${BASE}search`,
          method: 'GET',
          params: { title: 'q', text: 'q', url: 'q' },
        },
        // Shortcut URLs must sit inside `scope`.
        shortcuts: [
          {
            name: 'Search',
            url: `${BASE}search`,
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'Composers',
            url: `${BASE}composers`,
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'Your Library',
            url: `${BASE}library`,
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'Favorites',
            url: `${BASE}favorites`,
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Large install-time icons are fetched by the OS/browser, not the app,
        // so keeping them out of the precache saves ~270 KB per install.
        globIgnores: ['**/icon-512*.png', '**/apple-touch-icon.png'],
        navigateFallback: 'index.html',
        // IMPORTANT: audio stream URLs (prod-*.jamendo.com) must NOT match any
        // runtime route — audio relies on HTTP Range requests, which a cached
        // response would break. Passthrough to network is the correct behavior.
        runtimeCaching: [
          {
            // StaleWhileRevalidate: repeat visits render instantly from cache
            // while a background fetch refreshes the entry.
            urlPattern: /^https:\/\/api\.jamendo\.com\/v3\.0\//,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'jamendo-api',
              expiration: { maxEntries: 100, maxAgeSeconds: 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/usercontent\.jamendo\.com\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'jamendo-artwork',
              expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Item metadata only — /download/ (audio) must stay unrouted.
            // NetworkFirst, not StaleWhileRevalidate: the app already decides
            // when to refetch (at most daily, or on Retry), so a stale copy
            // here would only make that refresh a day late; offline, the
            // cached copy is still the fallback.
            urlPattern: /^https:\/\/archive\.org\/metadata\//,
            handler: 'NetworkFirst',
            options: {
              networkTimeoutSeconds: 10,
              cacheName: 'archive-metadata',
              expiration: { maxEntries: 20, maxAgeSeconds: 7 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/archive\.org\/services\/img\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'archive-artwork',
              expiration: { maxEntries: 50, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Composer and work summaries (AboutBlurb). Article intros change
            // rarely; refresh in the background so blurbs work offline.
            urlPattern: /^https:\/\/en\.wikipedia\.org\/(api|w)\//,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'wikipedia-summaries',
              expiration: { maxEntries: 150, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Composer portraits. Commons redirects to upload.wikimedia.org, so
            // both hosts need routing; these images never change.
            urlPattern: /^https:\/\/(commons|upload)\.wikimedia\.org\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'composer-portraits',
              // 56 curated portraits at two widths, plus Wikipedia lead
              // images for the rest. Too low a cap evicted faces between
              // visits and refetched them.
              expiration: { maxEntries: 160, maxAgeSeconds: 90 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
})
