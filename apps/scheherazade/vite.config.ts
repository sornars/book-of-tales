import { createCodexViteConfig } from '../../packages/codex-core/vite-helper';

export default createCodexViteConfig({
  manifest: {
    name: 'Scheherazade — Book of Tales',
    short_name: 'Scheherazade',
    description:
      'Companion Book of Tales reader for Tales of the Arabian Nights (Z-Man 2009)',
    theme_color: '#173a6e',
    background_color: '#f7f1e3',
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
