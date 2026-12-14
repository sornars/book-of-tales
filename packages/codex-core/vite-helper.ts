import crypto from 'node:crypto';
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

const CLOUDFLARE_HEADERS = `/
  Cache-Control: no-cache, must-revalidate
/index.html
  Cache-Control: no-cache, must-revalidate
/sw.js
  Cache-Control: no-cache, no-store, must-revalidate
/registerSW.js
  Cache-Control: no-cache, no-store, must-revalidate
/version.json
  Cache-Control: no-cache, no-store, must-revalidate
/manifest.webmanifest
  Cache-Control: no-cache, must-revalidate
/api/*
  Cache-Control: private, no-store
`;

/**
 * Emits Cloudflare Pages cache headers and a non-precached version.json manifest so
 * Service Worker and HTML shell updates are discovered promptly without reinstalling PWAs.
 */
export function emitCloudflareHeadersPlugin(buildId: string): Plugin {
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
      fs.writeFileSync(
        path.join(targetDir, 'version.json'),
        `${JSON.stringify({ buildId, builtAt: new Date().toISOString() }, null, 2)}\n`,
        'utf8',
      );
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
    '**/version.json',
    '**/CNAME',
    '**/_headers',
    ...extraExcludedFiles.map((file) => `**/${file}`),
  ];

  const rawSha = (process.env.GITHUB_SHA ?? '').trim().slice(0, 7);
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const buildId = rawSha
    ? `${rawSha}-${stamp}`
    : `${stamp}-${crypto.randomBytes(3).toString('hex')}`;

  return defineConfig({
    base,
    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
    },
    plugins: [
      excludeLocalTalesPlugin(extraExcludedFiles),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets,
        workbox: {
          globIgnores: workboxIgnores,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          navigateFallbackDenylist: [/^\/api\//, /^\/version\.json/],
        },
        manifest,
      }),
      emitCloudflareHeadersPlugin(buildId),
    ],
  });
}
