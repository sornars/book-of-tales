import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Ensures any local public/tales.json is never emitted into dist/ during production builds
 * while still allowing `vite dev` to serve /tales.json locally.
 */
function excludeLocalTalesPlugin(): Plugin {
  const removeDistTales = (outDir: string) => {
    const candidate = path.resolve(process.cwd(), outDir, 'tales.json');
    if (fs.existsSync(candidate)) {
      fs.rmSync(candidate, { force: true });
    }
  };

  return {
    name: 'exclude-local-tales',
    apply: 'build',
    enforce: 'pre',
    writeBundle(options) {
      removeDistTales(options.dir ?? 'dist');
    },
    closeBundle() {
      removeDistTales('dist');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [
    excludeLocalTalesPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon-32x32.png',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-512x512.png',
      ],
      workbox: {
        globIgnores: ['**/tales.json', '**/CNAME'],
      },
      manifest: {
        name: 'Future King — Book of Tales',
        short_name: 'Future King',
        description: 'Companion Book of Tales reader for Tales of the Arthurian Knights',
        theme_color: '#7c1d26',
        background_color: '#f6f0e2',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
});
