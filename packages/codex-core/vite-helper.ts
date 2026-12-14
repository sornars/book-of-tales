import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin, type UserConfigExport } from 'vite';
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa';

/**
 * Ensures any local public/tales.json (or extra local copyrighted files) is never
 * emitted into dist/ during production builds while still allowing `vite dev` to serve it locally.
 */
export function excludeLocalTalesPlugin(extraExcludedFiles: string[] = []): Plugin {
  const filenames = ['tales.json', 'matrices.json', ...extraExcludedFiles];
  const removeDistFiles = (outDir: string) => {
    for (const filename of filenames) {
      const candidate = path.resolve(process.cwd(), outDir, filename);
      if (fs.existsSync(candidate)) {
        fs.rmSync(candidate, { force: true });
      }
    }
  };

  return {
    name: 'exclude-local-tales',
    apply: 'build',
    enforce: 'pre',
    writeBundle(options) {
      removeDistFiles(options.dir ?? 'dist');
    },
    closeBundle() {
      removeDistFiles('dist');
    },
  };
}

const CLOUDFLARE_HEADERS = `/sw.js
  Cache-Control: no-cache, no-store, must-revalidate
/registerSW.js
  Cache-Control: no-cache, no-store, must-revalidate
/index.html
  Cache-Control: no-cache, must-revalidate
/manifest.webmanifest
  Cache-Control: no-cache, must-revalidate
/api/*
  Cache-Control: private, no-store
`;

/**
 * Emits Cloudflare Pages cache headers so Service Worker and HTML shell updates are
 * discovered promptly without force-closing installed PWAs.
 */
export function emitCloudflareHeadersPlugin(): Plugin {
  let rootDir = process.cwd();
  let outDir = 'dist';

  return {
    name: 'emit-cloudflare-headers',
    apply: 'build',
    configResolved(config) {
      rootDir = config.root;
      outDir = config.build.outDir || 'dist';
    },
    closeBundle() {
      const targetDir = path.resolve(rootDir, outDir);
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, '_headers'), CLOUDFLARE_HEADERS, 'utf8');
    },
  };
}

export interface CreateCodexViteConfigOptions {
  manifest: Partial<ManifestOptions>;
  includeAssets?: string[];
  extraExcludedFiles?: string[];
  base?: string;
}

export function createCodexViteConfig(
  options: CreateCodexViteConfigOptions,
): UserConfigExport {
  const {
    manifest,
    includeAssets = [
      'favicon-32x32.png',
      'apple-touch-icon.png',
      'pwa-192x192.png',
      'pwa-512x512.png',
      'pwa-maskable-512x512.png',
    ],
    extraExcludedFiles = [],
    base = './',
  } = options;

  const workboxIgnores = [
    '**/tales.json',
    '**/matrices.json',
    '**/CNAME',
    '**/_headers',
    ...extraExcludedFiles.map((file) => `**/${file}`),
  ];

  return defineConfig({
    base,
    plugins: [
      excludeLocalTalesPlugin(extraExcludedFiles),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeAssets,
        workbox: {
          globIgnores: workboxIgnores,
          cleanupOutdatedCaches: true,
          navigateFallbackDenylist: [/^\/api\//],
        },
        manifest,
      }),
      emitCloudflareHeadersPlugin(),
    ],
  });
}
