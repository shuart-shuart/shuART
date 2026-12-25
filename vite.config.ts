import { copyPublicAssets } from './scripts/publicAssets.ts';
import { inlineFonts } from './scripts/inlineFonts.ts';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    // Absolute assets also resolve on generated entry and subject pages.
    base: '/',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'published-assets',
        apply: 'build',
        async buildStart() {
          await import('./scripts/checkPortfolioPublication.ts');
        },
        writeBundle(options) {
          copyPublicAssets(options.dir || 'dist');
        },
        transformIndexHtml(html) {
          return inlineFonts(html);
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      copyPublicDir: false,
      rolldownOptions: {
        output: {
          // Archive content changes with every publish; libraries rarely do.
          // Separate chunks let returning visitors keep the libraries cached.
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              {
                name: 'motion',
                test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/,
              },
              {
                name: 'sanitize',
                test: /node_modules[\\/](sanitize-html|postcss|htmlparser2|entities|domutils|domhandler|dom-serializer|domelementtype|parse-srcset|launder|deepmerge|escape-string-regexp|is-plain-object|nanoid|picocolors|source-map-js)[\\/]/,
              },
              { name: 'archive', test: /src[\\/]data[\\/](archive|imageVariants|legacyMediaUrls)\.json$/ },
            ],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
