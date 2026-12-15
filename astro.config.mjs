// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { AstroPWAIntegration } from '@vite-pwa/astro';
import { normalizeBasePath, withBase } from './src/lib/base-path.mjs';

const base = normalizeBasePath(process.env.BASE_PATH ?? '/');
const site = process.env.SITE_URL ?? 'https://example.github.io';
const baseScope = base === '/' ? '/' : `${base}/`;

export default defineConfig({
  output: 'static',
  site,
  base,
  integrations: [
    react(),
    AstroPWAIntegration({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'ferik-workspace',
        short_name: 'ferik-workspace',
        description:
          'Offline-first personal workspace with kanban boards, pages, notes, and a Pomodoro timer.',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: baseScope,
        scope: baseScope,
        icons: [
          { src: withBase(base, 'icons/icon-192.png'), sizes: '192x192', type: 'image/png' },
          { src: withBase(base, 'icons/icon-512.png'), sizes: '512x512', type: 'image/png' },
          {
            src: withBase(base, 'icons/icon-maskable-512.png'),
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: withBase(base, 'icons/icon.svg'),
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      generateSW: {
        globPatterns: ['**/*.{js,css,html}'],
        navigateFallback: withBase(base, ''),
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: false,
      },
      devOptions: { enabled: false },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
