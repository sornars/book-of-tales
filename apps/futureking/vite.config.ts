import { createCodexViteConfig } from '../../packages/codex-core/vite-helper';

export default createCodexViteConfig({
  manifest: {
    name: 'Future King — Book of Tales',
    short_name: 'Future King',
    description: 'Companion Book of Tales reader for Tales of the Arthurian Knights',
    theme_color: '#6d1b20',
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
});
