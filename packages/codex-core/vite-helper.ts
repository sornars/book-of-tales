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
    ...extraExcludedFiles.map((file) => `**/${file}`),
  ];

  return defineConfig({
    base,
    plugins: [
      excludeLocalTalesPlugin(extraExcludedFiles),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets,
        workbox: {
          globIgnores: workboxIgnores,
        },
        manifest,
      }),
    ],
  });
}
