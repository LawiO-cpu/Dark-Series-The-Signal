import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'og-card.png'],
        manifest: {
          id: '/',
          name: 'DARK Series — Signal 1986',
          short_name: 'Signal 1986',
          description: 'A three-season interactive temporal mystery game about radio signals, 33-year time fractures, evidence deduction, and impossible choices.',
          theme_color: '#07090d',
          background_color: '#07090d',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          lang: 'en',
          orientation: 'any',
          categories: ['games', 'entertainment'],
          shortcuts: [
            {
              name: 'Signal Runner',
              short_name: 'Runner',
              description: 'Launch the 3-round 86.6 FM arcade runner',
              url: '/?launch=runner',
              icons: [
                {
                  src: '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
            {
              name: 'Orbit Arcade',
              short_name: 'Arcade',
              description: 'Open all 9 retro CRT cabinets',
              url: '/?launch=arcade',
              icons: [
                {
                  src: '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
          ],
          screenshots: [
            {
              src: '/og-card.png',
              sizes: '1200x630',
              type: 'image/png',
              form_factor: 'wide',
              label: 'DARK Series: Signal 1986 — Temporal Mystery Game',
            },
            {
              src: '/src/assets/images/scene_orbit_arcade_1796638484470.jpg',
              sizes: '1376x768',
              type: 'image/jpeg',
              form_factor: 'wide',
              label: 'Orbit Arcade — 1986 CRT Cabinet Hall',
            },
            {
              src: '/src/assets/images/key_art_portrait_1797657943182.jpg',
              sizes: '896x1200',
              type: 'image/jpeg',
              form_factor: 'narrow',
              label: 'Signal 1986 — Vertical Key Art',
            },
          ],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,woff,woff2}'],
          globIgnores: ['**/assets/aistudio/**', '**/key_art_*', '**/DeveloperMediaStudioModal*'],
          cleanupOutdatedCaches: true,
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/(firestore|identitytoolkit|securetoken|firebaseinstallations)\.googleapis\.com\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 12,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 16,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcImages = path.resolve(import.meta.dirname, 'src/assets/images');
          const distImages = path.resolve(distDir, 'src/assets/images');
          if (fs.existsSync(distDir) && fs.existsSync(srcImages)) {
            fs.cpSync(srcImages, distImages, {recursive: true, force: true});
          }
          // Omit uploaded reference archive from production dist without altering public/
          const distRefDir = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(distRefDir)) {
            fs.rmSync(distRefDir, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 650,
      rollupOptions: {
        output: {
          manualChunks(id) {
            const norm = id.replace(/\\/g, '/');
            if (norm.includes('node_modules/react-dom/') || norm.includes('node_modules/react/') || norm.includes('node_modules/scheduler/')) {
              return 'vendor-react';
            }
            if (norm.includes('node_modules/three/')) {
              return 'vendor-three';
            }
            if (norm.includes('node_modules/lucide-react/')) {
              return 'vendor-icons';
            }
            if (norm.includes('node_modules/firebase/') || norm.includes('node_modules/@firebase/')) {
              return 'vendor-firebase';
            }
            if (norm.includes('/src/data/episodes.ts')) {
              return 'data-episodes';
            }
            if (
              norm.includes('/src/data/world.ts') ||
              norm.includes('/src/data/puzzleLore.ts') ||
              norm.includes('/src/data/benchmarkEnrichments.ts')
            ) {
              return 'data-world';
            }
            if (norm.includes('/src/components/puzzles/CassettePlayerDeck.tsx')) {
              return 'feature-cassette';
            }
            if (norm.includes('/src/components/puzzles/PuzzleWorkbench.tsx')) {
              return 'feature-puzzles';
            }
            if (norm.includes('/src/components/arcade/')) {
              return 'feature-arcade';
            }
            if (norm.includes('/src/components/visuals/')) {
              return 'feature-visuals';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
